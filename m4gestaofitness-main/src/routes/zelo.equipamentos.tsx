import { getLocalUser } from "@/lib/care/localUser";
import { plantasDoZelo, salvarPlantaDoZelo } from "@/lib/m4/plantas.functions";
import { LogoMarca, MarcaLinha, temLogo } from "@/components/marca/LogoMarca";
import { LogoMarcaDialog } from "@/components/care/LogoMarcaDialog";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowLeftRight, ArrowDown, Plus, Search, Wrench, Loader2, Image as ImageIcon, Check, X, Pencil, Trash2, Settings2, Upload, Link2, ExternalLink, Eye, Lock, Layers, MapPin, ZoomIn, ZoomOut, Maximize2, AlertTriangle, Rocket, Replace, Undo2, Redo2, Save, Scissors, Copy, Move, Merge, Square, ClipboardList, PlayCircle, CheckCircle2, CircleCheck, XCircle, History, FileText, RotateCw, Camera,
  Volume2, Armchair, Hand, SlidersHorizontal, Unlink, MoreHorizontal, Cable, Weight, Pin, Box, DropletOff, Disc,
  UserCheck, Users, ShoppingCart, Package, RotateCcw, QrCode, Clock, Building2, PackagePlus, LayoutGrid, List as ListIcon, Columns as ColumnsIcon, ChevronDown, CalendarDays, MonitorX, Zap,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { paginarCare } from "@/lib/care/paginar";
import { enqueue as outboxEnqueue, flush as outboxFlush } from "@/lib/pwa/outbox";
import { onlineManager } from "@tanstack/react-query";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { hasAnyCareRole } from "@/lib/care/access.functions";
import { useMyProfile } from "@/components/app/useMyProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { toastReport } from "@/lib/care/offlineToast";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";
import { useTelaEscura } from "@/components/marca/Aparencia";
import { MAPA_CLARO, MAPA_ESCURO, estadoMapa } from "@/lib/care/mapaPaleta";
import { CareIdentityHeader } from "@/components/care/CareIdentityHeader";
import { NotificationsBell } from "@/components/care/NotificationsBell";
import { notify, fetchUnitApprovers, fetchAppAdmins } from "@/lib/care/notifications";
import { CarePhoto, openCarePhoto } from "@/lib/care/photoUrl";
import {
  ORIGENS_MODELO_3D, TOLERANCIA_FOOTPRINT_CM, diferencaFootprintCm, enviarModelo3d, useModelo3dUrl,
  type Medida3d, type OrigemModelo3d,
} from "@/lib/care/modelo3d";
import { useCareIdentity, type CareRole } from "@/components/care/useCareIdentity";
import { CareViewAsBanner } from "@/components/care/CareViewAsControls";
import { useCareViewAsState } from "@/components/care/viewAsStore";
import { useCareGlobalUnit, setCareUnit } from "@/components/care/careUnitStore";
import { CareUnitSelector } from "@/components/care/CareUnitSelector";
import { CarePhoneGate } from "@/components/care/CarePhoneGate";
import { hasBypassedPhoneGate } from "@/lib/care/phone";
import { PHONE_CODE_VERIFICATION_ENABLED } from "@/lib/care/phone-verification.functions";

import { rulesForProduct } from "@/lib/care/preventive";
import { podeRebaixarStatus, statusImplicadoPelasOcorrencias, statusesAbaixoDe } from "@/lib/care/statusMaquina";
import { apurarLote, decidirEscritaMapa, type EscritaMapa } from "@/lib/care/mapaEscrita";
import { CareHome, type CareHomeNav } from "@/components/care/CareHome";
import { CARE_OPEN } from "@/lib/care/flags";
import { parseMachineCode } from "@/lib/care/machineCode";
import { useUnidadesDoQR } from "@/lib/care/unidadesDoQR";
import { CareLockScreen } from "@/components/care/CareLockScreen";
import { ComprasTabView } from "@/components/care/ComprasPanel";
import { PreventivaView } from "@/components/care/PreventivaView";
import { HistoricoView } from "@/components/care/HistoricoView";
import { AgendaView } from "@/components/care/AgendaView";
// Processos NÃO é aba do M4 Zelo — vive só no Painel gerencial (menu do
// avatar), em CareIdentityHeader.tsx > GestaoPanelDialog. Não religar aqui.
import { IngerirFotosDialog } from "@/components/care/IngerirFotosDialog";
import { MachineQrSection, LabelNamePreview, useLabelFontsReady, labelNameNeedsFix, truncateLabelName } from "@/components/care/MachineQrLabel";

// Tons da paleta M4 para estados do fluxo (avaliação = névoa, orçamento/execução
// = roxo), misturados ao texto para lerem no claro e no escuro.
// Destaque de edição na PLANTA: o MapView o sombreia com o da paleta do mapa
// (claro/escuro, src/lib/care/mapaPaleta.ts); este é o do escuro, do registry.
const EDICAO = MODULES.care.cores.acentoEscuro;
const NEVOA = "color-mix(in srgb, var(--chart-3) 55%, var(--foreground))";
const ROXO = "color-mix(in srgb, var(--chart-5) 75%, var(--foreground))";
// Etiqueta «Conjugada»: névoa da paleta com marinho (era o verde-água #0d9488).
const CONJ = { background: "var(--chart-3)", color: "var(--marinho)" };
const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto

// three.js só desce quando alguém abre a aba «Modelo 3D» da ficha do produto.
const Modelo3DViewer = lazy(() => import("@/components/care/Modelo3DViewer"));

type Sector = "cardio" | "musculacao" | "peso_livre";
type LoadType = "bateria" | "anilheiro" | "bateria_anilheiro" | "motor_eletronico";
type Voltage = "110" | "220" | "bivolt";

// Editor de planta desativado temporariamente (produto: refino antes de liberar).
// Religar aqui quando o editor for reaberto ao usuário.
const EDITOR_ENABLED = false;

const SECTORS: { value: Sector; label: string }[] = [
  { value: "musculacao", label: "Musculação" },
  { value: "cardio", label: "Cardio" },
  { value: "peso_livre", label: "Bancos, Hacks, Suportes e Equipamentos" },
];

const sectorLabel = (s: Sector) => SECTORS.find((x) => x.value === s)?.label ?? s;

type Brand = { id: string; name: string; sector: Sector; default_selection_system_id: string | null };
type Model = { id: string; brand_id: string; name: string };
type MuscleGroup = { id: string; name: string; parent_id: string | null };
type SelectionSystem = { id: string; name: string; parts_notes: string | null; preventive_notes: string | null; exclusive_brand_id: string | null };
type LoadMaintenance = { load_type: LoadType; parts_notes: string | null; preventive_notes: string | null };
type CardioTipo = "esteira" | "bike" | "eliptico" | "escada";
type Product = {
  id: string;
  name: string;
  label_name: string | null;
  secondary_name: string | null;
  sector: Sector;
  brand_id: string | null;
  model_id: string | null;
  photo_url: string | null;
  electric: boolean | null;
  voltage: Voltage | null;
  load_type: LoadType | null;
  notes: string | null;
  manufacturer_code: string | null;
  manufacturer_url: string | null;
  selection_system_id: string | null;
  is_conjugated: boolean | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  model_3d_url: string | null;
  model_3d_source: OrigemModelo3d | null;
  approved_at: string | null;
  proposed_by: string | null;
  proposed_at: string | null;
  tem_guias: boolean | null;
  tem_engraxamento: boolean | null;
  cardio_tipo: CardioTipo | null;
  estacoes: number | null;
  estacoes_labels: string[] | null;
};
type ProductMG = { product_id: string; muscle_group_id: string };
type Unit = { id: string; name: string; code: string; initialized_at: string | null; floor_order: string[] | null; training_until: string | null };

function isUnitInCarencia(u: { training_until?: string | null } | null | undefined): boolean {
  if (!u?.training_until) return false;
  return new Date(u.training_until).getTime() > Date.now();
}
function formatCarenciaShort(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}
function CarenciaBadge({ unit, size = "sm" }: { unit: { training_until?: string | null } | null | undefined; size?: "sm" | "xs" }) {
  if (!unit || !isUnitInCarencia(unit)) return null;
  const px = size === "xs" ? "text-[10px] px-1.5 py-0.5" : "text-[11px] px-2 py-0.5";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap ${px}`}
      style={{ background: "color-mix(in srgb, var(--primary) 14%, transparent)", color: "var(--primary-tinta)", border: "1px solid color-mix(in srgb, var(--primary) 45%, transparent)" }}
      title={`Em carência de implantação até ${new Date(unit!.training_until!).toLocaleDateString("pt-BR")}`}
    >
      Em implantação · até {formatCarenciaShort(unit!.training_until!)}
    </span>
  );
}
type MachineStatus = "ok" | "manutencao" | "interdicao_solicitada" | "parado";
type MachineEvent = { type: string; by?: string | null; at?: string; field?: string; old?: string | null; new?: string | null };
type Machine = {
  id: string;
  product_id: string;
  unit_id: string;
  seq_number: number | null;
  serial_number: string | null;
  color: string | null;
  status: MachineStatus;
  notes: string | null;
  map_x: number | null;
  map_y: number | null;
  map_floor: string | null;
  map_rotation: number | null;
  photo_url: string | null;
  approved_at: string | null;
  approved_by: string | null;
  delete_requested_at: string | null;
  delete_requested_by: string | null;
  proposed_map_x: number | null;
  proposed_map_y: number | null;
  proposed_map_floor: string | null;
  proposed_map_rotation: number | null;
  move_requested_by: string | null;
  move_requested_at: string | null;
  events: MachineEvent[] | null;
  tem_engraxamento: boolean | null;
};
// bg/fg são tela (tokens do tema). As cores da PLANTA saem de
// src/lib/care/mapaPaleta.ts (claro e escuro, em hex, porque o SVG é pintado por atributo).
const MACHINE_STATUSES: { value: MachineStatus; label: string; bg: string; fg: string; strokeDash?: boolean }[] = [
  { value: "ok", label: "OK", bg: "color-mix(in srgb, var(--positive) 13%, transparent)", fg: "var(--positive)" },
  { value: "manutencao", label: "Manutenção", bg: "color-mix(in srgb, var(--warning) 13%, transparent)", fg: "var(--warning)" },
  { value: "parado", label: "Parado", bg: "color-mix(in srgb, var(--destructive) 13%, transparent)", fg: "var(--destructive)" },
];
// Estilo seguro: uma máquina com status legado (ex.: interdicao_solicitada) cai em "manutenção".
const statusStyleOf = (v: string) => MACHINE_STATUSES.find((s) => s.value === v) ?? MACHINE_STATUSES[1];
const seqLabel = (seq: number | null) => (seq == null ? "—" : String(seq).padStart(3, "0"));
const machineCode = (unitCode: string, seq: number | null) =>
  seq == null ? "sem código" : `${unitCode}-MAQ-${String(seq).padStart(3, "0")}`;

type FloorZone = { name: string; area?: number; maq?: boolean; d: string; cx?: number; cy?: number };
// «desenho» (0233, 11/12): a planta redesenhada do projeto executivo — paredes cheias, portas, vidros, escadas e
// louças — no MESMO quadro de walls/stairs. Quando existe, substitui walls/stairs no desenho (o snap da edição
// continua lendo walls).
type FloorDesenho = { origem?: string; paredes_cheias?: string; paredes?: string; escadas?: string; portas?: string; vidros?: string; loucas?: string };
type FloorData = { W: number; H: number; scale?: number; walls?: string; stairs?: string; zones?: FloorZone[]; default_rotation?: 0 | 90 | 180 | 270; desenho?: FloorDesenho };
type Floorplan = {
  id: string;
  unit_id: string;
  name: string;
  data: {
    unidade?: string;
    format?: string;
    floors?: Record<string, FloorData>;
  };
};
const FLOOR_LABELS: Record<string, string> = { terreo: "Térreo", subsolo: "Subsolo", mezanino: "Mezanino", piso1: "1º piso", piso2: "2º piso" };
const floorLabel = (f: string | null | undefined) => (f ? (FLOOR_LABELS[f] ?? f) : "Sem andar");
// Canonical default order for floors when a unit has no explicit floor_order:
// térreo → pisos numerados (1º, 2º, ...) → mezanino → subsolo → desconhecidos → sem andar.
function defaultFloorRank(floor: string | null | undefined): number {
  if (floor == null || floor === "") return 900;
  if (floor === "terreo") return 0;
  const m = /^piso(\d+)$/.exec(floor);
  if (m) return 100 + parseInt(m[1], 10);
  if (floor === "mezanino") return 500;
  if (floor === "subsolo") return 600;
  return 800;
}
function sortFloorsDefault(keys: (string | null)[]): string[] {
  const uniq = Array.from(new Set(keys.map((k) => (k == null || k === "" ? "" : k))));
  uniq.sort((a, b) => {
    const ra = defaultFloorRank(a || null);
    const rb = defaultFloorRank(b || null);
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
  return uniq;
}
// Resolve a machine floor priority given the unit's floor_order (or null for default).
function floorPriorityFor(floor: string | null | undefined, order: string[] | null | undefined): number {
  const key = floor == null || floor === "" ? "" : floor;
  if (order && order.length > 0) {
    const idx = order.indexOf(key);
    if (idx >= 0) return idx;
    // Unknown floor for this unit's order: push after known floors, sub-ranked by canonical default.
    return order.length + defaultFloorRank(key || null);
  }
  return defaultFloorRank(key || null);
}

// Color selector for physical machine instances
const COLOR_OPTIONS: { label: string; swatch: string }[] = [
  { label: "Cinza", swatch: "#9CA3AF" },
  { label: "Preto", swatch: "#26262A" },
  { label: "Preto / Vermelho", swatch: "linear-gradient(135deg, #26262A 50%, #C8201E 50%)" },
  { label: "Vermelho", swatch: "#C8201E" },
  { label: "RedFire", swatch: "linear-gradient(160deg, #c2333f 0%, #971220 55%, #6d0b16 100%)" },
  { label: "RedFire / Preto", swatch: "linear-gradient(135deg, #971220 50%, #26262A 50%)" },
];
const FALLBACK_COLOR_SWATCH = "#4B5563";

function ColorSwatch({ swatch, size = 18, className }: { swatch: string; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-block rounded flex-shrink-0", className)}
      style={{ width: size, height: size, background: swatch }}
    />
  );
}

function ColorLabel({ color, size = 12 }: { color: string | null; size?: number }) {
  const opt = COLOR_OPTIONS.find((c) => c.label === color);
  if (!opt) return <span>{color}</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <ColorSwatch swatch={opt.swatch} size={size} />
      <span>{color}</span>
    </span>
  );
}

function SerialCopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={copied ? "Copiado" : "Copiar número de série"}
      title={copied ? "Copiado" : "Copiar"}
      className="inline-flex items-center justify-center size-8 rounded-md border border-border bg-muted/30 hover:bg-muted/60 text-foreground/80 flex-shrink-0"
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
    </button>
  );
}


function ColorSelector({ value, onChange, fallbackLabel }: { value: string | null; onChange: (v: string | null) => void; fallbackLabel?: string | null }) {
  const options = useMemo(() => {
    const base = [...COLOR_OPTIONS];
    if (fallbackLabel && !base.some((c) => c.label === fallbackLabel)) {
      base.push({ label: fallbackLabel, swatch: FALLBACK_COLOR_SWATCH });
    }
    return base;
  }, [fallbackLabel]);

  const toggle = (label: string) => {
    onChange(value === label ? null : label);
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((c) => {
        const isOn = value === c.label;
        return (
          <button
            key={c.label}
            type="button"
            onClick={() => toggle(c.label)}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium transition",
              isOn
                ? "text-primary-foreground border-transparent"
                : "text-foreground/80 border-border bg-muted/30 hover:bg-muted/60"
            )}
            style={isOn ? { background: CARE } : undefined}
          >
            <ColorSwatch swatch={c.swatch} size={18} />
            <span>{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---- Manutenção preventiva por máquina: override de engraxamento ----
const PREVENTIVE_RULE_LABEL: Record<string, string> = {
  guias: "Lubrificar guias",
  engraxamento: "Engraxar",
  esteira_preventiva: "Preventiva",
  esteira_profunda: "Preventiva profunda",
};

function engraxamentoLabel(v: boolean | null | undefined): string {
  if (v == null) return "Não informado";
  return v ? "Sim" : "Não";
}

function machinePreventiveRoutinesLabel(
  product: { sector: string; load_type: string | null; tem_guias: boolean | null; tem_engraxamento: boolean | null; cardio_tipo: string | null } | null | undefined,
  temEngraxamento: boolean | null,
): string {
  if (!product) return "Nenhuma rotina preventiva";
  const keys = rulesForProduct(
    {
      id: "x",
      sector: product.sector,
      load_type: product.load_type,
      tem_guias: product.tem_guias,
      tem_engraxamento: product.tem_engraxamento,
      cardio_tipo: product.cardio_tipo,
    },
    { tem_engraxamento: temEngraxamento },
  );
  if (keys.length === 0) return "Nenhuma rotina preventiva";
  return `Rotinas desta máquina: ${keys.map((k) => PREVENTIVE_RULE_LABEL[k] ?? k).join(" · ")}`;
}

function EngraxamentoField({
  product, value, onChange, editable,
}: {
  product: { sector: string; load_type: string | null; tem_guias: boolean | null; tem_engraxamento: boolean | null; cardio_tipo: string | null } | null | undefined;
  value: boolean | null;
  onChange: (v: boolean | null) => void;
  editable: boolean;
}) {
  if (!product || product.sector !== "musculacao") return null;
  const options: { key: string; label: string; v: boolean }[] = [
    { key: "sim", label: "Sim", v: true },
    { key: "nao", label: "Não", v: false },
  ];
  return (
    <div className="rounded-md border border-border/60 bg-background/40 p-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Manutenção preventiva
      </div>
      <Label className="mt-2 block">Possui engraxamento?</Label>
      {!editable ? (
        <div className="mt-1.5 text-sm">{engraxamentoLabel(value)}</div>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {options.map((o) => {
            const isOn = value === o.v;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => onChange(o.v)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium transition",
                  isOn ? "text-primary-foreground border-transparent" : "text-foreground/80 border-border bg-muted/30 hover:bg-muted/60",
                )}
                style={isOn ? { background: CARE } : undefined}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      )}
      {value == null ? (
        <div className="mt-1.5 text-[11px]" style={{ color: "var(--primary-tinta)" }}>
          Não informado — marque sim ou não
        </div>
      ) : (
        <div className="mt-1.5 text-[11px] text-muted-foreground">
          {machinePreventiveRoutinesLabel(product, value)}
        </div>
      )}
    </div>
  );
}



export const Route = createFileRoute("/zelo/equipamentos")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "M4 Zelo — Manutenção" },
      { name: "apple-mobile-web-app-title", content: "M4 Zelo" },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { mcode?: string; mid?: string; report?: 1; tab?: string } => ({
    mcode: typeof s.mcode === "string" ? s.mcode : undefined,
    mid: typeof s.mid === "string" ? s.mid : undefined,
    report: s.report === 1 || s.report === "1" ? 1 : undefined,
    tab: typeof s.tab === "string" ? s.tab : undefined,
  }),
  beforeLoad: async ({ search, context }: any) => {
    const { data, error } = await getLocalUser();
    if (error || !data.user) {
      const qs: string[] = [];
      if (search?.mid) qs.push(`mid=${encodeURIComponent(search.mid)}`);
      if (search?.mcode) qs.push(`mcode=${encodeURIComponent(search.mcode)}`);
      if (search?.report) qs.push(`report=${encodeURIComponent(String(search.report))}`);
      throw redirect({
        to: "/zelo/login",
        search: qs.length
          ? {
              redirect: `/zelo/equipamentos?${qs.join("&")}`,
              ...(search?.mid ? { mid: search.mid } : {}),
              ...(search?.mcode ? { mcode: search.mcode } : {}),
              ...(search?.report ? { report: search.report } : {}),
            }
          : {},
      });
    }

    const { profile } = await context.queryClient.ensureQueryData(sessaoQueryOptions());
    // Qualquer usuário com papel de Care acessa o /care — inclusive quem também
    // tem papel Finance (ex.: investidor + Care). Não passa pelos guards de
    // onboarding/aprovação/viewer do Finance.
    const hasCare = await hasAnyCareRole().catch(() => false);
    if (hasCare) return;
    if (!profile.onboarded) throw redirect({ to: "/onboarding" });
    if (profile.status !== "approved") throw redirect({ to: "/aguardando-aprovacao" });
    if (profile.role === "viewer" || profile.role === "socio_investidor") throw redirect({ to: "/contas/portal" });
  },
  component: CarePage,
});

/** Lê uma tabela em páginas via `.range()`, repetindo enquanto a página vier cheia. */
// paginarCare vive em "@/lib/care/paginar" (compartilhado com outras telas do Care).

async function fetchBrands(): Promise<Brand[]> {
  return paginarCare<Brand>(() =>
    (supabase as any)
      .from("care_brands").select("id, name, sector, default_selection_system_id").order("name"),
  );
}
async function fetchModels(): Promise<Model[]> {
  return paginarCare<Model>(() =>
    (supabase as any)
      .from("care_models").select("id, brand_id, name").order("name"),
  );
}
async function fetchMuscleGroups(): Promise<MuscleGroup[]> {
  const { data, error } = await (supabase as any)
    .from("care_muscle_groups").select("id, name, parent_id").order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}
async function fetchSelectionSystems(): Promise<SelectionSystem[]> {
  const { data, error } = await (supabase as any)
    .from("care_selection_systems").select("id, name, parts_notes, preventive_notes, exclusive_brand_id").order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}
async function fetchLoadMaintenance(): Promise<LoadMaintenance[]> {
  const { data, error } = await (supabase as any)
    .from("care_load_maintenance").select("load_type, parts_notes, preventive_notes");
  if (error) throw new Error(error.message);
  return data ?? [];
}
type MaintenanceRule = { key: string; nome: string; material: string | null; ideal_days: number; limite_days: number; checklist: string[] | null };
async function fetchMaintenanceRules(): Promise<MaintenanceRule[]> {
  const { data, error } = await (supabase as any)
    .from("care_maintenance_rules")
    .select("key, nome, material, ideal_days, limite_days, checklist");
  if (error) throw new Error(error.message);
  return (data ?? []) as MaintenanceRule[];
}
async function fetchProducts(): Promise<Product[]> {
  return paginarCare<Product>(() =>
    (supabase as any)
      .from("care_products")
      .select("id, name, label_name, secondary_name, sector, brand_id, model_id, photo_url, electric, voltage, load_type, notes, manufacturer_code, manufacturer_url, selection_system_id, is_conjugated, length_cm, width_cm, height_cm, model_3d_url, model_3d_source, approved_at, proposed_by, proposed_at, tem_guias, tem_engraxamento, cardio_tipo, estacoes, estacoes_labels")
      .order("created_at", { ascending: false }),
  );
}
async function fetchProductMuscleGroups(): Promise<ProductMG[]> {
  return paginarCare<ProductMG>(() =>
    (supabase as any)
      .from("care_product_muscle_groups").select("product_id, muscle_group_id"),
  );
}
async function fetchUnits(): Promise<Unit[]> {
  return paginarCare<Unit>(() =>
    (supabase as any)
      .from("care_units").select("id, name, code, initialized_at, floor_order, training_until").order("name"),
  );
}
async function fetchMachines(): Promise<Machine[]> {
  return paginarCare<Machine>(() =>
    (supabase as any)
      .from("care_machines").select("id, product_id, unit_id, seq_number, serial_number, color, status, notes, map_x, map_y, map_floor, map_rotation, photo_url, approved_at, approved_by, delete_requested_at, delete_requested_by, proposed_map_x, proposed_map_y, proposed_map_floor, proposed_map_rotation, move_requested_by, move_requested_at, events, tem_engraxamento").order("seq_number"),
  );
}
// 0240 (Gustavo 11/12/2026): a planta é dado da UNIDADE (m4_unidade_plantas); o Zelo lê de lá, no formato de sempre.
// O id da planta passa a ser o da unidade do M4. care_floorplans ficou como cópia antiga, sem leitura.
async function fetchFloorplans(): Promise<Floorplan[]> {
  return (await plantasDoZelo()) as unknown as Floorplan[];
}

async function appendMachineEvent(machineId: string, ev: MachineEvent): Promise<void> {
  try {
    const { data, error: readErr } = await (supabase as any)
      .from("care_machines").select("events").eq("id", machineId).single();
    if (readErr) throw readErr;
    const prev: MachineEvent[] = Array.isArray(data?.events) ? data.events : [];
    const { error: writeErr } = await (supabase as any).from("care_machines").update({ events: [...prev, ev] }).eq("id", machineId);
    if (writeErr) throw writeErr;
  } catch (err) {
    // best-effort, mas não silencioso: evento perdido corrompe a linha do tempo.
    console.warn(`[care] falha ao gravar evento "${ev.type}" da máquina ${machineId}`, err);
  }
}

// ============ Occurrences (maintenance module) ============
type UsageAnswer = "ressalva" | "interditar";
type InterdictionStatus = "solicitada" | "confirmada" | "recusada";
type OccurrenceStatus = "aberta" | "avaliacao" | "orcamento" | "aprovacao" | "execucao" | "concluida" | "cancelada";
export type OccEvent = { type: string; by: string | null; at: string; note?: string | null };
type Occurrence = {
  id: string;
  machine_id: string;
  reported_by: string;
  symptoms: string[];
  description: string | null;
  photo_url: string;
  usage_answer: UsageAnswer;
  interdiction_status: InterdictionStatus | null;
  interdiction_by: string | null;
  interdiction_at: string | null;
  status: OccurrenceStatus;
  resolution_notes: string | null;
  resolution_cost: number | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  assumed_by: string | null;
  assumed_at: string | null;
  symptom_checks: Record<string, boolean> | null;
  assessment_photos: string[] | null;
  resolution_photos: string[] | null;
  execution_started_at: string | null;
  events: OccEvent[] | null;
  part_request: string | null;
  part_request_photos: string[] | null;
  part_status: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
  delete_finalize_at: string | null;
  delete_mode: "lixeira" | "direto" | "sem_rastro" | null;
  station_label: string | null;
};
const OCC_SELECT = "id, machine_id, reported_by, symptoms, description, photo_url, usage_answer, interdiction_status, interdiction_by, interdiction_at, status, resolution_notes, resolution_cost, resolved_by, resolved_at, created_at, assumed_by, assumed_at, symptom_checks, assessment_photos, resolution_photos, execution_started_at, events, part_request, part_request_photos, part_status, deleted_at, deleted_by, delete_finalize_at, delete_mode, station_label";
async function fetchMachineOccurrences(machineId: string): Promise<Occurrence[]> {
  const { data, error } = await (supabase as any)
    .from("care_occurrences")
    .select(OCC_SELECT)
    .eq("machine_id", machineId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Occurrence[];
}

// Terminal statuses (do not count as "open"). 'orcamento'/'aprovacao' still exist in DB but unused in UI.
const OCC_OPEN_STATUSES: OccurrenceStatus[] = ["aberta", "avaliacao", "orcamento", "aprovacao", "execucao"];
const OCC_TERMINAL_STATUSES: OccurrenceStatus[] = ["concluida", "cancelada"];

/**
 * Evento da linha do tempo da ocorrência — formato único em todo o arquivo.
 * Autor e horário são carimbados aqui; nunca montar o objeto de evento na mão.
 */
function appendOccEvent(occ: Occurrence, type: string, by: string | null, note?: string): OccEvent[] {
  const ev: OccEvent = { type, by, at: new Date().toISOString(), note: note ?? null };
  return [...(occ.events ?? []), ev];
}

async function closeMachineIfResolved(machineId: string): Promise<boolean> {
  const { data, error } = await (supabase as any)
    .from("care_occurrences")
    .select("id, status")
    .eq("machine_id", machineId)
    .is("deleted_at", null)
    .not("status", "in", `(${OCC_TERMINAL_STATUSES.join(",")})`);
  if (error) throw new Error(error.message);
  if ((data ?? []).length > 0) return false;
  const { error: e2 } = await (supabase as any).from("care_machines").update({ status: "ok" }).eq("id", machineId);
  if (e2) throw new Error(e2.message);
  return true;
}

// Default labels for stations (module scope, mirrors defaultLabelsFor inside catalog view)
function stationDefaultLabels(n: number): string[] {
  if (n <= 1) return [];
  if (n === 2) return ["Lado esquerdo", "Lado direito"];
  return Array.from({ length: n }, (_, i) => `Estação ${i + 1}`);
}
function productStationLabels(p: { estacoes: number | null; estacoes_labels: string[] | null } | null | undefined): string[] {
  const n = Math.max(1, p?.estacoes ?? 1);
  if (n <= 1) return [];
  const raw = Array.isArray(p?.estacoes_labels) ? p!.estacoes_labels! : [];
  const base = stationDefaultLabels(n);
  return Array.from({ length: n }, (_, i) => (raw[i] && raw[i].trim()) || base[i] || `Estação ${i + 1}`);
}
/**
 * Compute how many stations are "interditadas" (open occurrences with usage=interditar).
 * Returns { total, interdicted, allDown, partial, downLabels }.
 * "Máquina toda" (station_label = null on multi) counts as all stations down.
 */
function computeStationInterdiction(
  occs: Occurrence[],
  product: { estacoes: number | null; estacoes_labels: string[] | null } | null | undefined,
): { total: number; interdictedCount: number; allDown: boolean; partial: boolean; downLabels: string[] } {
  const labels = productStationLabels(product);
  const total = Math.max(1, product?.estacoes ?? 1);
  const openInterd = (occs ?? []).filter(
    (o) => !OCC_TERMINAL_STATUSES.includes(o.status)
      && o.usage_answer === "interditar"
      && (o.interdiction_status === "confirmada" || o.interdiction_status === "solicitada"),
  );
  if (openInterd.length === 0) return { total, interdictedCount: 0, allDown: false, partial: false, downLabels: [] };
  if (total <= 1) {
    return { total: 1, interdictedCount: 1, allDown: true, partial: false, downLabels: [] };
  }
  const wholeMachine = openInterd.some((o) => !o.station_label);
  if (wholeMachine) return { total, interdictedCount: total, allDown: true, partial: false, downLabels: labels };
  const set = new Set<string>();
  for (const o of openInterd) if (o.station_label) set.add(o.station_label);
  const known = labels.filter((l) => set.has(l));
  const others = Array.from(set).filter((s) => !labels.includes(s));
  const downLabels = [...known, ...others];
  const interdictedCount = Math.min(total, downLabels.length);
  return {
    total,
    interdictedCount,
    allDown: interdictedCount >= total,
    partial: interdictedCount > 0 && interdictedCount < total,
    downLabels,
  };
}

async function fetchOccurrencesByMachineIds(ids: string[]): Promise<Occurrence[]> {
  if (ids.length === 0) return [];
  return paginarCare<Occurrence>(() =>
    (supabase as any)
      .from("care_occurrences")
      .select(OCC_SELECT)
      .in("machine_id", ids)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  );
}

// ============ Occurrence deletion (soft-delete + audit) ============
type OccDeleteMode = "lixeira" | "direto" | "sem_rastro";
type OccAuditRow = {
  id: string;
  machine_id: string;
  unit_id: string | null;
  deleted_by: string;
  deleted_at: string;
  mode: string;
  occurrence_opened_at: string | null;
};

async function fetchTrashedOccurrencesByMachineIds(ids: string[]): Promise<Occurrence[]> {
  if (ids.length === 0) return [];
  return paginarCare<Occurrence>(() =>
    (supabase as any)
      .from("care_occurrences")
      .select(OCC_SELECT)
      .in("machine_id", ids)
      .not("deleted_at", "is", null)
      .eq("delete_mode", "lixeira")
      .order("deleted_at", { ascending: false }),
  );
}

async function fetchAuditByMachineId(machineId: string): Promise<OccAuditRow[]> {
  const { data, error } = await (supabase as any)
    .from("care_occurrence_audit")
    .select("id, machine_id, unit_id, deleted_by, deleted_at, mode, occurrence_opened_at")
    .eq("machine_id", machineId)
    .neq("mode", "sem_rastro")
    .order("deleted_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as OccAuditRow[];
}

async function ensureAuditForFinalized(occ: Occurrence, unitId: string | null) {
  // check for existing audit row for this occurrence (machine_id + occurrence_opened_at + mode)
  const { data: existing } = await (supabase as any)
    .from("care_occurrence_audit")
    .select("id")
    .eq("machine_id", occ.machine_id)
    .eq("mode", "lixeira")
    .eq("occurrence_opened_at", occ.created_at)
    .limit(1);
  if ((existing ?? []).length > 0) return;
  await (supabase as any).from("care_occurrence_audit").insert({
    machine_id: occ.machine_id,
    unit_id: unitId,
    deleted_by: occ.deleted_by,
    mode: "lixeira",
    occurrence_opened_at: occ.created_at,
  });
}


// Helper: fetch profile display names for a set of user_ids
function useUserNames(ids: (string | null | undefined)[]) {
  const clean = Array.from(new Set(ids.filter((x): x is string => !!x))).sort();
  return useQuery<Record<string, string>>({
    queryKey: ["care", "user_names", clean.join(",")],
    enabled: clean.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", clean);
      if (error) throw new Error(error.message);
      const map: Record<string, string> = {};
      for (const r of (data ?? [])) map[r.id] = r.display_name || r.email || "Usuário";
      return map;
    },
  });
}


// Chip catalog for "Reportar problema"
type SymptomChipDef = { key: string; label: string; icon: React.ComponentType<{ className?: string }> };
const SYMPTOM_CHIPS_BASE: SymptomChipDef[] = [
  { key: "barulho", label: "Barulho estranho", icon: Volume2 },
  { key: "estofado", label: "Estofado rasgado/solto", icon: Armchair },
  { key: "pegada", label: "Pegada solta/ressecada", icon: Hand },
  { key: "ajuste_nao_trava", label: "Ajuste não trava", icon: SlidersHorizontal },
  { key: "peca_solta", label: "Peça solta/folga", icon: Unlink },
  { key: "peca_quebrada", label: "Peça quebrada", icon: AlertTriangle },
  { key: "movimento_seco", label: "Movimento seco (raspando/travando)", icon: DropletOff },
  { key: "outro", label: "Outro", icon: MoreHorizontal },
];
const SYMPTOM_CHIPS_BATERIA: SymptomChipDef[] = [
  { key: "cabo", label: "Cabo desfiado/arrebentado", icon: Cable },
  { key: "peso_travando", label: "Peso travando", icon: Weight },
  { key: "pino_seletor", label: "Pino seletor com problema", icon: Pin },
  { key: "bateria_desalinhada", label: "Bateria desalinhada (pino não entra)", icon: Layers },
  { key: "carenagem", label: "Carenagem solta/quebrada", icon: Box },
];
const SYMPTOM_CHIPS_ANILHEIRO: SymptomChipDef[] = [
  { key: "articulacao", label: "Articulação rangendo/folga", icon: RotateCw },
  { key: "suporte_anilha", label: "Suporte de anilha danificado", icon: Disc },
];
const SYMPTOM_CHIPS_MOTOR: SymptomChipDef[] = [
  { key: "tela_touch", label: "Tela touch com problema", icon: MonitorX },
  { key: "motor_resistencia", label: "Motor sem carga/resistência irregular", icon: Zap },
  { key: "carenagem", label: "Carenagem solta/quebrada", icon: Box },
];




function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "px-3 py-1.5 rounded-md text-sm font-semibold transition whitespace-nowrap shrink-0",
        active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
      style={active ? { background: CARE } : undefined}
    >
      {children}
    </button>
  );
}

function CarePage() {
  const gateProfile = useMyProfile();
  if (!CARE_OPEN) {
    if (gateProfile.isLoading || !gateProfile.data) {
      return <div className="min-h-screen" style={{ background: "var(--background)" }} />;
    }
    if (gateProfile.data.role !== "admin") {
      return <CareLockScreen />;
    }
  }
  return <CarePageInner />;
}



function CarePageInner() {
  const qc = useQueryClient();
  const brandsQ = useQuery({ queryKey: ["care", "brands"], queryFn: fetchBrands });
  const modelsQ = useQuery({ queryKey: ["care", "models"], queryFn: fetchModels });
  const mgQ = useQuery({ queryKey: ["care", "muscle_groups"], queryFn: fetchMuscleGroups });
  const productsQ = useQuery({ queryKey: ["care", "products"], queryFn: fetchProducts });
  const pmgQ = useQuery({ queryKey: ["care", "product_mg"], queryFn: fetchProductMuscleGroups });
  const selSysQ = useQuery({ queryKey: ["care", "selection_systems"], queryFn: fetchSelectionSystems });
  const loadMaintQ = useQuery({ queryKey: ["care", "load_maintenance"], queryFn: fetchLoadMaintenance });
  const unitsQ = useQuery({ queryKey: ["care", "units"], queryFn: fetchUnits });
  const machinesQ = useQuery({ queryKey: ["care", "machines"], queryFn: fetchMachines });
  const floorplansQ = useQuery({ queryKey: ["care", "floorplans"], queryFn: fetchFloorplans });

  const myProfileQCare = useMyProfile();
  const canManageCare = !!myProfileQCare.data && (myProfileQCare.data.role === "admin" || myProfileQCare.data.role === "manager");
  const careIdentity = useCareIdentity();
  const homeRole = careIdentity.homeRole;
  const hasCareRole = homeRole !== "none";
  // When "Ver como" is active, ignore the real app admin/manager privileges —
  // presentation must follow the effective care role only.
  const effectiveManage = !careIdentity.viewAsActive && canManageCare;
  const canSeeCatalogTab = effectiveManage || careIdentity.canSeeCatalog;
  const canSeeInstancesTab = effectiveManage || careIdentity.isAdminOrGG || careIdentity.roles.some((r: { role: CareRole }) => r.role === "gerente_unidade" || r.role === "lider");
  const canSeeOccTab = effectiveManage || homeRole === "tecnico" || homeRole === "manager_unit" || homeRole === "admin_gg";
  const canSeeMaintTab = homeRole === "professor";
  const canSeeComprasTab = effectiveManage || careIdentity.isAdminOrGG || careIdentity.roles.some((r: { role: CareRole }) => r.role === "gerente_unidade");
  const canSeeMapTab = true;
  const canEditCatalogBtns = effectiveManage || careIdentity.canEditCatalog;
  const canSeePreventiveTab = canSeeInstancesTab || homeRole === "tecnico";
  const canSeeHistoricoTab = canSeeInstancesTab;
  // "Painel gerencial" mora no menu do avatar (não é aba) — mantido só pra derivar canSeeAgendaTab.
  const hasGestaoAccess =
    effectiveManage ||
    careIdentity.isAdminOrGG ||
    careIdentity.roles.some((r: { role: CareRole }) => r.role === "gerente_unidade" || r.role === "lider");
  
  const canSeeAgendaTab = !hasGestaoAccess && careIdentity.roles.some((r: { role: CareRole }) => r.role === "tecnico");
  const visibleTabs: Record<"home" | "catalog" | "instances" | "map" | "occurrences" | "compras" | "maintenance" | "preventive" | "historico" | "agenda", boolean> = {
    home: hasCareRole,
    catalog: canSeeCatalogTab,
    instances: canSeeInstancesTab,
    map: canSeeMapTab,
    occurrences: canSeeOccTab,
    compras: canSeeComprasTab,
    maintenance: canSeeMaintTab,
    preventive: canSeePreventiveTab,
    historico: canSeeHistoricoTab,
    agenda: canSeeAgendaTab,
  };
  const firstVisibleTab: "home" | "catalog" | "instances" | "map" | "occurrences" | "compras" | "maintenance" | "preventive" | "historico" | "agenda" =
    hasCareRole ? "home" : (canSeeCatalogTab ? "catalog" : "map");
  const defaultTab = firstVisibleTab;

  const [tab, setTab] = useState<"home" | "catalog" | "instances" | "map" | "occurrences" | "compras" | "maintenance" | "preventive" | "historico" | "agenda">(defaultTab);
  useEffect(() => {
    if (careIdentity.loading) return;
    setTab((t) => (visibleTabs[t] ? t : firstVisibleTab));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [careIdentity.loading, careIdentity.viewAsActive, careIdentity.viewAsRole, careIdentity.viewAsUnitId]);
  const [search, setSearch] = useState("");
  const [filterSector, setFilterSector] = useState<"all" | Sector>("all");
  const [filter3d, setFilter3d] = useState<"all" | "com" | "sem">("all");
  const [openNew, setOpenNew] = useState(false);
  const [openManage, setOpenManage] = useState(false);
  const [openIngerirFotos, setOpenIngerirFotos] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [proposeProductOpen, setProposeProductOpen] = useState(false);
  // Positioning mode: switch to map with a specific machine to place
  const [positioningMachineId, setPositioningMachineId] = useState<string | null>(null);
  const globalUnit = useCareGlobalUnit(
    { isAdminOrGG: careIdentity.isAdminOrGG, myUnitIds: careIdentity.myUnitIds, viewAsUnitId: careIdentity.viewAsUnitId },
    unitsQ.data ?? [],
    careIdentity.loading,
  );
  const concreteUnitName = (unitsQ.data ?? []).find((u) => u.id === globalUnit.concreteUnitId)?.name;
  const mapUnitId = globalUnit.concreteUnitId;
  const occurrencesUnitId = globalUnit.concreteUnitId;
  const setMapUnitId = (id: string) => globalUnit.setUnit(id);
  const setOccurrencesUnitId = (id: string) => globalUnit.setUnit(id);
  const [occFichaMachineId, setOccFichaMachineId] = useState<string | null>(null);
  const [homeFichaMachineId, setHomeFichaMachineId] = useState<string | null>(null);
  const [deepLinkReportMachineId, setDeepLinkReportMachineId] = useState<string | null>(null);
  const [mapHighlightMachineId, setMapHighlightMachineId] = useState<string | null>(null);
  const handleViewOnMap = useCallback((m: Machine) => {
    setCareUnit(m.unit_id);
    setTab("map");
    setMapHighlightMachineId(m.id);
  }, []);
  const handleHighlightHandled = useCallback(() => setMapHighlightMachineId(null), []);

  // Deep-link via /care?mcode=RDP-MAQ-015 (from QR route)
  const searchParams = Route.useSearch();
  const mcodeHandledRef = useRef<string | null>(null);
  useEffect(() => {
    const mid = searchParams?.mid;
    const mcode = searchParams?.mcode;
    const key = `${mid ?? mcode ?? ""}|${searchParams?.report ?? ""}`;
    if (!mid && !mcode) return;
    if (mcodeHandledRef.current === key) return;
    if (!unitsQ.data || !machinesQ.data) return;
    mcodeHandledRef.current = key;

    let machine = mid ? machinesQ.data.find((m) => m.id === mid) : undefined;
    let unit = machine ? unitsQ.data.find((u) => u.id === machine!.unit_id) : undefined;

    if (!machine || !unit) {
      machine = undefined; unit = undefined;
      if (!mcode) { toast.error("Máquina não encontrada"); return; }
      const parts = parseMachineCode(mcode);
      if (!parts) { toast.error(`Código de máquina inválido: "${mcode}"`); return; }
      const unitCode = parts.unitCode; const seq = parts.seq;
      unit = unitsQ.data.find((u) => u.code.toUpperCase() === unitCode);
      if (!unit) { toast.error("Máquina não encontrada"); return; }
      machine = machinesQ.data.find((m) => m.unit_id === unit!.id && m.seq_number === seq);
      if (!machine) { toast.error("Máquina não encontrada nesta unidade"); return; }
    }

    globalUnit.pickUnit(unit.id);
    setTab("occurrences");
    if (searchParams?.report === 1) {
      // Deep-link do QR: abre direto o formulário de report.
      setDeepLinkReportMachineId(machine.id);
    } else {
      // Deep-link padrão (?mcode= sem report), usado também pelo botão
      // "Ver ocorrência" do WhatsApp: abre a ficha na aba Ocorrências.
      setOccFichaMachineId(machine.id);
    }
  }, [searchParams?.mid, searchParams?.mcode, searchParams?.report, unitsQ.data, machinesQ.data]);


  // Deep-link para aba via ?tab=preventive (usado pelo card "preventiva_resumo")
  const tabHandledRef = useRef<string | null>(null);
  useEffect(() => {
    const t = searchParams?.tab as typeof tab | undefined;
    if (!t || tabHandledRef.current === t) return;
    if (!visibleTabs[t as keyof typeof visibleTabs]) return;
    tabHandledRef.current = t;
    setTab(t);
  }, [searchParams?.tab, visibleTabs]);

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      // junction has ON DELETE CASCADE, but delete explicitly to be safe
      await (supabase as any).from("care_product_muscle_groups").delete().eq("product_id", id);
      const { error } = await (supabase as any).from("care_products").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Produto excluído");
      qc.invalidateQueries({ queryKey: ["care"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao excluir"),
  });

  const brands = brandsQ.data ?? [];
  const models = modelsQ.data ?? [];
  const muscleGroups = mgQ.data ?? [];
  const allProducts = productsQ.data ?? [];
  const products = useMemo(() => allProducts.filter((p) => p.approved_at != null), [allProducts]);
  const pendingProducts = useMemo(() => allProducts.filter((p) => p.approved_at == null), [allProducts]);
  const pmgs = pmgQ.data ?? [];
  const selectionSystems = selSysQ.data ?? [];
  const loadMaintenance = loadMaintQ.data ?? [];

  const brandById = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);
  const modelById = useMemo(() => Object.fromEntries(models.map((m) => [m.id, m])), [models]);
  const mgById = useMemo(() => Object.fromEntries(muscleGroups.map((g) => [g.id, g])), [muscleGroups]);
  const selSysById = useMemo(() => Object.fromEntries(selectionSystems.map((s) => [s.id, s])), [selectionSystems]);
  const mgByProduct = useMemo(() => {
    const map: Record<string, MuscleGroup[]> = {};
    for (const row of pmgs) {
      const g = mgById[row.muscle_group_id];
      if (!g) continue;
      (map[row.product_id] ??= []).push(g);
    }
    return map;
  }, [pmgs, mgById]);

  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const filtered = useMemo(() => {
    const rawQ = search.trim();
    const queryWords = rawQ ? normalize(rawQ).split(/\s+/).filter(Boolean) : [];
    return products.filter((p) => {
      if (filterSector !== "all" && p.sector !== filterSector) return false;
      if (filter3d !== "all" && !!p.model_3d_url !== (filter3d === "com")) return false;
      if (queryWords.length === 0) return true;
      const b = p.brand_id ? brandById[p.brand_id]?.name ?? "" : "";
      const m = p.model_id ? modelById[p.model_id]?.name ?? "" : "";
      const productMgs = mgByProduct[p.id] ?? [];
      // Include parent names so searching "pernas" finds a product tagged only with "Quadríceps"
      const mgNamesSet = new Set<string>();
      for (const g of productMgs) {
        mgNamesSet.add(g.name);
        if (g.parent_id && mgById[g.parent_id]) mgNamesSet.add(mgById[g.parent_id]!.name);
      }
      const mgNames = [...mgNamesSet].join(" ");
      const selSys = p.selection_system_id ? selSysById[p.selection_system_id]?.name ?? "" : "";
      const conj = p.is_conjugated ? "conjugada conjugado" : "";
      const haystack = normalize(
        [p.name, p.secondary_name ?? "", b, m, p.manufacturer_code ?? "", p.manufacturer_url ?? "", mgNames, selSys, conj].join(" ")
      );
      return queryWords.every((word) => haystack.includes(word));
    });
  }, [products, search, filterSector, filter3d, brandById, modelById, mgByProduct, mgById, selSysById]);

  const grouped = useMemo(() => {
    const g: Record<Sector, Product[]> = { musculacao: [], cardio: [], peso_livre: [] };
    filtered.forEach((p) => g[p.sector].push(p));
    return g;
  }, [filtered]);

  const viewAsState = useCareViewAsState();
  const viewAsActive = !!viewAsState.role && !!myProfileQCare.data && myProfileQCare.data.role === "admin";
  const onCareClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!viewAsActive) return;
    const el = (e.target as HTMLElement | null)?.closest?.(
      'button, [role="button"], [role="menuitem"], input[type="submit"], input[type="checkbox"], input[type="radio"], a[data-viewas-mutate="true"]'
    ) as HTMLElement | null;
    if (!el) return;
    // Allow common navigation / disclosure controls
    if (el.closest('[data-viewas-allow="true"], [role="tab"], [role="tablist"], nav, [data-radix-collection-item], [data-radix-select-trigger], [data-radix-select-viewport], [data-state="open"] [aria-label="Close"]')) return;
    // Allow explicit selects/inputs used for filtering/searching
    const tag = el.tagName;
    if (tag === "INPUT" && (el as HTMLInputElement).type !== "submit" && (el as HTMLInputElement).type !== "checkbox" && (el as HTMLInputElement).type !== "radio") return;
    // Heuristic: block by verb match in the button text
    const raw = (el.getAttribute("aria-label") || el.textContent || "").trim().toLowerCase();
    const mutateVerbs = [
      "salvar","aprovar","recusar","excluir","apagar","remover","assumir","concluir","devolver","reatribuir","convidar","enviar","reportar","confirmar","aplicar","criar","adicionar","iniciar","pedir","comprar","marcar","ativar","desativar","reenviar","cancelar","publicar","alterar","solicitar","autorizar","negar","gerar","atualizar","posicionar","carimbar","colar","girar","mover","substituir","importar","exportar","registrar","gravar","atribuir","finalizar","completar","reiniciar","liberar","bloquear","fechar ocorrência","abrir ocorrência","reset","desconectar","conectar","desvincular","vincular","desbloquear","bloquear","desabilitar","habilitar",
    ];
    const shouldBlock = mutateVerbs.some((v) => raw.includes(v)) || tag === "INPUT";
    if (!shouldBlock) return;
    e.preventDefault();
    e.stopPropagation();
    toast.warning("Somente leitura — saia do modo Ver como para agir");
  };
  const onCareSubmitCapture = (e: React.FormEvent<HTMLDivElement>) => {
    if (!viewAsActive) return;
    e.preventDefault();
    e.stopPropagation();
    toast.warning("Somente leitura — saia do modo Ver como para agir");
  };

  return (
    <div
      className="min-h-screen bg-background text-foreground"
      onClickCapture={onCareClickCapture}
      onSubmitCapture={onCareSubmitCapture}
    >
      {hasCareRole && !careIdentity.viewAsActive && !careIdentity.loading && !myProfileQCare.isLoading && !myProfileQCare.isError && myProfileQCare.data && !hasBypassedPhoneGate((myProfileQCare.data as any).id) && (!((myProfileQCare.data as any).phone) || (PHONE_CODE_VERIFICATION_ENABLED && !((myProfileQCare.data as any).phone_verified_at))) && (
        <CarePhoneGate />
      )}

      {globalUnit.needsSelection && !searchParams?.mcode && !searchParams?.mid && (
        <CareUnitSelector
          allowed={globalUnit.allowed as any}
          canPickAll={globalUnit.canPickAll}
          onPick={(id) => globalUnit.pickUnit(id)}
        />
      )}
      <CareViewAsBanner units={(unitsQ.data ?? []) as any} />
      {/* Header */}
      <header className="border-b border-border/60 pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" style={{ background: "var(--card)" }}>
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {(() => {
              const role = myProfileQCare.data?.role ?? null;
              const showHub = role === "admin" || role !== null; // isAdmin OR hasFinance
              if (!showHub) return null;
              return (
                <>
                  <a
                    href="/hub"
                    className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-sm"
                    title="Voltar ao hub"
                    data-viewas-allow="true"
                  >
                    <ArrowLeft className="size-4" />
                    <span className="hidden sm:inline">Hub</span>
                  </a>
                  <div className="h-6 w-px bg-border" />
                </>
              );
            })()}
            <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
              <ModuleIcon module={MODULES.care} size={36} />
              <div className="min-w-0">
                {careIdentity.isAppAdmin && (
                  <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground font-semibold">
                    Módulo
                  </div>
                )}
                <div className="flex items-center gap-2 min-w-0">
                  <ModuleWordmark
                    module={MODULES.care}
                    className="font-display font-extrabold text-foreground text-[15px] leading-none shrink-0"
                  />
                  {concreteUnitName && (
                    <>
                      <div className="h-4 w-px mx-2 shrink-0 bg-border" />
                      <span
                        className="text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap overflow-hidden text-ellipsis"
                        style={{ color: "var(--muted-foreground)", minWidth: 0 }}
                        title={concreteUnitName}
                      >
                        {concreteUnitName}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3" data-viewas-allow="true">
            
            <NotificationsBell />
            <CareIdentityHeader
              units={unitsQ.data ?? []}
              allowed={globalUnit.allowed}
              currentUnitId={globalUnit.currentUnitId}
              canPickAll={globalUnit.canPickAll}
              locked={globalUnit.locked}
              onPickUnit={(id) => globalUnit.pickUnit(id)}
            />
          </div>
        </div>
      </header>


      <div className="mx-auto max-w-[1200px] px-5 sm:px-8 pt-4">
        <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [-webkit-overflow-scrolling:touch]">
          <div className="inline-flex rounded-lg border border-border bg-card p-1 flex-nowrap">
            {hasCareRole && (
              <TabBtn active={tab === "home"} onClick={() => setTab("home")}>Início</TabBtn>
            )}
            {canSeeMaintTab && (
              <TabBtn active={tab === "maintenance"} onClick={() => setTab("maintenance")}>Manutenção</TabBtn>
            )}
            {canSeeCatalogTab && (
              <TabBtn active={tab === "catalog"} onClick={() => setTab("catalog")}>Catálogo de máquinas</TabBtn>
            )}
            {canSeeInstancesTab && (
              <TabBtn active={tab === "instances"} onClick={() => setTab("instances")}>Máquinas</TabBtn>
            )}
            <TabBtn active={tab === "map"} onClick={() => setTab("map")}>Mapa</TabBtn>
            {canSeePreventiveTab && (
              <TabBtn active={tab === "preventive"} onClick={() => setTab("preventive")}>Preventiva</TabBtn>
            )}
            {canSeeHistoricoTab && (
              <TabBtn active={tab === "historico"} onClick={() => setTab("historico")}>Histórico</TabBtn>
            )}
            {canSeeOccTab && (
              <TabBtn active={tab === "occurrences"} onClick={() => setTab("occurrences")}>Ocorrências</TabBtn>
            )}
            {canSeeComprasTab && (
              <TabBtn active={tab === "compras"} onClick={() => setTab("compras")}>Compras</TabBtn>
            )}
            {canSeeAgendaTab && (
              <TabBtn active={tab === "agenda"} onClick={() => setTab("agenda")}>Agenda</TabBtn>
            )}
          </div>
        </div>
      </div>

      {tab === "home" ? (
        <>
        <CareHome
          units={(unitsQ.data ?? []) as any}
          machines={(machinesQ.data ?? []) as any}
          products={(products ?? []) as any}
          currentUnitId={globalUnit.currentUnitId}
          canPickAll={globalUnit.canPickAll}
          nav={{
            goCatalog: () => setTab("catalog"),
            goInstances: () => setTab("instances"),
            goInstancesWithStatus: (status: string) => {
              setTab("instances");
              setTimeout(() => {
                window.dispatchEvent(new CustomEvent("care:machines-filter-status", { detail: status }));
              }, 0);
            },
            goMap: (uid?: string) => { if (uid) setMapUnitId(uid); setTab("map"); },
            goOccurrences: (uid?: string) => { if (uid) setOccurrencesUnitId(uid); setTab("occurrences"); },
            goPreventive: () => setTab("preventive"),
            openMachineFicha: (mid: string) => {
              const m = (machinesQ.data ?? []).find((x) => x.id === mid);
              if (m) setOccurrencesUnitId(m.unit_id);
              setOccFichaMachineId(mid);
              setTab("occurrences");
            },
            openMachineFichaModal: (mid: string) => setHomeFichaMachineId(mid),
            openReport: () => { setTab("map"); },
            openUsers: () => {
              window.dispatchEvent(new CustomEvent("care:open-users"));
            },
          } as CareHomeNav}
        />
        {(() => {
          const fm = homeFichaMachineId ? (machinesQ.data ?? []).find((x) => x.id === homeFichaMachineId) ?? null : null;
          const fp = fm ? (products ?? []).find((p) => p.id === fm.product_id) ?? null : null;
          return (
            <MachineFichaDialog
              machine={fm}
              onOpenChange={(v) => { if (!v) setHomeFichaMachineId(null); }}
              units={(unitsQ.data ?? []) as any}
              product={fp}
              brand={fp?.brand_id ? brandById[fp.brand_id] ?? null : null}
              model={fp?.model_id ? modelById[fp.model_id] ?? null : null}
              mgs={fm ? (mgByProduct[fm.product_id] ?? []) : []}
              mgById={mgById}
              selSysById={selSysById}
              onSaved={() => qc.invalidateQueries({ queryKey: ["care"] })}
              onOpenProduct={(p) => { setHomeFichaMachineId(null); setTab("catalog"); setEditing(p); }}
              onViewOnMap={(m) => { setHomeFichaMachineId(null); handleViewOnMap(m); }}
            />
          );
        })()}
        </>

      ) : tab === "maintenance" && canSeeMaintTab ? (
        <MaintenanceView
          units={unitsQ.data ?? []}
          machines={machinesQ.data ?? []}
          products={products}
          unitId={globalUnit.concreteUnitId}
          onChanged={() => qc.invalidateQueries({ queryKey: ["care"] })}
        />
      ) : tab === "map" ? (
        <MapView
          units={unitsQ.data ?? []}
          floorplans={floorplansQ.data ?? []}
          machines={machinesQ.data ?? []}
          products={products}
          brandById={brandById}
          modelById={modelById}
          mgByProduct={mgByProduct}
          mgById={mgById}
          selSysById={selSysById}
          unitId={mapUnitId}
          setUnitId={setMapUnitId}
          positioningMachineId={positioningMachineId}
          setPositioningMachineId={setPositioningMachineId}
          onOpenProduct={(p) => { setTab("catalog"); setEditing(p); }}
          onChanged={() => qc.invalidateQueries({ queryKey: ["care"] })}
          onViewOnMap={handleViewOnMap}
          highlightMachineId={mapHighlightMachineId}
          onHighlightHandled={handleHighlightHandled}
        />
      ) : tab === "instances" ? (
        <InstancesView
          units={unitsQ.data ?? []}
          machines={machinesQ.data ?? []}
          machinesLoading={machinesQ.isLoading || unitsQ.isLoading}
          products={products}
          brandById={brandById}
          modelById={modelById}
          mgByProduct={mgByProduct}
          mgById={mgById}
          selSysById={selSysById}
          onOpenProduct={(p) => { setTab("catalog"); setEditing(p); }}
          onPositionOnMap={(m) => { setMapUnitId(m.unit_id); setPositioningMachineId(m.id); setTab("map"); }}
          onViewOnMap={handleViewOnMap}
          onChanged={() => qc.invalidateQueries({ queryKey: ["care"] })}
          unitId={mapUnitId}
          onProposeProduct={() => setProposeProductOpen(true)}
        />
      ) : tab === "occurrences" && canSeeOccTab ? (
        <UnitOccurrencesView
          units={unitsQ.data ?? []}
          machines={machinesQ.data ?? []}
          products={products}
          brandById={brandById}
          modelById={modelById}
          mgByProduct={mgByProduct}
          mgById={mgById}
          selSysById={selSysById}
          unitId={occurrencesUnitId}
          setUnitId={setOccurrencesUnitId}
          onOpenMachine={(m) => setOccFichaMachineId(m.id)}
          onChanged={() => qc.invalidateQueries({ queryKey: ["care"] })}
          fichaMachineId={occFichaMachineId}
          closeFicha={() => setOccFichaMachineId(null)}
          onOpenProduct={(p) => { setTab("catalog"); setEditing(p); }}
          onPositionOnMap={(m) => { setMapUnitId(m.unit_id); setPositioningMachineId(m.id); setTab("map"); }}
          onViewOnMap={handleViewOnMap}
        />
      ) : tab === "preventive" && canSeePreventiveTab ? (
        <PreventivaView
          units={(unitsQ.data ?? []) as any}
          machines={(machinesQ.data ?? []) as any}
          products={(products ?? []) as any}
          currentUnitId={globalUnit.concreteUnitId}
          canPickAll={globalUnit.canPickAll}
        />
      ) : tab === "historico" && canSeeHistoricoTab ? (
        <HistoricoView
          units={(unitsQ.data ?? []) as any}
          machines={(machinesQ.data ?? []) as any}
          products={(products ?? []) as any}
          currentUnitId={globalUnit.concreteUnitId}
          canPickAll={globalUnit.canPickAll}
        />
      ) : tab === "compras" && canSeeComprasTab ? (
        <ComprasTabView
          visibleUnitIds={careIdentity.isAdminOrGG ? null : careIdentity.myUnitIds}
          machines={(machinesQ.data ?? []) as any}
          units={(unitsQ.data ?? []) as any}
        />
      ) : tab === "agenda" && canSeeAgendaTab ? (
        <div className="mx-auto max-w-[1200px] px-3 sm:px-8 py-4 sm:py-6">
          <AgendaView unitId={globalUnit.concreteUnitId || null} />
        </div>
      ) : (
      <main className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
              Catálogo de máquinas
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Produtos globais cadastrados. Este é o modelo — a instância física por unidade virá em uma próxima fase.
            </p>
          </div>
          {canEditCatalogBtns && (
            <div className="flex gap-2">
              {careIdentity.isAppAdmin && (
                <Button variant="outline" onClick={() => setOpenIngerirFotos(true)}>
                  <ImageIcon className="size-4 mr-1.5" />
                  Trazer fotos dos fabricantes para o M4
                </Button>
              )}
              <Button variant="outline" onClick={() => setOpenManage(true)}>
                <Settings2 className="size-4 mr-1.5" />
                Cadastros base
              </Button>
              <Button
                onClick={() => setOpenNew(true)}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              >
                <Plus className="size-4 mr-1.5" />
                Novo produto
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, nome secundário, marca, modelo ou código…"
              className="pl-9"
            />
          </div>
          <Select value={filterSector} onValueChange={(v) => setFilterSector(v as any)}>
            <SelectTrigger className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              {SECTORS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filter3d} onValueChange={(v) => setFilter3d(v as "all" | "com" | "sem")}>
            <SelectTrigger className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Com e sem 3D</SelectItem>
              <SelectItem value="com">Com modelo 3D</SelectItem>
              <SelectItem value="sem">Sem modelo 3D</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {productsQ.isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="size-5 animate-spin mr-2" /> Carregando…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <div
              className="mx-auto size-12 rounded-xl flex items-center justify-center mb-3"
              style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
            >
              <Wrench className="size-6" />
            </div>
            <div className="font-semibold">Nenhum produto ainda</div>
            <div className="text-sm text-muted-foreground mt-1">
              Clique em "Novo produto" para cadastrar a primeira máquina.
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {SECTORS.map((s) => {
              const list = grouped[s.value];
              if (list.length === 0) return null;
              return (
                <section key={s.value}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="text-[11px] uppercase tracking-[0.22em] font-semibold text-muted-foreground">
                      {s.label}
                    </div>
                    <div className="text-xs text-muted-foreground">· {list.length}</div>
                  </div>
                  <div
                    className="grid gap-3"
                    style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}
                  >
                    {list.map((p) => (
                      <ProductCard
                        key={p.id}
                        p={p}
                        brand={p.brand_id ? brandById[p.brand_id] : undefined}
                        model={p.model_id ? modelById[p.model_id] : undefined}
                        muscleGroups={mgByProduct[p.id] ?? []}
                        selectionSystem={p.selection_system_id ? selSysById[p.selection_system_id] : undefined}
                        onEdit={() => setEditing(p)}
                        onDelete={() => {
                          if (window.confirm(`Excluir "${p.name}"? Esta ação não pode ser desfeita.`)) {
                            deleteMut.mutate(p.id);
                          }
                        }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
      )}

      {(() => {
        const rm = deepLinkReportMachineId ? (machinesQ.data ?? []).find((x) => x.id === deepLinkReportMachineId) ?? null : null;
        const rp = rm ? (products ?? []).find((p) => p.id === rm.product_id) ?? null : null;
        return (
          <ReportProblemDialog
            machine={rm}
            product={rp}
            unit={rm ? (unitsQ.data ?? []).find((u) => u.id === rm.unit_id) ?? null : null}
            
            onOpenChange={(v) => { if (!v) setDeepLinkReportMachineId(null); }}
            onDone={() => { setDeepLinkReportMachineId(null); qc.invalidateQueries({ queryKey: ["care"] }); }}
          />
        );
      })()}



      <ProductDialog
        open={openNew || editing !== null}
        onOpenChange={(v) => {
          if (!v) { setOpenNew(false); setEditing(null); }
        }}
        editing={editing}
        editingMgIds={editing ? (mgByProduct[editing.id] ?? []).map((g) => g.id) : []}
        brands={brands}
        models={models}
        muscleGroups={muscleGroups}
        selectionSystems={selectionSystems}
        existingProducts={allProducts}
        mode="admin"
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["care"] });
        }}
      />

      <ProductDialog
        open={proposeProductOpen}
        onOpenChange={setProposeProductOpen}
        editing={null}
        editingMgIds={[]}
        brands={brands}
        models={models}
        muscleGroups={muscleGroups}
        selectionSystems={selectionSystems}
        existingProducts={allProducts}
        mode="proposal"
        onUseExisting={(p) => {
          window.dispatchEvent(
            new CustomEvent("care:add-machines-select-product", { detail: p.id }),
          );
        }}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["care"] });
        }}
      />

      <ManageDialog
        open={openManage}
        onOpenChange={setOpenManage}
        brands={brands}
        models={models}
        muscleGroups={muscleGroups}
        selectionSystems={selectionSystems}
        loadMaintenance={loadMaintenance}
      />

      <IngerirFotosDialog
        open={openIngerirFotos}
        onOpenChange={setOpenIngerirFotos}
        onDone={() => qc.invalidateQueries({ queryKey: ["care"] })}
      />
    </div>
  );
}

function ProductCard({
  p, brand, model, muscleGroups, selectionSystem, onEdit, onDelete,
}: {
  p: Product;
  brand?: Brand;
  model?: Model;
  muscleGroups: MuscleGroup[];
  selectionSystem?: SelectionSystem;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isLockNLoad = selectionSystem?.name === "Lock N Load®";
  useLabelFontsReady();
  const labelCuts = labelNameNeedsFix(p.name, p.label_name);
  // Show the most specific tag: if a subgroup is present, hide its parent
  const parentsToHide = new Set(muscleGroups.map((g) => g.parent_id).filter((x): x is string => !!x));
  const visibleMgs = muscleGroups.filter((g) => !parentsToHide.has(g.id));

  return (
    <div className="group relative rounded-xl border border-border bg-card overflow-hidden hover:border-foreground/30 transition cursor-pointer">
      <button
        type="button"
        onClick={onEdit}
        className="block w-full text-left"
        title="Editar produto"
      >
        <div className="aspect-[4/3] w-full flex items-center justify-center bg-muted/70 relative">
          {p.photo_url ? (
            <CarePhoto src={p.photo_url} alt={p.name} className="w-full h-full object-contain" />
          ) : (
            <ImageIcon className="size-8 text-muted-foreground/40" />
          )}
          {p.model_3d_url && (
            <div
              className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold text-[10px] uppercase tracking-wider shadow-sm bg-primary text-primary-foreground hover:bg-primary/90"
              title="Tem modelo 3D"
            >
              <Box className="size-3" />
              3D
            </div>
          )}
          {p.is_conjugated && (
            <div
              className="absolute top-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold text-[10px] uppercase tracking-wider shadow-sm"
              style={CONJ}
              title="Máquina conjugada"
            >
              <Layers className="size-3" />
              Conjugada
            </div>
          )}
        </div>
        <div className="p-3">
          <div className="font-semibold text-sm truncate pr-6">
            {p.name}
            {p.secondary_name ? (
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">{p.secondary_name}</span>
            ) : null}
          </div>
          <div className="text-xs text-muted-foreground truncate">
            <MarcaLinha marca={brand?.name} resto={[model?.name]} />
          </div>
          {p.manufacturer_code ? (
            <div className="text-[11px] text-muted-foreground/80 truncate mt-0.5">
              Cód. fabricante: {p.manufacturer_code}
            </div>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-1">
            <span
              className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
              style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
            >
              {sectorLabel(p.sector)}
            </span>
            {labelCuts && (
              <span
                className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                style={{ background: "color-mix(in srgb, var(--primary) 13%, transparent)", color: "var(--primary-tinta)" }}
                title={`Vai sair impresso: ${truncateLabelName(p.name)}`}
              >
                Etiqueta corta
              </span>
            )}

            {visibleMgs.map((g) => (
              <span key={g.id} className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                {g.name}
              </span>
            ))}
            {p.load_type && (
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                {p.load_type === "bateria" ? "Bateria" : p.load_type === "anilheiro" ? "Anilheiro" : p.load_type === "motor_eletronico" ? "Motor eletrônico" : "Bateria + Anilheiro"}
              </span>
            )}
            {isLockNLoad && (
              <span
                className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                style={{ background: "color-mix(in srgb, var(--chart-5) 13%, transparent)", color: ROXO }}
                title="Sistema de seleção Lock N Load® (Nautilus)"
              >
                Lock N Load®
              </span>
            )}
            {p.electric === true && (
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                {p.voltage ? (p.voltage === "bivolt" ? "Bivolt" : `${p.voltage}V`) : "Elétrico"}
              </span>
            )}
          </div>
        </div>
      </button>
      {p.manufacturer_url && (
        <a
          href={p.manufacturer_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2 left-2 inline-flex items-center justify-center size-7 rounded-md bg-background/90 border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 shadow-sm transition"
          title="Abrir site do fabricante"
        >
          <ExternalLink className="size-3.5" />
        </a>
      )}
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="size-7 rounded-md bg-background/90 border border-border hover:bg-background flex items-center justify-center shadow-sm"
          title="Editar"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="size-7 rounded-md bg-background/90 border border-border hover:bg-destructive hover:text-destructive-foreground hover:border-destructive flex items-center justify-center shadow-sm"
          title="Excluir"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

// ============ Footprint preview (mini SVG with 1m grid) ============

function FootprintPreview({ lengthCm, widthCm, medida3d }: { lengthCm: string; widthCm: string; medida3d?: Medida3d | null }) {
  const parse = (s: string): number | null => {
    const t = s.trim().replace(",", ".");
    if (!t) return null;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 10 || n > 900) return null;
    return n;
  };
  const L = parse(lengthCm);
  const W = parse(widthCm);
  const has = L != null && W != null;
  // grid: at least 3m in each direction, or enough to fit rect + padding
  const maxM = Math.max(3, Math.ceil(Math.max((L ?? 0) / 100, (W ?? 0) / 100, medida3d?.x ?? 0, medida3d?.z ?? 0) + 0.6));
  const px = 200; // svg viewport size
  const cellPx = px / maxM; // px per meter
  const grid: number[] = [];
  for (let i = 1; i < maxM; i++) grid.push(i);
  const rectLmM = (L ?? 100) / 100;
  const rectWmM = (W ?? 100) / 100;
  // Horizontal axis = width_cm (largura); vertical axis = length_cm (comprimento/profundidade).
  const rectPxHoriz = rectWmM * cellPx;
  const rectPxVert = rectLmM * cellPx;
  const cx = px / 2;
  const cy = px / 2;
  const area = has ? (L! / 100) * (W! / 100) : 0;
  return (
    <div className="space-y-1.5">
      <Label>Prévia (footprint)</Label>
      <div className="rounded-lg border border-border bg-muted/30 p-2">
        <svg viewBox={`0 0 ${px} ${px}`} className="w-full h-auto" style={{ background: "var(--background)" }}>
          {/* grid */}
          {grid.map((i) => (
            <g key={i}>
              <line x1={i * cellPx} y1={0} x2={i * cellPx} y2={px} style={{ stroke: "color-mix(in srgb, var(--muted-foreground) 25%, transparent)" }} strokeWidth={0.5} />
              <line x1={0} y1={i * cellPx} x2={px} y2={i * cellPx} style={{ stroke: "color-mix(in srgb, var(--muted-foreground) 25%, transparent)" }} strokeWidth={0.5} />
            </g>
          ))}
          <rect x={0} y={0} width={px} height={px} fill="none" style={{ stroke: "color-mix(in srgb, var(--muted-foreground) 45%, transparent)" }} strokeWidth={0.8} />
          {/* rect: horizontal=largura, vertical=comprimento */}
          <rect
            x={cx - rectPxHoriz / 2}
            y={cy - rectPxVert / 2}
            width={rectPxHoriz}
            height={rectPxVert}
            rx={3}
            ry={3}
            style={{
              fill: has ? "color-mix(in srgb, var(--positive) 28%, transparent)" : "color-mix(in srgb, var(--muted-foreground) 18%, transparent)",
              stroke: has ? "var(--positive)" : "color-mix(in srgb, var(--muted-foreground) 50%, transparent)",
            }}
            strokeWidth={1.2}
            strokeDasharray={has ? undefined : "3 3"}
          />
          {medida3d && (
            // contorno do 3D: x do modelo = largura (horizontal), z = comprimento (vertical)
            <rect
              x={cx - (medida3d.x * cellPx) / 2}
              y={cy - (medida3d.z * cellPx) / 2}
              width={medida3d.x * cellPx}
              height={medida3d.z * cellPx}
              rx={3}
              ry={3}
              fill="none"
              style={{ stroke: CARE }}
              strokeWidth={1.4}
              strokeDasharray="4 3"
            />
          )}
        </svg>
      </div>
      {has ? (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">{(L!/100).toFixed(2)} × {(W!/100).toFixed(2)} m</span>
          <span>·</span>
          <span>{area.toFixed(2)} m² ocupados</span>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">sem dimensão → quadrado padrão</p>
      )}
      {medida3d && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
          <span className="inline-block w-3 border-t-2 border-dashed" style={{ borderColor: CARE }} />
          <span>3D</span>
          <span className="font-mono tabular-nums text-foreground">{medida3d.z.toFixed(2)} × {medida3d.x.toFixed(2)} m</span>
        </div>
      )}
    </div>
  );
}

// ============ Product Dialog (New / Edit) ============

function ProductDialog({
  open, onOpenChange, brands, models, muscleGroups, selectionSystems, onSaved, editing, editingMgIds,
  existingProducts, mode = "admin", onUseExisting,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  brands: Brand[];
  models: Model[];
  muscleGroups: MuscleGroup[];
  selectionSystems: SelectionSystem[];
  onSaved: () => void;
  editing: Product | null;
  editingMgIds: string[];
  existingProducts: Product[];
  mode?: "admin" | "proposal";
  onUseExisting?: (p: Product) => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [labelName, setLabelName] = useState("");
  const [hasSecondary, setHasSecondary] = useState(false);
  const [secondaryName, setSecondaryName] = useState("");
  const [sector, setSector] = useState<Sector | "">("");
  const [brandId, setBrandId] = useState<string>("");
  const [modelId, setModelId] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [manufacturerCode, setManufacturerCode] = useState("");
  const [manufacturerUrl, setManufacturerUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [lengthCm, setLengthCm] = useState<string>("");
  const [widthCm, setWidthCm] = useState<string>("");
  // Modelo 3D (0073): arquivo, origem, altura e a medida que o visualizador lê do arquivo
  const [heightCm, setHeightCm] = useState<string>("");
  const [model3dUrl, setModel3dUrl] = useState("");
  const [model3dSource, setModel3dSource] = useState<OrigemModelo3d | "">("");
  const [medida3d, setMedida3d] = useState<Medida3d | null>(null);
  const [abaMidia, setAbaMidia] = useState<"foto" | "3d">("foto");
  const [uploadingModel, setUploadingModel] = useState(false);
  const model3dSrc = useModelo3dUrl(model3dUrl || null);
  const aoMedir3d = useCallback((m: Medida3d | null) => setMedida3d(m), []);


  // cardio
  const [electric, setElectric] = useState<"sim" | "nao" | "">("");
  const [voltage, setVoltage] = useState<Voltage | "">("");
  // musculacao
  const [loadType, setLoadType] = useState<LoadType | "">("");
  const [selectionSystemId, setSelectionSystemId] = useState<string>("");
  const [isConjugated, setIsConjugated] = useState<boolean>(false);
  const [selectedMgIds, setSelectedMgIds] = useState<string[]>([]);
  const [mgSearch, setMgSearch] = useState("");

  // Manutenção preventiva (Fase 1)
  const [temGuias, setTemGuias] = useState<boolean | null>(null);
  const [cardioTipo, setCardioTipo] = useState<CardioTipo | "">("");
  const [estacoes, setEstacoes] = useState<number>(1);
  const [estacoesLabels, setEstacoesLabels] = useState<string[]>([]);
  const rulesQ = useQuery({ queryKey: ["care", "maintenance_rules"], queryFn: fetchMaintenanceRules });
  const rulesByKey = useMemo(() => {
    const m: Record<string, MaintenanceRule> = {};
    for (const r of (rulesQ.data ?? [])) m[r.key] = r;
    return m;
  }, [rulesQ.data]);
  const defaultLabelsFor = (n: number): string[] => {
    if (n <= 1) return [];
    if (n === 2) return ["Lado esquerdo", "Lado direito"];
    return Array.from({ length: n }, (_, i) => `Estação ${i + 1}`);
  };

  // Inline "adicionar" dialogs
  const [addBrandOpen, setAddBrandOpen] = useState(false);
  const [addModelOpen, setAddModelOpen] = useState(false);
  const [addMgOpen, setAddMgOpen] = useState(false);

  const brandsBySector = useMemo(
    () => (sector ? brands.filter((b) => b.sector === sector) : []),
    [brands, sector],
  );
  const modelsForBrand = useMemo(
    () => (brandId ? models.filter((m) => m.brand_id === brandId) : []),
    [models, brandId],
  );
  const singleModel = modelsForBrand.length === 1 ? modelsForBrand[0] : null;
  const multiSelected = useMemo(
    () => muscleGroups.some((g) => g.name.toLowerCase() === "multi" && selectedMgIds.includes(g.id)),
    [muscleGroups, selectedMgIds],
  );

  const urlValid = useMemo(() => {
    const t = manufacturerUrl.trim();
    if (!t) return true;
    return /^https?:\/\//i.test(t);
  }, [manufacturerUrl]);

  const urlDomain = useMemo(() => {
    const t = manufacturerUrl.trim();
    if (!t || !urlValid) return null;
    try {
      const u = new URL(t);
      return u.hostname.replace(/^www\./i, "");
    } catch {
      return null;
    }
  }, [manufacturerUrl, urlValid]);


  const reset = () => {
    setName(""); setLabelName(""); setHasSecondary(false); setSecondaryName("");
    setSector(""); setBrandId(""); setModelId("");
    setPhotoUrl(""); setShowUrlInput(false); setManufacturerCode(""); setManufacturerUrl(""); setNotes(""); setIsDragging(false);
    setElectric(""); setVoltage(""); setLoadType(""); setSelectedMgIds([]); setMgSearch("");
    setSelectionSystemId(""); setIsConjugated(false);
    setLengthCm(""); setWidthCm("");
    setHeightCm(""); setModel3dUrl(""); setModel3dSource(""); setMedida3d(null); setAbaMidia("foto");
    setTemGuias(null); setCardioTipo("");
    setEstacoes(1); setEstacoesLabels([]);
  };

  // Pre-fill when opening in edit mode; clear when opening in new mode
  useEffect(() => {
    if (!open) return;
    setIsDragging(false);
    if (editing) {
      setName(editing.name);
      setLabelName(editing.label_name ?? "");
      setHasSecondary(!!editing.secondary_name);
      setSecondaryName(editing.secondary_name ?? "");
      setSector(editing.sector);
      setBrandId(editing.brand_id ?? "");
      setModelId(editing.model_id ?? "");
      setPhotoUrl(editing.photo_url ?? "");
      setShowUrlInput(false);
      setManufacturerCode(editing.manufacturer_code ?? "");
      setManufacturerUrl(editing.manufacturer_url ?? "");
      setNotes(editing.notes ?? "");
      setElectric(editing.electric === true ? "sim" : editing.electric === false ? "nao" : "");
      setVoltage((editing.voltage as Voltage | null) ?? "");
      setLoadType((editing.load_type as LoadType | null) ?? "");
      setSelectedMgIds(editingMgIds);
      setSelectionSystemId(editing.selection_system_id ?? "");
      setIsConjugated(!!editing.is_conjugated);
      setLengthCm(editing.length_cm != null ? String(editing.length_cm) : "");
      setWidthCm(editing.width_cm != null ? String(editing.width_cm) : "");
      setHeightCm(editing.height_cm != null ? String(editing.height_cm) : "");
      setModel3dUrl(editing.model_3d_url ?? "");
      setModel3dSource(editing.model_3d_source ?? "");
      setMedida3d(null);
      setAbaMidia(editing.model_3d_url ? "3d" : "foto");
      setTemGuias(editing.tem_guias ?? null);
      setCardioTipo((editing.cardio_tipo as CardioTipo | null) ?? "");
      const est = Math.max(1, Math.min(6, editing.estacoes ?? 1));
      setEstacoes(est);
      setEstacoesLabels(
        Array.isArray(editing.estacoes_labels) && editing.estacoes_labels.length === est
          ? editing.estacoes_labels
          : defaultLabelsFor(est),
      );
    } else {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  // Auto-fill selection system when brand + loadType=bateria (only if not manually set)
  const pinoDefaultId = useMemo(
    () => selectionSystems.find((s) => s.name === "Pino seletor")?.id ?? "",
    [selectionSystems],
  );
  const hasBateria = loadType === "bateria" || loadType === "bateria_anilheiro";
  useEffect(() => {
    if (sector !== "musculacao" || !hasBateria) return;
    if (selectionSystemId) return;
    const brand = brands.find((b) => b.id === brandId);
    const fromBrand = brand?.default_selection_system_id ?? "";
    setSelectionSystemId(fromBrand || pinoDefaultId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandId, loadType, sector]);
  // Reset selection system if leaving bateria (base ou combinada)
  useEffect(() => {
    if (!hasBateria || sector !== "musculacao") setSelectionSystemId("");
  }, [loadType, sector, hasBateria]);
  // If fewer than 2 muscle groups selected (and not Multi), force is_conjugated=false
  useEffect(() => {
    if (selectedMgIds.length < 2 && !multiSelected && isConjugated) setIsConjugated(false);
  }, [selectedMgIds, multiSelected, isConjugated]);


  const saveMut = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Informe o nome do produto");
      if (!sector) throw new Error("Selecione o tipo");
      if (!brandId) throw new Error("Selecione a marca");
      let finalModelId: string | null = null;
      if (singleModel) finalModelId = singleModel.id;
      else if (modelsForBrand.length > 1) {
        if (!modelId) throw new Error("Selecione o modelo");
        finalModelId = modelId;
      }
      if (manufacturerUrl.trim() && !urlValid) throw new Error("Link do fabricante precisa começar com http:// ou https://");

      const payload: any = {
        name: name.trim(),
        label_name: labelName.trim() || null,
        secondary_name: hasSecondary && secondaryName.trim() ? secondaryName.trim() : null,
        sector,
        brand_id: brandId,
        model_id: finalModelId,
        photo_url: photoUrl.trim() || null,
        manufacturer_code: manufacturerCode.trim() || null,
        manufacturer_url: manufacturerUrl.trim() || null,
        notes: notes.trim() || null,
        electric: null,
        voltage: null,
        load_type: null,
        selection_system_id: null,
        is_conjugated: false,
        length_cm: null,
        width_cm: null,
        tem_guias: null,
        tem_engraxamento: false,
        cardio_tipo: null,
        estacoes: Math.max(1, Math.min(6, estacoes || 1)),
        estacoes_labels: null as string[] | null,
      };
      {
        const n = Math.max(1, Math.min(6, estacoes || 1));
        if (n > 1) {
          const labels = Array.from({ length: n }, (_, i) => {
            const raw = (estacoesLabels[i] ?? "").trim();
            return raw || defaultLabelsFor(n)[i];
          });
          payload.estacoes_labels = labels;
        }
      }
      const parseDim = (s: string, label: string): number | null => {
        const t = s.trim().replace(",", ".");
        if (!t) return null;
        const n = Number(t);
        if (!Number.isFinite(n)) throw new Error(`${label}: valor inválido`);
        if (n < 10 || n > 900) throw new Error(`${label}: use valor entre 10 e 900 cm`);
        return Math.round(n * 100) / 100;
      };
      payload.length_cm = parseDim(lengthCm, "Comprimento");
      payload.width_cm = parseDim(widthCm, "Largura");
      {
        const t = heightCm.trim().replace(",", ".");
        const n = t ? Number(t) : null;
        if (n != null && (!Number.isFinite(n) || n < 10 || n > 599)) throw new Error("Altura: use valor entre 10 e 599 cm");
        payload.height_cm = n != null ? Math.round(n * 100) / 100 : null;
      }
      payload.model_3d_url = model3dUrl.trim() || null;
      payload.model_3d_source = payload.model_3d_url ? (model3dSource || null) : null;
      if (sector === "cardio") {
        if (!electric) throw new Error("Informe se é elétrico");
        payload.electric = electric === "sim";
        if (electric === "sim") {
          if (!voltage) throw new Error("Selecione a voltagem");
          payload.voltage = voltage;
        }
        if (!cardioTipo) throw new Error("Selecione o tipo de cardio");
        payload.cardio_tipo = cardioTipo;
      } else if (sector === "musculacao") {
        if (!loadType) throw new Error("Selecione a carga");
        if (selectedMgIds.length === 0) throw new Error("Selecione ao menos um agrupamento muscular");
        payload.load_type = loadType;
        if (loadType === "bateria" || loadType === "bateria_anilheiro") {
          payload.selection_system_id = selectionSystemId || null;
        }
        payload.is_conjugated = (selectedMgIds.length >= 2 || multiSelected) && isConjugated;
        // Manutenção: bateria implica guias=true; anilheiro pergunta; motor eletrônico não tem guias.
        if (loadType === "anilheiro") {
          payload.tem_guias = temGuias;
        } else if (loadType === "motor_eletronico") {
          payload.tem_guias = false;
        } else {
          payload.tem_guias = true;
        }
      }

      let productId: string;
      if (editing) {
        const { error } = await (supabase as any)
          .from("care_products").update(payload).eq("id", editing.id);
        if (error) throw new Error(error.message);
        productId = editing.id;
      } else {
        if (mode === "proposal") {
          const { data: uData } = await getLocalUser();
          payload.approved_at = null;
          payload.proposed_by = uData.user?.id ?? null;
          payload.proposed_at = new Date().toISOString();
        } else {
          payload.approved_at = new Date().toISOString();
        }
        const { data: inserted, error } = await (supabase as any)
          .from("care_products").insert(payload).select("id").single();
        if (error) throw new Error(error.message);
        productId = inserted.id;
        if (mode === "proposal") {
          const admins = await fetchAppAdmins();
          void notify(admins, {
            type: "product_pending_approval",
            title: `Produto aguardando aprovação — ${payload.name ?? "novo produto"}`,
            body: null,
          });
        }
      }

      // Reconcile muscle group junction (only relevant for musculacao)
      if (sector === "musculacao") {
        const prev = new Set(editing ? editingMgIds : []);
        const next = new Set(selectedMgIds);
        const toAdd = [...next].filter((id) => !prev.has(id));
        const toRemove = [...prev].filter((id) => !next.has(id));
        if (toRemove.length > 0) {
          const { error: eDel } = await (supabase as any)
            .from("care_product_muscle_groups")
            .delete()
            .eq("product_id", productId)
            .in("muscle_group_id", toRemove);
          if (eDel) throw new Error(eDel.message);
        }
        if (toAdd.length > 0) {
          const rows = toAdd.map((mg) => ({ product_id: productId, muscle_group_id: mg }));
          const { error: eIns } = await (supabase as any)
            .from("care_product_muscle_groups").insert(rows);
          if (eIns) throw new Error(eIns.message);
        }
      } else if (editing && editingMgIds.length > 0) {
        // sector changed away from musculacao — clear any leftover mg links
        await (supabase as any)
          .from("care_product_muscle_groups").delete().eq("product_id", productId);
      }
    },
    onSuccess: () => {
      toast.success(
        editing
          ? "Produto atualizado"
          : mode === "proposal"
          ? "Produto enviado para aprovação do admin"
          : "Produto cadastrado",
      );
      reset();
      onSaved();
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });

  const onSectorChange = (v: Sector) => {
    setSector(v);
    setBrandId(""); setModelId("");
    setElectric(""); setVoltage(""); setLoadType(""); setSelectedMgIds([]);
    setSelectionSystemId(""); setIsConjugated(false);
    setTemGuias(null); setCardioTipo("");
  };
  const onBrandChange = (v: string) => {
    if (v === "__add__") { setAddBrandOpen(true); return; }
    setBrandId(v); setModelId("");
    setSelectionSystemId(""); // re-apply brand default via effect
  };
  const onModelChange = (v: string) => {
    if (v === "__add__") { setAddModelOpen(true); return; }
    setModelId(v);
  };
  const toggleMg = (id: string) => {
    setSelectedMgIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (photoUrl || uploadingPhoto) return;
    if (e.dataTransfer.types.includes("Files")) setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (photoUrl || uploadingPhoto) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Solte apenas arquivos de imagem");
      return;
    }
    onPickPhoto(file);
  };
  const onPickModel3d = async (file: File) => {
    setUploadingModel(true);
    try {
      const { data: userData } = await getLocalUser();
      if (!userData?.user) throw new Error("Você precisa estar autenticado para enviar o modelo 3D.");
      const path = await enviarModelo3d(file, userData.user.id);
      setModel3dUrl(path);
      setMedida3d(null);
      setHeightCm("");
      if (!model3dSource) setModel3dSource("oficial");
      setAbaMidia("3d");
      toast.success("Modelo 3D enviado — salve o produto para gravar");
    } catch (e: any) {
      console.error("[care] upload modelo 3D falhou:", e);
      toast.error(e?.message ?? "Erro no upload do modelo 3D");
    } finally {
      setUploadingModel(false);
    }
  };
  // Altura vazia: preenche com a do 3D assim que o visualizador mede o arquivo.
  useEffect(() => {
    if (medida3d && !heightCm.trim()) setHeightCm(String(Math.round(medida3d.y * 100)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medida3d]);
  const difFootprint = diferencaFootprintCm(
    lengthCm.trim() ? Number(lengthCm.replace(",", ".")) : null,
    widthCm.trim() ? Number(widthCm.replace(",", ".")) : null,
    medida3d,
  );

  const onPickPhoto = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Imagem muito grande (máx. 8MB)");
      return;
    }
    setUploadingPhoto(true);
    try {
      const { data: userData } = await getLocalUser();
      if (!userData?.user) throw new Error("Você precisa estar autenticado para enviar foto.");

      const extRaw = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const ext = extRaw || (file.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `products/${userData.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("care-photos").upload(path, file, {
        cacheControl: "3600", upsert: false, contentType: file.type || `image/${ext}`,
      });
      if (upErr) throw new Error(`Upload: ${upErr.message}`);
      setPhotoUrl(path);
      toast.success("Foto enviada");
    } catch (e: any) {
      console.error("[care] upload foto falhou:", e);
      toast.error(e?.message ?? "Erro no upload da foto");
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Colar imagem (Ctrl/Cmd+V) enquanto o dialog está aberto
  useEffect(() => {
    if (!open) return;
    const handler = (e: ClipboardEvent) => {
      if (uploadingPhoto) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      // Ignora colagem em campos de texto (não sequestra o paste do usuário)
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) {
        // exceto se o alvo for a área de foto (marcada com data-photo-drop)
        if (!target?.closest?.("[data-photo-drop]")) return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const it of Array.from(items)) {
        if (it.kind === "file" && it.type.startsWith("image/")) {
          const file = it.getAsFile();
          if (file) {
            e.preventDefault();
            onPickPhoto(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", handler);
    return () => window.removeEventListener("paste", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, uploadingPhoto]);

  // Duplicate detector (strong: brand+model+manufacturer_code; weak: brand+name/secondary)
  const duplicate = useMemo(() => {
    const excludeId = editing?.id;
    const norm = (s: string) =>
      s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const nName = norm(name);
    const nSec = norm(secondaryName);
    const nCode = norm(manufacturerCode);
    let strong: Product | null = null;
    let weak: Product | null = null;
    for (const p of existingProducts) {
      if (excludeId && p.id === excludeId) continue;
      if (!p.brand_id || p.brand_id !== brandId) continue;
      const pName = norm(p.name ?? "");
      const pSec = norm(p.secondary_name ?? "");
      const pCode = norm(p.manufacturer_code ?? "");
      if (!strong && p.model_id && modelId && p.model_id === modelId && nCode && pCode && nCode === pCode) {
        strong = p;
      }
      if (!weak) {
        const nameHit =
          (nName && (pName === nName || pSec === nName)) ||
          (nSec && (pName === nSec || pSec === nSec));
        if (nameHit) weak = p;
      }
    }
    if (strong) weak = null;
    return { strong, weak };
  }, [existingProducts, editing?.id, name, secondaryName, manufacturerCode, brandId, modelId]);

  const duplicateBrandName = duplicate.strong || duplicate.weak
    ? brands.find((b) => b.id === (duplicate.strong ?? duplicate.weak)!.brand_id)?.name ?? ""
    : "";
  const duplicateModelName = duplicate.strong || duplicate.weak
    ? models.find((m) => m.id === (duplicate.strong ?? duplicate.weak)!.model_id)?.name ?? ""
    : "";

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar produto" : mode === "proposal" ? "Propor produto novo" : "Novo produto"}
            </DialogTitle>
          </DialogHeader>

          {duplicate.strong && (
            <div className="rounded-lg border border-warning/60 bg-warning/10 p-3 flex items-start gap-2 text-sm">
              <AlertTriangle className="size-4 text-warning mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-warning">
                  Já existe no catálogo: {duplicate.strong.name}
                  {duplicateBrandName ? ` (${duplicateBrandName}${duplicateModelName ? `·${duplicateModelName}` : ""})` : ""}
                </div>
                <div className="text-xs text-muted-foreground">Mesma marca, modelo e código do fabricante.</div>
              </div>
              {onUseExisting && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-warning/60"
                  onClick={() => { onUseExisting(duplicate.strong!); onOpenChange(false); }}
                >
                  <Check className="size-4 mr-1.5" /> Usar o existente
                </Button>
              )}
            </div>
          )}
          {!duplicate.strong && duplicate.weak && (
            <div className="rounded-lg border border-warning/40 bg-warning/5 p-2.5 flex items-start gap-2 text-xs">
              <AlertTriangle className="size-3.5 text-warning mt-0.5 shrink-0" />
              <div className="min-w-0">
                Parece que já existe: <span className="font-semibold">{duplicate.weak.name}</span>
                {duplicateBrandName ? ` (${duplicateBrandName}${duplicateModelName ? `·${duplicateModelName}` : ""})` : ""}. Confira antes de cadastrar.
              </div>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
            {/* ============ LEFT COLUMN — main fields ============ */}
            <div className="space-y-4 min-w-0">
              <div className="space-y-1.5">
                <Label>Nome do produto</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Leg Press"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Nome na etiqueta</Label>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Opcional. Preencha só quando o nome do produto não couber na etiqueta — o aviso abaixo diz se cabe.
                </p>
                <Input
                  value={labelName}
                  maxLength={40}
                  onChange={(e) => setLabelName(e.target.value)}
                  placeholder={name || "Ex.: Elev. Pélvica"}
                />
                <LabelNamePreview text={labelName.trim() || name} inherited={!labelName.trim()} />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <Checkbox
                    checked={hasSecondary}
                    onCheckedChange={(v) => {
                      const on = v === true;
                      setHasSecondary(on);
                      if (!on) setSecondaryName("");
                    }}
                  />
                  <span>Nome secundário <span className="text-muted-foreground font-normal">(opcional)</span></span>
                </label>
                {hasSecondary && (
                  <div className="space-y-1.5">
                    <Input
                      autoFocus
                      value={secondaryName}
                      onChange={(e) => setSecondaryName(e.target.value)}
                      placeholder="Ex.: Chest Press"
                    />
                    {secondaryName.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          const prevPrimary = name;
                          setName(secondaryName);
                          setSecondaryName(prevPrimary);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary transition"
                      >
                        <ArrowLeftRight className="size-3.5" />
                        Trocar nomes
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <Select value={sector} onValueChange={(v) => onSectorChange(v as Sector)}>
                  <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                  <SelectContent>
                    {SECTORS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {sector && (
                <div className="space-y-1.5">
                  <Label>Marca</Label>
                  <Select value={brandId} onValueChange={onBrandChange}>
                    <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                    <SelectContent>
                      {brandsBySector.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                      <SelectItem value="__add__" className="font-semibold" style={{ color: CARE_TXT }}>
                        + adicionar marca…
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {brandId && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Modelo</Label>
                    <button
                      type="button"
                      onClick={() => setAddModelOpen(true)}
                      className="text-xs underline font-semibold"
                      style={{ color: CARE_TXT }}
                    >+ adicionar modelo</button>
                  </div>
                  {modelsForBrand.length >= 2 ? (
                    <Select value={modelId} onValueChange={onModelChange}>
                      <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                      <SelectContent>
                        {modelsForBrand.map((m) => (
                          <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : singleModel ? (
                    <div className="text-xs text-muted-foreground">
                      Modelo: <span className="font-medium text-foreground">{singleModel.name}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">Nenhum modelo cadastrado para esta marca.</div>
                  )}
                </div>
              )}

              {/* Conditional fields */}
              {sector === "cardio" && (
                <div className="space-y-3 rounded-lg border border-border p-3">
                  <div className="space-y-1.5">
                    <Label>Elétrico?</Label>
                    <RadioGroup
                      value={electric}
                      onValueChange={(v) => { setElectric(v as any); if (v === "nao") setVoltage(""); }}
                      className="flex gap-4"
                    >
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <RadioGroupItem value="sim" /> Sim
                      </label>
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <RadioGroupItem value="nao" /> Não
                      </label>
                    </RadioGroup>
                  </div>
                  {electric === "sim" && (
                    <div className="space-y-1.5">
                      <Label>Voltagem</Label>
                      <Select value={voltage} onValueChange={(v) => setVoltage(v as Voltage)}>
                        <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="110">110V</SelectItem>
                          <SelectItem value="220">220V</SelectItem>
                          <SelectItem value="bivolt">Bivolt</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              {sector === "musculacao" && (
                <>
                  <div className="space-y-1.5">
                    <Label>Carga</Label>
                    <Select value={loadType} onValueChange={(v) => setLoadType(v as LoadType)}>
                      <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bateria">Bateria de peso</SelectItem>
                        <SelectItem value="anilheiro">Anilheiro</SelectItem>
                        <SelectItem value="bateria_anilheiro">Bateria de peso e anilheiro</SelectItem>
                        <SelectItem value="motor_eletronico">Motor eletrônico</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {(loadType === "bateria" || loadType === "bateria_anilheiro") && (() => {
                    const brand = brands.find((b) => b.id === brandId);
                    const brandDefaultId = brand?.default_selection_system_id ?? null;
                    if (brandDefaultId) {
                      const sys = selectionSystems.find((s) => s.id === brandDefaultId);
                      return (
                        <div className="space-y-1.5">
                          <Label>Sistema de seleção</Label>
                          <div
                            className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                            style={{ background: "color-mix(in srgb, var(--chart-5) 8%, transparent)", borderColor: "color-mix(in srgb, var(--chart-5) 27%, transparent)", color: ROXO }}
                          >
                            <Lock className="size-4 shrink-0" />
                            <span className="font-semibold">Sistema de seleção: {sys?.name ?? "—"}</span>
                            <span className="text-xs opacity-80 ml-auto">padrão {brand?.name}</span>
                          </div>
                        </div>
                      );
                    }
                    const allowedSystems = selectionSystems.filter(
                      (s) => !s.exclusive_brand_id || s.exclusive_brand_id === brandId,
                    );
                    if (allowedSystems.length <= 1) {
                      const only = allowedSystems[0];
                      const resolvedName = only?.name ?? "Pino seletor";
                      // Pino seletor padrão é implicitamente salvo; não exibe o campo
                      if (resolvedName === "Pino seletor") return null;
                      return (
                        <div className="space-y-1.5">
                          <Label>Sistema de seleção</Label>
                          <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">{resolvedName}</span>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-1.5">
                        <Label>Sistema de seleção</Label>
                        <Select value={selectionSystemId} onValueChange={setSelectionSystemId}>
                          <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                          <SelectContent>
                            {allowedSystems.map((s) => (
                              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-[11px] text-muted-foreground">
                          Padrão: Pino seletor. Ajuste se necessário.
                        </p>
                      </div>
                    );
                  })()}

                  <div className="space-y-3 rounded-lg border border-border p-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label>Agrupamento muscular <span className="text-muted-foreground font-normal">(um ou mais)</span></Label>
                        <button
                          type="button"
                          onClick={() => setAddMgOpen(true)}
                          className="text-xs font-semibold underline"
                          style={{ color: CARE_TXT }}
                        >+ adicionar</button>
                      </div>
                      {muscleGroups.length > 0 && (
                        <div className="relative">
                          <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                          <Input
                            value={mgSearch}
                            onChange={(e) => setMgSearch(e.target.value)}
                            placeholder="Buscar agrupamento…"
                            className="h-8 pl-7 text-xs"
                          />
                        </div>
                      )}
                      <div className="space-y-2">
                        {(() => {
                          const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
                          const q = norm(mgSearch.trim());
                          const topLevel = muscleGroups.filter((g) => !g.parent_id);
                          const childrenByParent: Record<string, MuscleGroup[]> = {};
                          for (const g of muscleGroups) {
                            if (g.parent_id) (childrenByParent[g.parent_id] ??= []).push(g);
                          }
                          const matchName = (g: MuscleGroup) => !q || norm(g.name).includes(q);
                          const Chip = ({ g }: { g: MuscleGroup }) => {
                            const active = selectedMgIds.includes(g.id);
                            return (
                              <button
                                type="button"
                                onClick={() => toggleMg(g.id)}
                                className={cn(
                                  "text-xs px-2.5 py-1 rounded-full border transition",
                                  active
                                    ? "text-primary-foreground font-semibold border-transparent"
                                    : "text-foreground border-border hover:bg-muted",
                                )}
                                style={active ? { background: CARE } : undefined}
                              >
                                {active && <Check className="inline size-3 mr-1" />}
                                {g.name}
                              </button>
                            );
                          };
                          const rows = topLevel
                            .filter((tl) => {
                              const kids = childrenByParent[tl.id] ?? [];
                              const kidsHit = kids.some((c) => matchName(c) || selectedMgIds.includes(c.id));
                              return matchName(tl) || selectedMgIds.includes(tl.id) || kidsHit;
                            })
                            .map((tl) => {
                              const kids = childrenByParent[tl.id] ?? [];
                              const showKids =
                                kids.length > 0 &&
                                (selectedMgIds.includes(tl.id) || kids.some((c) => selectedMgIds.includes(c.id) || (q && matchName(c))));
                              const visibleKids = kids.filter((c) => matchName(c) || selectedMgIds.includes(c.id));
                              return (
                                <div key={tl.id} className="w-full">
                                  <Chip g={tl} />
                                  {showKids && visibleKids.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mt-1.5 ml-2 pl-3 border-l-2 border-border">
                                      {visibleKids.map((c) => <Chip key={c.id} g={c} />)}
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          if (muscleGroups.length === 0) {
                            return <div className="text-xs text-muted-foreground">Nenhum grupo cadastrado.</div>;
                          }
                          if (rows.length === 0) {
                            return <div className="text-xs text-muted-foreground">Nenhum agrupamento encontrado.</div>;
                          }
                          return <div className="flex flex-wrap gap-1.5">{rows}</div>;
                        })()}
                      </div>
                    </div>
                    {(selectedMgIds.length >= 2 || multiSelected) && (
                      <label className="flex items-center gap-2 text-sm cursor-pointer select-none pt-1">
                        <Checkbox
                          checked={isConjugated}
                          onCheckedChange={(v) => setIsConjugated(v === true)}
                        />
                        <span>Essa máquina é conjugada?</span>
                      </label>
                    )}
                  </div>
                </>
              )}

              {sector === "peso_livre" && (
                <div className="space-y-1.5">
                  <Label>Observações</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex.: bancos, racks, hack, suportes, barras, halteres, anilhas…"
                    rows={2}
                  />
                </div>
              )}

              {sector && (
                <div className="space-y-1.5 rounded-lg border border-border p-3">
                  <Label>Dimensões <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <Input
                        inputMode="decimal"
                        value={lengthCm}
                        onChange={(e) => setLengthCm(e.target.value)}
                        placeholder="Comprimento (cm)"
                      />
                    </div>
                    <span className="text-muted-foreground text-sm">×</span>
                    <div className="flex-1">
                      <Input
                        inputMode="decimal"
                        value={widthCm}
                        onChange={(e) => setWidthCm(e.target.value)}
                        placeholder="Largura (cm)"
                      />
                    </div>
                    <span className="text-muted-foreground text-sm">×</span>
                    <div className="flex-1">
                      <Input
                        inputMode="decimal"
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        placeholder="Altura (cm)"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Comprimento × largura × altura, da ficha do fabricante ou do modelo 3D. Preenche aos poucos, conforme localizar.
                  </p>
                  {medida3d && difFootprint != null && (
                    <div
                      className={cn(
                        "rounded-lg border p-2.5 text-xs flex items-start gap-2",
                        difFootprint > TOLERANCIA_FOOTPRINT_CM ? "border-warning/60 bg-warning/10" : "border-border bg-muted/30",
                      )}
                    >
                      {difFootprint > TOLERANCIA_FOOTPRINT_CM ? (
                        <AlertTriangle className="size-4 text-warning mt-0.5 shrink-0" />
                      ) : (
                        <Check className="size-4 mt-0.5 shrink-0" style={{ color: "var(--positive)" }} />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">
                          {difFootprint > TOLERANCIA_FOOTPRINT_CM
                            ? `O 3D difere ${Math.round(difFootprint)} cm do cadastro`
                            : `O 3D bate com o cadastro (até ${TOLERANCIA_FOOTPRINT_CM} cm)`}
                        </div>
                        <div className="text-muted-foreground font-mono tabular-nums text-[11px]">
                          3D {Math.round(medida3d.z * 100)} × {Math.round(medida3d.x * 100)} × {Math.round(medida3d.y * 100)} cm
                        </div>
                        {difFootprint > TOLERANCIA_FOOTPRINT_CM && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => {
                                setLengthCm(String(Math.round(medida3d.z * 100)));
                                setWidthCm(String(Math.round(medida3d.x * 100)));
                              }}
                            >
                              Usar medidas do 3D
                            </Button>
                            <span className="text-[11px] text-muted-foreground">
                              ou manter — p.ex. o cadastro mede a máquina aberta, em uso
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {sector && (() => {
                const showPreventiva =
                  (sector === "musculacao" && !!loadType) ||
                  (sector === "cardio" && cardioTipo === "esteira");
                const isBateria = loadType === "bateria" || loadType === "bateria_anilheiro";
                const isAnilheiroOnly = loadType === "anilheiro";
                const isAnilheiroCombo = loadType === "bateria_anilheiro";
                const rGuias = rulesByKey["guias"];
                const rPrev = rulesByKey["esteira_preventiva"];
                const rProfunda = rulesByKey["esteira_profunda"];
                const showCardioTipo = sector === "cardio";
                const showCaracteristicasMusc = sector === "musculacao" && !!loadType;
                if (!showCardioTipo && !showCaracteristicasMusc) return null;
                return (
                  <div
                    className="space-y-3 rounded-lg border p-3"
                    style={{ borderColor: `color-mix(in srgb, ${CARE} 33%, transparent)`, background: `color-mix(in srgb, ${CARE} 4%, transparent)` }}
                  >
                    <div className="text-xs font-semibold tracking-wide uppercase" style={{ color: CARE_TXT }}>
                      Manutenção preventiva
                    </div>

                    {showCardioTipo && (
                      <div className="space-y-1.5">
                        <Label>Tipo de cardio</Label>
                        <Select value={cardioTipo} onValueChange={(v) => setCardioTipo(v as CardioTipo)}>
                          <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="esteira">Esteira</SelectItem>
                            <SelectItem value="bike">Bike</SelectItem>
                            <SelectItem value="eliptico">Elíptico</SelectItem>
                            <SelectItem value="escada">Escada</SelectItem>
                          </SelectContent>
                        </Select>
                        {cardioTipo && cardioTipo !== "esteira" && (
                          <p className="text-[11px] text-muted-foreground">
                            Sem rotina preventiva prevista nesta fase para{" "}
                            {cardioTipo === "bike" ? "bikes" : cardioTipo === "escada" ? "escadas" : "elípticos"}.
                          </p>
                        )}
                      </div>
                    )}

                    {showCaracteristicasMusc && (
                      <div className="space-y-2">
                        {isAnilheiroOnly && (
                          <div className="space-y-1.5">
                            <Label>Possui guias?</Label>
                            <RadioGroup
                              value={temGuias === true ? "sim" : temGuias === false ? "nao" : ""}
                              onValueChange={(v) => setTemGuias(v === "sim")}
                              className="flex gap-4"
                            >
                              <label className="flex items-center gap-2 text-sm cursor-pointer">
                                <RadioGroupItem value="sim" /> Sim
                              </label>
                              <label className="flex items-center gap-2 text-sm cursor-pointer">
                                <RadioGroupItem value="nao" /> Não
                              </label>
                            </RadioGroup>
                          </div>
                        )}
                        {isBateria && !isAnilheiroCombo && (
                          <p className="text-[11px] text-muted-foreground">
                            Bateria de peso já implica trilhos com guias — lubrificação incluída.
                          </p>
                        )}
                      </div>
                    )}

                    {showPreventiva && (
                      <div className="space-y-2 rounded-md border border-border/60 bg-background/40 p-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Rotina prevista
                        </div>
                        <ul className="space-y-2 text-xs">
                          {sector === "musculacao" && isBateria && rGuias && (
                            <li className="flex items-start gap-2">
                              <span className="mt-0.5 inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold" style={{ borderColor: `color-mix(in srgb, ${CARE} 53%, transparent)`, color: CARE_TXT }}>incluído</span>
                              <span><strong>{rGuias.nome}</strong> · {rGuias.material} · ideal {rGuias.ideal_days}/limite {rGuias.limite_days} dias</span>
                            </li>
                          )}
                          {sector === "musculacao" && isAnilheiroOnly && temGuias === true && rGuias && (
                            <li className="flex items-start gap-2">
                              <span className="text-foreground/70">•</span>
                              <span><strong>{rGuias.nome}</strong> · {rGuias.material} · ideal {rGuias.ideal_days}/limite {rGuias.limite_days} dias</span>
                            </li>
                          )}
                          {sector === "cardio" && cardioTipo === "esteira" && rPrev && (
                            <li className="space-y-1">
                              <div className="flex items-start gap-2">
                                <span className="text-foreground/70">•</span>
                                <span><strong>{rPrev.nome}</strong> · a cada {rPrev.ideal_days} dias</span>
                              </div>
                              {rPrev.checklist && (
                                <ul className="ml-5 list-disc space-y-0.5 text-[11px] text-muted-foreground">
                                  {rPrev.checklist.map((c) => <li key={c}>{c}</li>)}
                                </ul>
                              )}
                            </li>
                          )}
                          {sector === "cardio" && cardioTipo === "esteira" && rProfunda && (
                            <li className="space-y-1">
                              <div className="flex items-start gap-2">
                                <span className="text-foreground/70">•</span>
                                <span><strong>{rProfunda.nome}</strong> · a cada {Math.round(rProfunda.ideal_days / 30)} meses</span>
                              </div>
                              {rProfunda.checklist && (
                                <ul className="ml-5 list-disc space-y-0.5 text-[11px] text-muted-foreground">
                                  {rProfunda.checklist.map((c) => <li key={c}>{c}</li>)}
                                </ul>
                              )}
                            </li>
                          )}
                          {sector === "musculacao" && !isBateria && !(isAnilheiroOnly && temGuias === true) && (
                            <li className="text-muted-foreground">Nenhuma rotina prevista com as opções atuais.</li>
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })()}

              {sector && (
                <div className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <Label>Estações</Label>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const n = Math.max(1, estacoes - 1);
                          setEstacoes(n);
                          setEstacoesLabels(n <= 1 ? [] : (estacoesLabels.slice(0, n).length === n ? estacoesLabels.slice(0, n) : defaultLabelsFor(n)));
                        }}
                        className="size-7 rounded-md border border-border text-sm hover:border-primary hover:text-primary"
                        disabled={estacoes <= 1}
                      >−</button>
                      <div className="w-8 text-center text-sm font-semibold">{estacoes}</div>
                      <button
                        type="button"
                        onClick={() => {
                          const n = Math.min(6, estacoes + 1);
                          setEstacoes(n);
                          const base = defaultLabelsFor(n);
                          const next = Array.from({ length: n }, (_, i) => estacoesLabels[i] ?? base[i] ?? `Estação ${i + 1}`);
                          setEstacoesLabels(n <= 1 ? [] : next);
                        }}
                        className="size-7 rounded-md border border-border text-sm hover:border-primary hover:text-primary"
                        disabled={estacoes >= 6}
                      >+</button>
                    </div>
                  </div>
                  {estacoes > 1 && (
                    <div className="space-y-1.5">
                      {Array.from({ length: estacoes }).map((_, i) => {
                        const base = defaultLabelsFor(estacoes);
                        return (
                          <Input
                            key={i}
                            value={estacoesLabels[i] ?? base[i] ?? ""}
                            onChange={(e) => {
                              const next = [...estacoesLabels];
                              while (next.length < estacoes) next.push(base[next.length] ?? `Estação ${next.length + 1}`);
                              next[i] = e.target.value;
                              setEstacoesLabels(next.slice(0, estacoes));
                            }}
                            placeholder={base[i] ?? `Estação ${i + 1}`}
                            className="h-8 text-xs"
                          />
                        );
                      })}
                      <p className="text-[11px] text-muted-foreground">
                        Cada estação pode ser interditada separadamente numa ocorrência.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>


            {/* ============ RIGHT COLUMN — support fields ============ */}
            <div className="space-y-4 min-w-0">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label>{abaMidia === "foto" ? "Foto" : "Modelo 3D"}</Label>
                  <div className="inline-flex rounded-md border border-border p-0.5" role="tablist">
                    {([["foto", "Foto"], ["3d", "3D"]] as const).map(([k, t]) => (
                      <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={abaMidia === k}
                        onClick={() => setAbaMidia(k)}
                        className={cn(
                          "px-2 py-0.5 rounded text-[11px] font-semibold transition inline-flex items-center gap-1",
                          abaMidia === k ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                        )}
                        style={abaMidia === k ? { background: CARE } : undefined}
                      >
                        {k === "3d" && <Box className="size-3" />}
                        {t}
                        {k === "3d" && model3dUrl && abaMidia !== "3d" && <span className="size-1.5 rounded-full" style={{ background: CARE }} />}
                      </button>
                    ))}
                  </div>
                </div>
                {abaMidia === "foto" ? (<>
                <div
                  data-photo-drop
                  tabIndex={0}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={cn(
                    "rounded-lg border overflow-hidden aspect-[4/3] flex items-center justify-center relative transition outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    photoUrl ? "bg-muted/70 border-border" : "bg-muted/50 border-border cursor-pointer",
                    isDragging && !photoUrl && "border-primary bg-primary/10",
                  )}
                  title="Arraste, clique em Enviar foto ou cole (Ctrl/Cmd+V) uma imagem"
                >
                
                  {photoUrl ? (
                    <>
                      <CarePhoto src={photoUrl} alt="prévia" className="w-full h-full object-contain" />
                      <button
                        type="button"
                        onClick={() => setPhotoUrl("")}
                        className="absolute top-1.5 right-1.5 size-7 rounded-md bg-background/90 border border-border hover:bg-destructive hover:text-destructive-foreground hover:border-destructive flex items-center justify-center shadow-sm"
                        title="Remover foto"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-muted-foreground/60">
                      <ImageIcon className="size-10" />
                      <span className="text-xs text-center px-3">
                        {isDragging ? "Solte a imagem aqui" : "Arraste uma imagem ou escolha abaixo"}
                      </span>
                    </div>
                  )}
                </div>
                <label
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 w-full rounded-md border border-border px-3 py-2 text-sm font-medium cursor-pointer transition",
                    "hover:border-primary hover:text-primary",
                    uploadingPhoto && "opacity-60 pointer-events-none",
                  )}
                >
                  {uploadingPhoto ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  <span>{photoUrl ? "Trocar foto" : "Enviar foto"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onPickPhoto(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                {!showUrlInput ? (
                  <button
                    type="button"
                    onClick={() => setShowUrlInput(true)}
                    className="inline-flex items-center gap-1 text-xs underline font-semibold"
                    style={{ color: CARE_TXT }}
                  >
                    <Link2 className="size-3" /> ou colar URL
                  </button>
                ) : (
                  <Input
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://…"
                    className="text-xs"
                  />
                )}
                </>) : (<>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!uploadingModel && e.dataTransfer.types.includes("Files")) setIsDragging(true);
                  }}
                  onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f && !uploadingModel) onPickModel3d(f);
                  }}
                  className={cn(
                    "rounded-lg border overflow-hidden aspect-[4/3] flex items-center justify-center relative transition bg-muted/50 border-border",
                    isDragging && "border-primary bg-primary/10",
                  )}
                >
                  {uploadingModel ? (
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Loader2 className="size-6 animate-spin" />
                      <span className="text-xs">Enviando o modelo…</span>
                    </div>
                  ) : model3dUrl ? (
                    <>
                      {model3dSrc ? (
                        <Suspense fallback={<Loader2 className="size-6 animate-spin text-muted-foreground" />}>
                          <Modelo3DViewer url={model3dSrc} aoMedir={aoMedir3d} />
                        </Suspense>
                      ) : (
                        <Loader2 className="size-6 animate-spin text-muted-foreground" />
                      )}
                      <button
                        type="button"
                        onClick={() => { setModel3dUrl(""); setModel3dSource(""); setMedida3d(null); }}
                        className="absolute top-1.5 right-1.5 size-7 rounded-md bg-background/90 border border-border hover:bg-destructive hover:text-destructive-foreground hover:border-destructive flex items-center justify-center shadow-sm"
                        title="Remover modelo 3D"
                      >
                        <X className="size-3.5" />
                      </button>
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground pointer-events-none">
                        arraste para girar · role para aproximar
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-muted-foreground/60">
                      <Box className="size-10" />
                      <span className="text-xs text-center px-3">
                        {isDragging ? "Solte o arquivo .glb aqui" : "Sem modelo 3D. Arraste um .glb ou escolha abaixo"}
                      </span>
                    </div>
                  )}
                </div>
                <label
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 w-full rounded-md border border-border px-3 py-2 text-sm font-medium cursor-pointer transition",
                    "hover:border-primary hover:text-primary",
                    uploadingModel && "opacity-60 pointer-events-none",
                  )}
                >
                  {uploadingModel ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  <span>{model3dUrl ? "Trocar modelo 3D" : "Enviar modelo 3D (.glb)"}</span>
                  <input
                    type="file"
                    accept=".glb,.gltf,model/gltf-binary"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onPickModel3d(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                {model3dUrl && (
                  <div className="rounded-lg border border-border p-2.5 space-y-2">
                    {medida3d && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Arquivo</span>
                        <span className="text-[11px] font-mono tabular-nums">{(medida3d.tri / 1000).toFixed(0)} mil triângulos</span>
                      </div>
                    )}
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Origem</span>
                      <Select value={model3dSource || undefined} onValueChange={(v) => setModel3dSource(v as OrigemModelo3d)}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="De onde veio o 3D?" />
                        </SelectTrigger>
                        <SelectContent>
                          {ORIGENS_MODELO_3D.map((o) => (
                            <SelectItem key={o.k} value={o.k} className="text-xs">{o.t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {model3dSource && (
                        <p className="text-[11px] text-muted-foreground">{ORIGENS_MODELO_3D.find((o) => o.k === model3dSource)?.d}</p>
                      )}
                    </div>
                    {model3dSrc && (
                      <a
                        href={model3dSrc}
                        download
                        className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] hover:bg-muted transition w-fit"
                      >
                        <ExternalLink className="size-3" /> baixar .glb
                      </a>
                    )}
                  </div>
                )}
                </>)}
              </div>

              <div className="space-y-1.5">
                <Label>Código do fabricante <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                <Input
                  value={manufacturerCode}
                  onChange={(e) => setManufacturerCode(e.target.value)}
                  placeholder="Ex.: LP-450"
                />
                <p className="text-[11px] text-muted-foreground">Preenche aos poucos, conforme localizar.</p>
              </div>

              <div className="space-y-1.5">
                <Label>Link do fabricante <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                <Input
                  type="url"
                  value={manufacturerUrl}
                  onChange={(e) => setManufacturerUrl(e.target.value)}
                  placeholder="https://…"
                  className={cn(!urlValid && manufacturerUrl.trim() && "border-destructive focus-visible:ring-destructive")}
                />
                {!urlValid && manufacturerUrl.trim() ? (
                  <p className="text-[11px] text-destructive">Informe uma URL completa começando com http:// ou https://</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">Página oficial do produto — specs, manual, peças.</p>
                )}
                {urlDomain && (
                  <a
                    href={manufacturerUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] hover:bg-muted transition w-fit"
                  >
                    <ExternalLink className="size-3" />
                    {urlDomain} — abrir e testar
                  </a>
                )}
              </div>

              <FootprintPreview lengthCm={lengthCm} widthCm={widthCm} medida3d={model3dUrl ? medida3d : null} />
            </div>
          </div>


          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button
              disabled={saveMut.isPending}
              onClick={() => saveMut.mutate()}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              {saveMut.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              {editing ? "Salvar alterações" : "Salvar produto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddBrandDialog
        open={addBrandOpen}
        onOpenChange={setAddBrandOpen}
        sector={sector || null}
        onCreated={async (b) => {
          await qc.invalidateQueries({ queryKey: ["care", "brands"] });
          setBrandId(b.id);
          setModelId("");
        }}
      />
      <AddModelDialog
        open={addModelOpen}
        onOpenChange={setAddModelOpen}
        brandId={brandId || null}
        onCreated={async (m) => {
          await qc.invalidateQueries({ queryKey: ["care", "models"] });
          setModelId(m.id);
        }}
      />
      <AddMuscleGroupDialog
        open={addMgOpen}
        onOpenChange={setAddMgOpen}
        allGroups={muscleGroups}
        onCreated={async (g) => {
          await qc.invalidateQueries({ queryKey: ["care", "muscle_groups"] });
          setSelectedMgIds((prev) => prev.includes(g.id) ? prev : [...prev, g.id]);
        }}
      />
    </>
  );
}

function AddBrandDialog({
  open, onOpenChange, sector, onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  sector: Sector | null;
  onCreated: (b: Brand) => void;
}) {
  const [name, setName] = useState("");
  const mut = useMutation({
    mutationFn: async () => {
      if (!sector) throw new Error("Selecione o tipo primeiro");
      if (!name.trim()) throw new Error("Informe o nome da marca");
      const { data, error } = await (supabase as any)
        .from("care_brands")
        .insert({ name: name.trim(), sector })
        .select("id, name, sector")
        .single();
      if (error) {
        if (error.code === "23505" || /care_brands_sector_name_key|duplicate/i.test(error.message)) {
          throw new Error(`Já existe uma marca "${name.trim()}" em ${sector ? sectorLabel(sector).toLowerCase() : "este setor"}.`);
        }
        throw new Error(error.message);
      }
      return data as Brand;
    },
    onSuccess: (b) => { toast.success("Marca adicionada"); onCreated(b); setName(""); onOpenChange(false); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setName(""); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Nova marca</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Setor</Label>
            <Select value={sector ?? ""} disabled>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                {SECTORS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Precor" autoFocus />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            disabled={mut.isPending}
            onClick={() => mut.mutate()}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {mut.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
            Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddModelDialog({
  open, onOpenChange, brandId, onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  brandId: string | null;
  onCreated: (m: Model) => void;
}) {
  const [name, setName] = useState("");
  const mut = useMutation({
    mutationFn: async () => {
      if (!brandId) throw new Error("Selecione a marca primeiro");
      if (!name.trim()) throw new Error("Informe o nome do modelo");
      const { data, error } = await (supabase as any)
        .from("care_models")
        .insert({ brand_id: brandId, name: name.trim() })
        .select("id, brand_id, name")
        .single();
      if (error) throw new Error(error.message);
      return data as Model;
    },
    onSuccess: (m) => { toast.success("Modelo adicionado"); onCreated(m); setName(""); onOpenChange(false); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setName(""); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Novo modelo</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Axiom" autoFocus />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            disabled={mut.isPending}
            onClick={() => mut.mutate()}
            className={cn("text-primary-foreground font-semibold")}
            style={{ background: CARE }}
          >
            {mut.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
            Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddMuscleGroupDialog({
  open, onOpenChange, onCreated, allGroups,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (g: MuscleGroup) => void;
  allGroups: MuscleGroup[];
}) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState<string>("__none__");
  const topLevel = allGroups.filter((g) => !g.parent_id);
  const mut = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Informe o nome do grupo");
      const { data, error } = await (supabase as any)
        .from("care_muscle_groups")
        .insert({ name: name.trim(), parent_id: parentId === "__none__" ? null : parentId })
        .select("id, name, parent_id")
        .single();
      if (error) throw new Error(error.message);
      return data as MuscleGroup;
    },
    onSuccess: (g) => { toast.success("Grupo adicionado"); onCreated(g); setName(""); setParentId("__none__"); onOpenChange(false); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setName(""); setParentId("__none__"); } }}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Novo agrupamento muscular</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Trapézio" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Pai <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Select value={parentId} onValueChange={setParentId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">— nenhum (top-level) —</SelectItem>
                {topLevel.map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            disabled={mut.isPending}
            onClick={() => mut.mutate()}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {mut.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
            Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============ Manage base data (brands / models / muscle groups) ============

type Tab = "brands" | "models" | "mgs" | "systems" | "loads";

function ManageDialog({
  open, onOpenChange, brands, models, muscleGroups, selectionSystems, loadMaintenance,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  brands: Brand[];
  models: Model[];
  muscleGroups: MuscleGroup[];
  selectionSystems: SelectionSystem[];
  loadMaintenance: LoadMaintenance[];
}) {
  const [tab, setTab] = useState<Tab>("brands");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cadastros base</DialogTitle>
        </DialogHeader>

        <div className="flex gap-1 border-b border-border mb-4 flex-wrap">
          {([
            ["brands", "Marcas"],
            ["models", "Modelos"],
            ["mgs", "Agrupamentos"],
            ["systems", "Sistemas de seleção"],
            ["loads", "Cargas"],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={cn(
                "px-3 py-2 text-sm font-semibold border-b-2 -mb-px transition",
                tab === k
                  ? "border-current"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
              style={tab === k ? { color: CARE_TXT } : undefined}
            >{label}</button>
          ))}
        </div>

        {tab === "brands" && <ManageBrands brands={brands} selectionSystems={selectionSystems} />}
        {tab === "models" && <ManageModels brands={brands} models={models} />}
        {tab === "mgs" && <ManageMuscleGroups items={muscleGroups} />}
        {tab === "systems" && <ManageSelectionSystems items={selectionSystems} />}
        {tab === "loads" && <ManageLoadMaintenance items={loadMaintenance} />}
      </DialogContent>
    </Dialog>
  );
}

function ManageBrands({ brands, selectionSystems }: { brands: Brand[]; selectionSystems: SelectionSystem[] }) {
  const qc = useQueryClient();
  const [newName, setNewName] = useState("");
  const [newSector, setNewSector] = useState<Sector | "">("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  // logo da marca (23/11): um por MARCA, vale para todos os setores
  const [logoDe, setLogoDe] = useState<string | null>(null);
  useLogosMarcas();

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care", "brands"] });

  const addMut = useMutation({
    mutationFn: async () => {
      if (!newSector) throw new Error("Selecione o setor");
      if (!newName.trim()) throw new Error("Informe o nome");
      const { error } = await (supabase as any).from("care_brands")
        .insert({ name: newName.trim(), sector: newSector });
      if (error) {
        if (error.code === "23505" || /care_brands_sector_name_key|duplicate/i.test(error.message)) {
          throw new Error(`Já existe uma marca "${newName.trim()}" em ${newSector ? sectorLabel(newSector as Sector).toLowerCase() : "este setor"}.`);
        }
        throw new Error(error.message);
      }
    },
    onSuccess: () => { toast.success("Marca adicionada"); setNewName(""); setNewSector(""); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const editMut = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await (supabase as any).from("care_brands").update({ name }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Salvo"); setEditing(null); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const setDefaultSysMut = useMutation({
    mutationFn: async ({ id, sysId }: { id: string; sysId: string | null }) => {
      const { error } = await (supabase as any).from("care_brands")
        .update({ default_selection_system_id: sysId }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Sistema padrão atualizado"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("care_brands").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Removida"); invalidate(); qc.invalidateQueries({ queryKey: ["care", "models"] }); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[160px] space-y-1.5">
          <Label>Nome</Label>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nova marca…" />
        </div>
        <div className="w-[160px] space-y-1.5">
          <Label>Setor</Label>
          <Select value={newSector} onValueChange={(v) => setNewSector(v as Sector)}>
            <SelectTrigger><SelectValue placeholder="Setor…" /></SelectTrigger>
            <SelectContent>
              {SECTORS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button
          disabled={addMut.isPending}
          onClick={() => addMut.mutate()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
        ><Plus className="size-4 mr-1" /> Adicionar</Button>
      </div>

      <div className="border border-border rounded-lg divide-y divide-border">
        {brands.length === 0 && <div className="p-4 text-sm text-muted-foreground">Nenhuma marca.</div>}
        {brands.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center gap-2 p-2.5">
            <div className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted font-semibold w-24 text-center">
              {sectorLabel(b.sector)}
            </div>
            {editing === b.id ? (
              <>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1" />
                <Button size="sm" onClick={() => editMut.mutate({ id: b.id, name: editName.trim() })}>
                  <Check className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  <X className="size-4" />
                </Button>
              </>
            ) : (
              <>
                <div className="flex-1 text-sm min-w-[120px]">{b.name}</div>
                {b.sector === "musculacao" && (
                  <div className="w-[180px]">
                    <Select
                      value={b.default_selection_system_id ?? "__none__"}
                      onValueChange={(v) => setDefaultSysMut.mutate({ id: b.id, sysId: v === "__none__" ? null : v })}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Sistema padrão…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">— sem padrão —</SelectItem>
                        {selectionSystems
                          .filter((s) => !s.exclusive_brand_id || s.exclusive_brand_id === b.id)
                          .map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setLogoDe(b.name)}
                  title={temLogo(b.name) ? "Trocar o logo da marca" : "Cadastrar o logo da marca"}
                  className="h-8 w-[112px] shrink-0 rounded-md border border-border hover:border-foreground/40 transition flex items-center justify-center px-2"
                >
                  {temLogo(b.name) ? (
                    <LogoMarca marca={b.name} espaco={{ area: 700, larguraMax: 92, alturaMax: 18 }} />
                  ) : (
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <ImageIcon className="size-3.5" /> Logo
                    </span>
                  )}
                </button>
                <Button size="sm" variant="ghost" onClick={() => { setEditing(b.id); setEditName(b.name); }}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="sm" variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => { if (confirm(`Remover marca "${b.name}"? Modelos e produtos vinculados serão afetados.`)) delMut.mutate(b.id); }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </>
            )}
          </div>
        ))}
      </div>
      {logoDe && (
        <LogoMarcaDialog
          marca={logoDe}
          open={!!logoDe}
          onOpenChange={(v) => { if (!v) setLogoDe(null); }}
        />
      )}
    </div>
  );
}

function ManageSelectionSystems({ items }: { items: SelectionSystem[] }) {
  const qc = useQueryClient();
  const [newName, setNewName] = useState("");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["care", "selection_systems"] });

  const addMut = useMutation({
    mutationFn: async () => {
      if (!newName.trim()) throw new Error("Informe o nome");
      const { error } = await (supabase as any).from("care_selection_systems").insert({ name: newName.trim() });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Sistema adicionado"); setNewName(""); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const updMut = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<SelectionSystem> }) => {
      const { error } = await (supabase as any).from("care_selection_systems").update(patch).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Salvo"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("care_selection_systems").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Removido"); invalidate(); qc.invalidateQueries({ queryKey: ["care", "brands"] }); qc.invalidateQueries({ queryKey: ["care", "products"] }); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[160px] space-y-1.5">
          <Label>Nome</Label>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Novo sistema…" />
        </div>
        <Button
          disabled={addMut.isPending}
          onClick={() => addMut.mutate()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
        ><Plus className="size-4 mr-1" /> Adicionar</Button>
      </div>
      <div className="space-y-3">
        {items.length === 0 && <div className="p-4 text-sm text-muted-foreground border border-border rounded-lg">Nenhum sistema.</div>}
        {items.map((s) => (
          <SelectionSystemRow key={s.id} item={s}
            onSave={(patch) => updMut.mutate({ id: s.id, patch })}
            onDelete={() => { if (confirm(`Remover "${s.name}"? Produtos ficam sem sistema.`)) delMut.mutate(s.id); }}
          />
        ))}
      </div>
    </div>
  );
}

function SelectionSystemRow({ item, onSave, onDelete }: { item: SelectionSystem; onSave: (p: Partial<SelectionSystem>) => void; onDelete: () => void }) {
  const [name, setName] = useState(item.name);
  const [parts, setParts] = useState(item.parts_notes ?? "");
  const [prev, setPrev] = useState(item.preventive_notes ?? "");
  useEffect(() => { setName(item.name); setParts(item.parts_notes ?? ""); setPrev(item.preventive_notes ?? ""); }, [item.id, item.name, item.parts_notes, item.preventive_notes]);
  const dirty = name !== item.name || parts !== (item.parts_notes ?? "") || prev !== (item.preventive_notes ?? "");
  return (
    <div className="border border-border rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 font-semibold" />
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Peças de atenção</Label>
        <Textarea value={parts} onChange={(e) => setParts(e.target.value)} rows={2} placeholder="Ex.: cabos, roldanas…" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Preventiva sugerida</Label>
        <Textarea value={prev} onChange={(e) => setPrev(e.target.value)} rows={2} placeholder="Ex.: lubrificar hastes-guia…" />
      </div>
      {dirty && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => onSave({ name: name.trim(), parts_notes: parts.trim() || null, preventive_notes: prev.trim() || null })}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold">
            Salvar
          </Button>
        </div>
      )}
    </div>
  );
}

function ManageLoadMaintenance({ items }: { items: LoadMaintenance[] }) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["care", "load_maintenance"] });
  const upsertMut = useMutation({
    mutationFn: async (row: LoadMaintenance) => {
      const { error } = await (supabase as any).from("care_load_maintenance")
        .upsert({ load_type: row.load_type, parts_notes: row.parts_notes, preventive_notes: row.preventive_notes });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Salvo"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const loadLabels: Record<"bateria" | "anilheiro" | "motor_eletronico", string> = { bateria: "Bateria de peso", anilheiro: "Anilheiro", motor_eletronico: "Motor eletrônico" };
  const byType: Record<string, LoadMaintenance> = Object.fromEntries(items.map((i) => [i.load_type, i]));

  return (
    <div className="space-y-3">
      {(["bateria", "anilheiro", "motor_eletronico"] as const).map((lt) => {
        const cur = byType[lt] ?? { load_type: lt, parts_notes: null, preventive_notes: null };
        return <LoadMaintRow key={lt} label={loadLabels[lt]} item={cur} onSave={(patch) => upsertMut.mutate({ ...cur, ...patch })} />;
      })}
    </div>
  );
}

function LoadMaintRow({ label, item, onSave }: { label: string; item: LoadMaintenance; onSave: (p: Partial<LoadMaintenance>) => void }) {
  const [parts, setParts] = useState(item.parts_notes ?? "");
  const [prev, setPrev] = useState(item.preventive_notes ?? "");
  useEffect(() => { setParts(item.parts_notes ?? ""); setPrev(item.preventive_notes ?? ""); }, [item.load_type, item.parts_notes, item.preventive_notes]);
  const dirty = parts !== (item.parts_notes ?? "") || prev !== (item.preventive_notes ?? "");
  return (
    <div className="border border-border rounded-lg p-3 space-y-2">
      <div className="font-semibold text-sm">{label}</div>
      <div className="space-y-1.5">
        <Label className="text-xs">Peças de atenção</Label>
        <Textarea value={parts} onChange={(e) => setParts(e.target.value)} rows={2} />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Preventiva sugerida</Label>
        <Textarea value={prev} onChange={(e) => setPrev(e.target.value)} rows={2} />
      </div>
      {dirty && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => onSave({ parts_notes: parts.trim() || null, preventive_notes: prev.trim() || null })}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold">
            Salvar
          </Button>
        </div>
      )}
    </div>
  );
}

function ManageModels({ brands, models }: { brands: Brand[]; models: Model[] }) {
  const qc = useQueryClient();
  const [brandId, setBrandId] = useState<string>("");
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["care", "models"] });

  const addMut = useMutation({
    mutationFn: async () => {
      if (!brandId) throw new Error("Selecione a marca");
      if (!newName.trim()) throw new Error("Informe o nome");
      const { error } = await (supabase as any).from("care_models")
        .insert({ brand_id: brandId, name: newName.trim() });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Modelo adicionado"); setNewName(""); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const editMut = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await (supabase as any).from("care_models").update({ name }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Salvo"); setEditing(null); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("care_models").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Removido"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  const brandById = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);
  const filtered = brandId ? models.filter((m) => m.brand_id === brandId) : models;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        <div className="w-[220px] space-y-1.5">
          <Label>Marca</Label>
          <Select value={brandId} onValueChange={setBrandId}>
            <SelectTrigger><SelectValue placeholder="Selecionar…" /></SelectTrigger>
            <SelectContent>
              {brands.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name} · {sectorLabel(b.sector)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-[160px] space-y-1.5">
          <Label>Nome do modelo</Label>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Novo modelo…" />
        </div>
        <Button
          disabled={addMut.isPending}
          onClick={() => addMut.mutate()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
        ><Plus className="size-4 mr-1" /> Adicionar</Button>
      </div>

      <div className="border border-border rounded-lg divide-y divide-border">
        {filtered.length === 0 && <div className="p-4 text-sm text-muted-foreground">Nenhum modelo.</div>}
        {filtered.map((m) => (
          <div key={m.id} className="flex items-center gap-2 p-2.5">
            <div className="text-xs text-muted-foreground w-40 truncate">
              {brandById[m.brand_id]?.name ?? "—"}
            </div>
            {editing === m.id ? (
              <>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1" />
                <Button size="sm" onClick={() => editMut.mutate({ id: m.id, name: editName.trim() })}>
                  <Check className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  <X className="size-4" />
                </Button>
              </>
            ) : (
              <>
                <div className="flex-1 text-sm">{m.name}</div>
                <Button size="sm" variant="ghost" onClick={() => { setEditing(m.id); setEditName(m.name); }}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="sm" variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => { if (confirm(`Remover modelo "${m.name}"?`)) delMut.mutate(m.id); }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ManageMuscleGroups({ items }: { items: MuscleGroup[] }) {
  const qc = useQueryClient();
  const [newName, setNewName] = useState("");
  const [newParentId, setNewParentId] = useState<string>("__none__");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["care", "muscle_groups"] });

  const topLevel = items.filter((g) => !g.parent_id);
  const byParent: Record<string, MuscleGroup[]> = {};
  for (const g of items) if (g.parent_id) (byParent[g.parent_id] ??= []).push(g);

  const addMut = useMutation({
    mutationFn: async () => {
      if (!newName.trim()) throw new Error("Informe o nome");
      const { error } = await (supabase as any).from("care_muscle_groups")
        .insert({ name: newName.trim(), parent_id: newParentId === "__none__" ? null : newParentId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Grupo adicionado"); setNewName(""); setNewParentId("__none__"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const editMut = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await (supabase as any).from("care_muscle_groups").update({ name }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Salvo"); setEditing(null); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const setParentMut = useMutation({
    mutationFn: async ({ id, parent_id }: { id: string; parent_id: string | null }) => {
      const { error } = await (supabase as any).from("care_muscle_groups").update({ parent_id }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Hierarquia atualizada"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("care_muscle_groups").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Removido"); invalidate(); qc.invalidateQueries({ queryKey: ["care", "product_mg"] }); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  const renderRow = (g: MuscleGroup, isChild = false) => (
    <div key={g.id} className={cn("flex items-center gap-2 p-2.5", isChild && "pl-8 bg-muted/30")}>
      {editing === g.id ? (
        <>
          <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => editMut.mutate({ id: g.id, name: editName.trim() })}>
            <Check className="size-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
            <X className="size-4" />
          </Button>
        </>
      ) : (
        <>
          <div className="flex-1 text-sm">{g.name}</div>
          <div className="w-[180px]">
            <Select
              value={g.parent_id ?? "__none__"}
              onValueChange={(v) => setParentMut.mutate({ id: g.id, parent_id: v === "__none__" ? null : v })}
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Pai…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">— top-level —</SelectItem>
                {topLevel.filter((p) => p.id !== g.id).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" variant="ghost" onClick={() => { setEditing(g.id); setEditName(g.name); }}>
            <Pencil className="size-4" />
          </Button>
          <Button
            size="sm" variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => { if (confirm(`Remover grupo "${g.name}"? Ele será desvinculado dos produtos.`)) delMut.mutate(g.id); }}
          >
            <Trash2 className="size-4" />
          </Button>
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[160px] space-y-1.5">
          <Label>Nome</Label>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Novo agrupamento…" />
        </div>
        <div className="w-[180px] space-y-1.5">
          <Label>Pai (opcional)</Label>
          <Select value={newParentId} onValueChange={setNewParentId}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">— top-level —</SelectItem>
              {topLevel.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          disabled={addMut.isPending}
          onClick={() => addMut.mutate()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
        ><Plus className="size-4 mr-1" /> Adicionar</Button>
      </div>

      <div className="border border-border rounded-lg divide-y divide-border">
        {items.length === 0 && <div className="p-4 text-sm text-muted-foreground">Nenhum grupo.</div>}
        {topLevel.map((g) => (
          <div key={g.id}>
            {renderRow(g)}
            {(byParent[g.id] ?? []).map((child) => renderRow(child, true))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============ Instances (physical machines per unit) ============

function normalizeStr(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const FILL_WEIGHTS = { serie: 40, engraxamento: 25, cor: 20, foto: 15 };

function computeMachineFill(
  m: Machine,
  product: { sector: string } | null | undefined,
): { score: number; missing: string[] } {
  // engraxamento só é pergunta para musculação; nas outras não entra na conta
  const askEngraxa = product?.sector === "musculacao";

  const hasSerial = !!(m.serial_number && m.serial_number.trim());
  const hasColor = !!(m.color && String(m.color).trim());
  const hasPhoto = !!(m.photo_url && m.photo_url.trim());
  // responder "Não" preenche igual a "Sim" — o que conta é ter resposta
  const hasEngraxa = m.tem_engraxamento != null;

  const total =
    FILL_WEIGHTS.serie + FILL_WEIGHTS.cor + FILL_WEIGHTS.foto +
    (askEngraxa ? FILL_WEIGHTS.engraxamento : 0);

  let got = 0;
  const missing: string[] = [];
  if (hasSerial) got += FILL_WEIGHTS.serie; else missing.push("série");
  if (hasColor) got += FILL_WEIGHTS.cor; else missing.push("cor");
  if (hasPhoto) got += FILL_WEIGHTS.foto; else missing.push("foto");
  if (askEngraxa) {
    if (hasEngraxa) got += FILL_WEIGHTS.engraxamento; else missing.push("engraxamento");
  }

  return { score: Math.round((got / total) * 100), missing };
}

function MaintenanceView({
  units, machines, products, unitId, onChanged,
}: {
  units: Unit[];
  machines: Machine[];
  products: Product[];
  unitId: string;
  onChanged: () => void;
}) {
  const careIdMV = useCareIdentity();
  // interdição unificada: todos os papéis interditam direto — sem gate por papel aqui.
  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const unit = units.find((u) => u.id === unitId);
  const notOk = useMemo(
    () => machines.filter((m) => m.unit_id === unitId && (m.status === "manutencao" || m.status === "parado") && m.approved_at != null),
    [machines, unitId],
  );
  const machineIds = useMemo(() => notOk.map((m) => m.id), [notOk]);
  const occQ = useQuery({
    queryKey: ["care", "maintenance-occs", unitId, machineIds.join(",")],
    queryFn: () => fetchOccurrencesByMachineIds(machineIds),
    enabled: machineIds.length > 0,
  });
  const oldestOpenByMachine = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of (occQ.data ?? [])) {
      if (!OCC_OPEN_STATUSES.includes(o.status)) continue;
      const prev = map.get(o.machine_id);
      if (!prev || o.created_at < prev) map.set(o.machine_id, o.created_at);
    }
    return map;
  }, [occQ.data]);

  const totalManut = notOk.filter((m) => m.status === "manutencao").length;
  const totalParado = notOk.filter((m) => m.status === "parado").length;

  const ordered = useMemo(() => {
    return [...notOk].sort((a, b) => {
      const rank = (s: MachineStatus) => (s === "parado" ? 0 : 1);
      const dr = rank(a.status) - rank(b.status);
      if (dr !== 0) return dr;
      const oa = oldestOpenByMachine.get(a.id) ?? "";
      const ob = oldestOpenByMachine.get(b.id) ?? "";
      if (oa && ob) return oa < ob ? -1 : oa > ob ? 1 : 0;
      if (oa && !ob) return -1;
      if (!oa && ob) return 1;
      return 0;
    });
  }, [notOk, oldestOpenByMachine]);

  const [reportMachine, setReportMachine] = useState<Machine | null>(null);

  const timeSince = (iso: string | undefined) => {
    if (!iso) return null;
    const d = new Date(iso).getTime();
    if (Number.isNaN(d)) return null;
    const diffMs = Date.now() - d;
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 60) return `há ${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `há ${hrs} h`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `há ${days} d`;
    const months = Math.floor(days / 30);
    return `há ${months} mês${months === 1 ? "" : "es"}`;
  };

  return (
    <main className="mx-auto max-w-[1000px] px-5 sm:px-8 py-6 sm:py-8">
      <div className="mb-5">
        <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">Manutenção</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Quadro de indisponibilidade da unidade{unit ? ` ${unit.name}` : ""}.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Wrench className="size-4" style={{ color: "var(--warning)" }} />
            Em manutenção
          </div>
          <div className="mt-1 text-3xl font-extrabold" style={{ color: "var(--warning)" }}>{totalManut}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <AlertTriangle className="size-4" style={{ color: "var(--destructive)" }} />
            Fora de uso
          </div>
          <div className="mt-1 text-3xl font-extrabold" style={{ color: "var(--destructive)" }}>{totalParado}</div>
        </div>
      </div>

      {!unitId ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Selecione uma unidade.
        </div>
      ) : ordered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <div
            className="mx-auto size-12 rounded-xl flex items-center justify-center mb-3"
            style={{ background: "color-mix(in srgb, var(--positive) 13%, transparent)", color: "var(--positive)" }}
          >
            <CircleCheck className="size-6" />
          </div>
          <div className="font-semibold">Tudo funcionando por aqui.</div>
          <div className="text-xs text-muted-foreground mt-2">As demais máquinas estão OK.</div>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {ordered.map((m, idx) => {
              const p = productById[m.product_id];
              const status = MACHINE_STATUSES.find((s) => s.value === m.status) ?? { value: m.status, label: "—", bg: "color-mix(in srgb, var(--muted-foreground) 15%, transparent)", fg: "var(--muted-foreground)" } as any;
              const openedAt = oldestOpenByMachine.get(m.id);
              const since = timeSince(openedAt);
              return (
                <div
                  key={m.id}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5",
                    idx > 0 && "border-t border-border",
                  )}
                >
                  <span
                    className="font-mono font-semibold text-xs px-2 py-1 rounded whitespace-nowrap"
                    style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                  >
                    {machineCode(unit?.code ?? "", m.seq_number)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">{p?.name ?? "—"}</div>
                    {since && (
                      <div className="text-[11px] text-muted-foreground mt-0.5 inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {since}
                      </div>
                    )}
                  </div>
                  <span
                    className="inline-flex items-center text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold whitespace-nowrap"
                    style={{ background: status.bg, color: status.fg }}
                  >
                    {status.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReportMachine(m)}
                    className="text-xs font-semibold px-2 py-1 rounded border border-border hover:bg-muted/60 inline-flex items-center gap-1"
                    title="Reportar problema"
                  >
                    <AlertTriangle className="size-3" />
                    Reportar
                  </button>
                </div>
              );
            })}
          </div>
          <div className="text-xs text-muted-foreground mt-3">As demais máquinas estão OK.</div>
        </>
      )}

      <ReportProblemDialog
        machine={reportMachine}
        product={reportMachine ? productById[reportMachine.product_id] ?? null : null}
        unit={reportMachine ? units.find((u) => u.id === reportMachine.unit_id) ?? null : null}
        onOpenChange={(v) => { if (!v) setReportMachine(null); }}
        onDone={() => { setReportMachine(null); onChanged(); }}
      />
    </main>
  );
}

const LIST_COLUMNS: { key: string; label: string }[] = [
  { key: "code", label: "Código" },
  { key: "product", label: "Produto" },
  { key: "brand", label: "Marca" },
  { key: "model", label: "Modelo" },
  { key: "sector", label: "Setor" },
  { key: "grouping", label: "Agrupamento" },
  { key: "serial", label: "Série" },
  { key: "color", label: "Cor" },
  { key: "fill", label: "Preench.%" },
  { key: "floor", label: "Andar" },
  { key: "status", label: "Status" },
];

function InstancesView({
  units, machines, machinesLoading, products, brandById, modelById, mgByProduct, mgById, selSysById, onOpenProduct, onPositionOnMap, onViewOnMap, onChanged, unitId, onProposeProduct,
}: {
  units: Unit[];
  machines: Machine[];
  machinesLoading: boolean;
  products: Product[];
  brandById: Record<string, Brand | undefined>;
  modelById: Record<string, Model | undefined>;
  mgByProduct: Record<string, MuscleGroup[]>;
  mgById: Record<string, MuscleGroup | undefined>;
  selSysById: Record<string, SelectionSystem | undefined>;
  onOpenProduct: (p: Product) => void;
  onPositionOnMap: (m: Machine) => void;
  onViewOnMap: (m: Machine) => void;
  onChanged: () => void;
  unitId: string;
  onProposeProduct?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | MachineStatus>("all");
  const [filterSector, setFilterSector] = useState<"all" | Sector>("all");
  const [filterBrand, setFilterBrand] = useState<string>("all");
  const [filterFill, setFilterFill] = useState<"all" | "complete" | "incomplete">("all");
  const [filterGroups, setFilterGroups] = useState<string[]>([]);
  const [filterUnplaced, setFilterUnplaced] = useState<"all" | "only" | "hide">("all");
  const careIdInst = useCareIdentity();
  const canPositionOnMap = careIdInst.isAdminOrGG || careIdInst.isGestaoUnit(unitId) || careIdInst.isLiderOnly(unitId);
  type SortMode = "type" | "brand" | "least" | "most" | "az" | "code" | "status";
  const [sortMode, setSortMode] = useState<SortMode>(() => {
    if (typeof window === "undefined") return "type";
    const raw = window.localStorage.getItem("m4care.maquinas.sort");
    const allowed: SortMode[] = ["type", "brand", "least", "most", "az", "code", "status"];
    return (allowed as string[]).includes(raw ?? "") ? (raw as SortMode) : "type";
  });
  useEffect(() => {
    try { window.localStorage.setItem("m4care.maquinas.sort", sortMode); } catch {}
  }, [sortMode]);
  const [openAdd, setOpenAdd] = useState(false);
  const [openInit, setOpenInit] = useState(false);
  const [editing, setEditing] = useState<Machine | null>(null);
  const [replaceMachine, setReplaceMachine] = useState<Machine | null>(null);
  const [reportMachine, setReportMachine] = useState<Machine | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "list">(() => {
    if (typeof window === "undefined") return "cards";
    return window.localStorage.getItem("m4care.maquinas.view") === "list" ? "list" : "cards";
  });
  useEffect(() => {
    try { window.localStorage.setItem("m4care.maquinas.view", viewMode); } catch {}
  }, [viewMode]);
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail === "string" && ["all", "ok", "manutencao", "parado", "interdicao_solicitada"].includes(detail)) {
        setFilterStatus(detail as any);
      }
    };
    window.addEventListener("care:machines-filter-status", handler as EventListener);
    return () => window.removeEventListener("care:machines-filter-status", handler as EventListener);
  }, []);
  const DEFAULT_COLS: Record<string, boolean> = {
    code: true, product: true, brand: true, model: false, sector: false, grouping: false,
    serial: true, color: true, fill: true, floor: false, status: false,
  };
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return DEFAULT_COLS;
    try {
      const raw = window.localStorage.getItem("m4care.maquinas.cols");
      if (!raw) return DEFAULT_COLS;
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_COLS, ...parsed };
    } catch { return DEFAULT_COLS; }
  });
  useEffect(() => {
    try { window.localStorage.setItem("m4care.maquinas.cols", JSON.stringify(visibleCols)); } catch {}
  }, [visibleCols]);
  const profileQ = useMyProfile();
  // interdição unificada: todos os papéis interditam direto — sem gate por papel aqui.
  const qcMT = useQueryClient();
  const isAdminMT = profileQ.data?.role === "admin";


  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const unit = units.find((u) => u.id === unitId);
  const unitMachines = useMemo(
    () => machines.filter((m) => m.unit_id === unitId),
    [machines, unitId]
  );

  // Brand list derived from machines in this unit
  const unitBrands = useMemo(() => {
    const set = new Map<string, Brand>();
    for (const m of unitMachines) {
      const p = productById[m.product_id];
      if (p?.brand_id) {
        const b = brandById[p.brand_id];
        if (b) set.set(b.id, b);
      }
    }
    return [...set.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [unitMachines, productById, brandById]);

  // Top-level muscle groups present in this unit's machines
  const unitTopGroups = useMemo(() => {
    const map = new Map<string, MuscleGroup>();
    for (const m of unitMachines) {
      const mgs = mgByProduct[m.product_id] ?? [];
      for (const g of mgs) {
        const top = g.parent_id ? (mgById[g.parent_id] ?? g) : g;
        if (!map.has(top.id)) map.set(top.id, top);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [unitMachines, mgByProduct, mgById]);

  const filtered = useMemo(() => {
    const words = search.trim() ? normalizeStr(search.trim()).split(/\s+/).filter(Boolean) : [];
    const groupSet = new Set(filterGroups);
    const result = unitMachines.filter((m) => {
      const p = productById[m.product_id];
      if (!p) return false;
      if (filterStatus !== "all" && m.status !== filterStatus) return false;
      if (filterSector !== "all" && p.sector !== filterSector) return false;
      if (filterBrand !== "all" && p.brand_id !== filterBrand) return false;
      const isUnplaced = m.map_x == null || m.map_y == null;
      if (filterUnplaced === "only" && !isUnplaced) return false;
      if (filterUnplaced === "hide" && isUnplaced) return false;
      if (filterFill !== "all") {
        const s = computeMachineFill(m, p).score;
        if (filterFill === "complete" && s < 100) return false;
        if (filterFill === "incomplete" && s >= 100) return false;
      }
      if (groupSet.size > 0) {
        const mgs = mgByProduct[p.id] ?? [];
        const topIds = new Set<string>();
        for (const g of mgs) {
          const top = g.parent_id ? (mgById[g.parent_id] ?? g) : g;
          topIds.add(top.id);
        }
        let match = false;
        for (const id of topIds) { if (groupSet.has(id)) { match = true; break; } }
        if (!match) return false;
      }
      if (words.length === 0) return true;
      const b = p.brand_id ? brandById[p.brand_id]?.name ?? "" : "";
      const mo = p.model_id ? modelById[p.model_id]?.name ?? "" : "";
      const productMgs = mgByProduct[p.id] ?? [];
      const mgSet = new Set<string>();
      for (const g of productMgs) {
        mgSet.add(g.name);
        if (g.parent_id && mgById[g.parent_id]) mgSet.add(mgById[g.parent_id]!.name);
      }
      const conj = p.is_conjugated ? "conjugada conjugado" : "";
      const code = unit ? machineCode(unit.code, m.seq_number) : "";
      const hay = normalizeStr(
        [p.name, p.secondary_name ?? "", b, mo, p.manufacturer_code ?? "", [...mgSet].join(" "), conj, code, m.serial_number ?? "", m.color ?? ""].join(" ")
      );
      return words.every((w) => hay.includes(w));
    });
    const sorted = [...result];
    const productName = (m: Machine) => productById[m.product_id]?.name ?? "";
    const productModel = (m: Machine) => {
      const p = productById[m.product_id];
      const mid = p?.model_id;
      return mid ? (modelById[mid]?.name ?? "") : "";
    };
    const productBrand = (m: Machine) => {
      const p = productById[m.product_id];
      const bid = p?.brand_id;
      return bid ? (brandById[bid]?.name ?? "") : "";
    };
    const productSectorIdx = (m: Machine) => {
      const s = productById[m.product_id]?.sector;
      const i = SECTORS.findIndex((x) => x.value === s);
      return i < 0 ? 999 : i;
    };
    const seqAsc = (a: Machine, b: Machine) =>
      (a.seq_number ?? Number.POSITIVE_INFINITY) - (b.seq_number ?? Number.POSITIVE_INFINITY);
    if (sortMode === "type") {
      const fpri = (m: Machine) => floorPriorityFor(m.map_floor, unit?.floor_order ?? null);
      sorted.sort((a, b) => {
        const df = fpri(a) - fpri(b);
        if (df !== 0) return df;
        const ds = productSectorIdx(a) - productSectorIdx(b);
        if (ds !== 0) return ds;
        const dp = productName(a).localeCompare(productName(b));
        if (dp !== 0) return dp;
        const dm = productModel(a).localeCompare(productModel(b));
        if (dm !== 0) return dm;
        return seqAsc(a, b);
      });
    } else if (sortMode === "brand") {
      sorted.sort((a, b) => {
        const db = productBrand(a).localeCompare(productBrand(b));
        if (db !== 0) return db;
        const dp = productName(a).localeCompare(productName(b));
        if (dp !== 0) return dp;
        return seqAsc(a, b);
      });
    } else if (sortMode === "least") {
      sorted.sort((a, b) => computeMachineFill(a, productById[a.product_id]).score - computeMachineFill(b, productById[b.product_id]).score);
    } else if (sortMode === "most") {
      sorted.sort((a, b) => computeMachineFill(b, productById[b.product_id]).score - computeMachineFill(a, productById[a.product_id]).score);
    } else if (sortMode === "az") {
      sorted.sort((a, b) => productName(a).localeCompare(productName(b)));
    } else if (sortMode === "code") {
      sorted.sort(seqAsc);
    } else if (sortMode === "status") {
      const order: Record<string, number> = {};
      MACHINE_STATUSES.forEach((s, i) => { order[s.value] = i; });
      sorted.sort((a, b) => (order[a.status] ?? 99) - (order[b.status] ?? 99));
    }
    return sorted;
  }, [unitMachines, productById, filterStatus, filterSector, filterBrand, filterFill, filterGroups, filterUnplaced, sortMode, search, brandById, modelById, mgByProduct, mgById, unit]);

  const fillStats = useMemo(() => {
    const approved = unitMachines.filter((m) => m.approved_at != null);
    const pendingCount = unitMachines.length - approved.length;
    if (approved.length === 0) {
      return { avg: 0, complete: 0, total: 0, pendingCount };
    }
    let sum = 0;
    let complete = 0;
    for (const m of approved) {
      const s = computeMachineFill(m, productById[m.product_id]).score;
      sum += s;
      if (s >= 100) complete += 1;
    }
    return { avg: Math.round(sum / approved.length), complete, total: approved.length, pendingCount };
  }, [unitMachines, productById]);

  const unplacedCount = useMemo(
    () => unitMachines.filter((m) => (m.map_x == null || m.map_y == null) && m.approved_at != null).length,
    [unitMachines]
  );


  const sections = useMemo(() => {
    if (sortMode === "brand") {
      // ordenado por marca: um grupo por marca, com o logo no título (23/11)
      const porMarca: { key: string; label: string; marca?: string; items: Machine[] }[] = [];
      const ix = new Map<string, number>();
      for (const m of filtered) {
        const bId = productById[m.product_id]?.brand_id ?? null;
        const nome = bId ? brandById[bId]?.name ?? "Sem marca" : "Sem marca";
        const key = `marca::${nome}`;
        if (!ix.has(key)) {
          ix.set(key, porMarca.length);
          porMarca.push({ key, label: nome, marca: bId ? nome : undefined, items: [] });
        }
        porMarca[ix.get(key)!].items.push(m);
      }
      return porMarca;
    }
    if (sortMode !== "type") return null;
    const groups: { key: string; label: string; marca?: string; items: Machine[] }[] = [];
    const idx = new Map<string, number>();
    for (const m of filtered) {
      const floorKey = m.map_floor && m.map_floor !== "" ? m.map_floor : "_nofloor";
      const s = productById[m.product_id]?.sector;
      const sectorKey = s ?? "_other";
      const key = `${floorKey}::${sectorKey}`;
      const floorLbl = m.map_floor ? floorLabel(m.map_floor) : "Sem andar";
      const sectorLbl = s ? sectorLabel(s) : "Sem tipo";
      const label = `${floorLbl} · ${sectorLbl}`;
      if (!idx.has(key)) {
        idx.set(key, groups.length);
        groups.push({ key, label, items: [] });
      }
      groups[idx.get(key)!].items.push(m);
    }
    return groups;
  }, [sortMode, filtered, productById, brandById]);






  return (
    <main className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight flex items-center gap-2 flex-wrap">
            Máquinas
            <CarenciaBadge unit={unit} />
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Instâncias físicas de cada unidade. Herdam a classificação do catálogo.
          </p>
          {unit && isUnitInCarencia(unit) && isAdminMT && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-muted-foreground">Ajustar carência:</span>
              {[15, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  className="rounded-md border px-2 py-0.5 hover:border-primary hover:text-primary transition"
                  style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
                  onClick={async () => {
                    const base = new Date(unit.training_until!).getTime();
                    const next = new Date(base + d * 86400_000).toISOString();
                    await (supabase as any).from("care_units").update({ training_until: next }).eq("id", unit.id);
                    qcMT.invalidateQueries({ queryKey: ["care", "units"] });
                    toast.success(`Carência estendida em +${d} dias.`);
                  }}
                >+{d} dias</button>
              ))}
              <button
                type="button"
                className="rounded-md border px-2 py-0.5 hover:border-destructive hover:text-destructive transition"
                style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
                onClick={async () => {
                  if (!confirm("Encerrar a carência de implantação agora?")) return;
                  await (supabase as any).from("care_units").update({ training_until: new Date().toISOString() }).eq("id", unit.id);
                  qcMT.invalidateQueries({ queryKey: ["care", "units"] });
                  toast.success("Carência encerrada.");
                }}
              >Encerrar agora</button>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {unit && unit.initialized_at == null && profileQ.data?.role === "admin" && (
            <Button
              onClick={() => setOpenInit(true)}
              className="text-warning-foreground font-semibold"
              style={{ background: "var(--warning)" }}
              disabled={unitMachines.length === 0}
              title={unitMachines.length === 0 ? "Cadastre máquinas antes de iniciar" : "Gerar códigos definitivos"}
            >
              <Rocket className="size-4 mr-1.5" />
              Iniciar unidade
            </Button>
          )}
          <Button
            onClick={() => setOpenAdd(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            disabled={!unitId}
          >
            <Plus className="size-4 mr-1.5" />
            Adicionar máquinas
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, marca, modelo, agrupamento, código…"
            className="pl-9"
          />
        </div>
        {(() => {
          const activeCount =
            (sortMode !== "type" ? 1 : 0) +
            (filterStatus !== "all" ? 1 : 0) +
            (filterSector !== "all" ? 1 : 0) +
            (filterBrand !== "all" ? 1 : 0) +
            (filterFill !== "all" ? 1 : 0) +
            (filterGroups.length > 0 ? 1 : 0) +
            (filterUnplaced !== "all" ? 1 : 0);
          const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) => (
            <button
              type="button"
              onClick={onClick}
              className={cn(
                "px-2.5 py-1 rounded-full text-xs border transition-colors",
                active ? "text-primary-foreground border-transparent" : "bg-muted/30 border-border hover:bg-muted/60"
              )}
              style={active ? { background: CARE } : undefined}
            >
              {children}
            </button>
          );
          const SORT_OPTS: { value: SortMode; label: string }[] = [
            { value: "type", label: "Tipo (setor e modelo)" },
            { value: "brand", label: "Marca" },
            { value: "least", label: "Menos preenchidas" },
            { value: "most", label: "Mais preenchidas" },
            { value: "az", label: "A–Z (produto)" },
            { value: "code", label: "Código" },
            { value: "status", label: "Status" },
          ];
          const toggleGroup = (id: string) => {
            setFilterGroups((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
          };
          return (
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" title="Filtros">
                  <SlidersHorizontal className="size-4 mr-1.5" />
                  Filtros
                  {activeCount > 0 && (
                    <span
                      className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {activeCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-[320px] p-3 max-h-[70vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-semibold text-muted-foreground">Filtros</div>
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground underline disabled:opacity-40 disabled:no-underline"
                    disabled={activeCount === 0}
                    onClick={() => {
                      setSortMode("type");
                      setFilterStatus("all");
                      setFilterSector("all");
                      setFilterBrand("all");
                      setFilterFill("all");
                      setFilterGroups([]);
                      setFilterUnplaced("all");
                    }}
                  >
                    Limpar tudo
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Ordenar por</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SORT_OPTS.map((o) => (
                        <Chip key={o.value} active={sortMode === o.value} onClick={() => setSortMode(o.value)}>{o.label}</Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Status</div>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip active={filterStatus === "all"} onClick={() => setFilterStatus("all" as any)}>Todos</Chip>
                      {MACHINE_STATUSES.map((s) => (
                        <Chip key={s.value} active={filterStatus === s.value} onClick={() => setFilterStatus(s.value as any)}>{s.label}</Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Tipo</div>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip active={filterSector === "all"} onClick={() => setFilterSector("all" as any)}>Todos</Chip>
                      {SECTORS.map((s) => (
                        <Chip key={s.value} active={filterSector === s.value} onClick={() => setFilterSector(s.value as any)}>{s.label}</Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Marca</div>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip active={filterBrand === "all"} onClick={() => setFilterBrand("all")}>Todas</Chip>
                      {unitBrands.map((b) => (
                        <Chip key={b.id} active={filterBrand === b.id} onClick={() => setFilterBrand(b.id)}>{b.name}</Chip>
                      ))}
                    </div>
                  </div>
                  {unitTopGroups.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold mb-1.5">Agrupamento</div>
                      <div className="flex flex-wrap gap-1.5">
                        <Chip active={filterGroups.length === 0} onClick={() => setFilterGroups([])}>Todos</Chip>
                        {unitTopGroups.map((g) => (
                          <Chip key={g.id} active={filterGroups.includes(g.id)} onClick={() => toggleGroup(g.id)}>{g.name}</Chip>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Preenchimento</div>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip active={filterFill === "all"} onClick={() => setFilterFill("all" as any)}>Todas</Chip>
                      <Chip active={filterFill === "complete"} onClick={() => setFilterFill("complete" as any)}>100% (completas)</Chip>
                      <Chip active={filterFill === "incomplete"} onClick={() => setFilterFill("incomplete" as any)}>Incompletas</Chip>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Posição no mapa</div>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip active={filterUnplaced === "all"} onClick={() => setFilterUnplaced("all")}>Todas</Chip>
                      <Chip active={filterUnplaced === "only"} onClick={() => setFilterUnplaced("only")}>
                        Só sem posição{unplacedCount > 0 ? ` (${unplacedCount})` : ""}
                      </Chip>
                      <Chip active={filterUnplaced === "hide"} onClick={() => setFilterUnplaced("hide")}>Só com posição</Chip>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          );
        })()}
        {unplacedCount > 0 && (
          <button
            type="button"
            onClick={() => setFilterUnplaced((v) => (v === "only" ? "all" : "only"))}
            title={filterUnplaced === "only" ? "Mostrar todas" : "Ver só máquinas sem posição no mapa"}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 h-9 rounded-md text-xs font-semibold border transition",
              filterUnplaced === "only" ? "text-primary-foreground" : "hover:opacity-90"
            )}
            style={
              filterUnplaced === "only"
                ? { background: CARE, borderColor: CARE }
                : { background: `color-mix(in srgb, ${CARE} 9%, transparent)`, borderColor: `color-mix(in srgb, ${CARE} 40%, transparent)`, color: CARE_TXT }
            }
          >
            <MapPin className="size-3.5" />
            Sem posição
            <span
              className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold"
              style={
                filterUnplaced === "only"
                  ? { background: "color-mix(in srgb, var(--primary-foreground) 20%, transparent)", color: "var(--primary-foreground)" }
                  : { background: CARE, color: "var(--primary-foreground)" }
              }
            >
              {unplacedCount}
            </span>
          </button>
        )}
        <div className="inline-flex rounded-md border border-border overflow-hidden">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={cn("px-2.5 py-2 text-sm inline-flex items-center gap-1.5", viewMode === "cards" ? "text-primary-foreground" : "bg-muted/30 hover:bg-muted/60")}
            style={viewMode === "cards" ? { background: CARE } : undefined}
            title="Cartões"
            aria-label="Cartões"
          >
            <LayoutGrid className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={cn("px-2.5 py-2 text-sm inline-flex items-center gap-1.5 border-l border-border", viewMode === "list" ? "text-primary-foreground" : "bg-muted/30 hover:bg-muted/60")}
            style={viewMode === "list" ? { background: CARE } : undefined}
            title="Lista"
            aria-label="Lista"
          >
            <ListIcon className="size-4" />
          </button>
        </div>
        {viewMode === "list" && (
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" title="Colunas visíveis">
                <ColumnsIcon className="size-4 mr-1.5" />
                Colunas
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-2">
              <div className="text-xs font-semibold text-muted-foreground px-1.5 py-1">Colunas visíveis</div>
              <div className="flex flex-col gap-0.5">
                {LIST_COLUMNS.map((c) => (
                  <label key={c.key} className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-muted/50 cursor-pointer text-sm">
                    <Checkbox
                      checked={!!visibleCols[c.key]}
                      onCheckedChange={(v) => setVisibleCols((prev) => ({ ...prev, [c.key]: !!v }))}
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>

      {unitId && !machinesLoading && fillStats.total > 0 && (
        <div className="mb-4 rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <div className="font-semibold">Preenchimento médio: {fillStats.avg}%</div>
            <div className="text-muted-foreground">
              {fillStats.complete} de {fillStats.total} a 100%
              {fillStats.pendingCount > 0 && (
                <span className="ml-2 text-muted-foreground/70">
                  · {fillStats.pendingCount} pendente{fillStats.pendingCount === 1 ? "" : "s"} (não contam)
                </span>
              )}
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${fillStats.avg}%`, background: CARE }}
            />
          </div>
        </div>
      )}

      {machinesLoading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="size-5 animate-spin mr-2" /> Carregando…
        </div>
      ) : !unitId ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Selecione uma unidade.
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <div
            className="mx-auto size-12 rounded-xl flex items-center justify-center mb-3"
            style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
          >
            <Wrench className="size-6" />
          </div>
          <div className="font-semibold">
            {unitMachines.length === 0 ? "Nenhuma máquina cadastrada" : "Nenhuma máquina encontrada"}
          </div>
          <div className="text-sm text-muted-foreground mt-1">
            {unitMachines.length === 0
              ? 'Clique em "Adicionar máquinas" para começar.'
              : "Ajuste os filtros ou a busca."}
          </div>
        </div>
      ) : viewMode === "list" ? (
        (() => {
          const cols = LIST_COLUMNS.filter((c) => visibleCols[c.key]);
          const renderRow = (m: Machine) => {
            const p = productById[m.product_id]!;
            const brand = p.brand_id ? brandById[p.brand_id] : undefined;
            const model = p.model_id ? modelById[p.model_id] : undefined;
            const mgs = mgByProduct[p.id] ?? [];
            const parents = new Set(mgs.map((g) => g.parent_id).filter((x): x is string => !!x));
            const visibleMgs = mgs.filter((g) => !parents.has(g.id));
            const isPending = m.approved_at == null;
            const fill = computeMachineFill(m, p);
            const status = MACHINE_STATUSES.find((s) => s.value === m.status);
            const colorOpt = m.color ? COLOR_OPTIONS.find((c) => c.label === m.color) : undefined;
            const floorStr = m.map_floor ? (FLOOR_LABELS[m.map_floor] ?? m.map_floor) : "—";
            return (
              <tr
                key={m.id}
                onClick={() => setEditing(m)}
                className={cn("border-t border-border cursor-pointer hover:bg-muted/40 transition", isPending && "opacity-60")}
                style={(m.map_x == null || m.map_y == null) ? { boxShadow: "inset 3px 0 0 0 var(--primary)" } : undefined}
              >
                {cols.map((c) => {
                  let cell: React.ReactNode = null;
                  switch (c.key) {
                    case "code":
                      cell = (
                        <span className="font-mono font-semibold" style={{ color: CARE_TXT }}>
                          {machineCode(unit?.code ?? "", m.seq_number)}
                        </span>
                      );
                      break;
                    case "product":
                      cell = (
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold truncate">{p.name}</span>
                          {p.secondary_name && <span className="text-xs text-muted-foreground truncate">{p.secondary_name}</span>}
                          {isPending && (
                            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold border border-dashed border-muted-foreground/50 text-muted-foreground">
                              <Clock className="size-3" /> Aguardando aprovação
                            </span>
                          )}
                          {(m.map_x == null || m.map_y == null) && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                              style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT, border: `1px solid color-mix(in srgb, ${CARE} 33%, transparent)` }}
                              title="Sem posição no mapa"
                            >
                              <MapPin className="size-3" /> sem posição
                            </span>
                          )}
                        </div>
                      );
                      break;
                    case "brand": cell = <MarcaLinha marca={brand?.name} />; break;
                    case "model": cell = model?.name ?? "—"; break;
                    case "sector": cell = sectorLabel(p.sector); break;
                    case "grouping":
                      cell = visibleMgs.length ? (
                        <div className="flex flex-wrap gap-1">
                          {visibleMgs.map((g) => (
                            <span key={g.id} className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">{g.name}</span>
                          ))}
                        </div>
                      ) : "—";
                      break;
                    case "serial": cell = m.serial_number ?? "—"; break;
                    case "color":
                      cell = m.color ? (
                        <span className="inline-flex items-center gap-1.5">
                          {colorOpt && <ColorSwatch swatch={colorOpt.swatch} size={12} />}
                          <span>{m.color}</span>
                        </span>
                      ) : "—";
                      break;
                    case "fill":
                      cell = (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded"
                          style={
                            fill.score >= 100
                              ? { background: "color-mix(in srgb, var(--positive) 13%, transparent)", color: "var(--positive)" }
                              : { background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }
                          }
                          title={fill.score >= 100 ? "Cadastro completo" : `Falta: ${fill.missing.join(", ")}`}
                        >
                          {fill.score}%
                        </span>
                      );
                      break;
                    case "floor": cell = floorStr; break;
                    case "status":
                      cell = status ? (
                        <span
                          className="inline-flex items-center text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                          style={{ background: status.bg, color: status.fg }}
                        >
                          {status.label}
                        </span>
                      ) : "—";
                      break;
                  }
                  return <td key={c.key} className="px-3 py-2 align-middle whitespace-nowrap">{cell}</td>;
                })}
              </tr>
            );
          };
          return (
            <div className="rounded-xl border border-border bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    {cols.map((c) => (
                      <th key={c.key} className="text-left font-semibold px-3 py-2 whitespace-nowrap">{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sections ? (
                    sections.map((sec) => (
                      <Fragment key={sec.key}>
                        <tr className="bg-muted/20">
                          <td colSpan={cols.length} className="px-3 py-2 text-[11px] uppercase tracking-[0.22em] font-semibold text-muted-foreground">
                            {sec.marca && temLogo(sec.marca) ? (
                              <span className="inline-flex items-center gap-2 align-middle">
                                <LogoMarca marca={sec.marca} />
                                <span className="text-muted-foreground/70 normal-case tracking-normal">· {sec.items.length}</span>
                              </span>
                            ) : (
                              <>{sec.label} <span className="text-muted-foreground/70 normal-case tracking-normal">· {sec.items.length}</span></>
                            )}
                          </td>
                        </tr>
                        {sec.items.map(renderRow)}
                      </Fragment>
                    ))
                  ) : (
                    filtered.map(renderRow)
                  )}
                </tbody>
              </table>
            </div>
          );
        })()
      ) : (
        (() => {
          const renderCard = (m: Machine) => {
            const p = productById[m.product_id]!;
            const brand = p.brand_id ? brandById[p.brand_id] : undefined;
            const model = p.model_id ? modelById[p.model_id] : undefined;
            const mgs = mgByProduct[p.id] ?? [];
            const parents = new Set(mgs.map((g) => g.parent_id).filter((x): x is string => !!x));
            const visibleMgs = mgs.filter((g) => !parents.has(g.id));
            return (
              <MachineCard
                key={m.id}
                product={p}
                brand={brand}
                model={model}
                mgs={visibleMgs}
                unitCode={unit?.code ?? ""}
                machine={m}
                onEdit={() => setEditing(m)}
                onChanged={onChanged}
                onPositionOnMap={onPositionOnMap}
                canPositionOnMap={canPositionOnMap}
              />
            );
          };
          const gridStyle = { gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" } as const;
          if (sections) {
            return (
              <div className="space-y-6">
                {sections.map((sec) => (
                  <section key={sec.key}>
                    <div className="flex items-center gap-2 mb-3">
                      {sec.marca && temLogo(sec.marca) ? (
                        <span className="flex h-7 items-center" title={sec.marca}>
                          <LogoMarca marca={sec.marca} />
                        </span>
                      ) : (
                        <div className="text-[11px] uppercase tracking-[0.22em] font-semibold text-muted-foreground">{sec.label}</div>
                      )}
                      <div className="text-xs text-muted-foreground">· {sec.items.length}</div>
                    </div>
                    <div className="grid gap-3" style={gridStyle}>
                      {sec.items.map(renderCard)}
                    </div>
                  </section>
                ))}
              </div>
            );
          }
          return (
            <div className="grid gap-3" style={gridStyle}>
              {filtered.map(renderCard)}
            </div>
          );
        })()
      )}


      <AddMachinesDialog
        open={openAdd}
        onOpenChange={setOpenAdd}
        unitId={unitId}
        units={units}
        products={products}
        brandById={brandById}
        modelById={modelById}
        machines={machines}
        onSaved={onChanged}
        onProposeProduct={onProposeProduct}
      />


      <InitializeUnitDialog
        open={openInit}
        onOpenChange={setOpenInit}
        unit={unit ?? null}
        unitMachines={unitMachines}
        productById={productById}
        modelById={modelById}
        onDone={onChanged}
      />



      <MachineFichaDialog
        machine={editing}
        onOpenChange={(v) => { if (!v) setEditing(null); }}
        units={units}
        product={editing ? productById[editing.product_id] ?? null : null}
        brand={editing && productById[editing.product_id]?.brand_id ? brandById[productById[editing.product_id]!.brand_id!] ?? null : null}
        model={editing && productById[editing.product_id]?.model_id ? modelById[productById[editing.product_id]!.model_id!] ?? null : null}
        mgs={editing ? (mgByProduct[editing.product_id] ?? []) : []}
        mgById={mgById}
        selSysById={selSysById}
        onSaved={onChanged}
        onOpenProduct={onOpenProduct}
        onViewOnMap={(m) => { setEditing(null); onViewOnMap(m); }}
        onPositionOnMap={canPositionOnMap ? (m) => { setEditing(null); onPositionOnMap(m); } : undefined}
        onReplace={(m) => { setEditing(null); setReplaceMachine(m); }}
        onReport={(m) => { setEditing(null); setReportMachine(m); }}
      />

      <ReplaceMachineDialog
        open={replaceMachine !== null}
        onOpenChange={(v) => { if (!v) setReplaceMachine(null); }}
        machine={replaceMachine}
        unit={replaceMachine ? units.find((u) => u.id === replaceMachine.unit_id) ?? null : null}
        currentProduct={replaceMachine ? productById[replaceMachine.product_id] ?? null : null}
        products={products}
        brandById={brandById}
        modelById={modelById}
        onDone={onChanged}
      />

      <ReportProblemDialog
        machine={reportMachine}
        product={reportMachine ? productById[reportMachine.product_id] ?? null : null}
        unit={reportMachine ? units.find((u) => u.id === reportMachine.unit_id) ?? null : null}
        onOpenChange={(v) => { if (!v) setReportMachine(null); }}
        onDone={onChanged}
      />

    </main>
  );
}

function MachineCard({
  product, brand, model, mgs, unitCode, machine, onEdit, onChanged, onPositionOnMap, canPositionOnMap,
}: {
  product: Product;
  brand?: Brand;
  model?: Model;
  mgs: MuscleGroup[];
  unitCode: string;
  machine: Machine;
  onEdit: () => void;
  onChanged: () => void;
  onPositionOnMap?: (m: Machine) => void;
  canPositionOnMap?: boolean;
}) {
  const statusStyle = statusStyleOf(machine.status);
  const [savingStatus, setSavingStatus] = useState(false);
  const qcStatus = useQueryClient();
  const changeStatus = async (v: MachineStatus) => {
    if (v === machine.status) return;
    setSavingStatus(true);
    try {
      // O status reflete as ocorrências: rebaixar manualmente só é permitido
      // quando nenhuma ocorrência aberta exige um status mais grave.
      const abertas = (await fetchMachineOccurrences(machine.id))
        .filter((o) => !OCC_TERMINAL_STATUSES.includes(o.status));
      if (!podeRebaixarStatus(abertas, v, product?.estacoes)) {
        const implicado = statusImplicadoPelasOcorrencias(abertas, product?.estacoes);
        toast.error(
          implicado === "parado"
            ? "Existe ocorrência em aberto com interdição. Conclua ou cancele a ocorrência para liberar a máquina."
            : "Existe ocorrência em aberto. Conclua ou cancele a ocorrência para liberar a máquina.",
        );
        return;
      }
      const { error } = await (supabase as any)
        .from("care_machines").update({ status: v }).eq("id", machine.id);
      if (error) throw new Error(error.message);
      qcStatus.invalidateQueries({ queryKey: ["care", "occurrences"] });
      onChanged();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao atualizar status");
    } finally {
      setSavingStatus(false);
    }
  };
  const isPending = machine.approved_at == null;
  const fill = computeMachineFill(machine, product);
  const isDelReq = machine.delete_requested_at != null;
  const noPos = machine.map_x == null || machine.map_y == null;
  return (
    <div
      className={"rounded-xl border border-border bg-card overflow-hidden hover:border-foreground/30 transition" + (isPending ? " opacity-60" : "") + (noPos ? " ring-1 ring-ring/25" : "")}
      style={noPos ? { borderLeftColor: "var(--primary)", borderLeftWidth: 3 } : undefined}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onEdit}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onEdit(); } }}
        className="cursor-pointer text-left"
      >
        <div className="aspect-[4/3] w-full flex items-center justify-center bg-muted/70 relative">
          {(() => {
            const effective = machine.photo_url ?? product.photo_url;
            const usingCatalog = !machine.photo_url && !!product.photo_url;
            return effective ? (
              <>
                <CarePhoto src={effective} alt={product.name} className="w-full h-full object-contain" />
                {usingCatalog && (
                  <div className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider font-semibold bg-black/60 text-white/90">
                    <ImageIcon className="size-3" /> Foto do catálogo
                  </div>
                )}
              </>
            ) : (
              <ImageIcon className="size-8 text-muted-foreground/40" />
            );
          })()}
          {product.is_conjugated && (
            <div
              className="absolute top-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold text-[10px] uppercase tracking-wider shadow-sm"
              style={CONJ}
            >
              <Layers className="size-3" />
              Conjugada
            </div>
          )}
        </div>
        <div className="p-3">
          <div className="mb-1.5 flex flex-wrap gap-1">
            {isPending && (
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold border border-dashed border-muted-foreground/50 text-muted-foreground">
                <Clock className="size-3" /> Aguardando aprovação
              </span>
            )}
            {isDelReq && (
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold border border-destructive/50 text-destructive">
                <Trash2 className="size-3" /> Exclusão solicitada
              </span>
            )}
            {fill.score >= 100 ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                style={{ background: "color-mix(in srgb, var(--positive) 13%, transparent)", color: "var(--positive)" }}
                title="Cadastro completo"
              >
                <CircleCheck className="size-3" /> Completo
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                style={{ background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }}
                title={`Falta: ${fill.missing.join(", ")}`}
              >
                <AlertTriangle className="size-3" /> {fill.score}% · falta {fill.missing.join(", ")}
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono font-semibold text-muted-foreground">
            {machineCode(unitCode, machine.seq_number)}
          </div>
          <div className="font-semibold text-sm truncate">
            {product.name}
            {product.secondary_name ? (
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">{product.secondary_name}</span>
            ) : null}
          </div>
          <div className="text-xs text-muted-foreground truncate">
            <MarcaLinha marca={brand?.name} resto={[model?.name]} />
          </div>
          {machine.serial_number && (
            <div className="text-[11px] text-muted-foreground/80 truncate mt-0.5">
              Série: {machine.serial_number}
            </div>
          )}
          {machine.color && (
            <div className="text-[11px] text-muted-foreground/80 truncate mt-0.5 flex items-center gap-1">
              Cor: <ColorLabel color={machine.color} size={12} />
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-1 items-center">
            <span
              className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
              style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
            >
              {sectorLabel(product.sector)}
            </span>
            {mgs.map((g) => (
              <span key={g.id} className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                {g.name}
              </span>
            ))}
            {noPos && (
              <span
                title="Sem posição no mapa"
                className="inline-flex items-center gap-0.5 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT, border: `1px solid color-mix(in srgb, ${CARE} 33%, transparent)` }}
              >
                <MapPin className="size-3" /> sem posição no mapa
              </span>
            )}
          </div>
        </div>
      </div>
      {/* Quick status selector */}
      <div
        className="px-3 pb-3 -mt-1"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <Select value={machine.status} onValueChange={(v) => changeStatus(v as MachineStatus)} disabled={savingStatus}>
          <SelectTrigger
            className="h-7 px-2 py-0 text-[10px] uppercase tracking-wider font-bold border-0 rounded"
            style={{ background: statusStyle.bg, color: statusStyle.fg }}
          >
            <SelectValue>{savingStatus ? "..." : statusStyle.label}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {MACHINE_STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {noPos && canPositionOnMap && onPositionOnMap && (
          <button
            type="button"
            onClick={() => onPositionOnMap(machine)}
            className="mt-2 w-full inline-flex items-center justify-center gap-1.5 h-7 px-2 rounded text-[11px] font-semibold uppercase tracking-wider transition hover:opacity-90"
            style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT, border: `1px solid color-mix(in srgb, ${CARE} 33%, transparent)` }}
          >
            <MapPin className="size-3.5" /> Posicionar no mapa
          </button>
        )}
      </div>
    </div>
  );
}

function AddMachinesDialog({
  open, onOpenChange, unitId, units, products, brandById, modelById, machines, onSaved, onProposeProduct,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  unitId: string;
  units: Unit[];
  products: Product[];
  brandById: Record<string, Brand | undefined>;
  modelById: Record<string, Model | undefined>;
  machines: Machine[];
  onSaved: () => void;
  onProposeProduct?: () => void;
}) {
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState(1);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const careIdAdd = useCareIdentity();
  const canPropose = !!onProposeProduct && careIdAdd.isGerenteGeral && !careIdAdd.isAppAdmin;

  useEffect(() => {
    if (open) {
      setProductId("");
      setQty(1);
      setProductSearch("");
    }
  }, [open, unitId]);

  // If the user proposes a new product and picks "Usar o existente",
  // select that product in this dialog.
  useEffect(() => {
    const h = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id) setProductId(id);
    };
    window.addEventListener("care:add-machines-select-product", h as EventListener);
    return () => window.removeEventListener("care:add-machines-select-product", h as EventListener);
  }, []);

  const pickedUnitObj = useMemo(() => units.find((u) => u.id === unitId) ?? null, [units, unitId]);

  // Count of instances per productId within the picked unit
  const countByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of machines) {
      if (m.unit_id !== unitId) continue;
      map.set(m.product_id, (map.get(m.product_id) ?? 0) + 1);
    }
    return map;
  }, [machines, unitId]);

  // Instances of selected product in picked unit
  const existingInUnit = useMemo(() => {
    if (!productId || !unitId) return [] as Machine[];
    return machines.filter((m) => m.unit_id === unitId && m.product_id === productId);
  }, [machines, unitId, productId]);
  const pendingInUnitCount = useMemo(
    () => existingInUnit.filter((m) => m.approved_at == null).length,
    [existingInUnit]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim();
    if (!q) return products;
    const words = normalizeStr(q).split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      const b = p.brand_id ? brandById[p.brand_id]?.name ?? "" : "";
      const m = p.model_id ? modelById[p.model_id]?.name ?? "" : "";
      const hay = normalizeStr([p.name, p.secondary_name ?? "", b, m, p.manufacturer_code ?? ""].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }, [products, productSearch, brandById, modelById]);


  const submit = async () => {
    if (!productId || !unitId || qty < 1) {
      toast.error("Preencha produto e quantidade");
      return;
    }
    setSaving(true);
    try {
      const { data: uData } = await getLocalUser();
      const uid = uData.user?.id ?? null;
      // Auto-aprovação SOMENTE para admin ou gerente_geral (quem aprova não precisa aprovar a si mesmo).
      // gerente_unidade/lider continuam entrando pendentes.
      const canAutoApprove = careIdAdd.isAdminOrGG;
      const nowIso = new Date().toISOString();
      const baseRow: any = { product_id: productId, unit_id: unitId };
      if (canAutoApprove) {
        baseRow.approved_at = nowIso;
        baseRow.approved_by = uid;
      }
      const rows = Array.from({ length: qty }, () => ({ ...baseRow }));
      const { data, error } = await (supabase as any).from("care_machines").insert(rows).select("id");
      if (error) throw new Error(error.message);
      const pickedUnit = units.find((u) => u.id === unitId);
      const ids = Array.isArray(data) ? data.map((r: any) => r.id) : [];
      if (ids.length > 0 && (!canAutoApprove || (pickedUnit && pickedUnit.initialized_at == null))) {
        await (supabase as any).from("care_machines").update({ seq_number: null }).in("id", ids);
      }
      toast.success(canAutoApprove ? `${qty} máquina(s) adicionada(s)` : `${qty} máquina(s) enviada(s) para aprovação`);
      if (!canAutoApprove) {
        const product = products.find((p) => p.id === productId);
        const approvers = await fetchUnitApprovers(unitId);
        void notify(approvers, {
          type: "machine_pending_approval",
          title: `Aguardando sua aprovação — nova máquina${product ? ` · ${product.name}` : ""}`,
          body: pickedUnit?.name ? `Unidade: ${pickedUnit.name} · ${qty} unidade(s)` : null,
          unit_id: unitId,
        });
      }
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao adicionar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Adicionar máquinas</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 flex items-center gap-2 text-sm">
            <Building2 className="size-4 text-muted-foreground shrink-0" />
            <span className="text-muted-foreground">Adicionando em:</span>
            <span className="font-semibold truncate">
              {pickedUnitObj ? `${pickedUnitObj.name} (${pickedUnitObj.code})` : "—"}
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <Label className="mb-0">Produto do catálogo</Label>
              {canPropose && (
                <button
                  type="button"
                  onClick={() => onProposeProduct?.()}
                  className="inline-flex items-center gap-1 rounded-md border border-primary/60 bg-primary/10 hover:bg-primary/20 text-primary px-2 py-0.5 text-[11px] font-semibold"
                  title="Enviar novo produto para aprovação do admin"
                >
                  <PackagePlus className="size-3.5" /> Cadastrar produto novo
                </button>
              )}
            </div>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Buscar produto…"
                className="pl-9"
              />
            </div>
            <div className="max-h-[240px] overflow-y-auto border border-border rounded-lg divide-y divide-border">
              {filteredProducts.length === 0 ? (
                <div className="p-3 text-sm text-muted-foreground text-center">Nenhum produto</div>
              ) : filteredProducts.map((p) => {
                const b = p.brand_id ? brandById[p.brand_id]?.name : "";
                const m = p.model_id ? modelById[p.model_id]?.name : "";
                const active = productId === p.id;
                const cnt = countByProduct.get(p.id) ?? 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProductId(p.id)}
                    className={cn(
                      "w-full text-left p-2.5 flex items-center gap-2 hover:bg-muted/50 transition",
                      active && "bg-muted"
                    )}
                  >
                    <div className="size-10 rounded bg-muted flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {p.photo_url ? <CarePhoto src={p.photo_url} alt="" className="w-full h-full object-contain" /> : <ImageIcon className="size-4 text-muted-foreground/40" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {b ?? "—"}{m ? ` · ${m}` : ""}
                      </div>
                    </div>
                    {unitId ? (
                      cnt > 0 ? (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                          style={{ background: "color-mix(in srgb, var(--positive) 20%, transparent)", color: "var(--positive)", border: "1px solid color-mix(in srgb, var(--positive) 35%, transparent)" }}
                        >
                          {cnt} na unidade
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap bg-muted text-muted-foreground border border-border">
                          nenhuma aqui
                        </span>
                      )
                    ) : null}
                    {active && <Check className="size-4 text-primary" />}
                  </button>
                );
              })}
              {canPropose && (
                <button
                  type="button"
                  onClick={() => onProposeProduct?.()}
                  className="w-full text-left p-2.5 flex items-center gap-2 border-t-2 border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 transition"
                  title="Enviar novo produto para aprovação do admin"
                >
                  <div className="size-10 rounded border-2 border-dashed border-primary/60 flex items-center justify-center text-primary shrink-0">
                    <PackagePlus className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-primary truncate">
                      Não achou? Cadastrar produto novo
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      Preenche os dados e envia para aprovação do admin.
                    </div>
                  </div>
                </button>
              )}
            </div>
            {productId && pickedUnitObj ? (
              <div className="mt-2 rounded-lg border border-border bg-muted/30 p-2.5">
                {existingInUnit.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs" style={{ color: "var(--positive)" }}>
                    <CheckCircle2 className="size-3.5" />
                    Primeira desta na unidade.
                  </div>
                ) : (
                  <>
                    <div className="text-xs font-semibold mb-1.5">
                      Já na unidade ({existingInUnit.length})
                    </div>
                    {pendingInUnitCount > 0 ? (
                      <div className="flex items-center gap-1.5 text-[11px] mb-1.5 px-2 py-1 rounded" style={{ background: "color-mix(in srgb, var(--warning) 12%, transparent)", color: "var(--warning)", border: "1px solid color-mix(in srgb, var(--warning) 35%, transparent)" }}>
                        <AlertTriangle className="size-3.5" />
                        {pendingInUnitCount} desta aguardando aprovação — confira antes de duplicar.
                      </div>
                    ) : null}
                    <ul className="space-y-1 max-h-[140px] overflow-y-auto">
                      {existingInUnit.map((m) => {
                        const style = statusStyleOf(m.status);
                        const pending = m.approved_at == null;
                        const codeStr = pending || m.seq_number == null
                          ? "— (aguardando aprovação)"
                          : machineCode(pickedUnitObj.code, m.seq_number);
                        const floorStr = m.map_floor
                          ? (FLOOR_LABELS[m.map_floor] ?? m.map_floor)
                          : "fora do mapa";
                        return (
                          <li key={m.id} className="flex items-center gap-2 text-[11px]">
                            <span className="inline-block size-2 rounded-full flex-shrink-0" style={{ background: style.fg }} />
                            <span className="font-mono text-muted-foreground truncate">{codeStr}</span>
                            <span className="text-muted-foreground/70">·</span>
                            <span className="text-muted-foreground truncate">{floorStr}</span>
                            <span className="text-muted-foreground/70">·</span>
                            <span className="truncate" style={{ color: style.fg }}>{style.label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            ) : null}
          </div>

          <div>
            <Label>Quantidade</Label>
            <Input
              type="number"
              min={1}
              max={100}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
            />
            <div className="text-xs text-muted-foreground mt-1">
              Serão criadas {qty} instância(s). O número é provisório até salvar — quem confirma é o banco, no momento da gravação.
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button
            onClick={submit}
            disabled={saving || !productId || !unitId}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {saving ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <Plus className="size-4 mr-1.5" />}
            Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReplaceMachineDialog({
  open, onOpenChange, machine, unit, currentProduct, products, brandById, modelById, onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  machine: Machine | null;
  unit: Unit | null;
  currentProduct: Product | null;
  products: Product[];
  brandById: Record<string, Brand | undefined>;
  modelById: Record<string, Model | undefined>;
  onDone: () => void;
}) {
  const [productId, setProductId] = useState("");
  const [serial, setSerial] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [concluirAbertas, setConcluirAbertas] = useState(true);

  useEffect(() => {
    if (open) {
      setProductId("");
      setSerial("");
      setColor(null);
      setProductSearch("");
      setConcluirAbertas(true);
    }
  }, [open, machine?.id]);

  // Ocorrências não-terminais da máquina (para oferecer a conclusão junto da substituição).
  const openOccsQ = useQuery({
    queryKey: ["care", "occurrences", "replace", machine?.id],
    enabled: open && !!machine?.id,
    queryFn: async () =>
      (await fetchMachineOccurrences(machine!.id))
        .filter((o) => !OCC_TERMINAL_STATUSES.includes(o.status)),
  });
  const openOccs = openOccsQ.data ?? [];

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim();
    if (!q) return products;
    const words = normalizeStr(q).split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      const b = p.brand_id ? brandById[p.brand_id]?.name ?? "" : "";
      const m = p.model_id ? modelById[p.model_id]?.name ?? "" : "";
      const hay = normalizeStr([p.name, p.secondary_name ?? "", b, m, p.manufacturer_code ?? ""].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }, [products, productSearch, brandById, modelById]);

  if (!machine || !unit) return null;
  const code = machineCode(unit.code, machine.seq_number);
  const seq = seqLabel(machine.seq_number);

  const submit = async () => {
    if (!productId) {
      toast.error("Selecione o novo produto");
      return;
    }
    setSaving(true);
    try {
      const newProd = products.find((p) => p.id === productId);
      const now = new Date();
      const nowStr = now.toISOString();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const prevName = currentProduct?.name ?? "—";
      const prevSerial = machine.serial_number ?? "—";
      const prevColor = machine.color ?? "—";
      const entry = `[SUBSTITUIÇÃO ${dd}/${mm}/${yyyy}] Anterior: ${prevName} · série ${prevSerial} · cor ${prevColor}`;
      const notes = machine.notes ? `${machine.notes}\n${entry}` : entry;
      // Sem literal de status: o status final vem das ocorrências (closeMachineIfResolved).
      // tem_engraxamento é da máquina física — o equipamento novo começa sem override.
      const { error } = await (supabase as any)
        .from("care_machines")
        .update({
          product_id: productId,
          serial_number: serial.trim() || null,
          color,
          notes,
          photo_url: null,
          tem_engraxamento: null,
        })
        .eq("id", machine.id);
      if (error) throw new Error(error.message);
      // Conclusão opcional das ocorrências em aberto (marcado por padrão):
      // mesmo caminho da conclusão normal (status + notas + carimbo + evento).
      let concluidas = 0;
      if (concluirAbertas && openOccs.length > 0) {
        const { data: userData } = await getLocalUser();
        const uid = userData?.user?.id ?? null;
        for (const o of openOccs) {
          const { error: eo } = await (supabase as any).from("care_occurrences").update({
            status: "concluida",
            resolution_notes: `Equipamento substituído em ${dd}/${mm}/${yyyy}`,
            resolved_by: uid,
            resolved_at: nowStr,
            events: appendOccEvent(o, "concluida", uid, "Equipamento substituído"),
          }).eq("id", o.id);
          if (eo) throw new Error(eo.message);
          concluidas += 1;
        }
      }
      // Desmarcado (ou sem ocorrências): a máquina mantém o status que já tinha.
      await closeMachineIfResolved(machine.id);
      toast.success(
        `${code} substituída — agora ${newProd?.name ?? "novo produto"}` +
        (concluidas > 0 ? ` · ${concluidas} ocorrência${concluidas > 1 ? "s" : ""} concluída${concluidas > 1 ? "s" : ""}` : ""),
      );
      onDone();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao substituir");
    } finally {
      setSaving(false);
    }
  };

  const Pill = () => (
    <div className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-[13px] flex-shrink-0"
      style={{ background: "color-mix(in srgb, var(--positive) 34%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 45%, transparent)", color: "var(--positive)", letterSpacing: "0.5px" }}>
      {seq}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Substituir máquina</DialogTitle></DialogHeader>

        {/* Current machine card */}
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-destructive/15 text-destructive">sai</span>
          </div>
          <div className="flex items-center gap-3">
            <Pill />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold truncate">{currentProduct?.name ?? "—"}</div>
              <div className="font-mono text-xs text-muted-foreground truncate">{code}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                Série: {machine.serial_number ?? "—"}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center py-1">
          <ArrowDown className="size-5 text-muted-foreground" />
        </div>

        <div className="space-y-3">
          <div>
            <Label>Novo produto do catálogo</Label>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Buscar produto…"
                className="pl-9"
              />
            </div>
            <div className="max-h-[220px] overflow-y-auto border border-border rounded-lg divide-y divide-border">
              {filteredProducts.length === 0 ? (
                <div className="p-3 text-sm text-muted-foreground text-center">Nenhum produto</div>
              ) : filteredProducts.map((p) => {
                const b = p.brand_id ? brandById[p.brand_id]?.name : "";
                const mo = p.model_id ? modelById[p.model_id]?.name : "";
                const active = productId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProductId(p.id)}
                    className={cn(
                      "w-full text-left p-2.5 flex items-center gap-2 hover:bg-muted/50 transition",
                      active && "bg-muted"
                    )}
                  >
                    <div className="size-10 rounded bg-muted flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {p.photo_url ? <CarePhoto src={p.photo_url} alt="" className="w-full h-full object-contain" /> : <ImageIcon className="size-4 text-muted-foreground/40" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {b ?? "—"}{mo ? ` · ${mo}` : ""}
                      </div>
                    </div>
                    {active && <Check className="size-4 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nº de série da nova</Label>
              <Input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Opcional" />
            </div>
            <div>
              <Label>Cor da nova <span className="text-xs font-normal text-muted-foreground">(opcional)</span></Label>
              <div className="mt-1.5">
                <ColorSelector value={color} onChange={setColor} />
              </div>
            </div>
          </div>

          <ul className="text-[11px] text-muted-foreground space-y-1 pl-4 list-disc">
            <li>A nova herda o código <span className="font-mono">{seq}</span>, a posição e a rotação no mapa.</li>
            <li>O histórico da anterior fica arquivado no código (registrado nas observações).</li>
            <li>O retângulo no mapa ajusta para o tamanho do novo produto.</li>
          </ul>

          {openOccs.length > 0 && (
            <label className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 cursor-pointer">
              <Checkbox
                checked={concluirAbertas}
                onCheckedChange={(v) => setConcluirAbertas(v === true)}
                disabled={openOccsQ.isLoading}
                className="mt-0.5"
              />
              <span className="text-sm leading-snug">
                Concluir as {openOccs.length} ocorrência{openOccs.length > 1 ? "s" : ""} em aberto (equipamento substituído)
              </span>
            </label>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button
            onClick={submit}
            disabled={saving || !productId}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {saving ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <Replace className="size-4 mr-1.5" />}
            Substituir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============ Report Problem Dialog ============
// interdição unificada: todos os papéis interditam direto — dialog não precisa de gate.
function ReportProblemDialog({
  machine, product, unit, onOpenChange, onDone,
}: {
  machine: Machine | null;
  product: Product | null;
  unit: Unit | null;
  onOpenChange: (v: boolean) => void;
  onDone: () => void;
}) {
  const open = machine !== null;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [description, setDescription] = useState("");
  const [usage, setUsage] = useState<UsageAnswer | "">("");
  const [photoUrl, setPhotoUrl] = useState(""); // preview local (blob URL)
  const [photoFile, setPhotoFile] = useState<File | null>(null); // upload é diferido pela outbox
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const qcReport = useQueryClient();
  const [assignTo, setAssignTo] = useState<string>("");
  const [stationLabel, setStationLabel] = useState<string>(""); // "" = Máquina toda / N/A
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stationLabels = useMemo(() => productStationLabels(product), [product]);
  const hasMultiStations = stationLabels.length >= 2;

  const careIdRep = useCareIdentity();
  const canDirect = !!machine && careIdRep.canManageUnit(machine.unit_id);

  const assignableQ = useQuery({
    queryKey: ["care", "unit_directables", machine?.unit_id ?? ""],
    enabled: !!machine && canDirect && open,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_user_roles")
        .select("user_id, role")
        .eq("unit_id", machine!.unit_id)
        .in("role", ["tecnico", "lider"]);
      if (error) throw new Error(error.message);
      const byUser: Record<string, Set<string>> = {};
      for (const r of (data ?? []) as any[]) {
        (byUser[r.user_id] ??= new Set<string>()).add(r.role);
      }
      const ids = Object.keys(byUser);
      if (ids.length === 0) return [] as { id: string; name: string; role: "tecnico" | "lider" }[];
      const { data: profs, error: pe } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", ids);
      if (pe) throw new Error(pe.message);
      return ((profs ?? []) as any[]).map((p) => {
        const roles = byUser[p.id];
        const role: "tecnico" | "lider" = roles.has("tecnico") ? "tecnico" : "lider";
        return { id: p.id, name: p.display_name || p.email || "Usuário", role };
      }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    },
  });

  useEffect(() => {
    if (open) {
      setSelected(new Set());
      setDescription("");
      setUsage("");
      setPhotoUrl("");
      setPhotoFile(null);
      setAssignTo("");
      setStationLabel("");
    }
  }, [open, machine?.id]);
  useEffect(() => {
    // libera o object URL do preview quando o usuário troca de foto
    return () => { if (photoUrl && photoUrl.startsWith("blob:")) URL.revokeObjectURL(photoUrl); };
  }, [photoUrl]);

  const chips = useMemo(() => {
    const base = [...SYMPTOM_CHIPS_BASE];
    const outroIdx = base.findIndex((c) => c.key === "outro");
    const outro = base.splice(outroIdx, 1)[0]!;
    if (product?.load_type === "bateria" || product?.load_type === "bateria_anilheiro") base.push(...SYMPTOM_CHIPS_BATERIA);
    if (product?.load_type === "anilheiro" || product?.load_type === "bateria_anilheiro") base.push(...SYMPTOM_CHIPS_ANILHEIRO);
    if (product?.load_type === "motor_eletronico") base.push(...SYMPTOM_CHIPS_MOTOR);
    return [...base, outro];
  }, [product?.load_type]);

  const toggle = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const outroSelected = selected.has("outro");
  const descRequired = outroSelected;

  const onFile = async (file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("Selecione uma imagem"); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error("Imagem muito grande (máx. 8MB)"); return; }
    // Não faz upload aqui — a foto sobe junto com o report pela fila (outbox).
    // Isso mantém o report funcional offline.
    setPhotoFile(file);
    const previewUrl = URL.createObjectURL(file);
    if (photoUrl && photoUrl.startsWith("blob:")) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(previewUrl);
  };


  const submit = async () => {
    if (!machine) return;
    if (selected.size === 0) { toast.error("Marque pelo menos um sintoma"); return; }
    if (descRequired && !description.trim()) { toast.error('Descreva o problema ("Outro" exige detalhes)'); return; }
    if (!usage) { toast.error("Informe se a máquina pode continuar em uso"); return; }
    setSaving(true);
    try {
      const { data: userData } = await getLocalUser();
      if (!userData?.user) throw new Error("Sessão expirada");
      const uid = userData.user.id;
      const nowIso = new Date().toISOString();
      const stationOnly = hasMultiStations && stationLabel !== "" && stationLabel !== "__all";
      const targetStation: string | null = stationOnly ? stationLabel : null;

      // Base occurrence (mesma lógica de auto-confirm / interdição / roteamento) — só que agora
      // a submissão vai pela outbox (funciona offline).
      const occPayload: any = {
        machine_id: machine.id,
        reported_by: uid,
        symptoms: [...selected],
        description: description.trim() || null,
        photo_url: null, // será preenchido no flush após upload
        usage_answer: usage,
        status: "aberta",
        station_label: targetStation,
        interdiction_status: null,
        interdiction_by: null,
        interdiction_at: null,
        assumed_by: null,
        assumed_at: null,
        events: null,
      };

      // Para interdição parcial, precisamos das ocorrências abertas atuais.
      // Se offline, fallback para o cache do React Query (já persistido em IndexedDB).
      let existingOccs: Occurrence[] = [];
      if (usage === "interditar" && hasMultiStations) {
        try {
          existingOccs = await fetchMachineOccurrences(machine.id);
        } catch {
          existingOccs = qcReport.getQueryData<Occurrence[]>(["care", "occurrences", machine.id]) ?? [];
        }
      }

      let newMachineStatus: MachineStatus = machine.status;
      if (usage === "ressalva") {
        occPayload.interdiction_status = null;
        newMachineStatus = "manutencao";
      } else {
        // Interdição unificada: sempre auto-confirma. Todo mundo com acesso ao dialog pode interditar.
        occPayload.interdiction_status = "confirmada";
        occPayload.interdiction_by = uid;
        occPayload.interdiction_at = nowIso;
        newMachineStatus = "parado";
        if (hasMultiStations) {
          const simulated: Occurrence[] = [
            ...existingOccs,
            { ...occPayload, id: "__new", events: null, created_at: nowIso, assumed_by: null, assumed_at: null, symptom_checks: null, assessment_photos: null, resolution_photos: null, execution_started_at: null, part_request: null, part_request_photos: null, part_status: null, deleted_at: null, deleted_by: null, delete_finalize_at: null, delete_mode: null, resolution_notes: null, resolution_cost: null, resolved_by: null, resolved_at: null, interdiction_by: occPayload.interdiction_by ?? null, interdiction_at: occPayload.interdiction_at ?? null } as Occurrence,
          ];
          const info = computeStationInterdiction(simulated, product);
          if (info.partial) newMachineStatus = "manutencao";
        }
      }
      const directedName = assignTo
        ? ((assignableQ.data ?? []).find((u) => u.id === assignTo)?.name ?? null)
        : null;
      if (canDirect && assignTo && directedName) {
        occPayload.assumed_by = assignTo;
        occPayload.assumed_at = nowIso;
        occPayload.status = "avaliacao";
        occPayload.events = [
          { type: "atribuida", by: uid, at: nowIso, note: `direcionada para ${directedName}` },
        ];
      }
      const machineLabel = unit && machine ? machineCode(unit.code, machine.seq_number) : (product?.name ?? "máquina");

      // 1) Enfileira antes (assim geramos o id/client_report_id e podemos usá-lo no otimista).
      let item;
      try {
        item = await outboxEnqueue("occurrence_report", {
        machine_id: machine.id,
        unit_id: machine.unit_id,
        reported_by: uid,
        symptoms: [...selected],
        description: description.trim() || null,
        usage_answer: usage as "ressalva" | "interditar",
        station_label: targetStation,
        status: occPayload.status,
        interdiction_status: occPayload.interdiction_status ?? null,
        interdiction_by: occPayload.interdiction_by ?? null,
        interdiction_at: occPayload.interdiction_at ?? null,
        assumed_by: occPayload.assumed_by ?? null,
        assumed_at: occPayload.assumed_at ?? null,
        events: occPayload.events ?? null,
        new_machine_status: newMachineStatus,
        notify_user_ids: canDirect && assignTo && directedName ? [assignTo] : [],
        notify_title: canDirect && assignTo && directedName ? `Ocorrência direcionada a você — ${machineLabel}` : null,
        notify_body: product?.name ? product.name : null,
        photo: photoFile ? { blob: photoFile, name: photoFile.name, type: photoFile.type || "image/jpeg" } : null,
        uploaded_photo_url: null,
        });
      } catch (e: any) {
        toast.error("Não foi possível salvar no aparelho", {
          description: e?.message || "Armazenamento cheio ou bloqueado. Libere espaço e tente de novo.",
        });
        return;
      }

      // 2) Otimista: injeta a ocorrência na lista da máquina e atualiza o status local.
      qcReport.setQueryData<Occurrence[]>(["care", "occurrences", machine.id], (prev) => {
        const optimistic: Occurrence = {
          ...(occPayload as any),
          id: `local-${item.id}`,
          created_at: nowIso,
          photo_url: photoUrl || null, // blob: preview local
          symptom_checks: null,
          assessment_photos: null,
          resolution_photos: null,
          execution_started_at: null,
          part_request: null,
          part_request_photos: null,
          part_status: null,
          deleted_at: null,
          deleted_by: null,
          delete_finalize_at: null,
          delete_mode: null,
          resolution_notes: null,
          resolution_cost: null,
          resolved_by: null,
          resolved_at: null,
        };
        return [optimistic, ...(prev ?? [])];
      });
      qcReport.setQueryData<any>(["care", "machines"], (prev: any) => {
        if (!Array.isArray(prev)) return prev;
        return prev.map((m: any) => m.id === machine.id ? { ...m, status: newMachineStatus } : m);
      });

      // 3) Tenta subir na hora. Se offline, fica pendente.
      void outboxFlush();

      const wasOnline = onlineManager.isOnline();
      toastReport({
        kind: usage as "ressalva" | "interditar",
        directedName: canDirect && assignTo ? directedName : null,
        autoConfirmed: true,
        online: wasOnline,
      });

      onDone();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao registrar ocorrência");
    } finally {
      setSaving(false);
    }
  };


  const code = unit && machine ? machineCode(unit.code, machine.seq_number) : "";
  const loadLabel = product?.load_type === "bateria" ? "Bateria" : product?.load_type === "anilheiro" ? "Anilheiro" : product?.load_type === "bateria_anilheiro" ? "Bateria + Anilheiro" : product?.load_type === "motor_eletronico" ? "Motor eletrônico" : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" style={{ background: "var(--card)" }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4" style={{ color: CARE_TXT }} />
            Reportar problema
          </DialogTitle>
        </DialogHeader>

        {machine && product && (
          <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/40 p-2.5">
            <div className="inline-flex items-center justify-center rounded-full px-2 py-0.5 font-mono font-bold text-[12px]"
              style={{ background: "color-mix(in srgb, var(--positive) 34%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 45%, transparent)", color: "var(--positive)" }}>
              {seqLabel(machine.seq_number)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm truncate">{product.name}</div>
              <div className="text-[11px] text-muted-foreground truncate">
                {code}{loadLabel ? ` · ${loadLabel}` : ""}
              </div>
            </div>
          </div>
        )}

        <div className="mt-3">
          <div className="text-sm font-semibold mb-2">O que está acontecendo? <span className="text-xs font-normal text-muted-foreground">(pode marcar mais de um)</span></div>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => {
              const isOn = selected.has(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => toggle(c.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium transition",
                    isOn
                      ? "text-primary-foreground border-transparent"
                      : "text-foreground/80 border-border bg-muted/30 hover:bg-muted/60"
                  )}
                  style={isOn ? { background: CARE } : undefined}
                >
                  <c.icon className="size-4" />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3">
          <Label className="text-xs">
            {descRequired ? "Descreva o problema (obrigatório)" : "Quer detalhar? (opcional)"}
          </Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: barulho começou depois da manutenção do cabo…"
            rows={3}
            className="mt-1"
          />
        </div>

        <div className="mt-3">
          <Label className="text-xs">Foto (opcional)</Label>
          <div className="mt-1 rounded-lg border border-dashed border-border p-2.5 bg-muted/40">
            {photoUrl ? (
              <div className="flex items-center gap-3">
                <CarePhoto src={photoUrl} alt="foto" className="size-20 rounded-md object-cover bg-muted" />
                <div className="flex-1 flex flex-col gap-1.5">
                  <div className="text-[11px] text-muted-foreground">Foto enviada</div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setPhotoUrl("")}>
                    Trocar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <Upload className="size-4 mr-1.5" />}
                  {uploading ? "Enviando…" : "Tirar/enviar foto"}
                </Button>
                <div className="text-[11px] text-muted-foreground">
                  A foto ajuda o técnico a preparar a intervenção.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3">
          <div className="text-sm font-semibold mb-2">A máquina pode continuar em uso?</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setUsage("ressalva")}
              className={cn(
                "rounded-lg border p-3 text-left text-sm transition",
                usage === "ressalva" ? "border-transparent text-warning-foreground" : "border-border bg-muted/20 hover:bg-muted/40"
              )}
              style={usage === "ressalva" ? { background: "var(--warning)" } : undefined}
            >
              <div className="font-semibold">⚠️ Sim, com ressalva</div>
              <div className={cn("text-[11px] mt-0.5", usage === "ressalva" ? "text-warning-foreground/70" : "text-muted-foreground")}>
                Vai pra manutenção mas segue disponível.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setUsage("interditar")}
              className={cn(
                "rounded-lg border p-3 text-left text-sm transition",
                usage === "interditar" ? "border-transparent text-destructive-foreground" : "border-border bg-muted/20 hover:bg-muted/40"
              )}
              style={usage === "interditar" ? { background: "var(--destructive)" } : undefined}
            >
              <div className="font-semibold">⛔ Não — interditar</div>
              <div className={cn("text-[11px] mt-0.5", usage === "interditar" ? "text-destructive-foreground/80" : "text-muted-foreground")}>
                Máquina fica parada imediatamente.
              </div>
            </button>
          </div>
          {usage === "interditar" && (
            <div className="mt-2 text-[11px] rounded-md border border-warning/40 bg-warning/10 text-warning/90 px-2.5 py-1.5">
              Risco imediato? Sinalize a máquina fisicamente também.
            </div>
          )}
        </div>

        {hasMultiStations && (
          <div className="mt-3">
            <Label className="text-xs">
              Qual estação está afetada?{" "}
              <span className="font-normal text-muted-foreground">(esta máquina tem {stationLabels.length} estações)</span>
            </Label>
            <Select value={stationLabel || "__all"} onValueChange={(v) => setStationLabel(v === "__all" ? "" : v)}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Selecionar…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">Máquina toda</SelectItem>
                {stationLabels.map((l) => (
                  <SelectItem key={l} value={l}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="text-[11px] text-muted-foreground mt-1">
              Cada estação pode ser interditada separadamente.
            </div>
          </div>
        )}

        {canDirect && (
          <div className="mt-3">
            <Label className="text-xs flex items-center gap-1.5">
              <UserCheck className="size-3.5" style={{ color: CARE_TXT }} />
              Direcionar para <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Select value={assignTo || "__none"} onValueChange={(v) => setAssignTo(v === "__none" ? "" : v)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Fila geral (ninguém específico)</SelectItem>
                {(assignableQ.data ?? []).map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name} · {u.role === "tecnico" ? "Técnico" : "Líder"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(assignableQ.data ?? []).length === 0 && !assignableQ.isLoading && (
              <div className="text-[11px] text-muted-foreground mt-1">
                Nenhum técnico ou líder vinculado a esta unidade.
              </div>
            )}
          </div>
        )}

        <DialogFooter className="mt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button
            onClick={submit}
            disabled={saving || uploading}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {saving && <Loader2 className="size-4 animate-spin mr-1.5" />}
            Enviar ocorrência
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============ Machine Occurrences section (used inside ficha) ============
const OCC_STATUS_LABEL: Record<OccurrenceStatus, string> = {
  aberta: "Aberta",
  avaliacao: "Em avaliação",
  orcamento: "Aguardando peça",
  aprovacao: "Aprovação",
  execucao: "Em execução",
  concluida: "Concluída",
  cancelada: "Cancelada",
};
const OCC_STATUS_COLOR: Record<OccurrenceStatus, { bg: string; fg: string }> = {
  aberta:     { bg: "color-mix(in srgb, var(--warning) 13%, transparent)", fg: "var(--warning)" },
  avaliacao:  { bg: "color-mix(in srgb, var(--chart-3) 13%, transparent)", fg: NEVOA },
  orcamento:  { bg: "color-mix(in srgb, var(--chart-5) 13%, transparent)", fg: ROXO },
  aprovacao:  { bg: "color-mix(in srgb, var(--chart-5) 13%, transparent)", fg: ROXO },
  execucao:   { bg: "color-mix(in srgb, var(--chart-5) 13%, transparent)", fg: ROXO },
  concluida:  { bg: "color-mix(in srgb, var(--positive) 13%, transparent)", fg: "var(--positive)" },
  cancelada:  { bg: "color-mix(in srgb, var(--muted-foreground) 13%, transparent)", fg: "var(--muted-foreground)" },
};

function fmtDateTime(iso: string): string {
  try { return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return iso; }
}
function chipLabelFor(key: string): string {
  const all = [...SYMPTOM_CHIPS_BASE, ...SYMPTOM_CHIPS_BATERIA, ...SYMPTOM_CHIPS_ANILHEIRO];
  const f = all.find((c) => c.key === key);
  return f ? f.label : key;
}
function humanDuration(fromIso: string, toIso: string): string {
  const ms = Math.max(0, new Date(toIso).getTime() - new Date(fromIso).getTime());
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} h`;
  const days = Math.round(hrs / 24);
  return `${days} ${days === 1 ? "dia" : "dias"}`;
}
function ageSince(iso: string): string {
  return `há ${humanDuration(iso, new Date().toISOString())}`;
}

// Upload helper for tech photos (assessment / resolution / part)
async function uploadOccPhoto(file: File, folder: string, uid: string): Promise<string> {
  const extRaw = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ext = extRaw || (file.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await supabase.storage.from("care-photos").upload(path, file, {
    cacheControl: "3600", upsert: false, contentType: file.type || `image/${ext}`,
  });
  if (upErr) throw new Error(upErr.message);
  return path;
}

function OccPhotoStrip({
  urls, onAdd, onRemove, disabled, label,
}: {
  urls: string[]; onAdd: (files: FileList) => void; onRemove: (i: number) => void;
  disabled?: boolean; label: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <div>
      <Label className="text-[11px]">{label}</Label>
      <div className="flex flex-wrap gap-1.5 mt-1">
        {urls.map((u, i) => (
          <div key={i} className="relative size-14 rounded border border-border overflow-hidden group">
            <CarePhoto src={u} alt="" className="w-full h-full object-cover" />
            <button type="button" onClick={() => onRemove(i)}
              className="absolute top-0.5 right-0.5 rounded-full bg-black/70 text-white p-0.5">
              <X className="size-3" />
            </button>
          </div>
        ))}
        <input ref={inputRef} type="file" accept="image/*" capture="environment" multiple hidden
          onChange={(e) => { if (e.target.files && e.target.files.length) onAdd(e.target.files); e.target.value = ""; }} />
        <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()}
          className="size-14 rounded border border-dashed border-border flex items-center justify-center text-muted-foreground hover:border-foreground/40 disabled:opacity-50">
          <Camera className="size-4" />
        </button>
      </div>
    </div>
  );
}

type OccDialogState =
  | { kind: "return"; occ: Occurrence }
  | { kind: "reassign"; occ: Occurrence }
  | { kind: "resolve"; occ: Occurrence }
  | { kind: "part"; occ: Occurrence }
  | { kind: "delete"; occ: Occurrence };


function MachineOccurrencesSection({
  machineId, unitId, currentUserId, canManage, onChanged, product,
}: {
  machineId: string;
  unitId: string;
  currentUserId: string | null;
  canManage: boolean;
  onChanged: () => void;
  product?: Product | null;
}) {
  const careId = useCareIdentity();
  const q = useQuery({
    queryKey: ["care", "occurrences", machineId],
    queryFn: () => fetchMachineOccurrences(machineId),
    enabled: !!machineId,
  });
  const items = q.data ?? [];
  const [busy, setBusy] = useState<string | null>(null);
  const [draftText, setDraftText] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, Record<string, boolean>>>({});
  const [assessPhotos, setAssessPhotos] = useState<Record<string, string[]>>({});
  const [resolvePhotos, setResolvePhotos] = useState<Record<string, string[]>>({});
  const [partPhotos, setPartPhotos] = useState<Record<string, string[]>>({});
  const [dlg, setDlg] = useState<OccDialogState | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [reassignTo, setReassignTo] = useState<string>("");
  const [resolveDiag, setResolveDiag] = useState("");
  const [resolveNotes, setResolveNotes] = useState("");
  const [partReq, setPartReq] = useState("");

  const namesQ = useUserNames(items.flatMap((o) => [o.assumed_by, o.reported_by, o.resolved_by]));
  const names = namesQ.data ?? {};

  const techsQ = useQuery({
    queryKey: ["care", "unit_technicians", unitId],
    enabled: !!unitId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_user_roles")
        .select("user_id")
        .eq("unit_id", unitId)
        .eq("role", "tecnico");
      if (error) throw new Error(error.message);
      const ids = Array.from(new Set(((data ?? []) as any[]).map((r) => r.user_id)));
      if (ids.length === 0) return [] as { id: string; name: string }[];
      const { data: profs, error: pe } = await (supabase as any)
        .from("profiles").select("id, display_name, email").in("id", ids);
      if (pe) throw new Error(pe.message);
      return ((profs ?? []) as any[]).map((p) => ({ id: p.id, name: p.display_name || p.email || "Usuário" }));
    },
  });

  const refetchAll = () => { q.refetch(); onChanged(); };
  const nowIso = () => new Date().toISOString();
  const withEvent = (occ: Occurrence, type: string, note?: string): OccEvent[] =>
    appendOccEvent(occ, type, currentUserId, note);
  const getChecks = (occ: Occurrence) => checks[occ.id] ?? occ.symptom_checks ?? {};
  const allChecked = (occ: Occurrence) => {
    const c = getChecks(occ);
    return occ.symptoms.every((s) => typeof c[s] === "boolean");
  };
  const setCheck = (occ: Occurrence, key: string, val: boolean) => {
    setChecks((prev) => ({ ...prev, [occ.id]: { ...(prev[occ.id] ?? occ.symptom_checks ?? {}), [key]: val } }));
  };

  const uploadTo = async (files: FileList, folder: string, setState: React.Dispatch<React.SetStateAction<Record<string, string[]>>>, occId: string) => {
    if (!currentUserId) return;
    try {
      const arr: string[] = [];
      for (let i = 0; i < files.length; i++) {
        arr.push(await uploadOccPhoto(files[i], folder, currentUserId));
      }
      setState((prev) => ({ ...prev, [occId]: [...(prev[occId] ?? []), ...arr] }));
    } catch (e: any) { toast.error(e?.message ?? "Erro no upload"); }
  };


  const assumeOcc = async (occ: Occurrence) => {
    setBusy(occ.id);
    try {
      const { error } = await (supabase as any).from("care_occurrences").update({
        assumed_by: currentUserId, assumed_at: nowIso(), status: "avaliacao",
        events: withEvent(occ, "assumida"),
      }).eq("id", occ.id);
      if (error) throw new Error(error.message);
      toast.success("Ocorrência assumida"); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const submitReturn = async () => {
    const occ = dlg?.kind === "return" ? dlg.occ : null;
    if (!occ) return;
    const reason = returnReason.trim();
    if (!reason) { toast.error("Informe o motivo"); return; }
    setBusy(occ.id);
    try {
      await (supabase as any).from("care_occurrences").update({
        assumed_by: null, assumed_at: null, status: "aberta",
        events: withEvent(occ, "devolvida", reason),
      }).eq("id", occ.id);
      toast.success("Devolvida à fila"); setDlg(null); setReturnReason(""); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const submitReassign = async () => {
    const occ = dlg?.kind === "reassign" ? dlg.occ : null;
    if (!occ || !reassignTo) return;
    const fromName = occ.assumed_by ? (names[occ.assumed_by] ?? "—") : "—";
    const toName = (techsQ.data ?? []).find((t) => t.id === reassignTo)?.name ?? "—";
    setBusy(occ.id);
    try {
      await (supabase as any).from("care_occurrences").update({
        assumed_by: reassignTo, assumed_at: nowIso(),
        events: withEvent(occ, "reatribuida", `de ${fromName} para ${toName}`),
      }).eq("id", occ.id);
      toast.success("Reatribuída"); setDlg(null); setReassignTo(""); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const startExecution = async (occ: Occurrence) => {
    const diag = (draftText[`diag_${occ.id}`] ?? "").trim();
    if (!diag) { toast.error("Registre o diagnóstico antes de iniciar a execução"); return; }
    if (!allChecked(occ)) { toast.error("Cheque todos os sintomas"); return; }
    setBusy(occ.id);
    try {
      const merged = occ.description ? `${occ.description}\n\n[DIAGNÓSTICO] ${diag}` : `[DIAGNÓSTICO] ${diag}`;
      const payload: any = {
        status: "execucao", description: merged,
        symptom_checks: getChecks(occ),
        assessment_photos: assessPhotos[occ.id] ?? occ.assessment_photos ?? [],
        execution_started_at: nowIso(),
        events: withEvent(occ, "execucao_iniciada"),
      };
      await (supabase as any).from("care_occurrences").update(payload).eq("id", occ.id);
      toast.success("Execução iniciada");
      setDraftText((d) => { const n = { ...d }; delete n[`diag_${occ.id}`]; return n; });
      refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const openResolveNow = (occ: Occurrence) => {
    if (!allChecked(occ)) { toast.error("Cheque todos os sintomas"); return; }
    setResolveDiag((draftText[`diag_${occ.id}`] ?? "").trim());
    setResolveNotes("");
    setDlg({ kind: "resolve", occ });
  };
  const openPart = (occ: Occurrence) => {
    if (!allChecked(occ)) { toast.error("Cheque todos os sintomas"); return; }
    setPartReq("");
    setDlg({ kind: "part", occ });
  };

  const submitResolveNow = async () => {
    const occ = dlg?.kind === "resolve" ? dlg.occ : null;
    if (!occ) return;
    if (!resolveDiag.trim()) { toast.error("Diagnóstico obrigatório"); return; }
    if (!resolveNotes.trim()) { toast.error("Descreva o que foi feito"); return; }
    setBusy(occ.id);
    try {
      const merged = occ.description ? `${occ.description}\n\n[DIAGNÓSTICO] ${resolveDiag.trim()}` : `[DIAGNÓSTICO] ${resolveDiag.trim()}`;
      const now = nowIso();
      const ev1 = withEvent(occ, "resolvida_agora");
      const ev2 = [...ev1, { type: "concluida", by: currentUserId, at: now }];
      await (supabase as any).from("care_occurrences").update({
        description: merged,
        symptom_checks: getChecks(occ),
        assessment_photos: assessPhotos[occ.id] ?? occ.assessment_photos ?? [],
        resolution_photos: resolvePhotos[occ.id] ?? occ.resolution_photos ?? [],
        resolution_notes: resolveNotes.trim(),
        status: "concluida",
        resolved_by: currentUserId, resolved_at: now,
        events: ev2,
      }).eq("id", occ.id);
      await closeMachineIfResolved(occ.machine_id);
      toast.success("Ocorrência concluída");
      setDlg(null); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const submitPart = async () => {
    const occ = dlg?.kind === "part" ? dlg.occ : null;
    if (!occ) return;
    if (!partReq.trim()) { toast.error("Descreva o que precisa"); return; }
    setBusy(occ.id);
    try {
      await (supabase as any).from("care_occurrences").update({
        status: "orcamento",
        symptom_checks: getChecks(occ),
        assessment_photos: assessPhotos[occ.id] ?? occ.assessment_photos ?? [],
        part_request: partReq.trim(),
        part_request_photos: partPhotos[occ.id] ?? [],
        part_status: "solicitada",
        events: withEvent(occ, "pedido_peca"),
      }).eq("id", occ.id);
      toast.success("Aguardando peça");
      setDlg(null); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const concludeExec = async (occ: Occurrence) => {
    const notes = (draftText[`res_${occ.id}`] ?? occ.resolution_notes ?? "").trim();
    if (!notes) { toast.error("Descreva o que foi feito antes de concluir"); return; }
    setBusy(occ.id);
    try {
      const now = nowIso();
      await (supabase as any).from("care_occurrences").update({
        status: "concluida",
        resolution_notes: notes,
        resolution_photos: resolvePhotos[occ.id] ?? occ.resolution_photos ?? [],
        resolved_by: currentUserId, resolved_at: now,
        events: withEvent(occ, "concluida"),
      }).eq("id", occ.id);
      await closeMachineIfResolved(occ.machine_id);
      toast.success("Ocorrência concluída");
      setDraftText((d) => { const n = { ...d }; delete n[`res_${occ.id}`]; return n; });
      refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const cancelOcc = async (occ: Occurrence) => {
    if (!confirm("Cancelar esta ocorrência? A máquina pode voltar ao status verde se não houver outras ocorrências em aberto.")) return;
    setBusy(occ.id);
    try {
      await (supabase as any).from("care_occurrences").update({
        status: "cancelada", resolved_by: currentUserId, resolved_at: nowIso(),
      }).eq("id", occ.id);
      await closeMachineIfResolved(occ.machine_id);
      toast.success("Ocorrência cancelada"); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  /** Reabre uma ocorrência concluída/cancelada: volta para "aberta", sem responsável. */
  const reopenOcc = async (occ: Occurrence) => {
    const reason = window.prompt("Por que está reabrindo esta ocorrência?")?.trim();
    if (!reason) return;
    setBusy(occ.id);
    try {
      const { error } = await (supabase as any).from("care_occurrences").update({
        status: "aberta",
        assumed_by: null,
        assumed_at: null,
        resolved_by: null,
        resolved_at: null,
        execution_started_at: null,
        events: withEvent(occ, "reaberta", reason),
      }).eq("id", occ.id);
      if (error) throw new Error(error.message);
      // Alvo derivado da própria ocorrência reaberta (interdição → parado;
      // interdição parcial de estações ou ressalva → manutenção), nunca rebaixando
      // um status mais grave que já esteja gravado.
      const abertas = [
        ...items.filter((o) => o.id !== occ.id && !OCC_TERMINAL_STATUSES.includes(o.status)),
        { ...occ, status: "aberta" as OccurrenceStatus },
      ];
      const alvo = statusImplicadoPelasOcorrencias(abertas, product?.estacoes);
      const abaixo = statusesAbaixoDe(alvo);
      // statusesAbaixoDe("ok") é [] e .in("status", []) vira sintaxe inválida no
      // PostgREST — se não há status menos grave para sobrescrever, não há update.
      if (abaixo.length > 0) {
        await (supabase as any).from("care_machines")
          .update({ status: alvo })
          .eq("id", occ.machine_id)
          .in("status", abaixo);
      }
      toast.success("Ocorrência reaberta"); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };


  const [deleteAck, setDeleteAck] = useState(false);
  const [deleteMode, setDeleteMode] = useState<OccDeleteMode>("lixeira");
  const openDelete = (occ: Occurrence) => {
    setDeleteAck(false);
    setDeleteMode(careId.isAppAdmin ? "direto" : "lixeira");
    setDlg({ kind: "delete", occ });
  };
  const submitDelete = async () => {
    const occ = dlg?.kind === "delete" ? dlg.occ : null;
    if (!occ) return;
    if (!deleteAck) { toast.error("Confirme que entende que é permanente"); return; }
    setBusy(occ.id);
    try {
      const now = nowIso();
      const isAdmin = careId.isAppAdmin;
      const mode: OccDeleteMode = isAdmin ? deleteMode : "lixeira";
      const finalize = mode === "lixeira"
        ? new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
        : now;
      await (supabase as any).from("care_occurrences").update({
        deleted_at: now,
        deleted_by: currentUserId,
        delete_mode: mode,
        delete_finalize_at: finalize,
      }).eq("id", occ.id);
      // audit line — never for sem_rastro; for lixeira, only at finalize (not now)
      if (mode === "direto") {
        await (supabase as any).from("care_occurrence_audit").insert({
          machine_id: occ.machine_id,
          unit_id: unitId,
          deleted_by: currentUserId,
          mode: "direto",
          occurrence_opened_at: occ.created_at,
        });
      }
      await closeMachineIfResolved(occ.machine_id);
      toast.success(mode === "lixeira" ? "Enviada para a lixeira (10 dias)" : "Ocorrência excluída");
      setDlg(null); setDeleteAck(false); refetchAll();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setBusy(null); }
  };

  const canReassign = careId.canManageUnit(unitId);
  const canDeleteOcc = careId.isAdminOrGG;


  const recurrenceCount90d = (() => {
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    return items.filter((o) => new Date(o.created_at).getTime() >= cutoff).length;
  })();
  const recurrenceSevere = recurrenceCount90d >= 3;

  return (
    <div className="mt-3">
      {recurrenceCount90d >= 2 && (
        <div
          className="mb-2 rounded-md border px-2.5 py-1.5 text-[11px] flex items-center gap-2"
          style={{
            borderColor: recurrenceSevere ? "color-mix(in srgb, var(--destructive) 40%, transparent)" : "color-mix(in srgb, var(--warning) 40%, transparent)",
            background: recurrenceSevere ? "color-mix(in srgb, var(--destructive) 10%, transparent)" : "color-mix(in srgb, var(--warning) 10%, transparent)",
            color: recurrenceSevere ? "var(--destructive)" : "var(--warning)",
          }}
        >
          <AlertTriangle className="size-3.5" />
          <span className="font-semibold">Reincidente · {recurrenceCount90d}ª vez em 90 dias</span>
        </div>
      )}
      {(() => {
        const info = computeStationInterdiction(items, product ?? null);
        if (info.partial) {
          return (
            <div className="mb-2 rounded-md border px-2.5 py-1.5 text-[11px] flex items-center gap-2"
              style={{ borderColor: "color-mix(in srgb, var(--primary) 40%, transparent)", background: "color-mix(in srgb, var(--primary) 10%, transparent)", color: "var(--primary-tinta)" }}>
              <AlertTriangle className="size-3.5" />
              <span className="font-semibold">
                {info.interdictedCount} de {info.total} estações interditadas
              </span>
              <span className="text-muted-foreground">({info.downLabels.join(", ")})</span>
            </div>
          );
        }
        return null;
      })()}

      <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2">
        Ocorrências
      </div>
      {q.isLoading ? (
        <div className="text-xs text-muted-foreground">Carregando…</div>
      ) : items.length === 0 ? (
        <div className="text-xs text-muted-foreground rounded-md border border-dashed border-border p-3">
          Nenhuma ocorrência registrada.
        </div>
      ) : (
        <div className="space-y-2">
          
          {items.map((occ) => {
            const isOpen = !OCC_TERMINAL_STATUSES.includes(occ.status);
            const isPendingInt = occ.interdiction_status === "solicitada" && occ.status === "aberta";
            const color = OCC_STATUS_COLOR[occ.status];
            const mine = occ.assumed_by && occ.assumed_by === currentUserId;
            const assumedByOther = occ.assumed_by && occ.assumed_by !== currentUserId;
            const currentAssessPhotos = assessPhotos[occ.id] ?? occ.assessment_photos ?? [];
            const currentResolvePhotos = resolvePhotos[occ.id] ?? occ.resolution_photos ?? [];
            const currentPartPhotos = partPhotos[occ.id] ?? [];
            const c = getChecks(occ);
            const checksDone = allChecked(occ);
            const routesToGestao = (occ.symptoms ?? []).includes("estofado");
            const isTecnicoOnly = !careId.isAppAdmin
              && careId.roles.length > 0
              && careId.roles.every((r) => r.role === "tecnico");


            return (
              <div
                key={occ.id}
                className={cn(
                  "rounded-lg border p-2.5",
                  isPendingInt ? "border-destructive/50 bg-destructive/5"
                  : isOpen ? "border-warning/40 bg-warning/5"
                  : "border-border bg-muted/20"
                )}
              >
                <div className="flex gap-2.5">
                  {occ.photo_url ? (
                    <CarePhoto src={occ.photo_url} alt="foto" className="size-14 rounded object-cover bg-muted flex-shrink-0 cursor-pointer" onClick={() => openCarePhoto(occ.photo_url)} />
                  ) : (
                    <div className="size-14 rounded bg-muted flex-shrink-0 flex items-center justify-center text-[9px] text-muted-foreground/70">sem foto</div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <div className="text-[11px] text-muted-foreground">{fmtDateTime(occ.created_at)}</div>
                      <div className="flex items-center gap-1.5">
                        {(() => {
                          const evs = occ.events ?? [];
                          const directedToMe = mine
                            && !OCC_TERMINAL_STATUSES.includes(occ.status)
                            && evs.some((e) => e.type === "atribuida")
                            && !evs.some((e) => e.type === "assumida");
                          return directedToMe ? (
                            <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded inline-flex items-center gap-1"
                              style={{ background: "color-mix(in srgb, var(--warning) 13%, transparent)", color: "var(--warning)" }}>
                              <UserCheck className="size-3" /> Direcionada a você
                            </span>
                          ) : null;
                        })()}
                        <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded"
                          style={isPendingInt ? { background: "color-mix(in srgb, var(--destructive) 13%, transparent)", color: "var(--destructive)" } : { background: color.bg, color: color.fg }}>
                          {isPendingInt ? "Interdição solicitada" : OCC_STATUS_LABEL[occ.status]}
                        </span>
                        {canDeleteOcc && (
                          <button
                            type="button"
                            title="Excluir esta ocorrência (a máquina continua)"
                            onClick={(e) => { e.stopPropagation(); openDelete(occ); }}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-destructive/40 text-destructive/90 hover:bg-destructive/10 text-[10px] font-semibold uppercase tracking-wider"
                          >
                            <Trash2 className="size-3" />
                            Excluir ocorrência
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap gap-1">
                      {occ.station_label && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--primary) 13%, transparent)", color: "var(--primary-tinta)" }}>
                          Estação: {occ.station_label}
                        </span>
                      )}
                      {routesToGestao && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--chart-5) 13%, transparent)", color: ROXO }}>
                          Encaminhada à gestão
                        </span>
                      )}
                      {occ.symptoms.map((s) => (
                        <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-muted/60">{chipLabelFor(s)}</span>
                      ))}
                    </div>
                    {occ.description && (
                      <div className="text-xs mt-1 text-foreground/80 whitespace-pre-wrap">{occ.description}</div>
                    )}
                    {occ.part_request && occ.status === "orcamento" && (
                      <div className="text-xs mt-1 text-foreground/80 whitespace-pre-wrap">
                        <span className="font-semibold">Peça/compra: </span>{occ.part_request}
                      </div>
                    )}
                    {occ.resolution_notes && (
                      <div className="text-xs mt-1 text-foreground/80 whitespace-pre-wrap">
                        <span className="font-semibold">O que foi feito: </span>{occ.resolution_notes}
                      </div>
                    )}
                    <div className="text-[10px] text-muted-foreground mt-1">
                      reportado {occ.reported_by === currentUserId ? "por você" : "por outro usuário"}
                      {occ.usage_answer === "interditar" ? " · pediu interdição" : " · uso com ressalva"}
                      {occ.assumed_by && (
                        <> · assumida por {mine ? "você" : (names[occ.assumed_by] ?? "…")}</>
                      )}
                      {occ.resolved_at && ` · encerrada em ${fmtDateTime(occ.resolved_at)}`}
                    </div>
                  </div>
                </div>

                {/* Reabrir (concluída/cancelada) */}
                {canManage && !isOpen && (
                  <div className="mt-2.5 pt-2.5 border-t border-border/60">
                    <Button size="sm" variant="outline" onClick={() => reopenOcc(occ)} disabled={busy === occ.id}>
                      <Undo2 className="size-3.5 mr-1.5" /> Reabrir ocorrência
                    </Button>
                  </div>
                )}

                {/* Lifecycle controls */}
                {canManage && isOpen && !isPendingInt && (
                  <div className="mt-2.5 pt-2.5 border-t border-border/60">
                    {/* aberta + not assumed → Assumir */}
                    {occ.status === "aberta" && !occ.assumed_by && (
                      routesToGestao && isTecnicoOnly ? (
                        <div className="text-[11px] italic" style={{ color: ROXO }}>
                          Encaminhada à gestão — aguardando gestor.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => assumeOcc(occ)} disabled={busy === occ.id}
                            className="text-[var(--background)]" style={{ background: NEVOA }}>
                            <UserCheck className="size-3.5 mr-1.5" /> Assumir ocorrência
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => cancelOcc(occ)} disabled={busy === occ.id}
                            className="text-destructive">
                            <XCircle className="size-3.5 mr-1.5" /> Cancelar
                          </Button>
                        </div>
                      )
                    )}

                    {/* assumida por outro */}
                    {assumedByOther && (occ.status === "avaliacao" || occ.status === "execucao" || occ.status === "orcamento") && (
                      <div className="text-[11px] text-muted-foreground italic">
                        Em andamento com {names[occ.assumed_by!] ?? "outro usuário"}.
                        {canReassign && (
                          <Button size="sm" variant="ghost" className="ml-2 h-7" onClick={() => { setReassignTo(""); setDlg({ kind: "reassign", occ }); }}>
                            <ArrowLeftRight className="size-3.5 mr-1" /> Reatribuir…
                          </Button>
                        )}
                      </div>
                    )}

                    {/* orcamento (mine) */}
                    {mine && occ.status === "orcamento" && (
                      <div className="space-y-2">
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                          <ShoppingCart className="size-3.5" /> Aguardando peça — sem ações de execução.
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => { setReturnReason(""); setDlg({ kind: "return", occ }); }} disabled={busy === occ.id}>
                            <Undo2 className="size-3.5 mr-1.5" /> Devolver à fila
                          </Button>
                          {canReassign && (
                            <Button size="sm" variant="ghost" onClick={() => { setReassignTo(""); setDlg({ kind: "reassign", occ }); }}>
                              <ArrowLeftRight className="size-3.5 mr-1.5" /> Reatribuir…
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* avaliacao (mine) */}
                    {mine && occ.status === "avaliacao" && (
                      <div className="space-y-3">
                        <div>
                          <Label className="text-[11px]">Cheque cada sintoma</Label>
                          <div className="space-y-1 mt-1">
                            {occ.symptoms.map((s) => (
                              <div key={s} className="flex items-center justify-between gap-2 rounded border border-border/60 px-2 py-1.5">
                                <div className="text-xs">{chipLabelFor(s)}</div>
                                <div className="flex gap-1">
                                  <button type="button" onClick={() => setCheck(occ, s, true)}
                                    className={cn("text-[10px] px-2 py-1 rounded border inline-flex items-center gap-1",
                                      c[s] === true ? "border-positive/60 bg-positive/15 text-positive"
                                                     : "border-border text-muted-foreground hover:border-positive/40")}>
                                    <Check className="size-3" /> Confere
                                  </button>
                                  <button type="button" onClick={() => setCheck(occ, s, false)}
                                    className={cn("text-[10px] px-2 py-1 rounded border inline-flex items-center gap-1",
                                      c[s] === false ? "border-destructive/60 bg-destructive/15 text-destructive"
                                                      : "border-border text-muted-foreground hover:border-destructive/40")}>
                                    <X className="size-3" /> Não confere
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <Label className="text-[11px]">Diagnóstico</Label>
                          <Textarea rows={2} placeholder="O que foi identificado…"
                            value={draftText[`diag_${occ.id}`] ?? ""}
                            onChange={(e) => setDraftText((d) => ({ ...d, [`diag_${occ.id}`]: e.target.value }))} />
                        </div>

                        <OccPhotoStrip
                          label="Fotos da avaliação (opcional)"
                          urls={currentAssessPhotos}
                          onAdd={(files) => uploadTo(files, "occ_assessment", setAssessPhotos, occ.id)}
                          onRemove={(i) => setAssessPhotos((p) => ({ ...p, [occ.id]: currentAssessPhotos.filter((_, idx) => idx !== i) }))}
                        />

                        {!checksDone && (
                          <div className="text-[10px] text-muted-foreground italic">Cheque todos os sintomas para habilitar as ações.</div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => startExecution(occ)} disabled={busy === occ.id || !checksDone}
                            className="text-[var(--background)]" style={{ background: ROXO }}>
                            <PlayCircle className="size-3.5 mr-1.5" /> Iniciar execução
                          </Button>
                          <Button size="sm" onClick={() => openResolveNow(occ)} disabled={busy === occ.id || !checksDone}
                            className="bg-positive text-positive-foreground hover:bg-positive/90">
                            <CheckCircle2 className="size-3.5 mr-1.5" /> Resolver agora
                          </Button>
                          <Button size="sm" onClick={() => openPart(occ)} disabled={busy === occ.id || !checksDone}
                            className="bg-primary text-primary-foreground hover:bg-primary/90">
                            <ShoppingCart className="size-3.5 mr-1.5" /> Precisa de peça
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => { setReturnReason(""); setDlg({ kind: "return", occ }); }} disabled={busy === occ.id}>
                            <Undo2 className="size-3.5 mr-1.5" /> Devolver à fila
                          </Button>
                          {canReassign && (
                            <Button size="sm" variant="ghost" onClick={() => { setReassignTo(""); setDlg({ kind: "reassign", occ }); }}>
                              <ArrowLeftRight className="size-3.5 mr-1.5" /> Reatribuir…
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => cancelOcc(occ)} disabled={busy === occ.id}
                            className="text-destructive">
                            <XCircle className="size-3.5 mr-1.5" /> Cancelar
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* execucao (mine) */}
                    {mine && occ.status === "execucao" && (
                      <div className="space-y-3">
                        {occ.part_status === "recebida" && (
                          <div className="flex items-center gap-1.5 text-[11px] rounded px-2 py-1.5 border" style={{ borderColor: "color-mix(in srgb, var(--positive) 40%, transparent)", background: "color-mix(in srgb, var(--positive) 7%, transparent)", color: "var(--positive)" }}>
                            <Package className="size-3.5" /> Peça em mãos · aguardando reparo
                          </div>
                        )}
                        <div>
                          <Label className="text-[11px]">O que foi feito</Label>
                          <Textarea rows={2} placeholder="Descreva a intervenção…"
                            value={draftText[`res_${occ.id}`] ?? occ.resolution_notes ?? ""}
                            onChange={(e) => setDraftText((d) => ({ ...d, [`res_${occ.id}`]: e.target.value }))} />
                        </div>
                        <OccPhotoStrip
                          label="Fotos da execução (opcional)"
                          urls={currentResolvePhotos}
                          onAdd={(files) => uploadTo(files, "occ_resolution", setResolvePhotos, occ.id)}
                          onRemove={(i) => setResolvePhotos((p) => ({ ...p, [occ.id]: currentResolvePhotos.filter((_, idx) => idx !== i) }))}
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => concludeExec(occ)} disabled={busy === occ.id}
                            className="bg-positive text-positive-foreground hover:bg-positive/90">
                            <CheckCircle2 className="size-3.5 mr-1.5" /> Concluir
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => { setReturnReason(""); setDlg({ kind: "return", occ }); }} disabled={busy === occ.id}>
                            <Undo2 className="size-3.5 mr-1.5" /> Devolver à fila
                          </Button>
                          {canReassign && (
                            <Button size="sm" variant="ghost" onClick={() => { setReassignTo(""); setDlg({ kind: "reassign", occ }); }}>
                              <ArrowLeftRight className="size-3.5 mr-1.5" /> Reatribuir…
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => cancelOcc(occ)} disabled={busy === occ.id}
                            className="text-destructive">
                            <XCircle className="size-3.5 mr-1.5" /> Cancelar
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Dialogs */}
      <Dialog open={dlg?.kind === "return"} onOpenChange={(v) => { if (!v) { setDlg(null); setReturnReason(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base flex items-center gap-2"><Undo2 className="size-4" /> Devolver à fila</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label className="text-[11px]">Motivo (obrigatório)</Label>
            <Textarea rows={3} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="Por que está devolvendo?" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDlg(null); setReturnReason(""); }}>Cancelar</Button>
            <Button onClick={submitReturn} disabled={!!busy}>Devolver</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg?.kind === "reassign"} onOpenChange={(v) => { if (!v) { setDlg(null); setReassignTo(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base flex items-center gap-2"><ArrowLeftRight className="size-4" /> Reatribuir</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label className="text-[11px]">Técnico</Label>
            <Select value={reassignTo} onValueChange={setReassignTo}>
              <SelectTrigger><SelectValue placeholder="Escolher técnico…" /></SelectTrigger>
              <SelectContent>
                {(techsQ.data ?? []).map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(techsQ.data ?? []).length === 0 && (
              <div className="text-[11px] text-muted-foreground">Nenhum técnico cadastrado nesta unidade.</div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDlg(null); setReassignTo(""); }}>Cancelar</Button>
            <Button onClick={submitReassign} disabled={!reassignTo || !!busy}>Reatribuir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg?.kind === "resolve"} onOpenChange={(v) => { if (!v) setDlg(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="text-base flex items-center gap-2"><CheckCircle2 className="size-4" /> Resolver agora</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-[11px]">Diagnóstico</Label>
              <Textarea rows={2} value={resolveDiag} onChange={(e) => setResolveDiag(e.target.value)} />
            </div>
            <div>
              <Label className="text-[11px]">O que foi feito</Label>
              <Textarea rows={3} value={resolveNotes} onChange={(e) => setResolveNotes(e.target.value)} />
            </div>
            {dlg?.kind === "resolve" && (
              <OccPhotoStrip
                label="Fotos da execução (opcional)"
                urls={resolvePhotos[dlg.occ.id] ?? []}
                onAdd={(files) => uploadTo(files, "occ_resolution", setResolvePhotos, dlg.occ.id)}
                onRemove={(i) => setResolvePhotos((p) => ({ ...p, [dlg.occ.id]: (p[dlg.occ.id] ?? []).filter((_, idx) => idx !== i) }))}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(null)}>Cancelar</Button>
            <Button onClick={submitResolveNow} disabled={!!busy} className="bg-positive text-positive-foreground hover:bg-positive/90">Concluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg?.kind === "part"} onOpenChange={(v) => { if (!v) setDlg(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="text-base flex items-center gap-2"><ShoppingCart className="size-4" /> Precisa de peça/compra</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-[11px]">O que precisa (obrigatório)</Label>
              <Textarea rows={3} value={partReq} onChange={(e) => setPartReq(e.target.value)} placeholder="Peça, medida, fornecedor sugerido…" />
            </div>
            {dlg?.kind === "part" && (
              <OccPhotoStrip
                label="Fotos (opcional)"
                urls={partPhotos[dlg.occ.id] ?? []}
                onAdd={(files) => uploadTo(files, "occ_part", setPartPhotos, dlg.occ.id)}
                onRemove={(i) => setPartPhotos((p) => ({ ...p, [dlg.occ.id]: (p[dlg.occ.id] ?? []).filter((_, idx) => idx !== i) }))}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(null)}>Cancelar</Button>
            <Button onClick={submitPart} disabled={!!busy} className="bg-primary text-primary-foreground hover:bg-primary/90">Marcar como aguardando peça</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg?.kind === "delete"} onOpenChange={(v) => { if (!v && !busy) { setDlg(null); setDeleteAck(false); } }}>
        <DialogContent className="max-w-md p-0 overflow-hidden">
          <div className="p-4 border-b border-border bg-destructive/10 flex items-start gap-3">
            <div className="size-9 rounded-full bg-destructive/20 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="size-5 text-destructive" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-semibold">Excluir permanentemente esta ocorrência?</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {careId.isAppAdmin
                  ? "Ação de exclusão real — sai do histórico."
                  : "Vai para a lixeira por 10 dias antes de sumir de vez."}
              </div>
            </div>
          </div>
          <div className="p-4 space-y-3">
            <ul className="text-xs text-muted-foreground space-y-1 pl-4 list-disc">
              <li>Não aparece mais nas listas nem na timeline da máquina.</li>
              <li>Cancelar é diferente — mantém no histórico. Isto tira de vez.</li>
              {!careId.isAppAdmin && <li>Enquanto na lixeira, admin ou GG pode recuperar.</li>}
            </ul>
            {careId.isAppAdmin && (
              <div className="space-y-2">
                <Label className="text-[11px]">Modo</Label>
                <div className="grid gap-1.5">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input type="radio" name="delmode" className="mt-0.5" checked={deleteMode === "direto"} onChange={() => setDeleteMode("direto")} />
                    <div>
                      <div className="text-xs font-semibold">Excluir (deixa registro)</div>
                      <div className="text-[11px] text-muted-foreground">Linha de auditoria fica no histórico da máquina.</div>
                    </div>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input type="radio" name="delmode" className="mt-0.5" checked={deleteMode === "sem_rastro"} onChange={() => setDeleteMode("sem_rastro")} />
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground">Apagar sem rastro</div>
                      <div className="text-[11px] text-muted-foreground">Nenhuma linha de auditoria. Só admin.</div>
                    </div>
                  </label>
                </div>
              </div>
            )}
            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <Checkbox checked={deleteAck} onCheckedChange={(v) => setDeleteAck(v === true)} />
              <span className="text-xs">Entendo que é permanente</span>
            </label>
          </div>
          <DialogFooter className="p-3 border-t border-border">
            <Button variant="outline" onClick={() => { setDlg(null); setDeleteAck(false); }} disabled={!!busy}>Cancelar</Button>
            <Button variant="destructive" onClick={submitDelete} disabled={!deleteAck || !!busy}>
              {busy && <Loader2 className="size-4 animate-spin mr-1.5" />}
              <Trash2 className="size-4 mr-1.5" />
              {careId.isAppAdmin && deleteMode === "sem_rastro" ? "Apagar sem rastro" : (careId.isAppAdmin ? "Excluir" : "Excluir permanentemente")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>

  );
}

// ============ Machine History (admin/manager only) ============
type HistoryKind =
  | "reported" | "interdiction_confirmed" | "eval_started" | "exec_started"
  | "concluded" | "cancelled" | "substitution"
  | "assumida" | "devolvida" | "reatribuida" | "avaliacao_iniciada"
  | "execucao_iniciada" | "pedido_peca" | "resolvida_agora" | "checks_done"
  | "compra_assumida" | "peca_comprada" | "peca_recebida";
type HistoryEvent = {
  at: string;
  kind: HistoryKind;
  occ?: Occurrence;
  label: string;
  detail?: string;
  photos?: string[];
};

function parseSubstitutionEvents(notes: string | null): HistoryEvent[] {
  if (!notes) return [];
  const events: HistoryEvent[] = [];
  const re = /\[SUBSTITUIÇÃO (\d{2})\/(\d{2})\/(\d{4})\]\s*(.*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(notes)) !== null) {
    const [, dd, mm, yyyy, rest] = m;
    const iso = new Date(`${yyyy}-${mm}-${dd}T12:00:00`).toISOString();
    events.push({ at: iso, kind: "substitution", label: "Substituição de máquina", detail: rest.trim() });
  }
  return events;
}

const EVENT_LABEL: Record<string, string> = {
  assumida: "Assumida",
  devolvida: "Devolvida à fila",
  reatribuida: "Reatribuída",
  avaliacao_iniciada: "Avaliação iniciada",
  execucao_iniciada: "Execução iniciada",
  pedido_peca: "Peça solicitada",
  resolvida_agora: "Resolvida na avaliação",
  concluida: "Concluída",
  compra_assumida: "Compra assumida",
  peca_comprada: "Peça comprada",
  peca_recebida: "Peça recebida",
  atribuida: "Direcionada",
  reaberta: "Reaberta",
};

function buildHistory(occs: Occurrence[], notes: string | null, names: Record<string, string>): HistoryEvent[] {
  const events: HistoryEvent[] = [];
  for (const o of occs) {
    events.push({ at: o.created_at, kind: "reported", occ: o, label: "Problema reportado" });
    if (o.interdiction_status === "confirmada" && o.interdiction_at) {
      events.push({ at: o.interdiction_at, kind: "interdiction_confirmed", occ: o, label: "Interdição confirmada" });
    }
    // events log
    for (const ev of (o.events ?? [])) {
      const who = ev.by ? (names[ev.by] ?? "…") : "";
      let label = EVENT_LABEL[ev.type] ?? ev.type;
      const kind: HistoryKind =
        ev.type === "assumida" ? "assumida" :
        ev.type === "devolvida" ? "devolvida" :
        ev.type === "reatribuida" ? "reatribuida" :
        ev.type === "atribuida" ? "reatribuida" :
        ev.type === "execucao_iniciada" ? "execucao_iniciada" :
        ev.type === "pedido_peca" ? "pedido_peca" :
        ev.type === "resolvida_agora" ? "resolvida_agora" :
        ev.type === "concluida" ? "concluded" :
        ev.type === "compra_assumida" ? "compra_assumida" :
        ev.type === "peca_comprada" ? "peca_comprada" :
        ev.type === "peca_recebida" ? "peca_recebida" :
        "avaliacao_iniciada";
      let detail = ev.note ?? undefined;
      if (ev.type === "assumida" && who) label = `Assumida por ${who}`;
      if (ev.type === "compra_assumida" && who) label = `Compra assumida por ${who}`;
      if (ev.type === "reatribuida" && ev.note) detail = ev.note;
      if (ev.type === "atribuida") {
        const rawName = (ev.note ?? "").replace(/^direcionada para\s*/i, "").trim();
        const toName = rawName || "usuário";
        label = who ? `Direcionada para ${toName} por ${who}` : `Direcionada para ${toName}`;
        detail = undefined;
      }
      events.push({ at: ev.at, kind, occ: o, label, detail });
    }
    if (o.symptom_checks) {
      const total = o.symptoms.length;
      const conferidos = o.symptoms.filter((s) => o.symptom_checks?.[s] === true).length;
      const anchor = o.assumed_at ?? o.created_at;
      events.push({
        at: anchor, kind: "checks_done", occ: o,
        label: `Sintomas checados (${conferidos}/${total} conferidos)`,
      });
    }
    if ((o.assessment_photos ?? []).length > 0) {
      events.push({
        at: o.execution_started_at ?? o.assumed_at ?? o.created_at,
        kind: "eval_started", occ: o, label: "Fotos da avaliação",
        photos: o.assessment_photos ?? [],
      });
    }
    if ((o.resolution_photos ?? []).length > 0 && o.resolved_at) {
      events.push({
        at: o.resolved_at, kind: "exec_started", occ: o, label: "Fotos da execução",
        photos: o.resolution_photos ?? [],
      });
    }
    if (o.resolved_at) {
      const duration = humanDuration(o.created_at, o.resolved_at);
      if (o.status === "concluida") {
        events.push({ at: o.resolved_at, kind: "concluded", occ: o, label: `Concluída`, detail: `resolvida em ${duration}` });
      } else if (o.status === "cancelada") {
        events.push({ at: o.resolved_at, kind: "cancelled", occ: o, label: "Cancelada" });
      }
    }
  }
  events.push(...parseSubstitutionEvents(notes));
  events.sort((a, b) => (a.at < b.at ? 1 : -1));
  return events;
}

function MachineHistorySection({
  machineId, machineNotes, machineEvents = [],
}: {
  machineId: string;
  machineNotes: string | null;
  machineEvents?: MachineEvent[];
}) {
  const q = useQuery({
    queryKey: ["care", "occurrences", machineId],
    queryFn: () => fetchMachineOccurrences(machineId),
    enabled: !!machineId,
  });
  const items = q.data ?? [];
  const auditQ = useQuery({
    queryKey: ["care", "occ_audit", machineId],
    queryFn: () => fetchAuditByMachineId(machineId),
    enabled: !!machineId,
  });
  const auditItems = auditQ.data ?? [];
  const uidList = useMemo(() => {
    const set = new Set<string>();
    for (const o of items) {
      if (o.assumed_by) set.add(o.assumed_by);
      if (o.reported_by) set.add(o.reported_by);
      if (o.resolved_by) set.add(o.resolved_by);
      for (const ev of (o.events ?? [])) if (ev.by) set.add(ev.by);
    }
    for (const a of auditItems) if (a.deleted_by) set.add(a.deleted_by);
    return Array.from(set);
  }, [items, auditItems]);
  const namesQ = useUserNames(uidList);
  const names = namesQ.data ?? {};
  const events = useMemo(() => buildHistory(items, machineNotes, names), [items, machineNotes, names]);
  const total = items.length;
  const done = items.filter((o) => o.status === "concluida").length;
  const open = items.filter((o) => !OCC_TERMINAL_STATUSES.includes(o.status)).length;


  const kindColor = (k: HistoryEvent["kind"]): string => {
    switch (k) {
      case "reported": return "var(--warning)";
      case "interdiction_confirmed": return "var(--destructive)";
      case "assumida":
      case "avaliacao_iniciada":
      case "eval_started": return NEVOA;
      case "execucao_iniciada":
      case "exec_started": return ROXO;
      case "pedido_peca": return CARE;
      case "resolvida_agora":
      case "concluded": return "var(--positive)";
      case "devolvida":
      case "reatribuida":
      case "checks_done":
      case "cancelled": return "var(--muted-foreground)";
      case "substitution": return CARE;
      case "compra_assumida": return NEVOA;
      case "peca_comprada": return "var(--positive)";
      case "peca_recebida": return "var(--positive)";
      default: return "var(--muted-foreground)";
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground flex items-center gap-1.5">
          <History className="size-3.5" /> Histórico da máquina
        </div>
        <div className="text-[11px] text-muted-foreground">
          {total} {total === 1 ? "ocorrência" : "ocorrências"} · {done} {done === 1 ? "concluída" : "concluídas"} · {open} em aberto
        </div>
      </div>
      {machineEvents.length > 0 && (
        <ol className="relative border-l border-border/60 ml-1.5 space-y-2 mb-3">
          {[...machineEvents].sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? ""))).map((ev, i) => {
            const label =
              ev.type === "aprovada" ? "Máquina aprovada" :
              ev.type === "foto_alterada" ? "Foto alterada" :
              ev.type === "campo_alterado" ? `${ev.field === "color" ? "Cor" : "Nº série"} alterado: ${ev.old ?? "—"} → ${ev.new ?? "—"}` :
              ev.type === "exclusao_solicitada" ? "Exclusão solicitada" :
              ev.type === "mover_solicitado" ? "Movimentação solicitada" :
              ev.type === "mover_aprovado" ? "Movimentação aprovada" :
              ev.type === "mover_recusado" ? "Movimentação recusada" :
              ev.type;
            return (
              <li key={"me-" + i} className="pl-4 relative">
                <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full ring-2 ring-background bg-positive" />
                <div className="text-[11px] text-muted-foreground">{ev.at ? fmtDateTime(ev.at) : ""}</div>
                <div className="text-xs font-semibold">{label}</div>
              </li>
            );
          })}
        </ol>
      )}
      {q.isLoading ? (
        <div className="text-xs text-muted-foreground">Carregando…</div>
      ) : events.length === 0 ? (
        <div className="text-xs text-muted-foreground">{machineEvents.length === 0 ? "Sem eventos registrados." : ""}</div>
      ) : (
        <ol className="relative border-l border-border/60 ml-1.5 space-y-3">
          {events.map((ev, i) => (
            <li key={i} className="pl-4 relative">
              <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full ring-2 ring-background"
                style={{ background: kindColor(ev.kind) }} />
              <div className="text-[11px] text-muted-foreground">{fmtDateTime(ev.at)}</div>
              <div className="text-xs font-semibold" style={{ color: kindColor(ev.kind) }}>{ev.label}</div>
              {ev.occ && ev.kind === "reported" && (
                <div className="mt-1 flex gap-2 items-start">
                  {ev.occ.photo_url ? (
                    <CarePhoto src={ev.occ.photo_url} alt="foto" className="size-10 rounded object-cover bg-muted flex-shrink-0 cursor-pointer"
                      onClick={() => openCarePhoto(ev.occ!.photo_url)} />
                  ) : (
                    <div className="size-10 rounded bg-muted flex-shrink-0" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-1">
                      {ev.occ.station_label && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "color-mix(in srgb, var(--primary) 13%, transparent)", color: "var(--primary-tinta)" }}>
                          Estação: {ev.occ.station_label}
                        </span>
                      )}
                      {ev.occ.symptoms.map((s) => (
                        <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-muted/60">{chipLabelFor(s)}</span>
                      ))}
                    </div>
                    {ev.occ.description && (
                      <div className="text-[11px] mt-1 text-foreground/70 whitespace-pre-wrap">{ev.occ.description}</div>
                    )}
                  </div>
                </div>
              )}
              {ev.photos && ev.photos.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {ev.photos.map((u, k) => (
                    <CarePhoto key={k} src={u} alt="" className="size-10 rounded object-cover cursor-pointer" onClick={() => openCarePhoto(u)} />
                  ))}
                </div>
              )}
              {ev.occ && ev.kind === "concluded" && ev.occ.resolution_notes && (
                <div className="text-[11px] mt-0.5 text-foreground/70 whitespace-pre-wrap">
                  <span className="font-semibold">Feito: </span>{ev.occ.resolution_notes}
                </div>
              )}
              {ev.detail && (
                <div className="text-[11px] mt-0.5 text-muted-foreground">{ev.detail}</div>
              )}
            </li>
          ))}
        </ol>
      )}
      {auditItems.length > 0 && (
        <ol className="relative border-l border-border/60 ml-1.5 space-y-2 mt-3 pt-3 border-t border-border/40">
          {auditItems.map((a) => (
            <li key={"aud-" + a.id} className="pl-4 relative">
              <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full ring-2 ring-background bg-muted-foreground/40" />
              <div className="text-[11px] italic text-muted-foreground">
                1 ocorrência excluída permanentemente por {names[a.deleted_by] ?? "…"} — {fmtDateTime(a.deleted_at)}
              </div>
            </li>
          ))}
        </ol>
      )}

    </div>
  );
}


// ============ Unit Occurrences tab (admin/manager) ============
function UnitOccurrencesView({
  units, machines, products, brandById, modelById, mgByProduct, mgById, selSysById,
  unitId, setUnitId, onOpenMachine, onChanged, fichaMachineId, closeFicha, onOpenProduct, onPositionOnMap, onViewOnMap,
}: {
  units: Unit[];
  machines: Machine[];
  products: Product[];
  brandById: Record<string, Brand | undefined>;
  modelById: Record<string, Model | undefined>;
  mgByProduct: Record<string, MuscleGroup[]>;
  mgById: Record<string, MuscleGroup | undefined>;
  selSysById: Record<string, SelectionSystem | undefined>;
  unitId: string;
  setUnitId: (v: string) => void;
  onOpenMachine: (m: Machine) => void;
  onChanged: () => void;
  fichaMachineId: string | null;
  closeFicha: () => void;
  onOpenProduct: (p: Product) => void;
  onPositionOnMap: (m: Machine) => void;
  onViewOnMap: (m: Machine) => void;
}) {
  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const activeUnitId = unitId || units[0]?.id || "";
  useEffect(() => { if (!unitId && units[0]) setUnitId(units[0].id); }, [unitId, units, setUnitId]);
  const unit = units.find((u) => u.id === activeUnitId);
  const unitMachines = useMemo(() => machines.filter((m) => m.unit_id === activeUnitId), [machines, activeUnitId]);
  const machineIds = useMemo(() => unitMachines.map((m) => m.id), [unitMachines]);
  const careIdOcc = useCareIdentity();
  const canSeeTrash = careIdOcc.isAdminOrGG;
  const [reportMachine, setReportMachine] = useState<Machine | null>(null);

  const occQ = useQuery({
    queryKey: ["care", "unit_occurrences", activeUnitId, machineIds.join(",")],
    queryFn: () => fetchOccurrencesByMachineIds(machineIds),
    enabled: machineIds.length > 0,
  });
  const items = occQ.data ?? [];

  const trashQ = useQuery({
    queryKey: ["care", "unit_trash", activeUnitId, machineIds.join(",")],
    queryFn: () => fetchTrashedOccurrencesByMachineIds(machineIds),
    enabled: canSeeTrash && machineIds.length > 0,
  });
  const trashAll = trashQ.data ?? [];
  const nowMs = Date.now();
  const trashActive = trashAll.filter((o) => o.delete_finalize_at && new Date(o.delete_finalize_at).getTime() > nowMs);
  const trashFinalized = trashAll.filter((o) => o.delete_finalize_at && new Date(o.delete_finalize_at).getTime() <= nowMs);

  // Auto-finalize on load: ensure audit row exists for lixeira items past finalize date
  useEffect(() => {
    if (!canSeeTrash) return;
    if (trashFinalized.length === 0) return;
    (async () => {
      for (const o of trashFinalized) {
        const machine = machines.find((m) => m.id === o.machine_id);
        await ensureAuditForFinalized(o, machine?.unit_id ?? null);
      }
      trashQ.refetch();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trashFinalized.length]);

  const trashNames = useUserNames(trashActive.map((o) => o.deleted_by));
  const [trashBusy, setTrashBusy] = useState<string | null>(null);
  const recoverTrash = async (occ: Occurrence) => {
    setTrashBusy(occ.id);
    try {
      await (supabase as any).from("care_occurrences").update({
        deleted_at: null, deleted_by: null, delete_mode: null, delete_finalize_at: null,
      }).eq("id", occ.id);
      toast.success("Ocorrência recuperada");
      trashQ.refetch(); occQ.refetch(); onChanged();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setTrashBusy(null); }
  };
  const purgeNow = async (occ: Occurrence) => {
    if (!confirm("Apagar agora? Vai inserir a linha de auditoria e some de vez.")) return;
    setTrashBusy(occ.id);
    try {
      const now = new Date().toISOString();
      const machine = machines.find((m) => m.id === occ.machine_id);
      await ensureAuditForFinalized(occ, machine?.unit_id ?? null);
      await (supabase as any).from("care_occurrences").update({
        delete_finalize_at: now,
      }).eq("id", occ.id);
      toast.success("Apagada de vez");
      trashQ.refetch();
    } catch (e: any) { toast.error(e?.message ?? "Erro"); }
    finally { setTrashBusy(null); }
  };
  const daysRemaining = (iso: string) => {
    const diffMs = new Date(iso).getTime() - Date.now();
    const days = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    return days;
  };

  const machineById = useMemo(() => Object.fromEntries(unitMachines.map((m) => [m.id, m])), [unitMachines]);


  const sorted = useMemo(() => {
    return [...items].sort((a, b) => {
      const rank = (o: Occurrence) => {
        const machine = machineById[o.machine_id];
        if (machine?.status === "parado") return 0;
        if (machine?.status === "interdicao_solicitada" || (o.interdiction_status === "solicitada" && o.status === "aberta")) return 1;
        if (!OCC_TERMINAL_STATUSES.includes(o.status)) return 2;
        return 3;
      };
      const ra = rank(a); const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return a.created_at < b.created_at ? 1 : -1;
    });
  }, [items, machineById]);

  const fichaMachine = fichaMachineId ? machines.find((m) => m.id === fichaMachineId) ?? null : null;
  const fichaProduct = fichaMachine ? productById[fichaMachine.product_id] ?? null : null;

  return (
    <main className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">Ocorrências</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manutenção da unidade selecionada.</p>
        </div>
      </div>

      {occQ.isLoading ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : sorted.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nenhuma ocorrência registrada nesta unidade.
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((occ) => {
            const machine = machineById[occ.machine_id];
            const product = machine ? productById[machine.product_id] : null;
            const style = machine ? statusStyleOf(machine.status) : null;
            const color = OCC_STATUS_COLOR[occ.status];
            const isPendingInt = occ.interdiction_status === "solicitada" && occ.status === "aberta";
            const label = isPendingInt ? "Interdição solicitada" : OCC_STATUS_LABEL[occ.status];
            return (
              <button
                key={occ.id}
                type="button"
                onClick={() => machine && onOpenMachine(machine)}
                className="w-full text-left rounded-lg border border-border bg-card hover:bg-muted/40 transition p-3 flex items-center gap-3"
              >
                {style && (
                  <span className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-xs flex-shrink-0"
                    style={{ background: `color-mix(in srgb, ${style.fg} 13%, transparent)`, color: style.fg, border: `1px solid color-mix(in srgb, ${style.fg} 40%, transparent)` }}>
                    {unit ? machineCode(unit.code, machine?.seq_number ?? null) : "—"}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{product?.name ?? "Máquina"}</div>
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {occ.symptoms.slice(0, 4).map((s) => (
                      <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-muted/60">{chipLabelFor(s)}</span>
                    ))}
                    {occ.symptoms.length > 4 && (
                      <span className="text-[10px] text-muted-foreground">+{occ.symptoms.length - 4}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded"
                    style={isPendingInt ? { background: "color-mix(in srgb, var(--destructive) 13%, transparent)", color: "var(--destructive)" } : { background: color.bg, color: color.fg }}>
                    {label}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{ageSince(occ.created_at)}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {canSeeTrash && trashActive.length > 0 && (
        <section className="mt-6 rounded-lg border border-border p-3">
          <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
            <Trash2 className="size-3.5" /> Lixeira · {trashActive.length}
          </div>
          <div className="space-y-2">
            {trashActive.map((occ) => {
              const machine = machineById[occ.machine_id];
              const product = machine ? productById[machine.product_id] : null;
              const style = machine ? statusStyleOf(machine.status) : null;
              const days = occ.delete_finalize_at ? daysRemaining(occ.delete_finalize_at) : 0;
              const deleter = occ.deleted_by ? ((trashNames.data ?? {})[occ.deleted_by] ?? "…") : "—";
              return (
                <div key={occ.id} className="rounded-lg border border-border/70 bg-muted/20 p-3 flex items-center gap-3">
                  {style && (
                    <span className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-xs flex-shrink-0"
                      style={{ background: `color-mix(in srgb, ${style.fg} 13%, transparent)`, color: style.fg, border: `1px solid color-mix(in srgb, ${style.fg} 40%, transparent)` }}>
                      {unit ? machineCode(unit.code, machine?.seq_number ?? null) : "—"}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{product?.name ?? "Máquina"}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      Excluída em {occ.deleted_at ? fmtDateTime(occ.deleted_at) : "—"} por {deleter}
                    </div>
                    <div className="text-[11px] text-warning flex items-center gap-1 mt-0.5">
                      <Clock className="size-3" /> apaga em {days} {days === 1 ? "dia" : "dias"}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    <Button size="sm" variant="outline" onClick={() => recoverTrash(occ)} disabled={trashBusy === occ.id}>
                      <RotateCcw className="size-3.5 mr-1.5" /> Recuperar
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => purgeNow(occ)} disabled={trashBusy === occ.id}>
                      <Trash2 className="size-3.5 mr-1.5" /> Apagar agora
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}



      <MachineFichaDialog
        machine={fichaMachine}
        onOpenChange={(v) => { if (!v) closeFicha(); }}
        units={units}
        product={fichaProduct}
        brand={fichaProduct?.brand_id ? brandById[fichaProduct.brand_id] ?? null : null}
        model={fichaProduct?.model_id ? modelById[fichaProduct.model_id] ?? null : null}
        mgs={fichaMachine ? (mgByProduct[fichaMachine.product_id] ?? []) : []}
        mgById={mgById}
        selSysById={selSysById}
        onSaved={() => { onChanged(); occQ.refetch(); }}
        onOpenProduct={onOpenProduct}
        onViewOnMap={(m) => { closeFicha(); onViewOnMap(m); }}
        onReport={(m) => { closeFicha(); setReportMachine(m); }}
        hideMachineDelete
      />

      <ReportProblemDialog
        machine={reportMachine}
        product={reportMachine ? productById[reportMachine.product_id] ?? null : null}
        unit={reportMachine ? units.find((u) => u.id === reportMachine.unit_id) ?? null : null}
        onOpenChange={(v) => { if (!v) setReportMachine(null); }}
        onDone={() => { setReportMachine(null); onChanged(); occQ.refetch(); }}
      />
    </main>
  );
}


function ManualSeqEditor({
  machine, unit, canManage,
}: {
  machine: Machine;
  unit: Unit;
  canManage: boolean;
}) {
  const qc = useQueryClient();
  const machinesQ = useQuery({ queryKey: ["care", "machines"], queryFn: fetchMachines });
  const [editing, setEditing] = useState<boolean>(machine.seq_number == null);
  const [val, setVal] = useState<string>(machine.seq_number != null ? String(machine.seq_number) : "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEditing(machine.seq_number == null);
    setVal(machine.seq_number != null ? String(machine.seq_number) : "");
  }, [machine.id, machine.seq_number]);

  if (!canManage || unit.initialized_at != null) return null;

  const usedSet = new Set(
    (machinesQ.data ?? [])
      .filter((m) => m.unit_id === unit.id && m.id !== machine.id && m.seq_number != null)
      .map((m) => m.seq_number as number),
  );

  const n = val === "" ? null : parseInt(val, 10);
  const isValidRange = n != null && Number.isFinite(n) && n > 0 && n <= 9999;
  const isDup = n != null && usedSet.has(n);
  const canSubmit = isValidRange && !isDup && !saving;

  const submit = async () => {
    if (!canSubmit || n == null) return;
    setSaving(true);
    try {
      const { error } = await (supabase as any)
        .from("care_machines").update({ seq_number: n }).eq("id", machine.id);
      if (error) {
        if ((error as any).code === "23505") {
          toast.error("Esse número já está em uso nesta unidade.");
        } else {
          throw new Error(error.message);
        }
        return;
      }
      toast.success(`Código definido: ${unit.code}-MAQ-${String(n).padStart(3, "0")}`);
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["care"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao definir código");
    } finally {
      setSaving(false);
    }
  };

  const removeCode = async () => {
    setSaving(true);
    try {
      const { error } = await (supabase as any)
        .from("care_machines").update({ seq_number: null }).eq("id", machine.id);
      if (error) throw new Error(error.message);
      toast.success("Código removido");
      setVal("");
      setEditing(true);
      qc.invalidateQueries({ queryKey: ["care"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao remover");
    } finally {
      setSaving(false);
    }
  };

  if (!editing && machine.seq_number != null) {
    return (
      <div className="mt-1 flex items-center gap-2 flex-wrap">
        <span
          className="font-mono text-xs px-2 py-1 rounded font-semibold"
          style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
        >
          {unit.code}-MAQ-{seqLabel(machine.seq_number)}
        </span>
        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold bg-muted text-muted-foreground">
          definido
        </span>
        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setEditing(true)} disabled={saving}>
          Editar código
        </Button>
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={removeCode} disabled={saving}>
          Remover
        </Button>
      </div>
    );
  }

  const hint =
    val === "" ? { text: "Digite o número da máquina.", cls: "text-muted-foreground" }
    : isDup ? { text: `O número ${seqLabel(n)} já é de outra máquina nesta unidade.`, cls: "text-destructive" }
    : isValidRange ? { text: `Vai virar ${unit.code}-MAQ-${seqLabel(n)}.`, cls: "text-positive" }
    : { text: "Número inválido.", cls: "text-destructive" };

  return (
    <div className="mt-1">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-mono text-xs text-muted-foreground">{unit.code}-MAQ-</span>
        <Input
          value={val}
          onChange={(e) => setVal(e.target.value.replace(/\D/g, "").slice(0, 4))}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }}
          inputMode="numeric"
          placeholder="015"
          className="h-7 w-20 font-mono text-xs"
          disabled={saving}
        />
        <Button size="sm" className="h-7 px-2 text-xs" onClick={submit} disabled={!canSubmit}>
          Definir código
        </Button>
        {machine.seq_number != null && (
          <Button
            size="sm" variant="ghost" className="h-7 px-2 text-xs"
            onClick={() => { setEditing(false); setVal(String(machine.seq_number)); }}
            disabled={saving}
          >
            Cancelar
          </Button>
        )}
      </div>
      <div className={cn("text-[11px] mt-1", hint.cls)}>{hint.text}</div>
    </div>
  );
}


function MachineFichaDialog({
  machine, onOpenChange, units, product, brand, model, mgs, mgById, selSysById, onSaved, onOpenProduct, onViewOnMap, onPositionOnMap, onReplace, onReport, hideMachineDelete,
}: {
  machine: Machine | null;
  onOpenChange: (v: boolean) => void;
  units: Unit[];
  product: Product | null;
  brand: Brand | null;
  model: Model | null;
  mgs: MuscleGroup[];
  mgById: Record<string, MuscleGroup | undefined>;
  selSysById: Record<string, SelectionSystem | undefined>;
  onSaved: () => void;
  onOpenProduct: (p: Product) => void;
  onViewOnMap: (m: Machine) => void;
  onPositionOnMap?: (m: Machine) => void;
  onReplace?: (m: Machine) => void;
  onReport?: (m: Machine) => void;
  hideMachineDelete?: boolean;
}) {
  const profileQ = useMyProfile();
  const careId = useCareIdentity();
  // Código curto da unidade para o QR da etiqueta (opção B, 13/12/2026)
  const unidadesQR = useUnidadesDoQR();
  const codigoQrDaUnidade = (careUnitId: string | null | undefined) =>
    (unidadesQR.data ?? []).find((u) => u.care_unit_id === careUnitId)?.codigo_qr ?? null;
  // Gestão: mesmo gate usado pelas outras ações de gestão da máquina (admin/GG/gerente_unidade/líder).
  // Técnico NÃO edita cadastro da ficha — mantém só "Reportar problema".
  const canManage = (!!profileQ.data && (profileQ.data.role === "admin" || profileQ.data.role === "manager"))
    || (!!machine && careId.canManageUnit(machine.unit_id));
  // Líderes têm cadastro travado após aprovação: campos só leitura e alterações via solicitação.
  const liderLocked = !!machine && machine.seq_number != null && careId.isLiderOnly(machine.unit_id);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  useEffect(() => {
    getLocalUser().then(({ data }) => setCurrentUid(data.user?.id ?? null));
  }, []);
  const open = machine !== null;
  const [serial, setSerial] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [temEngraxamentoM, setTemEngraxamentoM] = useState<boolean | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [changeReqField, setChangeReqField] = useState<"serial_number" | "color" | null>(null);

  useEffect(() => {
    if (machine) {
      setSerial(machine.serial_number ?? "");
      setColor(machine.color ?? null);
      setTemEngraxamentoM(machine.tem_engraxamento ?? null);
      setNotes(machine.notes ?? "");
    }
  }, [machine]);

  const save = async () => {
    if (!machine) return;
    setSaving(true);
    try {
      const isApproved = !!machine.approved_at;
      const payload: any = {
        notes: notes.trim() || null,
      };
      // Cor e série são editáveis se a máquina ainda não foi aprovada,
      // ou se o usuário pode gerenciar a unidade e não está no modo líder-travado.
      if (!isApproved || (canManage && !liderLocked)) {
        payload.serial_number = serial.trim() || null;
        payload.color = color;
        payload.tem_engraxamento = temEngraxamentoM;
      }
      const { error } = await (supabase as any).from("care_machines").update(payload).eq("id", machine.id);
      if (error) throw new Error(error.message);
      toast.success("Máquina atualizada");
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const [delOpen, setDelOpen] = useState(false);

  // ---- Foto real da instância ----
  const [uploadingReal, setUploadingReal] = useState(false);
  const [removingReal, setRemovingReal] = useState(false);
  const [showCatalogPhoto, setShowCatalogPhoto] = useState(false);
  const realFileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadRealPhoto = async (file: File) => {
    if (!machine) return;
    if (!file.type.startsWith("image/")) { toast.error("Selecione uma imagem"); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error("Imagem muito grande (máx. 8MB)"); return; }
    setUploadingReal(true);
    try {
      const { data: userData, error: uErr } = await getLocalUser();
      if (uErr || !userData?.user) throw new Error("Você precisa estar autenticado");
      const extRaw = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const ext = extRaw || (file.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `machines/${machine.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("care-photos").upload(path, file, {
        cacheControl: "3600", upsert: false, contentType: file.type || `image/${ext}`,
      });
      if (upErr) throw new Error(upErr.message);
      const { error: updErr } = await (supabase as any)
        .from("care_machines").update({ photo_url: path }).eq("id", machine.id);
      if (updErr) throw new Error(updErr.message);
      await appendMachineEvent(machine.id, { type: "foto_alterada", by: userData.user.id, at: new Date().toISOString() });
      toast.success("Foto real atualizada");
      setShowCatalogPhoto(false);
      onSaved();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro no upload");
    } finally {
      setUploadingReal(false);
    }
  };
  const removeRealPhoto = async () => {
    if (!machine) return;
    setRemovingReal(true);
    try {
      const { error } = await (supabase as any)
        .from("care_machines").update({ photo_url: null }).eq("id", machine.id);
      if (error) throw new Error(error.message);
      const { data: uData } = await getLocalUser();
      await appendMachineEvent(machine.id, { type: "foto_alterada", by: uData.user?.id ?? null, at: new Date().toISOString() });
      toast.success("Foto real removida");
      setShowCatalogPhoto(false);
      onSaved();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao remover");
    } finally {
      setRemovingReal(false);
    }
  };


  const currentUnit = units.find((u) => u.id === machine?.unit_id);
  const parentIds = new Set(mgs.map((g) => g.parent_id).filter((x): x is string => !!x));
  const visibleMgs = mgs.filter((g) => !parentIds.has(g.id));
  const selSys = product?.selection_system_id ? selSysById[product.selection_system_id] : undefined;
  const loadLabel = product?.load_type === "bateria" ? "Bateria de peso" : product?.load_type === "anilheiro" ? "Anilheiro" : product?.load_type === "bateria_anilheiro" ? "Bateria + Anilheiro" : product?.load_type === "motor_eletronico" ? "Motor eletrônico" : null;
  const voltageLabel = product?.electric && product?.voltage ? (product.voltage === "bivolt" ? "Bivolt" : `${product.voltage}V`) : null;

  const Tag = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "care" | "conj" }) => {
    const style =
      tone === "care" ? { background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT } :
      tone === "conj" ? CONJ :
      undefined;
    return (
      <span
        className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold bg-muted text-muted-foreground"
        style={style}
      >
        {children}
      </span>
    );
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono text-base">
            {machine && currentUnit ? machineCode(currentUnit.code, machine.seq_number) : "Máquina"}
          </DialogTitle>
          {machine && machine.seq_number == null && (!canManage || !currentUnit || currentUnit.initialized_at != null) && (
            <div className="text-[11px] text-muted-foreground mt-0.5">código será gerado ao iniciar a unidade</div>
          )}
          {machine && currentUnit && (
            <ManualSeqEditor machine={machine} unit={currentUnit} canManage={canManage} />
          )}
        </DialogHeader>

        {/* Header block */}
        {product && (
          <div className="flex gap-4 border border-border rounded-xl p-3 bg-muted/30">
            <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
              {(() => {
                const realUrl = machine?.photo_url ?? null;
                const catalogUrl = product.photo_url;
                const showCatalog = showCatalogPhoto && !!catalogUrl && !!realUrl;
                const mainUrl = showCatalog ? catalogUrl : (realUrl ?? catalogUrl);
                const isCatalogMain = !realUrl || showCatalog;
                return (
                  <>
                    <div className="size-24 rounded-lg bg-muted flex items-center justify-center overflow-hidden relative">
                      {mainUrl ? (
                        <CarePhoto src={mainUrl} alt={product.name} className="w-full h-full object-contain" />
                      ) : (
                        <ImageIcon className="size-8 text-muted-foreground/40" />
                      )}
                      {isCatalogMain && catalogUrl && (
                        <div className="absolute bottom-1 right-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider font-semibold bg-black/60 text-white/90">
                          <ImageIcon className="size-3" /> Catálogo
                        </div>
                      )}
                    </div>
                    {realUrl && catalogUrl && (
                      <button
                        type="button"
                        onClick={() => setShowCatalogPhoto((v) => !v)}
                        className="size-8 rounded border border-border bg-muted flex items-center justify-center overflow-hidden hover:border-foreground/40 transition"
                        title={showCatalog ? "Ver foto real" : "Ver foto do catálogo"}
                      >
                        <CarePhoto
                          src={showCatalog ? realUrl : catalogUrl}
                          alt=""
                          className="w-full h-full object-contain"
                        />
                      </button>
                    )}
                    {canManage && machine && (
                      <div className="flex flex-col gap-1 w-24">
                        <input
                          ref={realFileInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadRealPhoto(f); e.target.value = ""; }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px] px-2"
                          disabled={uploadingReal || removingReal}
                          onClick={() => realFileInputRef.current?.click()}
                        >
                          {uploadingReal ? <Loader2 className="size-3 animate-spin mr-1" /> : <Camera className="size-3 mr-1" />}
                          {realUrl ? "Trocar foto real" : "Adicionar foto real"}
                        </Button>
                        {realUrl && (
                          <button
                            type="button"
                            onClick={removeRealPhoto}
                            disabled={removingReal || uploadingReal}
                            className="text-[10px] text-muted-foreground hover:text-destructive transition inline-flex items-center gap-1 justify-center"
                          >
                            {removingReal ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                            Remover foto real
                          </button>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-base leading-tight">
                {product.name}
                {product.secondary_name && (
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">{product.secondary_name}</span>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                <MarcaLinha marca={brand?.name} resto={[model?.name, product.manufacturer_code]} />
              </div>
              {machine?.color && (
                <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                  Cor: <ColorLabel color={machine.color} size={12} />
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                <Tag tone="care">{sectorLabel(product.sector)}</Tag>
                {product.is_conjugated && <Tag tone="conj">Conjugada</Tag>}
                {visibleMgs.map((g) => (
                  <Tag key={g.id}>{g.name}</Tag>
                ))}
                {loadLabel && <Tag>{loadLabel}</Tag>}
                {voltageLabel && <Tag>{voltageLabel}</Tag>}
                {selSys && <Tag>{selSys.name}</Tag>}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => { onOpenChange(false); onOpenProduct(product); }}
                  className="inline-flex items-center gap-1 text-xs hover:underline"
                  style={{ color: CARE_TXT }}
                >
                  <Link2 className="size-3" /> Ver produto no catálogo
                </button>
                {product.manufacturer_url && (
                  <a
                    href={product.manufacturer_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs hover:underline"
                    style={{ color: CARE_TXT }}
                  >
                    <ExternalLink className="size-3" /> Ver no site do fabricante
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Individual data */}
        <div className="mt-2">
          <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2">
            Dados individuais
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(() => {
              const roLocked = !canManage || liderLocked;
              return (
            <>
            <div>
              <Label className="flex items-center gap-1.5">
                Nº de série (fabricante)
                {liderLocked && canManage && <Lock className="size-3 text-muted-foreground" aria-hidden />}
              </Label>
              {canManage ? (
                <div className="flex items-center gap-1.5">
                  <Input
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    placeholder="Opcional"
                    readOnly={liderLocked}
                    className={liderLocked ? "bg-muted/40 cursor-not-allowed" : undefined}
                  />
                  {serial.trim() !== "" && <SerialCopyButton value={serial.trim()} />}
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-1.5 text-sm">
                  {serial.trim() !== "" ? (
                    <>
                      <span className="text-foreground">{serial.trim()}</span>
                      <SerialCopyButton value={serial.trim()} />
                    </>
                  ) : (
                    <span className="text-muted-foreground">Não informado</span>
                  )}
                </div>
              )}

              {liderLocked && canManage && (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground">Travado após aprovação — solicite alteração</span>
                  <button
                    type="button"
                    className="text-[11px] font-medium hover:underline"
                    style={{ color: CARE_TXT }}
                    onClick={() => setChangeReqField("serial_number")}
                  >
                    Solicitar alteração
                  </button>
                </div>
              )}
              {!canManage && (
                <div className="mt-1 text-[10px] text-muted-foreground">Somente gestão pode editar o cadastro.</div>
              )}
            </div>
            <div>
              <Label className="flex items-center gap-1.5">
                Cor <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
                {liderLocked && canManage && <Lock className="size-3 text-muted-foreground" aria-hidden />}
              </Label>
              {!canManage ? (
                <div className="mt-1.5 text-sm">
                  {machine?.color
                    ? <ColorLabel color={machine.color} size={18} />
                    : <span className="text-muted-foreground">Não definida</span>}
                </div>
              ) : (
                <div className={"mt-1.5" + (liderLocked ? " pointer-events-none opacity-70" : "")}>
                  <ColorSelector value={color} onChange={setColor} fallbackLabel={machine?.color ?? null} />
                </div>
              )}
              {liderLocked && canManage && (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground">Travado após aprovação — solicite alteração</span>
                  <button
                    type="button"
                    className="text-[11px] font-medium hover:underline"
                    style={{ color: CARE_TXT }}
                    onClick={() => setChangeReqField("color")}
                  >
                    Solicitar alteração
                  </button>
                </div>
              )}
            </div>
            {product?.sector === "musculacao" && (
              <div className="sm:col-span-2">
                <EngraxamentoField
                  product={product}
                  value={temEngraxamentoM}
                  onChange={setTemEngraxamentoM}
                  editable={canManage && !liderLocked}
                />
              </div>
            )}
            </>
              );
            })()}
            <div>
              <Label>Status</Label>
              <div className="mt-1.5">
                {(() => {
                  const s = MACHINE_STATUSES.find((x) => x.value === machine?.status);
                  if (!s) return <span className="text-xs text-muted-foreground">—</span>;
                  return (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold"
                      style={{ background: s.bg, color: s.fg }}
                    >
                      {s.label}
                    </span>
                  );
                })()}
                <div className="text-[10px] text-muted-foreground mt-1">definido pelas ocorrências</div>
              </div>
            </div>
            <div>
              <Label>Unidade</Label>
              <div className="mt-1.5 text-sm text-foreground">
                {currentUnit ? `${currentUnit.name} (${currentUnit.code})` : "—"}
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>Observações</Label>
              {canManage ? (
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Anotações livres sobre esta máquina (opcional)"
                  rows={3}
                />
              ) : (
                <div className="mt-1.5 text-sm whitespace-pre-wrap">
                  {notes.trim() !== "" ? (
                    <span className="text-foreground">{notes}</span>
                  ) : (
                    <span className="text-muted-foreground">Sem observações</span>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Position on map */}
        {machine && (
          <div className="mt-3 rounded-lg border border-border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <div className="font-semibold text-foreground/80 flex items-center gap-1.5">
                <MapPin className="size-3.5" style={{ color: CARE_TXT }} />
                Posição no mapa
              </div>
              <div className="mt-1.5">
                {machine.map_x != null && machine.map_y != null ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs font-medium"
                    style={{ borderColor: CARE, background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                  >
                    <Layers className="size-3.5" />
                    {FLOOR_LABELS[machine.map_floor ?? ""] ?? machine.map_floor ?? "Andar"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-dashed border-border bg-muted/30 text-muted-foreground text-xs font-medium">
                    <MapPin className="size-3.5" />
                    Fora do mapa
                  </span>
                )}
              </div>
            </div>
            {machine.map_x != null && machine.map_y != null ? (
              <button
                type="button"
                onClick={() => onViewOnMap(machine)}
                className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-medium transition hover:opacity-80"
                style={{ color: CARE_TXT }}
              >
                <Eye className="size-3.5" />
                Ver no mapa
              </button>
            ) : (
              (careId.isAdminOrGG || careId.isGestaoUnit(machine.unit_id) || careId.isLiderOnly(machine.unit_id)) && onPositionOnMap && (
                <button
                  type="button"
                  onClick={() => onPositionOnMap!(machine)}
                  className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-semibold uppercase tracking-wider px-2.5 h-8 rounded-md transition hover:opacity-90"
                  style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT, border: `1px solid color-mix(in srgb, ${CARE} 33%, transparent)` }}
                >
                  <MapPin className="size-3.5" />
                  Posicionar no mapa
                </button>
              )
            )}
          </div>
        )}

        {/* Etiqueta e QR */}
        {machine && (
          <MachineQrSection
            code={currentUnit && machine.seq_number != null ? machineCode(currentUnit.code, machine.seq_number) : null}
            codigoQr={codigoQrDaUnidade(machine.unit_id)}
            productName={product?.name ?? ""}
            labelName={product?.label_name ?? null}
            canManage={careId.canManageUnit(machine.unit_id)}
          />
        )}

        {/* Ocorrências */}
        {machine && (
          <MachineOccurrencesSection
            machineId={machine.id}
            unitId={machine.unit_id}
            currentUserId={currentUid}
            canManage={canManage}
            onChanged={onSaved}
            product={product}
          />
        )}

        {/* Histórico (admin/manager) */}
        {machine && canManage && (
          <MachineHistorySection machineId={machine.id} machineNotes={machine.notes} machineEvents={machine.events ?? []} />
        )}

        {/* Placeholder */}
        <div className="mt-3 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground/70">Pendente (em breve): </span>
          compra e garantia · orçamento e aprovação de ocorrências.
        </div>



        <DialogFooter className="flex-wrap gap-2 mt-2">
          {machine && !hideMachineDelete && (careId.isAdminOrGG || careId.isGestaoUnit(machine.unit_id)) && (
            <Button
              variant="outline"
              onClick={() => setDelOpen(true)}
              disabled={saving}
              className="text-destructive hover:bg-destructive hover:text-destructive-foreground mr-auto"
            >
              <Trash2 className="size-4 mr-1.5" />
              {careId.isAdminOrGG ? "Excluir máquina" : (machine.delete_requested_at ? "Exclusão solicitada" : "Solicitar exclusão da máquina")}
            </Button>
          )}
          {onReport && machine && (
            <Button
              variant="outline"
              onClick={() => { if (machine) onReport(machine); }}
              disabled={saving}
              className="border-warning/50 text-warning hover:bg-warning/10"
            >
              <AlertTriangle className="size-4 mr-1.5" /> Reportar problema
            </Button>
          )}
          {onReplace && machine && currentUnit?.initialized_at != null && machine.seq_number != null && (
            <Button
              variant="outline"
              onClick={() => { if (machine) onReplace(machine); }}
              disabled={saving}
            >
              <Replace className="size-4 mr-1.5" /> Substituir…
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>{canManage ? "Cancelar" : "Fechar"}</Button>
          {canManage && (
            <Button
              onClick={save}
              disabled={saving}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              {saving && <Loader2 className="size-4 animate-spin mr-1.5" />}
              Salvar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <DeleteMachinesDialog
      open={delOpen}
      onOpenChange={setDelOpen}
      items={machine && product && currentUnit ? [{
        id: machine.id,
        seq: machine.seq_number,
        productName: product.name,
        code: machineCode(currentUnit.code, machine.seq_number),
        unitName: currentUnit.name,
      }] : []}
      mode={careId.isAdminOrGG ? "delete" : "request"}
      onDeleted={() => { onSaved(); onOpenChange(false); }}
    />
    <RequestChangeDialog
      open={changeReqField !== null}
      onOpenChange={(v) => { if (!v) setChangeReqField(null); }}
      machine={machine}
      field={changeReqField}
      onSubmitted={() => { setChangeReqField(null); onSaved(); }}
    />
    </>
  );

}

function RequestChangeDialog({
  open, onOpenChange, machine, field, onSubmitted,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  machine: Machine | null;
  field: "serial_number" | "color" | null;
  onSubmitted: () => void;
}) {
  const [newVal, setNewVal] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open && machine && field) {
      setNewVal(field === "serial_number" ? (machine.serial_number ?? "") : (machine.color ?? null));
      setReason("");
    }
  }, [open, machine, field]);
  const submit = async () => {
    if (!machine || !field) return;
    if (!reason.trim()) { toast.error("Descreva o motivo"); return; }
    const oldVal = field === "serial_number" ? (machine.serial_number ?? null) : (machine.color ?? null);
    const nv = field === "serial_number" ? ((newVal ?? "").toString().trim() || null) : newVal;
    if (nv === oldVal) { toast.error("O novo valor precisa ser diferente"); return; }
    setBusy(true);
    try {
      const { data: uData } = await getLocalUser();
      const uid = uData.user?.id ?? null;
      const { error } = await (supabase as any).from("care_machine_changes").insert({
        machine_id: machine.id,
        requested_by: uid,
        field,
        old_value: oldVal,
        new_value: nv,
        reason: reason.trim(),
        status: "pendente",
      });
      if (error) throw new Error(error.message);
      toast.success("Solicitação enviada");
      onSubmitted();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao enviar");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="size-4" /> Solicitar alteração de {field === "serial_number" ? "número de série" : "cor"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {field === "serial_number" ? (
            <div>
              <Label>Novo número de série</Label>
              <Input value={newVal ?? ""} onChange={(e) => setNewVal(e.target.value)} placeholder="Novo valor" />
            </div>
          ) : (
            <div>
              <Label>Nova cor</Label>
              <div className="mt-1.5">
                <ColorSelector value={newVal} onChange={setNewVal} fallbackLabel={machine?.color ?? null} />
              </div>
            </div>
          )}
          <div>
            <Label>Motivo (obrigatório)</Label>
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Por que precisa alterar?" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancelar</Button>
          <Button onClick={submit} disabled={busy} className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold">
            {busy && <Loader2 className="size-4 animate-spin mr-1.5" />}
            Enviar solicitação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================
// MapView — planta baixa da unidade + pinos de máquinas
// ============================================================

// Point-in-polygon test against an SVG path "M x y L x y ... Z M x y L x y ... Z"
function parsePathPolygons(d: string): { x: number; y: number }[][] {
  const polys: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  const tokens = d.match(/[MLZmlz]|-?\d*\.?\d+/g) ?? [];
  let i = 0;
  let cmd = "";
  while (i < tokens.length) {
    const t = tokens[i];
    if (/[MLZmlz]/.test(t)) {
      if ((t === "Z" || t === "z") && cur.length > 0) {
        polys.push(cur);
        cur = [];
      }
      cmd = t;
      i++;
      continue;
    }
    const x = parseFloat(tokens[i]!);
    const y = parseFloat(tokens[i + 1]!);
    i += 2;
    if (cmd === "M" && cur.length > 0) {
      polys.push(cur);
      cur = [];
    }
    cur.push({ x, y });
  }
  if (cur.length > 0) polys.push(cur);
  return polys;
}

function pointInPolygon(px: number, py: number, poly: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInZone(px: number, py: number, d: string) {
  const polys = parsePathPolygons(d);
  return polys.some((p) => pointInPolygon(px, py, p));
}

// ============= Floorplan edit helpers =============
type EPoint = { x: number; y: number };
type EZone = { name: string; maq?: boolean; points: EPoint[] };

function edgeIsHorizontal(a: EPoint, b: EPoint): boolean {
  return Math.abs(a.y - b.y) <= Math.abs(a.x - b.x);
}
function pointsToPathD(pts: EPoint[]): string {
  if (pts.length === 0) return "";
  const r = (n: number) => Math.round(n * 100) / 100;
  let d = `M ${r(pts[0].x)} ${r(pts[0].y)}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${r(pts[i].x)} ${r(pts[i].y)}`;
  return d + " Z";
}
function polySignedArea(pts: EPoint[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return a / 2;
}
function polyAreaAbs(pts: EPoint[]): number { return Math.abs(polySignedArea(pts)); }
function polyCentroid(pts: EPoint[]): EPoint {
  const a = polySignedArea(pts);
  if (Math.abs(a) < 1e-6) {
    const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return { x: mx, y: my };
  }
  let cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const cross = pts[i].x * pts[j].y - pts[j].x * pts[i].y;
    cx += (pts[i].x + pts[j].x) * cross;
    cy += (pts[i].y + pts[j].y) * cross;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}
const UNIT_TO_M = 0.1;
const fmtM = (n: number) => `${(n * UNIT_TO_M).toFixed(2).replace(".", ",")} m`;
const fmtM2 = (n: number) => `${(n * UNIT_TO_M * UNIT_TO_M).toFixed(1).replace(".", ",")} m²`;
function zoneToEPoints(z: FloorZone): EPoint[] {
  const polys = parsePathPolygons(z.d);
  return (polys[0] ?? []).map((p) => ({ x: p.x, y: p.y }));
}
function floorZonesToEZones(zones: FloorZone[] | undefined): EZone[] {
  return (zones ?? []).map((z) => ({ name: z.name, maq: z.maq, points: zoneToEPoints(z) }));
}
function ezonesToFloorZones(ez: EZone[]): FloorZone[] {
  return ez.map((z) => {
    const area = Math.round(polyAreaAbs(z.points) * UNIT_TO_M * UNIT_TO_M * 10) / 10;
    const c = polyCentroid(z.points);
    return {
      name: z.name,
      area,
      maq: z.maq,
      d: pointsToPathD(z.points),
      cx: Math.round(c.x * 100) / 100,
      cy: Math.round(c.y * 100) / 100,
    };
  });
}
function editMoveEdge(pts: EPoint[], ei: number, delta: number): EPoint[] {
  const n = pts.length;
  const horiz = edgeIsHorizontal(pts[ei], pts[(ei + 1) % n]);
  const out = pts.map((p) => ({ ...p }));
  if (horiz) { out[ei].y += delta; out[(ei + 1) % n].y += delta; }
  else { out[ei].x += delta; out[(ei + 1) % n].x += delta; }
  return out;
}
function editMoveVertex(pts: EPoint[], vi: number, nx: number, ny: number): EPoint[] {
  const n = pts.length;
  const out = pts.map((p) => ({ ...p }));
  const cur = out[vi];
  const prev = out[(vi - 1 + n) % n];
  const next = out[(vi + 1) % n];
  const prevHoriz = edgeIsHorizontal(prev, cur);
  const nextHoriz = edgeIsHorizontal(cur, next);
  cur.x = nx; cur.y = ny;
  if (prevHoriz) prev.y = ny; else prev.x = nx;
  if (nextHoriz) next.y = ny; else next.x = nx;
  return out;
}
function editDeleteEdge(pts: EPoint[], ei: number): EPoint[] | null {
  const n = pts.length;
  if (n <= 4) return null;
  const a = pts[ei], b = pts[(ei + 1) % n];
  const prev = pts[(ei - 1 + n) % n];
  const next = pts[(ei + 2) % n];
  const horiz = edgeIsHorizontal(a, b);
  const corner: EPoint = horiz ? { x: prev.x, y: next.y } : { x: next.x, y: prev.y };
  const startIdx = (ei - 1 + n) % n;
  const out: EPoint[] = [prev, corner];
  let i = (ei + 2) % n;
  while (i !== startIdx) { out.push(pts[i]); i = (i + 1) % n; }
  return out;
}
function editSplitEdge(pts: EPoint[], ei: number): EPoint[] {
  const n = pts.length;
  const a = pts[ei], b = pts[(ei + 1) % n];
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const out: EPoint[] = [];
  for (let i = 0; i < n; i++) {
    out.push(pts[i]);
    if (i === ei) { out.push({ x: mx, y: my }); out.push({ x: mx, y: my }); }
  }
  return out;
}

// Parse a wall path 'd' into axis-aligned line segments (skips diagonals).
function parseWallSegments(d: string | undefined): { horiz: { y: number; x0: number; x1: number }[]; vert: { x: number; y0: number; y1: number }[] } {
  const H: { y: number; x0: number; x1: number }[] = [];
  const V: { x: number; y0: number; y1: number }[] = [];
  if (!d) return { horiz: H, vert: V };
  const polys = parsePathPolygons(d);
  for (const poly of polys) {
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1];
      if (Math.abs(a.y - b.y) < 0.02 && Math.abs(a.x - b.x) > 0.02) {
        H.push({ y: (a.y + b.y) / 2, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x) });
      } else if (Math.abs(a.x - b.x) < 0.02 && Math.abs(a.y - b.y) > 0.02) {
        V.push({ x: (a.x + b.x) / 2, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
      }
    }
  }
  return { horiz: H, vert: V };
}

// AABB of a polygon
function polyBBox(pts: EPoint[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y; if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y; }
  return { x0, y0, x1, y1 };
}

// True if two rectilinear polygons touch (share edge segment) or overlap.
function polygonsTouchOrOverlap(a: EPoint[], b: EPoint[], eps = 0.16): boolean {
  const ba = polyBBox(a), bb = polyBBox(b);
  if (ba.x1 < bb.x0 - eps || bb.x1 < ba.x0 - eps || ba.y1 < bb.y0 - eps || bb.y1 < ba.y0 - eps) return false;
  // Overlap: any centroid of a's cell inside b OR vice-versa (cheap heuristic via bbox center)
  if (pointInPolygon((ba.x0 + ba.x1) / 2, (ba.y0 + ba.y1) / 2, b)) return true;
  if (pointInPolygon((bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2, a)) return true;
  // Any vertex of a inside b?
  for (const p of a) if (pointInPolygon(p.x, p.y, b)) return true;
  for (const p of b) if (pointInPolygon(p.x, p.y, a)) return true;
  // Touching: sample edges of a — do midpoints or interior samples land inside b?
  // Fallback: try cell rasterization detection.
  const union = unionRectilinearPolygons(a, b, eps);
  return union != null && union.length > 0;
}

// Union of two rectilinear polygons via cell rasterization on their shared X/Y grid.
// Returns the outer loop of the merged polygon, or null if disjoint.
function unionRectilinearPolygons(a: EPoint[], b: EPoint[], eps = 0.16): EPoint[] | null {
  // Snap coordinates from both polygons into shared axis values within eps.
  const snapAxis = (vals: number[]): { snapped: number[]; map: (v: number) => number } => {
    const sorted = [...vals].sort((x, y) => x - y);
    const groups: number[] = [];
    for (const v of sorted) {
      if (groups.length === 0 || Math.abs(v - groups[groups.length - 1]) > eps) groups.push(v);
    }
    return { snapped: groups, map: (v: number) => {
      let best = groups[0], bd = Math.abs(v - groups[0]);
      for (const g of groups) { const d = Math.abs(v - g); if (d < bd) { bd = d; best = g; } }
      return best;
    }};
  };
  const xs = snapAxis([...a.map(p => p.x), ...b.map(p => p.x)]);
  const ys = snapAxis([...a.map(p => p.y), ...b.map(p => p.y)]);
  const A = a.map(p => ({ x: xs.map(p.x), y: ys.map(p.y) }));
  const B = b.map(p => ({ x: xs.map(p.x), y: ys.map(p.y) }));
  const gx = xs.snapped, gy = ys.snapped;
  const nx = gx.length - 1, ny = gy.length - 1;
  if (nx <= 0 || ny <= 0) return null;
  // Mark cells inside A ∪ B using centroid point-in-polygon.
  const cell = new Uint8Array(nx * ny);
  for (let iy = 0; iy < ny; iy++) {
    const cy = (gy[iy] + gy[iy + 1]) / 2;
    for (let ix = 0; ix < nx; ix++) {
      const cx = (gx[ix] + gx[ix + 1]) / 2;
      if (pointInPolygon(cx, cy, A) || pointInPolygon(cx, cy, B)) cell[iy * nx + ix] = 1;
    }
  }
  const has = (ix: number, iy: number) => (ix < 0 || iy < 0 || ix >= nx || iy >= ny) ? 0 : cell[iy * nx + ix];
  // Collect boundary edges as directed segments (CCW around filled area).
  // For each horizontal edge between rows iy-1 (below) and iy (above): if above filled & below empty → edge goes right; if below filled & above empty → edge goes left.
  type Edge = { a: EPoint; b: EPoint };
  const edges: Edge[] = [];
  const key = (p: EPoint) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`;
  for (let iy = 0; iy <= ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const above = has(ix, iy);
      const below = has(ix, iy - 1);
      if (above && !below) edges.push({ a: { x: gx[ix + 1], y: gy[iy] }, b: { x: gx[ix], y: gy[iy] } });
      else if (below && !above) edges.push({ a: { x: gx[ix], y: gy[iy] }, b: { x: gx[ix + 1], y: gy[iy] } });
    }
  }
  for (let ix = 0; ix <= nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      const right = has(ix, iy);
      const left = has(ix - 1, iy);
      if (right && !left) edges.push({ a: { x: gx[ix], y: gy[iy] }, b: { x: gx[ix], y: gy[iy + 1] } });
      else if (left && !right) edges.push({ a: { x: gx[ix], y: gy[iy + 1] }, b: { x: gx[ix], y: gy[iy] } });
    }
  }
  if (edges.length === 0) return null;
  // Chain edges by start-point.
  const byStart = new Map<string, Edge[]>();
  for (const e of edges) {
    const k = key(e.a);
    const arr = byStart.get(k); if (arr) arr.push(e); else byStart.set(k, [e]);
  }
  // Build loops; pick the longest (outer boundary).
  const loops: EPoint[][] = [];
  const used = new Set<Edge>();
  for (const start of edges) {
    if (used.has(start)) continue;
    const loop: EPoint[] = [start.a];
    let cur = start;
    let safety = edges.length * 2;
    while (safety-- > 0) {
      used.add(cur);
      loop.push(cur.b);
      if (key(cur.b) === key(start.a)) break;
      const nexts = byStart.get(key(cur.b));
      if (!nexts || nexts.length === 0) break;
      // Pick the edge continuing straight if any, else first unused.
      let picked: Edge | null = null;
      const dxc = cur.b.x - cur.a.x, dyc = cur.b.y - cur.a.y;
      for (const cand of nexts) {
        if (used.has(cand)) continue;
        const cdx = cand.b.x - cand.a.x, cdy = cand.b.y - cand.a.y;
        if (Math.sign(cdx) === Math.sign(dxc) && Math.sign(cdy) === Math.sign(dyc)) { picked = cand; break; }
        if (!picked) picked = cand;
      }
      if (!picked) break;
      cur = picked;
    }
    if (loop.length >= 4) loops.push(loop);
  }
  if (loops.length === 0) return null;
  // Simplify: remove duplicate closing point + collinear consecutive vertices.
  const outer = loops.reduce((best, l) => (Math.abs(polySignedArea(l)) > Math.abs(polySignedArea(best)) ? l : best), loops[0]);
  const pts = outer[outer.length - 1] && outer[0] && key(outer[outer.length - 1]) === key(outer[0]) ? outer.slice(0, -1) : outer;
  const simp: EPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    const d1x = cur.x - prev.x, d1y = cur.y - prev.y;
    const d2x = next.x - cur.x, d2y = next.y - cur.y;
    if (Math.abs(d1x * d2y - d1y * d2x) < 1e-6 && (d1x * d2x + d1y * d2y) > 0) continue;
    simp.push(cur);
  }
  return simp.length >= 4 ? simp : null;
}

function translatePoints(pts: EPoint[], dx: number, dy: number): EPoint[] {
  return pts.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}


function segmentsIntersect(
  p1: { x: number; y: number }, p2: { x: number; y: number },
  p3: { x: number; y: number }, p4: { x: number; y: number },
) {
  const ccw = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) =>
    (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
  return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
}

function rectCorners(cx: number, cy: number, w: number, h: number, rotDeg: number) {
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const hw = w / 2, hh = h / 2;
  return ([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]] as const).map(([x, y]) => ({
    x: cx + x * cos - y * sin,
    y: cy + x * sin + y * cos,
  }));
}

// Validate a rotated rectangle: all sample points inside SOME maq zone, no sample
// inside any blocked zone, and no rect-edge intersects any blocked polygon edge.
function isValidMachineRect(
  cx: number, cy: number, w: number, h: number, rotDeg: number,
  zones: FloorZone[] | undefined,
) {
  if (!zones) return false;
  const corners = rectCorners(cx, cy, w, h, rotDeg);
  const mids: { x: number; y: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    mids.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  const samples = [...corners, ...mids, { x: cx, y: cy }];
  for (const s of samples) {
    if (!zones.some((z) => z.maq && pointInZone(s.x, s.y, z.d))) return false;
    if (zones.some((z) => !z.maq && pointInZone(s.x, s.y, z.d))) return false;
  }
  const rectEdges: [{ x: number; y: number }, { x: number; y: number }][] =
    corners.map((a, i) => [a, corners[(i + 1) % 4]]);
  for (const z of zones) {
    if (z.maq) continue;
    const polys = parsePathPolygons(z.d);
    for (const poly of polys) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        for (const [c, d] of rectEdges) {
          if (segmentsIntersect(a, b, c, d)) return false;
        }
      }
    }
  }
  return true;
}

function machineFootprint(prod?: Product | null): { w: number; h: number } {
  // Fallback unificado com a prévia do cadastro: 100 cm por eixo, independente.
  // Eixos mantidos: length_cm → horizontal (w), width_cm → vertical (h).
  return {
    w: (prod?.length_cm ?? 100) / 10,
    h: (prod?.width_cm ?? 100) / 10,
  };
}

type DelItem = { id: string; seq: number | null; productName: string; code: string; unitName: string };

function DeleteMachinesDialog({
  open, onOpenChange, items, onDeleted, mode = "delete",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  items: DelItem[];
  onDeleted: () => void;
  mode?: "delete" | "request";
}) {
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) { setAck(false); setBusy(false); } }, [open]);
  if (!open || items.length === 0) return null;
  const many = items.length > 1;
  const first = items[0];
  const unitName = first.unitName;
  const anySeq = items.some((i) => i.seq != null);
  const Pill = ({ seq }: { seq: number | null }) => (
    <div className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-[13px] flex-shrink-0"
      style={{ background: "color-mix(in srgb, var(--positive) 34%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 45%, transparent)", color: "var(--positive)", letterSpacing: "0.5px" }}>
      {seqLabel(seq)}
    </div>
  );
  const doDelete = async () => {
    setBusy(true);
    try {
      const ids = items.map((x) => x.id);
      if (mode === "request") {
        const { data: uData } = await getLocalUser();
        const uid = uData.user?.id ?? null;
        const { error } = await (supabase as any).from("care_machines")
          .update({ delete_requested_at: new Date().toISOString(), delete_requested_by: uid })
          .in("id", ids);
        if (error) throw new Error(error.message);
        toast.success(many ? `${items.length} exclusões solicitadas` : "Exclusão solicitada");
      } else {
        const { error } = await (supabase as any).from("care_machines").delete().in("id", ids);
        if (error) throw new Error(error.message);
        if (many) toast.success(`${items.length} máquinas excluídas`);
        else if (first.seq == null) toast.success(`Máquina excluída da unidade`);
        else toast.success(`${first.code} excluída da unidade`);
      }
      onDeleted();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao processar");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); }}>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        <div className="p-4 border-b border-border bg-destructive/10 flex items-start gap-3">
          <div className="size-9 rounded-full bg-destructive/20 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="size-5 text-destructive" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-semibold">
              {mode === "request"
                ? (many ? `Solicitar exclusão de ${items.length} máquinas?` : "Solicitar exclusão desta máquina?")
                : (many ? `Excluir ${items.length} máquinas?` : "Excluir esta máquina?")}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {mode === "request" ? "Um admin ou gerente geral vai revisar." : "Ação permanente, sem volta."}
            </div>
          </div>
        </div>
        <div className="p-4 space-y-3">
          <div className="rounded-lg bg-muted/40 border border-border p-2 space-y-1.5 max-h-40 overflow-y-auto">
            {items.map((it) => (
              <div key={it.id} className="flex items-center gap-2.5">
                <Pill seq={it.seq} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{it.productName}</div>
                  <div className="font-mono text-[11px] text-muted-foreground truncate">{it.code} · {it.unitName}</div>
                </div>
              </div>
            ))}
          </div>
          <ul className="text-xs text-muted-foreground space-y-1 pl-4 list-disc">
            {many ? (
              <>
                <li>Saem da unidade {unitName} e do mapa</li>
                {anySeq && <li>Os números não serão reutilizados</li>}
                <li>Séries, cores e observações registradas serão perdidas</li>
                <li>Futuros históricos de manutenção ficarão sem vínculo</li>
              </>
            ) : (
              <>
                <li>Sai da unidade {unitName} e do mapa</li>
                {first.seq != null && <li>O número {String(first.seq).padStart(3, "0")} não será reutilizado</li>}
                <li>Série, cor e observações registradas serão perdidas</li>
                <li>Futuro histórico de manutenção ficará sem vínculo</li>
              </>
            )}
          </ul>
          {mode === "delete" && (
            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <Checkbox checked={ack} onCheckedChange={(v) => setAck(v === true)} />
              <span className="text-xs">Entendo que a exclusão é permanente</span>
            </label>
          )}
        </div>
        <DialogFooter className="p-3 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancelar</Button>
          <Button variant="destructive" disabled={(mode === "delete" && !ack) || busy} onClick={doDelete}>
            {busy && <Loader2 className="size-4 animate-spin mr-1.5" />}
            {mode === "request" ? "Solicitar exclusão" : "Excluir de vez"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


function InitializeUnitDialog({
  open, onOpenChange, unit, unitMachines, productById, modelById, onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  unit: Unit | null;
  unitMachines: Machine[];
  productById: Record<string, Product | undefined>;
  modelById: Record<string, Model | undefined>;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [carenciaDays, setCarenciaDays] = useState<number | null>(30);
  // Floors present on this unit's machines (empty string = "sem andar").
  const detectedFloors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of unitMachines) {
      const k = m.map_floor && m.map_floor !== "" ? m.map_floor : "";
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [unitMachines]);

  const initialOrder = useMemo(() => {
    const keys = Array.from(detectedFloors.keys());
    if (unit?.floor_order && unit.floor_order.length > 0) {
      const seen = new Set<string>();
      const ordered: string[] = [];
      for (const k of unit.floor_order) {
        if (detectedFloors.has(k) && !seen.has(k)) { ordered.push(k); seen.add(k); }
      }
      for (const k of sortFloorsDefault(keys)) {
        if (!seen.has(k)) { ordered.push(k); seen.add(k); }
      }
      return ordered;
    }
    return sortFloorsDefault(keys);
  }, [detectedFloors, unit?.floor_order]);

  const [order, setOrder] = useState<string[]>(initialOrder);
  useEffect(() => { setOrder(initialOrder); }, [initialOrder]);

  // Prévia das faixas por andar. Só as máquinas SEM código são numeradas, e
  // elas começam DEPOIS do maior código existente — as já definidas à mão são mantidas.
  const preview = useMemo(() => {
    if (!open || !unit || unitMachines.length === 0) {
      return { rows: [] as { key: string; label: string; count: number; pending: number; from: number; to: number }[], orderedMachines: [] as Machine[] };
    }
    const productName = (m: Machine) => productById[m.product_id]?.name ?? "";
    const productModel = (m: Machine) => {
      const p = productById[m.product_id];
      const mid = p?.model_id;
      return mid ? (modelById[mid]?.name ?? "") : "";
    };
    const sectorIdx = (m: Machine) => {
      const s = productById[m.product_id]?.sector;
      const i = SECTORS.findIndex((x) => x.value === s);
      return i < 0 ? 999 : i;
    };
    const floorIdx = (m: Machine) => {
      const k = m.map_floor && m.map_floor !== "" ? m.map_floor : "";
      const i = order.indexOf(k);
      return i < 0 ? order.length + defaultFloorRank(k || null) : i;
    };
    const machinesSorted = [...unitMachines].sort((a, b) => {
      const df = floorIdx(a) - floorIdx(b);
      if (df !== 0) return df;
      const ds = sectorIdx(a) - sectorIdx(b);
      if (ds !== 0) return ds;
      const dp = productName(a).localeCompare(productName(b));
      if (dp !== 0) return dp;
      const dm = productModel(a).localeCompare(productModel(b));
      if (dm !== 0) return dm;
      return a.id.localeCompare(b.id);
    });
    const byFloor = new Map<string, Machine[]>();
    for (const k of order) byFloor.set(k, []);
    for (const m of machinesSorted) {
      const k = m.map_floor && m.map_floor !== "" ? m.map_floor : "";
      if (!byFloor.has(k)) byFloor.set(k, []);
      byFloor.get(k)!.push(m);
    }
    const existingMaxInner = unitMachines.reduce(
      (acc, m) => (m.seq_number != null && m.seq_number > acc ? m.seq_number : acc), 0
    );
    let seq = existingMaxInner + 1;
    const rows: { key: string; label: string; count: number; pending: number; from: number; to: number }[] = [];
    for (const k of order) {
      const list = byFloor.get(k) ?? [];
      if (list.length === 0) continue;
      const label = k === "" ? "Sem andar" : floorLabel(k);
      const pend = list.filter((m) => m.seq_number == null || m.seq_number === 0).length;
      if (pend === 0) {
        rows.push({ key: k, label, count: list.length, pending: 0, from: 0, to: 0 });
        continue;
      }
      const from = seq;
      const to = seq + pend - 1;
      seq = to + 1;
      rows.push({ key: k, label, count: list.length, pending: pend, from, to });
    }
    return { rows, orderedMachines: machinesSorted };
  }, [open, unit, order, unitMachines, productById, modelById]);

  if (!open || !unit) return null;

  const move = (idx: number, dir: -1 | 1) => {
    setOrder((prev) => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      const tmp = next[idx]; next[idx] = next[j]; next[j] = tmp;
      return next;
    });
  };

  const pad = (n: number) => String(n).padStart(3, "0");
  const N = unitMachines.length;
  const pendingCount = unitMachines.filter((m) => m.seq_number == null || m.seq_number === 0).length;
  const codedCount = N - pendingCount;
  const existingMax = unitMachines.reduce(
    (acc, m) => (m.seq_number != null && m.seq_number > acc ? m.seq_number : acc), 0
  );
  const firstCode = `${unit.code}-MAQ-${pad(existingMax + 1)}`;
  const lastCode = `${unit.code}-MAQ-${pad(existingMax + pendingCount)}`;
  const allCoded = pendingCount === 0;
  const someCoded = codedCount > 0 && pendingCount > 0;

  const doInit = async () => {
    setBusy(true);
    try {
      // Só atribui às máquinas ainda sem código (protege as etiquetas já definidas).
      const pending = preview.orderedMachines.filter((m) => m.seq_number == null || m.seq_number === 0);
      let nextSeq = 0;
      for (const m of pending) {
        // O número sai do banco (com trava por unidade), nunca da lista em cache.
        for (let tentativa = 0; tentativa < 2; tentativa++) {
          const { data: seq, error: seqErr } = await (supabase as any)
            .rpc("care_next_machine_seq", { p_unit_id: unit.id });
          if (seqErr) throw new Error(seqErr.message);
          const { error } = await (supabase as any)
            .from("care_machines").update({ seq_number: seq as number }).eq("id", m.id);
          if (!error) { nextSeq = seq as number; break; }
          if ((error as any).code !== "23505" || tentativa === 1) throw new Error(error.message);
        }
      }
      const savedOrder = order.length > 0 ? order : null;
      const trainingUntilISO = carenciaDays == null
        ? null
        : new Date(Date.now() + carenciaDays * 86400_000).toISOString();
      const { error: uErr } = await (supabase as any)
        .from("care_units")
        .update({ initialized_at: new Date().toISOString(), floor_order: savedOrder, training_until: trainingUntilISO })
        .eq("id", unit.id);
      if (uErr) throw new Error(uErr.message);
      void nextSeq; // o contador da unidade já é mantido por care_next_machine_seq
      toast.success(
        pending.length > 0
          ? `${unit.name} iniciada — ${pending.length} código(s) gerado(s)`
          : `${unit.name} iniciada — todas já tinham código`
      );
      onDone();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao iniciar unidade");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); }}>
      <DialogContent
        className="max-w-lg p-0 overflow-hidden text-foreground border-0"
        style={{ background: "var(--card)" }}
      >
        <div
          className="p-4 border-b flex items-start gap-3"
          style={{ background: "color-mix(in srgb, var(--primary) 10%, transparent)", borderColor: "var(--border)" }}
        >
          <div
            className="size-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--primary) 20%, transparent)", color: "var(--primary-tinta)" }}
          >
            <Rocket className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-semibold">Iniciar {unit.name}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {allCoded
                ? "Todas as máquinas já têm código — iniciar só trava a unidade."
                : "Defina a ordem dos andares. Os códigos serão atribuídos nessa sequência."}
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4 text-sm max-h-[60vh] overflow-y-auto">
          <p className="text-foreground">
            {allCoded ? (
              <>Todas as <span className="font-mono font-semibold">{N}</span> máquina(s) já têm código. Iniciar apenas <span className="font-semibold">trava a unidade</span> — nenhum código muda.</>
            ) : someCoded ? (
              <><span className="font-mono font-semibold">{codedCount}</span> já têm código (serão mantidas). <span className="font-mono font-semibold">{pendingCount}</span> sem código receberão <span className="font-mono font-semibold">{firstCode}</span> → <span className="font-mono font-semibold">{lastCode}</span>.</>
            ) : (
              <><span className="font-mono font-semibold">{pendingCount}</span> máquina(s) receberão códigos definitivos (<span className="font-mono font-semibold">{firstCode}</span> em diante).</>
            )}
          </p>
          {!allCoded && (
            <p className="text-[11px] text-muted-foreground">
              Número provisório, confirmado ao salvar — quem decide é o banco, no momento da gravação.
            </p>
          )}

          {!allCoded && (
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Ordem dos andares</div>
              {order.length === 0 ? (
                <div className="text-muted-foreground text-xs">Nenhum andar detectado.</div>
              ) : (
                <ul className="space-y-1.5">
                  {order.map((k, i) => {
                    const row = preview.rows.find((r) => r.key === k);
                    const count = detectedFloors.get(k) ?? 0;
                    return (
                      <li
                        key={k || "_nofloor"}
                        className="flex items-center gap-2 rounded-md px-3 py-2"
                        style={{ background: "var(--background)", border: "1px solid var(--border)" }}
                      >
                        <div className="w-6 text-center text-xs text-muted-foreground">{i + 1}</div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">
                            {k === "" ? "Sem andar" : floorLabel(k)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {count} máquina(s)
                            {row && row.pending > 0 ? (
                              <>
                                {" · "}
                                <span className="font-mono text-primary">
                                  MAQ-{pad(row.from)} → MAQ-{pad(row.to)}
                                </span>
                              </>
                            ) : row && row.pending === 0 ? (
                              <>{" · "}<span className="text-muted-foreground">todas já têm código</span></>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => move(i, -1)}
                            disabled={i === 0 || busy}
                            className="size-6 flex items-center justify-center rounded border text-foreground hover:text-primary disabled:opacity-30 disabled:hover:text-foreground"
                            style={{ borderColor: "var(--border)", background: "var(--card)" }}
                            title="Subir"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            onClick={() => move(i, +1)}
                            disabled={i === order.length - 1 || busy}
                            className="size-6 flex items-center justify-center rounded border text-foreground hover:text-primary disabled:opacity-30 disabled:hover:text-foreground"
                            style={{ borderColor: "var(--border)", background: "var(--card)" }}
                            title="Descer"
                          >
                            ▼
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {!allCoded && (
            <div
              className="rounded-md px-3 py-2 text-xs"
              style={{ background: "color-mix(in srgb, var(--primary) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)", color: "var(--primary-tinta)" }}
            >
              A ordem dos códigos é definida agora. Depois de iniciada e com os adesivos impressos, reordenar exigiria renumerar tudo. Confira antes de confirmar.
            </div>
          )}

          {allCoded && (
            <div
              className="rounded-md px-3 py-2 text-xs"
              style={{ background: "color-mix(in srgb, var(--positive) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 25%, transparent)", color: "var(--positive)" }}
            >
              Todos os códigos já foram definidos manualmente. Iniciar apenas trava a unidade — nada é renumerado.
            </div>
          )}

          {/* Carência de implantação */}
          <div
            className="rounded-lg p-3 space-y-3"
            style={{ background: "color-mix(in srgb, var(--primary) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--primary) 35%, transparent)" }}
          >
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4" style={{ color: "var(--primary-tinta)" }} />
              <div className="text-sm font-semibold" style={{ color: "var(--primary-tinta)" }}>Carência de implantação</div>
            </div>
            <p className="text-xs text-foreground leading-relaxed">
              Nos primeiros dias a equipe ainda está aprendendo a usar. Durante a carência, as preventivas já aparecem pra treinar, mas nada conta como vencida e não dispara alarme nem WhatsApp de atraso — ninguém é cobrado enquanto pega o jeito. Escolha um período condizente com o treinamento da equipe.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[15, 30, 45, 60, 90].map((d) => {
                const active = carenciaDays === d;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={busy}
                    onClick={() => setCarenciaDays(d)}
                    className="text-xs font-medium rounded-full px-3 py-1 border transition"
                    style={{
                      background: active ? "var(--primary)" : "var(--card)",
                      color: active ? "var(--primary-foreground)" : "var(--foreground)",
                      borderColor: active ? "var(--primary)" : "var(--border)",
                    }}
                  >
                    {d} dias{d === 30 ? " · recomendado" : ""}
                  </button>
                );
              })}
            </div>
            {carenciaDays != null ? (
              <div
                className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs"
                style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)" }}
              >
                <CalendarDays className="size-3.5" style={{ color: "var(--primary-tinta)" }} />
                Em implantação até{" "}
                <span className="font-semibold" style={{ color: "var(--primary-tinta)" }}>
                  {new Date(Date.now() + carenciaDays * 86400_000).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}
                </span>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">Iniciando sem carência — cobranças ativas desde o primeiro dia.</div>
            )}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setCarenciaDays(carenciaDays == null ? 30 : null)}
                className="text-[11px] text-muted-foreground hover:text-primary underline-offset-2 hover:underline"
              >
                {carenciaDays == null ? "Voltar para carência recomendada" : "Iniciar sem carência"}
              </button>
              <span className="text-[10px] text-muted-foreground">
                Você pode estender ou encerrar a carência a qualquer momento.
              </span>
            </div>
          </div>
        </div>


        <DialogFooter
          className="p-3 border-t"
          style={{ borderColor: "var(--border)", background: "var(--background)" }}
        >
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancelar</Button>
          <Button onClick={doInit} disabled={busy || N === 0} className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold">
            {busy && <Loader2 className="size-4 animate-spin mr-1.5" />}
            Confirmar e iniciar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// ============ Mobile bottom sheet: tap a machine on the map ============
function MobileMachineSheet({
  machineId, onOpenChange, machines, products, unit, canManage, onReport, onOpenFicha, onChanged,
}: {
  machineId: string | null;
  onOpenChange: (v: boolean) => void;
  machines: Machine[];
  products: Product[];
  unit: Unit | null;
  canManage: boolean;
  onReport: (m: Machine) => void;
  onOpenFicha: (m: Machine) => void;
  onChanged: () => void;
}) {
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  useEffect(() => { getLocalUser().then(({ data }) => setCurrentUid(data.user?.id ?? null)); }, []);
  const machine = machineId ? machines.find((m) => m.id === machineId) ?? null : null;
  const product = machine ? products.find((p) => p.id === machine.product_id) ?? null : null;
  const style = machine ? statusStyleOf(machine.status) : null;
  const careIdSheet = useCareIdentity();
  const liderLockedSheet = !!machine && machine.seq_number != null && careIdSheet.isLiderOnly(machine.unit_id);
  const [engraxaM, setEngraxaM] = useState<boolean | null>(null);
  useEffect(() => { setEngraxaM(machine?.tem_engraxamento ?? null); }, [machine?.id, machine?.tem_engraxamento]);
  const saveEngraxa = async (v: boolean | null) => {
    if (!machine) return;
    const prev = engraxaM;
    setEngraxaM(v);
    const { error } = await (supabase as any)
      .from("care_machines").update({ tem_engraxamento: v }).eq("id", machine.id);
    if (error) { setEngraxaM(prev); toast.error(error.message); return; }
    onChanged();
  };
  const code = unit && machine ? machineCode(unit.code, machine.seq_number) : "";

  return (
    <Sheet open={!!machineId} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-h-[70vh] overflow-y-auto">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted-foreground/30" />
        {!machine || !style ? (
          <div className="text-sm text-muted-foreground text-center py-6">Máquina não encontrada.</div>
        ) : (
          <>
            <SheetHeader className="text-left">
              <SheetTitle asChild>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-xs flex-shrink-0"
                    style={{ background: `color-mix(in srgb, ${style.fg} 13%, transparent)`, color: style.fg, border: `1px solid color-mix(in srgb, ${style.fg} 40%, transparent)` }}>
                    {code || "—"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-extrabold text-base leading-tight truncate">{product?.name ?? "Máquina"}</div>
                    <div className="text-[11px] uppercase tracking-wider font-semibold mt-0.5" style={{ color: style.fg }}>
                      {style.label}
                    </div>
                  </div>
                </div>
              </SheetTitle>
            </SheetHeader>

            {unit && machine && (
              <div className="mt-2">
                <ManualSeqEditor machine={machine} unit={unit} canManage={canManage} />
              </div>
            )}

            {product?.sector === "musculacao" && (
              <div className="mt-3">
                <EngraxamentoField
                  product={product}
                  value={engraxaM}
                  onChange={saveEngraxa}
                  editable={canManage && !liderLockedSheet}
                />
              </div>
            )}


            <div className="mt-4 space-y-2">
              <Button
                size="lg"
                className="w-full text-warning-foreground font-semibold h-12"
                style={{ background: "var(--warning)" }}
                onClick={() => onReport(machine)}
              >
                <AlertTriangle className="size-5 mr-2" /> Reportar problema
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="w-full h-11"
                onClick={() => onOpenFicha(machine)}
              >
                <FileText className="size-4 mr-2" /> Ver ficha
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}



function MapView({
  units, floorplans, machines, products, brandById, modelById, mgByProduct, mgById, selSysById,
  unitId, setUnitId, positioningMachineId, setPositioningMachineId, onOpenProduct, onChanged,
  onViewOnMap, highlightMachineId, onHighlightHandled,
}: {
  units: Unit[];
  floorplans: Floorplan[];
  machines: Machine[];
  products: Product[];
  brandById: Record<string, Brand | undefined>;
  modelById: Record<string, Model | undefined>;
  mgByProduct: Record<string, MuscleGroup[]>;
  mgById: Record<string, MuscleGroup | undefined>;
  selSysById: Record<string, SelectionSystem | undefined>;
  unitId: string;
  setUnitId: (v: string) => void;
  positioningMachineId: string | null;
  setPositioningMachineId: (v: string | null) => void;
  onOpenProduct: (p: Product) => void;
  onChanged: () => void;
  onViewOnMap: (m: Machine) => void;
  highlightMachineId: string | null;
  onHighlightHandled: () => void;
}) {
  // Planta no claro e no escuro (src/lib/care/mapaPaleta.ts). Sombreia o EDICAO do módulo.
  const P = useTelaEscura() ? MAPA_ESCURO : MAPA_CLARO;
  const EDICAO = P.edicao;
  useEffect(() => {
    if (!unitId && units.length > 0) setUnitId(units[0].id);
  }, [units, unitId, setUnitId]);

  const unit = units.find((u) => u.id === unitId);
  const qc = useQueryClient();
  const [openInitMap, setOpenInitMap] = useState(false);
  const floorplan = floorplans.find((f) => f.unit_id === unitId);
  const floorKeys = floorplan ? Object.keys(floorplan.data?.floors ?? {}) : [];
  const [floorKey, setFloorKey] = useState<string>("");
  useEffect(() => {
    if (floorKeys.length > 0 && !floorKeys.includes(floorKey)) setFloorKey(floorKeys[0]);
  }, [floorKeys, floorKey]);

  const floor: FloorData | undefined = floorplan?.data?.floors?.[floorKey];
  const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const pins = useMemo(() => {
    if (!floor) return [];
    return machines.filter((m) => {
      if (m.unit_id !== unitId) return false;
      if (m.map_x == null || m.map_y == null) return false;
      if (m.map_floor) return m.map_floor === floorKey;
      return floorKeys.length <= 1;
    });
  }, [machines, unitId, floor, floorKey, floorKeys.length]);
  const positioningMachine = machines.find((m) => m.id === positioningMachineId) ?? null;

  const [fichaMachine, setFichaMachine] = useState<Machine | null>(null);
  const [replaceMachine, setReplaceMachine] = useState<Machine | null>(null);
  const [reportMachine, setReportMachine] = useState<Machine | null>(null);
  const profileQ = useMyProfile();
  const careIdMap = useCareIdentity();
  // interdição unificada: todos os papéis interditam direto — sem gate por papel aqui.
  const canManageMap = careIdMap.isAdminOrGG || (!!unitId && careIdMap.isGestaoUnit(unitId));
  const isLiderProposeOnly = !!unitId && !careIdMap.isAdminOrGG && !careIdMap.isGestaoUnit(unitId) && careIdMap.isLiderOnly(unitId);
  const myUserId = profileQ.data?.id ?? null;
  const canSeeGhosts = canManageMap; // gestão sempre vê; líder-propositor tratado separadamente por machine

  // ============= Escrita no mapa: regra única =============
  // TODA alteração de map_x/map_y/rotação passa por aplicarMovimentoMapa
  // (arrasto, teclado, rotação, remoção, swap, posicionamento). A decisão é
  // pura e mora em src/lib/care/mapaEscrita.ts: gestão grava direto; líder
  // grava proposta (proposed_* + evento); demais papéis não escrevem.
  const decisaoMapa = decidirEscritaMapa({ podeGerenciar: canManageMap, propoeApenas: isLiderProposeOnly });

  type AlvoMapa = {
    id: string;
    patch: { map_x?: number | null; map_y?: number | null; map_floor?: string | null; map_rotation?: number | null };
  };

  const aplicarMovimentoMapa = async (
    alvos: AlvoMapa[],
  ): Promise<{ decisao: EscritaMapa; ok: number; falhas: number; mensagem: string | null }> => {
    if (decisaoMapa === "negado") {
      // id fixo: tecla segurada não empilha toasts.
      toast.error("Você não tem permissão para editar o mapa", { id: "mapa-sem-permissao" });
      return { decisao: decisaoMapa, ok: 0, falhas: alvos.length, mensagem: null };
    }
    if (decisaoMapa === "proposta") {
      const nowIso = new Date().toISOString();
      let ok = 0, falhas = 0, mensagem: string | null = null;
      // Sequencial por máquina: appendMachineEvent é read-modify-write no MESMO
      // registro — em paralelo com o update da mesma máquina, um write se perde.
      for (const alvo of alvos) {
        const src = machines.find((mm) => mm.id === alvo.id);
        // Eixo que o patch não toca (ex.: rotação pura) carrega o valor ATUAL na
        // proposta — a aprovação copia proposed_* por cima de map_* e um null
        // aqui derrubaria a máquina do mapa.
        const px = alvo.patch.map_x !== undefined ? alvo.patch.map_x : (src?.map_x ?? null);
        const py = alvo.patch.map_y !== undefined ? alvo.patch.map_y : (src?.map_y ?? null);
        const pf = alvo.patch.map_floor !== undefined ? alvo.patch.map_floor : (src?.map_floor ?? floorKey);
        const pr = alvo.patch.map_rotation !== undefined ? alvo.patch.map_rotation : (src?.map_rotation ?? null);
        const { error } = await (supabase as any).from("care_machines")
          .update({
            proposed_map_x: px, proposed_map_y: py, proposed_map_floor: pf, proposed_map_rotation: pr,
            move_requested_by: myUserId, move_requested_at: nowIso,
          })
          .eq("id", alvo.id);
        if (error) { falhas += 1; mensagem = mensagem ?? error.message; continue; }
        await appendMachineEvent(alvo.id, {
          type: "mover_solicitado", by: myUserId, at: nowIso,
          ...(src ? { from: { x: src.map_x, y: src.map_y, floor: src.map_floor } } : {}),
          to: { x: px, y: py, floor: pf },
        } as any);
        ok += 1;
      }
      return { decisao: decisaoMapa, ok, falhas, mensagem };
    }
    // Escrita direta: limpa qualquer proposta pendente da máquina (a gestão
    // agindo direto torna a proposta obsoleta — mesmo comportamento que o
    // arrasto já tinha).
    const resultados = await Promise.all(alvos.map((alvo) =>
      (supabase as any).from("care_machines")
        .update({
          ...alvo.patch,
          proposed_map_x: null, proposed_map_y: null, proposed_map_floor: null, proposed_map_rotation: null,
          move_requested_by: null, move_requested_at: null,
        })
        .eq("id", alvo.id)
    ));
    const ap = apurarLote(resultados);
    return { decisao: decisaoMapa, ok: ap.ok, falhas: ap.falhas, mensagem: ap.mensagem };
  };



  const [ctxMenu, setCtxMenu] = useState<{ machineId: string; cx: number; cy: number } | null>(null);
  
  const [delDialogIds, setDelDialogIds] = useState<string[] | null>(null);
  const [keyDelMenu, setKeyDelMenu] = useState<{ ids: string[] } | null>(null);

  const ctxMenuRef = useRef<HTMLDivElement | null>(null);
  const touchLongPressRef = useRef<number | null>(null);
  const lastDownRef = useRef<{ id: string; t: number } | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  // Mobile detection + presentation-only rotation of the map (0/90/180/270°)
  const isMobile = useIsMobile();
  const parseAngle = (raw: string | null): number | null => {
    if (raw == null) return null;
    if (raw === "1") return 90;
    if (raw === "0") return 0;
    const n = parseInt(raw, 10);
    return [0, 90, 180, 270].includes(n) ? n : null;
  };
  const [desktopPref, setDesktopPref] = useState<number | null>(null);
  useEffect(() => {
    try {
      const a = parseAngle(typeof window !== "undefined" ? window.localStorage.getItem("m4care.map.rotated") : null);
      if (a != null) setDesktopPref(a);
    } catch { /* ignore */ }
  }, []);
  const setDesktopPrefPersist = (a: number | null) => {
    setDesktopPref(a);
    try {
      if (a == null) window.localStorage.removeItem("m4care.map.rotated");
      else window.localStorage.setItem("m4care.map.rotated", String(a));
    } catch { /* ignore */ }
  };
  const [mobilePref, setMobilePref] = useState<number | null>(null);
  useEffect(() => {
    try {
      const a = parseAngle(typeof window !== "undefined" ? window.localStorage.getItem("m4care.map.rotated.mobile") : null);
      if (a != null) setMobilePref(a);
    } catch { /* ignore */ }
  }, []);
  const setMobilePrefPersist = (a: number | null) => {
    setMobilePref(a);
    try {
      if (a == null) window.localStorage.removeItem("m4care.map.rotated.mobile");
      else window.localStorage.setItem("m4care.map.rotated.mobile", String(a));
    } catch { /* ignore */ }
  };
  const naturallyPortrait = !!floor && floor.H >= floor.W;
  const mobileAutoDefault = naturallyPortrait ? 90 : 0; // note: legacy behavior below — see mobileFallbackAngle
  // Preserve prior fallback: mobile default was `naturallyPortrait ? 0 : 90` (planta larga → 90, planta alta → 0)
  const mobileFallbackAngle = naturallyPortrait ? 0 : 90;
  void mobileAutoDefault;
  const floorDefaultAngle: number | null =
    floor && typeof floor.default_rotation === "number" && [0, 90, 180, 270].includes(floor.default_rotation as number)
      ? (floor.default_rotation as number)
      : null;
  const desktopFallbackAngle = 0;
  const mapAngle = isMobile
    ? (mobilePref ?? floorDefaultAngle ?? mobileFallbackAngle)
    : (desktopPref ?? floorDefaultAngle ?? desktopFallbackAngle);
  const cycleMapAngle = () => {
    const next = ((mapAngle + 90) % 360) as number;
    if (isMobile) setMobilePrefPersist(next);
    else setDesktopPrefPersist(next);
  };
  const mapRotated = mapAngle === 90 || mapAngle === 270; // dims are swapped
  const rotDeg = mapAngle;

  // Save current angle as the unit/floor default (admin/GG only)
  const [savingDefaultRot, setSavingDefaultRot] = useState(false);
  const saveDefaultRotation = async () => {
    if (!floorplan || !floorKey || !floor) return;
    setSavingDefaultRot(true);
    try {
      const prevData = (floorplan.data ?? {}) as { floors?: Record<string, FloorData> };
      const prevFloors = (prevData.floors ?? {}) as Record<string, FloorData>;
      const prevFloor = (prevFloors[floorKey] ?? { W: floor.W, H: floor.H }) as FloorData;
      const newData = {
        ...prevData,
        floors: {
          ...prevFloors,
          [floorKey]: { ...prevFloor, default_rotation: mapAngle as 0 | 90 | 180 | 270 },
        },
      };
      void newData;
      await salvarPlantaDoZelo({ data: { unidadeId: floorplan.id, andares: { [floorKey]: { rotacaoPadrao: mapAngle as 0 | 90 | 180 | 270 } } } });
      // Clear personal preference so the newly-saved default is visible immediately.
      setDesktopPrefPersist(null);
      setMobilePrefPersist(null);
      await qc.invalidateQueries({ queryKey: ["care_floorplans"] });
      toast.success(`Orientação padrão salva para ${FLOOR_LABELS[floorKey] ?? floorKey}`);
    } catch (e: any) {
      toast.error(e?.message || "Erro ao salvar orientação padrão");
    } finally {
      setSavingDefaultRot(false);
    }
  };

  // Mac detection for zoom hint copy
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform);
  const [showZoomHint, setShowZoomHint] = useState(false);
  const zoomHintTimerRef = useRef<number | null>(null);
  const zoomHintShownRef = useRef(false);
  const triggerZoomHint = () => {
    setShowZoomHint(true);
    zoomHintShownRef.current = true;
    if (zoomHintTimerRef.current) window.clearTimeout(zoomHintTimerRef.current);
    zoomHintTimerRef.current = window.setTimeout(() => setShowZoomHint(false), 1500);
  };
  const [showTouchHint, setShowTouchHint] = useState(false);
  const touchHintTimerRef = useRef<number | null>(null);
  const touchHintShownRef = useRef(false);
  const triggerTouchHint = () => {
    setShowTouchHint(true);
    touchHintShownRef.current = true;
    if (touchHintTimerRef.current) window.clearTimeout(touchHintTimerRef.current);
    touchHintTimerRef.current = window.setTimeout(() => setShowTouchHint(false), 1500);
  };
  const [sheetMachineId, setSheetMachineId] = useState<string | null>(null);

  // Zoom/pan
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rootGRef = useRef<SVGGElement | null>(null);
  const [view, setView] = useState<{ x: number; y: number; k: number }>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => {
    // Mobile: open zoomed in ~1.8x centered so markers are large enough to tap.
    // Desktop: keep the original fit-to-container view (unchanged).
    if (isMobile && floor && floor.W && floor.H) {
      const vbW = mapRotated ? floor.H : floor.W;
      const vbH = mapRotated ? floor.W : floor.H;
      const k = 1.8;
      setView({ x: (vbW / 2) * (1 - k), y: (vbH / 2) * (1 - k), k });
    } else {
      setView({ x: 0, y: 0, k: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitId, floorKey, isMobile]);

  // Fit zoom used by the "Ajustar" button (floor fills the container). Recalculate on container/floor changes.
  // pxPerUnit: real screen pixels per SVG unit at view.k=1 (viewBox + preserveAspectRatio meet).
  const [fitK, setFitK] = useState(1);
  const [pxPerUnit, setPxPerUnit] = useState(1);
  useEffect(() => {
    const calc = () => {
      const svg = svgRef.current;
      if (!svg || !floor || !floor.W || !floor.H) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      // In this SVG viewBox system the floor already fills the container at view.k = 1.
      setFitK(1);
      // preserveAspectRatio="xMidYMid meet" → pxPerUnit is the smaller ratio.
      const vbW = mapRotated ? floor.H : floor.W;
      const vbH = mapRotated ? floor.W : floor.H;
      setPxPerUnit(Math.min(rect.width / vbW, rect.height / vbH));
    };
    calc();
    // Recalc after layout settles (container may not have final size on first paint).
    const r1 = requestAnimationFrame(calc);
    const t1 = setTimeout(calc, 60);
    window.addEventListener("resize", calc);
    return () => { window.removeEventListener("resize", calc); cancelAnimationFrame(r1); clearTimeout(t1); };
  }, [floor, mapRotated]);

  const [panning, setPanning] = useState<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedPinId = selectedIds[0] ?? null;
  const [dragging, setDragging] = useState(false);

  const setSelectedPinId = (id: string | null) => setSelectedIds(id ? [id] : []);
  const selectedIdsRef = useRef<string[]>([]);
  useEffect(() => { selectedIdsRef.current = selectedIds; }, [selectedIds]);

  // Highlight and center a machine requested from outside the map (e.g. "Ver no mapa" in the ficha)
  useEffect(() => {
    if (!highlightMachineId) return;
    if (!floorplan || machines.length === 0) return;
    const m = machines.find((x) => x.id === highlightMachineId);
    if (!m || m.map_x == null || m.map_y == null) {
      onHighlightHandled();
      return;
    }
    const targetFloor = m.map_floor || floorKeys[0] || "";
    if (!targetFloor) {
      onHighlightHandled();
      return;
    }
    if (targetFloor !== floorKey) {
      setFloorKey(targetFloor);
      return;
    }
    const floorData = floorplan.data?.floors?.[floorKey];
    if (!floorData || !svgRef.current) return;
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      onHighlightHandled();
      return;
    }
    setSelectedIds([m.id]);
    const W = floorData.W;
    const H = floorData.H;
    const angle = mapAngle;
    const vbW = (angle === 90 || angle === 270) ? H : W;
    const vbH = (angle === 90 || angle === 270) ? W : H;
    const k = Math.max(fitK * 1.4, 1.2);
    const p = { x: m.map_x, y: m.map_y };
    let rx = 0, ry = 0;
    if (angle === 0) { rx = p.x; ry = p.y; }
    else if (angle === 90) { rx = -p.y; ry = p.x + W; }
    else if (angle === 180) { rx = -(p.x + W); ry = -(p.y + H); }
    else if (angle === 270) { rx = p.y + W; ry = -p.x; }
    setView({ x: vbW / 2 - k * rx, y: vbH / 2 - k * ry, k });
    onHighlightHandled();
  }, [highlightMachineId, machines, floorplan, floorKey, floorKeys, mapAngle, fitK, onHighlightHandled, setSelectedIds, setFloorKey, setView]);
  const [clipboardProduct, setClipboardProduct] = useState<Product | null>(null);
  const [swapConfirm, setSwapConfirm] = useState<{ dragged: Machine; target: Machine } | null>(null);
  const [lasso, setLasso] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const lassoRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  useEffect(() => { lassoRef.current = lasso; }, [lasso]);

  // Grid snap (25 cm = 2.5 units), remembered in localStorage
  const [gridSnap, setGridSnap] = useState<boolean>(false);
  const gridSnapRef = useRef(false);
  useEffect(() => {
    try {
      const v = typeof window !== "undefined" && window.localStorage.getItem("m4care.map.gridSnap") === "1";
      setGridSnap(v);
      gridSnapRef.current = v;
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    gridSnapRef.current = gridSnap;
    try { window.localStorage.setItem("m4care.map.gridSnap", gridSnap ? "1" : "0"); } catch { /* ignore */ }
  }, [gridSnap]);

  // Alignment guides overlay
  const guidesGRef = useRef<SVGGElement | null>(null);

  // Fluid drag — imperative
  const dragRef = useRef<{
    id: string;
    el: SVGGElement;
    rectEl: SVGRectElement | null;
    ox: number; oy: number;         // origin (snap-back target)
    startClientX: number; startClientY: number;
    offX: number; offY: number;      // svg-space offset from cursor to machine center at mousedown

    w: number; h: number; rot: number;
    baseFillColor: string; baseStrokeColor: string;
    moved: boolean;
    lastX: number; lastY: number;
    lastValid: boolean;
    group?: Array<{
      id: string;
      el: SVGGElement;
      rectEl: SVGRectElement | null;
      ox: number; oy: number;
      dx: number; dy: number;
      w: number; h: number; rot: number;
      baseFillColor: string; baseStrokeColor: string;
      lastX: number; lastY: number;
      lastValid: boolean;
    }>;
  } | null>(null);

  // Stamp / positioning ghost
  const [stampProduct, setStampProduct] = useState<Product | null>(null);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [ghostRot, setGhostRot] = useState(0);
  const ghostRotRef = useRef(0);
  useEffect(() => { ghostRotRef.current = ghostRot; }, [ghostRot]);
  const ghostGRef = useRef<SVGGElement | null>(null);
  const ghostRectRef = useRef<SVGRectElement | null>(null);
  const ghostPosRef = useRef<{ x: number; y: number } | null>(null);
  const ghostVisibleRef = useRef(false);

  // Active-ghost dims (derived from positioning machine or stamp product)
  const ghostDims = useMemo(() => {
    if (stampProduct) return machineFootprint(stampProduct);
    if (positioningMachine) return machineFootprint(productById[positioningMachine.product_id]);
    return null;
  }, [stampProduct, positioningMachine, productById]);

  // When entering a placement mode, reset ghost rotation to existing machine rotation (or 0)
  useEffect(() => {
    if (stampProduct) setGhostRot(0);
    else if (positioningMachine) setGhostRot(positioningMachine.map_rotation ?? 0);
  }, [stampProduct, positioningMachineId]); // eslint-disable-line react-hooks/exhaustive-deps

  const paintGhost = () => {
    const g = ghostGRef.current;
    const r = ghostRectRef.current;
    const pos = ghostPosRef.current;
    if (!g || !r || !pos || !ghostDims || !floor) return;
    if (!ghostVisibleRef.current) { g.setAttribute("visibility", "visible"); ghostVisibleRef.current = true; }
    const rot = ghostRotRef.current;
    g.setAttribute("transform", `translate(${pos.x} ${pos.y}) rotate(${rot})`);
    r.setAttribute("width", String(ghostDims.w));
    r.setAttribute("height", String(ghostDims.h));
    r.setAttribute("x", String(-ghostDims.w / 2));
    r.setAttribute("y", String(-ghostDims.h / 2));
    const valid = isValidMachineRect(pos.x, pos.y, ghostDims.w, ghostDims.h, rot, floor.zones);
    r.setAttribute("fill", valid ? P.valido.fill : P.invalido.fill);
    r.setAttribute("stroke", valid ? P.valido.stroke : P.invalido.stroke);
  };

  const hideGhost = () => {
    ghostVisibleRef.current = false;
    ghostPosRef.current = null;
    const g = ghostGRef.current;
    if (g) g.setAttribute("visibility", "hidden");
  };
  useEffect(() => { if (!ghostDims) { hideGhost(); clearGuides(); } }, [ghostDims]);

  // Alignment helpers
  const GRID_STEP = 2.5;
  const SNAP_THRESHOLD = 0.6;
  const bboxHalf = (w: number, h: number, rot: number) => {
    const swap = ((((rot % 180) + 180) % 180)) !== 0;
    return { hw: (swap ? h : w) / 2, hh: (swap ? w : h) / 2 };
  };
  const setGuides = (vx: number | null, hy: number | null) => {
    const g = guidesGRef.current;
    if (!g) return;
    while (g.firstChild) g.removeChild(g.firstChild);
    if (!floor) return;
    const NS = "http://www.w3.org/2000/svg";
    const dash = "1.2 1.2";
    const mk = (x1: number, y1: number, x2: number, y2: number) => {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", String(x1)); l.setAttribute("y1", String(y1));
      l.setAttribute("x2", String(x2)); l.setAttribute("y2", String(y2));
      l.setAttribute("stroke", EDICAO);
      l.setAttribute("stroke-width", String(Math.max(0.25, 0.5 / view.k)));
      l.setAttribute("stroke-dasharray", dash);
      l.setAttribute("opacity", "0.95");
      g.appendChild(l);
    };
    if (vx != null) mk(vx, 0, vx, floor.H);
    if (hy != null) mk(0, hy, floor.W, hy);
  };
  const clearGuides = () => setGuides(null, null);
  const computeMagnetic = (
    px: number, py: number, dw: number, dh: number, drot: number, excludeId: string | null
  ): { x: number; y: number; guideX: number | null; guideY: number | null } => {
    const { hw: dhw, hh: dhh } = bboxHalf(dw, dh, drot);
    let bestDX = Infinity, snapX: number | null = null, guideX: number | null = null;
    let bestDY = Infinity, snapY: number | null = null, guideY: number | null = null;
    for (const other of pins) {
      if (other.id === excludeId) continue;
      const oprod = productById[other.product_id];
      const { w: ow, h: oh } = machineFootprint(oprod);
      const { hw: ohw, hh: ohh } = bboxHalf(ow, oh, other.map_rotation ?? 0);
      const ox = other.map_x as number, oy = other.map_y as number;
      const dOffsX: [number, number][] = [[0, ox], [-dhw, ox - ohw], [dhw, ox + ohw]];
      for (const [dO, oT] of dOffsX) {
        const desired = oT - dO;
        const diff = Math.abs(desired - px);
        if (diff < SNAP_THRESHOLD && diff < bestDX) { bestDX = diff; snapX = desired; guideX = oT; }
      }
      const dOffsY: [number, number][] = [[0, oy], [-dhh, oy - ohh], [dhh, oy + ohh]];
      for (const [dO, oT] of dOffsY) {
        const desired = oT - dO;
        const diff = Math.abs(desired - py);
        if (diff < SNAP_THRESHOLD && diff < bestDY) { bestDY = diff; snapY = desired; guideY = oT; }
      }
    }
    return { x: snapX ?? px, y: snapY ?? py, guideX: snapX != null ? guideX : null, guideY: snapY != null ? guideY : null };
  };
  const computeMagneticEx = (
    px: number, py: number, dw: number, dh: number, drot: number, excludeIds: Set<string>
  ): { x: number; y: number; guideX: number | null; guideY: number | null } => {
    const { hw: dhw, hh: dhh } = bboxHalf(dw, dh, drot);
    let bestDX = Infinity, snapX: number | null = null, guideX: number | null = null;
    let bestDY = Infinity, snapY: number | null = null, guideY: number | null = null;
    for (const other of pins) {
      if (excludeIds.has(other.id)) continue;
      const oprod = productById[other.product_id];
      const { w: ow, h: oh } = machineFootprint(oprod);
      const { hw: ohw, hh: ohh } = bboxHalf(ow, oh, other.map_rotation ?? 0);
      const ox = other.map_x as number, oy = other.map_y as number;
      const dOffsX: [number, number][] = [[0, ox], [-dhw, ox - ohw], [dhw, ox + ohw]];
      for (const [dO, oT] of dOffsX) {
        const desired = oT - dO;
        const diff = Math.abs(desired - px);
        if (diff < SNAP_THRESHOLD && diff < bestDX) { bestDX = diff; snapX = desired; guideX = oT; }
      }
      const dOffsY: [number, number][] = [[0, oy], [-dhh, oy - ohh], [dhh, oy + ohh]];
      for (const [dO, oT] of dOffsY) {
        const desired = oT - dO;
        const diff = Math.abs(desired - py);
        if (diff < SNAP_THRESHOLD && diff < bestDY) { bestDY = diff; snapY = desired; guideY = oT; }
      }
    }
    return { x: snapX ?? px, y: snapY ?? py, guideX: snapX != null ? guideX : null, guideY: snapY != null ? guideY : null };
  };
  const findOverlappingMachine = (
    px: number, py: number, dw: number, dh: number, drot: number, excludeId: string, minRatio: number
  ): Machine | null => {
    const { hw: dhw, hh: dhh } = bboxHalf(dw, dh, drot);
    const areaA = (2 * dhw) * (2 * dhh);
    let best: { m: Machine; ratio: number } | null = null;
    for (const other of pins) {
      if (other.id === excludeId) continue;
      const oprod = productById[other.product_id];
      const { w: ow, h: oh } = machineFootprint(oprod);
      const { hw: ohw, hh: ohh } = bboxHalf(ow, oh, other.map_rotation ?? 0);
      const ox = other.map_x as number, oy = other.map_y as number;
      const overlapX = Math.max(0, Math.min(px + dhw, ox + ohw) - Math.max(px - dhw, ox - ohw));
      const overlapY = Math.max(0, Math.min(py + dhh, oy + ohh) - Math.max(py - dhh, oy - ohh));
      const overlap = overlapX * overlapY;
      const areaB = (2 * ohw) * (2 * ohh);
      const ratio = overlap / Math.min(areaA, areaB);
      if (ratio > minRatio && (!best || ratio > best.ratio)) best = { m: other, ratio };
    }
    return best?.m ?? null;
  };
  const findOverlappingMachineRef = useRef(findOverlappingMachine);
  findOverlappingMachineRef.current = findOverlappingMachine;

  const removeFromMap = async (m: Machine) => {
    const r = await aplicarMovimentoMapa([{ id: m.id, patch: { map_x: null, map_y: null, map_floor: null, map_rotation: null } }]);
    if (r.decisao === "negado") return;
    if (r.falhas > 0) {
      toast.error(r.mensagem ?? "Erro ao remover do mapa");
      return;
    }
    toast.success(r.decisao === "proposta"
      ? "Remoção enviada para aprovação"
      : `${unit ? machineCode(unit.code, m.seq_number) : "Máquina"} removida do mapa`);
    setSelectedPinId(null);
    onChanged();
  };

  const openCtxMenu = (m: Machine, cx: number, cy: number) => {
    setSelectedPinId(m.id);
    setCtxMenu({ machineId: m.id, cx, cy });
  };


  const openCtxMenuNearMachine = (m: Machine) => {
    const svg = svgRef.current;
    if (!svg || !floor || m.map_x == null || m.map_y == null) {
      openCtxMenu(m, window.innerWidth / 2, window.innerHeight / 2);
      return;
    }
    const rect = svg.getBoundingClientRect();
    const v = viewRef.current;
    const cx = rect.left + (((m.map_x as number) * v.k + v.x) / floor.W) * rect.width;
    const cy = rect.top + (((m.map_y as number) * v.k + v.y) / floor.H) * rect.height;
    openCtxMenu(m, cx, cy);
  };

  // Close context menu on outside click / Esc
  useEffect(() => {
    if (!ctxMenu) return;
    const onDoc = (e: MouseEvent) => {
      if (ctxMenuRef.current && ctxMenuRef.current.contains(e.target as Node)) return;
      setCtxMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setCtxMenu(null); }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [ctxMenu]);

  const rotateSelected = async () => {
    if (!selectedPinId) return;
    const m = machines.find((x) => x.id === selectedPinId);
    if (!m) return;
    // Líder gira sobre a rotação PROPOSTA (map_rotation só muda na aprovação).
    const baseRot = decisaoMapa === "proposta" ? (m.proposed_map_rotation ?? m.map_rotation ?? 0) : (m.map_rotation ?? 0);
    const next = ((baseRot + 90) % 360 + 360) % 360;
    const r = await aplicarMovimentoMapa([{ id: m.id, patch: { map_rotation: next } }]);
    if (r.decisao === "negado") return;
    if (r.falhas > 0) {
      toast.error(r.mensagem ?? "Erro ao girar");
      return;
    }
    onChanged();
  };

  const removeManyFromMap = async (ids: string[]) => {
    const r = await aplicarMovimentoMapa(ids.map((id) => ({ id, patch: { map_x: null, map_y: null, map_floor: null, map_rotation: null } })));
    if (r.decisao === "negado") return;
    if (r.falhas === 0) {
      toast.success(r.decisao === "proposta"
        ? `${r.ok} remoç${r.ok > 1 ? "ões" : "ão"} enviada${r.ok > 1 ? "s" : ""} para aprovação`
        : `${r.ok} máquinas removidas do mapa`);
      setSelectedIds([]);
    } else if (r.ok === 0) {
      toast.error(r.mensagem ?? "Erro ao remover do mapa");
      return;
    } else {
      toast.warning(`${r.ok} de ${r.ok + r.falhas} removidas — ${r.falhas} recusada${r.falhas > 1 ? "s" : ""}`);
      setSelectedIds([]);
    }
    onChanged();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;
      if (editMode) return;
      // Copy/paste
      if ((e.metaKey || e.ctrlKey) && (e.key === "c" || e.key === "C")) {
        if (selectedIds.length === 1) {
          const m = machines.find((x) => x.id === selectedIds[0]);
          const p = m ? productById[m.product_id] : null;
          if (m && p) {
            e.preventDefault();
            setClipboardProduct(p);
            toast.success(`${seqLabel(m.seq_number)} · ${p.name} copiada`);
          }
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "v" || e.key === "V")) {
        if (clipboardProduct) {
          e.preventDefault();
          setPositioningMachineId(null);
          setStampProduct(clipboardProduct);
        }
        return;
      }
      if (e.key === "Escape") {
        if (stampProduct) { setStampProduct(null); return; }
        if (positioningMachine) { setPositioningMachineId(null); return; }
        if (lasso) { setLasso(null); lassoRef.current = null; return; }
        setSelectedIds([]);
        return;
      }
      if (e.key === "r" || e.key === "R") {
        if (ghostDims) {
          e.preventDefault();
          setGhostRot((r) => (r + 90) % 360);
          ghostRotRef.current = (ghostRotRef.current + 90) % 360;
          paintGhost();
        } else if (selectedPinId) {
          e.preventDefault();
          rotateSelected();
        }
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.length > 0 && !ghostDims) {
        e.preventDefault();
        setKeyDelMenu({ ids: [...selectedIds] });
        return;
      }
      if ((e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight")
          && selectedIds.length > 0 && !ghostDims && floor) {
        e.preventDefault();
        const step = e.shiftKey ? 2.5 : 0.5;
        let dx = 0, dy = 0;
        if (e.key === "ArrowLeft") dx = -step;
        else if (e.key === "ArrowRight") dx = step;
        else if (e.key === "ArrowUp") dy = -step;
        else if (e.key === "ArrowDown") dy = step;
        const sel = selectedIds
          .map((id) => machines.find((m) => m.id === id))
          .filter((m): m is Machine => !!m)
          .map((m) => {
            // Líder acumula setas sobre a posição PROPOSTA (map_x só muda na aprovação).
            const bx = decisaoMapa === "proposta" ? (m.proposed_map_x ?? m.map_x) : m.map_x;
            const by = decisaoMapa === "proposta" ? (m.proposed_map_y ?? m.map_y) : m.map_y;
            return bx != null && by != null ? { m, bx, by } : null;
          })
          .filter((x): x is { m: Machine; bx: number; by: number } => !!x);
        if (sel.length === 0) return;
        const moves = sel.map(({ m, bx, by }) => {
          const prod = productById[m.product_id];
          const { w, h } = machineFootprint(prod);
          const nx = bx + dx;
          const ny = by + dy;
          const valid = isValidMachineRect(nx, ny, w, h, m.map_rotation ?? 0, floor.zones);
          return { id: m.id, nx, ny, w, h, rot: m.map_rotation ?? 0, valid };
        });
        if (moves.some((mv) => !mv.valid)) return;
        // Persist — regra única de escrita (direto/proposta/negado) no helper.
        void (async () => {
          const r = await aplicarMovimentoMapa(moves.map((mv) => ({ id: mv.id, patch: { map_x: mv.nx, map_y: mv.ny } })));
          if (r.decisao === "negado") return;
          if (r.falhas > 0) {
            if (r.ok === 0) toast.error(r.mensagem ?? "Erro ao mover");
            else toast.warning(`${r.ok} de ${r.ok + r.falhas} movidas — ${r.falhas} recusada${r.falhas > 1 ? "s" : ""}`);
          }
          if (r.ok > 0) onChanged();
        })();
        // Flash magnetic guide feedback (no snapping)
        const excl = new Set(moves.map((mv) => mv.id));
        let gvx: number | null = null, ghy: number | null = null;
        for (const mv of moves) {
          const { hw: dhw, hh: dhh } = bboxHalf(mv.w, mv.h, mv.rot);
          for (const other of pins) {
            if (excl.has(other.id)) continue;
            const oprod = productById[other.product_id];
            const { w: ow, h: oh } = machineFootprint(oprod);
            const { hw: ohw, hh: ohh } = bboxHalf(ow, oh, other.map_rotation ?? 0);
            const ox = other.map_x as number, oy = other.map_y as number;
            for (const [dO, oT] of [[0, ox], [-dhw, ox - ohw], [dhw, ox + ohw]] as [number, number][]) {
              if (Math.abs((oT - dO) - mv.nx) < 0.01) gvx = oT;
            }
            for (const [dO, oT] of [[0, oy], [-dhh, oy - ohh], [dhh, oy + ohh]] as [number, number][]) {
              if (Math.abs((oT - dO) - mv.ny) < 0.01) ghy = oT;
            }
          }
        }
        if (gvx != null || ghy != null) {
          setGuides(gvx, ghy);
          window.setTimeout(() => clearGuides(), 450);
        }
        return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, machines, stampProduct, positioningMachine, ghostDims, clipboardProduct, lasso, productById, pins, floor]);


  const svgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const g = rootGRef.current;
    if (!svg || !floor) return { x: 0, y: 0 };
    // Prefer native CTM-based mapping so any parent transform (including the
    // presentation-only 90° rotation) is inverted correctly.
    if (g && typeof (g as any).getScreenCTM === "function") {
      const ctm = g.getScreenCTM();
      if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = clientX; pt.y = clientY;
        const p = pt.matrixTransform(ctm.inverse());
        return { x: p.x, y: p.y };
      }
    }
    const rect = svg.getBoundingClientRect();
    const vbW = mapRotated ? floor.H : floor.W;
    const vbH = mapRotated ? floor.W : floor.H;
    const localX = ((clientX - rect.left) / rect.width) * vbW;
    const localY = ((clientY - rect.top) / rect.height) * vbH;
    const v = viewRef.current;
    return { x: (localX - v.x) / v.k, y: (localY - v.y) / v.k };
  };

  // ============= Editar planta (modo edição) =============
  const myProfile = useMyProfile();
  const canEditPlan = myProfile.data?.role === "admin" || myProfile.data?.role === "manager";
  const [editMode, setEditMode] = useState(false);
  const [editFloors, setEditFloors] = useState<Record<string, EZone[]> | null>(null);
  const [editHistory, setEditHistory] = useState<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const [editDirty, setEditDirty] = useState(false);
  const [selectedEdge, setSelectedEdge] = useState<{ zi: number; ei: number } | null>(null);
  const [selectedZone, setSelectedZone] = useState<number | null>(null);
  const [mergePickMode, setMergePickMode] = useState<{ firstZi: number } | null>(null);
  const [renamingZone, setRenamingZone] = useState<{ zi: number; value: string } | null>(null);
  const [drawingZoneRect, setDrawingZoneRect] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const drawingZoneRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [drawZoneMode, setDrawZoneMode] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [orphanList, setOrphanList] = useState<Machine[] | null>(null);
  const zonePathRefs = useRef<Map<number, SVGPathElement | null>>(new Map());
  const zoneHitRefs = useRef<Map<number, SVGPathElement | null>>(new Map());
  const edgeElRefs = useRef<Map<string, SVGLineElement | null>>(new Map());
  const edgeHitRefs = useRef<Map<string, SVGLineElement | null>>(new Map());
  const vertexElRefs = useRef<Map<string, SVGRectElement | null>>(new Map());
  const cotaGRef = useRef<SVGGElement | null>(null);
  const cotaTextRef = useRef<SVGTextElement | null>(null);
  const editDragRef = useRef<null | {
    kind: "edge" | "vertex" | "zone"; zi: number; ei?: number; vi?: number;
    origPts: EPoint[]; startSvgX: number; startSvgY: number;
    pointerId: number; moved: boolean; currentPts: EPoint[];
  }>(null);


  const enterEditMode = () => {
    if (!floorplan) return;
    const fl: Record<string, EZone[]> = {};
    for (const [k, f] of Object.entries(floorplan.data?.floors ?? {})) {
      fl[k] = floorZonesToEZones((f as FloorData).zones);
    }
    setEditFloors(fl);
    setEditHistory({ past: [], future: [] });
    setEditDirty(false);
    setSelectedEdge(null);
    setSelectedZone(null);
    setMergePickMode(null);
    setRenamingZone(null);
    setDrawZoneMode(false);
    setDrawingZoneRect(null);
    drawingZoneRef.current = null;
    setEditMode(true);
    setSelectedIds([]);
    setStampProduct(null);
    setPositioningMachineId(null);
  };
  const exitEditMode = () => {
    if (editDirty && typeof window !== "undefined" && !window.confirm("Descartar alterações?")) return;
    setEditMode(false);
    setEditFloors(null);
    setEditDirty(false);
    setEditHistory({ past: [], future: [] });
    setSelectedEdge(null);
    setSelectedZone(null);
    setMergePickMode(null);
    setRenamingZone(null);
    setDrawZoneMode(false);
    setDrawingZoneRect(null);
    drawingZoneRef.current = null;
  };

  const pushSnapshot = (prev: Record<string, EZone[]>) => {
    setEditHistory((h) => ({ past: [...h.past.slice(-49), JSON.stringify(prev)], future: [] }));
    setEditDirty(true);
  };
  const doUndo = () => {
    if (!editFloors) return;
    setEditHistory((h) => {
      if (h.past.length === 0) return h;
      const prev = h.past[h.past.length - 1];
      const cur = JSON.stringify(editFloors);
      setEditFloors(JSON.parse(prev));
      setSelectedEdge(null);
      setSelectedZone(null);
      setEditDirty(true);
      return { past: h.past.slice(0, -1), future: [cur, ...h.future].slice(0, 50) };
    });
  };
  const doRedo = () => {
    if (!editFloors) return;
    setEditHistory((h) => {
      if (h.future.length === 0) return h;
      const nxt = h.future[0];
      const cur = JSON.stringify(editFloors);
      setEditFloors(JSON.parse(nxt));
      setSelectedEdge(null);
      setSelectedZone(null);
      setEditDirty(true);
      return { past: [...h.past, cur].slice(-50), future: h.future.slice(1) };
    });
  };
  const applyEdit = (mutator: (zones: EZone[]) => EZone[] | null) => {
    if (!editFloors) return;
    const prev = editFloors;
    const cur = prev[floorKey];
    if (!cur) return;
    const next = mutator(cur);
    if (!next) return;
    pushSnapshot(prev);
    setEditFloors({ ...prev, [floorKey]: next });
  };


  // Magnetic snap helper for edit operations.
  // Given desired delta (dx/dy) applied to origPts, snap the axes controlled by the drag
  // to grid (if enabled), parallel edges of OTHER zones, and axis-aligned wall segments.
  // Returns adjusted dx/dy plus guide overlay values.
  const EDIT_SNAP_TOL = 1.5;               // ~15 cm
  const EDIT_GRID = GRID_STEP;             // 2.5 units = 25 cm
  const editSnapForDrag = (
    kind: "edge" | "vertex" | "zone",
    zi: number,
    ei: number | undefined,
    origPts: EPoint[],
    dx: number,
    dy: number,
  ): { dx: number; dy: number; gvx: number | null; ghy: number | null } => {
    if (!editFloors || !floor) return { dx, dy, gvx: null, ghy: null };
    const zones = editFloors[floorKey] ?? [];
    // Collect axis candidates from other zones + walls on this floor
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < zones.length; i++) {
      if (i === zi) continue;
      const zp = zones[i].points;
      for (let j = 0; j < zp.length; j++) {
        const a = zp[j], b = zp[(j + 1) % zp.length];
        if (edgeIsHorizontal(a, b)) ys.push((a.y + b.y) / 2);
        else xs.push((a.x + b.x) / 2);
      }
    }
    const walls = parseWallSegments(floor.walls);
    for (const w of walls.horiz) ys.push(w.y);
    for (const w of walls.vert) xs.push(w.x);
    // Determine which target X/Y values the drag needs to snap
    const targetXs: number[] = [];
    const targetYs: number[] = [];
    if (kind === "edge") {
      const n = origPts.length;
      const a = origPts[ei!], b = origPts[(ei! + 1) % n];
      const horiz = edgeIsHorizontal(a, b);
      if (horiz) targetYs.push((a.y + b.y) / 2 + dy);
      else targetXs.push((a.x + b.x) / 2 + dx);
    } else if (kind === "vertex") {
      // controlled by editMoveVertex which moves neighbors; snap the vertex itself
      targetXs.push(origPts[0].x); // placeholder overwritten below
      targetYs.push(origPts[0].y);
      targetXs.length = 0; targetYs.length = 0;
      // Use vertex-only snap: the vertex is at origPts[vi] + (dx, dy)
      // Note: we don't have vi here; caller passes ei = vi via undefined; skip
    } else if (kind === "zone") {
      // Snap zone bbox min/max/center
      const bb = polyBBox(origPts);
      targetXs.push(bb.x0 + dx, bb.x1 + dx, (bb.x0 + bb.x1) / 2 + dx);
      targetYs.push(bb.y0 + dy, bb.y1 + dy, (bb.y0 + bb.y1) / 2 + dy);
    }
    const snap1 = (targets: number[], cands: number[]): { adjust: number; guide: number | null } => {
      let bestD = Infinity, best: number | null = null, guide: number | null = null;
      for (const t of targets) for (const c of cands) {
        const diff = c - t;
        if (Math.abs(diff) < EDIT_SNAP_TOL && Math.abs(diff) < bestD) { bestD = Math.abs(diff); best = diff; guide = c; }
      }
      return { adjust: best ?? 0, guide };
    };
    let addX = 0, addY = 0, gvx: number | null = null, ghy: number | null = null;
    if (targetXs.length > 0) { const s = snap1(targetXs, xs); addX = s.adjust; gvx = s.guide; }
    if (targetYs.length > 0) { const s = snap1(targetYs, ys); addY = s.adjust; ghy = s.guide; }
    let nx = dx + addX, ny = dy + addY;
    // Grid snap (25cm) if enabled and no magnetic snap took precedence on that axis
    if (gridSnapRef.current) {
      if (addX === 0 && targetXs.length > 0) {
        const t = targetXs[0];
        const snapped = Math.round(t / EDIT_GRID) * EDIT_GRID;
        nx = dx + (snapped - t);
      }
      if (addY === 0 && targetYs.length > 0) {
        const t = targetYs[0];
        const snapped = Math.round(t / EDIT_GRID) * EDIT_GRID;
        ny = dy + (snapped - t);
      }
    }
    return { dx: nx, dy: ny, gvx, ghy };
  };

  const beginEdgeDrag = (e: React.PointerEvent<SVGLineElement>, zi: number, ei: number) => {
    if (e.button !== 0 || !editFloors || !floor) return;
    e.stopPropagation();
    const zones = editFloors[floorKey];
    const zone = zones?.[zi];
    if (!zone) return;
    setSelectedZone(null);
    const p = svgPoint(e.clientX, e.clientY);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    editDragRef.current = {
      kind: "edge", zi, ei,
      origPts: zone.points.map((pp) => ({ ...pp })),
      startSvgX: p.x, startSvgY: p.y,
      pointerId: e.pointerId, moved: false, currentPts: zone.points,
    };
  };
  const beginVertexDrag = (e: React.PointerEvent<SVGRectElement>, zi: number, vi: number) => {
    if (e.button !== 0 || !editFloors || !floor) return;
    e.stopPropagation();
    const zones = editFloors[floorKey];
    const zone = zones?.[zi];
    if (!zone) return;
    setSelectedZone(null);
    const p = svgPoint(e.clientX, e.clientY);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    editDragRef.current = {
      kind: "vertex", zi, vi,
      origPts: zone.points.map((pp) => ({ ...pp })),
      startSvgX: p.x, startSvgY: p.y,
      pointerId: e.pointerId, moved: false, currentPts: zone.points,
    };
  };
  const beginZoneDrag = (e: React.PointerEvent<SVGPathElement>, zi: number) => {
    if (e.button !== 0 || !editFloors || !floor) return;
    if (mergePickMode || drawZoneMode) return;
    e.stopPropagation();
    const zones = editFloors[floorKey];
    const zone = zones?.[zi];
    if (!zone) return;
    setSelectedEdge(null);
    setSelectedZone(zi);
    setRenamingZone(null);
    const p = svgPoint(e.clientX, e.clientY);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    editDragRef.current = {
      kind: "zone", zi,
      origPts: zone.points.map((pp) => ({ ...pp })),
      startSvgX: p.x, startSvgY: p.y,
      pointerId: e.pointerId, moved: false, currentPts: zone.points,
    };
  };
  const onEditDragMove = (e: React.PointerEvent) => {
    const d = editDragRef.current;
    if (!d || !editFloors || !floor) return;
    const p = svgPoint(e.clientX, e.clientY);
    let dx = p.x - d.startSvgX;
    let dy = p.y - d.startSvgY;
    const v = viewRef.current;
    if (!d.moved && Math.hypot(dx * v.k, dy * v.k) < 5) return;
    d.moved = true;
    // Compute magnetic snap adjustments
    let gvx: number | null = null, ghy: number | null = null;
    if (d.kind === "edge") {
      const snapRes = editSnapForDrag("edge", d.zi, d.ei, d.origPts, dx, dy);
      dx = snapRes.dx; dy = snapRes.dy; gvx = snapRes.gvx; ghy = snapRes.ghy;
    } else if (d.kind === "zone") {
      const snapRes = editSnapForDrag("zone", d.zi, undefined, d.origPts, dx, dy);
      dx = snapRes.dx; dy = snapRes.dy; gvx = snapRes.gvx; ghy = snapRes.ghy;
    }
    let newPts: EPoint[];
    if (d.kind === "edge") {
      const ei = d.ei!;
      const a = d.origPts[ei], b = d.origPts[(ei + 1) % d.origPts.length];
      const horiz = edgeIsHorizontal(a, b);
      newPts = editMoveEdge(d.origPts, ei, horiz ? dy : dx);
    } else if (d.kind === "vertex") {
      const vi = d.vi!;
      newPts = editMoveVertex(d.origPts, vi, d.origPts[vi].x + dx, d.origPts[vi].y + dy);
    } else {
      newPts = translatePoints(d.origPts, dx, dy);
    }
    d.currentPts = newPts;
    setGuides(gvx, ghy);
    const path = zonePathRefs.current.get(d.zi);
    if (path) path.setAttribute("d", pointsToPathD(newPts));
    const hit = zoneHitRefs.current.get(d.zi);
    if (hit) hit.setAttribute("d", pointsToPathD(newPts));
    const n = newPts.length;
    const vSize = 8 / (viewRef.current.k * pxPerUnit);
    for (let i = 0; i < n; i++) {
      const a2 = newPts[i], b2 = newPts[(i + 1) % n];
      const eKey = `${d.zi}-${i}`;
      const el = edgeElRefs.current.get(eKey);
      if (el) {
        el.setAttribute("x1", String(a2.x)); el.setAttribute("y1", String(a2.y));
        el.setAttribute("x2", String(b2.x)); el.setAttribute("y2", String(b2.y));
      }
      const eh = edgeHitRefs.current.get(eKey);
      if (eh) {
        eh.setAttribute("x1", String(a2.x)); eh.setAttribute("y1", String(a2.y));
        eh.setAttribute("x2", String(b2.x)); eh.setAttribute("y2", String(b2.y));
      }
      const vt = vertexElRefs.current.get(`${d.zi}-${i}`);
      if (vt) {
        vt.setAttribute("x", String(a2.x - vSize / 2));
        vt.setAttribute("y", String(a2.y - vSize / 2));
      }
    }
    if (cotaGRef.current && cotaTextRef.current) {
      let cx = 0, cy = 0, len = 0;
      if (d.kind === "edge") {
        const ei = d.ei!;
        const a2 = newPts[ei], b2 = newPts[(ei + 1) % newPts.length];
        cx = (a2.x + b2.x) / 2; cy = (a2.y + b2.y) / 2;
        len = Math.hypot(a2.x - b2.x, a2.y - b2.y);
      } else if (d.kind === "vertex") {
        const vp = newPts[d.vi!];
        cx = vp.x; cy = vp.y;
      } else {
        const bb = polyBBox(newPts);
        cx = (bb.x0 + bb.x1) / 2; cy = (bb.y0 + bb.y1) / 2;
      }
      cotaGRef.current.setAttribute("transform", `translate(${cx} ${cy - 3 / viewRef.current.k})`);
      cotaGRef.current.setAttribute("visibility", "visible");
      const area = polyAreaAbs(newPts);
      cotaTextRef.current.textContent = d.kind === "edge"
        ? `${fmtM(len)} · ${fmtM2(area)}`
        : d.kind === "zone"
        ? `Δ ${fmtM(Math.abs(dx))} · ${fmtM(Math.abs(dy))}`
        : `${fmtM2(area)}`;
    }
  };
  const endEditDrag = (e: React.PointerEvent) => {
    const d = editDragRef.current;
    if (!d) return;
    try { (e.currentTarget as Element).releasePointerCapture(d.pointerId); } catch { /* ignore */ }
    editDragRef.current = null;
    if (cotaGRef.current) cotaGRef.current.setAttribute("visibility", "hidden");
    clearGuides();
    if (!editFloors) return;
    if (!d.moved) {
      if (d.kind === "edge") setSelectedEdge({ zi: d.zi, ei: d.ei! });
      else if (d.kind === "zone") setSelectedZone(d.zi);
      return;
    }
    const prev = editFloors;
    const zones = prev[floorKey];
    const newZones = zones.map((z, i) => i === d.zi ? { ...z, points: d.currentPts } : z);
    pushSnapshot(prev);
    setEditFloors({ ...prev, [floorKey]: newZones });
  };

  // ===== Zone-level actions =====
  const doDeleteZone = (zi: number) => {
    if (!editFloors) return;
    const z = editFloors[floorKey]?.[zi];
    if (!z) return;
    // Count machines inside this zone
    const inside = machines.filter((m) => m.unit_id === unitId && m.map_x != null && m.map_y != null
      && (m.map_floor || floorKeys[0]) === floorKey
      && pointInPolygon(m.map_x as number, m.map_y as number, z.points)).length;
    const msg = inside > 0
      ? `Excluir a zona "${z.name || "(sem nome)"}"?\n\n${inside} máquina${inside === 1 ? "" : "s"} está${inside === 1 ? "" : "o"} nesta zona — não será${inside === 1 ? "" : "ão"} removida${inside === 1 ? "" : "s"}, mas ficará${inside === 1 ? "" : "ão"} fora de área de máquinas.`
      : `Excluir a zona "${z.name || "(sem nome)"}"?`;
    if (typeof window !== "undefined" && !window.confirm(msg)) return;
    applyEdit((zones) => zones.filter((_, i) => i !== zi));
    setSelectedZone(null);
  };
  const doDuplicateZone = (zi: number) => {
    if (!editFloors) return;
    const z = editFloors[floorKey]?.[zi];
    if (!z) return;
    const OFFSET = 10; // 1 m
    const dup: EZone = { name: z.name, maq: z.maq, points: translatePoints(z.points, OFFSET, OFFSET) };
    applyEdit((zones) => [...zones, dup]);
    // Select the newly-added zone (will be at end)
    setTimeout(() => setSelectedZone((editFloors[floorKey]?.length ?? 0)), 0);
  };
  const doToggleMaqZone = (zi: number) => {
    applyEdit((zones) => zones.map((z, i) => i === zi ? { ...z, maq: !z.maq } : z));
  };
  const doRenameZoneCommit = (zi: number, name: string) => {
    applyEdit((zones) => zones.map((z, i) => i === zi ? { ...z, name } : z));
    setRenamingZone(null);
  };
  const doMergeInto = (firstZi: number, secondZi: number) => {
    if (!editFloors) return;
    if (firstZi === secondZi) { setMergePickMode(null); return; }
    const zs = editFloors[floorKey];
    const a = zs?.[firstZi], b = zs?.[secondZi];
    if (!a || !b) { setMergePickMode(null); return; }
    if (!polygonsTouchOrOverlap(a.points, b.points)) {
      toast.error("As zonas precisam se tocar pra mesclar");
      setMergePickMode(null);
      return;
    }
    const merged = unionRectilinearPolygons(a.points, b.points);
    if (!merged) {
      toast.error("Não foi possível mesclar as zonas");
      setMergePickMode(null);
      return;
    }
    applyEdit((zones) => {
      const out: EZone[] = [];
      for (let i = 0; i < zones.length; i++) {
        if (i === firstZi) out.push({ name: a.name, maq: a.maq, points: merged });
        else if (i === secondZi) continue;
        else out.push(zones[i]);
      }
      return out;
    });
    setMergePickMode(null);
    setSelectedZone(firstZi < secondZi ? firstZi : firstZi - 1);
  };
  const doCreateZoneFromRect = (r: { x0: number; y0: number; x1: number; y1: number }) => {
    const x0 = Math.min(r.x0, r.x1), y0 = Math.min(r.y0, r.y1);
    const x1 = Math.max(r.x0, r.x1), y1 = Math.max(r.y0, r.y1);
    if (x1 - x0 < 2 || y1 - y0 < 2) return; // too small
    const pts: EPoint[] = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const zone: EZone = { name: "", maq: false, points: pts };
    applyEdit((zones) => [...zones, zone]);
    setDrawZoneMode(false);
    setTimeout(() => setSelectedZone((editFloors?.[floorKey]?.length ?? 0)), 0);
  };


  const doDeleteSelectedEdge = () => {
    if (!selectedEdge) return;
    const sel = selectedEdge;
    applyEdit((zones) => {
      const z = zones[sel.zi];
      const np = editDeleteEdge(z.points, sel.ei);
      if (!np) { toast.warning("Mínimo de 4 pontos por zona"); return null; }
      return zones.map((zz, i) => i === sel.zi ? { ...zz, points: np } : zz);
    });
    setSelectedEdge(null);
  };
  const doSplitSelectedEdge = () => {
    if (!selectedEdge) return;
    const sel = selectedEdge;
    applyEdit((zones) => {
      const z = zones[sel.zi];
      return zones.map((zz, i) => i === sel.zi ? { ...zz, points: editSplitEdge(z.points, sel.ei) } : zz);
    });
    setSelectedEdge(null);
  };

  const doSavePlan = async (skipOrphanCheck = false) => {
    if (!editFloors || !floorplan) return;
    if (!skipOrphanCheck) {
      const orphans: Machine[] = [];
      for (const m of machines) {
        if (m.unit_id !== unitId || m.map_x == null || m.map_y == null) continue;
        const fk = m.map_floor || floorKeys[0];
        const zones = editFloors[fk];
        if (!zones) continue;
        const inMaq = zones.some((z) => z.maq && pointInPolygon(m.map_x as number, m.map_y as number, z.points));
        if (!inMaq) orphans.push(m);
      }
      if (orphans.length > 0) { setOrphanList(orphans); return; }
    }
    setSavingPlan(true);
    try {
      const newData = { ...(floorplan.data ?? {}) };
      newData.floors = { ...(newData.floors ?? {}) };
      for (const [k, ez] of Object.entries(editFloors)) {
        const prevF = (newData.floors as Record<string, FloorData>)[k] ?? { W: 0, H: 0 };
        (newData.floors as Record<string, FloorData>)[k] = { ...prevF, zones: ezonesToFloorZones(ez) };
      }
      await salvarPlantaDoZelo({
        data: {
          unidadeId: floorplan.id,
          andares: Object.fromEntries(Object.keys(editFloors).map((k) => [k, { zonas: (newData.floors as Record<string, FloorData>)[k].zones as unknown as Record<string, unknown>[] }])),
        },
      });
      toast.success("Planta salva");
      setEditDirty(false);
      setEditMode(false);
      setEditFloors(null);
      setEditHistory({ past: [], future: [] });
      setSelectedEdge(null);
      setSelectedZone(null);
      setMergePickMode(null);
      setRenamingZone(null);
      setDrawZoneMode(false);
      setDrawingZoneRect(null);
      drawingZoneRef.current = null;
      setOrphanList(null);
      onChanged();
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao salvar planta");
    } finally {
      setSavingPlan(false);
    }
  };

  useEffect(() => {
    if (!editMode) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;
      const meta = e.metaKey || e.ctrlKey;
      if (meta && !e.shiftKey && (e.key === "z" || e.key === "Z")) { e.preventDefault(); doUndo(); return; }
      if (meta && ((e.shiftKey && (e.key === "z" || e.key === "Z")) || e.key === "y" || e.key === "Y")) { e.preventDefault(); doRedo(); return; }
      if (e.key === "Escape") {
        if (mergePickMode) { setMergePickMode(null); e.preventDefault(); return; }
        if (drawZoneMode) { setDrawZoneMode(false); setDrawingZoneRect(null); drawingZoneRef.current = null; e.preventDefault(); return; }
        if (renamingZone) { setRenamingZone(null); e.preventDefault(); return; }
        if (selectedEdge) { setSelectedEdge(null); e.preventDefault(); return; }
        if (selectedZone != null) { setSelectedZone(null); e.preventDefault(); return; }
      }
      if ((e.key === "Delete" || e.key === "Backspace")) {
        if (selectedEdge) { e.preventDefault(); doDeleteSelectedEdge(); return; }
        if (selectedZone != null) { e.preventDefault(); doDeleteZone(selectedZone); return; }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editMode, selectedEdge, selectedZone, mergePickMode, drawZoneMode, renamingZone, editFloors, editHistory]);




  const onWheel = (e: React.WheelEvent) => {
    if (!floor) return;
    // Only zoom when Ctrl (Win/Linux) or Cmd (Mac) is held. Otherwise let the page scroll.
    if (!(e.ctrlKey || e.metaKey)) {
      if (!zoomHintShownRef.current) triggerZoomHint();
      return;
    }
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const factor = dir > 0 ? 1.15 : 1 / 1.15;
    const p = svgPoint(e.clientX, e.clientY);
    setView((v) => {
      const k = Math.max(0.4, Math.min(6, v.k * factor));
      return { k, x: p.x * v.k - p.x * k + v.x, y: p.y * v.k - p.y * k + v.y };
    });
  };

  // ============ Mobile touch: 1-finger = tap only (page scrolls), 2-finger = pan+pinch ============
  const touchStateRef = useRef<{
    mode: "none" | "tap" | "twofinger";
    startTouches: { id: number; x: number; y: number }[];
    startView: { x: number; y: number; k: number };
    startDist: number;
    startCenterClient: { x: number; y: number };
    startCenterSvg: { x: number; y: number };
    startTargetPinId: string | null;
    moved: boolean;
  }>({ mode: "none", startTouches: [], startView: { x: 0, y: 0, k: 1 }, startDist: 0, startCenterClient: { x: 0, y: 0 }, startCenterSvg: { x: 0, y: 0 }, startTargetPinId: null, moved: false });

  const onSvgTouchStart = (e: React.TouchEvent) => {
    if (!floor) return;
    const touches = Array.from(e.touches);
    const st = touchStateRef.current;
    if (touches.length === 1) {
      const t = touches[0];
      const el = (e.target as Element | null)?.closest?.("[data-pin-id]") as Element | null;
      const pinId = el?.getAttribute("data-pin-id") ?? null;
      st.mode = "tap";
      st.startTouches = [{ id: t.identifier, x: t.clientX, y: t.clientY }];
      st.startView = { ...viewRef.current };
      st.startTargetPinId = pinId;
      st.moved = false;
      // do NOT preventDefault: page must be able to scroll on 1-finger drag
    } else if (touches.length >= 2) {
      const [a, b] = touches;
      const dx = b.clientX - a.clientX; const dy = b.clientY - a.clientY;
      const dist = Math.hypot(dx, dy) || 1;
      const midClientX = (a.clientX + b.clientX) / 2;
      const midClientY = (a.clientY + b.clientY) / 2;
      const midSvg = svgPoint(midClientX, midClientY);
      st.mode = "twofinger";
      st.startTouches = [
        { id: a.identifier, x: a.clientX, y: a.clientY },
        { id: b.identifier, x: b.clientX, y: b.clientY },
      ];
      st.startView = { ...viewRef.current };
      st.startDist = dist;
      st.startCenterClient = { x: midClientX, y: midClientY };
      st.startCenterSvg = midSvg;
      st.startTargetPinId = null;
      st.moved = true;
    }
  };
  const onSvgTouchMove = (e: React.TouchEvent) => {
    if (!floor) return;
    const st = touchStateRef.current;
    const touches = Array.from(e.touches);
    if (st.mode === "tap" && touches.length === 1) {
      const t = touches[0];
      const start = st.startTouches[0];
      if (!start) return;
      if (!st.moved && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) {
        st.moved = true;
        // First 1-finger drag attempt: hint that map needs 2 fingers to move.
        if (!touchHintShownRef.current) triggerTouchHint();
      }
      // Do not preventDefault; do not update view. Let the page scroll.
    } else if (st.mode === "twofinger" && touches.length >= 2) {
      const [a, b] = touches;
      const dx = b.clientX - a.clientX; const dy = b.clientY - a.clientY;
      const dist = Math.hypot(dx, dy) || 1;
      const factor = dist / st.startDist;
      const k = Math.max(0.4, Math.min(6, st.startView.k * factor));
      // Pinch anchor: keep startCenterSvg fixed under the current midpoint (viewBox coords).
      const midClientX = (a.clientX + b.clientX) / 2;
      const midClientY = (a.clientY + b.clientY) / 2;
      // Additional 2-finger pan: delta of midpoint since start, converted to viewBox units.
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vbW = (mapAngle === 90 || mapAngle === 270) ? floor.H : floor.W;
      const vbH = (mapAngle === 90 || mapAngle === 270) ? floor.W : floor.H;
      const unitPerPxX = vbW / rect.width;
      const unitPerPxY = vbH / rect.height;
      const panDxU = (midClientX - st.startCenterClient.x) * unitPerPxX;
      const panDyU = (midClientY - st.startCenterClient.y) * unitPerPxY;
      const p = st.startCenterSvg;
      setView({
        k,
        x: p.x * st.startView.k - p.x * k + st.startView.x + panDxU,
        y: p.y * st.startView.k - p.y * k + st.startView.y + panDyU,
      });
    }
  };
  const onSvgTouchEnd = (e: React.TouchEvent) => {
    const st = touchStateRef.current;
    const wasTap = st.mode === "tap" && !st.moved;
    const targetPinId = st.startTargetPinId;
    if (e.touches.length === 0) {
      st.mode = "none";
      st.startTouches = [];
      st.moved = false;
      st.startTargetPinId = null;
      if (wasTap && targetPinId) {
        setSheetMachineId(targetPinId);
      }
    } else if (e.touches.length === 1 && st.mode === "twofinger") {
      // A finger was released — stop tracking two-finger; remaining single finger does nothing.
      const t = e.touches[0];
      st.mode = "tap";
      st.startTouches = [{ id: t.identifier, x: t.clientX, y: t.clientY }];
      st.startView = { ...viewRef.current };
      st.moved = true; // prevent this from being interpreted as a tap
      st.startTargetPinId = null;
    }
  };

  const onSvgMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if ((e.target as SVGElement).dataset?.role === "pin") return;
    if (ghostDims) return; // don't pan while placing
    if (editMode) {
      // Draw-zone mode: start rectangle
      if (drawZoneMode) {
        const p = svgPoint(e.clientX, e.clientY);
        drawingZoneRef.current = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
        setDrawingZoneRect(drawingZoneRef.current);
        return;
      }
      // Ignore clicks that land on edit-overlay elements (edges, vertices, buttons, zone hits)
      const tgt = e.target as Element | null;
      if (tgt && tgt.closest && tgt.closest('[data-role="edit-overlay"]')) return;
      setSelectedEdge(null);
      setSelectedZone(null);
      setRenamingZone(null);
      if (mergePickMode) setMergePickMode(null);
      setPanning({ x: e.clientX, y: e.clientY, vx: view.x, vy: view.y });
      return;
    }
    if (e.shiftKey && floor) {
      // start lasso
      const p = svgPoint(e.clientX, e.clientY);
      setLasso({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
      lassoRef.current = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      return;
    }
    setSelectedPinId(null);
    setPanning({ x: e.clientX, y: e.clientY, vx: view.x, vy: view.y });
  };


  const beginDrag = (e: React.MouseEvent, m: Machine) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (isMobile) return; // no editing on mobile: taps open the bottom sheet
    // Shift+click: toggle selection, no drag
    if (e.shiftKey) {
      lastDownRef.current = null;
      setSelectedIds((prev) => prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]);
      return;
    }
    const now = Date.now();
    const prev = lastDownRef.current;
    if (prev && prev.id === m.id && now - prev.t < 400) {
      lastDownRef.current = null;
      dragRef.current = null;
      clearGuides();
      openCtxMenu(m, e.clientX, e.clientY);
      return;
    }
    lastDownRef.current = { id: m.id, t: now };
    if (!floor) return;
    if (ghostDims) return; // placement takes precedence
    const gEl = e.currentTarget as SVGGElement;
    const rectEl = gEl.querySelector("rect[data-role='pin']") as SVGRectElement | null;
    const style = statusStyleOf(m.status);
    const prod = productById[m.product_id];
    const { w, h } = machineFootprint(prod);
    const rot = m.map_rotation ?? 0;
    // Group drag: if this pin is in a multi-selection, snapshot the others
    const curSel = selectedIdsRef.current;
    const isMulti = curSel.length > 1 && curSel.includes(m.id);
    let group: NonNullable<typeof dragRef.current>["group"] = undefined;
    if (isMulti) {
      group = [];
      const parent = gEl.parentNode as SVGGElement | null;
      for (const oid of curSel) {
        if (oid === m.id) continue;
        const om = machines.find((x) => x.id === oid);
        if (!om || om.map_x == null || om.map_y == null || om.map_floor !== floorKey) continue;
        const oEl = parent?.querySelector(`g[data-pin-id='${oid}']`) as SVGGElement | null;
        if (!oEl) continue;
        const oRectEl = oEl.querySelector("rect[data-role='pin']") as SVGRectElement | null;
        const oStyle = statusStyleOf(om.status);
        const { w: ow, h: oh } = machineFootprint(productById[om.product_id]);
        group.push({
          id: om.id, el: oEl, rectEl: oRectEl,
          ox: om.map_x, oy: om.map_y,
          dx: (om.map_x as number) - (m.map_x as number),
          dy: (om.map_y as number) - (m.map_y as number),
          w: ow, h: oh, rot: om.map_rotation ?? 0,
          baseFillColor: oRectEl?.getAttribute("fill") ?? P.maquina[estadoMapa(oStyle.value)].fill,
          baseStrokeColor: oRectEl?.getAttribute("stroke") ?? P.maquina[estadoMapa(oStyle.value)].stroke,
          lastX: om.map_x, lastY: om.map_y, lastValid: true,
        });
      }
    }
    const startPt = svgPoint(e.clientX, e.clientY);
    dragRef.current = {
      id: m.id, el: gEl, rectEl,
      ox: m.map_x as number, oy: m.map_y as number,
      startClientX: e.clientX, startClientY: e.clientY,
      offX: (m.map_x as number) - startPt.x,
      offY: (m.map_y as number) - startPt.y,
      w, h, rot,
      baseFillColor: rectEl?.getAttribute("fill") ?? P.maquina[estadoMapa(style.value)].fill,
      baseStrokeColor: rectEl?.getAttribute("stroke") ?? P.maquina[estadoMapa(style.value)].stroke,
      moved: false,
      lastX: m.map_x as number, lastY: m.map_y as number,
      lastValid: true,
      group,
    };
    if (!isMulti) setSelectedPinId(m.id);

  };


  // Global mouse listeners (drag + pan + ghost tracking)
  useEffect(() => {
    let raf: number | null = null;
    let latest: { cx: number; cy: number } | null = null;

    const applyMove = () => {
      raf = null;
      if (!latest) return;
      const { cx, cy } = latest;
      // Drawing zone rect (edit mode)
      if (drawingZoneRef.current) {
        const p = svgPoint(cx, cy);
        const next = { ...drawingZoneRef.current, x1: p.x, y1: p.y };
        drawingZoneRef.current = next;
        setDrawingZoneRect(next);
        return;
      }

      if (panning) {
        const svg = svgRef.current!;
        const rect = svg.getBoundingClientRect();
        if (!floor) return;
        const scaleX = floor.W / rect.width;
        const scaleY = floor.H / rect.height;
        setView((v) => ({ ...v, x: panning.vx + (cx - panning.x) * scaleX, y: panning.vy + (cy - panning.y) * scaleY }));
        return;
      }
      const p = svgPoint(cx, cy);
      // Lasso update
      if (lassoRef.current) {
        const next = { ...lassoRef.current, x1: p.x, y1: p.y };
        lassoRef.current = next;
        setLasso(next);
        return;
      }
      // Drag update — imperative
      const d = dragRef.current;
      if (d) {
        if (!d.moved) {
          if (Math.abs(cx - d.startClientX) < 5 && Math.abs(cy - d.startClientY) < 5) return;
          d.moved = true;
          setDragging(true);
          d.el.parentNode?.appendChild(d.el); // raise z-order
          d.el.style.cursor = "grabbing";
        }
        let px = p.x + d.offX, py = p.y + d.offY;
        if (gridSnapRef.current) {
          px = Math.round(px / GRID_STEP) * GRID_STEP;
          py = Math.round(py / GRID_STEP) * GRID_STEP;
        }
        // For group drag, exclude all group ids from magnetic snapping
        const groupIds = new Set<string>([d.id, ...(d.group ?? []).map((g) => g.id)]);
        const snap = computeMagneticEx(px, py, d.w, d.h, d.rot, groupIds);
        let fx = snap.x, fy = snap.y;
        let gvx = snap.guideX, ghy = snap.guideY;
        if ((snap.guideX != null || snap.guideY != null)
            && !isValidMachineRect(fx, fy, d.w, d.h, d.rot, floor?.zones)) {
          fx = px; fy = py; gvx = null; ghy = null;
        }
        const valid = isValidMachineRect(fx, fy, d.w, d.h, d.rot, floor?.zones);
        d.lastX = fx; d.lastY = fy; d.lastValid = valid;
        d.el.setAttribute("transform", `translate(${fx} ${fy}) rotate(${d.rot})`);
        if (d.rectEl) {
          d.rectEl.setAttribute("stroke", valid ? d.baseStrokeColor : P.invalido.stroke);
          d.rectEl.setAttribute("fill", valid ? d.baseFillColor : P.invalido.fill);
        }
        // Move group members preserving relative offsets
        if (d.group) {
          for (const gm of d.group) {
            const nx = fx + gm.dx;
            const ny = fy + gm.dy;
            const gv = isValidMachineRect(nx, ny, gm.w, gm.h, gm.rot, floor?.zones);
            gm.lastX = nx; gm.lastY = ny; gm.lastValid = gv;
            gm.el.setAttribute("transform", `translate(${nx} ${ny}) rotate(${gm.rot})`);
            if (gm.rectEl) {
              gm.rectEl.setAttribute("stroke", gv ? gm.baseStrokeColor : P.invalido.stroke);
              gm.rectEl.setAttribute("fill", gv ? gm.baseFillColor : P.invalido.fill);
            }
          }
        }
        setGuides(gvx, ghy);
        return;
      }
      // Ghost update
      if (ghostDims) {
        let gx = p.x, gy = p.y;
        if (gridSnapRef.current) {
          gx = Math.round(gx / GRID_STEP) * GRID_STEP;
          gy = Math.round(gy / GRID_STEP) * GRID_STEP;
        }
        // Magnetic guides for ghost too
        const snap = computeMagnetic(gx, gy, ghostDims.w, ghostDims.h, ghostRotRef.current, null);
        gx = snap.x; gy = snap.y;
        setGuides(snap.guideX, snap.guideY);
        ghostPosRef.current = { x: gx, y: gy };
        paintGhost();
      }
    };

    const onMove = (e: MouseEvent) => {
      latest = { cx: e.clientX, cy: e.clientY };
      if (raf == null) raf = requestAnimationFrame(applyMove);
    };

    const onUp = async () => {
      if (raf != null) { cancelAnimationFrame(raf); raf = null; }
      // Commit draw-zone rect
      if (drawingZoneRef.current) {
        const r = drawingZoneRef.current;
        drawingZoneRef.current = null;
        setDrawingZoneRect(null);
        doCreateZoneFromRect(r);
        return;
      }
      if (panning) setPanning(null);

      // Lasso commit
      if (lassoRef.current) {
        const L = lassoRef.current;
        lassoRef.current = null;
        setLasso(null);
        const moved = Math.abs(L.x1 - L.x0) > 0.5 || Math.abs(L.y1 - L.y0) > 0.5;
        if (moved) {
          const minX = Math.min(L.x0, L.x1), maxX = Math.max(L.x0, L.x1);
          const minY = Math.min(L.y0, L.y1), maxY = Math.max(L.y0, L.y1);
          const hits = pins
            .filter((m) => {
              const mx = m.map_x as number, my = m.map_y as number;
              return mx >= minX && mx <= maxX && my >= minY && my <= maxY;
            })
            .map((m) => m.id);
          setSelectedIds((prev) => {
            const merged = new Set(prev);
            for (const id of hits) merged.add(id);
            return Array.from(merged);
          });
        }
        return;
      }
      const d = dragRef.current;
      if (d) {
        d.el.style.cursor = "grab";
        dragRef.current = null;
        setDragging(false);
        clearGuides();

        if (!d.moved) return; // click, not drag
        lastDownRef.current = null;
        const revertAll = () => {
          d.el.setAttribute("transform", `translate(${d.ox} ${d.oy}) rotate(${d.rot})`);
          if (d.rectEl) {
            d.rectEl.setAttribute("stroke", d.baseStrokeColor);
            d.rectEl.setAttribute("fill", d.baseFillColor);
          }
          if (d.group) for (const gm of d.group) {
            gm.el.setAttribute("transform", `translate(${gm.ox} ${gm.oy}) rotate(${gm.rot})`);
            if (gm.rectEl) {
              gm.rectEl.setAttribute("stroke", gm.baseStrokeColor);
              gm.rectEl.setAttribute("fill", gm.baseFillColor);
            }
          }
        };
        // Group drag: any invalid → revert group
        if (d.group && d.group.length > 0) {
          const anyInvalid = !d.lastValid || d.group.some((gm) => !gm.lastValid);
          if (anyInvalid) {
            revertAll();
            toast.error("Posição inválida para o grupo — revertido");
            return;
          }
          try {
            const updates = [{ id: d.id, x: d.lastX, y: d.lastY, rot: d.rot }, ...d.group.map((gm) => ({ id: gm.id, x: gm.lastX, y: gm.lastY, rot: gm.rot }))];
            const r = await aplicarMovimentoMapa(updates.map((u) => ({ id: u.id, patch: { map_x: u.x, map_y: u.y, map_floor: floorKey } })));
            if (r.decisao === "negado") { revertAll(); return; }
            // Proposta: a posição oficial só muda na aprovação — reverte o visual.
            if (r.decisao === "proposta") revertAll();
            if (r.falhas === 0) {
              toast.success(r.decisao === "proposta"
                ? `${r.ok} movimentaç${r.ok > 1 ? "ões" : "ão"} enviada${r.ok > 1 ? "s" : ""} para aprovação`
                : `${r.ok} máquinas movidas`);
            } else if (r.ok === 0) {
              toast.error(r.mensagem ?? "Erro ao salvar grupo");
              if (r.decisao === "direto") revertAll();
              return;
            } else {
              toast.warning(`${r.ok} de ${r.ok + r.falhas} movidas — ${r.falhas} recusada${r.falhas > 1 ? "s" : ""}`);
            }
            onChanged();
          } catch (err: any) {
            toast.error(err?.message ?? "Erro ao salvar grupo");
            revertAll();
          }
          return;
        }
        // Single drag: check swap on strong overlap
        const target = findOverlappingMachineRef.current?.(d.lastX, d.lastY, d.w, d.h, d.rot, d.id, 0.5);
        if (target) {
          const dragged = machines.find((x) => x.id === d.id);
          revertAll();
          if (dragged) setSwapConfirm({ dragged, target });
          return;
        }
        if (!d.lastValid) {
          revertAll();
          toast.error("Posição inválida: dentro de uma área verde e sem tocar em estruturas");
          return;
        }
        try {
          const r = await aplicarMovimentoMapa([{ id: d.id, patch: { map_x: d.lastX, map_y: d.lastY, map_floor: floorKey } }]);
          if (r.decisao === "negado") { revertAll(); return; }
          if (r.falhas === 0) {
            if (r.decisao === "proposta") {
              revertAll(); // espera aprovação
              toast.success("Movimentação enviada para aprovação");
            } else {
              toast.success("Posição atualizada");
            }
            onChanged();
          } else {
            toast.error(r.mensagem ?? "Erro ao salvar posição");
            revertAll();
          }
        } catch (err: any) {
          toast.error(err?.message ?? "Erro ao salvar posição");
          revertAll();
        }
      }
    };


    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      if (raf != null) cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panning, floor, floorKey, ghostDims, onChanged, pins, productById]);

  const onSvgClick = async (e: React.MouseEvent) => {
    if (!floor) return;
    if ((e.target as SVGElement).dataset?.role === "pin") return;
    const raw = svgPoint(e.clientX, e.clientY);
    let p = gridSnapRef.current
      ? { x: Math.round(raw.x / GRID_STEP) * GRID_STEP, y: Math.round(raw.y / GRID_STEP) * GRID_STEP }
      : raw;
    const rot = ghostRotRef.current;
    // Apply magnetic snap for placements (same as ghost visual)
    const dims = stampProduct ? machineFootprint(stampProduct)
      : positioningMachine ? machineFootprint(productById[positioningMachine.product_id])
      : null;
    if (dims) {
      const snap = computeMagnetic(p.x, p.y, dims.w, dims.h, rot, positioningMachine?.id ?? null);
      const cand = { x: snap.x, y: snap.y };
      if (isValidMachineRect(cand.x, cand.y, dims.w, dims.h, rot, floor.zones)) {
        p = cand;
      }
    }
    clearGuides();

    // Stamp mode → insert new machine
    if (stampProduct) {
      if (decisaoMapa === "negado") {
        toast.error("Você não tem permissão para editar o mapa", { id: "mapa-sem-permissao" });
        return;
      }
      const { w, h } = machineFootprint(stampProduct);
      if (!isValidMachineRect(p.x, p.y, w, h, rot, floor.zones)) {
        toast.error("Posição inválida (área verde, sem tocar pilares/estruturas)");
        return;
      }
      try {
        const isDraft = !!unit && unit.initialized_at == null;
        // Auto-aprovação SOMENTE para admin/gerente_geral. gerente_unidade que estampe no mapa entra pendente.
        const canAutoApprove = careIdMap.isAdminOrGG;
        const { data: uData } = await getLocalUser();
        const uid = uData.user?.id ?? null;
        const insertRow: any = {
          product_id: stampProduct.id, unit_id: unitId,
          map_x: p.x, map_y: p.y, map_floor: floorKey, map_rotation: rot,
        };
        if (canAutoApprove) {
          insertRow.approved_at = new Date().toISOString();
          insertRow.approved_by = uid;
        }
        const { data, error } = await (supabase as any).from("care_machines")
          .insert(insertRow)
          .select("id, seq_number").single();
        if (error) throw new Error(error.message);
        let seq: number | null = data.seq_number;
        if ((isDraft || !canAutoApprove) && seq != null) {
          await (supabase as any).from("care_machines").update({ seq_number: null }).eq("id", data.id);
          seq = null;
        }
        toast.success(seq != null && unit ? `${machineCode(unit.code, seq)} criada` : "Máquina criada");
        onChanged();
        // stay in stamp mode
      } catch (err: any) {
        toast.error(err?.message ?? "Erro ao criar máquina");
      }
      return;
    }

    // Positioning existing machine
    if (positioningMachine) {
      const { w, h } = machineFootprint(productById[positioningMachine.product_id]);
      if (!isValidMachineRect(p.x, p.y, w, h, rot, floor.zones)) {
        toast.error("Posição inválida (área verde, sem tocar pilares/estruturas)");
        return;
      }
      try {
        const r = await aplicarMovimentoMapa([{ id: positioningMachine.id, patch: { map_x: p.x, map_y: p.y, map_floor: floorKey, map_rotation: rot } }]);
        if (r.decisao === "negado") return;
        if (r.falhas === 0) {
          toast.success(r.decisao === "proposta" ? "Movimentação enviada para aprovação" : "Máquina posicionada");
          onChanged();
          setPositioningMachineId(null);
        } else {
          toast.error(r.mensagem ?? "Erro ao posicionar");
        }
      } catch (err: any) {
        toast.error(err?.message ?? "Erro ao posicionar");
      }
    }
  };

  // Product search for stamp panel
  const filteredProducts = useMemo(() => {
    const q = addSearch.trim();
    const base = products;
    if (!q) return base.slice(0, 40);
    const words = normalizeStr(q).split(/\s+/).filter(Boolean);
    return base.filter((p) => {
      const b = p.brand_id ? brandById[p.brand_id]?.name ?? "" : "";
      const m = p.model_id ? modelById[p.model_id]?.name ?? "" : "";
      const groups = (mgByProduct[p.id] ?? []).map((g) => g.name).join(" ");
      const hay = normalizeStr([p.name, p.secondary_name ?? "", b, m, groups, p.manufacturer_code ?? ""].join(" "));
      return words.every((w) => hay.includes(w));
    }).slice(0, 80);
  }, [products, addSearch, brandById, modelById, mgByProduct]);


  return (
    <main className="mx-auto max-w-[1200px] px-5 sm:px-8 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">Mapa da unidade</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Planta baixa e localização física das máquinas.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {!isMobile && unit && unit.initialized_at == null && careIdMap.isAppAdmin && (
            <Button
              size="sm"
              onClick={() => setOpenInitMap(true)}
              className="text-warning-foreground font-semibold"
              style={{ background: "var(--warning)" }}
              disabled={machines.filter((m) => m.unit_id === unit.id).length === 0}
              title="Gerar códigos definitivos"
            >
              <Rocket className="size-4 mr-1.5" /> Iniciar unidade
            </Button>
          )}
          {!isMobile && floorplan && (
            <Button
              size="sm"
              onClick={() => { setPositioningMachineId(null); setShowAddPanel(true); }}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              <Plus className="size-4 mr-1.5" /> Adicionar máquina
            </Button>
          )}
        </div>
      </div>

      {(positioningMachine || stampProduct) && (
        <div className="mb-3 rounded-lg border p-3 flex items-center justify-between gap-3"
          style={{ borderColor: CARE, background: `color-mix(in srgb, ${CARE} 8%, transparent)` }}>
          <div className="text-sm">
            <span className="font-semibold">
              {stampProduct ? "Modo carimbo:" : "Modo posicionamento:"}
            </span>{" "}
            {stampProduct
              ? <>clique nas áreas verdes para soltar <b>{stampProduct.name}</b>. Tecla <kbd className="px-1 border rounded">R</kbd> gira 90°. Esc para concluir.</>
              : <>clique em uma área verde para posicionar{" "}
                <span className="font-mono font-semibold">
                  {unit && positioningMachine ? machineCode(unit.code, positioningMachine.seq_number) : ""}
                </span>. Tecla <kbd className="px-1 border rounded">R</kbd> gira 90°.</>}
          </div>
          <Button size="sm" variant="outline" onClick={() => { setStampProduct(null); setPositioningMachineId(null); }}>
            <X className="size-4 mr-1.5" /> {stampProduct ? "Concluir" : "Cancelar"}
          </Button>
        </div>
      )}

      {!floorplan ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Planta ainda não cadastrada para esta unidade.
        </div>
      ) : (
        <>
          {floorKeys.length > 1 && (
            <div className="inline-flex rounded-lg border border-border bg-card p-1 mb-3">
              {floorKeys.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFloorKey(k)}
                  className={cn(
                    "px-3 py-1 rounded-md text-xs font-semibold transition",
                    k === floorKey ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                  style={k === floorKey ? { background: CARE } : undefined}
                >
                  {FLOOR_LABELS[k] ?? k}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {!isMobile && (
              <>
                <Button variant="outline" size="sm" onClick={() => setView((v) => ({ ...v, k: Math.min(6, v.k * 1.2) }))}><ZoomIn className="size-4" /></Button>
                <Button variant="outline" size="sm" onClick={() => setView((v) => ({ ...v, k: Math.max(0.4, v.k / 1.2) }))}><ZoomOut className="size-4" /></Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => setView({ x: 0, y: 0, k: fitK })}><Maximize2 className="size-4 mr-1.5" /> Ajustar</Button>
            {isMobile && (
              <Button
                variant="outline"
                size="sm"
                onClick={cycleMapAngle}
                title={`Girar planta (${mapAngle}°)`}
                aria-label={`Girar planta (atual ${mapAngle}°)`}
              >
                <RotateCw className="size-4" />
              </Button>
            )}
            {!isMobile && (
              <button
                type="button"
                onClick={() => setGridSnap((v) => !v)}
                className={cn(
                  "px-2.5 py-1.5 rounded-md text-xs font-semibold border transition",
                  gridSnap ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground border-border"
                )}
                style={gridSnap ? { background: CARE, borderColor: CARE } : undefined}
                title="Encaixar posições em passos de 25 cm"
              >
                Grade 25 cm
              </button>
            )}
            {!isMobile && canManageMap && (
              <Button
                variant="outline"
                size="sm"
                onClick={cycleMapAngle}
                title={`Girar planta (atual ${mapAngle}°) — ciclo 0/90/180/270`}
              >
                <RotateCw className="size-4 mr-1.5" /> Girar {mapAngle}°
              </Button>
            )}
            {!isMobile && careIdMap.isAdminOrGG && floorplan && floor && (
              <Button
                variant="outline"
                size="sm"
                onClick={saveDefaultRotation}
                disabled={savingDefaultRot || (floor.default_rotation ?? -1) === mapAngle}
                title={`Salvar ${mapAngle}° como orientação padrão de ${FLOOR_LABELS[floorKey] ?? floorKey}`}
              >
                <Save className="size-4 mr-1.5" /> {savingDefaultRot ? "Salvando…" : "Definir como padrão"}
              </Button>
            )}

            {EDITOR_ENABLED && !isMobile && canEditPlan && !editMode && (
              <Button variant="outline" size="sm" onClick={enterEditMode} title="Editar zonas da planta">
                <Pencil className="size-4 mr-1.5" /> Editar planta
              </Button>
            )}
            {isMobile ? (
              <div className="text-[11px] text-muted-foreground ml-auto flex items-center gap-2">
                <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-[3px] border" style={{ background: P.maquina.ok.fill, borderColor: P.maquina.ok.stroke }} />ok</span>
                <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-[3px]" style={{ background: P.maquina.manutencao.fill }} />manutenção</span>
                <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-[3px]" style={{ background: P.maquina.parado.fill }} />parado</span>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground ml-auto">
                {isMac ? "Cmd" : "Ctrl"}+roda: zoom · arrastar: mover
              </div>
            )}
          </div>

          {editMode && (
            <div className="mb-2 flex items-center gap-2 rounded-lg border-2 px-3 py-2 flex-wrap"
              style={{ borderColor: "var(--primary)", background: "color-mix(in srgb, var(--primary) 8%, transparent)" }}>
              <div className="text-sm font-semibold">Editando planta — {FLOOR_LABELS[floorKey] ?? floorKey}</div>
              {mergePickMode && (
                <div className="text-xs font-semibold px-2 py-1 rounded bg-primary text-primary-foreground">
                  Clique na outra zona para mesclar · Esc cancela
                </div>
              )}
              {drawZoneMode && (
                <div className="text-xs font-semibold px-2 py-1 rounded bg-primary text-primary-foreground">
                  Clique e arraste no mapa para desenhar a zona · Esc cancela
                </div>
              )}
              <div className="ml-auto flex items-center gap-2 flex-wrap">
                <Button size="sm" variant="outline" onClick={() => {
                  setDrawZoneMode((v) => !v); setSelectedEdge(null); setSelectedZone(null); setMergePickMode(null);
                }} title="Desenhar retângulo para criar uma nova zona">
                  <Plus className="size-4 mr-1" /> Nova zona
                </Button>
                <Button size="sm" variant="outline" onClick={doUndo} disabled={editHistory.past.length === 0} title="Desfazer (⌘/Ctrl+Z)">
                  <Undo2 className="size-4 mr-1" /> Desfazer
                </Button>
                <Button size="sm" variant="outline" onClick={doRedo} disabled={editHistory.future.length === 0} title="Refazer (⌘/Ctrl+Shift+Z)">
                  <Redo2 className="size-4 mr-1" /> Refazer
                </Button>
                <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold relative" onClick={() => doSavePlan()} disabled={savingPlan}>
                  <Save className="size-4 mr-1" /> {savingPlan ? "Salvando…" : "Salvar"}
                  {editDirty && !savingPlan && (
                    <span className="absolute -top-1 -right-1 inline-block size-2.5 rounded-full ring-2 ring-background bg-warning" />
                  )}
                </Button>
                <Button size="sm" variant="outline" onClick={exitEditMode}>
                  <X className="size-4 mr-1" /> Sair
                </Button>
              </div>
            </div>
          )}




          <div className="relative">
            {floor && (
              <div className="relative rounded-xl border border-border overflow-hidden" style={{ background: P.chao }}>
                {(showZoomHint || showTouchHint) && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                    <div className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white shadow-lg"
                      style={{ background: "color-mix(in srgb, var(--marinho) 88%, transparent)" }}>
                      {showTouchHint
                        ? "Use dois dedos para mover o mapa"
                        : `Use ${isMac ? "Cmd" : "Ctrl"} + rolagem do mouse para dar zoom`}
                    </div>
                  </div>
                )}
                <svg
                  ref={svgRef}
                  viewBox={(mapAngle === 90 || mapAngle === 270)
                    ? `0 0 ${floor.H} ${floor.W}`
                    : `0 0 ${floor.W} ${floor.H}`}
                  className={cn(
                    "w-full select-none",
                    isMobile ? "touch-pan-y h-[calc(100dvh-220px)] min-h-[420px]" : "touch-none h-[70vh]"
                  )}
                  style={{ cursor: ghostDims ? "crosshair" : panning ? "grabbing" : "grab" }}
                  onWheel={isMobile ? undefined : onWheel}
                  onMouseDown={isMobile ? undefined : onSvgMouseDown}
                  onClick={isMobile ? undefined : onSvgClick}
                  onTouchStart={isMobile ? onSvgTouchStart : undefined}
                  onTouchMove={isMobile ? onSvgTouchMove : undefined}
                  onTouchEnd={isMobile ? onSvgTouchEnd : undefined}
                  onTouchCancel={isMobile ? onSvgTouchEnd : undefined}
                >
                  <g
                    ref={rootGRef}
                    transform={(() => {
                      const base = `translate(${view.x} ${view.y}) scale(${view.k})`;
                      if (mapAngle === 90) return `${base} translate(${floor.H} 0) rotate(90)`;
                      if (mapAngle === 180) return `${base} translate(${floor.W} ${floor.H}) rotate(180)`;
                      if (mapAngle === 270) return `${base} translate(0 ${floor.W}) rotate(270)`;
                      return base;
                    })()}
                  >


                    {(() => {
                      const editZonesCur = editMode && editFloors ? editFloors[floorKey] : null;
                      const zoneList: { d: string; name: string; area?: number; maq?: boolean; i: number }[] =
                        editZonesCur
                          ? editZonesCur.map((z, i) => ({
                              d: pointsToPathD(z.points),
                              name: z.name,
                              area: Math.round(polyAreaAbs(z.points) * UNIT_TO_M * UNIT_TO_M * 10) / 10,
                              maq: z.maq,
                              i,
                            }))
                          : (floor.zones ?? []).map((z, i) => ({ d: z.d, name: z.name, area: z.area, maq: z.maq, i }));
                      // O mapa não marca setores (Gustavo, 08/12/2026): na visão normal a zona
                      // é só a LINHA (ela fecha paredes que o desenho da planta não tem), sem
                      // preenchimento e sem nome; cor só ao posicionar máquina e ao editar.
                      const soContorno = !editMode && !ghostDims;
                      return zoneList
                        .slice()
                        .sort((a, b) => Number(!!a.maq === false) - Number(!!b.maq === false))
                        .map((z) => {
                          const isMaq = !!z.maq;
                          const positioning = !!ghostDims;
                          const fill = soContorno ? "none" : isMaq ? P.zonaMaq.fill : P.zonaOutra.fill;
                          const stroke = soContorno ? P.contornoZona : isMaq ? P.zonaMaq.stroke : P.zonaOutra.stroke;
                          const sw = editMode ? Math.max(0.6, 1.6 / view.k) : (positioning ? 2 : 1);
                          return (
                            <path
                              key={z.i}
                              ref={(el) => {
                                if (editMode) zonePathRefs.current.set(z.i, el);
                              }}
                              d={z.d}
                              fill={fill}
                              stroke={stroke}
                              strokeWidth={sw}
                            >
                              {!soContorno && <title>{z.name}{z.area ? ` — ${z.area} m²` : ""}</title>}
                            </path>
                          );
                        });
                    })()}
                    {floor.desenho ? (
                      <g pointerEvents="none">
                        {floor.desenho.loucas && <path d={floor.desenho.loucas} fill="none" stroke={P.escada} strokeWidth={0.35} opacity={0.75} />}
                        {floor.desenho.escadas && <path d={floor.desenho.escadas} fill="none" stroke={P.escada} strokeWidth={0.45} />}
                        {floor.desenho.portas && <path d={floor.desenho.portas} fill="none" stroke={P.escada} strokeWidth={0.45} />}
                        {floor.desenho.vidros && <path d={floor.desenho.vidros} fill="none" stroke={P.parede} strokeWidth={0.7} opacity={0.6} />}
                        {floor.desenho.paredes_cheias && <path d={floor.desenho.paredes_cheias} fill={P.parede} fillRule="evenodd" />}
                        {floor.desenho.paredes && <path d={floor.desenho.paredes} fill="none" stroke={P.parede} strokeWidth={0.7} />}
                      </g>
                    ) : (
                      <>
                        {floor.stairs && (
                          <path d={floor.stairs} fill="none" stroke={P.escada} strokeWidth={0.5} />
                        )}
                        {floor.walls && (
                          <path d={floor.walls} fill="none" stroke={P.parede} strokeWidth={1} strokeLinecap="square" strokeLinejoin="miter" />
                        )}
                      </>
                    )}
                    <g opacity={editMode ? 0.25 : 1} pointerEvents={editMode ? "none" : undefined}>
                    {pins.map((m) => {
                      const x = m.map_x as number;
                      const y = m.map_y as number;
                      const style = statusStyleOf(m.status);
                      const cor = P.maquina[estadoMapa(m.status)];
                      const code = unit ? machineCode(unit.code, m.seq_number) : "";
                      const isSelected = selectedIds.includes(m.id);
                      const prod = productById[m.product_id];
                      const hasDims = prod?.length_cm != null && prod?.width_cm != null;
                      const { w: rectW, h: rectH } = machineFootprint(prod);
                      const rot = m.map_rotation ?? 0;
                      const simplifyToPoint = view.k < 0.55;
                      const strokeW = Math.max(0.6, 1.4 / view.k);
                      // Pill: horizontal on screen (counter-rotated). Limit font by BOTH machine axes.
                      const rotMod = ((rot % 180) + 180) % 180;
                      const isSideways = rotMod > 45 && rotMod < 135;
                      const horizDim = isSideways ? rectH : rectW; // horizontal on screen after rotation
                      const vertDim = isSideways ? rectW : rectH;
                      const CHAR_W = 0.66; // per-digit width factor of fontSize
                      const PAD_FACTOR = 0.6; // total horizontal padding as factor of fontSize
                      const fontFromV = vertDim * 0.62 * 0.68;
                      const fontFromH = (horizDim * 0.84) / (3 * CHAR_W + PAD_FACTOR);
                      const badgeFont = Math.max(0, Math.min(fontFromV, fontFromH, 14));
                      const badgeH = badgeFont / 0.7;
                      const badgeW = badgeFont * (3 * CHAR_W + PAD_FACTOR);
                      const badgeFontPx = badgeFont * view.k * pxPerUnit;
                      const showBadge = !simplifyToPoint && view.k >= fitK * 0.97 && badgeFontPx >= 5;
                      const placing = !!ghostDims;
                      return (
                        <g
                          key={m.id}
                          data-pin-id={m.id}
                          transform={`translate(${x} ${y}) rotate(${rot})`}
                          data-role="pin"
                          style={{ cursor: placing ? "crosshair" : "grab" }}
                          pointerEvents={placing ? "none" : undefined}
                          onMouseDown={(e) => beginDrag(e, m)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            dragRef.current = null;
                            lastDownRef.current = null;
                            clearGuides();
                            openCtxMenu(m, e.clientX, e.clientY);
                          }}
                          onTouchStart={isMobile ? undefined : (e) => {
                            const t = e.touches[0]; if (!t) return;
                            touchStartPosRef.current = { x: t.clientX, y: t.clientY };
                            if (touchLongPressRef.current) window.clearTimeout(touchLongPressRef.current);
                            touchLongPressRef.current = window.setTimeout(() => {
                              openCtxMenu(m, t.clientX, t.clientY);
                            }, 500);
                          }}
                          onTouchMove={(e) => {
                            const t = e.touches[0]; const s = touchStartPosRef.current;
                            if (!t || !s) return;
                            if (Math.abs(t.clientX - s.x) > 8 || Math.abs(t.clientY - s.y) > 8) {
                              if (touchLongPressRef.current) { window.clearTimeout(touchLongPressRef.current); touchLongPressRef.current = null; }
                            }
                          }}
                          onTouchEnd={() => {
                            if (touchLongPressRef.current) { window.clearTimeout(touchLongPressRef.current); touchLongPressRef.current = null; }
                          }}
                          onTouchCancel={() => {
                            if (touchLongPressRef.current) { window.clearTimeout(touchLongPressRef.current); touchLongPressRef.current = null; }
                          }}
                        >
                          {simplifyToPoint ? (
                            <circle data-role="pin" r={6 / view.k} fill={estadoMapa(m.status) === "ok" ? cor.stroke : cor.fill} stroke={isSelected ? P.selecao : P.contornoPonto} strokeWidth={(isSelected ? 3 : 1.5) / view.k} />
                          ) : (
                            <>
                              {isSelected && (() => {
                                const rx = Math.min(1.6, Math.min(rectW, rectH) * 0.12);
                                const breathe = selectedIds.length === 1 && !dragging;
                                const ringW = Math.max(1.5, 3 / view.k);
                                return (
                                  <g className={breathe ? "m4-care-halo-breathe" : ""} pointerEvents="none">
                                    <rect
                                      x={-rectW / 2 - 2}
                                      y={-rectH / 2 - 2}
                                      width={rectW + 4}
                                      height={rectH + 4}
                                      rx={rx + 1}
                                      ry={rx + 1}
                                      fill={P.selecaoHalo}
                                      stroke="none"
                                    />
                                    <rect
                                      x={-rectW / 2 - ringW / 2}
                                      y={-rectH / 2 - ringW / 2}
                                      width={rectW + ringW}
                                      height={rectH + ringW}
                                      rx={rx + ringW / 2}
                                      ry={rx + ringW / 2}
                                      fill="none"
                                      stroke={P.selecao}
                                      strokeWidth={ringW}
                                    />
                                  </g>
                                );
                              })()}
                              <rect
                                data-role="pin"
                                x={-rectW / 2}
                                y={-rectH / 2}
                                width={rectW}
                                height={rectH}
                                rx={Math.min(1.6, Math.min(rectW, rectH) * 0.12)}
                                ry={Math.min(1.6, Math.min(rectW, rectH) * 0.12)}
                                fill={cor.fill}
                                stroke={isSelected ? P.selecao : cor.stroke}
                                strokeWidth={style.strokeDash ? Math.max(strokeW, 1.6 / view.k) : strokeW}
                                strokeDasharray={style.strokeDash ? `${Math.max(1.2, 2.4 / view.k)} ${Math.max(0.8, 1.6 / view.k)}` : undefined}
                              />

                              {showBadge && (() => {
                                const draft = m.seq_number == null;
                                const sw = Math.max(0.4, 1 / view.k);
                                // Número direto na máquina, na cor de texto do estado (planta de
                                // papel); o rascunho (sem número) ganha só um tracejado.
                                const badgeFill = "none";
                                const badgeStroke = draft ? cor.texto : "none";
                                const badgeText = cor.texto;
                                 // Counter-rotate to keep pill horizontal; also flip if it would be upside-down.
                                 let pillRot = -rot - rotDeg;
                                 pillRot = ((pillRot % 360) + 540) % 360 - 180; // → (-180, 180]
                                 if (pillRot > 90) pillRot -= 180;
                                 else if (pillRot <= -90) pillRot += 180;
                                 return (
                                   <g transform={`rotate(${pillRot})`} pointerEvents="none">
                                    <rect
                                      x={-badgeW / 2}
                                      y={-badgeH / 2}
                                      width={badgeW}
                                      height={badgeH}
                                      rx={badgeH * 0.3}
                                      ry={badgeH * 0.3}
                                      fill={badgeFill}
                                      stroke={badgeStroke}
                                      strokeWidth={sw}
                                      strokeDasharray={draft ? `${sw * 2.2} ${sw * 1.6}` : undefined}
                                    />
                                    <text
                                      x={0}
                                      y={0}
                                      textAnchor="middle"
                                      dominantBaseline="central"
                                      fill={badgeText}
                                      style={{ fontFamily: "var(--f-texto)" }}
                                      fontWeight={700}
                                      fontSize={badgeFont}
                                      letterSpacing={Math.max(0.05, 0.15 / view.k)}
                                    >
                                      {seqLabel(m.seq_number)}
                                    </text>
                                  </g>
                                );
                              })()}
                            </>
                          )}
                          <title>{code} — {style.label}{hasDims ? ` · ${(prod!.length_cm as number) / 100}×${(prod!.width_cm as number) / 100} m` : ""}</title>
                        </g>
                      );

                    })}
                    </g>
                    {/* ============= Ghost overlay: propostas de movimento ============= */}
                    {!editMode && (() => {
                      const ghosts = machines.filter((m) => {
                        if (m.unit_id !== unitId) return false;
                        if (m.move_requested_at == null) return false;
                        if (m.proposed_map_x == null || m.proposed_map_y == null) return false;
                        const pfk = m.proposed_map_floor || m.map_floor || floorKeys[0];
                        if (pfk !== floorKey) return false;
                        const canSee = canSeeGhosts || (!!myUserId && m.move_requested_by === myUserId);
                        return canSee;
                      });
                      if (ghosts.length === 0) return null;
                      return (
                        <g pointerEvents="none">
                          {ghosts.map((m) => {
                            const prod = productById[m.product_id];
                            const { w, h } = machineFootprint(prod);
                            const rot = m.proposed_map_rotation ?? m.map_rotation ?? 0;
                            const px = m.proposed_map_x as number;
                            const py = m.proposed_map_y as number;
                            const hasCurrent = m.map_x != null && m.map_y != null && (m.map_floor || floorKeys[0]) === floorKey;
                            const sw = Math.max(0.6, 1.4 / view.k);
                            const dash = `${Math.max(1.2, 2.4 / view.k)} ${Math.max(0.8, 1.6 / view.k)}`;
                            return (
                              <g key={`ghost-${m.id}`}>
                                {hasCurrent && (
                                  <line
                                    x1={m.map_x as number} y1={m.map_y as number}
                                    x2={px} y2={py}
                                    stroke={P.maquina.manutencao.stroke} strokeWidth={Math.max(0.4, 0.8 / view.k)}
                                    strokeDasharray={`${Math.max(0.6, 1.2 / view.k)} ${Math.max(0.6, 1.2 / view.k)}`}
                                    opacity={0.7}
                                  />
                                )}
                                <g transform={`translate(${px} ${py}) rotate(${rot})`}>
                                  <rect
                                    x={-w / 2} y={-h / 2} width={w} height={h}
                                    rx={Math.min(1.6, Math.min(w, h) * 0.12)}
                                    ry={Math.min(1.6, Math.min(w, h) * 0.12)}
                                    fill="none"
                                    stroke={P.maquina.manutencao.stroke}
                                    strokeWidth={sw}
                                    strokeDasharray={dash}
                                  />
                                </g>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()}
                    {/* ============= Edit overlay ============= */}
                    {editMode && editFloors && (
                      <g data-role="edit-overlay">
                        <style>{`
                          .m4-edge-hit { fill: none; stroke: transparent; }
                          .m4-edge-hit[data-orient="h"] { cursor: ns-resize; }
                          .m4-edge-hit[data-orient="v"] { cursor: ew-resize; }
                          .m4-edge-hit:hover + .m4-edge-vis { stroke: ${EDICAO} !important; }
                          .m4-edge-hit[data-selected="true"] + .m4-edge-vis { stroke: ${EDICAO} !important; }
                          .m4-vertex { fill: ${EDICAO}; stroke: ${P.chao}; cursor: move; }
                          .m4-vertex:hover { fill: ${P.verticeHover}; }
                        `}</style>
                        {(editFloors[floorKey] ?? []).map((z, zi) => {
                          const n = z.points.length;
                          const hitW = Math.max(1.5, 3 / view.k);
                          const visW = Math.max(0.6, 1.2 / view.k);
                          const vSize = 8 / (view.k * pxPerUnit);
                          const vStroke = Math.max(0.3, 0.6 / view.k);
                          const isZoneSel = selectedZone === zi;
                          const isMergePick = mergePickMode != null && mergePickMode.firstZi !== zi;
                          const isMergeFirst = mergePickMode != null && mergePickMode.firstZi === zi;
                          const dPath = pointsToPathD(z.points);
                          return (
                            <g key={`ez-${zi}`}>
                              {/* Interior hit for whole-zone select / drag / merge-pick */}
                              <path
                                ref={(el) => { zoneHitRefs.current.set(zi, el); }}
                                d={dPath}
                                fill={isMergePick ? P.edicaoSuave : "rgba(255,255,255,0.001)"}
                                stroke="none"
                                pointerEvents="fill"
                                style={{ cursor: isMergePick ? "pointer" : drawZoneMode ? "crosshair" : "move" }}
                                onPointerDown={(e) => {
                                  if (drawZoneMode) return;
                                  if (mergePickMode) {
                                    e.stopPropagation();
                                    doMergeInto(mergePickMode.firstZi, zi);
                                    return;
                                  }
                                  beginZoneDrag(e, zi);
                                }}
                                onPointerMove={onEditDragMove}
                                onPointerUp={endEditDrag}
                                onPointerCancel={endEditDrag}
                              />
                              {/* Selected/merge-first zone outline */}
                              {(isZoneSel || isMergeFirst) && (
                                <path
                                  d={dPath}
                                  fill="none"
                                  stroke={EDICAO}
                                  strokeWidth={Math.max(0.8, 2 / view.k)}
                                  strokeDasharray={isMergeFirst ? `${1.5 / view.k} ${1.5 / view.k}` : undefined}
                                  pointerEvents="none"
                                />
                              )}
                              {z.points.map((_p, ei) => {
                                const a = z.points[ei];
                                const b = z.points[(ei + 1) % n];
                                const horiz = edgeIsHorizontal(a, b);
                                const eKey = `${zi}-${ei}`;
                                const isSel = selectedEdge?.zi === zi && selectedEdge?.ei === ei;
                                return (
                                  <g key={`e-${ei}`}>
                                    <line
                                      ref={(el) => { edgeHitRefs.current.set(eKey, el); }}
                                      className="m4-edge-hit"
                                      data-orient={horiz ? "h" : "v"}
                                      data-selected={isSel ? "true" : "false"}
                                      x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                                      strokeWidth={hitW}
                                      pointerEvents="stroke"
                                      onPointerDown={(e) => beginEdgeDrag(e, zi, ei)}
                                      onPointerMove={onEditDragMove}
                                      onPointerUp={endEditDrag}
                                      onPointerCancel={endEditDrag}
                                    />
                                    <line
                                      ref={(el) => { edgeElRefs.current.set(eKey, el); }}
                                      className="m4-edge-vis"
                                      x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                                      stroke={isSel ? EDICAO : P.arestaEdicao}
                                      strokeWidth={visW}
                                      pointerEvents="none"
                                    />
                                  </g>
                                );
                              })}
                              {z.points.map((p, vi) => (
                                <rect
                                  key={`v-${vi}`}
                                  ref={(el) => { vertexElRefs.current.set(`${zi}-${vi}`, el); }}
                                  className="m4-vertex"
                                  x={p.x - vSize / 2}
                                  y={p.y - vSize / 2}
                                  width={vSize}
                                  height={vSize}
                                  strokeWidth={vStroke}
                                  onPointerDown={(e) => beginVertexDrag(e, zi, vi)}
                                  onPointerMove={onEditDragMove}
                                  onPointerUp={endEditDrag}
                                  onPointerCancel={endEditDrag}
                                />
                              ))}
                            </g>
                          );
                        })}
                        {/* Selected-zone floating toolbar */}
                        {selectedZone != null && !mergePickMode && !renamingZone && (() => {
                          const z = editFloors?.[floorKey]?.[selectedZone];
                          if (!z) return null;
                          const bb = polyBBox(z.points);
                          const cx = (bb.x0 + bb.x1) / 2;
                          const topY = bb.y0;
                          const k = view.k;
                          const bh = 22 / (k * pxPerUnit);
                          const gap = 4 / (k * pxPerUnit);
                          const off = 14 / (k * pxPerUnit);
                          const sw = Math.max(0.15, 0.35 / k);
                          const fs = bh * 0.42;
                          const zi = selectedZone;
                          type Btn = { label: string; onClick: () => void; danger?: boolean };
                          const btns: Btn[] = [
                            { label: "Renomear", onClick: () => setRenamingZone({ zi, value: z.name ?? "" }) },
                            { label: "Duplicar", onClick: () => doDuplicateZone(zi) },
                            { label: z.maq ? "Máq ✓" : "Máq ✗", onClick: () => doToggleMaqZone(zi) },
                            { label: "Mesclar…", onClick: () => setMergePickMode({ firstZi: zi }) },
                            { label: "Excluir", onClick: () => doDeleteZone(zi), danger: true },
                          ];
                          // Rough per-button widths based on label length
                          const widths = btns.map((b) => Math.max(50, b.label.length * fs * 0.65 + fs * 1.2) / (k * pxPerUnit) * k);
                          const total = widths.reduce((s, w) => s + w, 0) + gap * (btns.length - 1);
                          let cursor = -total / 2;
                          return (
                            <g transform={`translate(${cx} ${topY - off})`}>
                              {btns.map((b, i) => {
                                const w = widths[i];
                                const x = cursor;
                                cursor += w + gap;
                                return (
                                  <g key={i} transform={`translate(${x} ${-bh})`} style={{ cursor: "pointer" }} onClick={b.onClick}>
                                    <rect width={w} height={bh} rx={bh * 0.25} ry={bh * 0.25}
                                      fill={P.rotuloEdicao}
                                      stroke={b.danger ? P.invalido.stroke : EDICAO} strokeWidth={sw} />
                                    <text x={w / 2} y={bh / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs}
                                      fill={b.danger ? P.invalido.stroke : EDICAO}
                                      style={{ fontFamily: "var(--f-texto)" }} fontWeight={700}>{b.label}</text>
                                  </g>
                                );
                              })}
                            </g>
                          );
                        })()}
                        {/* Inline rename input at zone centroid */}
                        {renamingZone && (() => {
                          const z = editFloors?.[floorKey]?.[renamingZone.zi];
                          if (!z) return null;
                          const c = polyCentroid(z.points);
                          const k = view.k;
                          const w = 160 / (k * pxPerUnit);
                          const h = 26 / (k * pxPerUnit);
                          return (
                            <foreignObject x={c.x - w / 2} y={c.y - h / 2} width={w} height={h}>
                              <input
                                autoFocus
                                value={renamingZone.value}
                                onChange={(e) => setRenamingZone({ ...renamingZone, value: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") { e.preventDefault(); doRenameZoneCommit(renamingZone.zi, renamingZone.value.trim()); }
                                  else if (e.key === "Escape") { e.preventDefault(); setRenamingZone(null); }
                                }}
                                onBlur={() => doRenameZoneCommit(renamingZone.zi, renamingZone.value.trim())}
                                placeholder="(sem nome)"
                                style={{
                                  width: "100%", height: "100%", border: `1px solid ${EDICAO}`,
                                  background: P.rotuloEdicao, color: EDICAO,
                                  fontFamily: "var(--f-texto)", fontWeight: 700,
                                  fontSize: "12px", textAlign: "center", padding: "0 8px", borderRadius: "6px",
                                  outline: "none",
                                }}
                              />
                            </foreignObject>
                          );
                        })()}
                        {/* Draw-zone ghost rect */}
                        {drawingZoneRect && (() => {
                          const x0 = Math.min(drawingZoneRect.x0, drawingZoneRect.x1);
                          const y0 = Math.min(drawingZoneRect.y0, drawingZoneRect.y1);
                          const w = Math.abs(drawingZoneRect.x1 - drawingZoneRect.x0);
                          const h = Math.abs(drawingZoneRect.y1 - drawingZoneRect.y0);
                          return (
                            <rect x={x0} y={y0} width={w} height={h}
                              fill={P.edicaoSuave} stroke={EDICAO}
                              strokeWidth={Math.max(0.3, 0.6 / view.k)}
                              strokeDasharray={`${1.2 / view.k} ${1.2 / view.k}`}
                              pointerEvents="none" />
                          );
                        })()}

                        {/* Selected-edge action buttons */}
                        {selectedEdge && (() => {
                          const z = editFloors?.[floorKey]?.[selectedEdge.zi];
                          if (!z) return null;
                          const n = z.points.length;
                          const a = z.points[selectedEdge.ei];
                          const b = z.points[(selectedEdge.ei + 1) % n];
                          const mx = (a.x + b.x) / 2;
                          const my = (a.y + b.y) / 2;
                          const k = view.k;
                          const bw = 80 / (k * pxPerUnit);
                          const bh = 22 / (k * pxPerUnit);
                          const gap = 6 / (k * pxPerUnit);
                          const off = 18 / (k * pxPerUnit);
                          const sw = Math.max(0.15, 0.35 / k);
                          const fs = bh * 0.45;
                          return (
                            <g transform={`translate(${mx} ${my - off})`}>
                              <g transform={`translate(${-bw - gap / 2} ${-bh / 2})`} style={{ cursor: "pointer" }} onClick={doDeleteSelectedEdge}>
                                <rect width={bw} height={bh} rx={bh * 0.25} ry={bh * 0.25} fill={P.rotuloEdicao} stroke={EDICAO} strokeWidth={sw} />
                                <text x={bw / 2} y={bh / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs} fill={EDICAO} style={{ fontFamily: "var(--f-texto)" }} fontWeight={700}>Excluir traço</text>
                              </g>
                              <g transform={`translate(${gap / 2} ${-bh / 2})`} style={{ cursor: "pointer" }} onClick={doSplitSelectedEdge}>
                                <rect width={bw} height={bh} rx={bh * 0.25} ry={bh * 0.25} fill={P.rotuloEdicao} stroke={EDICAO} strokeWidth={sw} />
                                <text x={bw / 2} y={bh / 2} textAnchor="middle" dominantBaseline="central" fontSize={fs} fill={EDICAO} style={{ fontFamily: "var(--f-texto)" }} fontWeight={700}>Dividir traço</text>
                              </g>
                            </g>
                          );
                        })()}
                        {/* Live cota badge (imperative) */}
                        <g ref={cotaGRef} visibility="hidden" pointerEvents="none">
                          <rect x={-8} y={-2.2} width={16} height={2.6} rx={0.6} ry={0.6}
                            fill={P.rotuloEdicao} stroke={EDICAO} strokeWidth={Math.max(0.15, 0.3 / view.k)}
                            transform={`scale(${1 / view.k})`} />
                          <text ref={cotaTextRef} x={0} y={0} textAnchor="middle" dominantBaseline="middle"
                            fill={EDICAO} fontSize={11 / view.k} fontWeight={700}
                            style={{ fontFamily: "var(--f-texto)" }} />
                        </g>
                      </g>
                    )}
                    {/* Alignment guides (imperative) */}
                    <g ref={guidesGRef} pointerEvents="none" />
                    {/* Lasso rectangle */}
                    {lasso && (
                      <rect
                        x={Math.min(lasso.x0, lasso.x1)}
                        y={Math.min(lasso.y0, lasso.y1)}
                        width={Math.abs(lasso.x1 - lasso.x0)}
                        height={Math.abs(lasso.y1 - lasso.y0)}
                        fill={P.edicaoSuave}
                        stroke={EDICAO}
                        strokeWidth={Math.max(0.25, 0.6 / view.k)}
                        strokeDasharray={`${1.2 / view.k} ${1.2 / view.k}`}
                        pointerEvents="none"
                      />
                    )}
                    {/* Ghost — imperative, hidden until first mousemove */}
                    <g ref={ghostGRef} visibility="hidden" pointerEvents="none">
                      <rect
                        ref={ghostRectRef}
                        x={-4} y={-4} width={8} height={8}
                        rx={1.2} ry={1.2}
                        fill={P.valido.fill}
                        stroke={P.valido.stroke}
                        strokeWidth={0.8}
                      />
                    </g>
                  </g>
                </svg>
              </div>
            )}

            {/* Add-from-map floating panel */}
            {showAddPanel && (
              <div className="absolute top-0 right-0 h-full w-[340px] bg-card border-l border-border shadow-xl z-10 flex flex-col rounded-r-xl">
                <div className="p-3 border-b border-border flex items-center justify-between">
                  <div className="font-semibold text-sm">Adicionar máquina no mapa</div>
                  <Button variant="ghost" size="sm" onClick={() => setShowAddPanel(false)}>
                    <X className="size-4" />
                  </Button>
                </div>
                <div className="p-3 border-b border-border">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      autoFocus
                      value={addSearch}
                      onChange={(e) => setAddSearch(e.target.value)}
                      placeholder="Buscar produto…"
                      className="pl-9"
                    />
                  </div>
                  <div className="text-xs text-muted-foreground mt-2">
                    Escolha um produto → clique no mapa em áreas verdes. <kbd className="px-1 border rounded">R</kbd> gira, Esc conclui.
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-border">
                  {filteredProducts.length === 0 ? (
                    <div className="p-4 text-sm text-muted-foreground text-center">Nenhum produto</div>
                  ) : filteredProducts.map((p) => {
                    const b = p.brand_id ? brandById[p.brand_id]?.name : "";
                    const m = p.model_id ? modelById[p.model_id]?.name : "";
                    const hasDims = p.length_cm != null && p.width_cm != null;
                    const active = stampProduct?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => { setStampProduct(p); setPositioningMachineId(null); setShowAddPanel(false); }}
                        className={cn(
                          "w-full text-left p-2.5 flex items-center gap-2 hover:bg-muted/50 transition",
                          active && "bg-muted"
                        )}
                      >
                        <div className="size-11 rounded bg-muted flex-shrink-0 flex items-center justify-center overflow-hidden">
                          {p.photo_url ? <CarePhoto src={p.photo_url} alt="" className="w-full h-full object-contain" /> : <ImageIcon className="size-4 text-muted-foreground/40" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{p.name}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {b ?? "—"}{m ? ` · ${m}` : ""}
                          </div>
                          {hasDims && (
                            <div className="text-[10px] text-muted-foreground/80 mt-0.5">
                              {(p.length_cm as number) / 100}×{(p.width_cm as number) / 100} m
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {selectedIds.length > 1 && !ghostDims && (
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
              <span className="font-semibold text-foreground">{selectedIds.length} máquinas selecionadas</span>
              <Button
                size="sm"
                variant="outline"
                className="text-destructive hover:text-destructive"
                onClick={() => removeManyFromMap(selectedIds)}
              >
                <X className="size-3.5 mr-1" /> Remover do mapa (Del)
              </Button>
              <span>Arraste qualquer uma para mover em grupo · Esc limpa a seleção</span>
            </div>
          )}
          {selectedIds.length === 1 && !ghostDims && (() => {
            const selM = machines.find((x) => x.id === selectedPinId);
            return (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                <Button size="sm" variant="outline" onClick={rotateSelected}>Girar 90° (R)</Button>
                <Button size="sm" variant="outline" onClick={() => selM && openCtxMenuNearMachine(selM)}>Menu</Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => selM && removeFromMap(selM)}
                >
                  <X className="size-3.5 mr-1" /> Remover do mapa (Del)
                </Button>
                <span>Shift+clique: multi-seleção · Ctrl/⌘+C copia, Ctrl/⌘+V cola · Esc desseleciona</span>
              </div>
            );
          })()}
        </>
      )}


      {ctxMenu && (() => {
        const m = machines.find((x) => x.id === ctxMenu.machineId);
        if (!m) return null;
        const p = productById[m.product_id];
        const code = unit ? machineCode(unit.code, m.seq_number) : "";
        const style = statusStyleOf(m.status);
        const W = 260;
        const H = 240;
        let left = ctxMenu.cx + 10;
        let top = ctxMenu.cy + 10;
        if (typeof window !== "undefined") {
          if (left + W > window.innerWidth - 8) left = ctxMenu.cx - W - 10;
          if (top + H > window.innerHeight - 8) top = window.innerHeight - H - 8;
          if (left < 8) left = 8;
          if (top < 8) top = 8;
        }
        return (
          <div
            ref={ctxMenuRef}
            className="fixed z-50 rounded-lg border border-border bg-card shadow-2xl overflow-hidden"
            style={{ left, top, width: W }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-2.5 border-b border-border">
              <div className="font-mono text-xs font-semibold">{code}</div>
              <div className="text-xs text-muted-foreground truncate mt-0.5">{p?.name ?? "—"}</div>
              <div
                className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wide font-semibold px-1.5 py-0.5 rounded"
                style={{ background: style.bg, color: style.fg }}
              >
                <span className="size-1.5 rounded-full" style={{ background: style.fg }} />
                {style.label}
              </div>
            </div>
            <button
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition"
              onClick={() => { setFichaMachine(m); setCtxMenu(null); }}
            >
              Ver ficha completa
            </button>
            <button
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition"
              onClick={() => { rotateSelected(); }}
            >
              Girar 90°
            </button>
            {(() => {
              const otherKey = floorKeys.find((k) => k !== floorKey);
              if (!otherKey) return null;
              const otherLabel = FLOOR_LABELS[otherKey] ?? otherKey;
              return (
                <button
                  className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition inline-flex items-center gap-2"
                  onClick={() => {
                    setCtxMenu(null);
                    setStampProduct(null);
                    setFloorKey(otherKey);
                    setPositioningMachineId(m.id);
                  }}
                >
                  <ArrowLeftRight className="size-4" /> Mover para {otherLabel}
                </button>
              );
            })()}
            <button
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition"
              onClick={() => { removeFromMap(m); setCtxMenu(null); }}
            >
              Remover do mapa
            </button>

            <button
              className="w-full text-left px-3 py-2 text-sm hover:bg-warning/10 transition inline-flex items-center gap-2 text-warning"
              onClick={() => { setReportMachine(m); setCtxMenu(null); }}
            >
              <AlertTriangle className="size-4" /> Reportar problema
            </button>

            {unit && unit.initialized_at != null && m.seq_number != null && (
              <button
                className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition inline-flex items-center gap-2"
                onClick={() => { setReplaceMachine(m); setCtxMenu(null); }}
              >
                <Replace className="size-4" /> Substituir máquina…
              </button>
            )}

            <div className="h-px bg-border" />
            <button
              className="w-full text-left px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition"
              onClick={() => { setDelDialogIds([m.id]); setCtxMenu(null); }}
            >
              Excluir instância…
            </button>

          </div>
        );
      })()}

      {swapConfirm && (() => {
        const A = swapConfirm.dragged, B = swapConfirm.target;
        const pA = productById[A.product_id], pB = productById[B.product_id];
        const codeA = unit ? machineCode(unit.code, A.seq_number) : "";
        const codeB = unit ? machineCode(unit.code, B.seq_number) : "";
        const seqA = seqLabel(A.seq_number);
        const seqB = seqLabel(B.seq_number);
        const doSwap = async () => {
          const r = await aplicarMovimentoMapa([
            { id: A.id, patch: { map_x: B.map_x, map_y: B.map_y, map_rotation: B.map_rotation, map_floor: B.map_floor } },
            { id: B.id, patch: { map_x: A.map_x, map_y: A.map_y, map_rotation: A.map_rotation, map_floor: A.map_floor } },
          ]);
          if (r.decisao === "negado") return;
          if (r.falhas === 0) {
            toast.success(r.decisao === "proposta" ? "Troca enviada para aprovação" : `${codeA} ⇅ ${codeB} trocadas`);
            setSwapConfirm(null);
            onChanged();
          } else if (r.ok === 0) {
            toast.error(r.mensagem ?? "Erro ao trocar posições");
          } else {
            toast.warning(`${r.ok} de ${r.ok + r.falhas} trocadas — ${r.falhas} recusada${r.falhas > 1 ? "s" : ""}`);
            setSwapConfirm(null);
            onChanged();
          }
        };
        const Pill = ({ seq }: { seq: string }) => (
          <div className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-[13px]"
            style={{ background: "color-mix(in srgb, var(--positive) 34%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 45%, transparent)", color: "var(--positive)", letterSpacing: "0.5px" }}>
            {seq}
          </div>
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setSwapConfirm(null)}>
            <div className="rounded-xl border border-border bg-card shadow-2xl w-[420px] max-w-[92vw] p-4" onClick={(e) => e.stopPropagation()}>
              <div className="text-base font-semibold mb-3">Trocar de lugar?</div>
              <div className="flex items-center gap-3 mb-2 p-2 rounded-lg bg-muted/40">
                <Pill seq={seqA} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{pA?.name ?? "—"}</div>
                  <div className="font-mono text-xs text-muted-foreground truncate">{codeA}</div>
                </div>
              </div>
              <div className="text-center text-xs text-muted-foreground py-1">⇅ troca com</div>
              <div className="flex items-center gap-3 mb-4 p-2 rounded-lg bg-muted/40">
                <Pill seq={seqB} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{pB?.name ?? "—"}</div>
                  <div className="font-mono text-xs text-muted-foreground truncate">{codeB}</div>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setSwapConfirm(null)}>Cancelar</Button>
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold" onClick={doSwap}>Trocar</Button>
              </div>
            </div>
          </div>
        );
      })()}




      <MachineFichaDialog
        machine={fichaMachine}
        onOpenChange={(v) => { if (!v) setFichaMachine(null); }}
        units={units}
        product={fichaMachine ? productById[fichaMachine.product_id] ?? null : null}
        brand={fichaMachine && productById[fichaMachine.product_id]?.brand_id ? brandById[productById[fichaMachine.product_id]!.brand_id!] ?? null : null}
        model={fichaMachine && productById[fichaMachine.product_id]?.model_id ? modelById[productById[fichaMachine.product_id]!.model_id!] ?? null : null}
        mgs={fichaMachine ? (mgByProduct[fichaMachine.product_id] ?? []) : []}
        mgById={mgById}
        selSysById={selSysById}
        onSaved={onChanged}
        onOpenProduct={onOpenProduct}
        onViewOnMap={(m) => { setFichaMachine(null); setStampProduct(null); onViewOnMap(m); }}
        onReplace={(m) => { setFichaMachine(null); setReplaceMachine(m); }}
        onReport={(m) => { setFichaMachine(null); setReportMachine(m); }}
      />

      <ReplaceMachineDialog
        open={replaceMachine !== null}
        onOpenChange={(v) => { if (!v) setReplaceMachine(null); }}
        machine={replaceMachine}
        unit={replaceMachine ? units.find((u) => u.id === replaceMachine.unit_id) ?? null : null}
        currentProduct={replaceMachine ? productById[replaceMachine.product_id] ?? null : null}
        products={products}
        brandById={brandById}
        modelById={modelById}
        onDone={onChanged}
      />

      <ReportProblemDialog
        machine={reportMachine}
        product={reportMachine ? productById[reportMachine.product_id] ?? null : null}
        unit={reportMachine ? units.find((u) => u.id === reportMachine.unit_id) ?? null : null}
        onOpenChange={(v) => { if (!v) setReportMachine(null); }}
        onDone={onChanged}
      />

      {/* Mobile bottom sheet — tap on a machine */}
      <MobileMachineSheet
        machineId={sheetMachineId}
        onOpenChange={(v) => { if (!v) setSheetMachineId(null); }}
        machines={machines}
        products={products}
        unit={unit ?? null}
        canManage={canManageMap}
        onReport={(m) => { setSheetMachineId(null); setReportMachine(m); }}
        onOpenFicha={(m) => { setSheetMachineId(null); setFichaMachine(m); }}
        onChanged={() => { onChanged(); }}
      />


      {(() => {
        const ids = delDialogIds ?? [];
        const items: DelItem[] = ids
          .map((id) => machines.find((m) => m.id === id))
          .filter((m): m is Machine => !!m)
          .map((m) => {
            const p = productById[m.product_id];
            const u = units.find((x) => x.id === m.unit_id);
            return {
              id: m.id,
              seq: m.seq_number,
              productName: p?.name ?? "—",
              code: u ? machineCode(u.code, m.seq_number) : seqLabel(m.seq_number),
              unitName: u?.name ?? "—",
            };
          });
        return (
          <DeleteMachinesDialog
            open={delDialogIds !== null && items.length > 0}
            onOpenChange={(v) => { if (!v) setDelDialogIds(null); }}
            items={items}
            mode={careIdMap.isAdminOrGG ? "delete" : "request"}
            onDeleted={() => { setDelDialogIds(null); setSelectedIds([]); onChanged(); }}
          />
        );
      })()}

      {keyDelMenu && (() => {
        const ids = keyDelMenu.ids;
        const first = machines.find((m) => m.id === ids[0]);
        if (!first) return null;
        const p = productById[first.product_id];
        const code = unit ? machineCode(unit.code, first.seq_number) : "";
        const many = ids.length > 1;
        const close = () => setKeyDelMenu(null);
        const removeThese = async () => {
          close();
          if (many) await removeManyFromMap(ids);
          else await removeFromMap(first);
        };
        const deleteThese = () => { close(); setDelDialogIds([...ids]); };
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={close}>
            <div className="rounded-xl border border-border bg-card shadow-2xl w-[380px] max-w-[92vw] p-4" onClick={(e) => e.stopPropagation()}>
              <div className="text-sm font-semibold mb-3">O que fazer com {many ? "a seleção" : "esta máquina"}?</div>
              <div className="flex items-center gap-2.5 mb-4 p-2 rounded-lg bg-muted/40">
                <div className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-[13px] flex-shrink-0"
                  style={{ background: "color-mix(in srgb, var(--positive) 34%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 45%, transparent)", color: "var(--positive)", letterSpacing: "0.5px" }}>
                  {seqLabel(first.seq_number)}
                </div>
                <div className="min-w-0 flex-1">
                  {many ? (
                    <div className="text-sm font-semibold">{ids.length} máquinas selecionadas</div>
                  ) : (
                    <>
                      <div className="text-sm font-semibold truncate">{p?.name ?? "—"}</div>
                      <div className="font-mono text-[11px] text-muted-foreground truncate">{code}</div>
                    </>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Button
                  className="w-full justify-start bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                  onClick={removeThese}
                >
                  <X className="size-4 mr-2" /> Remover do mapa
                </Button>
                <Button
                  variant="destructive"
                  className="w-full justify-start"
                  onClick={deleteThese}
                >
                  <Trash2 className="size-4 mr-2" /> Excluir instância…
                </Button>
                <Button variant="outline" className="w-full" onClick={close}>Cancelar</Button>
              </div>
            </div>
          </div>
        );
      })()}

      <InitializeUnitDialog
        open={openInitMap}
        onOpenChange={setOpenInitMap}
        unit={unit ?? null}
        unitMachines={machines.filter((m) => unit && m.unit_id === unit.id)}
        productById={productById}
        modelById={modelById}
        onDone={onChanged}
      />

      <Dialog open={!!orphanList} onOpenChange={(v) => { if (!v) setOrphanList(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-warning" />
              Máquinas fora de zona de máquinas
            </DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground">
            Após esta edição, {orphanList?.length ?? 0} {(orphanList?.length ?? 0) === 1 ? "máquina ficou fora" : "máquinas ficaram fora"} de qualquer área verde. As máquinas não serão movidas nem removidas.
          </div>
          <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border">
            {(orphanList ?? []).map((m) => {
              const p = productById[m.product_id];
              return (
                <div key={m.id} className="flex items-center gap-2.5 px-3 py-2">
                  <div className="inline-flex items-center justify-center rounded-full px-2.5 py-1 font-mono font-bold text-[12px]"
                    style={{ background: "color-mix(in srgb, var(--positive) 34%, transparent)", border: "1px solid color-mix(in srgb, var(--positive) 45%, transparent)", color: "var(--positive)" }}>
                    {seqLabel(m.seq_number)}
                  </div>
                  <div className="text-sm font-semibold truncate">{p?.name ?? "—"}</div>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOrphanList(null)} disabled={savingPlan}>Cancelar</Button>
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold" onClick={() => { setOrphanList(null); doSavePlan(true); }} disabled={savingPlan}>
              Salvar mesmo assim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>


  );
}
