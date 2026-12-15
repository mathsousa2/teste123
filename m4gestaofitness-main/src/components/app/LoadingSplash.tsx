import { useEffect, useState } from "react";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

// Carregamento do M4 Contas no padrão do kit (rebranding interno, 08/12/2026):
// fundo do tema (claro/escuro pela Aparência), o ícone e o nome do módulo
// saídos da ficha, e a linha do gráfico na cor do módulo (`--primary`). Sem
// brilho: só a linha e uma área chapada bem suave por baixo.

const CONTAS = MODULES.finance;

const PX = [8, 34, 60, 86, 112, 138];
const PY = [50, 46, 48, 34, 28, 12];
function interp(x: number) {
  if (x <= PX[0]) return PY[0];
  for (let i = 0; i < PX.length - 1; i++) {
    if (x <= PX[i + 1]) {
      const t = (x - PX[i]) / (PX[i + 1] - PX[i]);
      return PY[i] + t * (PY[i + 1] - PY[i]);
    }
  }
  return PY[PY.length - 1];
}

export function LoadingSplash() {
  const [p, setP] = useState(0);
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const dur = 1800;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const pr = Math.min((t - t0) / dur, 1);
      const e = 1 - Math.pow(1 - pr, 2);
      setP(e);
      if (pr < 1) raf = requestAnimationFrame(step);
      else {
        window.setTimeout(() => setFading(true), 320);
        window.setTimeout(() => setGone(true), 780);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (gone) return null;
  const x = 8 + p * 130;
  const y = interp(x);
  const pct = Math.round(p * 100);

  return (
    <div
      aria-hidden
      className="bg-background text-foreground"
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        display: "flex", flexDirection: "column", alignItems: "center",
        padding: "calc(64px + env(safe-area-inset-top)) 24px calc(40px + env(safe-area-inset-bottom))",
        opacity: fading ? 0 : 1, transition: "opacity .42s ease",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, marginTop: "13vh" }}>
        <ModuleIcon module={CONTAS} size={86} />
        <div style={{ textAlign: "center" }}>
          <ModuleWordmark module={CONTAS} className="font-display text-2xl font-extrabold leading-none tracking-tight" />
          <div className="mt-2 text-xs font-semibold uppercase tracking-[0.36em] text-muted-foreground">
            Financeiro
          </div>
        </div>
      </div>

      <div style={{ marginTop: "auto", width: "100%", maxWidth: 320 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
          <span className="text-[11px] text-muted-foreground">consolidando resultados…</span>
          <span className="font-mono text-sm text-primary">{pct}%</span>
        </div>
        <svg viewBox="0 0 150 60" width="100%" height="74" preserveAspectRatio="none" aria-hidden>
          <line x1="0" y1="56" x2="150" y2="56" stroke="var(--border)" strokeWidth="1" />
          <clipPath id="m4cgrev"><rect x="0" y="0" width={x} height="60" /></clipPath>
          <g clipPath="url(#m4cgrev)">
            <polygon points="8,56 8,50 34,46 60,48 86,34 112,28 138,12 138,56" fill="var(--primary)" fillOpacity="0.12" />
            <polyline points="8,50 34,46 60,48 86,34 112,28 138,12" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx={x} cy={y} r="3.6" fill="var(--primary)" />
        </svg>
      </div>
    </div>
  );
}
