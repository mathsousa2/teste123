import { useEffect, useState } from "react";
import { onlineManager } from "@tanstack/react-query";
import { AlertTriangle, CloudOff, Hourglass, RefreshCw, WifiOff, X } from "lucide-react";
import { subscribeOutbox, type OutboxItem, flush, retryItem, discardItem } from "@/lib/pwa/outbox";
import { isItemStuck, STUCK_AFTER_MS } from "@/lib/pwa/outboxPolitica";

export function useOutboxPending() {
  const [items, setItems] = useState<OutboxItem[]>([]);
  // Relógio de 1 min: a idade é o critério de "preso", e o badge precisa
  // reavaliar mesmo quando a fila não muda.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => subscribeOutbox(setItems), []);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const pending = items.filter((i) => i.status === "pending" || i.status === "syncing");
  const errors = items.filter((i) => i.status === "error");
  const stuck = items.filter((i) => isItemStuck(i, now));
  return { pending, errors, stuck, total: items.length };
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(() => onlineManager.isOnline());
  useEffect(() => onlineManager.subscribe(setOnline), []);
  return online;
}

function describeItem(i: OutboxItem): string {
  if (i.type === "preventive_done") return `Preventiva · ${i.payload.rule_key}`;
  if (i.type === "occurrence_report") {
    const sym = (i.payload.symptoms || []).slice(0, 2).join(", ");
    return `Ocorrência${sym ? ` · ${sym}` : ""}`;
  }
  return "Item";
}

function idadeLegivel(createdAt: number, now: number): string {
  const h = Math.floor((now - createdAt) / 3_600_000);
  if (h < 1) return "há menos de 1h";
  if (h < 48) return `há ${h}h`;
  return `há ${Math.floor(h / 24)}d`;
}

export function OfflineOutboxBadge({ className = "" }: { className?: string }) {
  const { pending, errors, stuck } = useOutboxPending();
  const online = useOnlineStatus();
  const [open, setOpen] = useState(false);
  const [openStuck, setOpenStuck] = useState(false);

  if (pending.length === 0 && errors.length === 0 && online) return null;

  return (
    <>
      <div className={`inline-flex items-center gap-1.5 ${className}`}>
        {!online && (
          <div
            className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[11px] font-semibold text-warning"
            title="Sem conexão — suas ações ficam salvas no aparelho"
          >
            <WifiOff className="size-3" />
            Sem conexão
            {pending.length > 0 && <span>· {pending.length} na fila</span>}
          </div>
        )}
        {online && pending.length > 0 && (
          <button
            type="button"
            onClick={() => void flush()}
            className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[11px] font-semibold text-warning hover:bg-warning/20"
            title="Toque para tentar sincronizar agora"
          >
            <CloudOff className="size-3" />
            {pending.length} salvo{pending.length === 1 ? "" : "s"} no aparelho · sincronizando
            <RefreshCw className="size-3 animate-spin" />
          </button>
        )}
        {stuck.length > 0 && (
          <button
            type="button"
            onClick={() => setOpenStuck(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-warning/60 bg-warning/15 px-2.5 py-1 text-[11px] font-semibold text-warning hover:bg-warning/25"
            title="Itens na fila há muito tempo — continuam tentando sozinhos"
          >
            <Hourglass className="size-3" />
            {stuck.length} preso{stuck.length === 1 ? "" : "s"} há mais de {Math.round(STUCK_AFTER_MS / 3_600_000)}h — toque para ver
          </button>
        )}
        {errors.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-destructive/60 bg-destructive/10 px-2.5 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/20"
            title="Alguns itens não foram enviados"
          >
            <AlertTriangle className="size-3" />
            {errors.length} não enviado{errors.length === 1 ? "" : "s"} — toque para ver
          </button>
        )}
      </div>

      {openStuck && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setOpenStuck(false)}>
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-warning">
                <Hourglass className="size-4" /> Itens presos na fila
              </div>
              <button type="button" onClick={() => setOpenStuck(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <div className="text-[11px] text-muted-foreground mb-3">
              Estão salvos no aparelho e <strong>continuam tentando sozinhos</strong> — nada foi
              descartado nem desistido. Se a internet estiver boa agora, toque em "Tentar de novo".
            </div>
            <div className="max-h-[60vh] overflow-y-auto space-y-2">
              {stuck.map((i) => (
                <div key={i.id} className="rounded border border-warning/30 bg-warning/5 p-2.5 text-xs">
                  <div className="font-semibold">
                    {describeItem(i)}
                    <span className="ml-1.5 font-normal text-warning/80">
                      · {idadeLegivel(i.createdAt, Date.now())}
                    </span>
                  </div>
                  {i.lastError && (
                    <div className="mt-1 text-[10px] text-muted-foreground break-words">
                      Última tentativa: {i.lastError}
                    </div>
                  )}
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => { void retryItem(i.id); }}
                      className="flex-1 rounded-md border border-warning/50 bg-warning/10 px-2 py-1 text-[11px] font-semibold text-warning hover:bg-warning/20"
                    >
                      Tentar de novo
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                <AlertTriangle className="size-4" /> Itens não enviados
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <div className="text-[11px] text-muted-foreground mb-3">
              Esses itens não puderam ser enviados ao servidor. Você pode tentar de novo ou descartar.
            </div>
            <div className="max-h-[60vh] overflow-y-auto space-y-2">
              {errors.map((i) => (
                <div key={i.id} className="rounded border border-border bg-muted/30 p-2.5 text-xs">
                  <div className="font-semibold">{describeItem(i)}</div>
                  <div className="mt-1 text-[10px] text-muted-foreground break-words">
                    {i.lastError || "Erro desconhecido"}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => { void retryItem(i.id); }}
                      className="flex-1 rounded-md border border-warning/50 bg-warning/10 px-2 py-1 text-[11px] font-semibold text-warning hover:bg-warning/20"
                    >
                      Tentar de novo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("Descartar este item? Ele será perdido para sempre.")) {
                          void discardItem(i.id);
                        }
                      }}
                      className="flex-1 rounded-md border border-destructive/50 bg-destructive/10 px-2 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/20"
                    >
                      Descartar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
