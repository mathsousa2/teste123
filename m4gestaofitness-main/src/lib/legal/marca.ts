import type { CSSProperties } from "react";
import { MODULES } from "@/lib/modules/registry";

// Identidade visual do M4 Acordo — paleta do kit final (08/12/2026):
// #1E3547 · #0B3A5E · #2878C0 (`M4 2/02. Logotipos/02. Módulos/01. Acordo/02. Cores`).
// A cor do módulo, por dentro, vem do registry (`MODULES.legal.cores`) e do
// token `--primary`; estas constantes ficam para os poucos lugares que precisam
// do VALOR (fora de CSS). Antes eram o azul #468ADD sobre o quadrado #1A2130.
export const LEGAL_AZUL = "#2878C0";
export const LEGAL_QUADRADO_BG = "#0B3A5E";
export const LEGAL_QUADRADO_BORDA = "#0B3A5E";
/** Onde houver nome, é "M4 Acordo" — nunca só "Legal". */
export const LEGAL_NOME = "M4 Acordo";
/** Traço dos ícones lucide do Acordo. */
export const LEGAL_TRACO = 1.9;

// ── Peças do Acordo que aparecem DENTRO de outro módulo ──────────────────────
// O selo do cadastro (LegalMarcaBotao) e o painel de envio
// (ImportarContratoPanel) moram também no M4 Contas, onde `--primary` é o
// verde do Contas. Ali a cor do Acordo não pode vir do token: vem do registry.
// Texto: `className="m4-cor-modulo"` + `style={ACORDO_COR_TEXTO}` — a tinta no
// claro e o tom clareado no escuro (area.css). Botão cheio: o acento do kit com
// o texto do par, que passa AA nos dois modos.

const CORES_ACORDO = MODULES.legal.cores;
export const ACORDO_ACENTO = CORES_ACORDO.acento;
export const ACORDO_COR_TEXTO = {
  ["--cor-claro" as string]: CORES_ACORDO.tinta,
  ["--cor-escuro" as string]: CORES_ACORDO.acentoEscuro,
} as CSSProperties;
export const ACORDO_BOTAO: CSSProperties = {
  background: CORES_ACORDO.acento,
  color: CORES_ACORDO.acentoTexto,
};
