import { useMemo, useState } from "react";
import { MarcaLinha } from "@/components/marca/LogoMarca";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/components/app/useMyProfile";
import { Button } from "@/components/ui/button";
import { PackagePlus, Check, X, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

type PendingProduct = {
  id: string;
  name: string;
  secondary_name: string | null;
  brand_id: string | null;
  model_id: string | null;
  manufacturer_code: string | null;
  proposed_by: string | null;
  proposed_at: string | null;
};

type BrandLite = { id: string; name: string };
type ModelLite = { id: string; name: string };
type ProposerLite = { id: string; display_name: string | null; email: string | null };

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export function PendingProductsInbox() {
  const profile = useMyProfile();
  const isAdmin = profile.data?.role === "admin";
  const qc = useQueryClient();
  const [confirmRemove, setConfirmRemove] = useState<PendingProduct | null>(null);

  const pendingQ = useQuery<PendingProduct[]>({
    queryKey: ["care", "pending_products"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_products")
        .select("id, name, secondary_name, brand_id, model_id, manufacturer_code, proposed_by, proposed_at")
        .is("approved_at", null)
        .order("proposed_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as PendingProduct[];
    },
    staleTime: 30_000,
  });

  const brandIds = useMemo(
    () => Array.from(new Set((pendingQ.data ?? []).map((p) => p.brand_id).filter(Boolean))) as string[],
    [pendingQ.data],
  );
  const modelIds = useMemo(
    () => Array.from(new Set((pendingQ.data ?? []).map((p) => p.model_id).filter(Boolean))) as string[],
    [pendingQ.data],
  );
  const proposerIds = useMemo(
    () => Array.from(new Set((pendingQ.data ?? []).map((p) => p.proposed_by).filter(Boolean))) as string[],
    [pendingQ.data],
  );

  const brandsQ = useQuery<BrandLite[]>({
    queryKey: ["care", "pending_products_brands", brandIds],
    enabled: isAdmin && brandIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_brands").select("id, name").in("id", brandIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as BrandLite[];
    },
    staleTime: 60_000,
  });
  const modelsLQ = useQuery<ModelLite[]>({
    queryKey: ["care", "pending_products_models", modelIds],
    enabled: isAdmin && modelIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_models").select("id, name").in("id", modelIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as ModelLite[];
    },
    staleTime: 60_000,
  });
  const proposersQ = useQuery<ProposerLite[]>({
    queryKey: ["care", "pending_products_proposers", proposerIds],
    enabled: isAdmin && proposerIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", proposerIds);
      if (error) throw new Error(error.message);
      return (data ?? []) as ProposerLite[];
    },
    staleTime: 60_000,
  });

  const brandById = useMemo(
    () => Object.fromEntries((brandsQ.data ?? []).map((b) => [b.id, b])),
    [brandsQ.data],
  );
  const modelById = useMemo(
    () => Object.fromEntries((modelsLQ.data ?? []).map((m) => [m.id, m])),
    [modelsLQ.data],
  );
  const proposerById = useMemo(
    () => Object.fromEntries((proposersQ.data ?? []).map((p) => [p.id, p])),
    [proposersQ.data],
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["care", "pending_products"] });
    qc.invalidateQueries({ queryKey: ["care", "products"] });
  };

  const approve = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("care_products")
        .update({ approved_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Produto aprovado"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao aprovar"),
  });

  const reject = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("care_products").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Produto recusado"); invalidate(); setConfirmRemove(null); },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao recusar"),
  });

  if (!isAdmin) return null;
  const items = pendingQ.data ?? [];
  if (pendingQ.isLoading) {
    return (
      <section className="rounded-xl border border-warning/40 bg-warning/5 p-4">
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" /> Carregando produtos pendentes…
        </div>
      </section>
    );
  }
  if (items.length === 0) return null;

  return (
    <section className="rounded-xl border border-warning/40 bg-warning/5 p-4 space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <PackagePlus className="size-4 text-warning" />
        Produtos aguardando aprovação · {items.length}
      </h3>
      <ul className="space-y-2">
        {items.map((p) => {
          const brand = p.brand_id ? brandById[p.brand_id]?.name : null;
          const model = p.model_id ? modelById[p.model_id]?.name : null;
          const proposer = p.proposed_by ? proposerById[p.proposed_by] : null;
          const proposerName = proposer?.display_name || proposer?.email || "—";
          return (
            <li
              key={p.id}
              className="rounded-lg border border-border bg-card p-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm truncate">
                  {p.name}
                  {p.secondary_name ? <span className="text-muted-foreground font-normal"> · {p.secondary_name}</span> : null}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  <MarcaLinha
                    marca={brand}
                    vazio="sem marca"
                    resto={[model, p.manufacturer_code ? `cód. ${p.manufacturer_code}` : null]}
                  />
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Proposto por {proposerName} · {formatWhen(p.proposed_at)}
                </div>
              </div>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmRemove(p)}
                  disabled={reject.isPending}
                >
                  <X className="size-4 mr-1.5" /> Recusar
                </Button>
                <Button
                  size="sm"
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                  onClick={() => approve.mutate(p.id)}
                  disabled={approve.isPending}
                >
                  {approve.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <Check className="size-4 mr-1.5" />}
                  Aprovar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {confirmRemove && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm flex items-center gap-2 min-w-0">
            <AlertTriangle className="size-4 text-destructive shrink-0" />
            <span className="truncate">
              Recusar <span className="font-semibold">{confirmRemove.name}</span>? O produto pendente será apagado.
            </span>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(null)}>Cancelar</Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => reject.mutate(confirmRemove.id)}
              disabled={reject.isPending}
            >
              {reject.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <X className="size-4 mr-1.5" />}
              Confirmar recusa
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
