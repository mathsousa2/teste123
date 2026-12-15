import { useEffect, useState } from "react";
import { MODULES } from "@/lib/modules/registry";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";

const modulo = MODULES.legal;

/**
 * Tela de carregamento do M4 Acordo.
 * Molde do CareSplash: mesmos tempos (fading 1400 ms, gone 1900 ms, opacidade
 * .45s), mesmo position:fixed/inset:0/zIndex:9999, mesma roda de 12 traços.
 *
 * Rebranding interno (08/12/2026): a marca é o ícone do kit (`ModuleIcon` — o
 * símbolo da submarca sobre o quadrado escuro da paleta), não mais a balança
 * do lucide. Fundo e texto pelos tokens do tema (claro ou escuro, pela
 * Aparência); a cor do módulo só na roda, por `--primary`. Manual 3.6: sem
 * brilho nem sombra colorida — o ícone respira só pela opacidade.
 */
export function LegalSplash() {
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

  return (
    <div
      aria-hidden
      className="bg-background text-foreground"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        padding: 24,
        opacity: fading ? 0 : 1,
        transition: "opacity .45s ease",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      <style>{`
        @keyframes m4legal-respira {
          0%, 100% { opacity: .78; }
          50%      { opacity: 1; }
        }
        @keyframes m4legal-spin { to { transform: rotate(360deg); } }
        .m4legal-caixa { animation: m4legal-respira 1.7s ease-in-out infinite; }
        .m4legal-roda  { animation: m4legal-spin 1s steps(12) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .m4legal-caixa, .m4legal-roda { animation: none !important; }
        }
      `}</style>

      <div className="m4legal-caixa">
        <ModuleIcon module={modulo} size={82} />
      </div>

      <div style={{ textAlign: "center" }}>
        <ModuleWordmark
          module={modulo}
          className="font-display text-[20px] font-semibold tracking-tight"
        />
        <div
          className="text-muted-foreground"
          style={{ marginTop: 9, fontSize: 12, letterSpacing: ".4px" }}
        >
          Jurídico
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 44,
          left: "50%",
          transform: "translateX(-50%)",
          width: 26,
          height: 26,
        }}
      >
        <div
          className="m4legal-roda"
          style={{ position: "relative", width: "100%", height: "100%" }}
        >
          {Array.from({ length: 12 }).map((_, k) => (
            <span
              key={k}
              style={{
                position: "absolute",
                top: 0,
                left: "50%",
                width: 2.5,
                height: 7,
                marginLeft: -1.25,
                borderRadius: 2,
                background: "var(--primary)",
                opacity: 0.15 + (k / 11) * 0.85,
                transformOrigin: "1.25px 13px",
                transform: `rotate(${k * 30}deg)`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
