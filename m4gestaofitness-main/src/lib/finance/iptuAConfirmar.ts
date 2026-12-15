/**
 * IPTU «a confirmar» (Gustavo 10/12, passo 7): o carnê guardado no M4 Acordo e ligado a um imóvel vira, no
 * M4 Contas, um IPTU esperando confirmação — só entra no DRE quando alguém escolhe a forma de pagamento e
 * confirma. O carnê dá exercício, total e 1º vencimento; o número de parcelas NÃO está no carnê lido, então
 * quem confirma digita (nada é adivinhado).
 */

export type CampoCarne = { campo: string; valor: string | null; valorNum: number | null; conferido: boolean };

export type Carne = {
  exercicio: number;
  total: number;
  totalConferido: boolean;
  /** AAAA-MM-DD */
  vencimento1: string | null;
  notificacao: string | null;
};

const dataBr = (t: string | null): string | null => {
  const m = t?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const numBr = (t: string | null): number | null => {
  if (!t || !/^\s*[\d.]+(,\d{1,2})?\s*$/.test(t)) return null;
  const n = Number(t.trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Lê o carnê; sem exercício ou sem total legível, não há o que propor (null). */
export function lerCarne(campos: CampoCarne[]): Carne | null {
  const de = (c: string) => campos.find((x) => x.campo === c);
  const ex = de("exercicio");
  const exercicio = Number(ex?.valorNum ?? ex?.valor);
  const t = de("total_a_pagar");
  const total = t?.valorNum != null && Number(t.valorNum) > 0 ? Number(t.valorNum) : numBr(t?.valor ?? null);
  if (!Number.isInteger(exercicio) || exercicio < 1900 || total == null) return null;
  const nl = de("notificacao_numero")?.valor?.trim();
  return { exercicio, total, totalConferido: !!t?.conferido, vencimento1: dataBr(de("vencimento_primeira")?.valor ?? null), notificacao: nl || null };
}

export type PayloadIptu = {
  unit_id: string;
  kind: "iptu";
  row_id: "iptu";
  label: string;
  imovel_id: string;
  monthly_value: number;
  start_year: number;
  start_month: number;
  end_year: number | null;
  end_month: number | null;
  installments_total: number;
  notes: null;
  meta: Record<string, unknown>;
};

/** O mesmo cadastro que o formulário de IPTUs grava (cadastros.tsx › handleSave), a partir do carnê. */
export function cadastroDoCarne(
  c: Carne,
  alvo: { unitId: string; imovelId: string; imovelNome: string; contratoId: string },
  forma: { modo: "avista" } | { modo: "parcelada"; parcelas: number },
): PayloadIptu {
  if (!c.vencimento1) throw new Error("O carnê não diz o 1º vencimento: cadastre o IPTU pela aba IPTUs.");
  const ano = Number(c.vencimento1.slice(0, 4));
  const mes = Number(c.vencimento1.slice(5, 7)) - 1;
  const dueDay = Number(c.vencimento1.slice(8, 10));
  const base = { modo: forma.modo, ano: c.exercicio, identificacao: alvo.imovelNome, dueDay, dueDate: c.vencimento1, nl: c.notificacao, totalValue: c.total, origemAcordo: alvo.contratoId };
  const comum = { unit_id: alvo.unitId, kind: "iptu" as const, row_id: "iptu" as const, label: alvo.imovelNome, imovel_id: alvo.imovelId, start_year: ano, start_month: mes, notes: null };
  if (forma.modo === "avista") {
    return { ...comum, monthly_value: c.total, end_year: ano, end_month: mes, installments_total: 1, meta: base };
  }
  const n = Math.floor(forma.parcelas);
  if (!(n >= 1 && n <= 10)) throw new Error("Parcelas: de 1 a 10.");
  return { ...comum, monthly_value: Math.round((c.total / n) * 100) / 100, end_year: null, end_month: null, installments_total: n, meta: base };
}
