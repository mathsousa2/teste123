// Prévia do PNG da proposta BTS: mostra o canvas gerado e oferece baixar/compartilhar.
import { useEffect, useState } from "react";
import { Download, Loader2, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  baixarCanvasPng,
  nomeArquivoPng,
  renderPropostaCanvas,
} from "@/lib/tools/btsPng";
import type { BtsEntrada, BtsResultado } from "@/lib/tools/bts";

type Props = {
  aberto: boolean;
  aoFechar: () => void;
  e: BtsEntrada;
  r: BtsResultado;
  rTk?: BtsResultado | null;
  titulo: string;
  subtitulo: string;
};

function canvasParaFile(canvas: HTMLCanvasElement, nome: string): Promise<File | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob ? new File([blob], nome, { type: "image/png" }) : null);
    }, "image/png");
  });
}

export function BtsPngPreviewDialog({
  aberto,
  aoFechar,
  e,
  r,
  rTk,
  titulo,
  subtitulo,
}: Props) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [podeCompartilhar, setPodeCompartilhar] = useState(false);

  useEffect(() => {
    if (!aberto) {
      setCanvas(null);
      setDataUrl(null);
      setPodeCompartilhar(false);
      return;
    }
    let vivo = true;
    (async () => {
      try {
        const c = await renderPropostaCanvas(e, r, { titulo, subtitulo, rTk: rTk ?? null });
        if (!vivo) return;
        if (!c) {
          toast.error("Este navegador não deixou desenhar a imagem.");
          aoFechar();
          return;
        }
        setCanvas(c);
        setDataUrl(c.toDataURL("image/png"));
        try {
          const f = await canvasParaFile(c, nomeArquivoPng(titulo));
          if (vivo && f && navigator.canShare?.({ files: [f] })) setPodeCompartilhar(true);
        } catch {
          /* share indisponível */
        }
      } catch {
        if (!vivo) return;
        toast.error("Não deu para gerar a imagem.");
        aoFechar();
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  const baixar = () => {
    if (!canvas) return;
    baixarCanvasPng(
      canvas,
      titulo,
      (m) => toast.error(m),
      () => toast.success("Imagem da proposta baixada."),
    );
  };

  const compartilhar = async () => {
    if (!canvas) return;
    const f = await canvasParaFile(canvas, nomeArquivoPng(titulo));
    if (!f) {
      toast.error("Não deu para gerar a imagem.");
      return;
    }
    try {
      await navigator.share({ files: [f] });
    } catch (err) {
      if ((err as DOMException)?.name === "AbortError") return;
      toast.error("Não deu para compartilhar.");
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent
        className="m4-marca m4-tema max-w-2xl gap-3 p-4 [&>button]:hidden"
        style={{
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-base">Prévia da imagem</DialogTitle>
        </DialogHeader>

        <div className="flex max-h-[70vh] min-h-40 items-start justify-center overflow-y-auto rounded-lg bg-muted/40 p-2">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="Prévia da proposta BTS"
              className="h-auto w-full max-w-full rounded"
            />
          ) : (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Gerando imagem…
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={aoFechar}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold"
          >
            <X className="size-4" /> Fechar
          </button>
          {podeCompartilhar && (
            <button
              type="button"
              onClick={compartilhar}
              disabled={!canvas}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold disabled:opacity-50"
            >
              <Share2 className="size-4" /> Compartilhar
            </button>
          )}
          <button
            type="button"
            onClick={baixar}
            disabled={!canvas}
            className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-3 py-2 text-[12px] font-semibold text-destructive-foreground disabled:opacity-50"
          >
            <Download className="size-4" /> Baixar PNG
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
