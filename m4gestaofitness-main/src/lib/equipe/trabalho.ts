/**
 * M4 Equipe › ficha: salário, jornada e a conferência do contrato de trabalho — regras puras de tela (0305, D-97).
 * A comparação em si é do banco (m4_comparar_contrato_trabalho); aqui só o que a tela diz e mostra.
 */
import type { ContratoTrabalho, LinhaConferencia } from "./colaborador.functions";

export const MOTIVOS_ALTERACAO = [
  { valor: "dissidio", nome: "Dissídio" },
  { valor: "promocao", nome: "Promoção" },
  { valor: "merito", nome: "Mérito" },
  { valor: "ajuste", nome: "Ajuste" },
  { valor: "outro", nome: "Outro" },
] as const;
export type MotivoAlteracao = (typeof MOTIVOS_ALTERACAO)[number]["valor"];

export const nomeDoMotivo = (m: string | null) =>
  m === "admissao" ? "Admissão" : (MOTIVOS_ALTERACAO.find((x) => x.valor === m)?.nome ?? "—");

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const reais = (n: number | null | undefined) => (n == null ? null : BRL.format(n));

const ehDataIso = (s: string) => /^\d{4}-\d{2}-\d{2}/.test(s);
const dataBr = (s: string) => s.slice(0, 10).split("-").reverse().join("/");

/** Mostra o valor do jeito que a pessoa lê. O lido vem como está no papel (só a data ISO vira dd/mm/aaaa). */
export function valorParaTela(l: Pick<LinhaConferencia, "campo" | "modo">, v: string | null, lado: "lido" | "esperado"): string | null {
  if (v == null || v === "") return null;
  if (ehDataIso(v)) return dataBr(v);
  if (lado === "esperado" && (l.campo === "salario" || l.campo === "valor_bolsa")) {
    const n = Number(v);
    return Number.isFinite(n) ? BRL.format(n) : v;
  }
  if (lado === "esperado" && l.campo === "carga_horaria_semanal") return `${String(v).replace(".", ",")} h`;
  if (lado === "esperado") {
    const so = v.replace(/\D/g, "");
    if (l.campo === "pessoa_cpf" && so.length === 11) return so.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    if (l.campo === "empresa_cnpj" && so.length === 14) return so.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    if (l.campo === "pis" && so.length === 11) return so.replace(/(\d{3})(\d{5})(\d{2})(\d{1})/, "$1.$2.$3-$4");
  }
  return v;
}

/** «não sei» ≠ «não há»: cada estado diz o que é, e nenhum usa «—». */
export const ROTULO_ESTADO: Record<LinhaConferencia["estado"], string> = {
  confere: "confere",
  diverge: "não bate",
  nao_lido: "aguardando a leitura",
  nao_encontrado: "sem comparação",
  sem_ficha: "falta na ficha",
  sem_comparacao: "não deu para comparar",
};

export type Etapa = { nome: string; quando: string | null; estado: "feita" | "agora" | "falta" };

/** A régua do contrato: aberto → PDF anexado → lido → conferir → conferido. */
export function etapasDoContrato(c: ContratoTrabalho): Etapa[] {
  const diverge = c.linhas.filter((l) => l.estado === "diverge").length;
  const lido = c.leitura === "ok";
  const conferido = c.status === "conferido";
  const anexado = c.documentos > 0;
  const atual = conferido ? 5 : lido ? 4 : anexado ? 3 : 2;
  const st = (i: number): Etapa["estado"] => (i < atual || (conferido && i === 5) ? "feita" : i === atual ? "agora" : "falta");
  return [
    { nome: "Aberto pelo M4", quando: c.abertoEm, estado: "feita" },
    { nome: "PDF anexado", quando: null, estado: st(2) },
    { nome: c.leitura === "erro" ? "Leitura falhou" : "Lido", quando: c.lidoEm, estado: st(3) },
    { nome: diverge ? `Conferir · ${diverge === 1 ? "1 ponto não bate" : `${diverge} pontos não batem`}` : "Conferir", quando: null, estado: st(4) },
    { nome: "Conferido", quando: null, estado: conferido ? "feita" : "falta" },
  ];
}

/** O que o cartão diz no canto: a diferença pede decisão; leitura pendente é só espera. */
export function resumoDoContrato(c: ContratoTrabalho): { texto: string; tom: "aviso" | "ok" | "neutro" } {
  const diverge = c.linhas.filter((l) => l.estado === "diverge").length;
  if (diverge) return { texto: diverge === 1 ? "1 diferença com esta ficha" : `${diverge} diferenças com esta ficha`, tom: "aviso" };
  if (c.status === "conferido") return { texto: "conferido", tom: "ok" };
  if (c.leitura === "ok") return { texto: "tudo confere", tom: "ok" };
  if (!c.documentos) return { texto: c.status === "aguardando_assinatura" ? "aguardando assinatura" : "falta anexar o contrato assinado", tom: "neutro" };
  return { texto: "anexado, aguardando a leitura", tom: "neutro" };
}

export const horasDaCarga = (min: number | null) => (min == null ? null : `${String(Math.round((min / 60) * 10) / 10).replace(".", ",")} h por semana`);
