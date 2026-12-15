import { IconBuilding, IconChevronRight, IconLayoutGrid } from "@tabler/icons-react";
import { useCareUnitCounts } from "./useCareUnitCounts";
import { ZeloCabecalho } from "./ZeloMarca";

type UnitLite = { id: string; name: string; code: string; training_until?: string | null };

function parseMaybeDateOnly(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(s);
}
function formatCarenciaShort(iso: string): string {
  return parseMaybeDateOnly(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

export type CareUnitSelectorProps = {
  allowed: UnitLite[];
  canPickAll: boolean;
  onPick: (id: string | null) => void;
  hasBothAreas?: boolean;
  onChangeArea?: () => void;
};

export function CareUnitSelector({
  allowed,
  canPickAll,
  onPick,
  hasBothAreas,
  onChangeArea,
}: CareUnitSelectorProps) {
  const countsQ = useCareUnitCounts(allowed.map((u) => u.id));
  const counts = countsQ.data;
  const loading = countsQ.isLoading;

  return (
    <div className="fixed inset-0 z-[80] pointer-events-auto overflow-y-auto bg-background text-foreground">
      <div className="mx-auto w-full max-w-[520px] md:max-w-[640px] px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <header className="pt-[calc(1.5rem+env(safe-area-inset-top))] pb-5 flex flex-col items-center gap-2">
          <ZeloCabecalho />
        </header>

        <h1 className="text-[17px] font-medium text-foreground text-center mb-4">
          Escolha a unidade
        </h1>

        <div className="rounded-2xl overflow-hidden border border-border bg-background divide-y divide-border">
          {canPickAll && (
            <UnitRow
              onClick={() => onPick(null)}
              title="Rede (todas)"
              subtitle="Visão agregada de todas as unidades"
              icon={<IconLayoutGrid size={26} stroke={1.7} className="text-primary" />}
              highlight
            />
          )}
          {allowed.map((u) => {
            const c = counts?.[u.id];
            const sub = loading || !c
              ? u.code
              : `${u.code} · ${c.total} máquina${c.total === 1 ? "" : "s"} · ${c.parada} parada${c.parada === 1 ? "" : "s"}`;
            const inCarencia = u.training_until != null && parseMaybeDateOnly(u.training_until).getTime() > Date.now();
            return (
              <UnitRow
                key={u.id}
                onClick={() => onPick(u.id)}
                title={u.name}
                subtitle={sub}
                icon={<IconBuilding size={26} stroke={1.7} className="text-primary" />}
                badge={inCarencia ? `Em implantação · até ${formatCarenciaShort(u.training_until!)}` : undefined}
              />
            );
          })}
          {allowed.length === 0 && (
            <div className="px-5 py-6 text-center text-[13px] text-muted-foreground">
              Nenhuma unidade disponível.
            </div>
          )}
        </div>

        {hasBothAreas && onChangeArea && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={onChangeArea}
              className="text-[12px] text-muted-foreground hover:text-primary transition underline-offset-4 hover:underline"
            >
              Trocar frente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function UnitRow({
  title, subtitle, icon, onClick, highlight, badge,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onClick: () => void;
  highlight?: boolean;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "group w-full px-5 py-4 flex items-center gap-4 text-left transition",
        "hover:bg-muted active:bg-muted focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring/40",
        highlight ? "bg-card ring-1 ring-inset ring-primary/35" : "bg-background",
      ].join(" ")}
    >
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-xl border border-border"
        style={{ width: 46, height: 46, background: "color-mix(in srgb, var(--primary) 12%, transparent)" }}
      >
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
          <span className="text-[15px] font-medium text-foreground leading-tight truncate">{title}</span>
          {badge && (
            <span
              className="w-fit text-[10px] font-medium rounded-full px-1.5 py-0.5 whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--warning) 14%, transparent)", color: "var(--warning)", border: "1px solid color-mix(in srgb, var(--warning) 45%, transparent)" }}
            >
              {badge}
            </span>
          )}
        </span>
        <span className="block text-[12px] mt-1 truncate text-muted-foreground">
          {subtitle}
        </span>
      </span>
      <IconChevronRight size={18} stroke={1.8} className="shrink-0 text-muted-foreground" />
    </button>
  );
}
