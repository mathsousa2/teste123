// M4 Layout — a gaveta de máquinas do editor (Gustavo, 19/10: «um modelo de adicionar máquinas
// parecido com o pátio»). Abre por cima da cena 3D, do lado esquerdo, e navega como o seletor do
// Pátio (src/components/tools/patio/PatioEditor.tsx): busca, Ver tudo, Marca → Linha → modelos, os
// mesmos filtros (patioFiltro.ts). O que é só do layout: a pegada desenhada em escala, o selo 3D ou
// caixa, quantas já estão no layout por pavimento e o andar onde a máquina entra.

import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Box, Check, ChevronLeft, ChevronRight, Image as ImageIcon, LayoutGrid, Loader2, Plus, Repeat2, Rotate3d, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { EquipFoto } from "@/components/tools/patio/EquipFoto";
import { EquipProprioDialog } from "@/components/tools/patio/EquipProprioDialog";
import { Faixa } from "@/components/tools/patio/PatioEditor";
import { PatioFotosProvider } from "@/components/tools/patio/PatioFotos";
import { SETOR_LABEL, matchBusca, medidaLabel, type CatalogEquip } from "@/lib/tools/patioCatalog";
import {
  FILTRO_VAZIO,
  alternar,
  filtroAtivo,
  opcoesDoCatalogo,
  passaNoFiltro,
  resumoDoFiltro,
  sincronizarLinhas,
  type PatioFiltro,
} from "@/lib/tools/patioFiltro";
import { PISOS, type ModeloMaquina, type Piso } from "@/lib/projetos/layoutMaquinas";
import { miniatura3d } from "@/components/projetos/layout/miniatura3d";

export const LINHA_TESTE = "Do teste";
const LIMITE = 240;
type Vista = "foto" | "3d";
const CHAVE_VISTA = "m4-layout:vista";
const CHAVE_ABERTOS = "m4-layout:neste-layout";

/** Quantas de cada modelo já estão no layout, por pavimento. */
export type Contagem = Map<string, Record<Piso, number>>;

