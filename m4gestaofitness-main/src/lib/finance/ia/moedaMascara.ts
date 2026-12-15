// Máscara brasileira de moeda para o campo de aporte do Orion.
// A pessoa digita só dígitos: os dois últimos são centavos, ponto separa
// milhar e vírgula separa decimal. Nada de valor sugerido.

export const APORTE_MINIMO_CENTAVOS = 100; // R$ 1,00

/** Só os dígitos importam; o resto é descartado. */
export function centavosDoTexto(texto: string): number {
  const d = String(texto ?? "").replace(/\D/g, "").slice(0, 15);
  return d ? Number(d) : 0;
}

export function formatarCentavos(centavos: number): string {
  if (!centavos) return "";
  const v = Math.trunc(Math.abs(centavos));
  const inteiro = Math.trunc(v / 100).toLocaleString("pt-BR");
  const cent = String(v % 100).padStart(2, "0");
  return `R$ ${inteiro},${cent}`;
}

/** Texto digitado → texto exibido. */
export function mascararMoeda(texto: string): string {
  return formatarCentavos(centavosDoTexto(texto));
}

export function reaisDeCentavos(centavos: number): number {
  return centavos / 100;
}

export function aporteValido(centavos: number): boolean {
  return centavos >= APORTE_MINIMO_CENTAVOS;
}
