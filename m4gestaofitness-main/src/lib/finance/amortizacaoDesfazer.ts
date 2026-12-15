// Regras puras de "desfazer amortização" — testáveis sem banco.
//
// O recálculo do saldo a partir da amortização ANTERIOR só é correto se a que
// está sendo excluída for a mais recente do contrato. E a devolução das parcelas
// usa os ids gravados no registro (`parcela_ids`); o critério antigo, por
// status + data de pagamento, sobrou apenas como fallback para registros antigos.

export interface AmortRef {
  id: string;
  data_pagamento: string;
  created_at: string;
}

/** true quando existe amortização mais recente que `alvo` na mesma lista (mesmo contrato). */
export function existeMaisRecente(alvo: AmortRef, todas: AmortRef[]): boolean {
  return todas.some((o) => {
    if (o.id === alvo.id) return false;
    const d = String(o.data_pagamento).localeCompare(String(alvo.data_pagamento));
    if (d !== 0) return d > 0;
    return String(o.created_at) > String(alvo.created_at);
  });
}

export type ModoRestauracao =
  | { modo: "por_ids"; ids: string[] }
  | { modo: "fallback_data" }
  | { modo: "nada" };

/** Como devolver as parcelas de um registro que está sendo excluído. */
export function modoRestauracao(parcelaIds: string[] | null | undefined): ModoRestauracao {
  if (parcelaIds === null || parcelaIds === undefined) return { modo: "fallback_data" };
  if (parcelaIds.length === 0) return { modo: "nada" };
  return { modo: "por_ids", ids: parcelaIds };
}
