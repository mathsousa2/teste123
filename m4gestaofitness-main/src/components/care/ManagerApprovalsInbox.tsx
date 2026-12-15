import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Trash2, Wrench, Loader2, Clock, Palette, Hash, Move, ChevronRight, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useCareIdentity } from "@/components/care/useCareIdentity";

type Unit = { id: string; name: string; code: string };
type Product = { id: string; name: string; sector: string | null; brand_id: string | null; model_id: string | null };
type Brand = { id: string; name: string };
type Model = { id: string; name: string };

type PendingMachine = {
  id: string;
  product_id: string;
  unit_id: string;
  color: string | null;
  serial_number: string | null;
  created_at: string;
  created_by: string | null;
  map_x: number | null;
  map_y: number | null;
  map_floor: string | null;
};

type DeleteReqMachine = {
  id: string;
  product_id: string;
  unit_id: string;
  seq_number: number | null;
  delete_requested_at: string;
  delete_requested_by: string | null;
};

type MoveReqMachine = {
  id: string;
  product_id: string;
  unit_id: string;
  seq_number: number | null;
  map_x: number | null;
  map_y: number | null;
  map_floor: string | null;
  map_rotation: number | null;
  proposed_map_x: number | null;
  proposed_map_y: number | null;
  proposed_map_floor: string | null;
  proposed_map_rotation: number | null;
  move_requested_at: string;
  move_requested_by: string | null;
  events: any[] | null;
};

type ChangeReq = {
  id: string;
  machine_id: string;
  field: "serial_number" | "color";
  old_value: string | null;
  new_value: string | null;
  reason: string;
  requested_by: string | null;
  created_at: string;
};

