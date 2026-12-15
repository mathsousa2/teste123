import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Building2, ChevronRight, BarChart3 } from "lucide-react";
import { listUnits } from "@/lib/finance/entries.functions";
import { usePeriod, VIEWER_UNIT_PICKED_KEY } from "@/components/app/PeriodContext";


export const Route = createFileRoute("/_authenticated/contas/selecionar-unidade")({
  ssr: false,
  head: () => ({ meta: [{ title: "Selecionar unidade — M4 Contas" }] }),
  // Sessão, onboarding e status já foram verificados pelo layout
  // _authenticated — aqui só o papel, lido do contexto, sem rede.
  beforeLoad: ({ context }) => {
    if (context.profile.role !== "viewer" && context.profile.role !== "socio_investidor")
      throw redirect({ to: "/contas/dashboard" });
  },
  component: SelectUnitPage,
});

function SelectUnitPage() {
  const navigate = useNavigate();
  const period = usePeriod();
  const fetchUnits = useServerFn(listUnits);
  const { data: units = [] } = useQuery({
    queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000,
  });
  function pick(unitId: string) {
    period.setUnit(unitId);
    if (typeof window !== "undefined") {
      try { window.sessionStorage.setItem(VIEWER_UNIT_PICKED_KEY, "1"); } catch { /* ignore */ }
    }
    navigate({ to: "/contas/portal" });
  }

  return (
    <div className="min-h-[78vh] flex flex-col items-center justify-center py-10">
      <img
        src="/icons/finance.svg?v=2"
        alt="M4 Contas"
        className="h-16 w-auto mb-6 select-none"
        draggable={false}
      />
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-3">
        Portal do Investidor
      </div>
      <h1 className="font-display text-xl sm:text-2xl text-center font-extrabold tracking-tight max-w-2xl mb-6 px-4">
        Selecione a <span className="text-primary">unidade</span> que você gostaria de visualizar
      </h1>

      {units.length === 0 ? (
        <div className="text-sm text-muted-foreground">
          Nenhuma unidade liberada para o seu acesso. Entre em contato com a gestão.
        </div>
      ) : (
        <>
          <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2 mb-5">
            <Building2 className="size-3.5" /> Unidades
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full max-w-4xl px-4">
            {units.map((u) => (
              <button
                key={u.id}
                onClick={() => pick(u.id)}
                className="group relative rounded-2xl border border-border bg-card p-5 text-left transition-all hover:border-primary hover:bg-primary/5 hover:-translate-y-0.5 active:border-primary active:bg-primary/10 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                <div className="flex items-center gap-4">
                  <div className="size-14 rounded-xl bg-primary/10 border border-primary/30 grid place-items-center text-primary group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition-colors">
                    <span className="font-display text-2xl font-extrabold leading-none">
                      {u.name.trim().charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-lg font-bold">{u.name}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-primary max-h-0 opacity-0 group-hover:max-h-5 group-hover:opacity-100 group-hover:mt-1 overflow-hidden transition-all duration-200">
                      <BarChart3 className="size-3.5" /> Acessar painel
                    </div>
                  </div>
                  <ChevronRight className="size-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </button>
            ))}
          </div>
        </>
      )}

    </div>
  );
}
