import { getLocalUser } from "@/lib/care/localUser";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient, onlineManager } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Wrench, Loader2, ArrowLeft, AlertTriangle, FileText,
  CheckCircle2, AlertCircle, WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAllActiveReturns } from "@/lib/care/returns";
import { paginarCare } from "@/lib/care/paginar";
import { toastPreventiva } from "@/lib/care/offlineToast";
import { Button } from "@/components/ui/button";
import { parseMachineCode, normalizeMachineCode } from "@/lib/care/machineCode";
import { useCareIdentity } from "@/components/care/useCareIdentity";
import {
  fetchPreventiveRules, fetchPreventiveEvents,
} from "@/components/care/PreventivaView";
import {
  buildPreventiveRows, sortRowsForDisplay, PREVENTIVE_STATUS_META,
  preventiveDaysLabel, preventiveCycleLabel,
  type PreventiveEvent, type PreventiveRow,
} from "@/lib/care/preventive";
import { PreventiveProgressBar } from "@/components/care/PreventiveProgressBar";
import { enqueue, flush } from "@/lib/pwa/outbox";
import { OfflineOutboxBadge, useOnlineStatus } from "@/components/care/OfflineOutboxBadge";
import { CarePhoto } from "@/lib/care/photoUrl";

import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto
const SETOR_TEXTO: Record<string, string> = { musculacao: "Musculação", peso_livre: "Peso livre", cardio: "Cardio" };



type Role = "gestor" | "tecnico" | "reporter";

type UnitLite = { id: string; code: string; name: string };
type MachineLite = {
  id: string;
  unit_id: string;
  product_id: string;
  seq_number: number | null;
  status: string | null;
  photo_url: string | null;
  tem_engraxamento: boolean | null;
};
type ProductLite = {
  id: string;
  name: string;
  photo_url: string | null;
  sector: string;
  brand_id: string | null;
  load_type: string | null;
  tem_guias: boolean | null;
  tem_engraxamento: boolean | null;
  cardio_tipo: string | null;
};
type BrandLite = { id: string; name: string };
type OccLite = {
  id: string;
  machine_id: string;
  symptoms: string[] | null;
  description: string | null;
  status: string | null;
  created_at: string;
};

