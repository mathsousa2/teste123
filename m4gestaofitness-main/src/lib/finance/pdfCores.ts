/**
 * Cores dos documentos do M4 Contas fora da tela (PDF e planilha).
 * Rebranding interno (08/12/2026): documento é CLARO — fundo branco, texto no
 * marinho da M4, cabeçalho/acento na cor do Contas (lida da ficha do módulo,
 * nunca escrita aqui). Positivo é azul no Contas (decisão do Gustavo, 24/11);
 * negativo é o vermelho semântico do tema claro.
 */
import { MODULES } from "@/lib/modules/registry";

export type Rgb = [number, number, number];

export function hexParaRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** «FF» + hex sem #, maiúsculo — o formato ARGB do ExcelJS. */
export function hexParaArgb(hex: string): string {
  return `FF${hex.replace("#", "").toUpperCase()}`;
}

const C = MODULES.finance.cores;

export const HEX = {
  /** fundo de cabeçalho de tabela e faixa (texto branco passa 4,5:1) */
  acento: C.acento,
  /** cor do Contas como TEXTO no branco */
  tinta: C.tinta,
  marinho: "#0F2E3D",
  texto: "#3C5560",
  muted: "#5B6E75",
  linha: "#D6D0C5",
  creme: "#F4F1EA",
  positivo: C.positivo ?? "#1E5F9E",
  negativo: "#B42318",
} as const;

export const PDF = {
  acento: hexParaRgb(HEX.acento),
  tinta: hexParaRgb(HEX.tinta),
  marinho: hexParaRgb(HEX.marinho),
  texto: hexParaRgb(HEX.texto),
  muted: hexParaRgb(HEX.muted),
  linha: hexParaRgb(HEX.linha),
  creme: hexParaRgb(HEX.creme),
  positivo: hexParaRgb(HEX.positivo),
  negativo: hexParaRgb(HEX.negativo),
} as const;
