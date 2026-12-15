import { useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CarePhoto, openCarePhoto } from "@/lib/care/photoUrl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ShoppingCart, Package, Truck, Check, Camera, X, Store, Plus, Minus,
  Wrench, Boxes,
} from "lucide-react";
import { notify, fetchUnitApprovers } from "@/lib/care/notifications";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/* --------- shared types --------- */
export type MachineLite = { id: string; unit_id: string; seq_number: number | null };
export type UnitLite = { id: string; name: string };

export type SupplyItem = { name: string; qty: number };
export type SupplyRequest = {
  id: string;
  unit_id: string;
  requested_by: string;
  items: SupplyItem[];
  other_desc: string | null;
  other_photo: string | null;
  status: "solicitada" | "assumida" | "comprada_presencial" | "aguardando_chegada" | "entregue";
  assumed_by: string | null;
  assumed_at: string | null;
  purchase_mode: string | null;
  purchase_notes: string | null;
  purchase_photos: string[] | null;
  purchase_supplier: string | null;
  purchase_value: number | null;
  purchased_at: string | null;
  delivered_at: string | null;
  delivered_confirmed_by: string | null;
  created_at: string;
};

export type PartOcc = {
  id: string;
  machine_id: string;
  reported_by: string;
  part_request: string | null;
  part_request_photos: string[] | null;
  part_status: string | null;
  part_assumed_by: string | null;
  part_assumed_at: string | null;
  part_purchase_mode: string | null;
  part_purchase_notes: string | null;
  part_purchase_photos: string[] | null;
  part_purchase_supplier: string | null;
  part_purchase_value: number | null;
  part_purchased_at: string | null;
  part_received_at: string | null;
  created_at: string;
  status: string;
  events: any[] | null;
  execution_started_at: string | null;
  assumed_by: string | null;
};

const PART_OCC_SELECT =
  "id, machine_id, reported_by, part_request, part_request_photos, part_status, part_assumed_by, part_assumed_at, part_purchase_mode, part_purchase_notes, part_purchase_photos, part_purchase_supplier, part_purchase_value, part_purchased_at, part_received_at, created_at, status, events, execution_started_at, assumed_by";

const FIXED_SUPPLIES = ["Graxa Azul", "Óleo Singer", "WD-40"];

/* --------- helpers --------- */
function daysSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400_000));
}
function ageLabel(iso: string): string {
  const d = daysSince(iso);
  if (d >= 1) return `há ${d} dia${d > 1 ? "s" : ""}`;
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600_000);
  if (h >= 1) return `há ${h}h`;
  const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  return `há ${m}min`;
}
function fmtDateTime(iso: string): string {
  try { return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return iso; }
}
async function uploadPhoto(file: File, folder: string, uid: string): Promise<string> {
  const extRaw = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ext = extRaw || (file.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await supabase.storage.from("care-photos").upload(path, file, {
    cacheControl: "3600", upsert: false, contentType: file.type || `image/${ext}`,
  });
  if (upErr) throw new Error(upErr.message);
  return path;
}

function useUserNamesMap(ids: (string | null | undefined)[]) {
  const clean = Array.from(new Set(ids.filter((x): x is string => !!x))).sort();
  return useQuery<Record<string, string>>({
    queryKey: ["care", "user_names_shop", clean.join(",")],
    enabled: clean.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("profiles").select("id, display_name, email").in("id", clean);
      if (error) throw new Error(error.message);
      const m: Record<string, string> = {};
      for (const r of (data ?? [])) m[r.id] = r.display_name || r.email || "Usuário";
      return m;
    },
  });
}

/* -------- Photo strip -------- */
function PhotoStrip({
  urls, onAdd, onRemove, label,
}: { urls: string[]; onAdd: (files: FileList) => void; onRemove: (i: number) => void; label: string }) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <div>
      <Label className="text-[11px]">{label}</Label>
      <div className="flex flex-wrap gap-1.5 mt-1">
        {urls.map((u, i) => (
          <div key={i} className="relative size-14 rounded border border-border overflow-hidden">
            <CarePhoto src={u} alt="" className="w-full h-full object-cover" />
            <button type="button" onClick={() => onRemove(i)}
              className="absolute top-0.5 right-0.5 rounded-full bg-black/70 text-white p-0.5">
              <X className="size-3" />
            </button>
          </div>
        ))}
        <input ref={ref} type="file" accept="image/*" capture="environment" multiple hidden
          onChange={(e) => { if (e.target.files && e.target.files.length) onAdd(e.target.files); e.target.value = ""; }} />
        <button type="button" onClick={() => ref.current?.click()}
          className="size-14 rounded border border-dashed border-border flex items-center justify-center text-muted-foreground hover:border-foreground/40">
          <Camera className="size-4" />
        </button>
      </div>
    </div>
  );
}

