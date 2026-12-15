export type LabelColorMode = "rgb" | "cmyk" | "pantone";
export type LabelPalette = { amber: string; dark: string; seal: string };

export const LABEL_PALETTES: Record<LabelColorMode, LabelPalette> = {
  rgb: { amber: "#f0a830", dark: "#100e0b", seal: "#1c1917" },
  cmyk: { amber: "#f0a830", dark: "#100e0b", seal: "#1c1917" },
  pantone: { amber: "#eeaf30", dark: "#0f0c0a", seal: "#171310" },
};

export const LABEL_MODE_INFO: Record<
  LabelColorMode,
  { titulo: string; resumo: string; specs: string[] }
> = {
  rgb: {
    titulo: "RGB",
    resumo: "Uso interno / impressora comum",
    specs: [
      "Cores de tela (#F0A830 âmbar, #100E0B fundo)",
      "Sem sangria — corte manual",
      "Ideal para conferência e impressão caseira",
    ],
  },
  cmyk: {
    titulo: "CMYK",
    resumo: "Impressão digital em gráfica (recomendado)",
    specs: [
      "Âmbar C0 M30 Y80 K6",
      "Fundo em PRETO RICO C40 M30 Y30 K100 (não usar K100 sozinho: fica acinzentado)",
      "Selo K90",
      "Branco = vinil sem tinta",
      "Sangria 3 mm incluída",
      "Exige impressão de DADOS VARIÁVEIS (cada etiqueta tem QR e número diferentes)",
    ],
  },
  pantone: {
    titulo: "Pantone",
    resumo: "Tinta especial (serigrafia/offset)",
    specs: [
      "Tinta 1: PANTONE 143 C (moldura, texto Care, borda do selo, número)",
      "Tinta 2: PANTONE Black 7 C em DUPLA PASSAGEM (fundo, selo, módulos do QR) — uma passagem só fica clara e lava a peça",
      "Branco = vinil sem tinta",
      "Sangria 3 mm incluída",
      "ATENÇÃO: serigrafia normalmente NÃO faz dados variáveis — confirmar com a gráfica antes",
    ],
  },
};