// ---------- narrow fetchers (queryKeys próprias: namespace "m") ----------
async function fetchUnitsLite(): Promise<UnitLite[]> {
  const { data, error } = await (supabase as any)
    .from("care_units").select("id, name, code, initialized_at, created_at").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as UnitLite[];
}
async function fetchMachinesLite(): Promise<MachineLite[]> {
  return paginarCare<MachineLite>(() =>
    (supabase as any)
      .from("care_machines")
      .select("id, product_id, unit_id, seq_number, status, photo_url, tem_engraxamento")
      .order("seq_number"),
  );
}
async function fetchProductsLite(): Promise<ProductLite[]> {
  return paginarCare<ProductLite>(() =>
    (supabase as any)
      .from("care_products")
      .select("id, name, sector, brand_id, photo_url, load_type, tem_guias, tem_engraxamento, cardio_tipo"),
  );
}
async function fetchBrandsLite(): Promise<BrandLite[]> {
  const { data, error } = await (supabase as any)
    .from("care_brands").select("id, name");
  if (error) throw new Error(error.message);
  return (data ?? []) as BrandLite[];
}
async function fetchOccurrencesForMachine(machineId: string): Promise<OccLite[]> {
  const { data, error } = await (supabase as any)
    .from("care_occurrences")
    .select("id, machine_id, symptoms, description, status, created_at")
    .eq("machine_id", machineId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as OccLite[];
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  return `há ${d}d`;
}

function symptomLabel(o: OccLite): string {
  if (o.symptoms && o.symptoms.length > 0) return o.symptoms.join(", ");
  if (o.description) return o.description;
  return "Ocorrência aberta";
}

/**
 * A página da máquina lida pelo QR (Zelo): avisar problema, situação, ocorrências e preventiva, offline incluído.
 * Usada por /zelo/m/<código> (etiquetas antigas) e pela ficha da peça no inventário da unidade (D-22, 12/12/2026).
 * `careUnitId` resolve a unidade pelo id (não pela sigla); `loginRedirect` é para onde voltar depois do login.
 */
export function MaquinaDoQR({ code, careUnitId, loginRedirect }: { code: string; careUnitId?: string | null; loginRedirect?: string }) {
  const navigate = useNavigate();
  const normalized = normalizeMachineCode(code);
  const parsed = parseMachineCode(normalized);
  const online = useOnlineStatus();

  // Auth check offline-friendly: getLocalUser lê getSession() / user cache local (não getUser).
  const [authChecked, setAuthChecked] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const { data } = await getLocalUser();
        setHasUser(!!data.user);
      } catch {
        setHasUser(false);
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);
  useEffect(() => {
    if (authChecked && !hasUser) {
      navigate({
        to: "/zelo/login",
        search: { redirect: loginRedirect ?? `/zelo/m/${normalized}`, mcode: normalized } as any,
        replace: true,
      });
    }
  }, [authChecked, hasUser, navigate, normalized, loginRedirect]);

  // Long staleTime + retry curto: em offline, cache hidrata; se cache miss, mostra fallback amigável.
  const shared = { staleTime: 5 * 60_000, retry: online ? 1 : false as const };
  // queryKeys próprias (namespace "m"): a tela de QR busca colunas enxutas ("Lite")
  // e não pode envenenar o cache persistido (IndexedDB) usado por care.equipamentos.
  const unitsQ = useQuery({ queryKey: ["care", "m", "units"], queryFn: fetchUnitsLite, ...shared });
  const machinesQ = useQuery({ queryKey: ["care", "m", "machines"], queryFn: fetchMachinesLite, ...shared });
  const productsQ = useQuery({ queryKey: ["care", "m", "products"], queryFn: fetchProductsLite, ...shared });
  const brandsQ = useQuery({ queryKey: ["care", "m", "brands"], queryFn: fetchBrandsLite, ...shared });

  const identity = useCareIdentity();

  const resolved = useMemo(() => {
    if (!parsed) return { state: "invalid" as const };
    const units = unitsQ.data as UnitLite[] | undefined;
    const machines = machinesQ.data as MachineLite[] | undefined;
    if (!units || !machines) return { state: "loading" as const };
    const unit = careUnitId
      ? units.find((u) => u.id === careUnitId)
      // Etiqueta antiga (só a sigla): se duas unidades visíveis tiverem a mesma sigla (só o admin vê mais de um
      // cliente), vale a mais antiga — a sigla com etiqueta impressa fica reservada no banco (0249).
      : units
          .filter((u) => (u.code ?? "").toUpperCase() === parsed.unitCode.toUpperCase())
          .sort((a, b) => String((a as any).created_at ?? "").localeCompare(String((b as any).created_at ?? "")))[0];
    if (!unit) return { state: "notfound" as const };
    const machine = machines.find((m) => m.unit_id === unit.id && m.seq_number === parsed.seq);
    if (!machine) return { state: "notfound" as const };
    const product = (productsQ.data as ProductLite[] | undefined)?.find((p) => p.id === machine.product_id);
    const brandName = product?.brand_id
      ? ((brandsQ.data as BrandLite[] | undefined)?.find((b) => b.id === product.brand_id)?.name ?? null)
      : null;
    return { state: "ready" as const, unit, machine, product, brandName };
  }, [parsed, careUnitId, unitsQ.data, machinesQ.data, productsQ.data, brandsQ.data]);

  const role: Role = useMemo(() => {
    if (resolved.state !== "ready") return "reporter";
    const uid = resolved.machine.unit_id;
    if (identity.isAdminOrGG || identity.canManageUnit(uid)) return "gestor";
    if (identity.roles.some((r) => r.role === "tecnico" && r.unit_id === uid)) return "tecnico";
    return "reporter";
  }, [resolved, identity]);

  // Ocorrências: só quando temos machine; se offline sem cache, cai em []
  const occsQ = useQuery({
    queryKey: ["care", "machine_occurrences", resolved.state === "ready" ? resolved.machine.id : "none"],
    queryFn: () => fetchOccurrencesForMachine((resolved as any).machine.id),
    enabled: resolved.state === "ready" && online,
    staleTime: 60_000,
  });

  if (!authChecked || !hasUser) {
    return <Shell><LoadingBlock code={normalized} /></Shell>;
  }

  if (resolved.state === "invalid") {
    return <Shell><ErrorBlock title="Código inválido" message={`"${code}" não parece ser um código de máquina válido.`} /></Shell>;
  }

  if (resolved.state === "loading") {
    const anyError = unitsQ.isError || machinesQ.isError;
    if (anyError && !online) {
      return <Shell><OfflineFirstUseBlock code={normalized} /></Shell>;
    }
    return <Shell><LoadingBlock code={normalized} /></Shell>;
  }

  if (resolved.state === "notfound") {
    if (!online) {
      return <Shell><OfflineFirstUseBlock code={normalized} /></Shell>;
    }
    return <Shell><ErrorBlock title="Máquina não encontrada" message={`Não localizamos ${normalized} no sistema.`} /></Shell>;
  }

  const openInApp = () =>
    navigate({ to: "/zelo/equipamentos", search: { mid: resolved.machine.id, mcode: normalized } as any });

  const openReportInApp = () =>
    navigate({ to: "/zelo/equipamentos", search: { mid: resolved.machine.id, mcode: normalized, report: 1 } as any });


  return (
    <MachinePage
      unit={resolved.unit}
      machine={resolved.machine}
      product={resolved.product}
      brandName={resolved.brandName}
      openOccs={(occsQ.data ?? []).filter((o) => o.status !== "concluida" && o.status !== "cancelada")}
      occsUnknown={!online && occsQ.data === undefined}
      role={role}
      code={normalized}
      openInApp={openInApp}
      openReportInApp={openReportInApp}
    />
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-5 pb-10 pt-[calc(2.5rem+env(safe-area-inset-top))]" >
      <div className="w-full max-w-[420px] space-y-5 text-center">
        <BrandRow />
        {children}
      </div>
    </div>
  );
}

