import { Suspense, lazy, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronDown, ExternalLink, Minus, Plus, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { usePatioFoto } from "@/components/tools/patio/PatioFotos";
import { useModelo3dUrl } from "@/lib/care/modelo3d";
import { SETOR_LABEL, type CatalogEquip } from "@/lib/tools/patioCatalog";
import type { PatioItem } from "@/lib/tools/patio";
import {
  CAMPOS_FICHA,
  STATUS_TXT,
  textoCampo,
  useEquivalentes,
  useFamilias,
  useSpec,
  type Campo,
} from "@/lib/care/fichaTecnica";

const Modelo3DViewer = lazy(() => import("@/components/care/Modelo3DViewer"));

/**
 * Ficha da máquina no Pátio (01/12/2026, mockup A aprovado pelo Gustavo, SEM o
 * bloco «Na rede (Care)»). Abre ao clicar na foto ou no nome de uma linha.
 * Só LÊ o Care: os detalhes (altura, carga, 3D, site) vêm de care_products
 * quando a máquina é do catálogo; equipamento próprio mostra o que tem.
 * Preço não aparece: não existe no cadastro (nada inventado).
 */

const CARGA: Record<string, string> = {
  bateria: "Bateria de placas",
  anilheiro: "Anilheiro",
  bateria_anilheiro: "Bateria + anilheiro",
  motor_eletronico: "Motor eletrônico",
};

type Detalhe = {
  height_cm: number | null;
  load_type: string | null;
  estacoes: number | null;
  model_3d_url: string | null;
  manufacturer_url: string | null;
};

function useDetalhe(e: CatalogEquip | null) {
  const id = e?.origem === "care" ? e.id : null;
  return useQuery({
    queryKey: ["patio", "ficha", id],
    enabled: !!id,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Detalhe | null> => {
      const { data, error } = await supabase
        .from("care_products")
        .select("height_cm, load_type, estacoes, model_3d_url, manufacturer_url")
        .eq("id", id as string)
        .maybeSingle();
      if (error) throw error;
      return (data as Detalhe | null) ?? null;
    },
  });
}

const fmtCm = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const fmtM2 = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Aba = "foto" | "3d" | "piso";

/** Comparar (01/12): a quantidade em cada pátio, editável onde dá (sem onQtd = só leitura). */
export type LadoFicha = {
  letra: string;
  nome: string;
  qtd: number;
  cor: string;
  /** Texto sobre `cor` (o par -foreground do token); sem ele, o do primary. */
  corTexto?: string;
  onQtd?: (qtd: number) => void;
  /** por que não edita (ex.: unidade do Care) */
  motivo?: string;
};

export function FichaMaquina({
  equip,
  item,
  onFechar,
  onQtd,
  onRemover,
  onTrocar,
  lados,
}: {
  equip: CatalogEquip | null;
  item: PatioItem | null;
  onFechar: () => void;
  /** no Comparar: troca o bloco «Neste pátio» pelos dois pátios */
  lados?: LadoFicha[];
  /** ausentes = pátio somente leitura */
  onQtd?: (qtd: number) => void;
  onRemover?: () => void;
  onTrocar?: () => void;
}) {
  const aberta = !!equip && !!item;
  return (
    <Sheet open={aberta} onOpenChange={(v) => !v && onFechar()}>
      <SheetContent
        side="right"
        className="m4-marca m4-tema w-full sm:max-w-[540px] p-0 flex flex-col gap-0"
      >
        {equip && item && (
          <Conteudo
            key={equip.key}
            e={equip}
            item={item}
            onQtd={onQtd}
            onRemover={onRemover}
            onTrocar={onTrocar}
            lados={lados}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Conteudo({
  e,
  item,
  onQtd,
  onRemover,
  onTrocar,
  lados,
}: {
  e: CatalogEquip;
  item: PatioItem;
  lados?: LadoFicha[];
  onQtd?: (qtd: number) => void;
  onRemover?: () => void;
  onTrocar?: () => void;
}) {
  const det = useDetalhe(e).data ?? null;
  const url3d = useModelo3dUrl(det?.model_3d_url ?? null);
  const [aba, setAba] = useState<Aba>("foto");

  // a medida do item vale sobre a do catálogo (mesma regra da lista)
  const comp = item.comprimento_cm ?? e.comprimento_cm;
  const larg = item.largura_cm ?? e.largura_cm;
  const alt = det?.height_cm != null ? Number(det.height_cm) : null;
  const piso = comp != null && larg != null ? (comp * larg) / 10000 : null;

  const abas: { k: Aba; t: string; ok: boolean }[] = [
    { k: "foto", t: "Foto", ok: true },
    { k: "3d", t: "3D", ok: !!det?.model_3d_url },
    { k: "piso", t: "Ocupação no piso", ok: piso != null },
  ];

  const medidas =
    comp != null && larg != null
      ? `${fmtCm(comp)} × ${fmtCm(larg)}${alt != null ? ` × ${fmtCm(alt)}` : ""} cm`
      : null;

  const ficha: { k: string; v: string }[] = [
    { k: "Setor", v: SETOR_LABEL[e.setor] ?? e.setor },
    ...(det?.load_type ? [{ k: "Carga", v: CARGA[det.load_type] ?? det.load_type }] : []),
    ...(medidas
      ? [{ k: alt != null ? "Medidas (C × L × A)" : "Medidas (C × L)", v: medidas }]
      : []),
    ...(piso != null ? [{ k: "Ocupação no piso", v: `${fmtM2(piso)} m²` }] : []),
    ...(det?.estacoes ? [{ k: "Estações", v: String(det.estacoes) }] : []),
    ...(e.linha && e.linha !== "Sem linha" ? [{ k: "Linha", v: e.linha }] : []),
  ];

  return (
    <>
      <div className="px-6 pt-6 pb-4 pr-14">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]">
            {e.marca}
          </span>
          {e.codigo && (
            <span className="text-[12px] font-semibold text-muted-foreground">{e.codigo}</span>
          )}
          {e.origem === "own" && (
            <span className="rounded-sm border border-border px-1 py-px text-[9px] uppercase tracking-wide text-muted-foreground">
              próprio
            </span>
          )}
        </div>
        <SheetTitle className="mt-2 font-display text-[22px] font-extrabold leading-tight">
          {e.nome}
        </SheetTitle>
        <SheetDescription
          className={e.nomeSecundario ? "text-[13px] text-muted-foreground" : "sr-only"}
        >
          {e.nomeSecundario || `Ficha de ${e.nome}`}
        </SheetDescription>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 flex flex-col gap-5">
        <div
          role="tablist"
          aria-label="Ver a máquina"
          className="self-start flex gap-1 rounded-xl bg-muted p-1"
        >
          {abas
            .filter((a) => a.ok)
            .map((a) => (
              <button
                key={a.k}
                type="button"
                role="tab"
                aria-selected={aba === a.k}
                onClick={() => setAba(a.k)}
                className={`h-9 rounded-lg px-3.5 text-[13px] font-semibold transition-colors ${
                  aba === a.k
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {a.t}
              </button>
            ))}
        </div>

        <div className="relative h-[300px] shrink-0 overflow-hidden rounded-2xl border border-border bg-white">
          {aba === "foto" && <FotoZoom e={e} />}
          {aba === "3d" &&
            (url3d ? (
              <div className="absolute inset-0 bg-muted">
                <Suspense fallback={null}>
                  <Modelo3DViewer url={url3d} aoMedir={() => undefined} />
                </Suspense>
                <span className="absolute left-3 bottom-3 rounded-md bg-background/85 px-2 py-1 text-[11px] text-muted-foreground">
                  Arraste para girar · role para aproximar
                </span>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-[12px] text-muted-foreground">
                Abrindo o 3D…
              </div>
            ))}
          {aba === "piso" && comp != null && larg != null && (
            <Planta comp={comp} larg={larg} alt={alt} piso={piso!} />
          )}
        </div>

        {ficha.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
              Ficha técnica
            </h3>
            <dl className="grid grid-cols-2 gap-2.5">
              {ficha.map((f) => (
                <div key={f.k} className="rounded-xl bg-muted/60 px-3.5 py-3">
                  <dt className="text-[11.5px] font-semibold text-muted-foreground">{f.k}</dt>
                  <dd className="mt-0.5 text-[14px] font-bold">{f.v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {e.origem === "care" && <FichaCompleta productId={e.id} comp={comp} larg={larg} />}

        {lados ? (
          <section className="rounded-xl border border-border p-3.5 flex flex-col gap-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
              Quantidade nos pátios
            </span>
            {lados.map((l) => (
              <div key={l.letra} className="flex items-center gap-3">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg font-display text-[14px] font-extrabold"
                  style={{ background: l.cor, color: l.corTexto ?? "var(--primary-foreground)" }}
                >
                  {l.letra}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-bold">{l.nome}</span>
                  {!l.onQtd && l.motivo && (
                    <span className="block text-[11.5px] text-muted-foreground">{l.motivo}</span>
                  )}
                </span>
                {l.onQtd ? (
                  <span className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Diminuir em ${l.letra}`}
                      disabled={l.qtd <= 0}
                      onClick={() => l.onQtd!(l.qtd - 1)}
                      className="size-10 rounded-lg border border-border flex items-center justify-center hover:bg-muted disabled:opacity-30"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="min-w-8 text-center font-display text-[20px] font-extrabold tabular-nums">
                      {l.qtd}
                    </span>
                    <button
                      type="button"
                      aria-label={`Aumentar em ${l.letra}`}
                      onClick={() => l.onQtd!(l.qtd + 1)}
                      className="size-10 rounded-lg border border-border flex items-center justify-center hover:bg-muted"
                    >
                      <Plus className="size-4" />
                    </button>
                  </span>
                ) : (
                  <span className="min-w-8 text-center font-display text-[20px] font-extrabold tabular-nums">
                    {l.qtd}
                  </span>
                )}
              </div>
            ))}
          </section>
        ) : (
          <section className="rounded-xl border border-border p-3.5 flex flex-col gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
              Neste pátio
            </span>
            <div className="flex items-center gap-2.5">
              {onQtd ? (
                <>
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    onClick={() => (item.qtd <= 1 ? onRemover?.() : onQtd(item.qtd - 1))}
                    className="size-11 rounded-lg border border-border flex items-center justify-center hover:bg-muted"
                  >
                    <Minus className="size-4" />
                  </button>
                  <span className="min-w-8 text-center font-display text-[22px] font-extrabold tabular-nums">
                    {item.qtd}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar quantidade"
                    onClick={() => onQtd(item.qtd + 1)}
                    className="size-11 rounded-lg border border-border flex items-center justify-center hover:bg-muted"
                  >
                    <Plus className="size-4" />
                  </button>
                </>
              ) : (
                <span className="font-display text-[22px] font-extrabold tabular-nums">
                  {item.qtd} {item.qtd === 1 ? "unidade" : "unidades"}
                </span>
              )}
            </div>
            {piso != null && (
              <span className="text-[12.5px] text-muted-foreground">
                Ocupação das máquinas somada:{" "}
                <strong className="text-foreground">{fmtM2(piso * item.qtd)} m²</strong> (só a
                máquina, sem a circulação)
              </span>
            )}
          </section>
        )}
      </div>

      {(det?.manufacturer_url || onTrocar || onRemover) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-4">
          {det?.manufacturer_url && (
            <a
              href={det.manufacturer_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-[13px] font-bold text-primary-foreground hover:opacity-90"
            >
              Site do fabricante <ExternalLink className="size-3.5" />
            </a>
          )}
          {onTrocar && (
            <button
              type="button"
              onClick={onTrocar}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-input px-4 text-[13px] font-bold hover:bg-muted"
            >
              <ArrowLeftRight className="size-4" /> Trocar por similar
            </button>
          )}
          {onRemover && (
            <button
              type="button"
              onClick={onRemover}
              className="ml-auto inline-flex h-11 items-center gap-2 rounded-lg px-3 text-[13px] font-bold text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" /> Remover do pátio
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Foto inteira; um clique aproxima 2,5× NO PONTO clicado, outro clique afasta. */
function FotoZoom({ e }: { e: CatalogEquip }) {
  const url = usePatioFoto(e.photo_url);
  const [erro, setErro] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  if (!e.photo_url || erro) {
    return (
      <div className="absolute inset-0 flex items-center justify-center font-mono text-[13px] font-semibold uppercase text-muted-foreground">
        {e.photo_url ? "A foto não abriu" : `Sem foto · ${e.codigo ?? "sem código"}`}
      </div>
    );
  }
  if (!url) {
    return <div className="absolute inset-0 animate-pulse bg-muted/40" />;
  }

  return (
    <>
      <button
        type="button"
        aria-label={zoom ? "Afastar a foto" : "Aproximar a foto"}
        onClick={(ev) => {
          if (zoom) return setZoom(null);
          const r = ev.currentTarget.getBoundingClientRect();
          setZoom({
            x: ((ev.clientX - r.left) / r.width) * 100,
            y: ((ev.clientY - r.top) / r.height) * 100,
          });
        }}
        className={`absolute inset-0 ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
      >
        <img
          src={url}
          alt={e.nome}
          onError={() => setErro(true)}
          className="absolute inset-0 size-full object-contain p-3 transition-transform duration-200"
          style={{
            transform: zoom ? "scale(2.5)" : "scale(1)",
            transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%",
          }}
        />
      </button>
      <span className="pointer-events-none absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1 text-[12px] font-semibold">
        {zoom ? <ZoomOut className="size-3.5" /> : <ZoomIn className="size-3.5" />}
        {zoom ? "Clique para afastar" : "Clique para aproximar"}
      </span>
      <span className="pointer-events-none absolute left-3 bottom-3 text-[11px] text-muted-foreground">
        Foto do fabricante
      </span>
    </>
  );
}

/** A máquina vista de cima, em escala, com as cotas do cadastro. */
function Planta({
  comp,
  larg,
  alt,
  piso,
}: {
  comp: number;
  larg: number;
  alt: number | null;
  piso: number;
}) {
  // o lado maior na horizontal; cabe em 300 × 170 px
  const w = Math.max(comp, larg);
  const h = Math.min(comp, larg);
  const k = Math.min(300 / w, 170 / h);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
      <div className="relative" style={{ width: w * k, height: h * k }}>
        <div className="absolute inset-0 rounded-md border-2 border-foreground bg-accent" />
        <span className="absolute -top-6 inset-x-0 text-center text-[12px] font-bold tabular-nums">
          {fmtCm(w)} cm
        </span>
        <span className="absolute top-0 bottom-0 left-full ml-2 flex items-center whitespace-nowrap text-[12px] font-bold tabular-nums">
          {fmtCm(h)} cm
        </span>
      </div>
      <span className="text-[13px] text-muted-foreground">
        Ocupa <strong className="text-foreground">{fmtM2(piso)} m²</strong>
        {alt != null && <> · altura {fmtCm(alt)} cm</>}
      </span>
    </div>
  );
}

/* ---------- ficha técnica completa + equivalentes (0147, 02/12) ---------- */

const COR_STATUS: Record<string, string> = {
  oficial: "bg-positive/10 text-positive",
  oficial_divergente: "bg-warning/15 text-warning",
  imagem: "bg-muted text-muted-foreground",
  revenda: "bg-muted text-muted-foreground",
  nao_encontrado: "bg-muted text-muted-foreground",
};

function LinhaCampo({ k, t, c }: { k: string; t: string; c: Campo | undefined }) {
  const txt = c ? textoCampo(k, c.valor, c.status) : null;
  const st = c?.status ?? "nao_encontrado";
  return (
    <div className="flex items-start gap-3 py-2 border-b border-border/60 last:border-0">
      <span className="w-[132px] shrink-0 text-[12px] font-semibold text-muted-foreground pt-0.5">{t}</span>
      <span className="min-w-0 flex-1 text-[13px] leading-snug">
        {txt ? <span className="font-semibold">{txt}</span> : <span className="text-muted-foreground">não publicado</span>}
        {txt && (
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${COR_STATUS[st] ?? COR_STATUS.imagem}`}>
              {STATUS_TXT[st as keyof typeof STATUS_TXT] ?? st}
            </span>
            {c?.fonte && /^https?:\/\//.test(c.fonte) && (
              <a
                href={c.fonte}
                target="_blank"
                rel="noopener noreferrer"
                title={c.trecho ?? undefined}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                fonte <ExternalLink className="size-3" />
              </a>
            )}
          </span>
        )}
      </span>
    </div>
  );
}

function FichaCompleta({ productId, comp, larg }: { productId: string; comp: number | null; larg: number | null }) {
  const spec = useSpec(productId).data ?? null;
  const fam = useFamilias().data;
  const eqBrutos = useEquivalentes(spec?.familia ?? null, productId).data ?? [];
  // 02/12: dentro da família, as de mesmo eixo (lateral/central/dos dois lados) vêm primeiro
  const eixoAtual = (spec?.campos.eixo?.valor as string | undefined) ?? null;
  const eixoDe = (q: { campos: Record<string, Campo> }) => (q.campos.eixo?.valor as string | undefined) ?? null;
  // e as de mesma quantidade de pilhas (bateria dupla × única) — 02/12
  const pilhasAtual = spec?.campos.pilhas?.valor ?? null;
  const pilhasDe = (q: { campos: Record<string, Campo> }) => q.campos.pilhas?.valor ?? null;
  const pontos = (q: { campos: Record<string, Campo> }) =>
    Number(!!eixoAtual && eixoDe(q) === eixoAtual) + Number(pilhasAtual === 2 && pilhasDe(q) === 2) * 2;
  const equivalentes = [...eqBrutos].sort((a, b) => pontos(b) - pontos(a));
  const [aberta, setAberta] = useState(false);
  if (!spec) return null;
  const familia = spec.familia ? fam?.familias.get(spec.familia) : null;
  // mecanismo que diferencia a máquina (ex.: montantes Breaker da Matrix), explicado em texto — 02/12
  const destaque = (spec.campos.destaque as (Campo & { titulo?: string }) | undefined) ?? null;
  const com = CAMPOS_FICHA.filter((f) => {
    const c = spec.campos[f.k];
    return c && c.status && c.status !== "nao_encontrado" && c.valor != null;
  }).length;
  const piso = comp != null && larg != null ? (comp * larg) / 10000 : null;
  const fmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <>
      {(familia || spec.nome_sugerido || spec.pendencia || spec.campos.pilhas?.valor === 2 || spec.campos.conjugada) && (
        <section className="rounded-xl border border-border p-3.5 flex flex-col gap-2">
          {familia && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Família</span>
              <span className="text-[14px] font-bold">{familia.nome}</span>
              {familia.regra && <span className="text-[12.5px] text-muted-foreground">{familia.regra}</span>}
            </div>
          )}
          {(spec.campos.pilhas?.valor === 2 || spec.campos.conjugada) && (
            <div className="flex flex-wrap gap-1.5">
              {spec.campos.pilhas?.valor === 2 && (
                <span className="rounded-md bg-warning/15 px-2 py-1 text-[11.5px] font-bold text-warning">
                  Bateria dupla · um lado não ajuda o outro
                </span>
              )}
              {spec.campos.conjugada && (
                <span className="rounded-md bg-secondary px-2 py-1 text-[11.5px] font-bold text-secondary-foreground">
                  Conjugada · 2 em 1
                </span>
              )}
            </div>
          )}
          {spec.nome_sugerido && (
            <p className="m-0 text-[12.5px]">
              <span className="font-semibold">Nome correto:</span> {spec.nome_sugerido}{" "}
              <span className="text-muted-foreground">(entra no catálogo quando aprovado)</span>
            </p>
          )}
          {spec.pendencia && (
            <p className="m-0 rounded-lg bg-warning/10 px-2.5 py-2 text-[12.5px] text-warning">
              <span className="font-semibold">A confirmar:</span> {spec.pendencia}
            </p>
          )}
        </section>
      )}

      {destaque && (
        <section className="rounded-xl border border-primary/40 bg-primary/10 p-3.5 flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
            Mecanismo
          </span>
          {destaque.titulo && <span className="text-[14px] font-bold">{destaque.titulo}</span>}
          <p className="m-0 text-[13px] leading-relaxed">{String(destaque.valor)}</p>
          {destaque.fonte && /^https?:\/\//.test(destaque.fonte) && (
            <a
              href={destaque.fonte}
              target="_blank"
              rel="noopener noreferrer"
              title={destaque.trecho ?? undefined}
              className="inline-flex w-fit items-center gap-1 text-[11.5px] font-semibold text-primary hover:underline"
            >
              ficha do fabricante <ExternalLink className="size-3" />
            </a>
          )}
        </section>
      )}

      <section className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setAberta((v) => !v)}
          aria-expanded={aberta}
          className="flex h-11 items-center justify-between rounded-xl border border-border px-3.5 text-left hover:bg-muted/50"
        >
          <span className="text-[13px] font-bold">
            Ficha técnica completa{" "}
            <span className="font-semibold text-muted-foreground">
              · {com} de {CAMPOS_FICHA.length} campos com fonte
            </span>
          </span>
          <ChevronDown className={`size-4 transition-transform ${aberta ? "rotate-180" : ""}`} />
        </button>
        {aberta && (
          <div className="rounded-xl border border-border px-3.5 py-1">
            {CAMPOS_FICHA.map((f) => (
              <LinhaCampo key={f.k} k={f.k} t={f.t} c={spec.campos[f.k]} />
            ))}
          </div>
        )}
      </section>

      {equivalentes.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            Equivalentes em outras marcas · {equivalentes.length}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">Máquina</th>
                  <th className="px-3 py-2 font-semibold">Carga máx.</th>
                  <th className="px-3 py-2 font-semibold">Piso</th>
                </tr>
              </thead>
              <tbody>
                {equivalentes.map((q) => {
                  const m2 = q.comp != null && q.larg != null ? (q.comp * q.larg) / 10000 : null;
                  const d = m2 != null && piso != null ? m2 - piso : null;
                  const carga = q.campos.carga_max_kg;
                  return (
                    <tr key={q.product_id} className="border-t border-border/70 align-top">
                      <td className="px-3 py-2">
                        <span className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                          {q.marca} {q.codigo ? `· ${q.codigo}` : ""}
                        </span>
                        <span className="font-semibold">{q.nome}</span>
                        {pilhasDe(q) === 2 && (
                          <span className="mt-0.5 block text-[10.5px] font-bold text-warning">
                            bateria dupla{pilhasAtual === 2 ? " · igual" : ""}
                          </span>
                        )}
                        {eixoAtual && eixoDe(q) && (
                          <span
                            className={`mt-0.5 block text-[10.5px] font-bold ${eixoDe(q) === eixoAtual ? "text-positive" : "text-muted-foreground"}`}
                          >
                            eixo {eixoDe(q) === "bilateral" ? "dos dois lados" : eixoDe(q)}
                            {eixoDe(q) === eixoAtual ? " · igual" : ""}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {carga && carga.status !== "nao_encontrado"
                          ? `${carga.status === "oficial_divergente" ? "⚠ " : ""}${textoCampo("carga_max_kg", carga.valor, carga.status) ?? "—"}`
                          : "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                        {m2 == null ? (
                          "—"
                        ) : d == null || Math.abs(d) < 0.005 ? (
                          `${fmt(m2)} m²`
                        ) : (
                          <span className={d < 0 ? "text-positive" : "text-destructive"}>
                            {d < 0 ? "−" : "+"}
                            {fmt(Math.abs(d))} m²
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
