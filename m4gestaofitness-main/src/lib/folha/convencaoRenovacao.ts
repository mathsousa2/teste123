/**
 * Renovação das convenções coletivas (14/12/2026, pedido do Gustavo): a parte PURA.
 * - FAMÍLIA: a mesma convenção em anos diferentes (mesmo estado + mesmo sindicato dos empregados). A nova herda os
 *   cargos da anterior e mostra o que mudou; a anterior fica guardada (nada se apaga) e para de gerar aviso.
 * - AVISO: só a convenção MAIS RECENTE de cada família avisa (venceu, faltam ≤ 31 dias, ou mês da data-base / anterior).
 *   A chave muda por janela, então o Matheus IV manda UMA vez por motivo — nunca todo dia.
 */
import { nomeDoMes } from "@/lib/folha/convencaoPdf";
import { NOMES_CLAUSULA } from "@/lib/folha/regimes";

export interface ConvencaoResumo {
  id: string;
  uf: string | null;
  nome: string;
  sindicatoLaboral: string | null;
  desde: string;
  ate: string | null;
  dataBaseMes: number | null;
}

/** Nome do sindicato sem acento, caixa, pontuação nem palavras de ligação — «Sinpefesp/Fepefi» e «SINPEFESP – FEPEFI» são o mesmo. */
export function normalizarSindicato(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((p) => p && !["de", "do", "da", "dos", "das", "e", "no", "na", "em", "sp", "estado", "sao", "paulo"].includes(p))
    .join(" ");
}

/** A família: estado + sindicato dos empregados (sem ele, o nome da convenção sem anos). */
export function familia(c: { uf: string | null; sindicatoLaboral: string | null; nome: string }): string {
  const base = normalizarSindicato(c.sindicatoLaboral) || normalizarSindicato(c.nome.replace(/\b(19|20)\d{2}\b/g, ""));
  return `${c.uf ?? "?"}|${base}`;
}

/** A convenção anterior da mesma família (a mais recente que começou antes da nova). `null` = é a primeira. */
export function anteriorDaFamilia<T extends ConvencaoResumo>(lista: T[], nova: { uf: string | null; sindicatoLaboral: string | null; nome: string; desde: string | null }): T | null {
  const f = familia(nova);
  const candidatas = lista.filter((c) => familia(c) === f && (!nova.desde || c.desde < nova.desde));
  candidatas.sort((a, b) => (a.desde < b.desde ? 1 : -1));
  return candidatas[0] ?? null;
}

export interface ClausulaComparavel {
  tipo: string;
  cargo: string | null;
  descricao: string;
  valor: number | null;
  percentual: number | null;
  unidade: string | null;
}

export interface Mudanca {
  rotulo: string;
  antes: string | null;
  depois: string | null;
  /** Variação em %, quando os dois lados têm número na mesma unidade. */
  variacao: number | null;
}

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
function mostrar(c: ClausulaComparavel): string | null {
  if (c.valor != null) return `${reais(c.valor)}${c.unidade && c.unidade !== "%" ? c.unidade.replace("R$", "") : ""}`;
  if (c.percentual != null) return pct(c.percentual);
  return null;
}

const NOMES_TIPO: Record<string, string> = { piso: NOMES_CLAUSULA.piso, reajuste: NOMES_CLAUSULA.reajuste, vale_refeicao: NOMES_CLAUSULA.vale_refeicao };
const chaveDe = (c: ClausulaComparavel) =>
  `${c.tipo}|${normalizarSindicato(c.cargo)}|${c.valor != null ? c.unidade ?? "" : "%"}${c.tipo in NOMES_TIPO ? "" : "|" + normalizarSindicato(c.descricao).slice(0, 40)}`;

/**
 * O que mudou entre a convenção anterior e a nova: só cláusulas com número (valor ou %), casadas por tipo + cargo +
 * unidade. Cláusula repetida dentro da mesma convenção (ex.: hora extra 50% e 100%) casa pela ordem.
 */
