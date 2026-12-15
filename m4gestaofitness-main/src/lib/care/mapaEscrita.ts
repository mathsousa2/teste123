// Regra única de escrita no mapa (map_x/map_y/rotação) e apuração de lotes de
// writes do supabase-js — que NUNCA lança, devolve { data, error }.
// Usado por src/routes/care.equipamentos.tsx: arrasto, teclado, rotação,
// carimbo, remoção e swap passam pelo mesmo caminho (aplicarMovimentoMapa).

export type EscritaMapa = "negado" | "direto" | "proposta";

/**
 * Quem pode escrever no mapa, e como:
 * - gestão (admin / gerente geral / gerente da unidade) → grava direto;
 * - líder sem gestão na unidade → grava proposta (proposed_* + evento, aguarda aprovação);
 * - demais papéis (professor, técnico, estagiário, sem papel) → não escreve.
 */
export function decidirEscritaMapa(opts: {
  podeGerenciar: boolean;
  propoeApenas: boolean;
}): EscritaMapa {
  if (opts.podeGerenciar) return "direto";
  if (opts.propoeApenas) return "proposta";
  return "negado";
}

export type ResultadoWrite = { error?: { message?: string } | null };

export type ApuracaoLote = {
  /** Writes aceitos pelo banco. */
  ok: number;
  /** Writes recusados (RLS, rede, etc.). */
  falhas: number;
  /** Mensagem da primeira falha, para o toast; null se não houve falha. */
  mensagem: string | null;
};

/**
 * Apura um lote de respostas do supabase-js. Sucesso só se conta pelo que
 * passou: sem essa conferência, um lote 100% recusado pelo RLS vira toast de
 * sucesso e a UI reverte no refetch seguinte, sem explicação.
 */
export function apurarLote(resultados: readonly ResultadoWrite[]): ApuracaoLote {
  const falhosos = resultados.filter((r) => r.error);
  return {
    ok: resultados.length - falhosos.length,
    falhas: falhosos.length,
    mensagem: falhosos[0]?.error?.message ?? null,
  };
}
