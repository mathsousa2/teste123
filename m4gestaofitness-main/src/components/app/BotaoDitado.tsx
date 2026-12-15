// Botão de ditado compartilhado: qualquer campo de texto do app pode usar.
// Não sabe nada do Finance — cor e rótulo saem da ficha do módulo atual.
// Sem suporte no navegador, não desenha nada.

import { useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { useDitado } from "@/lib/speech/useDitado";
import { useCurrentModule } from "@/components/app/ModuleMark";

export function BotaoDitado({
  onTexto,
  className,
  titulo = "Ditar",
}: {
  /** Chamado com o texto reconhecido. `parcial` = ainda falando. */
  onTexto: (texto: string, parcial: boolean) => void;
  className?: string;
  titulo?: string;
}) {
  const modulo = useCurrentModule();
  const cor = modulo?.brand?.accent ?? modulo?.color ?? "currentColor";
  const [avisou, setAvisou] = useState(false);
  const { suportado, estado, ouvindo, alternar } = useDitado({ onTexto });

  if (!suportado) return null;

  const bloqueado = estado === "bloqueado";

  return (
    <>
      <style>{`
        @keyframes ditado-pulso {
          0%, 100% { box-shadow: 0 0 0 0 currentColor; opacity: 1; }
          50%      { box-shadow: 0 0 0 6px transparent; opacity: .65; }
        }
        @media (prefers-reduced-motion: no-preference) {
          .ditado-ouvindo { animation: ditado-pulso 1.1s ease-in-out infinite; }
        }
      `}</style>
      <button
        type="button"
        aria-label={ouvindo ? "Parar ditado" : titulo}
        aria-pressed={ouvindo}
        title={bloqueado ? "Microfone bloqueado nas permissões do site" : titulo}
        onClick={() => {
          if (bloqueado) {
            if (!avisou) {
              toast.error("Microfone bloqueado. Libere nas permissões do site para ditar.");
              setAvisou(true);
            }
            return;
          }
          alternar();
        }}
        className={cn(
          "size-8 rounded-md border flex items-center justify-center transition-colors",
          ouvindo ? "ditado-ouvindo border-current" : "border-border/60 text-muted-foreground hover:text-foreground",
          bloqueado && "opacity-50",
          className,
        )}
        style={ouvindo ? { color: cor, borderColor: cor } : undefined}
      >
        {bloqueado ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
      </button>
    </>
  );
}
