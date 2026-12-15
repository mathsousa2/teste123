import { useEffect, useState } from "react";

import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

/**
 * Abertura do M4 Zelo (rebranding interno, 08/12/2026): no padrão do kit —
 * fundo do tema (claro ou escuro pela Aparência), o ícone do módulo e o nome
 * «M4 Zelo». Sem brilho nem pulso de neon (manual 3.6); só o indicador de
 * carregamento, sóbrio, na cor do módulo. Tempos mantidos (fade 1400 ms,
 * some 1900 ms).
 */
export function CareSplash() {
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setFading(true), 1400);
    const t2 = window.setTimeout(() => setGone(true), 1900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (gone) return null;

  const module = MODULES.care;

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-5 bg-background p-6 text-foreground"
      style={{
        opacity: fading ? 0 : 1,
        transition: "opacity .45s ease",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      <style>{`@keyframes m4zelo-spin { to { transform: rotate(360deg); } }`}</style>

      <ModuleIcon module={module} size={82} />

      <div className="text-center">
        <ModuleWordmark
          module={module}
          className="font-display text-xl font-extrabold tracking-tight"
        />
        <div className="mt-2 text-xs tracking-[0.03em] text-muted-foreground">Manutenção</div>
      </div>

      <div
        className="absolute bottom-11 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full border-2 border-border border-t-primary"
        style={{ animation: "m4zelo-spin .9s linear infinite" }}
      />
    </div>
  );
}
