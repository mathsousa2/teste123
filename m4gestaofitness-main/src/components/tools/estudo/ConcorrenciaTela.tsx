// Concorrência do estudo de ponto (INTERNO — nunca vai para relatório de cliente): resumo, mapa, lista e a ficha de cada academia.
// Mapa: MapLibre + OpenStreetMap (OpenFreeMap), como o MapaEstudo. 🔴 Nada do Google DENTRO do mapa; o Google Maps é só um link na ficha.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  linkComoChegar,
  linkDaFonte,
  linkGoogleMaps,
  metros,
  minutos,
  n,
  nomePonto,
  siteDaUnidade,
  porteIptu,
  ROTULO_PORTE,
  textoAgregador,
  tipoPonto,
  type Concorrencia,
  type PontoConcorrente,
  type RotaConcorrente,
  type StatusAgregador,
  type Porte,
  type TipoPonto,
} from "@/lib/tools/estudoPonto";

const ESTILO = "https://tiles.openfreemap.org/styles/positron";
// marinho (rede) · verde-escuro (academia com musculação) · cinza (estúdios) · o endereço no verde da marca com borda marinho, como no MapaEstudo
const COR: Record<TipoPonto, string> = { rede: "#0F2E3D", musc: "#1f8a4c", outra: "#9aa3ad" };
const STATUS: Record<StatusAgregador, string> = { aceita: "aceita", nao_aceita: "não aceita", nao_sei: "não sei" };
type Filtro = "todas" | TipoPonto | "porte";
const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "rede", rotulo: "Redes" },
  { id: "musc", rotulo: "Com musculação" },
  { id: "outra", rotulo: "Estúdios e outras" },
  { id: "porte", rotulo: "Porte próximo ou grande" },
];
// selo de porte: a cor vai no FUNDO e o texto fica em --foreground (design-m4: cor de alerta em texto miúdo reprova contraste)
const COR_PORTE = { grande: "#b91c1c", proximo: "#d97706" } as const;
function SeloPorte({ porte, longo }: { porte: Porte; longo?: boolean }) {
  if (porte.nivel !== "grande" && porte.nivel !== "proximo") return null;
  return (
    <span className="ml-1.5 align-[1px] text-[10px] font-bold uppercase tracking-[0.04em] px-1.5 py-px rounded text-foreground whitespace-nowrap"
      style={{ background: `color-mix(in srgb, ${COR_PORTE[porte.nivel]} ${porte.nivel === "grande" ? 20 : 24}%, var(--card))` }}>
      {ROTULO_PORTE[porte.nivel]}{longo && porte.nivel === "grande" ? " · cuidado" : ""}
    </span>
  );
}
// preço de plano com centavos (o «reais» do estudo arredonda: R$ 119,90 viraria R$ 120)
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const reais = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? "—" : BRL.format(v));
const ROTULO = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";

type Ponto = PontoConcorrente & { i: number; tipo: TipoPonto; nome: string; rota: RotaConcorrente | null; porte: Porte };
type Ordem = "pe" | "ca" | "d";
type Secao = "chegar" | "porte" | "planos" | "agregadores" | "modalidades";
const ORDENS: { id: Ordem; rotulo: string }[] = [
  { id: "pe", rotulo: "a pé" },
  { id: "ca", rotulo: "de carro" },
  { id: "d", rotulo: "linha reta" },
];

/** Círculo do raio em GeoJSON (64 lados), para desenhar a área no mapa. */
function circulo(lat: number, lon: number, raio: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const kx = Math.cos((lat * Math.PI) / 180) * 111320, ky = 110540, c: [number, number][] = [];
  for (let k = 0; k <= 64; k++) {
    const a = (k / 64) * 2 * Math.PI;
    c.push([lon + (raio * Math.cos(a)) / kx, lat + (raio * Math.sin(a)) / ky]);
  }
  return { type: "Feature", geometry: { type: "Polygon", coordinates: [c] }, properties: {} };
}

