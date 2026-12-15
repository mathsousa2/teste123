// Folha de texto pronto pra copiar (WhatsApp / Notas).
// Bottom sheet no mobile, Dialog no desktop — primitivos do projeto.
import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

async function copiar(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    /* cai no fallback */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = texto;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function Corpo({ texto, fechar }: { texto: string; fechar: () => void }) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 2500);
    return () => clearTimeout(t);
  }, [copiado]);

  return (
    <div className="space-y-3">
      <textarea
        readOnly
        value={texto}
        rows={14}
        onFocus={(ev) => ev.currentTarget.select()}
        className="w-full rounded-lg border bg-muted/40 p-3 text-[12px] leading-relaxed font-mono outline-none"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void copiar(texto).then((ok) => setCopiado(ok))}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold"
          style={
            copiado
              ? { background: "var(--positive)", color: "var(--positive-foreground)" }
              : { background: "var(--primary)", color: "var(--primary-foreground)" }
          }
        >
          {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copiado ? "Copiado" : "Copiar"}
        </button>
        <button
          type="button"
          onClick={fechar}
          className="rounded-lg border px-3 py-2 text-[12px] font-semibold"
        >
          Fechar
        </button>
      </div>
    </div>
  );
}

export function TextoCopiavelSheet({
  aberto,
  titulo,
  texto,
  onFechar,
}: {
  aberto: boolean;
  titulo: string;
  texto: string;
  onFechar: () => void;
}) {
  const mobile = useIsMobile();

  if (mobile) {
    return (
      <Sheet open={aberto} onOpenChange={(o) => !o && onFechar()}>
        <SheetContent side="bottom" className="m4-marca m4-tema max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{titulo}</SheetTitle>
          </SheetHeader>
          <div className="mt-3">
            <Corpo texto={texto} fechar={onFechar} />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="m4-marca m4-tema max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        <Corpo texto={texto} fechar={onFechar} />
      </DialogContent>
    </Dialog>
  );
}
