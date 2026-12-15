// Quanto custa cada chamada à IA — conta pura, para registrar e para o painel.
//
// Preços por milhão de tokens, em dólar (tabela da Anthropic, conferida em
// 06/12/2026). Escrita no cache de 5 min = 1,25 × entrada.

export type PrecoModelo = { entrada: number; saida: number; cacheLeitura: number; cacheEscrita: number };

export const PRECOS_IA: Record<string, PrecoModelo> = {
  "claude-sonnet-5-5": { entrada: 2, saida: 10, cacheLeitura: 0.1, cacheEscrita: 2.5 },
  "claude-sonnet-5": { entrada: 2, saida: 10, cacheLeitura: 0.2, cacheEscrita: 2.5 },
  "claude-opus-5-5": { entrada: 4, saida: 20, cacheLeitura: 0.2, cacheEscrita: 5 },
  "claude-opus-4-8": { entrada: 5, saida: 25, cacheLeitura: 0.5, cacheEscrita: 6.25 },
};

/** Como a API devolve em `usage` (campos ausentes = 0). */
export type UsoDaChamada = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

export type LinhaUso = {
  modelo: string;
  entrada: number;
  cacheEscrita: number;
  cacheLeitura: number;
  saida: number;
  /** `null` = modelo fora da tabela: os tokens ficam, o valor não é inventado. */
  custoUsd: number | null;
};

const n = (v: number | null | undefined) => (typeof v === "number" && v > 0 ? v : 0);

export function linhaDeUso(modelo: string, u: UsoDaChamada | null | undefined): LinhaUso {
  const entrada = n(u?.input_tokens);
  const cacheEscrita = n(u?.cache_creation_input_tokens);
  const cacheLeitura = n(u?.cache_read_input_tokens);
  const saida = n(u?.output_tokens);
  const p = PRECOS_IA[modelo];
  const custoUsd = p
    ? Math.round(
        ((entrada * p.entrada + cacheEscrita * p.cacheEscrita + cacheLeitura * p.cacheLeitura + saida * p.saida) / 1e6) * 1e6,
      ) / 1e6
    : null;
  return { modelo, entrada, cacheEscrita, cacheLeitura, saida, custoUsd };
}

/** Câmbio só para mostrar «≈ R$» no painel; o registrado é sempre em dólar. */
export const DOLAR_EM_REAIS = 5.2;
