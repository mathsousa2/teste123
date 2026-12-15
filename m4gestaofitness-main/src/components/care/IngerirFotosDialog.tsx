import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { ingerirFotosFabricantes, type FalhaFoto } from "@/lib/care/photoIngest.functions";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto

export function IngerirFotosDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone?: () => void;
}) {
  const run = useServerFn(ingerirFotosFabricantes);
  const [rodando, setRodando] = useState(false);
  const [feito, setFeito] = useState(0);
  const [total, setTotal] = useState<number | null>(null);
  const [falhas, setFalhas] = useState<FalhaFoto[]>([]);
  const [terminou, setTerminou] = useState(false);

  const textoFalhas = falhas.map((f) => `${f.codigo} — ${f.motivo} — ${f.url}`).join("\n");

  async function iniciar() {
    setRodando(true);
    setTerminou(false);
    setFeito(0);
    setFalhas([]);
    setTotal(null);
    const acumuladas: FalhaFoto[] = [];
    const pularIds: string[] = [];
    let ok = 0;
    try {
      for (let i = 0; i < 200; i++) {
        const r = await run({ data: { limit: 20, pularIds } });
        ok += r.sucesso;
        for (const f of r.falhas) {
          acumuladas.push(f);
          pularIds.push(f.id);
        }
        setFeito(ok);
        setFalhas([...acumuladas]);
        setTotal(ok + r.restantes);
        if (r.restantes === 0 || r.processados === 0) break;
      }
      setTerminou(true);
      onDone?.();
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível trazer as fotos.");
    } finally {
      setRodando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (!rodando ? onOpenChange(v) : null)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Trazer fotos dos fabricantes para o M4</DialogTitle>
          <DialogDescription>
            Copia para o nosso armazenamento as fotos que hoje ficam nos sites dos
            fabricantes. A foto original vira rastro e nada é apagado quando o download falha.
          </DialogDescription>
        </DialogHeader>

        {(rodando || terminou) && (
          <div className="rounded-lg border border-border p-3 text-sm">
            <div className="flex items-center gap-2">
              {rodando && <Loader2 className="size-4 animate-spin" style={{ color: CARE_TXT }} />}
              <span className="tabular-nums font-semibold">
                {feito} de {total ?? "…"}
              </span>
              <span className="text-muted-foreground">
                {rodando ? "trazendo…" : "concluído"}
              </span>
            </div>
            {total ? (
              <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (feito / Math.max(1, total)) * 100)}%`, background: CARE }}
                />
              </div>
            ) : null}
          </div>
        )}

        {terminou && falhas.length > 0 && (
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-sm font-semibold">{falhas.length} não vieram</div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(textoFalhas);
                  toast.success("Lista copiada");
                }}
              >
                <Copy className="size-3.5 mr-1.5" /> Copiar
              </Button>
            </div>
            <div className="max-h-56 overflow-auto text-xs space-y-1 text-muted-foreground">
              {falhas.map((f) => (
                <div key={f.id} className="break-all">
                  <span className="text-foreground font-medium">{f.codigo}</span> — {f.motivo}
                </div>
              ))}
            </div>
          </div>
        )}

        {terminou && falhas.length === 0 && (
          <div className="text-sm text-muted-foreground">Todas as fotos vieram para o M4.</div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={rodando} onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button
            onClick={iniciar}
            disabled={rodando}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {rodando ? (
              <><Loader2 className="size-4 mr-1.5 animate-spin" /> Trazendo…</>
            ) : (
              <><Download className="size-4 mr-1.5" /> {terminou ? "Rodar de novo" : "Trazer fotos"}</>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