/* =============================================================
   1) PEDIR MATERIAL — botão + dialog (técnico/líder)
   ============================================================= */
export function PedirMaterialButton({ unitId, uid }: { unitId: string; uid: string | null }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [otherDesc, setOtherDesc] = useState("");
  const [otherPhoto, setOtherPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => { setQty({}); setOtherDesc(""); setOtherPhoto(null); };

  const submit = async () => {
    if (!unitId || !uid) { toast.error("Unidade inválida"); return; }
    const items: SupplyItem[] = FIXED_SUPPLIES
      .map((n) => ({ name: n, qty: qty[n] || 0 }))
      .filter((it) => it.qty > 0);
    const hasOther = otherDesc.trim().length > 0;
    if (items.length === 0 && !hasOther) { toast.error("Adicione ao menos 1 item ou descrição"); return; }
    setBusy(true);
    try {
      const { error } = await (supabase as any).from("care_supply_requests").insert({
        unit_id: unitId, requested_by: uid, items,
        other_desc: hasOther ? otherDesc.trim() : null,
        other_photo: otherPhoto,
        status: "solicitada",
      });
      if (error) throw new Error(error.message);
      toast.success("Pedido enviado");
      const approvers = await fetchUnitApprovers(unitId);
      void notify(approvers, {
        type: "supply_request_created",
        title: "Novo pedido de material",
        body: items.map((it) => `${it.qty}× ${it.name}`).join(", ") || otherDesc.trim() || null,
        unit_id: unitId,
      });
      setOpen(false); reset();
      qc.invalidateQueries({ queryKey: ["care", "supply"] });
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(false); }
  };

  const step = (name: string, delta: number) => {
    setQty((q) => ({ ...q, [name]: Math.max(0, (q[name] || 0) + delta) }));
  };

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline" className="gap-1.5">
        <Boxes className="size-4" /> Pedir material
      </Button>
      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); reset(); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Boxes className="size-4" /> Pedir material
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {FIXED_SUPPLIES.map((name) => (
              <div key={name} className="flex items-center justify-between gap-3 rounded border border-border/60 px-3 py-2">
                <div className="text-sm font-medium">{name}</div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="icon" variant="outline" className="size-7" onClick={() => step(name, -1)} disabled={(qty[name] || 0) === 0}>
                    <Minus className="size-3.5" />
                  </Button>
                  <div className="w-8 text-center text-sm font-semibold">{qty[name] || 0}</div>
                  <Button type="button" size="icon" variant="outline" className="size-7" onClick={() => step(name, +1)}>
                    <Plus className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}

            <div className="rounded border border-border/60 p-3 space-y-2">
              <Label className="text-[11px] font-semibold">Outros</Label>
              <Textarea rows={2} placeholder="Descrição (obrigatória se preenchida)"
                value={otherDesc} onChange={(e) => setOtherDesc(e.target.value)} />
              <div>
                <Label className="text-[11px]">Foto (opcional)</Label>
                <div className="flex gap-1.5 mt-1">
                  {otherPhoto && (
                    <div className="relative size-14 rounded border border-border overflow-hidden">
                      <CarePhoto src={otherPhoto} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => setOtherPhoto(null)}
                        className="absolute top-0.5 right-0.5 rounded-full bg-black/70 text-white p-0.5">
                        <X className="size-3" />
                      </button>
                    </div>
                  )}
                  {!otherPhoto && (
                    <label className="size-14 rounded border border-dashed border-border flex items-center justify-center text-muted-foreground cursor-pointer hover:border-foreground/40">
                      <Camera className="size-4" />
                      <input type="file" accept="image/*" capture="environment" hidden
                        onChange={async (e) => {
                          const f = e.target.files?.[0]; e.target.value = "";
                          if (!f || !uid) return;
                          try { setOtherPhoto(await uploadPhoto(f, "supply_other", uid)); }
                          catch (err: any) { toast.error(err?.message ?? "Erro"); }
                        }} />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); reset(); }}>Cancelar</Button>
            <Button onClick={submit} disabled={busy}>Enviar pedido</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* =============================================================
   Data fetching
   ============================================================= */
export function usePendingSupplyRequests(unitIds: string[] | null) {
  return useQuery<SupplyRequest[]>({
    queryKey: ["care", "supply", "pending", unitIds ? unitIds.slice().sort().join(",") : "all"],
    staleTime: 30_000,
    queryFn: async () => {
      let q = (supabase as any).from("care_supply_requests").select("*").neq("status", "entregue").order("created_at", { ascending: true });
      if (unitIds) q = q.in("unit_id", unitIds);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as SupplyRequest[];
    },
  });
}
export function usePendingPartOccurrences(machineByUnit: Record<string, string[]>, unitIds: string[] | null) {
  const ids = unitIds
    ? unitIds.flatMap((u) => machineByUnit[u] ?? [])
    : Object.values(machineByUnit).flat();
  const sortedKey = ids.slice().sort().join(",");
  return useQuery<PartOcc[]>({
    queryKey: ["care", "part", "pending", sortedKey],
    enabled: ids.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_occurrences")
        .select(PART_OCC_SELECT)
        .not("part_status", "is", null)
        .neq("part_status", "recebida")
        .in("machine_id", ids)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as PartOcc[];
    },
  });
}
export function useMySupplyRequests(uid: string | null) {
  return useQuery<SupplyRequest[]>({
    queryKey: ["care", "supply", "mine", uid ?? ""],
    enabled: !!uid,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("care_supply_requests")
        .select("*").eq("requested_by", uid!).neq("status", "entregue").order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as SupplyRequest[];
    },
  });
}
export function useMyPartOccurrences(uid: string | null) {
  return useQuery<PartOcc[]>({
    queryKey: ["care", "part", "mine", uid ?? ""],
    enabled: !!uid,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_occurrences")
        .select(PART_OCC_SELECT)
        .eq("assumed_by", uid!)
        .not("part_status", "is", null)
        .neq("part_status", "recebida")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as PartOcc[];
    },
  });
}

