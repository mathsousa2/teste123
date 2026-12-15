import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCareIdentity } from "@/components/care/useCareIdentity";
import { CloudOff, RefreshCw } from "lucide-react";

type Row = {
  user_id: string;
  device_id: string;
  unit_id: string | null;
  pending_count: number;
  error_count: number;
  oldest_pending_at: string | null;
  last_error: string | null;
  platform: string | null;
  last_seen_at: string;
};

type ProfileLite = { id: string; display_name: string | null; email: string | null };

const DAY_MS = 24 * 60 * 60 * 1000;

function localStartOfDay(d: Date): number {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return x.getTime();
}

function daysAgoLabel(iso: string | null): string {
  if (!iso) return "";
  const then = new Date(iso);
  const nowDay = localStartOfDay(new Date());
  const thenDay = localStartOfDay(then);
  const days = Math.max(0, Math.round((nowDay - thenDay) / DAY_MS));
  if (days <= 0) {
    const hrs = Math.max(1, Math.round((Date.now() - then.getTime()) / (60 * 60 * 1000)));
    return `há ${hrs}h`;
  }
  if (days === 1) return "há 1 dia";
  return `há ${days} dias`;
}

function isOldPending(iso: string | null): boolean {
  if (!iso) return false;
  return Date.now() - new Date(iso).getTime() > DAY_MS;
}

export function SyncHealthCard() {
  const identity = useCareIdentity();
  const isAdminOrGG = identity.isAdminOrGG;
  const myUnitIds = identity.myUnitIds ?? [];
  const canSee = isAdminOrGG || myUnitIds.length > 0;

  const q = useQuery<Row[]>({
    queryKey: ["care", "device_sync", isAdminOrGG ? "all" : myUnitIds.join(",")],
    enabled: canSee,
    staleTime: 60_000,
    queryFn: async () => {
      let query = (supabase as any)
        .from("care_device_sync")
        .select("user_id, device_id, unit_id, pending_count, error_count, oldest_pending_at, last_error, platform, last_seen_at");
      // Server-side RLS já limita; filtro extra apenas para reduzir payload
      // no caso do gerente de unidade.
      if (!isAdminOrGG && myUnitIds.length > 0) {
        query = query.in("unit_id", myUnitIds);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []) as Row[];
    },
  });

  const problems = useMemo(() => {
    const rows = q.data ?? [];
    return rows.filter((r) => r.error_count > 0 || (r.pending_count > 0 && isOldPending(r.oldest_pending_at)));
  }, [q.data]);

  const userIds = useMemo(
    () => Array.from(new Set(problems.map((r) => r.user_id))),
    [problems],
  );

  const profilesQ = useQuery<Record<string, ProfileLite>>({
    queryKey: ["care", "device_sync", "profiles", userIds.sort().join(",")],
    enabled: userIds.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds);
      if (error) throw new Error(error.message);
      const map: Record<string, ProfileLite> = {};
      for (const p of (data ?? []) as ProfileLite[]) map[p.id] = p;
      return map;
    },
  });

  if (!canSee) return null;
  if (problems.length === 0) return null;

  const sorted = [...problems].sort((a, b) => {
    if ((b.error_count > 0 ? 1 : 0) !== (a.error_count > 0 ? 1 : 0)) {
      return (b.error_count > 0 ? 1 : 0) - (a.error_count > 0 ? 1 : 0);
    }
    const ao = a.oldest_pending_at ? new Date(a.oldest_pending_at).getTime() : Infinity;
    const bo = b.oldest_pending_at ? new Date(b.oldest_pending_at).getTime() : Infinity;
    return ao - bo;
  });

  return (
    <div className="rounded-lg border border-border bg-card p-3 space-y-2">
      <div className="flex items-center gap-2">
        <CloudOff className="size-4 text-warning" />
        <h3 className="text-sm font-semibold">Saúde da sincronização</h3>
      </div>
      <ul className="space-y-2">
        {sorted.map((r) => {
          const prof = profilesQ.data?.[r.user_id];
          const who = prof?.display_name || prof?.email || "Usuário";
          const total = r.error_count + r.pending_count;
          const when = daysAgoLabel(r.oldest_pending_at ?? r.last_seen_at);
          return (
            <li key={`${r.user_id}:${r.device_id}`} className="rounded-md border border-border/60 p-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{who}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {r.platform || "Dispositivo"}
                  </div>
                  <div className="text-xs text-foreground/80 mt-1 flex items-center gap-1.5">
                    <RefreshCw className="size-3" />
                    {total} registro{total === 1 ? "" : "s"} preso{total === 1 ? "" : "s"} {when}
                  </div>
                  {r.last_error ? (
                    <div className="text-[11px] text-muted-foreground mt-1 line-clamp-2 break-words">
                      {r.last_error}
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  {r.error_count > 0 ? (
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-destructive/15 text-destructive">
                      {r.error_count} não enviado{r.error_count === 1 ? "" : "s"}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-warning/15 text-warning">
                      {r.pending_count} pendente{r.pending_count === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="text-[11px] text-muted-foreground pt-1">
        Peça à pessoa para abrir o app com internet.
      </div>
    </div>
  );
}
