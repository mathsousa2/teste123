// Política de falhas do outbox offline — funções puras, sem I/O.
// Regras de ouro:
//  - Falha com cara de rede NUNCA vira "error" e NUNCA tira o item da fila
//    ("error" é só para recusa definitiva do banco/validação).
//  - netFails só incrementa quando a rede COMPROVADAMENTE funcionou na rodada
//    (algum item foi aceito). Wi-Fi que diz "conectado" sem internet é o caso
//    comum na academia — rodada em que nada passou não pune ninguém.
//  - netFails é apenas diagnóstico. O estado visível de "preso" vem da IDADE
//    do item, não do contador.

export const MAX_TRIES = 8;

/** Item pendente além desta idade aparece no badge como "preso" (aviso). */
export const STUCK_AFTER_MS = 6 * 60 * 60 * 1000; // 6 horas

export function isItemStuck(
  i: { status: string; createdAt: number },
  now: number = Date.now(),
): boolean {
  return i.status === "pending" && now - i.createdAt >= STUCK_AFTER_MS;
}

export type ResultadoRodadaItem = {
  id: string;
  ok: boolean;
  /** Falha retryable com cara de rede (offline/timeout/Failed to fetch). */
  netFail: boolean;
};

/**
 * IDs cujo netFails deve incrementar: só os que falharam com cara de rede numa
 * rodada em que ALGUM item foi aceito. Se nada passou, a falha é da rede.
 */
export function incrementosNetFails(resultados: ResultadoRodadaItem[]): string[] {
  const redeFuncionou = resultados.some((r) => r.ok);
  if (!redeFuncionou) return [];
  return resultados.filter((r) => !r.ok && r.netFail).map((r) => r.id);
}

export type DecisaoFalha =
  // Offline de verdade: item volta a "pending" e a rodada para (break).
  | { acao: "parar_fila" }
  // Falha com cara de rede estando online: item volta a "pending" e a fila
  // segue (continue). netFails é decidido no fim da rodada.
  | { acao: "rede_continua" }
  // Erro retryable NÃO-rede (5xx/429/408): conta tries.
  | { acao: "retentar" }
  // Recusa definitiva (banco/validação) ou tries esgotadas: vira "error".
  | { acao: "erro_final" };

export function decidirFalha(o: {
  online: boolean;
  retry: boolean;
  netFail: boolean;
  tries: number;
  maxTries?: number;
}): DecisaoFalha {
  const maxTries = o.maxTries ?? MAX_TRIES;
  if (o.netFail) {
    // Cara de rede: nunca "error", por mais rodadas que passem.
    return o.online ? { acao: "rede_continua" } : { acao: "parar_fila" };
  }
  if (o.retry && o.tries + 1 < maxTries) return { acao: "retentar" };
  return { acao: "erro_final" };
}