function BrandRow() {
  return (
    <div className="flex items-center gap-3 justify-center">
      <ModuleIcon module={MODULES.care} size={44} />
      <div className="text-left leading-tight">
        <ModuleWordmark module={MODULES.care} className="block font-display font-extrabold text-lg" />
        <div className="text-[11px] uppercase tracking-[0.22em] font-semibold" style={{ color: "var(--muted-foreground)" }}>Manutenção</div>
      </div>
    </div>
  );
}

function LoadingBlock({ code }: { code: string }) {
  return (
    <div className="inline-flex items-center gap-2 justify-center" style={{ color: "var(--muted-foreground)" }}>
      <Loader2 className="size-4 animate-spin" /> Abrindo <span className="font-mono">{code}</span>…
    </div>
  );
}

function ErrorBlock({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-2xl border p-5 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
      <div className="inline-flex items-center gap-2 font-semibold text-warning">
        <AlertTriangle className="size-4" /> {title}
      </div>
      <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>{message}</p>
      <Button asChild variant="outline" className="border-input bg-transparent text-foreground hover:bg-muted">
        <Link to="/zelo/equipamentos"><ArrowLeft className="size-4 mr-1.5" /> Ir para o M4 Zelo</Link>
      </Button>
    </div>
  );
}

function OfflineFirstUseBlock({ code }: { code: string }) {
  return (
    <div className="rounded-2xl border p-5 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
      <div className="inline-flex items-center gap-2 font-semibold text-warning">
        <WifiOff className="size-4" /> Sem conexão
      </div>
      <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
        <span className="font-mono">{code}</span> ainda não está salvo no aparelho.
        Abra o M4 Zelo com internet uma vez para poder usar essa máquina offline depois.
      </p>
    </div>
  );
}