export function ManagerApprovalsInbox({
  visibleUnitIds,
}: {
  visibleUnitIds: string[] | null; // null = all
}) {
  const identity = useCareIdentity();
  const qc = useQueryClient();

  // Only gestao (admin/GG/gerente_unidade) can approve. Skip render entirely for others.
  const isGestaoAnywhere = identity.isAdminOrGG
    || identity.roles.some((r) => r.role === "gerente_unidade");


  const unitsQ = useQuery<Unit[]>({
    queryKey: ["care", "units-lite"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_units").select("id, name, code");
      if (error) throw new Error(error.message);
      return (data ?? []) as Unit[];
    },
    staleTime: 60_000,
  });
  const productsQ = useQuery<Product[]>({
    queryKey: ["care", "products-lite-approvals"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_products").select("id, name, sector, brand_id, model_id");
      if (error) throw new Error(error.message);
      return (data ?? []) as Product[];
    },
    staleTime: 60_000,
  });
  const unitsById = useMemo(
    () => Object.fromEntries((unitsQ.data ?? []).map((u) => [u.id, u])),
    [unitsQ.data],
  );
  const productsById = useMemo(
    () => Object.fromEntries((productsQ.data ?? []).map((p) => [p.id, p])),
    [productsQ.data],
  );

  const brandIds = useMemo(
    () => Array.from(new Set((productsQ.data ?? []).map((p) => p.brand_id).filter(Boolean) as string[])),
    [productsQ.data],
  );
  const modelIds = useMemo(
    () => Array.from(new Set((productsQ.data ?? []).map((p) => p.model_id).filter(Boolean) as string[])),
    [productsQ.data],
  );
  const brandsQ = useQuery<Brand[]>({
    queryKey: ["care", "brands-lite-approvals", brandIds.join(",")],
    enabled: brandIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_brands").select("id, name").in("id", brandIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as Brand[];
    },
    staleTime: 60_000,
  });
  const modelsQ = useQuery<Model[]>({
    queryKey: ["care", "models-lite-approvals", modelIds.join(",")],
    enabled: modelIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_models").select("id, name").in("id", modelIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as Model[];
    },
    staleTime: 60_000,
  });
  const brandById = useMemo(
    () => Object.fromEntries((brandsQ.data ?? []).map((b) => [b.id, b.name])),
    [brandsQ.data],
  );
  const modelById = useMemo(
    () => Object.fromEntries((modelsQ.data ?? []).map((m) => [m.id, m.name])),
    [modelsQ.data],
  );

  const pendingMachinesQ = useQuery<PendingMachine[]>({
    queryKey: ["care", "pending-machines", visibleUnitIds?.join(",") ?? "all"],
    queryFn: async () => {
      let q = (supabase as any)
        .from("care_machines")
        .select("id, product_id, unit_id, color, serial_number, created_at, created_by, map_x, map_y, map_floor")
        .is("approved_at", null)
        .order("created_at", { ascending: false });
      if (visibleUnitIds) q = q.in("unit_id", visibleUnitIds);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as PendingMachine[];
    },
    staleTime: 15_000,
  });

  const pendingCreatorIds = useMemo(
    () => Array.from(new Set((pendingMachinesQ.data ?? []).map((m) => m.created_by).filter(Boolean) as string[])),
    [pendingMachinesQ.data],
  );
  const pendingCreatorsQ = useQuery({
    queryKey: ["care", "pending-creators", pendingCreatorIds.join(",")],
    enabled: pendingCreatorIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", pendingCreatorIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; display_name: string | null; email: string | null }[];
    },
    staleTime: 60_000,
  });
  const creatorNameById = useMemo(
    () => Object.fromEntries((pendingCreatorsQ.data ?? []).map((p) => [p.id, p.display_name || p.email || "Usuário"])),
    [pendingCreatorsQ.data],
  );

  const deleteReqsQ = useQuery<DeleteReqMachine[]>({
    queryKey: ["care", "delete-requests", visibleUnitIds?.join(",") ?? "all"],
    enabled: identity.isAdminOrGG,
    queryFn: async () => {
      let q = (supabase as any)
        .from("care_machines")
        .select("id, product_id, unit_id, seq_number, delete_requested_at, delete_requested_by")
        .not("delete_requested_at", "is", null)
        .order("delete_requested_at", { ascending: false });
      if (visibleUnitIds) q = q.in("unit_id", visibleUnitIds);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as DeleteReqMachine[];
    },
    staleTime: 15_000,
  });

  const moveReqsQ = useQuery<MoveReqMachine[]>({
    queryKey: ["care", "move-requests", visibleUnitIds?.join(",") ?? "all"],
    queryFn: async () => {
      let q = (supabase as any)
        .from("care_machines")
        .select("id, product_id, unit_id, seq_number, map_x, map_y, map_floor, map_rotation, proposed_map_x, proposed_map_y, proposed_map_floor, proposed_map_rotation, move_requested_at, move_requested_by, events")
        .not("move_requested_at", "is", null)
        .order("move_requested_at", { ascending: false });
      if (visibleUnitIds) q = q.in("unit_id", visibleUnitIds);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as MoveReqMachine[];
    },
    staleTime: 15_000,
  });

  const changesQ = useQuery<ChangeReq[]>({
    queryKey: ["care", "machine-changes", visibleUnitIds?.join(",") ?? "all"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_machine_changes")
        .select("id, machine_id, field, old_value, new_value, reason, requested_by, created_at")
        .eq("status", "pendente")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as ChangeReq[];
    },
    staleTime: 15_000,
  });

  // Fetch unit_id for each change to filter by visible units
  const changeMachineIds = useMemo(
    () => Array.from(new Set((changesQ.data ?? []).map((c) => c.machine_id))),
    [changesQ.data],
  );
  const changeMachinesQ = useQuery({
    queryKey: ["care", "change-machines", changeMachineIds.join(",")],
    enabled: changeMachineIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_machines")
        .select("id, unit_id, product_id, seq_number")
        .in("id", changeMachineIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; unit_id: string; product_id: string; seq_number: number | null }[];
    },
    staleTime: 15_000,
  });
  const changeMachineById = useMemo(
    () => Object.fromEntries((changeMachinesQ.data ?? []).map((m) => [m.id, m])),
    [changeMachinesQ.data],
  );

  const filteredChanges = useMemo(() => {
    const list = changesQ.data ?? [];
    if (!visibleUnitIds) return list.filter((c) => changeMachineById[c.machine_id]);
    return list.filter((c) => {
      const m = changeMachineById[c.machine_id];
      return m && visibleUnitIds.includes(m.unit_id);
    });
  }, [changesQ.data, changeMachineById, visibleUnitIds]);

  const moveReqs = useMemo(() => {
    const list = moveReqsQ.data ?? [];
    if (!visibleUnitIds) return list;
    return list.filter((m) => visibleUnitIds.includes(m.unit_id));
  }, [moveReqsQ.data, visibleUnitIds]);

  const requesterIds = useMemo(
    () => Array.from(new Set(moveReqs.map((m) => m.move_requested_by).filter(Boolean) as string[])),
    [moveReqs],
  );
  const requestersQ = useQuery({
    queryKey: ["care", "move-requesters", requesterIds.join(",")],
    enabled: requesterIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", requesterIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; display_name: string | null; email: string | null }[];
    },
    staleTime: 60_000,
  });
  const requesterById = useMemo(
    () => Object.fromEntries((requestersQ.data ?? []).map((p) => [p.id, p.display_name || p.email || "Usuário"])),
    [requestersQ.data],
  );

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["care", "pending-machines"] });
    qc.invalidateQueries({ queryKey: ["care", "delete-requests"] });
    qc.invalidateQueries({ queryKey: ["care", "machine-changes"] });
    qc.invalidateQueries({ queryKey: ["care", "move-requests"] });
    qc.invalidateQueries({ queryKey: ["care-machines"] });
    qc.invalidateQueries({ queryKey: ["care", "machines"] });
  };

  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (key: string) => setExpandedGroups((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const appendEvent = async (machineId: string, ev: any) => {
    try {
      const { data } = await (supabase as any)
        .from("care_machines").select("events").eq("id", machineId).single();
      const prev: any[] = Array.isArray(data?.events) ? data.events : [];
      await (supabase as any).from("care_machines").update({ events: [...prev, ev] }).eq("id", machineId);
    } catch {}
  };

  // O número de identidade é alocado pelo banco (com trava por unidade), nunca
  // a partir da lista em cache. Em conflito benigno (23505) repete uma vez.
  const aplicarAprovacao = async (
    machineId: string,
    unitId: string,
    patch: Record<string, any>,
    precisaSeq: boolean,
  ) => {
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      const corpo = { ...patch };
      if (precisaSeq) {
        const { data: seq, error: seqErr } = await (supabase as any)
          .rpc("care_next_machine_seq", { p_unit_id: unitId });
        if (seqErr) throw new Error(seqErr.message);
        corpo.seq_number = seq as number;
      }
      const { error } = await (supabase as any)
        .from("care_machines").update(corpo).eq("id", machineId);
      if (!error) return;
      const conflito = (error as any).code === "23505";
      if (!conflito || !precisaSeq || tentativa === 1) throw new Error(error.message);
    }
  };


  const approveMachine = async (m: PendingMachine) => {
    setBusyId(m.id);
    try {
      const { data: uData } = await supabase.auth.getUser();
      const uid = uData.user?.id ?? null;
      const nowIso = new Date().toISOString();
      // Check if unit is initialized
      const { data: unitRow } = await (supabase as any)
        .from("care_units").select("initialized_at").eq("id", m.unit_id).single();
      const patch: any = { approved_at: nowIso, approved_by: uid };
      await aplicarAprovacao(m.id, m.unit_id, patch, unitRow?.initialized_at != null);
      await appendEvent(m.id, { type: "aprovada", by: uid, at: nowIso });
      toast.success("Máquina aprovada");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao aprovar");
    } finally {
      setBusyId(null);
    }
  };

  const refuseMachine = async (m: PendingMachine) => {
    if (!window.confirm("Recusar e excluir esta máquina pendente?")) return;
    setBusyId(m.id);
    try {
      const { error } = await (supabase as any).from("care_machines").delete().eq("id", m.id);
      if (error) throw new Error(error.message);
      toast.success("Cadastro recusado");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao recusar");
    } finally {
      setBusyId(null);
    }
  };

  const approveMachines = async (list: PendingMachine[], busyKey: string) => {
    if (list.length === 0) return;
    setBusyId(busyKey);
    try {
      let okCount = 0;
      for (const m of list) {
        try {
          const { data: uData } = await supabase.auth.getUser();
          const uid = uData.user?.id ?? null;
          const nowIso = new Date().toISOString();
          const { data: unitRow } = await (supabase as any)
            .from("care_units").select("initialized_at").eq("id", m.unit_id).single();
          const patch: any = { approved_at: nowIso, approved_by: uid };
          await aplicarAprovacao(m.id, m.unit_id, patch, unitRow?.initialized_at != null);
          await appendEvent(m.id, { type: "aprovada", by: uid, at: nowIso });
          okCount++;
        } catch (e: any) {
          toast.error(e?.message ?? "Erro ao aprovar");
        }
      }
      if (okCount > 0) toast.success(okCount === 1 ? "Máquina aprovada" : `${okCount} máquinas aprovadas`);
      invalidateAll();
    } finally {
      setBusyId(null);
    }
  };

  const refuseMachines = async (list: PendingMachine[], busyKey: string) => {
    if (list.length === 0) return;
    const msg = list.length === 1
      ? "Recusar e excluir esta máquina pendente?"
      : `Recusar e excluir ${list.length} máquinas pendentes?`;
    if (!window.confirm(msg)) return;
    setBusyId(busyKey);
    try {
      const { error } = await (supabase as any).from("care_machines").delete().in("id", list.map((m) => m.id));
      if (error) throw new Error(error.message);
      toast.success(list.length === 1 ? "Cadastro recusado" : `${list.length} cadastros recusados`);
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao recusar");
    } finally {
      setBusyId(null);
    }
  };


  const approveDelete = async (m: DeleteReqMachine) => {
    if (!window.confirm("Excluir esta máquina definitivamente? Ação permanente.")) return;
    setBusyId(m.id);
    try {
      const { error } = await (supabase as any).from("care_machines").delete().eq("id", m.id);
      if (error) throw new Error(error.message);
      toast.success("Máquina excluída");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao excluir");
    } finally {
      setBusyId(null);
    }
  };

  const refuseDelete = async (m: DeleteReqMachine) => {
    setBusyId(m.id);
    try {
      const { error } = await (supabase as any).from("care_machines")
        .update({ delete_requested_at: null, delete_requested_by: null })
        .eq("id", m.id);
      if (error) throw new Error(error.message);
      toast.success("Solicitação recusada");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao recusar");
    } finally {
      setBusyId(null);
    }
  };

  const approveChange = async (c: ChangeReq) => {
    setBusyId(c.id);
    try {
      const { data: uData } = await supabase.auth.getUser();
      const uid = uData.user?.id ?? null;
      const nowIso = new Date().toISOString();
      const patch: any = {};
      patch[c.field] = c.new_value;
      const { error: e1 } = await (supabase as any).from("care_machines").update(patch).eq("id", c.machine_id);
      if (e1) throw new Error(e1.message);
      const { error: e2 } = await (supabase as any).from("care_machine_changes")
        .update({ status: "aprovada", decided_by: uid, decided_at: nowIso })
        .eq("id", c.id);
      if (e2) throw new Error(e2.message);
      await appendEvent(c.machine_id, {
        type: "campo_alterado", field: c.field, old: c.old_value, new: c.new_value, by: uid, at: nowIso,
      });
      toast.success("Alteração aplicada");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao aprovar");
    } finally {
      setBusyId(null);
    }
  };

  const refuseChange = async (c: ChangeReq) => {
    setBusyId(c.id);
    try {
      const { data: uData } = await supabase.auth.getUser();
      const uid = uData.user?.id ?? null;
      const { error } = await (supabase as any).from("care_machine_changes")
        .update({ status: "recusada", decided_by: uid, decided_at: new Date().toISOString() })
        .eq("id", c.id);
      if (error) throw new Error(error.message);
      toast.success("Solicitação recusada");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao recusar");
    } finally {
      setBusyId(null);
    }
  };

  const approveMove = async (m: MoveReqMachine) => {
    setBusyId(m.id);
    try {
      const { data: uData } = await supabase.auth.getUser();
      const uid = uData.user?.id ?? null;
      const nowIso = new Date().toISOString();
      const patch: any = {
        map_x: m.proposed_map_x, map_y: m.proposed_map_y,
        map_floor: m.proposed_map_floor, map_rotation: m.proposed_map_rotation,
        proposed_map_x: null, proposed_map_y: null, proposed_map_floor: null, proposed_map_rotation: null,
        move_requested_by: null, move_requested_at: null,
      };
      const { error } = await (supabase as any).from("care_machines").update(patch).eq("id", m.id);
      if (error) throw new Error(error.message);
      await appendEvent(m.id, { type: "mover_aprovado", by: uid, at: nowIso });
      toast.success("Movimentação aprovada");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao aprovar");
    } finally {
      setBusyId(null);
    }
  };

  const refuseMove = async (m: MoveReqMachine) => {
    setBusyId(m.id);
    try {
      const { data: uData } = await supabase.auth.getUser();
      const uid = uData.user?.id ?? null;
      const nowIso = new Date().toISOString();
      const { error } = await (supabase as any).from("care_machines")
        .update({ proposed_map_x: null, proposed_map_y: null, proposed_map_floor: null, proposed_map_rotation: null, move_requested_by: null, move_requested_at: null })
        .eq("id", m.id);
      if (error) throw new Error(error.message);
      await appendEvent(m.id, { type: "mover_recusado", by: uid, at: nowIso });
      toast.success("Movimentação recusada");
      invalidateAll();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao recusar");
    } finally {
      setBusyId(null);
    }
  };

  const unitLabel = (uid: string) => {
    const u = unitsById[uid];
    return u ? `${u.name}` : "—";
  };
  const productLabel = (pid: string) => productsById[pid]?.name ?? "—";
  const floorLabel = (f: string | null) => f ? f : "—";

  const pending = pendingMachinesQ.data ?? [];
  const deleteReqs = identity.isAdminOrGG ? (deleteReqsQ.data ?? []) : [];
  const changes = filteredChanges;
  const moves = moveReqs;
  const total = pending.length + deleteReqs.length + changes.length + moves.length;
  if (!isGestaoAnywhere || total === 0) return null;

  return (
    <section className="rounded-xl border border-warning/40 bg-warning/5 p-4 space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Clock className="size-4 text-warning" /> Aprovações pendentes ({total})
      </h3>

      {pending.length > 0 && (() => {
        // Group by product_id
        const groupsMap = new Map<string, PendingMachine[]>();
        for (const m of pending) {
          const arr = groupsMap.get(m.product_id) ?? [];
          arr.push(m);
          groupsMap.set(m.product_id, arr);
        }
        const groups = Array.from(groupsMap.entries()).map(([pid, items]) => ({ pid, items }));
        // Sort groups by most recent item
        groups.sort((a, b) => {
          const ta = Math.max(...a.items.map((i) => new Date(i.created_at).getTime()));
          const tb = Math.max(...b.items.map((i) => new Date(i.created_at).getTime()));
          return tb - ta;
        });
        const fmtDate = (iso: string) => {
          try { return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { return "—"; }
        };
        return (
          <div className="space-y-1.5">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Novas máquinas</div>
            {groups.map(({ pid, items }) => {
              const prod = productsById[pid];
              const name = prod?.name ?? "—";
              const sector = prod?.sector ?? null;
              const brand = prod?.brand_id ? (brandById[prod.brand_id] ?? "—") : "—";
              const model = prod?.model_id ? (modelById[prod.model_id] ?? "—") : "—";
              const floors = Array.from(new Set(items.map((i) => i.map_floor).filter(Boolean) as string[]));
              const floorsLabel = floors.length === 0 ? "—" : floors.length === 1 ? floors[0] : "vários andares";
              const creators = Array.from(new Set(items.map((i) => i.created_by).filter(Boolean) as string[]));
              const creatorsLabel = creators.length === 0
                ? "—"
                : creators.length === 1
                  ? (creatorNameById[creators[0]] ?? "—")
                  : "vários usuários";
              const unitNames = Array.from(new Set(items.map((i) => unitsById[i.unit_id]?.name).filter(Boolean) as string[]));
              const unitsLabel = unitNames.length === 1 ? unitNames[0] : unitNames.length > 1 ? `${unitNames.length} unidades` : "—";
              const groupKey = `grp:${pid}`;
              const isOpen = expandedGroups.has(groupKey);
              const isBusy = busyId === groupKey || items.some((i) => busyId === i.id);
              const brandModel = [brand, model].filter((s) => s && s !== "—").join(" · ") || "—";
              return (
                <div key={pid} className="rounded-md border border-border/60 bg-background/50">
                  <div className="flex items-start justify-between gap-2 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupKey)}
                      className="min-w-0 flex-1 text-left flex items-start gap-2"
                    >
                      <span className="mt-0.5 text-muted-foreground">
                        {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 flex-wrap">
                          <Wrench className="size-3.5 shrink-0" />
                          <span className="font-medium truncate">
                            {name}{items.length > 1 ? ` ×${items.length}` : ""}
                          </span>
                          {sector && (
                            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-warning/15 text-warning border border-warning/30">
                              {sector}
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-muted-foreground truncate">
                          {brandModel} · {floorsLabel} · {unitsLabel} · por {creatorsLabel}
                        </span>
                      </span>
                    </button>
                    <div className="flex gap-1.5 shrink-0">
                      <Button size="sm" disabled={isBusy} onClick={() => approveMachines(items, groupKey)}>
                        {busyId === groupKey ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                        <span className="ml-1">{items.length > 1 ? "Aprovar todas" : "Aprovar"}</span>
                      </Button>
                      <Button size="sm" variant="outline" disabled={isBusy} onClick={() => refuseMachines(items, groupKey)}>
                        <XCircle className="size-3.5 mr-1" />
                        {items.length > 1 ? "Recusar todas" : "Recusar"}
                      </Button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="border-t border-border/60 divide-y divide-border/40">
                      {items.map((m) => {
                        const positioned = m.map_x != null && m.map_y != null;
                        const creator = m.created_by ? (creatorNameById[m.created_by] ?? "—") : "—";
                        const isRowBusy = busyId === m.id;
                        return (
                          <div key={m.id} className="flex items-start justify-between gap-2 px-3 py-2 text-xs">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-foreground/90 truncate">
                                {unitsById[m.unit_id]?.name ?? "—"} · andar {m.map_floor ?? "—"} · {positioned ? "no mapa" : "sem posição"}
                              </div>
                              <div className="text-muted-foreground truncate">
                                Nº série: {m.serial_number || "—"} · por {creator} · {fmtDate(m.created_at)}
                              </div>
                            </div>
                            {items.length > 1 && (
                              <div className="flex gap-1.5 shrink-0">
                                <Button size="sm" variant="secondary" disabled={isRowBusy || busyId === groupKey} onClick={() => approveMachines([m], m.id)}>
                                  {isRowBusy ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                                  <span className="ml-1">Aprovar</span>
                                </Button>
                                <Button size="sm" variant="outline" disabled={isRowBusy || busyId === groupKey} onClick={() => refuseMachines([m], m.id)}>
                                  <XCircle className="size-3.5 mr-1" /> Recusar
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}


      {deleteReqs.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Exclusões solicitadas</div>
          {deleteReqs.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 text-sm rounded-md border border-border/60 bg-background/50 px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate flex items-center gap-1.5"><Trash2 className="size-3.5" />{productLabel(m.product_id)}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {unitLabel(m.unit_id)}{m.seq_number != null ? ` · #${String(m.seq_number).padStart(3, "0")}` : ""}
                </div>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="destructive" disabled={busyId === m.id} onClick={() => approveDelete(m)}>
                  {busyId === m.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  <span className="ml-1">Aprovar</span>
                </Button>
                <Button size="sm" variant="outline" disabled={busyId === m.id} onClick={() => refuseDelete(m)}>
                  <XCircle className="size-3.5 mr-1" /> Recusar
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {changes.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Alterações solicitadas</div>
          {changes.map((c) => {
            const mach = changeMachineById[c.machine_id];
            const Icon = c.field === "color" ? Palette : Hash;
            return (
              <div key={c.id} className="flex items-center justify-between gap-2 text-sm rounded-md border border-border/60 bg-background/50 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate flex items-center gap-1.5">
                    <Icon className="size-3.5" />
                    {mach ? productLabel(mach.product_id) : "Máquina"}
                    <span className="text-xs text-muted-foreground font-normal">
                      · {c.field === "color" ? "cor" : "nº série"}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    de <span className="font-mono">{c.old_value ?? "—"}</span> → <span className="font-mono">{c.new_value ?? "—"}</span>
                  </div>
                  {c.reason && <div className="text-[11px] text-muted-foreground truncate italic">"{c.reason}"</div>}
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" disabled={busyId === c.id} onClick={() => approveChange(c)}>
                    {busyId === c.id ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    <span className="ml-1">Aprovar</span>
                  </Button>
                  <Button size="sm" variant="outline" disabled={busyId === c.id} onClick={() => refuseChange(c)}>
                    <XCircle className="size-3.5 mr-1" /> Recusar
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {moves.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Movimentações de máquina</div>
          {moves.map((m) => {
            const who = m.move_requested_by ? (requesterById[m.move_requested_by] ?? "Líder") : "Líder";
            const code = m.seq_number != null ? `#${String(m.seq_number).padStart(3, "0")}` : "";
            const fromTxt = `${floorLabel(m.map_floor)} · (${m.map_x != null ? Math.round(m.map_x) : "—"}, ${m.map_y != null ? Math.round(m.map_y) : "—"})`;
            const toTxt = `${floorLabel(m.proposed_map_floor)} · (${m.proposed_map_x != null ? Math.round(m.proposed_map_x) : "—"}, ${m.proposed_map_y != null ? Math.round(m.proposed_map_y) : "—"})`;
            return (
              <div key={m.id} className="flex items-center justify-between gap-2 text-sm rounded-md border border-border/60 bg-background/50 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate flex items-center gap-1.5">
                    <Move className="size-3.5" />
                    Movimentação de {productLabel(m.product_id)} {code}
                    <span className="text-xs text-muted-foreground font-normal">· por {who}</span>
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {unitLabel(m.unit_id)} · de <span className="font-mono">{fromTxt}</span> → <span className="font-mono">{toTxt}</span>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" disabled={busyId === m.id} onClick={() => approveMove(m)}>
                    {busyId === m.id ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    <span className="ml-1">Aprovar</span>
                  </Button>
                  <Button size="sm" variant="outline" disabled={busyId === m.id} onClick={() => refuseMove(m)}>
                    <XCircle className="size-3.5 mr-1" /> Recusar
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
