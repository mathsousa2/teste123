// Interruptor do Orion — desligar não pode depender de build nem de crédito.
// Regra: só desliga quando a linha existe e diz `ligado: false`. Ausência de
// linha, erro de leitura ou tabela vazia mantêm o Orion ligado (falha aberta:
// o botão de emergência é explícito, nunca acidental).

export const FLAG_ORION = "orion_ativo";

export const TEXTO_ORION_DESLIGADO = "A Mensa está desligada no momento. Os números continuam nas telas.";

export function orionLigado(row: { ligado?: unknown } | null | undefined): boolean {
  if (!row || typeof row !== "object") return true;
  return row.ligado === false ? false : true;
}
