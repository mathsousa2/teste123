import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { IconTool, IconHomeCog, IconChevronRight } from "@tabler/icons-react";
import { getLocalUser } from "@/lib/care/localUser";
import { getCareAreas } from "@/lib/care/access.functions";
import { MODULES } from "@/lib/modules/registry";
import { ZeloCabecalho } from "@/components/care/ZeloMarca";

// Fundo suave do quadrado do ícone: a cor do módulo a 12% (era o âmbar #3a2e14).
const FUNDO_ICONE = "color-mix(in srgb, var(--primary) 12%, transparent)";

export const Route = createFileRoute("/zelo/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "M4 Zelo" },
      { name: "apple-mobile-web-app-title", content: "M4 Zelo" },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => s,
  beforeLoad: async ({ search }) => {
    const { data } = await getLocalUser();
    if (!data.user) {
      throw redirect({ to: "/zelo/login", search: {} });
    }
    const areas: string[] = await getCareAreas().catch(() => ["equipamentos"]);
    const hasEq = areas.includes("equipamentos");
    const hasEst = areas.includes("estrutura");
    const prev = (search ?? {}) as any;
    if (hasEq && !hasEst) throw redirect({ to: "/zelo/equipamentos", search: prev });
    if (hasEst && !hasEq) throw redirect({ to: "/zelo/estrutura", search: prev });
  },
  component: CareSelectorPage,
});

function CareSelectorPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex flex-col md:items-center md:justify-center bg-background text-foreground">
      <div className="w-full max-w-[480px] md:max-w-[640px]">
        <header className="border-b border-border md:border-none bg-background pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
          <div className="mx-auto w-full px-4 pt-5 pb-4 md:pt-0 md:pb-8 flex flex-col items-center gap-2">
            <ZeloCabecalho />
          </div>
        </header>

        <main className="flex md:hidden flex-1 flex-col">
          <FrenteRow
            title="Equipamentos"
            subtitle="Aparelhos de treino"
            Icon={IconTool}
            onClick={() => navigate({ to: "/zelo/equipamentos" })}
          />
          <div className="border-t border-border" />
          <FrenteRow
            title="Estrutura"
            subtitle="Prédio e instalações"
            Icon={IconHomeCog}
            onClick={() => navigate({ to: "/zelo/estrutura" })}
          />
        </main>

        <main className="hidden md:grid grid-cols-2 gap-[22px]">
          <FrentePanel
            title="Equipamentos"
            subtitle="Aparelhos de treino"
            Icon={IconTool}
            onClick={() => navigate({ to: "/zelo/equipamentos" })}
          />
          <FrentePanel
            title="Estrutura"
            subtitle="Prédio e instalações"
            Icon={IconHomeCog}
            onClick={() => navigate({ to: "/zelo/estrutura" })}
          />
        </main>
      </div>
    </div>
  );
}

function FrenteRow({
  title,
  subtitle,
  Icon,
  onClick,
}: {
  title: string;
  subtitle: string;
  Icon: React.ComponentType<{ size?: number; stroke?: number; color?: string; className?: string }>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex-1 min-h-[180px] w-full px-5 flex items-center gap-4 bg-background hover:bg-muted active:bg-muted transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring/40 text-left"
    >
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-2xl border border-border"
        style={{
          width: 54,
          height: 54,
          background: FUNDO_ICONE,
        }}
      >
        <Icon size={30} stroke={1.7} className="text-primary" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[17px] font-medium text-foreground leading-tight">
          {title}
        </span>
        <span className="block text-[13px] mt-1 text-muted-foreground">
          {subtitle}
        </span>
      </span>
      <IconChevronRight size={20} stroke={1.8} className="shrink-0 text-muted-foreground" />
    </button>
  );
}

function FrentePanel({
  title,
  subtitle,
  Icon,
  onClick,
}: {
  title: string;
  subtitle: string;
  Icon: React.ComponentType<{ size?: number; stroke?: number; color?: string; className?: string }>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center justify-center gap-4 aspect-square rounded-2xl border border-border bg-card hover:bg-muted hover:border-primary/30 active:bg-muted transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring/40 text-center"
    >
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-2xl border border-border"
        style={{
          width: 64,
          height: 64,
          background: FUNDO_ICONE,
        }}
      >
        <Icon size={34} stroke={1.6} className="text-primary" />
      </span>
      <span>
        <span className="block text-[18px] font-medium text-foreground leading-tight">
          {title}
        </span>
        <span className="block text-[13px] mt-1 text-muted-foreground">
          {subtitle}
        </span>
      </span>
    </button>
  );
}
