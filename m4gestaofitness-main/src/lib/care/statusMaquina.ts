// Ordem de gravidade do status da máquina. O status só pode "escalar"
// (ficar mais grave) — nunca ser rebaixado por um relato sincronizado
// fora de ordem da fila offline.

export type StatusMaquina = "ok" | "manutencao" | "interdicao_solicitada" | "parado";

export const ORDEM_STATUS: Record<StatusMaquina, number> = {
  ok: 0,
  manutencao: 1,
  interdicao_solicitada: 2,
  parado: 3,
};

function normalizar(s: string | null | undefined): StatusMaquina {
  return s != null && s in ORDEM_STATUS ? (s as StatusMaquina) : "ok";
}

/** Vence o status mais grave. Valor desconhecido é tratado como "ok". */
export function escalarStatusMaquina(
  atual: string | null | undefined,
  novo: string,
): StatusMaquina {
  const a = normalizar(atual);
  const n = normalizar(novo);
  return ORDEM_STATUS[n] >= ORDEM_STATUS[a] ? n : a;
}

/** Status que o novo pode sobrescrever (todos estritamente menos graves). */
export function statusesAbaixoDe(novo: string): StatusMaquina[] {
  const r = ORDEM_STATUS[normalizar(novo)];
  return (Object.keys(ORDEM_STATUS) as StatusMaquina[]).filter(
    (s) => ORDEM_STATUS[s] < r,
  );
}

// ---- Status derivado das ocorrências abertas ------------------------------

/** Resumo mínimo de uma ocorrência para derivar o status da máquina. */
export type OcorrenciaResumo = {
  usage_answer: string | null;
  interdiction_status: string | null;
  station_label?: string | null;
};

/**
 * Status mínimo que as ocorrências abertas impõem à máquina:
 * - interdição (confirmada ou solicitada) → "parado"; em máquina de várias
 *   estações com interdição só em algumas → "manutencao" (parcial);
 * - qualquer outra ocorrência aberta (ex.: ressalva) → "manutencao";
 * - nenhuma aberta → "ok".
 */
export function statusImplicadoPelasOcorrencias(
  abertas: readonly OcorrenciaResumo[],
  estacoes?: number | null,
): StatusMaquina {
  if (abertas.length === 0) return "ok";
  const interd = abertas.filter(
    (o) =>
      o.usage_answer === "interditar" &&
      (o.interdiction_status === "confirmada" || o.interdiction_status === "solicitada"),
  );
  if (interd.length > 0) {
    const total = Math.max(1, estacoes ?? 1);
    if (total > 1) {
      const maquinaToda = interd.some((o) => !o.station_label);
      if (!maquinaToda) {
        const rotulos = new Set(interd.map((o) => o.station_label as string));
        if (rotulos.size < total) return "manutencao"; // interdição parcial
      }
    }
    return "parado";
  }
  return "manutencao";
}

/**
 * Pode gravar `novoStatus` na máquina? Escalar (ficar mais grave) sempre pode;
 * rebaixar só quando não contradiz o que as ocorrências abertas impõem.
 */
export function podeRebaixarStatus(
  abertas: readonly OcorrenciaResumo[],
  novoStatus: string,
  estacoes?: number | null,
): boolean {
  const implicado = statusImplicadoPelasOcorrencias(abertas, estacoes);
  return ORDEM_STATUS[normalizar(novoStatus)] >= ORDEM_STATUS[implicado];
}
