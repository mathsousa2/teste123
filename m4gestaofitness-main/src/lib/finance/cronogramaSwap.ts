/**
 * Troca do cronograma de um contrato: apaga-e-insere numa transação só.
 * Toda a operação vive dentro da função `substituir_parcelas` no banco — se a
 * inserção falhar, nada é apagado e o contrato NUNCA fica com zero parcelas.
 * A permissão é verificada dentro da função (admin, ou gestor da unidade).
 */
export interface ParcelaGravavel {
  nro: number;
  vencimento: string;
  amortizacao: number;
  encargos_remuneratorios: number;
  valor_parcela: number;
  encargos_moratorios: number;
  desconto_juros: number;
  saldo_atual: number;
  status: string;
  data_pagamento?: string | null;
  total_pago?: number | null;
}

interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): Promise<{ error: { message: string } | null }>;
}

export async function trocarCronograma(
  sb: RpcClient,
  financiamentoId: string,
  rows: ParcelaGravavel[],
): Promise<number> {
  if (!rows.length) throw new Error("cronograma vazio — troca recusada");
  const { error } = await sb.rpc("substituir_parcelas", {
    _financiamento_id: financiamentoId,
    _parcelas: rows,
  });
  if (error) throw new Error(error.message);
  return rows.length;
}