export function CatalogoLayout({
  modo,
  entradas,
  modelos,
  carregando,
  contagem,
  recentes,
  piso,
  aoPiso,
  aoEscolher,
  aoFechar,
  aoCriarProprio,
}: {
  modo: "adicionar" | "trocar";
  /** o catálogo do Pátio (Care + próprios) e os modelos do teste, no formato do Pátio */
  entradas: CatalogEquip[];
  /** o modelo que a cena desenha para cada chave (3D ou caixa); sem modelo = sem medida */
  modelos: Map<string, ModeloMaquina>;
  carregando: boolean;
  contagem: Contagem;
  recentes: string[];
  piso: Piso;
  aoPiso: (p: Piso) => void;
  aoEscolher: (k: string, piso?: Piso) => void;
  aoFechar: () => void;
  /** null = sem conta (convidado): não cria equipamento próprio */
  aoCriarProprio: ((key: string) => void) | null;
}) {
  const [busca, setBusca] = useState("");
  const [marca, setMarca] = useState<string | null>(null);
  const [linha, setLinha] = useState<string | null>(null);
  const [geral, setGeral] = useState<"tudo" | "marca" | null>(null);
  const [filtro, setFiltro] = useState<PatioFiltro>(FILTRO_VAZIO);
  const [so3d, setSo3d] = useState(false);
  const [soMedida, setSoMedida] = useState(true);
  const [novoOpen, setNovoOpen] = useState(false);
  // Foto | 3D, como na ficha do produto do Care; lembrado no navegador
  const [vista, setVistaEstado] = useState<Vista>(() => {
    try {
      return window.localStorage.getItem(CHAVE_VISTA) === "3d" ? "3d" : "foto";
    } catch {
      return "foto";
    }
  });
  const setVista = (v: Vista) => {
    setVistaEstado(v);
    try {
      window.localStorage.setItem(CHAVE_VISTA, v);
    } catch {
      /* sem armazenamento: vale nesta aba */
    }
  };
  const [visor, setVisor] = useState<CatalogEquip | null>(null);
  const visorModelo = visor ? (modelos.get(visor.key) ?? null) : null;

  const tem3d = (e: CatalogEquip) => !!modelos.get(e.key)?.arquivo;
  const usavel = (e: CatalogEquip) => modelos.has(e.key);
  const buscando = !!busca.trim();

  const marcas = useMemo(() => {
    const m = new Map<string, { nome: string; modelos: number; em3d: number; no: number }>();
    for (const e of entradas) {
      const c = m.get(e.marca) ?? { nome: e.marca, modelos: 0, em3d: 0, no: 0 };
      c.modelos += 1;
      if (tem3d(e)) c.em3d += 1;
      const q = contagem.get(e.key);
      if (q) c.no += q.terreo + q.mezanino;
      m.set(e.marca, c);
    }
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entradas, modelos, contagem]);

  const linhas = useMemo(() => {
    if (!marca) return [];
    const m = new Map<string, { nome: string; modelos: number; em3d: number }>();
    for (const e of entradas) {
      if (e.marca !== marca) continue;
      const c = m.get(e.linha) ?? { nome: e.linha, modelos: 0, em3d: 0 };
      c.modelos += 1;
      if (tem3d(e)) c.em3d += 1;
      m.set(e.linha, c);
    }
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entradas, marca, modelos]);

  const passaChaves = (e: CatalogEquip) => (!so3d || tem3d(e)) && (!soMedida || usavel(e));
  const base = (e: CatalogEquip) => {
    if (geral === "marca" && marca && e.marca !== marca) return false;
    if (buscando && !matchBusca(e, busca)) return false;
    return passaChaves(e);
  };
  const opcoes = opcoesDoCatalogo(entradas, filtro, base, filtro.marca.length > 1);

  const lista = useMemo(() => {
    const ordem = (a: CatalogEquip, b: CatalogEquip) =>
      Number(usavel(b)) - Number(usavel(a)) || Number(tem3d(b)) - Number(tem3d(a)) || a.nome.localeCompare(b.nome, "pt-BR");
    if (buscando) return entradas.filter((e) => matchBusca(e, busca) && passaNoFiltro(e, filtro) && passaChaves(e)).sort(ordem);
    if (geral === "tudo") return entradas.filter((e) => passaNoFiltro(e, filtro) && passaChaves(e)).sort(ordem);
    if (geral === "marca" && marca)
      return entradas.filter((e) => e.marca === marca && passaNoFiltro(e, filtro) && passaChaves(e)).sort(ordem);
    if (marca && linha) return entradas.filter((e) => e.marca === marca && e.linha === linha).sort(ordem);
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entradas, modelos, busca, buscando, geral, marca, linha, filtro, so3d, soMedida]);

  const porChave = useMemo(() => new Map(entradas.map((e) => [e.key, e])), [entradas]);
  // «Neste layout» por pavimento: os modelos de cada um, do mais usado ao menos
  const noLayout = useMemo(
    () =>
      PISOS.map((p) => {
        const lista = [...contagem.entries()]
          .filter(([, q]) => q[p.k] > 0)
          .map(([k, q]) => ({ e: porChave.get(k), n: q[p.k] }))
          .filter((x): x is { e: CatalogEquip; n: number } => !!x.e)
          .sort((a, b) => b.n - a.n);
        return { ...p, lista, total: lista.reduce((t, x) => t + x.n, 0) };
      }),
    [contagem, porChave],
  );
  const totalNoLayout = noLayout.reduce((t, p) => t + p.total, 0);
  // abre e fecha o bloco e cada pavimento; começa aberto no pavimento escolhido (lembrado no navegador)
  const [abertos, setAbertos] = useState<Record<string, boolean>>(() => {
    try {
      const t = window.localStorage.getItem(CHAVE_ABERTOS);
      if (t) return JSON.parse(t) as Record<string, boolean>;
    } catch {
      /* sem armazenamento */
    }
    return { bloco: true, [piso]: true };
  });
  const alternarAberto = (k: string) =>
    setAbertos((a) => {
      const n = { ...a, [k]: !a[k] };
      try {
        window.localStorage.setItem(CHAVE_ABERTOS, JSON.stringify(n));
      } catch {
        /* vale nesta aba */
      }
      return n;
    });
  const recentesFora = recentes
    .filter((k) => !contagem.has(k))
    .map((k) => porChave.get(k))
    .filter((e): e is CatalogEquip => !!e)
    .slice(0, 6);

  const corpo = useRef<HTMLDivElement | null>(null);
  // veio pelo «+ Adicionar» de um pavimento: o botão dele fica em destaque nos cards
  const [destaque, setDestaque] = useState<Piso | null>(null);
  /** «+ Adicionar» de um pavimento: escolhe o pavimento e abre o catálogo inteiro */
  const adicionarNo = (p: Piso) => {
    aoPiso(p);
    setDestaque(p);
    setBusca("");
    setMarca(null);
    setLinha(null);
    setGeral("tudo");
    corpo.current?.scrollTo({ top: 0 });
  };
  const voltarRaiz = () => {
    setDestaque(null);
    setMarca(null);
    setLinha(null);
    setGeral(null);
  };
  const voltar = () => {
    if (geral === "marca") setGeral(null);
    else if (geral === "tudo") setGeral(null);
    else if (linha) setLinha(null);
    else setMarca(null);
  };
  const naRaiz = !buscando && !marca && !geral;
  const comFiltros = buscando || !!geral;

  return (
    <PatioFotosProvider>
      <div
        role="dialog"
        aria-label={modo === "trocar" ? "Trocar modelo" : "Adicionar máquina"}
        className="absolute left-3 top-3 bottom-3 z-20 w-[min(calc(100%-24px),600px)] flex flex-col rounded-2xl border border-border bg-card/[0.97] backdrop-blur shadow-2xl"
        onKeyDown={(ev) => {
          if (ev.key === "Escape") {
            ev.stopPropagation();
            if (visor) setVisor(null);
            else aoFechar();
          }
        }}
      >
        {/* cabeçalho: o que a gaveta faz e onde a máquina entra */}
        <div className="px-4 pt-4 pb-3 border-b border-border/70 space-y-3">
          <div className="flex items-center gap-3">
            <h2 className="min-w-0 flex-1 font-display text-[17px] font-extrabold tracking-tight leading-tight">
              {modo === "trocar" ? "Trocar modelo" : "Adicionar máquina"}
            </h2>
            <button
              type="button"
              onClick={aoFechar}
              aria-label="Fechar"
              className="size-8 shrink-0 -mr-1 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 -mt-1.5">
            <p className="min-w-[200px] flex-1 text-[11.5px] text-muted-foreground">
              {modo === "trocar"
                ? "A selecionada troca de modelo e fica no mesmo lugar e giro."
                : "Escolha o modelo e o pavimento, depois clique no piso para colocar. Shift+clique coloca outra igual."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={busca}
                onChange={(ev) => setBusca(ev.target.value)}
                placeholder="Buscar por nome, marca, linha ou código"
                className="pl-9 h-9 text-[13px]"
              />
            </div>
            <div className="flex shrink-0 rounded-lg border border-border p-0.5 bg-background/50" role="tablist" aria-label="Imagem dos cards">
              {(
                [
                  ["foto", "Foto", ImageIcon],
                  ["3d", "3D", Box],
                ] as const
              ).map(([k, t, Icone]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={vista === k}
                  onClick={() => setVista(k)}
                  className={cn(
                    "h-7 px-2.5 rounded-md text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors",
                    vista === k ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icone className="size-3.5" />
                  {t}
                </button>
              ))}
            </div>
          </div>
          {!buscando && !naRaiz && (
            <div className="flex items-center gap-1 text-[12px] text-muted-foreground flex-wrap">
              <button type="button" onClick={voltar} aria-label="Voltar" className="mr-1 size-6 rounded-md flex items-center justify-center hover:bg-muted hover:text-foreground">
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" className="hover:text-foreground" onClick={voltarRaiz}>
                Marcas
              </button>
              {marca && (
                <>
                  <ChevronRight className="size-3" />
                  <button
                    type="button"
                    className={linha || geral === "marca" ? "hover:text-foreground" : "text-foreground font-semibold"}
                    onClick={() => {
                      setLinha(null);
                      setGeral(null);
                    }}
                  >
                    {marca}
                  </button>
                </>
              )}
              {linha && (
                <>
                  <ChevronRight className="size-3" />
                  <span className="text-foreground font-semibold">{linha}</span>
                </>
              )}
              {geral && (
                <>
                  <ChevronRight className="size-3" />
                  <span className="text-foreground font-semibold">Ver tudo</span>
                </>
              )}
            </div>
          )}
        </div>

        <div ref={corpo} className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5">
          {comFiltros && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Chave ativa={soMedida} onClick={() => setSoMedida((v) => !v)}>
                  Só com medida
                </Chave>
                <Chave ativa={so3d} onClick={() => setSo3d((v) => !v)}>
                  Só com 3D
                </Chave>
              </div>
              {geral !== "marca" && (
                <Faixa rotulo="Marca" lista={opcoes.marca} ativos={filtro.marca} onAlternar={(v) => setFiltro(sincronizarLinhas(alternar(filtro, "marca", v)))} />
              )}
              {(geral === "marca" || filtro.marca.length > 0 || filtro.marcaLinha.length > 0) && (
                <Faixa rotulo="Linha" lista={opcoes.marcaLinha} ativos={filtro.marcaLinha} onAlternar={(v) => setFiltro(alternar(filtro, "marcaLinha", v))} />
              )}
              <Faixa rotulo="Setor" lista={opcoes.setor} ativos={filtro.setor} onAlternar={(v) => setFiltro(alternar(filtro, "setor", v))} />
              <Faixa rotulo="Grupo muscular" lista={opcoes.grupo} ativos={filtro.grupo} onAlternar={(v) => setFiltro(alternar(filtro, "grupo", v))} />
              <div className="flex items-center gap-2 flex-wrap text-[12px] text-muted-foreground">
                <span>
                  <b className="text-foreground tabular-nums">{lista?.length ?? 0}</b> {lista?.length === 1 ? "modelo" : "modelos"}
                </span>
                {filtroAtivo(filtro) && <span>{resumoDoFiltro(filtro)}</span>}
                {filtroAtivo(filtro) && (
                  <button type="button" className="text-foreground font-semibold underline underline-offset-2" onClick={() => setFiltro(FILTRO_VAZIO)}>
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>
          )}

          {lista ? (
            <Grade lista={lista} modelos={modelos} contagem={contagem} vista={vista} piso={piso} modo={modo} destaque={destaque} aoEscolher={aoEscolher} aoVer={setVisor} />
          ) : carregando && entradas.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">Lendo o catálogo…</p>
          ) : !marca ? (
            <>
              {(totalNoLayout > 0 || modo === "adicionar") && (
                <section className="rounded-xl border border-border">
                  <Sanfona
                    aberto={!!abertos.bloco}
                    aoAlternar={() => alternarAberto("bloco")}
                    titulo="Neste layout"
                    sub={`${totalNoLayout} ${totalNoLayout === 1 ? "máquina" : "máquinas"} · clique numa para colocar mais uma no mesmo pavimento`}
                    forte
                  />
                  {abertos.bloco && (
                    <div className="px-2 pb-2 space-y-1.5">
                      {noLayout.map((p) => (
                        <div key={p.k} className="rounded-lg bg-background/40">
                          <div className="flex items-center gap-2 pr-2">
                            <div className="min-w-0 flex-1">
                              <Sanfona
                                aberto={!!abertos[p.k] && p.lista.length > 0}
                                aoAlternar={() => p.lista.length > 0 && alternarAberto(p.k)}
                                titulo={p.nome}
                                sub={p.total ? `${p.total} ${p.total === 1 ? "máquina" : "máquinas"} · ${p.lista.length} ${p.lista.length === 1 ? "modelo" : "modelos"}` : "Nenhuma máquina ainda"}
                                vazio={!p.lista.length}
                              />
                            </div>
                            {modo === "adicionar" && (
                              <button
                                type="button"
                                onClick={() => adicionarNo(p.k)}
                                title={`Escolher no catálogo e colocar no ${p.nome.toLowerCase()}`}
                                className="shrink-0 h-8 px-2.5 rounded-lg border border-border text-[12px] font-semibold inline-flex items-center gap-1.5 text-foreground/90 hover:border-foreground/50 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Plus className="size-3.5" /> Adicionar
                              </button>
                            )}
                          </div>
                          {abertos[p.k] && p.lista.length > 0 && (
                            <div className="px-2 pb-2">
                              <Grade
                                lista={p.lista.map((x) => x.e)}
                                modelos={modelos}
                                contagem={contagem}
                                vista={vista}
                                piso={p.k}
                                modo={modo}
                                destaque={destaque}
                                soPiso={p.k}
                                aoEscolher={aoEscolher}
                                aoVer={setVisor}
                                compacta
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
              {recentesFora.length > 0 && (
                <Bloco titulo="Usados há pouco">
                  <Grade lista={recentesFora} modelos={modelos} contagem={contagem} vista={vista} piso={piso} modo={modo} destaque={destaque} aoEscolher={aoEscolher} aoVer={setVisor} compacta />
                </Bloco>
              )}
              <Bloco titulo="Catálogo">
                <ul className="grid gap-2">
                  {aoCriarProprio && modo === "adicionar" && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setNovoOpen(true)}
                        className="w-full rounded-xl border border-dashed border-border px-4 py-3 text-left flex items-center gap-3 hover:border-foreground/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="size-8 rounded-lg border border-border flex items-center justify-center shrink-0">
                          <Plus className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-[13px]">Equipamento próprio</span>
                          <span className="block text-[11px] text-muted-foreground">Nome e medida; entra como caixa e não vai para o catálogo do M4 Zelo</span>
                        </span>
                      </button>
                    </li>
                  )}
                  <li>
                    <Linha
                      icone={<LayoutGrid className="size-4" />}
                      titulo="Ver tudo"
                      sub={`${entradas.length} modelos numa grade, com filtros`}
                      onClick={() => setGeral("tudo")}
                    />
                  </li>
                  {marcas.map((m) => (
                    <li key={m.nome}>
                      <Linha
                        titulo={m.nome}
                        sub={`${m.modelos} ${m.modelos === 1 ? "modelo" : "modelos"}${m.no ? ` · ${m.no} no layout` : ""}`}
                        selo={m.em3d ? `${m.em3d} em 3D` : undefined}
                        onClick={() => setMarca(m.nome)}
                      />
                    </li>
                  ))}
                </ul>
              </Bloco>
            </>
          ) : (
            <ul className="grid gap-2">
              <li>
                <Linha
                  icone={<LayoutGrid className="size-4" />}
                  titulo="Ver tudo da marca"
                  sub={`Todos os modelos de ${marca}, sem separar por linha`}
                  onClick={() => setGeral("marca")}
                />
              </li>
              {linhas.map((l) => (
                <li key={l.nome}>
                  <Linha
                    titulo={l.nome}
                    sub={`${l.modelos} ${l.modelos === 1 ? "modelo" : "modelos"}`}
                    selo={l.em3d ? `${l.em3d} em 3D` : undefined}
                    onClick={() => setLinha(l.nome)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        {visor && visorModelo && (
          <Visor e={visor} m={visorModelo} modo={modo} aoEscolher={aoEscolher} aoFechar={() => setVisor(null)} />
        )}

        {aoCriarProprio && (
          <EquipProprioDialog
            open={novoOpen}
            onOpenChange={setNovoOpen}
            marcasExistentes={marcas.map((m) => m.nome)}
            onCreated={(key) => aoCriarProprio(key)}
          />
        )}
      </div>
    </PatioFotosProvider>
  );
}

/** Cabeçalho que abre e fecha (o bloco «Neste layout» e cada pavimento dentro dele). */
function Sanfona({
  aberto,
  aoAlternar,
  titulo,
  sub,
  forte = false,
  vazio = false,
}: {
  aberto: boolean;
  aoAlternar: () => void;
  titulo: string;
  sub: string;
  forte?: boolean;
  vazio?: boolean;
}) {
  return (
    <button
      type="button"
      aria-expanded={aberto}
      disabled={vazio}
      onClick={aoAlternar}
      className={cn(
        "w-full flex items-center gap-2.5 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        forte ? "px-3 py-2.5" : "px-2.5 py-2",
        vazio ? "cursor-default" : "hover:bg-muted/50",
      )}
    >
      <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", aberto && "rotate-90", vazio && "opacity-30")} />
      <span className="min-w-0 flex-1">
        <span className={cn("block font-display tracking-tight", forte ? "text-[13.5px] font-extrabold" : "text-[12.5px] font-bold", vazio && "text-muted-foreground")}>
          {titulo}
        </span>
        <span className="block text-[11px] text-muted-foreground truncate">{sub}</span>
      </span>
    </button>
  );
}

function Bloco({ titulo, nota, extra, children }: { titulo: string; nota?: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-[13px] font-extrabold tracking-tight">{titulo}</h3>
        {nota && <span className="text-[11px] text-muted-foreground">{nota}</span>}
        {extra}
      </div>
      {children}
    </section>
  );
}

function Linha({
  titulo,
  sub,
  selo,
  icone,
  onClick,
}: {
  titulo: string;
  sub: string;
  selo?: string;
  icone?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-xl border border-border bg-background/40 px-4 py-3 text-left flex items-center gap-3 hover:border-foreground/40 hover:bg-background/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {icone && <span className="size-8 rounded-lg bg-muted flex items-center justify-center shrink-0">{icone}</span>}
      <span className="min-w-0 flex-1">
        <span className="block font-display font-bold text-[14px] truncate">{titulo}</span>
        <span className="block text-[11px] text-muted-foreground">{sub}</span>
      </span>
      {selo && (
        <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10.5px] font-semibold text-muted-foreground tabular-nums">
          {selo}
        </span>
      )}
      <ChevronRight className="size-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
    </button>
  );
}

function Chave({ ativa, onClick, children }: { ativa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
        ativa ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {ativa && <Check className="size-3.5" />}
      {children}
    </button>
  );
}

/** As props que todo card recebe da gaveta. */
type Acoes = {
  modelos: Map<string, ModeloMaquina>;
  contagem: Contagem;
  vista: Vista;
  aoEscolher: (k: string, piso?: Piso) => void;
  /** abre o visualizador grande (girar em 3D) */
  aoVer: (e: CatalogEquip) => void;
  /** o pavimento onde a máquina vai entrar: a contagem dele vem primeiro */
  piso: Piso;
  modo: "adicionar" | "trocar";
  /** o pavimento do «+ Adicionar» por onde se entrou: o botão dele vem cheio */
  destaque: Piso | null;
};

function Grade({ lista, compacta = false, ...a }: Acoes & { lista: CatalogEquip[]; compacta?: boolean; soPiso?: Piso }) {
  if (!lista.length) return <p className="text-[12px] text-muted-foreground">Nenhum modelo com esse recorte.</p>;
  const corte = lista.slice(0, LIMITE);
  return (
    <>
      <ul className={cn("grid gap-2.5", compacta ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
        {corte.map((e) => (
          <li key={e.key}>
            <Cartao e={e} m={a.modelos.get(e.key) ?? null} q={a.contagem.get(e.key)} compacta={compacta} {...a} />
          </li>
        ))}
      </ul>
      {lista.length > LIMITE && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Mostrando {LIMITE} de {lista.length}. Use a busca ou os filtros para achar o resto.
        </p>
      )}
    </>
  );
}

function Cartao({
  e,
  m,
  q,
  compacta,
  vista,
  piso,
  modo,
  destaque,
  soPiso,
  aoEscolher: escolherK,
  aoVer,
}: Acoes & {
  soPiso?: Piso;
  e: CatalogEquip;
  m: ModeloMaquina | null;
  q: Record<Piso, number> | undefined;
  compacta: boolean;
}) {
  const em3d = !!m?.arquivo;
  // a medida que vale é a do modelo (no 3D, a do arquivo depois de carregado); senão a do cadastro
  const medida = m ? `${Math.round(m.comprimento * 100)} × ${Math.round(m.largura * 100)} cm` : medidaLabel(e);
  const total = q ? q.terreo + q.mezanino : 0;
  // «0 no mezanino · 3 no térreo»: o pavimento escolhido primeiro, mesmo com zero
  const nomePiso = (p: Piso) => (p === "terreo" ? "térreo" : "mezanino");
  const outro: Piso = piso === "terreo" ? "mezanino" : "terreo";
  const onde = !q
    ? ""
    : soPiso
      ? `${q[soPiso]} neste pavimento`
      : [`${q[piso]} no ${nomePiso(piso)}`, q[outro] ? `${q[outro]} no ${nomePiso(outro)}` : ""].filter(Boolean).join(" · ");
  const desligado = !m;
  // dentro da sub-aba de um pavimento, colocar vai para aquele pavimento
  const aoEscolher = (k: string) => escolherK(k, soPiso);
  const titulo = desligado ? "Sem medida no cadastro do M4 Zelo: não dá para colocar em escala" : `Colocar ${e.nome}`;

  // na vista 3D, todo modelo com medida mostra o volume (o GLB ou a caixa); na de foto, a foto —
  // e, sem foto, o 3D quando houver (as esteiras da Life Fitness, que o Care não tem)
  const imagem3d = !!m && (vista === "3d" || (!e.photo_url && em3d));

  const miniatura = (
    <span className="w-16 shrink-0 rounded-lg overflow-hidden">
      {imagem3d ? (
        <Miniatura3d m={m} />
      ) : e.photo_url ? (
        <EquipFoto equip={e} className="w-full aspect-[4/3]" lazy />
      ) : (
        <span className="w-full aspect-[4/3] flex items-center justify-center bg-muted/40">
          <Pegada m={m} px={40} />
        </span>
      )}
    </span>
  );
  // «Usados há pouco»: sem pavimento implícito, a linha traz os dois botões (como o card)
  if (compacta && !soPiso && modo === "adicionar")
    return (
      <div className="w-full rounded-xl border border-border bg-background/40 p-2 flex items-center gap-3">
        {miniatura}
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold leading-tight truncate">{e.nome}</span>
          <span className="block text-[11px] text-muted-foreground truncate">{onde || `${e.marca}${e.codigo ? ` · ${e.codigo}` : ""}`}</span>
        </span>
        {!desligado && <BotoesPiso modo={modo} destaque={destaque} aoEscolher={(p) => escolherK(e.key, p)} compacto />}
      </div>
    );

  if (compacta)
    return (
      <button
        type="button"
        disabled={desligado}
        title={titulo}
        onClick={() => aoEscolher(e.key)}
        className="w-full rounded-xl border border-border bg-background/40 p-2 text-left flex items-center gap-3 hover:border-foreground/40 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* a mesma imagem do card grande (Foto | 3D), em miniatura; sem nenhuma, a pegada */}
        <span className="w-16 shrink-0 rounded-lg overflow-hidden">
          {imagem3d ? (
            <Miniatura3d m={m} />
          ) : e.photo_url ? (
            <EquipFoto equip={e} className="w-full aspect-[4/3]" lazy />
          ) : (
            <span className="w-full aspect-[4/3] flex items-center justify-center bg-muted/40">
              <Pegada m={m} px={40} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold leading-tight truncate">{e.nome}</span>
          <span className="block text-[11px] text-muted-foreground truncate">{onde || `${e.marca}${e.codigo ? ` · ${e.codigo}` : ""}`}</span>
        </span>
        <Selo em3d={em3d} />
      </button>
    );

  return (
    <div
      className={cn(
        "group h-full rounded-xl border bg-background/40 overflow-hidden flex flex-col transition-colors",
        total ? "border-foreground/35" : "border-border",
        desligado ? "opacity-55" : "hover:border-foreground/50",
      )}
    >
      {/* a imagem abre o visualizador: «3D» gira a máquina, «Caixa» mostra o volume */}
      <button
        type="button"
        disabled={desligado}
        onClick={() => aoVer(e)}
        title={desligado ? titulo : em3d ? "Girar em 3D" : "Ver o volume"}
        className="relative block w-full text-left disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {imagem3d ? (
          <Miniatura3d m={m} />
        ) : e.photo_url ? (
          <EquipFoto equip={e} className="w-full aspect-[4/3]" lazy />
        ) : (
          // sem foto: a pegada grande, em vez da placa «sem código» do Pátio
          <span className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-1.5 bg-muted/40 text-muted-foreground">
            <Pegada m={m} px={88} />
            <span className="text-[10.5px] font-semibold">{e.codigo ?? "Sem foto"}</span>
          </span>
        )}
        {!desligado && (
          <span className="absolute left-2 top-2">
            <Selo em3d={em3d} acao />
          </span>
        )}
        {total > 0 && (
          <span
            className="absolute right-2 top-2 min-w-6 h-6 px-1.5 rounded-full bg-foreground text-background ring-2 ring-card text-[11.5px] font-extrabold tabular-nums flex items-center justify-center"
            title={`${total} no layout`}
          >
            {total}
          </span>
        )}
        {(imagem3d || e.photo_url) && (
          <span className="absolute right-2 bottom-2 rounded-md shadow-md">
            <Pegada m={m} />
          </span>
        )}
      </button>
      <div className="flex-1 p-2.5">
        <div className="text-[12.5px] font-semibold leading-snug line-clamp-2">{e.nome}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground truncate">
          {[e.marca === e.linha ? null : e.marca, e.codigo ?? SETOR_LABEL[e.setor]].filter(Boolean).join(" · ")}
        </div>
        <div className={cn("mt-1 text-[11px] tabular-nums", desligado ? "text-[color:var(--warning)] font-semibold" : "text-foreground/80")}>
          {medida ?? "Sem medida"}
        </div>
        {onde && <div className="text-[11px] text-muted-foreground truncate">{onde}</div>}
      </div>
      {!desligado && (
        <div className="px-2.5 pb-2.5">
          <BotoesPiso modo={modo} destaque={destaque} aoEscolher={(p) => escolherK(e.key, p)} />
        </div>
      )}
    </div>
  );
}

/**
 * Onde a máquina entra, no próprio card (Gustavo, 19/10, opção 2 do mockup): «+ Térreo» |
 * «+ Mezanino» — um clique escolhe o modelo e o pavimento. Em «Trocar modelo» o pavimento não
 * muda: um botão só.
 */
function BotoesPiso({
  modo,
  destaque,
  aoEscolher,
  compacto = false,
}: {
  modo: "adicionar" | "trocar";
  destaque: Piso | null;
  aoEscolher: (p?: Piso) => void;
  compacto?: boolean;
}) {
  const base =
    "min-w-0 rounded-lg font-semibold inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const altura = compacto ? "h-7 px-2 text-[11.5px]" : "h-8 px-1 text-[11.5px]";
  if (modo === "trocar")
    return (
      <button type="button" onClick={() => aoEscolher()} className={cn(base, altura, "w-full bg-foreground text-background hover:opacity-90")}>
        <Repeat2 className="size-3.5" /> Trocar por esta
      </button>
    );
  return (
    <div className={cn("grid grid-cols-2 gap-1", compacto && "shrink-0")}>
      {PISOS.map((p) => (
        <button
          key={p.k}
          type="button"
          onClick={() => aoEscolher(p.k)}
          title={`Colocar no ${p.nome.toLowerCase()}`}
          className={cn(
            base,
            altura,
            destaque === p.k
              ? "bg-foreground text-background hover:opacity-90"
              : "border border-border text-foreground/85 hover:bg-foreground hover:text-background hover:border-foreground",
          )}
        >
          <Plus className="size-3 shrink-0" />
          {p.nome}
        </button>
      ))}
    </div>
  );
}

function Selo({ em3d, acao = false }: { em3d: boolean; acao?: boolean }) {
  return em3d ? (
    <span className="inline-flex items-center gap-1 h-6 px-1.5 rounded-md bg-foreground text-background text-[10.5px] font-extrabold shadow-sm">
      {acao && <Rotate3d className="size-3.5" />}3D
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 h-6 px-1.5 rounded-md border border-border bg-background/85 text-muted-foreground text-[10.5px] font-semibold">
      <Box className="size-3" /> Caixa
    </span>
  );
}

/** A imagem 3D do card, pedida só quando o card entra na tela (miniatura3d.ts faz uma por vez). */
function Miniatura3d({ m }: { m: ModeloMaquina }) {
  const alvo = useRef<HTMLSpanElement | null>(null);
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const el = alvo.current;
    if (!el) return;
    let vivo = true;
    const pedir = () => void miniatura3d(m).then((u) => vivo && setUrl(u));
    if (typeof IntersectionObserver === "undefined") pedir();
    else {
      const obs = new IntersectionObserver(
        (es) => {
          if (es.some((x) => x.isIntersecting)) {
            obs.disconnect();
            pedir();
          }
        },
        { rootMargin: "200px" },
      );
      obs.observe(el);
      return () => {
        vivo = false;
        obs.disconnect();
      };
    }
    return () => {
      vivo = false;
    };
  }, [m]);
  return (
    <span ref={alvo} className="relative block w-full aspect-[4/3] bg-[#141518]">
      {url ? (
        <img src={url} alt={`${m.nome} em 3D`} className="absolute inset-0 size-full object-contain" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          {url === null ? <span className="text-[11px]">O 3D não abriu</span> : <Loader2 className="size-4 animate-spin" />}
        </span>
      )}
    </span>
  );
}

const Modelo3DViewer = lazy(() => import("@/components/care/Modelo3DViewer"));

/** O visualizador grande, por cima da lista: a máquina girando (o do Care), com «Colocar» ao lado. */
function Visor({
  e,
  m,
  modo,
  aoEscolher,
  aoFechar,
}: {
  e: CatalogEquip;
  m: ModeloMaquina;
  modo: "adicionar" | "trocar";
  aoEscolher: (k: string, piso?: Piso) => void;
  aoFechar: () => void;
}) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-card rounded-2xl">
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Voltar à lista"
          className="size-8 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[16px] font-extrabold tracking-tight leading-tight truncate">{e.nome}</h3>
          <p className="text-[11.5px] text-muted-foreground truncate">
            {[e.marca, e.linha === LINHA_TESTE ? null : e.linha, e.codigo].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Selo em3d={!!m.arquivo} />
      </div>
      <div className="relative flex-1 min-h-0 mx-4 rounded-xl overflow-hidden border border-border bg-[#141518]">
        {m.arquivo ? (
          <Suspense fallback={null}>
            <Modelo3DViewer url={m.arquivo} aoMedir={() => undefined} />
          </Suspense>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Miniatura3d m={m} />
          </div>
        )}
        <span className="absolute left-3 bottom-3 rounded-md bg-background/80 px-2 py-1 text-[11px] text-muted-foreground">
          {m.arquivo ? "Arraste para girar · role para aproximar" : "Sem 3D: entra como caixa na medida do cadastro"}
        </span>
      </div>
      <div className="flex items-center gap-3 p-4">
        <dl className="flex-1 grid grid-cols-3 gap-2 text-[11px]">
          {(
            [
              ["Comprimento", m.comprimento],
              ["Largura", m.largura],
              ["Altura", m.altura],
            ] as const
          ).map(([t, v]) => (
            <div key={t}>
              <dt className="text-muted-foreground">{t}</dt>
              <dd className="font-semibold tabular-nums text-[13px]">{Math.round(v * 100)} cm</dd>
            </div>
          ))}
        </dl>
        <div className="w-[230px] shrink-0">
          <BotoesPiso modo={modo} destaque={null} aoEscolher={(p) => aoEscolher(e.key, p)} />
        </div>
      </div>
    </div>
  );
}

/**
 * A pegada da máquina vista de cima, numa escala só para todas (3 m na caixa de 44 px) sobre uma
 * grade de 50 cm — compara tamanho de relance, como num recorte da planta. Maior que 3 m, tracejada.
 */
function Pegada({ m, px: PX = 44 }: { m: ModeloMaquina | null; px?: number }) {
  const ESCALA = PX / 3;
  if (!m) return <span className="shrink-0 rounded-md border border-dashed border-border" style={{ width: PX, height: PX }} aria-hidden />;
  const w = Math.min(m.largura * ESCALA, PX - 4),
    h = Math.min(m.comprimento * ESCALA, PX - 4);
  const passou = m.largura * ESCALA > PX - 4 || m.comprimento * ESCALA > PX - 4;
  const grade = [1, 2, 3, 4, 5].map((n) => (n * ESCALA) / 2);
  return (
    <svg
      width={PX}
      height={PX}
      viewBox={`0 0 ${PX} ${PX}`}
      className="shrink-0 rounded-md bg-card/90 text-foreground"
      role="img"
      aria-label={`Pegada ${Math.round(m.comprimento * 100)} por ${Math.round(m.largura * 100)} cm`}
    >
      {grade.map((g) => (
        <g key={g} stroke="currentColor" strokeOpacity={0.09} strokeWidth={0.75}>
          <line x1={g} x2={g} y1={0} y2={PX} />
          <line y1={g} y2={g} x1={0} x2={PX} />
        </g>
      ))}
      <rect
        x={(PX - w) / 2}
        y={(PX - h) / 2}
        width={w}
        height={h}
        rx={1.5}
        fill="currentColor"
        fillOpacity={0.22}
        stroke="currentColor"
        strokeOpacity={0.9}
        strokeWidth={1.25}
        strokeDasharray={passou ? "2.5 1.5" : undefined}
      />
    </svg>
  );
}