export function ConcorrenciaTela({ c, lat, lon, aberto, abrir, carregando, erro, rotas, carregandoRotas }: {
  c: Concorrencia | null; lat: number; lon: number; aberto: boolean; abrir: (v: boolean) => void; carregando: boolean; erro: Error | null;
  /** como chegar (a pé / carro) por id do concorrente; null = ainda não veio ou não deu */
  rotas: Record<string, RotaConcorrente> | null; carregandoRotas: boolean;
}) {
  if (!aberto) {
    return (
      <div className="-mt-2">
        <Button size="sm" variant="outline" onClick={() => abrir(true)}>Concorrência (interno)</Button>
      </div>
    );
  }
  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-[15px]">Concorrência <span className="text-muted-foreground font-normal text-[12px]">· interno</span></h2>
          <p className="text-[12px] text-muted-foreground">
            Academias {c ? `a até ${metros(c.raio)}` : "no raio"}: preço de tabela e aceite de Wellhub e TotalPass por unidade. Clique numa academia, no mapa ou na lista, para ver a ficha.
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => abrir(false)}>Fechar</Button>
      </div>
      {erro ? (
        <p className="text-sm mt-2">{erro.message}</p>
      ) : carregando && !c ? (
        <p className="text-sm text-muted-foreground mt-2">Carregando…</p>
      ) : !c ? (
        <p className="text-sm text-muted-foreground mt-2">Sem dado de concorrência para este ponto.</p>
      ) : (
        <Corpo c={c} lat={lat} lon={lon} rotas={rotas} carregandoRotas={carregandoRotas} />
      )}
    </section>
  );
}