/* =============================================================
   2) PAINEL DE COMPRAS PENDENTES (gestão)
   ============================================================= */
type ComprarDialogState =
  | { kind: "comprar_supply"; row: SupplyRequest }
  | { kind: "comprar_part"; row: PartOcc };

export function PurchasesInboxSection({
  unitIds, machines, units, uid,
}: {
  unitIds: string[] | null; // null => all
  machines: MachineLite[];
  units: UnitLite[];
  uid: string | null;
}) {
  const qc = useQueryClient();
  const machineByUnit = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const x of machines) (m[x.unit_id] ??= []).push(x.id);
    return m;
  }, [machines]);
  const machineById = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m])), [machines]);
  const unitById = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u])), [units]);

  const sReq = usePendingSupplyRequests(unitIds);
  const pReq = usePendingPartOccurrences(machineByUnit, unitIds);

  const supplies = sReq.data ?? [];
  const parts = pReq.data ?? [];

  const allUids = [
    ...supplies.flatMap((s) => [s.requested_by, s.assumed_by]),
    ...parts.flatMap((p) => [p.reported_by, p.part_assumed_by, p.assumed_by]),
  ];
  const names = useUserNamesMap(allUids).data ?? {};

  const [dlg, setDlg] = useState<ComprarDialogState | null>(null);
  const [pMode, setPMode] = useState<"presencial" | "online">("presencial");
  const [pNotes, setPNotes] = useState("");
  const [pSupplier, setPSupplier] = useState("");
  const [pValue, setPValue] = useState("");
  const [pPhotos, setPPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const openComprar = (kind: "comprar_supply" | "comprar_part", row: any) => {
    setPMode("presencial"); setPNotes(""); setPSupplier(""); setPValue(""); setPPhotos([]);
    setDlg({ kind, row } as ComprarDialogState);
  };

  const assumeSupply = async (r: SupplyRequest) => {
    if (!uid) return;
    setBusy(r.id);
    try {
      const { error } = await (supabase as any).from("care_supply_requests").update({
        assumed_by: uid, assumed_at: new Date().toISOString(), status: "assumida",
      }).eq("id", r.id);
      if (error) throw new Error(error.message);
      toast.success("Compra assumida");
      qc.invalidateQueries({ queryKey: ["care", "supply"] });
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };
  const assumePart = async (r: PartOcc) => {
    if (!uid) return;
    setBusy(r.id);
    try {
      const ev = [...(r.events ?? []), { type: "compra_assumida", by: uid, at: new Date().toISOString(), note: null }];
      const { error } = await (supabase as any).from("care_occurrences").update({
        part_assumed_by: uid, part_assumed_at: new Date().toISOString(), part_status: "assumida",
        events: ev,
      }).eq("id", r.id);
      if (error) throw new Error(error.message);
      toast.success("Compra assumida");
      qc.invalidateQueries({ queryKey: ["care"] });
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const submitComprar = async () => {
    if (!dlg || !uid) return;
    const now = new Date().toISOString();
    const statusFinal = pMode === "presencial" ? "comprada_presencial" : "aguardando_chegada";
    const valueNum = pValue.trim() ? Number(pValue.replace(",", ".")) : null;
    try {
      if (dlg.kind === "comprar_supply") {
        const r = dlg.row;
        setBusy(r.id);
        const { error } = await (supabase as any).from("care_supply_requests").update({
          status: statusFinal,
          purchase_mode: pMode,
          purchase_notes: pNotes.trim() || null,
          purchase_supplier: pSupplier.trim() || null,
          purchase_photos: pPhotos,
          purchase_value: valueNum,
          purchased_at: now,
        }).eq("id", r.id);
        if (error) throw new Error(error.message);
      } else {
        const r = dlg.row;
        setBusy(r.id);
        const ev = [...(r.events ?? []), { type: "peca_comprada", by: uid, at: now, note: pMode }];
        const { error } = await (supabase as any).from("care_occurrences").update({
          part_status: statusFinal,
          part_purchase_mode: pMode,
          part_purchase_notes: pNotes.trim() || null,
          part_purchase_supplier: pSupplier.trim() || null,
          part_purchase_photos: pPhotos,
          part_purchase_value: valueNum,
          part_purchased_at: now,
          events: ev,
        }).eq("id", r.id);
        if (error) throw new Error(error.message);
      }
      toast.success("Compra registrada");
      setDlg(null);
      qc.invalidateQueries({ queryKey: ["care"] });
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const addPurchasePhoto = async (files: FileList) => {
    if (!uid) return;
    try {
      const arr: string[] = [];
      for (let i = 0; i < files.length; i++) arr.push(await uploadPhoto(files[i], "compras", uid));
      setPPhotos((p) => [...p, ...arr]);
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
  };

  const total = supplies.length + parts.length;
  if (total === 0) return null;

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <ShoppingCart className="size-4" style={{ color: "var(--warning)" }} /> Compras ({total})
      </h3>
      <div className="space-y-2">
        {parts.map((p) => {
          const m = machineById[p.machine_id];
          const unit = m ? unitById[m.unit_id] : undefined;
          const reqName = names[p.reported_by] ?? "…";
          const assumedName = p.part_assumed_by ? (names[p.part_assumed_by] ?? "…") : null;
          const mine = !!uid && p.part_assumed_by === uid;
          return (
            <div key={p.id} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--chart-5) 13%, transparent)", color: "var(--chart-5)" }}>
                  <Wrench className="size-3" /> Peça de ocorrência
                </span>
                <span className="text-[11px] text-muted-foreground">{ageLabel(p.created_at)}</span>
              </div>
              <div className="text-sm">
                <span className="font-semibold">{p.part_request}</span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Pedido por {reqName}
                {unit ? ` · ${unit.name}` : ""}
                {m ? ` · Máquina #${String(m.seq_number ?? "—").padStart(3, "0")}` : ""}
              </div>
              {(p.part_request_photos ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {(p.part_request_photos ?? []).map((u, i) => (
                    <CarePhoto key={i} src={u} className="size-10 rounded object-cover cursor-pointer" onClick={() => openCarePhoto(u)} />
                  ))}
                </div>
              )}
              {p.part_status === "aguardando_chegada" && p.part_purchased_at && (
                <div className="text-[11px] flex items-center gap-1.5" style={{ color: "var(--chart-3)" }}>
                  <Truck className="size-3.5" /> Em trânsito · {daysSince(p.part_purchased_at)} dia{daysSince(p.part_purchased_at) === 1 ? "" : "s"}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {p.part_status === "solicitada" && (
                  <Button size="sm" onClick={() => assumePart(p)} disabled={busy === p.id}>
                    <ShoppingCart className="size-3.5 mr-1.5" /> Assumir compra
                  </Button>
                )}
                {p.part_status !== "solicitada" && assumedName && !mine && (
                  <span className="text-[11px] text-muted-foreground italic">Compra com {assumedName}</span>
                )}
                {mine && (p.part_status === "assumida") && (
                  <Button size="sm" onClick={() => openComprar("comprar_part", p)} disabled={busy === p.id}
                    className="bg-positive text-positive-foreground hover:bg-positive/90">
                    <Check className="size-3.5 mr-1.5" /> Comprado
                  </Button>
                )}
              </div>
            </div>
          );
        })}

        {supplies.map((s) => {
          const unit = unitById[s.unit_id];
          const reqName = names[s.requested_by] ?? "…";
          const assumedName = s.assumed_by ? (names[s.assumed_by] ?? "…") : null;
          const mine = !!uid && s.assumed_by === uid;
          return (
            <div key={s.id} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }}>
                  <Boxes className="size-3" /> Material
                </span>
                <span className="text-[11px] text-muted-foreground">{ageLabel(s.created_at)}</span>
              </div>
              <div className="text-sm">
                {(s.items ?? []).map((it, i) => (
                  <span key={i} className="inline-block mr-2">
                    <span className="font-semibold">{it.qty}×</span> {it.name}
                  </span>
                ))}
                {s.other_desc && (
                  <div className="mt-1">
                    <span className="text-[10px] uppercase text-muted-foreground mr-1">Outros:</span>{s.other_desc}
                  </div>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Pedido por {reqName}{unit ? ` · ${unit.name}` : ""}
              </div>
              {s.other_photo && (
                <CarePhoto src={s.other_photo} className="size-10 rounded object-cover cursor-pointer" onClick={() => openCarePhoto(s.other_photo)} />
              )}
              {s.status === "aguardando_chegada" && s.purchased_at && (
                <div className="text-[11px] flex items-center gap-1.5" style={{ color: "var(--chart-3)" }}>
                  <Truck className="size-3.5" /> Em trânsito · {daysSince(s.purchased_at)} dia{daysSince(s.purchased_at) === 1 ? "" : "s"}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {s.status === "solicitada" && (
                  <Button size="sm" onClick={() => assumeSupply(s)} disabled={busy === s.id}>
                    <ShoppingCart className="size-3.5 mr-1.5" /> Assumir compra
                  </Button>
                )}
                {s.status !== "solicitada" && assumedName && !mine && (
                  <span className="text-[11px] text-muted-foreground italic">Compra com {assumedName}</span>
                )}
                {mine && s.status === "assumida" && (
                  <Button size="sm" onClick={() => openComprar("comprar_supply", s)} disabled={busy === s.id}
                    className="bg-positive text-positive-foreground hover:bg-positive/90">
                    <Check className="size-3.5 mr-1.5" /> Comprado
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!dlg} onOpenChange={(v) => { if (!v) setDlg(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Check className="size-4" /> Registrar compra
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-[11px]">Modo</Label>
              <Select value={pMode} onValueChange={(v: any) => setPMode(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="presencial">Presencial (em mãos)</SelectItem>
                  <SelectItem value="online">Online (aguardando chegada)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px]">Observações</Label>
              <Textarea rows={2} value={pNotes} onChange={(e) => setPNotes(e.target.value)} placeholder="Descrição da compra…" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[11px]">Fornecedor</Label>
                <Input value={pSupplier} onChange={(e) => setPSupplier(e.target.value)} placeholder="Opcional" />
              </div>
              <div>
                <Label className="text-[11px]">Valor</Label>
                <Input inputMode="decimal" value={pValue} onChange={(e) => setPValue(e.target.value)} placeholder="R$ 0,00" />
              </div>
            </div>
            <PhotoStrip label="Fotos (nota/orçamento/print)" urls={pPhotos}
              onAdd={addPurchasePhoto}
              onRemove={(i) => setPPhotos((p) => p.filter((_, k) => k !== i))} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(null)}>Cancelar</Button>
            <Button onClick={submitComprar} disabled={!!busy} className="bg-positive text-positive-foreground hover:bg-positive/90">Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* =============================================================
   3) MINHAS COMPRAS — quem pediu marca "Recebi"
   ============================================================= */
export function MyPurchasesSection({
  uid, machines, units, canManageAny,
}: { uid: string | null; machines: MachineLite[]; units: UnitLite[]; canManageAny?: boolean }) {
  const qc = useQueryClient();
  const supQ = useMySupplyRequests(uid);
  const partQ = useMyPartOccurrences(uid);

  const supplies = (supQ.data ?? []).filter((s) => s.status === "comprada_presencial" || s.status === "aguardando_chegada");
  const parts = (partQ.data ?? []).filter((p) => p.part_status === "comprada_presencial" || p.part_status === "aguardando_chegada");

  const machineById = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m])), [machines]);
  const unitById = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u])), [units]);

  const [busy, setBusy] = useState<string | null>(null);

  const receiveSupply = async (s: SupplyRequest) => {
    if (!uid) return;
    setBusy(s.id);
    try {
      const { error } = await (supabase as any).from("care_supply_requests").update({
        status: "entregue",
        delivered_at: new Date().toISOString(),
        delivered_confirmed_by: uid,
      }).eq("id", s.id);
      if (error) throw new Error(error.message);
      toast.success("Recebimento confirmado");
      qc.invalidateQueries({ queryKey: ["care", "supply"] });
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };
  const receivePart = async (p: PartOcc) => {
    if (!uid) return;
    setBusy(p.id);
    try {
      const now = new Date().toISOString();
      const ev = [...(p.events ?? []), { type: "peca_recebida", by: uid, at: now, note: null }];
      const patch: any = {
        part_status: "recebida",
        part_received_at: now,
        status: "execucao",
        events: ev,
      };
      if (!p.execution_started_at) patch.execution_started_at = now;
      const { error } = await (supabase as any).from("care_occurrences").update(patch).eq("id", p.id);
      if (error) throw new Error(error.message);
      toast.success("Peça recebida — pronto para reparo");
      const executor = p.assumed_by;
      if (executor) {
        void notify([executor], {
          type: "part_received",
          title: "Peça recebida — aguardando reparo",
          body: null,
          link_machine_id: p.machine_id,
          link_occurrence_id: p.id,
        });
      }
      qc.invalidateQueries({ queryKey: ["care"] });
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const total = supplies.length + parts.length;
  if (total === 0) return null;

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
        <Package className="size-4" /> Minhas compras
      </h3>
      <div className="space-y-2">
        {parts.map((p) => {
          const m = machineById[p.machine_id];
          const unit = m ? unitById[m.unit_id] : undefined;
          const inTransit = p.part_status === "aguardando_chegada";
          return (
            <div key={p.id} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--chart-5) 13%, transparent)", color: "var(--chart-5)" }}>
                  <Wrench className="size-3" /> Peça
                </span>
                {inTransit ? (
                  <span className="text-[11px]" style={{ color: "var(--chart-3)" }}>
                    <Truck className="size-3 inline mr-1" /> Em trânsito · {daysSince(p.part_purchased_at)}d
                  </span>
                ) : (
                  <span className="text-[11px]" style={{ color: "var(--positive)" }}>
                    <Store className="size-3 inline mr-1" /> Comprada presencial
                  </span>
                )}
              </div>
              <div className="text-sm font-semibold">{p.part_request}</div>
              <div className="text-[11px] text-muted-foreground">
                {unit ? unit.name : ""}{m ? ` · Máquina #${String(m.seq_number ?? "—").padStart(3, "0")}` : ""}
              </div>
              <Button size="sm" onClick={() => receivePart(p)} disabled={busy === p.id}>
                <Check className="size-3.5 mr-1.5" /> Recebi o material
              </Button>
            </div>
          );
        })}
        {supplies.map((s) => {
          const unit = unitById[s.unit_id];
          const inTransit = s.status === "aguardando_chegada";
          return (
            <div key={s.id} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }}>
                  <Boxes className="size-3" /> Material
                </span>
                {inTransit ? (
                  <span className="text-[11px]" style={{ color: "var(--chart-3)" }}>
                    <Truck className="size-3 inline mr-1" /> Em trânsito · {daysSince(s.purchased_at)}d
                  </span>
                ) : (
                  <span className="text-[11px]" style={{ color: "var(--positive)" }}>
                    <Store className="size-3 inline mr-1" /> Comprada presencial
                  </span>
                )}
              </div>
              <div className="text-sm">
                {(s.items ?? []).map((it, i) => (
                  <span key={i} className="inline-block mr-2"><span className="font-semibold">{it.qty}×</span> {it.name}</span>
                ))}
                {s.other_desc && <div className="mt-1">{s.other_desc}</div>}
              </div>
              <div className="text-[11px] text-muted-foreground">{unit?.name}</div>
              <Button size="sm" onClick={() => receiveSupply(s)} disabled={busy === s.id}>
                <Check className="size-3.5 mr-1.5" /> Recebi o material
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* =============================================================
   4) ABA COMPRAS — histórico completo com filtros
   ============================================================= */
export function ComprasTabView({
  visibleUnitIds, machines, units,
}: {
  visibleUnitIds: string[] | null; // null => todas
  machines: MachineLite[];
  units: UnitLite[];
}) {
  const machineByUnit = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const x of machines) (m[x.unit_id] ??= []).push(x.id);
    return m;
  }, [machines]);
  const machineById = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m])), [machines]);
  const unitById = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u])), [units]);

  const [unitFilter, setUnitFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const scopeUnits = unitFilter ? [unitFilter] : visibleUnitIds;
  const scopeMachineIds = scopeUnits
    ? scopeUnits.flatMap((u) => machineByUnit[u] ?? [])
    : Object.values(machineByUnit).flat();

  const supQ = useQuery<SupplyRequest[]>({
    queryKey: ["care", "supply", "history", scopeUnits ? scopeUnits.slice().sort().join(",") : "all"],
    staleTime: 30_000,
    queryFn: async () => {
      let q = (supabase as any).from("care_supply_requests").select("*").order("created_at", { ascending: false }).limit(500);
      if (scopeUnits) q = q.in("unit_id", scopeUnits);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as SupplyRequest[];
    },
  });
  const partQ = useQuery<PartOcc[]>({
    queryKey: ["care", "part", "history", scopeMachineIds.slice().sort().join(",")],
    enabled: scopeMachineIds.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_occurrences").select(PART_OCC_SELECT)
        .not("part_status", "is", null)
        .in("machine_id", scopeMachineIds)
        .order("created_at", { ascending: false }).limit(500);
      if (error) throw new Error(error.message);
      return (data ?? []) as PartOcc[];
    },
  });

  const supplies = supQ.data ?? [];
  const parts = partQ.data ?? [];

  const matchStatus = (s: string) => statusFilter === "all" || s === statusFilter;

  const supFiltered = supplies.filter((s) => matchStatus(s.status));
  const partFiltered = parts.filter((p) => matchStatus(p.part_status || ""));

  const allUids = [
    ...supplies.flatMap((s) => [s.requested_by, s.assumed_by, s.delivered_confirmed_by]),
    ...parts.flatMap((p) => [p.reported_by, p.part_assumed_by, p.assumed_by]),
  ];
  const names = useUserNamesMap(allUids).data ?? {};

  return (
    <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight flex items-center gap-2">
          <ShoppingCart className="size-5" /> Compras
        </h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {visibleUnitIds && visibleUnitIds.length > 1 && (
            <Select value={unitFilter || "all"} onValueChange={(v) => setUnitFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-[200px] h-9"><SelectValue placeholder="Unidade" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as unidades</SelectItem>
                {visibleUnitIds.map((u) => <SelectItem key={u} value={u}>{unitById[u]?.name ?? u}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {(!visibleUnitIds) && (
            <Select value={unitFilter || "all"} onValueChange={(v) => setUnitFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-[200px] h-9"><SelectValue placeholder="Unidade" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as unidades</SelectItem>
                {units.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px] h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="solicitada">Solicitada</SelectItem>
              <SelectItem value="assumida">Assumida</SelectItem>
              <SelectItem value="comprada_presencial">Comprada presencial</SelectItem>
              <SelectItem value="aguardando_chegada">Aguardando chegada</SelectItem>
              <SelectItem value="entregue">Entregue</SelectItem>
              <SelectItem value="recebida">Recebida</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2"><Wrench className="size-4" /> Peças de ocorrência ({partFiltered.length})</h3>
        {partFiltered.length === 0 ? <div className="text-xs text-muted-foreground">Nenhum registro.</div> : partFiltered.map((p) => {
          const m = machineById[p.machine_id];
          const unit = m ? unitById[m.unit_id] : undefined;
          return (
            <div key={p.id} className="rounded-lg border border-border p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-sm font-semibold">{p.part_request}</div>
                <span className="text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold" style={{ background: "color-mix(in srgb, var(--chart-5) 13%, transparent)", color: "var(--chart-5)" }}>{p.part_status}</span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {unit?.name}{m ? ` · Máquina #${String(m.seq_number ?? "—").padStart(3, "0")}` : ""}
                {" · pedido por "}{names[p.reported_by] ?? "…"} em {fmtDateTime(p.created_at)}
              </div>
              {p.part_assumed_by && (
                <div className="text-[11px] text-muted-foreground">Assumida por {names[p.part_assumed_by] ?? "…"}{p.part_assumed_at ? ` em ${fmtDateTime(p.part_assumed_at)}` : ""}</div>
              )}
              {p.part_purchased_at && (
                <div className="text-[11px] text-muted-foreground">Comprada em {fmtDateTime(p.part_purchased_at)} · {p.part_purchase_mode === "presencial" ? "presencial" : "online"}{p.part_purchase_supplier ? ` · ${p.part_purchase_supplier}` : ""}</div>
              )}
              {p.part_received_at && (
                <div className="text-[11px]" style={{ color: "var(--positive)" }}>Recebida em {fmtDateTime(p.part_received_at)}</div>
              )}
              {(p.part_request_photos ?? []).length + (p.part_purchase_photos ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {[...(p.part_request_photos ?? []), ...(p.part_purchase_photos ?? [])].map((u, i) => (
                    <CarePhoto key={i} src={u} className="size-10 rounded object-cover cursor-pointer" onClick={() => openCarePhoto(u)} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2"><Boxes className="size-4" /> Materiais ({supFiltered.length})</h3>
        {supFiltered.length === 0 ? <div className="text-xs text-muted-foreground">Nenhum registro.</div> : supFiltered.map((s) => {
          const unit = unitById[s.unit_id];
          return (
            <div key={s.id} className="rounded-lg border border-border p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-sm">
                  {(s.items ?? []).map((it, i) => <span key={i} className="mr-2"><span className="font-semibold">{it.qty}×</span> {it.name}</span>)}
                  {s.other_desc && <span className="text-muted-foreground">· {s.other_desc}</span>}
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold" style={{ background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }}>{s.status}</span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {unit?.name} · pedido por {names[s.requested_by] ?? "…"} em {fmtDateTime(s.created_at)}
              </div>
              {s.assumed_by && (
                <div className="text-[11px] text-muted-foreground">Assumida por {names[s.assumed_by] ?? "…"}{s.assumed_at ? ` em ${fmtDateTime(s.assumed_at)}` : ""}</div>
              )}
              {s.purchased_at && (
                <div className="text-[11px] text-muted-foreground">Comprada em {fmtDateTime(s.purchased_at)} · {s.purchase_mode === "presencial" ? "presencial" : "online"}{s.purchase_supplier ? ` · ${s.purchase_supplier}` : ""}</div>
              )}
              {s.delivered_at && (
                <div className="text-[11px]" style={{ color: "var(--positive)" }}>Entregue em {fmtDateTime(s.delivered_at)}</div>
              )}
              {(s.purchase_photos ?? []).length + (s.other_photo ? 1 : 0) > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {s.other_photo && <CarePhoto src={s.other_photo} className="size-10 rounded object-cover cursor-pointer" onClick={() => openCarePhoto(s.other_photo)} />}
                  {(s.purchase_photos ?? []).map((u, i) => (
                    <CarePhoto key={i} src={u} className="size-10 rounded object-cover cursor-pointer" onClick={() => openCarePhoto(u)} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
