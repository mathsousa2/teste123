// Símbolo da MENSA, a IA do M4 Contas (era o Orion até o rebranding de
// 08/12/2026). Geometria EXATA do kit final: `~/Downloads/M4 2/02. Logotipos/
// 02. Módulos/04. Contas/04. Mensa` → `public/marca/ias/mensa.svg` — disco
// #477C3E (a cor do Contas) com os três pontos da constelação em branco.
// Os nomes dos componentes (OrionMark, OrionLogo…) ficaram: só o desenho mudou.
//
// Coordenadas do kit (viewBox 57,42…1022,58) levadas para 0…100.

const DISCO = "#477C3E";
const PONTO = "#FFFFFF";
const PONTOS = [
  { cx: 54.9, cy: 18.61, r: 2.48 },
  { cx: 72.92, cy: 54.37, r: 3.31 },
  { cx: 24.67, cy: 58.49, r: 4.92 },
];

function a11y(title?: string) {
  return {
    role: title ? ("img" as const) : ("presentation" as const),
    "aria-hidden": title ? undefined : true,
    "aria-label": title,
  };
}

/** Marca pequena (gatilho, cabeçalho de painel): o disco do kit. */
export function OrionMark({
  className,
  title,
}: {
  className?: string;
  title?: string;
  /** Mantido por compatibilidade; o símbolo do kit é um só. */
  sealed?: boolean;
}) {
  return <OrionLogoSvg className={className} title={title} />;
}

function OrionLogoSvg({ className, title, size }: { className?: string; title?: string; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} {...a11y(title)}>
      {title ? <title>{title}</title> : null}
      <circle cx="50" cy="50" r="50" fill={DISCO} />
      <g fill={PONTO}>
        {PONTOS.map((e) => (
          <circle key={`${e.cx}-${e.cy}`} cx={e.cx} cy={e.cy} r={e.r} />
        ))}
      </g>
    </svg>
  );
}

/** LOGO com disco. Nunca anima. */
export function OrionLogo({ size = 60, className, title }: { size?: number; className?: string; title?: string }) {
  return <OrionLogoSvg size={size} className={className} title={title} />;
}

/**
 * Os três pontos da constelação, SEM o disco, na cor do Contas: vivem dentro da
 * conversa (girando no carregamento, parados como avatar da resposta). O quadro
 * é recortado em volta dos pontos para eles lerem em 25 px; o giro é em torno
 * do centro do recorte. Com prefers-reduced-motion, fica parado.
 */
export function OrionEstrelas({
  size = 25,
  girando = false,
  className,
}: {
  size?: number;
  girando?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="18 8 62 62"
      width={size}
      height={size}
      className={className}
      aria-hidden
      style={{ overflow: "visible" }}
    >
      <style>{`
@keyframes orion-orbita { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.orion-orbita { transform-box: view-box; transform-origin: 49px 39px; }
@media (prefers-reduced-motion: no-preference) {
  .orion-orbita.girando { animation: orion-orbita 2.4s linear infinite; }
}`}</style>
      <g className={`orion-orbita${girando ? " girando" : ""}`} fill={DISCO}>
        {PONTOS.map((e) => (
          <circle key={`${e.cx}-${e.cy}`} cx={e.cx} cy={e.cy} r={e.r} />
        ))}
      </g>
    </svg>
  );
}

/**
 * A linha de carregamento dentro da conversa: os pontos girando em 25px
 * ao lado do texto. Some da conversa quando a resposta chega — não é histórico.
 */
export function OrionLoading({ label, className }: { label: string; className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`} aria-live="polite">
      <OrionEstrelas size={25} girando />
      <span className="text-muted-foreground" style={{ fontSize: "12.5px" }}>
        {label}
      </span>
    </div>
  );
}