function Corpo({ c, lat, lon, rotas, carregandoRotas }: { c: Concorrencia; lat: number; lon: number; rotas: Record<string, RotaConcorrente> | null; carregandoRotas: boolean }) {
  const pontos = useMemo<Ponto[]>(
    () => (c.pontos ?? []).map((p, i) => ({ ...p, i, tipo: tipoPonto(p), nome: nomePonto(p), rota: rotas?.[String(p.id)] ?? null, porte: porteIptu(p) })),
    [c, rotas],
  );
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [ordemEscolhida, setOrdem] = useState<Ordem>("pe");
  const ordem: Ordem = rotas ? ordemEscolhida : "d";
  const [sel, setSel] = useState<number | null>(null);
  // as seções abertas valem para todas as fichas: abriu «Planos» numa, ao clicar noutra academia ele continua aberto (compara rápido)
  const [abertas, setAbertas] = useState<Secao[]>([]);
  // o mapa cresce até caber a ficha aberta (no desktop a ficha flutua sobre ele); some a ficha, volta aos 520 px
  const fichaRef = useRef<HTMLDivElement>(null);
  const [alturaFicha, setAlturaFicha] = useState(0);
  useEffect(() => {
    const el = fichaRef.current;
    if (!el) { setAlturaFicha(0); return; }
    const medir = () => setAlturaFicha(window.matchMedia("(min-width: 1024px)").matches ? el.scrollHeight : 0);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sel]);
  const redes = pontos.filter((p) => p.tipo === "rede");
  const ind = c.independentes;
  const valor = (p: Ponto) => (ordem === "pe" ? p.rota?.pe_s : ordem === "ca" ? p.rota?.ca_s : p.d) ?? Number.POSITIVE_INFINITY;
  const lista = pontos.filter((p) => filtro === "todas" || (filtro === "porte" ? p.porte.nivel === "grande" || p.porte.nivel === "proximo" : p.tipo === filtro)).sort((a, b) => valor(a) - valor(b) || a.d - b.d);
  const escolhido = sel != null ? pontos[sel] : null;

  const grandes = pontos.filter((p) => p.porte.nivel === "grande");
  const proximas = pontos.filter((p) => p.porte.nivel === "proximo");
  const maisPerto = [...grandes, ...proximas].sort((a, b) => (a.rota?.pe_s ?? a.d) - (b.rota?.pe_s ?? b.d))[0];
  const semIptu = pontos.filter((p) => p.porte.nivel === "nao_sei").length;
  const resumo: [string, string, string][] = [
    [`Redes no raio`, n(c.n), Object.entries(c.redes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v}`).join(" · ") || "nenhuma"],
    ["Menor plano das redes", c.preco ? reais(c.preco.min) : "—", c.preco ? `até ${reais(c.preco.max)} · mais barata: ${c.preco.mais_barata.rede} (${metros(c.preco.mais_barata.d)})` : "sem preço coletado"],
    ["Wellhub nas redes", ...cartaoAgregador(c.wellhub)],
    ["TotalPass nas redes", ...cartaoAgregador(c.totalpass)],
    ["Outras com TotalPass", n(ind?.n ?? 0), ind ? `${ind.musculacao} com musculação · diretório oficial` : "—"],
    // só o que existe: «3 de porte próximo», «1 grande · 2 próximas», «nenhuma» (zero é ruído)
    ["Porte pelo IPTU", grandes.length && proximas.length
      ? `${grandes.length} grande${grandes.length === 1 ? "" : "s"} · ${proximas.length} próxima${proximas.length === 1 ? "" : "s"}`
      : grandes.length ? `${grandes.length} de porte grande` : proximas.length ? `${proximas.length} de porte próximo` : "nenhuma",
      maisPerto
        ? `a mais perto: ${maisPerto.nome}, ${maisPerto.rota?.pe_s != null ? `${minutos(maisPerto.rota.pe_s)} a pé` : metros(maisPerto.d)} (${n(maisPerto.porte.area)} m²)`
        : `nenhuma acima de ${n(1000)} m² com lote só dela${semIptu ? ` · ${semIptu} sem dado` : ""}`],
  ];

  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="grid gap-2 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
        {resumo.map(([k, v, s]) => (
          <div key={k} className="rounded-lg bg-muted/50 px-3 py-2 min-w-0"
            style={k === "Porte pelo IPTU" && (grandes.length || proximas.length) ? { background: `color-mix(in srgb, ${COR_PORTE.proximo} 14%, var(--card))` } : undefined}>
            <p className={ROTULO}>{k}</p>
            <p className="font-mono tabular-nums text-[18px] font-semibold">{v}</p>
            <p className="text-[11px] text-muted-foreground leading-snug">{s}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="relative">
            <MapaConcorrencia pontos={pontos} lat={lat} lon={lon} raio={c.raio} sel={sel} escolher={setSel} altura={Math.max(520, alturaFicha + 24)} />
            {escolhido ? (
              <div ref={fichaRef} className="lg:absolute lg:top-3 lg:left-3 lg:w-[340px] mt-2 lg:mt-0 rounded-xl border border-border bg-card shadow-lg">
                <Ficha p={escolhido} lat={lat} lon={lon} carregandoRotas={carregandoRotas} abertas={abertas} setAbertas={setAbertas} fechar={() => setSel(null)} />
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-[2px]" style={{ background: COR.rede }} />rede</span>
            <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full" style={{ background: COR.musc }} />academia com musculação (TotalPass)</span>
            <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full border-2" style={{ borderColor: COR.outra }} />estúdios e outras (TotalPass)</span>
            <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full border-2" style={{ background: "#90D67C", borderColor: "#0F2E3D" }} />endereço estudado</span>
          </div>
        </div>
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap gap-1.5">
            {FILTROS.map((f) => (
              <Button key={f.id} size="sm" variant={filtro === f.id ? "default" : "outline"} className="h-7 px-3 text-[12px]" onClick={() => setFiltro(f.id)}>
                {f.rotulo}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>Ordenar pelo caminho:</span>
            {ORDENS.map((o) => (
              <Button key={o.id} size="sm" variant={ordem === o.id ? "default" : "ghost"} className="h-6 px-2 text-[11px]" disabled={!rotas && o.id !== "d"} onClick={() => setOrdem(o.id)}>
                {o.rotulo}
              </Button>
            ))}
            {carregandoRotas && !rotas ? <span>calculando os caminhos…</span> : null}
          </div>
          <div className="max-h-[520px] overflow-y-auto flex flex-col">
            {lista.length ? lista.map((p) => (
              <button
                key={p.i}
                type="button"
                onClick={() => setSel(p.i)}
                className={`grid grid-cols-[12px_minmax(0,1fr)_auto] gap-2.5 items-center text-left px-2 py-2 rounded-md hover:bg-muted/60 ${sel === p.i ? "bg-muted" : ""}`}
              >
                <i className={`inline-block size-2.5 ${p.tipo === "rede" ? "rounded-[2px]" : "rounded-full"} ${p.tipo === "outra" ? "border-2" : ""}`}
                  style={p.tipo === "outra" ? { borderColor: COR.outra } : { background: COR[p.tipo] }} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold truncate">{p.nome}<SeloPorte porte={p.porte} /></span>
                  <span className="block text-[11px] text-muted-foreground truncate">{resumoLinha(p)}</span>
                </span>
                <span className="text-right whitespace-nowrap">
                  {ordem === "d" || !p.rota ? (
                    <span className="block font-mono tabular-nums text-[11px] text-muted-foreground">{metros(p.d)}</span>
                  ) : (
                    <>
                      <span className="block text-[12px]">
                        <span className="font-mono tabular-nums font-semibold">{minutos(ordem === "pe" ? p.rota.pe_s : p.rota.ca_s)}</span>
                        <span className="text-[11px] text-muted-foreground"> {ordem === "pe" ? "a pé" : "de carro"}</span>
                      </span>
                      <span className="block font-mono tabular-nums text-[11px] text-muted-foreground">{distancia(ordem === "pe" ? p.rota.pe_m : p.rota.ca_m)}</span>
                    </>
                  )}
                </span>
              </button>
            )) : <p className="text-[13px] text-muted-foreground px-2 py-3">Nenhuma academia deste tipo no raio.</p>}
          </div>
          {(c.pontos?.length ?? 0) >= 400 ? <p className="text-[11px] text-muted-foreground">Mostrando as 400 mais próximas.</p> : null}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Redes: site de cada rede (preço de tabela, coletado em 27/11/2026). Wellhub e TotalPass por unidade, pelo diretório de cada um; «não sei» quando a unidade não
        foi achada. Outras academias: diretório oficial do TotalPass de SP (só as que aceitam TotalPass; o TotalPass não publica o preço da academia).
      </p>
    </div>
  );
}

/** Card do agregador: o número de quem aceita vai em cima e NÃO se repete embaixo (Gustavo, 27/11: «0 aceitam» duas vezes).
 * Embaixo: os planos de quem aceita, quantas não aceitam e quantas sem informação. */
function cartaoAgregador(a: Concorrencia["wellhub"]): [string, string] {
  const valor = a.aceita === 0 ? "nenhuma aceita" : `${a.aceita} aceita${a.aceita === 1 ? "" : "m"}`;
  const m = textoAgregador(a).match(/^\d+ aceitam?(?: \((.*?)\))?(?: · )?(.*)$/);
  const resto = [m?.[1] ? `plano ${m[1]}` : null, m?.[2] || null].filter(Boolean).join(" · ");
  return [valor, resto || (a.aceita ? "todas as do raio" : "nenhuma rede no raio")];
}

/** Distância pelas ruas: «1,3 km» / «350 m» (aqui 0 m é «no endereço», como em metros()). */
function distancia(m: number | null | undefined): string {
  return m == null ? "—" : metros(m);
}

function resumoLinha(p: Ponto): string {
  if (p.tipo === "rede") {
    const ag = (nome: string, s: StatusAgregador, pl: string | null) => `${nome} ${s === "aceita" ? (pl ?? "aceita") : STATUS[s]}`;
    return `${p.preco_min != null ? reais(p.preco_min) : "sem preço"} · ${ag("Wellhub", p.wellhub, p.wellhub_plano)} · ${ag("TotalPass", p.totalpass, p.totalpass_plano)}`;
  }
  return `TotalPass ${p.totalpass_plano ?? "aceita"} · ${(p.modalidades ?? "").split(";").map((m) => m.trim()).filter(Boolean).slice(0, 3).join(", ")}`;
}

function Pill({ s }: { s: StatusAgregador }) {
  const estilo =
    s === "aceita"
      ? { background: "color-mix(in srgb, #1f8a4c 18%, var(--card))" }
      : s === "nao_aceita"
        ? { background: "color-mix(in srgb, var(--muted-foreground) 18%, var(--card))" }
        : undefined;
  return (
    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full text-foreground whitespace-nowrap ${s === "nao_sei" ? "border border-dashed border-muted-foreground/60 text-muted-foreground" : ""}`} style={estilo}>
      {STATUS[s]}
    </span>
  );
}

