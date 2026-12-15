import type React from "react";

// Constelação M4 — grafismo modular do Brandbook M4 v1.0 (p. 49, 23/11/2026).
// Geometria exata do kit oficial: `04. Padronagem/03. SVG/Padronagem_M4_03.svg`
// (24 círculos; os do centro são maiores — «a informação ganha força quando se
// concentra num só lugar»). O manual pede: textura de fundo, inteira ou
// recortada nas bordas, sem distorcer, girar nem trocar as cores da paleta.

const CIRCULOS: readonly (readonly [number, number, number])[] = [
  [872.73, 56.71, 37],
  [1071.53, 56.71, 37],
  [651.26, 236.21, 41.33],
  [872.73, 236.21, 52.62],
  [1071.53, 236.21, 52.62],
  [1268.34, 236.21, 41.33],
  [467.82, 432.49, 36.02],
  [651.26, 432.49, 50.95],
  [871.1, 428.08, 62.11],
  [1071.53, 432.49, 67.93],
  [1268.34, 432.49, 50.95],
  [1452.18, 432.49, 36.02],
  [467.82, 625.29, 36.02],
  [651.26, 625.29, 50.95],
  [872.73, 625.29, 67.93],
  [1068.94, 625.92, 62.11],
  [1268.34, 625.29, 50.95],
  [1452.18, 625.29, 36.02],
  [651.26, 838.51, 41.33],
  [872.73, 838.51, 52.62],
  [1071.53, 838.51, 52.62],
  [1268.34, 838.51, 41.33],
  [872.73, 1023.29, 37],
  [1071.53, 1023.29, 37],
];

/** Recorte do viewBox do kit (1920×1080) à volta dos círculos. */
const VIEWBOX = "430 18 1060 1044";

/**
 * `cintilar` (08/12/2026, pedido do Gustavo: «estrelas não respiram»): cada
 * círculo ganha um tempo e um atraso próprios (fixos, não sorteados a cada
 * render) para piscar em verde fora de sincronia. Quem anima é o CSS da tela
 * (hub.css), que também decide em que largura e respeita «reduzir movimento».
 */
export function ConstelacaoM4({
  className,
  cor = "var(--nevoa)",
  cintilar = false,
}: {
  className?: string;
  cor?: string;
  cintilar?: boolean;
}) {
  return (
    <svg className={className} viewBox={VIEWBOX} fill={cor} aria-hidden="true" focusable="false">
      {CIRCULOS.map(([cx, cy, r], i) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={r}
          style={cintilar ? (ritmo(i) as React.CSSProperties) : undefined}
        />
      ))}
    </svg>
  );
}

/** Tempo de 5 a 11 s e atraso negativo, fixos por círculo (sequência pseudoaleatória). */
function ritmo(i: number) {
  let s = (i + 1) * 7919;
  const prox = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  return { "--m4-cint-t": `${(5 + prox() * 6).toFixed(1)}s`, "--m4-cint-d": `${(-prox() * 11).toFixed(1)}s` };
}
