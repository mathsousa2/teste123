// "Concluídas recentemente" — lista enxuta das últimas conclusões de preventiva.
// Toca na linha -> painel com a conclusão completa -> devolver por dentro do painel.
// Não cria schema; usa care_maintenance_returns.
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Loader2, Undo2, RotateCcw, Camera, ChevronRight, AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/lib/care/localUser";
import { CarePhoto } from "@/lib/care/photoUrl";
import { notify } from "@/lib/care/notifications";
import {
  createReturn,
  cancelReturn,
  addReturnComment,
  fetchReturnComments,
  fetchReturnsForEvents,
  type MaintenanceReturn,
} from "@/lib/care/returns";
import { CARE_ROLE_LABEL, type CareRole } from "@/components/care/useCareIdentity";
import type {
  PreventiveEvent,
  PreventiveMachine,
  PreventiveProduct,
  PreventiveRule,
  PreventiveUnit,
} from "@/lib/care/preventive";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto
const REFAZER = "color-mix(in srgb, var(--chart-5) 75%, var(--foreground))"; // roxo legível nos dois modos
const OK = "var(--positive)";

const REASON_MIN = 3;

/** Data completa COM ano: 25/07/2026 às 14:32 */
function fmt(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  const data = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${data} às ${hora}`;
}

function haQuantoTempo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const dias = Math.floor(ms / 86400000);
  if (dias <= 0) {
    const h = Math.floor(ms / 3600000);
    if (h <= 0) return "há poucos minutos";
    return `há ${h}h`;
  }
  if (dias === 1) return "há 1 dia";
  return `há ${dias} dias`;
}

function isQr(e: PreventiveEvent): boolean {
  return (e.completion_method ?? "") === "qr";
}

function methodLabel(e: PreventiveEvent): string {
  const m = e.completion_method ?? "";
  if (m === "qr") return "QR lido";
  if (m === "qr_damaged") return "QR danificado";
  if (m === "link") return "Link";
  return "Manual";
}

function methodFrase(e: PreventiveEvent): string {
  const m = e.completion_method ?? "";
  if (m === "qr") return "QR da máquina lido no local";
  if (m === "qr_damaged") return "QR danificado — marcada sem leitura do código";
  if (m === "link") return "Concluída pelo link do QR";
  return "Marcada na mão, sem ler o QR da máquina";
}

function useNames(ids: (string | null | undefined)[]) {
  const clean = Array.from(new Set(ids.filter((x): x is string => !!x))).sort();
  return useQuery<Record<string, string>>({
    queryKey: ["care", "user_names", clean.join(",")],
    enabled: clean.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", clean);
      if (error) throw new Error(error.message);
      const map: Record<string, string> = {};
      for (const r of data ?? []) map[r.id] = r.display_name || r.email || "Usuário";
      return map;
    },
  });
}

function useRoles(ids: (string | null | undefined)[]) {
  const clean = Array.from(new Set(ids.filter((x): x is string => !!x))).sort();
  return useQuery<Record<string, string>>({
    queryKey: ["care", "user_roles_labels", clean.join(",")],
    enabled: clean.length > 0,
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("user_roles").select("user_id, role").in("user_id", clean);
      if (error) return {};
      const map: Record<string, string> = {};
      for (const r of data ?? []) {
        const label = CARE_ROLE_LABEL[r.role as CareRole] ?? r.role;
        map[r.user_id] = map[r.user_id] ? `${map[r.user_id]}, ${label}` : label;
      }
      return map;
    },
  });
}

function useUid() {
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getLocalUser().then(({ data }) => { if (alive) setUid(data.user?.id ?? null); });
    return () => { alive = false; };
  }, []);
  return uid;
}

export function ConclusoesRecentes({
  events, machines, products, units, rules, canManage, limit = 30,
}: {
  events: PreventiveEvent[];
  machines: PreventiveMachine[];
  products: PreventiveProduct[];
  units: PreventiveUnit[];
  rules: PreventiveRule[];
  /** true quando o usuário pode devolver conclusões da unidade. */
  canManage: (unitId: string) => boolean;
  /** janela por QUANTIDADE (últimas N conclusões), não por dias. */
  limit?: number;
}) {
  const qc = useQueryClient();
  const uid = useUid();
  const machineById = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m])), [machines]);
  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const unitById = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u])), [units]);
  const ruleByKey = useMemo(() => Object.fromEntries(rules.map((r) => [r.key, r])), [rules]);

  /** Últimas N conclusões (por quantidade). */
  const recent = useMemo(() => {
    return events
      .filter((e) => !!machineById[e.machine_id])
      .slice()
      .sort((a, b) => new Date(b.done_at).getTime() - new Date(a.done_at).getTime())
      .slice(0, limit);
  }, [events, machineById, limit]);

  /** id do evento mais recente por máquina+regra (em TODO o array de eventos). */
  const latestIdByKey = useMemo(() => {
    const best = new Map<string, PreventiveEvent>();
    for (const e of events) {
      const k = `${e.machine_id}|${e.rule_key}`;
      const cur = best.get(k);
      if (!cur || new Date(e.done_at).getTime() > new Date(cur.done_at).getTime()) best.set(k, e);
    }
    const out = new Map<string, string>();
    best.forEach((e, k) => out.set(k, e.id));
    return out;
  }, [events]);

  /** conclusão anterior da mesma máquina+regra. */
  function previousOf(e: PreventiveEvent): PreventiveEvent | null {
    const t = new Date(e.done_at).getTime();
    let best: PreventiveEvent | null = null;
    for (const o of events) {
      if (o.id === e.id) continue;
      if (o.machine_id !== e.machine_id || o.rule_key !== e.rule_key) continue;
      const ot = new Date(o.done_at).getTime();
      if (ot >= t) continue;
      if (!best || ot > new Date(best.done_at).getTime()) best = o;
    }
    return best;
  }

  const eventIds = useMemo(() => recent.map((e) => e.id).filter((id) => !id.startsWith("local-")), [recent]);

  const returnsQ = useQuery({
    queryKey: ["care", "maintenance_returns_for_events", eventIds.join(",")],
    queryFn: () => fetchReturnsForEvents(eventIds),
    enabled: eventIds.length > 0,
    staleTime: 30_000,
  });
  const returnByEvent = useMemo(() => {
    const m = new Map<string, MaintenanceReturn>();
    for (const r of returnsQ.data ?? []) {
      if (!r.canceled_at) m.set(r.event_id, r);
    }
    return m;
  }, [returnsQ.data]);

  const peopleIds = [
    ...recent.map((e) => e.done_by),
    ...(returnsQ.data ?? []).map((r) => r.created_by),
  ];
  const names = useNames(peopleIds).data ?? {};
  const roles = useRoles(peopleIds).data ?? {};

  const [openId, setOpenId] = useState<string | null>(null);
  const [step, setStep] = useState<"detalhe" | "devolver">("detalhe");
  const [reason, setReason] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const current = useMemo(() => recent.find((e) => e.id === openId) ?? null, [recent, openId]);

  function closeDialog() {
    if (busy) return;
    setOpenId(null); setStep("detalhe"); setReason(""); setPhoto(null);
  }

  function refresh() {
    qc.invalidateQueries({ queryKey: ["care", "maintenance_returns_for_events"] });
    qc.invalidateQueries({ queryKey: ["care", "maintenance_returns_active"] });
  }

  async function submitReturn() {
    if (!current) return;
    setBusy(true);
    try {
      await createReturn({
        eventId: current.id,
        machineId: current.machine_id,
        ruleKey: current.rule_key,
        reason,
        photo,
      });
      const m = machineById[current.machine_id];
      await notify([current.done_by], {
        type: "preventiva_refazer",
        title: "Preventiva devolvida para refazer",
        body: `${ruleByKey[current.rule_key]?.nome ?? current.rule_key} · ${reason.trim().slice(0, 120)}`,
        link_machine_id: current.machine_id,
        unit_id: m?.unit_id ?? null,
      });
      toast.success("Devolvida para refazer.");
      setStep("detalhe"); setReason(""); setPhoto(null);
      refresh();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao devolver");
    } finally {
      setBusy(false);
    }
  }

  async function undoReturn(r: MaintenanceReturn) {
    setBusy(true);
    try {
      await cancelReturn(r.id);
      toast.success("Devolução cancelada.");
      refresh();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro");
    } finally {
      setBusy(false);
    }
  }

  if (recent.length === 0) return null;

  function codeOf(m: PreventiveMachine | undefined) {
    const seq = String(m?.seq_number ?? "—").padStart(3, "0");
    const u = m ? unitById[m.unit_id] : undefined;
    return u ? `${u.code}-MAQ-${seq}` : seq;
  }

  // ---------- dados do painel ----------
  const cur = current;
  const curMachine = cur ? machineById[cur.machine_id] : undefined;
  const curUnit = curMachine ? unitById[curMachine.unit_id] : undefined;
  const curProduct = curMachine ? productById[curMachine.product_id] : undefined;
  const curRule = cur ? ruleByKey[cur.rule_key] : undefined;
  const curRet = cur ? returnByEvent.get(cur.id) : undefined;
  const curIsLatest = cur ? latestIdByKey.get(`${cur.machine_id}|${cur.rule_key}`) === cur.id : false;
  const curManage = curMachine ? canManage(curMachine.unit_id) : false;
  const curPrev = cur ? previousOf(cur) : null;
  const curCreatedAt: string | null = cur ? ((cur as any).created_at ?? null) : null;

  let chegadaFrase = "";
  if (cur && curCreatedAt) {
    const diff = new Date(curCreatedAt).getTime() - new Date(cur.done_at).getTime();
    const mins = Math.max(0, Math.round(diff / 60000));
    if (mins < 2) chegadaFrase = "No mesmo instante — aparelho com sinal";
    else {
      const h = Math.floor(mins / 60);
      const mm = mins % 60;
      chegadaFrase = `Enviada ${h}h ${mm}min depois — ficou na fila do aparelho, sem sinal`;
    }
  }

  let intervaloDias: number | null = null;
  if (cur && curPrev) {
    intervaloDias = Math.round(
      (new Date(cur.done_at).getTime() - new Date(curPrev.done_at).getTime()) / 86400000,
    );
  }

  return (
    <section className="mt-6">
      <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2">
        Concluídas recentemente
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {recent.map((e, idx) => {
          const m = machineById[e.machine_id];
          const p = m ? productById[m.product_id] : undefined;
          const ret = returnByEvent.get(e.id);
          const superada = latestIdByKey.get(`${e.machine_id}|${e.rule_key}`) !== e.id;
          const qr = isQr(e);
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => { setOpenId(e.id); setStep("detalhe"); setReason(""); setPhoto(null); }}
              className={`w-full text-left p-3 flex items-center gap-3 hover:bg-muted/40 transition-colors ${idx > 0 ? "border-t border-border" : ""}`}
              style={ret ? { borderLeft: `3px solid ${REFAZER}`, background: `color-mix(in srgb, ${REFAZER} 5%, transparent)` } : undefined}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-semibold text-[11px] px-1.5 py-0.5 rounded"
                    style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}>{codeOf(m)}</span>
                  <span className="text-sm font-semibold truncate">{p?.name ?? "Máquina"}</span>
                  <span className="text-xs text-muted-foreground truncate">
                    {ruleByKey[e.rule_key]?.nome ?? e.rule_key}
                  </span>
                  {ret ? (
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded"
                      style={{ background: `color-mix(in srgb, ${REFAZER} 13%, transparent)`, color: REFAZER }}>Refazer</span>
                  ) : (
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded"
                      style={qr
                        ? { background: `color-mix(in srgb, ${OK} 13%, transparent)`, color: OK }
                        : { background: `color-mix(in srgb, ${REFAZER} 13%, transparent)`, color: REFAZER }}>
                      {methodLabel(e)}
                    </span>
                  )}
                  {superada && (
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground">
                      superada
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                  {e.done_by ? (names[e.done_by] ?? "…") : "—"} · {haQuantoTempo(e.done_at)}
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground flex-shrink-0" />
            </button>
          );
        })}
      </div>

      <Dialog open={!!cur} onOpenChange={(v) => { if (!v) closeDialog(); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {step === "devolver" ? "Devolver para refazer" : "Conclusão da preventiva"}
            </DialogTitle>
          </DialogHeader>

          {cur && step === "devolver" && (
            <>
              <div className="space-y-3">
                <div>
                  <Label className="text-[11px]">Motivo (o técnico vai ler)</Label>
                  <Textarea value={reason} onChange={(ev) => setReason(ev.target.value)} rows={4}
                    maxLength={500} placeholder="Descreva o que precisa ser refeito…" />
                  <div className="text-[10px] text-muted-foreground mt-1">
                    Mínimo de {REASON_MIN} caracteres.
                  </div>
                </div>
                <div>
                  <Label className="text-[11px]">Foto (opcional)</Label>
                  <div className="mt-1">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1.5 rounded border border-border cursor-pointer hover:bg-muted/50">
                      <Camera className="size-3.5" />
                      {photo ? photo.name.slice(0, 24) : "Escolher foto"}
                      <input type="file" accept="image/*" className="hidden"
                        onChange={(ev) => setPhoto(ev.target.files?.[0] ?? null)} />
                    </label>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setStep("detalhe")} disabled={busy}>Voltar</Button>
                <Button onClick={submitReturn}
                  disabled={busy || reason.trim().length < REASON_MIN}
                  className="text-[var(--background)]" style={{ background: REFAZER }}>
                  {busy && <Loader2 className="size-4 animate-spin mr-1.5" />}
                  Devolver
                </Button>
              </DialogFooter>
            </>
          )}

          {cur && step === "detalhe" && (
            <>
              <div className="space-y-4 text-sm">
                {curRet && (
                  <div className="rounded-lg border p-3"
                    style={{ borderColor: `color-mix(in srgb, ${REFAZER} 40%, transparent)`, background: `color-mix(in srgb, ${REFAZER} 8%, transparent)` }}>
                    <div className="text-[11px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                      style={{ color: REFAZER }}>
                      <Undo2 className="size-3.5" /> Devolvida para refazer
                    </div>
                    <div className="text-xs mt-1.5 whitespace-pre-wrap">{curRet.reason}</div>
                    <div className="text-[10px] text-muted-foreground mt-1">
                      {fmt(curRet.created_at)} · {names[curRet.created_by] ?? "…"}
                    </div>
                    {curRet.photo_url && (
                      <CarePhoto src={curRet.photo_url} alt="foto da devolução"
                        className="mt-2 size-24 rounded object-cover bg-muted" />
                    )}
                    <ReturnThread returnId={curRet.id} names={names} />
                  </div>
                )}

                <Bloco titulo="A conclusão">
                  <Linha rotulo="Quando">
                    <div>{fmt(cur.done_at)}</div>
                    <div className="text-[11px] text-muted-foreground">{haQuantoTempo(cur.done_at)}</div>
                  </Linha>
                  <Linha rotulo="Quem">
                    <div>{cur.done_by ? (names[cur.done_by] ?? "…") : "—"}</div>
                    {cur.done_by && roles[cur.done_by] && (
                      <div className="text-[11px] text-muted-foreground">{roles[cur.done_by]}</div>
                    )}
                  </Linha>
                  <Linha rotulo="Como">
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded"
                      style={isQr(cur)
                        ? { background: `color-mix(in srgb, ${OK} 13%, transparent)`, color: OK }
                        : { background: `color-mix(in srgb, ${REFAZER} 13%, transparent)`, color: REFAZER }}>
                      {methodLabel(cur)}
                    </span>
                    <div className="text-[11px] text-muted-foreground mt-1">{methodFrase(cur)}</div>
                  </Linha>
                  <Linha rotulo="Chegou ao servidor">
                    <div>{fmt(curCreatedAt)}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {chegadaFrase || "Sem registro de envio."}
                    </div>
                  </Linha>
                  {cur.station_label && (
                    <Linha rotulo="Estação"><div>{cur.station_label}</div></Linha>
                  )}
                </Bloco>

                <Bloco titulo="Intervalo">
                  <Linha rotulo="Conclusão anterior">
                    <div>{curPrev ? fmt(curPrev.done_at) : "Sem conclusão anterior desta regra."}</div>
                  </Linha>
                  {intervaloDias !== null && (
                    <Linha rotulo="Intervalo real">
                      <div>{intervaloDias} {intervaloDias === 1 ? "dia" : "dias"}</div>
                    </Linha>
                  )}
                  <Linha rotulo="Periodicidade prevista">
                    <div>{curRule ? `a cada ${curRule.ideal_days} dias` : "—"}</div>
                  </Linha>
                </Bloco>

                <Bloco titulo="Registro do técnico">
                  <Linha rotulo="Observação">
                    <div className="whitespace-pre-wrap">{cur.notes?.trim() || "Sem observação."}</div>
                  </Linha>
                  <Linha rotulo="Foto">
                    {cur.photo_url
                      ? <CarePhoto src={cur.photo_url} alt="foto da conclusão"
                          className="size-28 rounded object-cover bg-muted" />
                      : <div className="text-muted-foreground">Sem foto anexada.</div>}
                  </Linha>
                </Bloco>

                <Bloco titulo="Máquina">
                  <Linha rotulo="Código">
                    <span className="font-mono font-semibold text-[11px] px-1.5 py-0.5 rounded"
                      style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}>{codeOf(curMachine)}</span>
                  </Linha>
                  <Linha rotulo="Setor"><div>{curProduct?.sector ?? "—"}</div></Linha>
                  <Linha rotulo="Local"><div>{curUnit?.name ?? "—"}</div></Linha>
                </Bloco>
              </div>

              <DialogFooter className="flex-col sm:flex-row gap-2">
                {!curIsLatest ? (
                  <div className="text-[11px] text-muted-foreground inline-flex items-start gap-1.5 text-left">
                    <AlertTriangle className="size-3.5 mt-0.5 flex-shrink-0" />
                    Esta conclusão já foi superada por uma mais recente da mesma regra, então não pode ser devolvida.
                  </div>
                ) : curRet ? (
                  uid && curRet.created_by === uid ? (
                    <Button variant="outline" disabled={busy} onClick={() => undoReturn(curRet)}>
                      {busy ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <RotateCcw className="size-4 mr-1.5" />}
                      Cancelar devolução
                    </Button>
                  ) : (
                    <div className="text-[11px] text-muted-foreground">Só quem devolveu pode cancelar.</div>
                  )
                ) : curManage ? (
                  <Button className="text-[var(--background)]" style={{ background: REFAZER }}
                    onClick={() => { setStep("devolver"); setReason(""); setPhoto(null); }}>
                    <Undo2 className="size-4 mr-1.5" /> Devolver para refazer
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border">
      <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground border-b border-border">
        {titulo}
      </div>
      <div className="divide-y divide-border/60">{children}</div>
    </div>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-3 py-2">
      <div className="w-32 flex-shrink-0 text-[11px] text-muted-foreground pt-0.5">{rotulo}</div>
      <div className="min-w-0 flex-1 text-xs">{children}</div>
    </div>
  );
}

/** Conversa curta atrelada a uma devolução. */
export function ReturnThread({ returnId, names }: { returnId: string; names: Record<string, string> }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["care", "return_comments", returnId],
    queryFn: () => fetchReturnComments([returnId]),
    staleTime: 15_000,
  });

  async function send() {
    setBusy(true);
    try {
      await addReturnComment(returnId, text);
      setText("");
      qc.invalidateQueries({ queryKey: ["care", "return_comments", returnId] });
    } catch (e: any) {
      toast.error(e?.message ?? "Erro");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {(q.data ?? []).map((c) => (
        <div key={c.id} className="text-xs rounded border border-border/60 bg-background/40 px-2 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {names[c.author_id] ?? "Usuário"} · {fmt(c.created_at)}
          </div>
          <div className="whitespace-pre-wrap">{c.body}</div>
        </div>
      ))}
      <div className="flex gap-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2}
          maxLength={400} placeholder="Responder…" className="text-xs" />
        <Button size="sm" onClick={send} disabled={busy || !text.trim()}>Enviar</Button>
      </div>
    </div>
  );
}
