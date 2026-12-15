/**
 * Cores da PLANTA do M4 Zelo (Mapa da unidade) — decisão do Gustavo em
 * 08/12/2026: «Claro 1 · Planta de papel» no claro, «Escuro 1 · Marinho» no
 * escuro (mockups: https://claude.ai/artifact/6GK5SLk3N7f5TYdYZiPe6r).
 *
 * - Só o que pede atenção ganha cor; máquina funcionando é neutra.
 * - Fora do manual entram só ocre (manutenção) e terracota (parada), puxadas
 *   para a terra da paleta M4 — nada de neon, vermelho puro ou âmbar de sistema.
 * - O mapa NÃO marca setores (nada de «Musculação», «Cardio»…): na visão normal
 *   a zona é só o CONTORNO (linha da planta), sem cor nem nome; preenchimento só
 *   ao posicionar máquina e ao editar a planta.
 *
 * Em hex/rgba, não var(): o SVG é pintado por atributo e o arrasto lê e
 * reescreve esses atributos (`getAttribute("fill")`).
 */
export type EstadoMapa = "ok" | "manutencao" | "parado";
export type CorMaquina = { fill: string; stroke: string; texto: string };

export type PaletaMapa = {
  chao: string;
  parede: string;
  escada: string;
  maquina: Record<EstadoMapa, CorMaquina>;
  /** Ponto (zoom longe): o contorno é o chão. */
  contornoPonto: string;
  selecao: string;
  selecaoHalo: string;
  /** Posição válida / inválida ao posicionar ou arrastar. */
  valido: { fill: string; stroke: string };
  invalido: { fill: string; stroke: string };
  /** Contorno das zonas na visão normal: só linha, sem preenchimento e sem nome
   *  (na planta da RDP ele faz as vezes de parede onde o desenho das paredes falha). */
  contornoZona: string;
  /** Zona onde cabe máquina / zona sem máquina, ao posicionar ou editar. */
  zonaMaq: { fill: string; stroke: string };
  zonaOutra: { fill: string; stroke: string };
  edicao: string;
  edicaoSuave: string;
  rotuloEdicao: string;
  arestaEdicao: string;
  verticeHover: string;
};

const OCRE = "#E8C27A";

export const MAPA_CLARO: PaletaMapa = {
  chao: "#F4F1EA",
  parede: "#0F2E3D",
  escada: "rgba(15,46,61,0.45)",
  maquina: {
    ok: { fill: "#FFFFFF", stroke: "#A9BCC1", texto: "#0F2E3D" },
    manutencao: { fill: OCRE, stroke: "#B8913F", texto: "#0F2E3D" },
    parado: { fill: "#A8452F", stroke: "#8E3826", texto: "#FFFFFF" },
  },
  contornoPonto: "#F4F1EA",
  selecao: "#0E819D",
  selecaoHalo: "rgba(14,129,157,0.16)",
  valido: { fill: "rgba(14,129,157,0.22)", stroke: "rgba(14,129,157,0.9)" },
  invalido: { fill: "rgba(168,69,47,0.28)", stroke: "#A8452F" },
  contornoZona: "rgba(15,46,61,0.6)",
  zonaMaq: { fill: "rgba(127,163,168,0.16)", stroke: "rgba(127,163,168,0.7)" },
  zonaOutra: { fill: "rgba(15,46,61,0.04)", stroke: "rgba(15,46,61,0.25)" },
  edicao: "#0E819D",
  edicaoSuave: "rgba(14,129,157,0.14)",
  rotuloEdicao: "rgba(244,241,234,0.95)",
  arestaEdicao: "rgba(15,46,61,0.45)",
  verticeHover: "#0F2E3D",
};

export const MAPA_ESCURO: PaletaMapa = {
  chao: "#133748",
  parede: "#7FA3A8",
  escada: "rgba(127,163,168,0.5)",
  maquina: {
    ok: { fill: "#24495B", stroke: "#3B6475", texto: "#F4F1EA" },
    manutencao: { fill: OCRE, stroke: "#C9A35C", texto: "#0F2E3D" },
    parado: { fill: "#E08B73", stroke: "#C9725B", texto: "#0F2E3D" },
  },
  contornoPonto: "#133748",
  selecao: "#90D67C",
  selecaoHalo: "rgba(144,214,124,0.2)",
  valido: { fill: "rgba(144,214,124,0.25)", stroke: "rgba(144,214,124,0.9)" },
  invalido: { fill: "rgba(224,139,115,0.3)", stroke: "#E08B73" },
  contornoZona: "rgba(127,163,168,0.75)",
  zonaMaq: { fill: "rgba(127,163,168,0.13)", stroke: "rgba(127,163,168,0.6)" },
  zonaOutra: { fill: "rgba(244,241,234,0.03)", stroke: "rgba(244,241,234,0.2)" },
  edicao: "#56A7BA",
  edicaoSuave: "rgba(86,167,186,0.14)",
  rotuloEdicao: "rgba(19,55,72,0.95)",
  arestaEdicao: "rgba(244,241,234,0.55)",
  verticeHover: "#F4F1EA",
};

/** Status legado (ex.: interdicao_solicitada) cai em manutenção, como antes. */
export function estadoMapa(status: string): EstadoMapa {
  return status === "ok" || status === "parado" ? status : "manutencao";
}
