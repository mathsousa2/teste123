// Paleta categórica e estilos de tooltip compartilhados entre gráficos Recharts.
//
// Rebranding interno (08/12/2026): as séries leem os TOKENS do tema M4, então
// o mesmo gráfico vale no claro e no escuro (Aparência). A paleta é a do
// manual: a cor do Contas (`--primary`), a névoa, o marinho (`--foreground`:
// marinho no claro, creme no escuro), o positivo (azul no Contas — decisão do
// Gustavo, 24/11) e o alerta; depois, os mesmos tons suavizados por color-mix.
// Vermelho (`--negative`) NÃO entra na paleta categórica: é semântico
// (prejuízo/erro) e só aparece onde o número é negativo — use `SERIE.negativo`.
// ⚠️ O índice 3 é usado pelo portal para «Caixa gerado» e não pode colidir com
// `--primary` nem `--positive` (as outras duas curvas do mesmo gráfico).

const suave = (cor: string, pct: number) => `color-mix(in srgb, ${cor} ${pct}%, var(--background))`;

/** Cores com papel fixo nos gráficos do Contas. */
export const SERIE = {
  contas: "var(--primary)",
  nevoa: "var(--nevoa)",
  marinho: "var(--foreground)",
  positivo: "var(--positive)",
  negativo: "var(--negative)",
  alerta: "var(--warning)",
  neutro: "var(--muted-foreground)",
} as const;

export const CHART_PALETTE = [
  SERIE.contas,
  SERIE.nevoa,
  SERIE.alerta,
  SERIE.marinho,
  SERIE.positivo,
  suave(SERIE.contas, 55),
  suave(SERIE.nevoa, 55),
  suave(SERIE.marinho, 45),
  suave(SERIE.positivo, 55),
  suave(SERIE.alerta, 55),
  suave(SERIE.contas, 30),
  suave(SERIE.marinho, 25),
] as const;

export const TOOLTIP_CONTENT_STYLE = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
} as const;

export const TOOLTIP_ITEM_STYLE = { color: "var(--popover-foreground)" } as const;
export const TOOLTIP_LABEL_STYLE = { color: "var(--popover-foreground)" } as const;

export function paletteColor(index: number): string {
  return CHART_PALETTE[index % CHART_PALETTE.length];
}
