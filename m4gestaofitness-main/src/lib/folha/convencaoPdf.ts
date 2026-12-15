/**
 * Convenção coletiva lida do PDF (D-56, 0283) — a parte pura: o formato da PROPOSTA que a IA devolve, a limpeza dela
 * antes de chegar à tela e o aviso de renovação. Nada aqui grava; quem salva é a pessoa, e quem atesta é a pessoa.
 */
import { TIPOS_CLAUSULA, UNIDADES_VALOR, erroDaClausula, erroDoPeriodo } from "@/lib/folha/regimes";

export type TipoClausula = (typeof TIPOS_CLAUSULA)[number];
export type UnidadeValor = (typeof UNIDADES_VALOR)[number];

export interface ClausulaProposta {
  tipo: TipoClausula;
  descricao: string;
  cargo: string | null;
  valor: number | null;
  percentual: number | null;
  unidade: UnidadeValor | null;
  clausula: string | null;
}

export interface PropostaConvencao {
  nome: string;
  sindicatoLaboral: string | null;
  sindicatoPatronal: string | null;
  registroMte: string | null;
  dataBaseMes: number | null;
  desde: string | null;
  ate: string | null;
  clausulas: ClausulaProposta[];
  /** O que a IA não achou ou achou estranho — vai para a tela, nunca vira número. */
  avisos: string[];
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
};
const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const diaValido = (v: unknown): string | null => {
  if (typeof v !== "string" || !DIA.test(v)) return null;
  const d = new Date(v + "T12:00:00Z");
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
};

/**
 * Limpa o que veio da IA: corta texto comprido, descarta data impossível e cláusula sem sentido (valor E percentual,
 * descrição vazia…), e anota cada descarte em `avisos`. Nunca inventa: o que falta continua faltando.
 */
export function normalizarProposta(bruta: unknown): PropostaConvencao {
  const b = (bruta ?? {}) as Record<string, unknown>;
  const avisos = Array.isArray(b.avisos) ? (b.avisos as unknown[]).map((a) => texto(a, 300)).filter((a): a is string => !!a) : [];
  const mes = numero(b.dataBaseMes);
  const dataBaseMes = mes != null && Number.isInteger(mes) && mes >= 1 && mes <= 12 ? mes : null;
  if (mes != null && dataBaseMes == null) avisos.push(`A data-base lida (${mes}) não é um mês válido: ficou em branco.`);
  let desde = diaValido(b.desde);
  let ate = diaValido(b.ate);
  if (b.desde != null && !desde) avisos.push("A data de início lida não é uma data válida: ficou em branco.");
  if (b.ate != null && !ate) avisos.push("A data de fim lida não é uma data válida: ficou em branco.");
  if (desde && ate && erroDoPeriodo({ desde, ate })) {
    avisos.push(`A vigência lida termina (${ate}) antes de começar (${desde}): as duas ficaram em branco.`);
    desde = null;
    ate = null;
  }
  const clausulas: ClausulaProposta[] = [];
  for (const c of Array.isArray(b.clausulas) ? (b.clausulas as Record<string, unknown>[]) : []) {
    const tipo = (TIPOS_CLAUSULA as readonly string[]).includes(String(c?.tipo)) ? (c.tipo as TipoClausula) : "outro";
    let unidade = (UNIDADES_VALOR as readonly string[]).includes(String(c?.unidade)) ? (c.unidade as UnidadeValor) : null;
    // percentual sem unidade só pode ser «%» (não é inventar: a unidade de um percentual é sempre essa)
    if (unidade === null && numero(c?.percentual) !== null && numero(c?.valor) === null) unidade = "%";
    const item: ClausulaProposta = {
      tipo,
      descricao: texto(c?.descricao, 500) ?? "",
      cargo: texto(c?.cargo, 120),
      valor: numero(c?.valor),
      percentual: numero(c?.percentual),
      unidade,
      clausula: texto(c?.clausula, 40),
    };
    const qual = item.clausula ? (/^cl[áa]usula/i.test(item.clausula) ? item.clausula : `Cláusula ${item.clausula}`) : "Cláusula sem número";
    // Valor sem unidade de tempo (indenização, pagamento único): o banco ainda não tem a unidade «valor único».
    // Não se joga fora: o valor vai para o texto da cláusula, e o aviso diz que ainda não é número.
    if (item.tipo === "outro" && item.valor !== null && item.unidade === null && item.descricao.trim()) {
      const reais = item.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      item.descricao = `${item.descricao} (valor único: ${reais})`.slice(0, 500);
      item.valor = null;
      avisos.push(`${qual}: ${reais} é valor único (sem mês, dia ou hora). Ficou no texto da cláusula, ainda não como número.`);
    }
    const erro = erroDaClausula(item);
    if (erro) {
      avisos.push(`${qual} («${item.descricao || "sem descrição"}») ficou de fora: ${erro}`);
      continue;
    }
    clausulas.push(item);
  }
  return {
    nome: texto(b.nome, 200) ?? "Convenção coletiva",
    sindicatoLaboral: texto(b.sindicatoLaboral, 200),
    sindicatoPatronal: texto(b.sindicatoPatronal, 200),
    registroMte: texto(b.registroMte, 60),
    dataBaseMes,
    desde,
    ate,
    clausulas,
    avisos,
  };
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeDoMes = (m: number) => MESES[m - 1] ?? String(m);

/**
 * Aviso de renovação (hoje no formato AAAA-MM-DD, fuso de São Paulo):
 * - a vigência já terminou → «venceu»;
 * - faltam até 31 dias para o fim da vigência, ou estamos no mês anterior à data-base (ou nela) → «vai renovar».
 * Sem vigência de fim nem data-base, não há como avisar: null (é «não sei», e a tela diz isso à parte).
 */
export function avisoDeRenovacao(c: { ate: string | null; dataBaseMes: number | null }, hoje: string): string | null {
  if (c.ate && c.ate < hoje) return `A vigência terminou em ${c.ate.split("-").reverse().join("/")}. Mande o PDF da convenção nova.`;
  if (c.ate) {
    const dias = Math.round((Date.parse(c.ate + "T12:00:00Z") - Date.parse(hoje + "T12:00:00Z")) / 86_400_000);
    if (dias <= 31) return `A vigência termina em ${c.ate.split("-").reverse().join("/")} (faltam ${dias} dias). A convenção nova deve sair perto disso: mande o PDF quando sair.`;
  }
  if (c.dataBaseMes) {
    const mesHoje = Number(hoje.slice(5, 7));
    const anterior = c.dataBaseMes === 1 ? 12 : c.dataBaseMes - 1;
    if (mesHoje === anterior || mesHoje === c.dataBaseMes)
      return `A data-base é em ${nomeDoMes(c.dataBaseMes)}: a convenção nova costuma sair por esse mês. Mande o PDF quando sair.`;
  }
  return null;
}