/** Uma seção da ficha que abre e fecha; o resumo fica visível na linha fechada (não precisa abrir para o essencial). */
function SecaoFicha({ id, titulo, resumo, abertas, setAbertas, children }: {
  id: Secao; titulo: string; resumo: string; abertas: Secao[]; setAbertas: (f: (a: Secao[]) => Secao[]) => void; children: ReactNode;
}) {
  const aberta = abertas.includes(id);
  return (
    <Collapsible open={aberta} onOpenChange={(v) => setAbertas((a) => (v ? [...a, id] : a.filter((x) => x !== id)))} className="rounded-lg bg-muted/50">
      <CollapsibleTrigger className="w-full flex items-center gap-2 px-3 py-2 text-left rounded-lg hover:bg-muted">
        <span className="min-w-0 flex-1">
          <span className={`block ${ROTULO}`}>{titulo}</span>
          <span className="block text-[13px] font-semibold truncate">{resumo}</span>
        </span>
        <ChevronDown className={`size-4 shrink-0 text-muted-foreground motion-safe:transition-transform ${aberta ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pb-3 pt-1 flex flex-col gap-1.5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function Ficha({ p, lat, lon, carregandoRotas, abertas, setAbertas, fechar }: {
  p: Ponto; lat: number; lon: number; carregandoRotas: boolean; abertas: Secao[]; setAbertas: (f: (a: Secao[]) => Secao[]) => void; fechar: () => void;
}) {
  const site = p.tipo === "rede" ? siteDaUnidade(p.url) : null;
  const tp = linkDaFonte(p.totalpass_fonte) ?? (p.tipo !== "rede" ? siteDaUnidade(p.url) : null);
  const wh = linkDaFonte(p.wellhub_fonte);
  const planos = (p.planos ?? []).filter((x) => x.valor != null).sort((a, b) => (a.valor ?? 0) - (b.valor ?? 0));
  const mods = (p.modalidades ?? "").split(";").map((m) => m.trim()).filter(Boolean);
  const fonte = (f: string | null) => (f ? (linkDaFonte(f) ? "diretório" : f) : "sem informação");
  const data = p.coletado_em ? p.coletado_em.split("-").reverse().join("/") : null;
  const r = p.rota;
  const volta = r?.pe_m != null && p.d > 50 ? r.pe_m / p.d : 1;
  const ag = (s: StatusAgregador, pl: string | null) => (s === "aceita" ? (pl ?? "aceita") : STATUS[s]);
  const Link = ({ href, children, forte }: { href: string; children: string; forte?: boolean }) => (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className={`text-[12px] font-semibold rounded-full border px-2.5 py-1 ${forte ? "bg-foreground text-background border-foreground hover:opacity-90" : "border-border hover:bg-muted/60"}`}>
      {children} ↗
    </a>
  );
  return (
    <div className="relative p-4 flex flex-col gap-2.5">
      <button type="button" onClick={fechar} aria-label="Fechar ficha" className="absolute top-2.5 right-2.5 size-7 grid place-items-center rounded-full bg-muted hover:bg-muted/70">
        <X className="size-4" />
      </button>
      <div className="pr-8">
        <h3 className="font-display font-bold text-[15px] leading-snug">{p.nome}</h3>
        <p className="text-[11px] text-muted-foreground">
          {p.tipo === "rede" ? `rede ${p.rede}` : "academia de bairro"} · {r?.pe_s != null ? `${minutos(r.pe_s)} a pé (${distancia(r.pe_m)})` : `a ${metros(p.d)} em linha reta`}
        </p>
      </div>
      {p.endereco ? <p className="text-[13px] leading-snug">{p.endereco}</p> : null}
      <div className="flex flex-wrap gap-1.5">
        <Link href={linkComoChegar(lat, lon, p)} forte>Como chegar no Google</Link>
        <Link href={linkGoogleMaps(p)}>Google Maps</Link>
        {site ? <Link href={site}>Site da unidade</Link> : null}
        {tp ? <Link href={tp}>TotalPass</Link> : null}
        {wh ? <Link href={wh}>Wellhub</Link> : null}
      </div>
      <SecaoFicha id="chegar" titulo="Como chegar" abertas={abertas} setAbertas={setAbertas}
        resumo={r ? `${minutos(r.pe_s)} a pé · ${minutos(r.ca_s)} de carro` : carregandoRotas ? "calculando…" : `${metros(p.d)} em linha reta`}>
        <p className="text-[11px] text-muted-foreground">Pelas ruas, do endereço estudado.</p>
        {([["A pé", r?.pe_s, r?.pe_m, null], ["De carro", r?.ca_s, r?.ca_m, "sem trânsito"]] as const).map(([k, sg, m, obs]) => (
          <div key={k} className="flex justify-between items-baseline gap-3 text-[13px]">
            <span>{k}{obs ? <span className="text-[11px] text-muted-foreground"> · {obs}</span> : null}</span>
            <span className="font-mono tabular-nums whitespace-nowrap"><span className="text-muted-foreground">{distancia(m)} · </span><b>{minutos(sg)}</b></span>
          </div>
        ))}
        <div className="flex justify-between gap-3 text-[13px]">
          <span>Linha reta</span>
          <span className="font-mono tabular-nums text-muted-foreground">{metros(p.d)}</span>
        </div>
        {volta >= 1.6 ? (
          <p className="text-[12px] rounded-md px-2 py-1.5" style={{ background: "color-mix(in srgb, #c2410c 12%, var(--card))" }}>
            O caminho a pé é {volta.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}× a linha reta: {metros(p.d)} no mapa, {distancia(r?.pe_m)} pelas ruas.
          </p>
        ) : null}
        <p className="text-[11px] text-muted-foreground">Ônibus, metrô, bicicleta e trânsito: «Como chegar no Google».</p>
      </SecaoFicha>
      <SecaoFicha id="porte" titulo="Porte pelo IPTU" abertas={abertas} setAbertas={setAbertas}
        resumo={p.porte.nivel === "nao_sei" ? "não sei" : `${n(p.porte.area)} m² · ${ROTULO_PORTE[p.porte.nivel]}`}>
        {p.porte.nivel === "grande" || p.porte.nivel === "proximo" ? <span><SeloPorte porte={p.porte} longo /></span> : null}
        <p className="text-[13px]">{p.porte.texto}</p>
        <p className="text-[11px] text-muted-foreground">
          Área construída declarada na Prefeitura (cadastro do IPTU). Obra sem regularização pode deixar a real maior. Porte grande: {n(1401)} m² ou mais; próximo: {n(1000)} a {n(1400)} m².
        </p>
      </SecaoFicha>
      <SecaoFicha id="planos" titulo="Planos da academia" abertas={abertas} setAbertas={setAbertas}
        resumo={planos.length ? `a partir de ${reais(planos[0].valor)} · ${planos.length} plano${planos.length === 1 ? "" : "s"}` : "sem preço publicado"}>
        {planos.length ? planos.map((x, k) => (
          <div key={k} className="flex justify-between gap-3 text-[13px]">
            <span className="text-muted-foreground">{x.nome.toLowerCase()}</span>
            <span className="font-mono tabular-nums">{reais(x.valor)}{x.promo != null ? <span className="text-muted-foreground"> (promo {reais(x.promo)})</span> : null}</span>
          </div>
        )) : (
          <>
            <p className="text-[12px] text-muted-foreground">O TotalPass não publica o preço da academia.</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" disabled title="Fica para o mapeamento nacional das academias">Buscar preço no site da academia</Button>
              <span className="text-[11px] text-muted-foreground">em desenvolvimento</span>
            </div>
          </>
        )}
      </SecaoFicha>
      <SecaoFicha id="agregadores" titulo="Agregadores · plano mínimo" abertas={abertas} setAbertas={setAbertas}
        resumo={`Wellhub ${ag(p.wellhub, p.wellhub_plano)} · TotalPass ${ag(p.totalpass, p.totalpass_plano)}`}>
        {([["Wellhub", p.wellhub, p.wellhub_plano, p.wellhub_fonte], ["TotalPass", p.totalpass, p.totalpass_plano, p.totalpass_fonte]] as const).map(([nome, st, pl, f]) => (
          <div key={nome} className="flex justify-between items-center gap-3 text-[13px]">
            <span>{nome} <span className="text-[11px] text-muted-foreground">· {fonte(f)}</span></span>
            <span className="flex items-center gap-2">{st === "aceita" && pl ? <span className="font-semibold">{pl}</span> : null}<Pill s={st} /></span>
          </div>
        ))}
      </SecaoFicha>
      {mods.length ? (
        <SecaoFicha id="modalidades" titulo="Modalidades" abertas={abertas} setAbertas={setAbertas}
          resumo={`${mods.some((m) => /muscula/i.test(m)) ? "Musculação" : mods[0]}${mods.length > 1 ? ` + ${mods.length - 1}` : ""}`}>
          <div className="flex flex-wrap gap-1">
            {mods.map((m) => (
              <span key={m} className={`text-[11px] rounded-md bg-card px-1.5 py-0.5 ${/muscula/i.test(m) ? "font-bold" : ""}`}>{m}</span>
            ))}
          </div>
        </SecaoFicha>
      ) : null}
      <p className="text-[11px] text-muted-foreground">
        Fonte: {p.tipo === "rede" ? `site da ${p.rede}` : "diretório TotalPass de SP"}{data ? ` · coletado em ${data}` : ""} · caminhos pelo OpenStreetMap
      </p>
    </div>
  );
}

function MapaConcorrencia({ pontos, lat, lon, raio, sel, escolher, altura }: {
  pontos: Ponto[]; lat: number; lon: number; raio: number; sel: number | null; escolher: (i: number) => void; altura: number;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<maplibregl.Map | null>(null);
  const escolherRef = useRef(escolher);
  escolherRef.current = escolher;

  useEffect(() => {
    if (!caixa.current) return;
    const m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [lon, lat], zoom: 14, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapa.current = m;
    const clique = (e: maplibregl.MapLayerMouseEvent) => {
      const i = e.features?.[0]?.properties?.i;
      if (typeof i === "number") escolherRef.current(i);
    };
    for (const id of ["conc-rede", "conc-musc", "conc-outra"]) {
      m.on("click", id, clique);
      m.on("mouseenter", id, () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", id, () => (m.getCanvas().style.cursor = ""));
    }
    return () => {
      m.remove();
      mapa.current = null;
    };
  }, [lat, lon]);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const desenhar = () => {
      for (const id of ["conc-area-f", "conc-area-l", "conc-outra", "conc-musc", "conc-rede", "conc-sel", "conc-endereco"]) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of ["conc-area", "conc-pontos", "conc-endereco"]) if (m.getSource(id)) m.removeSource(id);
      const area = circulo(lat, lon, raio);
      m.addSource("conc-area", { type: "geojson", data: area });
      m.addSource("conc-pontos", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: pontos.map((p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] }, properties: { i: p.i, tipo: p.tipo, nome: p.nome } })),
        },
      });
      m.addSource("conc-endereco", { type: "geojson", data: { type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: {} } });
      m.addLayer({ id: "conc-area-f", type: "fill", source: "conc-area", paint: { "fill-color": "#0F2E3D", "fill-opacity": 0.05 } });
      m.addLayer({ id: "conc-area-l", type: "line", source: "conc-area", paint: { "line-color": "#0F2E3D", "line-width": 1.6, "line-dasharray": [3, 2] } });
      m.addLayer({
        id: "conc-outra", type: "circle", source: "conc-pontos", filter: ["==", ["get", "tipo"], "outra"],
        paint: { "circle-radius": 4.5, "circle-color": "#ffffff", "circle-stroke-color": COR.outra, "circle-stroke-width": 2 },
      });
      m.addLayer({
        id: "conc-musc", type: "circle", source: "conc-pontos", filter: ["==", ["get", "tipo"], "musc"],
        paint: { "circle-radius": 6.5, "circle-color": COR.musc, "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 },
      });
      // rede: «quadrado» = círculo maior e escuro (o MapLibre não desenha quadrado sem ícone); a legenda acompanha
      m.addLayer({
        id: "conc-rede", type: "circle", source: "conc-pontos", filter: ["==", ["get", "tipo"], "rede"],
        paint: { "circle-radius": 8, "circle-color": COR.rede, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
      });
      m.addLayer({
        id: "conc-sel", type: "circle", source: "conc-pontos", filter: ["==", ["get", "i"], -1],
        paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#c2410c", "circle-stroke-width": 3 },
      });
      m.addLayer({
        id: "conc-endereco", type: "circle", source: "conc-endereco",
        paint: { "circle-radius": 8, "circle-color": "#90D67C", "circle-stroke-color": "#0F2E3D", "circle-stroke-width": 3 },
      });
      const b = new maplibregl.LngLatBounds();
      for (const c of area.geometry.coordinates[0]) b.extend(c as [number, number]);
      m.fitBounds(b, { padding: 24, duration: 0 });
    };
    if (m.isStyleLoaded()) desenhar();
    else m.once("load", desenhar);
  }, [pontos, lat, lon, raio]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !m.getLayer("conc-sel")) return;
    m.setFilter("conc-sel", ["==", ["get", "i"], sel ?? -1]);
    const p = sel != null ? pontos[sel] : null;
    if (p && !m.getBounds().contains([p.lon, p.lat])) m.easeTo({ center: [p.lon, p.lat], duration: 0 });
  }, [sel, pontos]);

  // o MapLibre só acompanha a janela; quando a caixa muda de altura (ficha aberta), avisar
  useEffect(() => {
    mapa.current?.resize();
  }, [altura]);

  return <div ref={caixa} style={{ height: altura }} className="w-full rounded-xl overflow-hidden border border-border" />;
}
