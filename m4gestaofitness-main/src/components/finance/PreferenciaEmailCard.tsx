import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { getMinhaPreferenciaEmail, setMinhaPreferenciaEmail } from "@/lib/finance/email.functions";

/** Preferência de recebimento do relatório mensal (fechamento) por e-mail. */
export function PreferenciaEmailCard() {
  const qc = useQueryClient();
  const get = useServerFn(getMinhaPreferenciaEmail);
  const set = useServerFn(setMinhaPreferenciaEmail);

  const { data } = useQuery({ queryKey: ["prefEmailFinance"], queryFn: () => get() });
  const mut = useMutation({
    mutationFn: (receber: boolean) => set({ data: { receber } }),
    onSuccess: () => {
      toast.success("Preferência salva");
      qc.invalidateQueries({ queryKey: ["prefEmailFinance"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
      <h2 className="font-display text-sm uppercase tracking-wider flex items-center gap-2">
        <Bell className="size-4 text-primary" /> Notificações
      </h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm">Receber o fechamento do mês por e-mail</p>
          <p className="text-[11px] text-muted-foreground">
            Convites de acesso e alertas operacionais continuam sendo enviados.
          </p>
        </div>
        <Switch
          checked={data?.receber ?? true}
          disabled={mut.isPending || !data}
          onCheckedChange={(v) => mut.mutate(v)}
        />
      </div>
    </section>
  );
}