function MachinePage({
  unit, machine, product, brandName, openOccs, occsUnknown, role, code, openInApp, openReportInApp,
}: {
  unit: UnitLite;
  machine: MachineLite;
  product: ProductLite | undefined;
  brandName: string | null;
  openOccs: OccLite[];
  occsUnknown: boolean;
  role: Role;
  code: string;
  openInApp: () => void;
  openReportInApp: () => void;
}) {
  const heroPhoto = machine.photo_url || product?.photo_url || null;
  const openCount = openOccs.length;

  const statusChip = useMemo(() => {
    if (machine.status === "parado") {
      return { label: "Interditada", tone: "danger" as const };
    }
    if (machine.status && machine.status !== "ativa" && machine.status !== "ok") {
      return { label: "Em manutenção", tone: "warn" as const };
    }
    if (occsUnknown) {
      return { label: "Sem conexão — status indisponível", tone: "muted" as const };
    }
    if (openCount > 0) {
      return { label: `${openCount} ocorrência${openCount > 1 ? "s" : ""} aberta${openCount > 1 ? "s" : ""}`, tone: "warn" as const };
    }
    return { label: "OK", tone: "ok" as const };
  }, [machine.status, openCount, occsUnknown]);

  const productName = product?.name ?? "Máquina";
  const seqLabel = machine.seq_number == null ? null : String(machine.seq_number).padStart(3, "0");
  const line1 = [brandName, product?.sector].filter(Boolean).join(" · ");
  const canSeeSheet = role === "gestor" || role === "tecnico";
  const canAssume = role === "gestor" || role === "tecnico";
  const reportPrimary = role === "reporter";
  const reportLabel = openCount > 0 ? "Reportar outro problema" : "Reportar problema";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <div className="mx-auto max-w-[480px] flex-1 flex flex-col w-full">
        {/* HERO */}
        <div className="relative flex-shrink-0 h-[calc(260px+env(safe-area-inset-top))] overflow-hidden">
          {heroPhoto ? (
            // Foto oficial INTEIRA (regra do catálogo: nunca recortar): a máquina cabe entre o cabeçalho e o selo.
            <div className="absolute inset-x-0 top-[calc(2.75rem+env(safe-area-inset-top))] bottom-11">
              <CarePhoto src={heroPhoto} alt={productName} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center" style={{ background: "var(--card)" }}>
              <Wrench className="size-12" style={{ color: `color-mix(in srgb, ${CARE} 33%, transparent)` }} />
            </div>
          )}
          {!heroPhoto && <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--background) 55%, transparent) 0%, color-mix(in srgb, var(--background) 85%, transparent) 100%)" }} />}
          <div className="relative z-10 h-full flex flex-col justify-between px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]">
            <div className="flex items-center justify-between">
              <ModuleWordmark module={MODULES.care} className="font-display font-extrabold text-sm" />
              <div className="px-2.5 py-1 rounded-md font-mono text-xs font-bold" style={{ background: CARE, color: "var(--primary-foreground)" }}>
                {code}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <StatusChip tone={statusChip.tone} label={statusChip.label} />
              <OfflineOutboxBadge />
            </div>
          </div>
        </div>

        {/* MACHINE BLOCK */}
        <div className="px-4 pt-6 pb-5 text-center">
          {seqLabel && (
            <div className="text-[52px] font-display font-extrabold leading-none tracking-tight" style={{ color: CARE_TXT }}>
              {seqLabel}
            </div>
          )}
          <h1 className="text-2xl font-display font-extrabold leading-tight mt-1.5">{productName}</h1>
          <div className="text-[13px] mt-1.5" style={{ color: "var(--muted-foreground)" }}>
            {brandName && temLogo(brandName) ? (
              <>
                {/* logo da marca (23/11): centralizado, versão para fundo escuro */}
                <div className="flex justify-center mt-2.5 mb-1.5" title={brandName}>
                  <LogoMarca marca={brandName} versao="escuro" espaco={{ area: 2000, larguraMax: 130, alturaMax: 26 }} />
                </div>
                {product?.sector && <div>{SETOR_TEXTO[product.sector] ?? product.sector}</div>}
              </>
            ) : (
              line1 && <div>{line1}</div>
            )}
            {unit.name && <div>{unit.name}</div>}
          </div>
        </div>

        {/* Checklist inline de preventiva — só técnico */}
        {role === "tecnico" && (
          <>
            <div className="h-px mx-4" style={{ background: "var(--border)" }} />
            <TecnicoInlineChecklist machine={machine} unit={unit} product={product} />
          </>
        )}

        <div className="h-px mx-4" style={{ background: "var(--border)" }} />

        {/* OCCURRENCES */}
        <div className="p-4 space-y-3">
          <div className="text-xs uppercase tracking-[0.18em] font-semibold" style={{ color: "var(--muted-foreground)" }}>
            Ocorrências abertas · {openCount}
          </div>
          {openCount === 0 ? (
            <div className="rounded-xl border p-4 flex items-start gap-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
              <CheckCircle2 className="size-5 mt-0.5" style={{ color: "var(--positive)" }} />
              <div>
                <div className="font-semibold text-sm">Nenhuma ocorrência aberta</div>
                <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>Tudo certo com essa máquina.</div>
              </div>
            </div>
          ) : (
            <ul className="space-y-2">
              {openOccs.map((o) => (
                <li
                  key={o.id}
                  className="rounded-xl border p-3 flex items-start gap-3"
                  style={{ borderColor: "var(--border)", background: "var(--card)" }}
                >
                  <span className="mt-1.5 size-2 rounded-full shrink-0" style={{ background: CARE }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{symptomLabel(o)}</div>
                    <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>reportado {timeAgo(o.created_at)}</div>
                  </div>
                  {canAssume ? (
                    <button
                      onClick={openInApp}
                      className="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold"
                      style={{ background: CARE, color: "var(--primary-foreground)" }}
                    >
                      Assumir
                    </button>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
                      <AlertCircle className="size-3" /> aberta
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex-1" />

        {/* REPORT — rodapé */}
        <div className="border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" style={{ borderColor: "var(--border)", background: "var(--background)" }}>
          {reportPrimary ? (
            <button
              onClick={openReportInApp}
              className="w-full rounded-xl px-4 py-3 font-semibold text-base"
              style={{ background: CARE, color: "var(--primary-foreground)" }}
            >
              {reportLabel}
            </button>
          ) : (
            <button
              onClick={openReportInApp}
              className="w-full rounded-xl px-4 py-3 font-semibold text-sm border"
              style={{ borderColor: CARE, color: CARE_TXT, background: "transparent" }}
            >
              {reportLabel}
            </button>
          )}
          {canSeeSheet && (
            <button
              onClick={openInApp}
              className="w-full mt-2 rounded-xl px-4 py-3 text-[13px] border"
              style={{ borderColor: "var(--border)", color: "var(--muted-foreground)", background: "transparent" }}
            >
              {role === "gestor" ? "Ficha completa" : "Ficha"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusChip({ tone, label }: { tone: "ok" | "warn" | "danger" | "muted"; label: string }) {
  const style =
    tone === "ok"
      ? { background: "color-mix(in srgb, var(--positive) 15%, transparent)", color: "var(--positive)", border: "1px solid color-mix(in srgb, var(--positive) 30%, transparent)" }
      : tone === "danger"
        ? { background: "color-mix(in srgb, var(--destructive) 16%, transparent)", color: "var(--destructive)", border: "1px solid color-mix(in srgb, var(--destructive) 40%, transparent)" }
        : tone === "muted"
          ? { background: "color-mix(in srgb, var(--foreground) 5%, transparent)", color: "var(--muted-foreground)", border: "1px solid color-mix(in srgb, var(--foreground) 12%, transparent)" }
          : { background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT, border: `1px solid color-mix(in srgb, ${CARE} 33%, transparent)` };
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold" style={style}>
      {label}
    </span>
  );
}

// ---------------- Checklist inline de preventiva (técnico) ----------------

function TecnicoInlineChecklist({
  machine, unit, product,
}: {
  machine: MachineLite;
  unit: UnitLite;
  product: ProductLite | undefined;
}) {
  const qc = useQueryClient();
  const online = useOnlineStatus();

  const rulesQ = useQuery({
    queryKey: ["care", "maintenance_rules"],
    queryFn: fetchPreventiveRules,
    staleTime: 5 * 60_000,
    retry: online ? 1 : false as const,
  });
  const eventsQ = useQuery({
    queryKey: ["care", "maintenance_events"],
    queryFn: fetchPreventiveEvents,
    staleTime: 60_000,
    retry: online ? 1 : false as const,
  });
  const returnsQ = useQuery({
    queryKey: ["care", "maintenance_returns_active"],
    queryFn: fetchAllActiveReturns,
    staleTime: 60_000,
    retry: online ? 1 : false as const,
  });

  const rows = useMemo<PreventiveRow[]>(() => {
    if (!product || !rulesQ.data) return [];
    return sortRowsForDisplay(
      buildPreventiveRows({
        units: [{ id: unit.id, name: unit.name, code: unit.code }],
        machines: [{
          id: machine.id, product_id: machine.product_id, unit_id: machine.unit_id,
          seq_number: machine.seq_number, status: machine.status ?? "ok",
          tem_engraxamento: machine.tem_engraxamento ?? null,
        }],
        products: [{
          id: product.id, name: product.name, sector: product.sector,
          load_type: product.load_type, tem_guias: product.tem_guias,
          tem_engraxamento: product.tem_engraxamento, cardio_tipo: product.cardio_tipo,
        }],
        rules: rulesQ.data,
        events: eventsQ.data ?? [],
        returns: returnsQ.data ?? [],
        currentUnitId: unit.id,
      }),
    );
  }, [product, rulesQ.data, eventsQ.data, returnsQ.data, unit, machine]);

  const [busyKeys, setBusyKeys] = useState<Set<string>>(new Set());
  const [markingAll, setMarkingAll] = useState(false);

  async function markOne(ruleKey: string, uid: string | null) {
    const nowIso = new Date().toISOString();
    // Optimistic no cache global de eventos:
    const optimisticId = `local-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
    qc.setQueryData<PreventiveEvent[]>(["care", "maintenance_events"], (prev) => {
      const list = prev ?? [];
      return [
        {
          id: optimisticId,
          machine_id: machine.id,
          rule_key: ruleKey,
          done_at: nowIso,
          verified_by_qr: false,
          completion_method: "link",
        },
        ...list,
      ];
    });
    await enqueue("preventive_done", {
      machine_id: machine.id,
      rule_key: ruleKey,
      done_by: uid,
      done_at: nowIso,
      verified_by_qr: false, // deep-link: qualquer um com a URL pode abrir — sem verificação forte
      completion_method: "link",
    });
  }

  async function currentUid(): Promise<string | null> {
    try {
      const { data } = await getLocalUser();
      return data.user?.id ?? null;
    } catch { return null; }
  }

  const handleMark = async (ruleKey: string) => {
    if (busyKeys.has(ruleKey)) return;
    setBusyKeys((s) => new Set(s).add(ruleKey));
    try {
      const uid = await currentUid();
      await markOne(ruleKey, uid);
      void flush();
      toastPreventiva({ method: "qr" });
    } catch (e: any) {
      const { toast } = await import("sonner");
      toast.error(e?.message ?? "Não foi possível salvar no aparelho");
    } finally {
      setBusyKeys((s) => {
        const n = new Set(s); n.delete(ruleKey); return n;
      });
    }
  };

  const pendingRows = rows.filter((r) => r.status !== "em_dia");

  const handleMarkAll = async () => {
    if (markingAll || pendingRows.length === 0) return;
    setMarkingAll(true);
    try {
      const uid = await currentUid();
      for (const r of pendingRows) {
        await markOne(r.ruleKey, uid);
      }
    } catch (e: any) {
      const { toast } = await import("sonner");
      toast.error(e?.message ?? "Não foi possível salvar no aparelho");
      return;
    } finally {
      setMarkingAll(false);
    }
    void flush();
    toastPreventiva({ method: "qr", count: pendingRows.length });
  };

  if (rulesQ.isLoading && !rulesQ.data) {
    return (
      <div className="p-4 text-xs" style={{ color: "var(--muted-foreground)" }}>
        <Loader2 className="size-3 animate-spin inline mr-1.5" /> carregando preventiva…
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="p-4 text-xs" style={{ color: "var(--muted-foreground)" }}>
        Essa máquina não tem rotinas preventivas configuradas.
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs uppercase tracking-[0.18em] font-semibold" style={{ color: "var(--muted-foreground)" }}>
          Preventiva
        </div>
        {pendingRows.length > 0 && (
          <button
            onClick={handleMarkAll}
            disabled={markingAll}
            className="rounded-md px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
            style={{ background: CARE, color: "var(--primary-foreground)" }}
          >
            Marcar tudo OK ({pendingRows.length})
          </button>
        )}
      </div>

      <ul className="space-y-2">
        {rows.map((r) => {
          const meta = PREVENTIVE_STATUS_META[r.status];
          const busy = busyKeys.has(r.ruleKey);
          const dayLabel = preventiveDaysLabel(r);
          const cycleLabel = preventiveCycleLabel(r);
          return (
            <li
              key={r.ruleKey}
              className="rounded-xl border p-3 flex items-center gap-3"
              style={{ borderColor: "var(--border)", background: "var(--card)" }}
            >
              <span className="size-2.5 rounded-full shrink-0" style={{ background: meta.color }} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate">
                  {r.rule?.nome ?? r.ruleKey}
                  {r.rule?.material && (
                    <span className="font-normal" style={{ color: "var(--muted-foreground)" }}> · {r.rule.material}</span>
                  )}
                </div>
                <div className="text-[11px]" style={{ color: "var(--muted-foreground)" }}>
                  <span className="uppercase tracking-wider font-semibold" style={{ color: meta.color }}>
                    {meta.label.toLowerCase().replace(/s$/, "")}
                  </span>
                  {" · "}{dayLabel} <span className="opacity-70">{cycleLabel}</span>
                  {r.rule && ` · ideal ${r.rule.ideal_days}d / limite ${r.rule.limite_days}d`}
                </div>
                <PreventiveProgressBar row={r} className="mt-1.5" />
                {r.retorno && (
                  <div
                    className="mt-2 rounded-lg border p-2 text-[11px]"
                    style={{ borderColor: "color-mix(in srgb, var(--chart-5) 40%, transparent)", background: "color-mix(in srgb, var(--chart-5) 8%, transparent)" }}
                  >
                    <div className="font-semibold uppercase tracking-wider" style={{ color: "var(--chart-5)" }}>
                      Devolvida para refazer
                    </div>
                    <div className="mt-0.5" style={{ color: "var(--muted-foreground)" }}>{r.retorno.reason}</div>
                  </div>
                )}
              </div>
              {r.status === "em_dia" ? (
                <span
                  className="shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold border"
                  style={{ borderColor: "var(--border)", color: "var(--muted-foreground)", background: "transparent" }}
                  title={r.rule && r.days != null ? `disponível em ${Math.max(1, r.rule.ideal_days + 1 - r.days)} dia(s)` : "em dia"}
                >
                  Em dia
                </span>
              ) : (
                <button
                  onClick={() => handleMark(r.ruleKey)}
                  disabled={busy}
                  className="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold border disabled:opacity-60"
                  style={{ borderColor: `color-mix(in srgb, ${CARE} 33%, transparent)`, color: CARE_TXT, background: "transparent" }}
                >
                  {busy ? <Loader2 className="size-3 animate-spin inline" /> : "Marcar OK"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
