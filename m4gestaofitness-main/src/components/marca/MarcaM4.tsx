// Símbolo M4 — os dois traçados vêm de m4-logo-*.svg (kit de marca, 11/11/2026).
// Mesma geometria em todo lugar; só as cores mudam por fundo.

export const M_PATH =
  "M 167.25 76.5 L 185.746094 94.753906 L 196.1875 104.90625 L 174.238281 134.222656 L 167.890625 128.597656 L 167.890625 188.683594 L 135.226562 188.683594 L 135.226562 91.484375 C 135.226562 83.207031 141.929688 76.5 150.203125 76.5 L 167.253906 76.5 Z";
export const QUATRO_PATH =
  "M 271.679688 140.738281 L 271.679688 189.597656 L 239.378906 189.597656 L 239.378906 159.824219 C 238.871094 159.789062 238.359375 159.757812 237.847656 159.734375 L 203.117188 159.734375 L 180 139.378906 L 230.855469 75.59375 L 269.867188 75.59375 L 231.578125 124.0625 L 255.007812 124.0625 C 264.214844 124.0625 271.679688 131.53125 271.679688 140.738281 Z";

export const MARCA_VIEWBOX = "135.2 75.5 136.5 114.1";

export function SimboloM4({
  m,
  quatro,
  className,
  titulo = "M4",
}: {
  m: string;
  quatro: string;
  className?: string;
  titulo?: string;
}) {
  return (
    <svg
      viewBox={MARCA_VIEWBOX}
      className={className}
      {...(titulo ? { role: "img", "aria-label": titulo } : { "aria-hidden": true })}
    >
      <path fill={m} d={M_PATH} />
      <path fill={quatro} d={QUATRO_PATH} />
    </svg>
  );
}

/**
 * Padronagem «escada» do kit oficial (Padronagem_M4_02.svg, 12/11/2026): os 10
 * círculos do designer, recortados ao próprio desenho. Antes era uma
 * aproximação 5×5 feita a partir da apresentação. O círculo do meio do designer
 * vinha 10 unidades fora da grade e foi alinhado. Serve à tela (PontosM4) e ao
 * canvas dos PNG (desenharPontosM4).
 */
export const PONTOS_ESCADA: readonly (readonly [number, number, number])[] = [
  [1013.4, 63.6, 63.6],
  [710.5, 365.7, 104.6],
  [1013.4, 365.7, 78.4],
  [404.5, 662.5, 104.6],
  [710.5, 662.5, 94.9],
  [1013.4, 662.5, 78.4],
  [63.6, 990.6, 63.6],
  [404.5, 990.6, 81.0],
  [710.5, 990.6, 81.0],
  [1013.4, 990.6, 63.6],
];
export const PONTOS_VIEWBOX = { w: 1092, h: 1072 } as const;

export function PontosM4({ className, cor }: { className?: string; cor?: string }) {
  return (
    <svg
      viewBox={`0 0 ${PONTOS_VIEWBOX.w} ${PONTOS_VIEWBOX.h}`}
      className={className}
      fill={cor}
      aria-hidden="true"
    >
      {PONTOS_ESCADA.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
      ))}
    </svg>
  );
}

/** A mesma escada no canvas: (x, y) = canto de cima à esquerda, `larg` em px. */
export function desenharPontosM4(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  larg: number,
  cor: string,
) {
  const k = larg / PONTOS_VIEWBOX.w;
  ctx.save();
  ctx.fillStyle = cor;
  for (const [cx, cy, r] of PONTOS_ESCADA) {
    ctx.beginPath();
    ctx.arc(x + cx * k, y + cy * k, r * k, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
