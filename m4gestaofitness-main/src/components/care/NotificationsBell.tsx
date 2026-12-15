import { getLocalUser } from "@/lib/care/localUser";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { refreshPreventivaResumoNotifs } from "@/lib/care/preventive-notifs.functions";

type CareNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link_machine_id: string | null;
  link_occurrence_id: string | null;
  unit_id: string | null;
  read_at: string | null;
  created_at: string;
  updated_at: string | null;
};

async function fetchMyNotifications(): Promise<CareNotification[]> {
  const { data: uData } = await getLocalUser();
  const uid = uData.user?.id;
  if (!uid) return [];
  const { data, error } = await (supabase as any)
    .from("care_notifications")
    .select("id,type,title,body,link_machine_id,link_occurrence_id,unit_id,read_at,created_at,updated_at")
    .eq("user_id", uid)
    .order("updated_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return [];
  return (data ?? []) as CareNotification[];
}

function timeAgo(iso: string): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "";
  const s = Math.max(0, Math.floor((Date.now() - d) / 1000));
  if (s < 60) return `há ${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const dd = Math.floor(h / 24);
  if (dd < 30) return `há ${dd} d`;
  const mo = Math.floor(dd / 30);
  return `há ${mo} mês${mo === 1 ? "" : "es"}`;
}

async function fetchMachineCodeById(machineId: string): Promise<string | null> {
  try {
    const { data: m } = await (supabase as any)
      .from("care_machines").select("unit_id, seq_number").eq("id", machineId).maybeSingle();
    if (!m) return null;
    const { data: u } = await (supabase as any)
      .from("care_units").select("code").eq("id", m.unit_id).maybeSingle();
    if (!u?.code || m.seq_number == null) return null;
    return `${u.code}-MAQ-${String(m.seq_number).padStart(3, "0")}`;
  } catch { return null; }
}

export function NotificationsBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const refresh = useServerFn(refreshPreventivaResumoNotifs);
  const q = useQuery({
    queryKey: ["care", "notifications"],
    queryFn: async () => {
      try { await refresh({ data: undefined as any }); } catch {}
      return fetchMyNotifications();
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
  const items = q.data ?? [];
  const unread = useMemo(() => items.filter((n) => !n.read_at).length, [items]);

  const markAll = useMutation({
    mutationFn: async () => {
      const { data: uData } = await getLocalUser();
      const uid = uData.user?.id;
      if (!uid) return;
      await (supabase as any)
        .from("care_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", uid)
        .is("read_at", null);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["care", "notifications"] }),
  });

  const markOne = async (id: string) => {
    try {
      await (supabase as any)
        .from("care_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .is("read_at", null);
      qc.invalidateQueries({ queryKey: ["care", "notifications"] });
    } catch {}
  };

  const handleClick = async (n: CareNotification) => {
    if (!n.read_at) await markOne(n.id);
    // Resumo de preventivas vencidas → aba Preventiva
    if (n.type === "preventiva_resumo") {
      navigate({ to: "/zelo/equipamentos", search: { tab: "preventive" } as any });
      return;
    }
    if (n.type === "preventiva_chegando" || n.type === "preventiva_nunca_feita") {
      navigate({ to: "/zelo/equipamentos", search: { tab: "preventive" } as any });
      return;
    }
    if (n.link_machine_id) {
      const code = await fetchMachineCodeById(n.link_machine_id);
      if (code) {
        navigate({ to: "/zelo/equipamentos", search: { mcode: code } as any });
        return;
      }
    }
    // Occurrences: route by machine code when possible (occurrences view opens per unit)
    if (n.link_occurrence_id) {
      try {
        const { data } = await (supabase as any)
          .from("care_occurrences").select("machine_id").eq("id", n.link_occurrence_id).maybeSingle();
        const mid = data?.machine_id as string | undefined;
        if (mid) {
          const code = await fetchMachineCodeById(mid);
          if (code) {
            navigate({ to: "/zelo/equipamentos", search: { mcode: code } as any });
            return;
          }
        }
      } catch {}
    }
    navigate({ to: "/zelo/equipamentos" });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative size-9 rounded-full bg-muted hover:bg-muted/70 text-foreground flex items-center justify-center transition"
          aria-label="Notificações"
        >
          <Bell className="size-4" />
          {unread > 0 && (
            <span
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center bg-destructive text-destructive-foreground"
              aria-label={`${unread} não lidas`}
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border">
          <div className="text-sm font-semibold">Notificações</div>
          <button
            type="button"
            onClick={() => markAll.mutate()}
            disabled={unread === 0 || markAll.isPending}
            className="text-xs inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-muted/60 disabled:opacity-40"
          >
            <Check className="size-3" />
            Marcar todas como lidas
          </button>
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              Sem novidades por aqui.
            </div>
          ) : (
            items.map((n) => {
              const unreadRow = !n.read_at;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleClick(n)}
                  className={cn(
                    "w-full text-left px-3 py-2.5 border-b border-border last:border-b-0 hover:bg-muted/40 transition",
                    unreadRow && "bg-muted/20",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        "mt-1.5 size-2 rounded-full flex-shrink-0",
                        unreadRow ? "bg-destructive" : "bg-transparent",
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <div className={cn("text-sm truncate", unreadRow ? "font-semibold" : "font-medium")}>
                        {n.title}
                      </div>
                      {n.body && (
                        <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                          {n.body}
                        </div>
                      )}
                      <div className="text-[10px] text-muted-foreground/80 mt-1">
                        {timeAgo(n.updated_at ?? n.created_at)}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