export function compararClausulas(antigas: ClausulaComparavel[], novas: ClausulaComparavel[]): Mudanca[] {
  const comNumero = (l: ClausulaComparavel[]) => l.filter((c) => c.valor != null || c.percentual != null);
  const agrupar = (l: ClausulaComparavel[]) => {
    const m = new Map<string, ClausulaComparavel[]>();
    for (const c of comNumero(l)) m.set(chaveDe(c), [...(m.get(chaveDe(c)) ?? []), c]);
    return m;
  };
  const a = agrupar(antigas);
  const n = agrupar(novas);
  const chaves = [...new Set([...a.keys(), ...n.keys()])];
  const out: Mudanca[] = [];
  for (const k of chaves) {
    const la = a.get(k) ?? [];
    const ln = n.get(k) ?? [];
    for (let i = 0; i < Math.max(la.length, ln.length); i++) {
      const x = la[i];
      const y = ln[i];
      const ref = y ?? x;
      const rotulo = `${NOMES_TIPO[ref.tipo] ?? ref.descricao.slice(0, 60)}${ref.cargo ? ` · ${ref.cargo}` : ""}`;
      const va = x ? (x.valor ?? x.percentual) : null;
      const vn = y ? (y.valor ?? y.percentual) : null;
      if (va != null && vn != null && va === vn) continue;
      const variacao = x?.valor != null && y?.valor != null && x.valor !== 0 ? Math.round(((y.valor - x.valor) / x.valor) * 10000) / 100 : null;
      out.push({ rotulo, antes: x ? mostrar(x) : null, depois: y ? mostrar(y) : null, variacao });
    }
  }
  return out;
}

export interface AvisoConvencao {
  convencaoId: string;
  /** Chave única do aviso (uma por convenção e por motivo/janela). */
  chave: string;
  /** Título curto (vai no modelo da Meta). */
  titulo: string;
  /** A frase completa (vai na conversa aberta). */
  texto: string;
}

const br = (d: string) => d.split("-").reverse().join("/");

/** Os avisos de hoje: só a mais recente de cada família. `hoje` em AAAA-MM-DD (São Paulo). */
export function avisosDeRenovacao(lista: ConvencaoResumo[], hoje: string): AvisoConvencao[] {
  const maisRecente = new Map<string, ConvencaoResumo>();
  for (const c of lista) {
    const f = familia(c);
    const atual = maisRecente.get(f);
    if (!atual || c.desde > atual.desde) maisRecente.set(f, c);
  }
  const out: AvisoConvencao[] = [];
  for (const c of maisRecente.values()) {
    const onde = c.uf ? ` (${c.uf})` : "";
    const pedir = "Peça o PDF da nova ao contador e envie em Configurações › Convenções coletivas.";
    if (c.ate && c.ate < hoje) {
      out.push({
        convencaoId: c.id,
        chave: `convencao|${c.id}|venceu`,
        titulo: `Convenção venceu: ${c.nome}${onde}`,
        texto: `A convenção ${c.nome}${onde} venceu em ${br(c.ate)}. Até a nova ser assinada, a folha segue a antiga. ${pedir}`,
      });
      continue;
    }
    if (c.ate) {
      const dias = Math.round((Date.parse(c.ate + "T12:00:00Z") - Date.parse(hoje + "T12:00:00Z")) / 86_400_000);
      if (dias <= 31) {
        out.push({
          convencaoId: c.id,
          chave: `convencao|${c.id}|vence`,
          titulo: `Convenção vence em ${dias} dias: ${c.nome}${onde}`,
          texto: `A convenção ${c.nome}${onde} vence em ${br(c.ate)} (faltam ${dias} dias). ${pedir}`,
        });
        continue;
      }
    }
    // Data-base: só se a convenção mais recente já tem mais de ~10 meses (a recém-cadastrada já é a nova).
    const idadeDias = (Date.parse(hoje + "T12:00:00Z") - Date.parse(c.desde + "T12:00:00Z")) / 86_400_000;
    if (c.dataBaseMes && idadeDias > 300) {
      const mesHoje = Number(hoje.slice(5, 7));
      const anterior = c.dataBaseMes === 1 ? 12 : c.dataBaseMes - 1;
      if (mesHoje === anterior || mesHoje === c.dataBaseMes) {
        const ano = mesHoje === 12 && c.dataBaseMes === 1 ? Number(hoje.slice(0, 4)) + 1 : Number(hoje.slice(0, 4));
        out.push({
          convencaoId: c.id,
          chave: `convencao|${c.id}|database-${ano}`,
          titulo: `Data-base em ${nomeDoMes(c.dataBaseMes)}: ${c.nome}${onde}`,
          texto: `A data-base da convenção ${c.nome}${onde} é em ${nomeDoMes(c.dataBaseMes)}: a nova costuma sair por esse mês, com o reajuste. ${pedir}`,
        });
      }
    }
  }
  return out;
}
