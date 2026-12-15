// O texto da linha de carregamento acompanha o que está sendo feito.
// Módulo puro: decide pela PERGUNTA, porque a ferramenta só se conhece depois
// que a resposta chega — e a linha precisa aparecer antes disso.

export const CARREGANDO_PADRAO = "Consultando…";
export const CARREGANDO_CONTRATOS = "Consultando contratos…";
export const CARREGANDO_SIMULACAO = "Simulando amortização…";

/** Atraso, em milissegundos, entre a bolha do usuário e a linha de carregamento. */
export const ATRASO_CARREGAMENTO_MS = 450;

function normalizar(t: string): string {
  return String(t ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function textoDeCarregamento(pergunta: string): string {
  const q = normalizar(pergunta);
  if (/(amortiz|aporte|quitar tudo|quito tudo|quando .*(quito|acaba)|simul)/.test(q)) {
    return CARREGANDO_SIMULACAO;
  }
  if (/(contrato|financiamento|divida|saldo devedor|parcela|quitar|finame|cdc|leasing|quanto (eu |a gente |nos )?dev)/.test(q)) {
    return CARREGANDO_CONTRATOS;
  }
  return CARREGANDO_PADRAO;
}
