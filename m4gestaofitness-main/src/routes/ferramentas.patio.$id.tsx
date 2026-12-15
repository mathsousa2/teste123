import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Check,
  ChevronDown,
  Download,
  Image as ImageIcon,
  ImageOff,
  Layers,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TOOLS } from "@/lib/tools/registry";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Button } from "@/components/ui/button";
import { PatioEditor } from "@/components/tools/patio/PatioEditor";
import { PatioVer } from "@/components/tools/patio/PatioVer";
import { PatioComparar } from "@/components/tools/patio/PatioComparar";
import { OpcoesSheet } from "@/components/tools/patio/OpcoesSheet";
import { FiltrosSheet } from "@/components/tools/patio/FiltrosSheet";
import { ExportarSheet } from "@/components/tools/patio/ExportarSheet";
import { PatioAnalise } from "@/components/tools/patio/PatioAnalise";
import { PatioPrintLista, PrintRoot } from "@/components/tools/patio/PatioPrint";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  usePatioCatalog,
  useMuscleGroups,
  type CatalogEquip,
} from "@/lib/tools/patioCatalog";
import { PatioFotosProvider } from "@/components/tools/patio/PatioFotos";
import { usePngComFotos } from "@/components/tools/patio/usePngComFotos";
import {
  FILTRO_VAZIO,
  filtroAtivo,
  textoDoFiltro,
  type PatioFiltro,
} from "@/lib/tools/patioFiltro";
import { useRecorteExport } from "@/components/tools/patio/useRecorteExport";
import {
  normalizeData,
  novoOpcaoId,
  type PatioData,
  type PatioItem,
  type PatioProjeto,
} from "@/lib/tools/patio";


export const Route = createFileRoute("/ferramentas/patio/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Projeto — Pátio de Equipamentos | M4 Ferramentas" },
      {
        name: "description",
        content: "Monte a lista de máquinas de um projeto de academia no M4 Ferramentas.",
      },
      { property: "og:title", content: "Projeto — Pátio de Equipamentos" },
      {
        property: "og:description",
        content: "Monte a lista de máquinas de um projeto de academia no M4 Ferramentas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // A porta de autenticação já é a rota-mãe (/ferramentas/patio). Repetir a
  // checagem aqui fazia toda navegação para o projeto esperar uma ida à rede:
  // enquanto ela não voltava, o router segurava a tela anterior (a LISTA) com
  // a URL já trocada — que era o defeito de "clicar no projeto não abre nada".
  component: ProjetoPage,
});

async function fetchProjeto(id: string): Promise<PatioProjeto | null> {
  const { data, error } = await supabase
    .from("proj_projetos")
    .select("id, nome, data, created_at, updated_at")
    .eq("ferramenta", "patio")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    nome: data.nome,
    data: normalizeData(data.data),
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

function ProjetoPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();

  const {
    data: projeto,
    isPending: carregando,
    isError: erroProjeto,
  } = useQuery({
    queryKey: ["proj_projetos", id],
    queryFn: () => fetchProjeto(id),
    retry: false,
  });
  // sem projeto (apagado, id inválido ou de outro usuário) não existe pátio para montar
  const semProjeto = !carregando && (erroProjeto || !projeto);


  const catalogoQ = usePatioCatalog();
  const catalogo = catalogoQ.data ?? [];
  const catalogoMap = useMemo(() => {
    const m = new Map<string, CatalogEquip>();
    for (const e of catalogo) m.set(e.key, e);
    return m;
  }, [catalogo]);

  const [data, setData] = useState<PatioData | null>(null);
  const [modo, setModo] = useState<"ver" | "editar" | "comparar">("ver");
  const [abrirEm, setAbrirEm] = useState<{ marca: string; linha?: string } | null>(null);
  const [fotos, setFotos] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [filtro, setFiltro] = useState<PatioFiltro>(FILTRO_VAZIO);
  const [filtrosOpen, setFiltrosOpen] = useState(false);
  // busca da TELA: só esconde linhas da lista; não entra em KPI nem em exportação
  const [busca, setBusca] = useState("");
  const [exportarOpen, setExportarOpen] = useState(false);
  const [analiseOpen, setAnaliseOpen] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);
  const gruposQ = useMuscleGroups();
  const [estadoSalvo, setEstadoSalvo] = useState<"salvo" | "salvando" | "erro">("salvo");

  // o cache offline pode devolver uma versão antiga do projeto; quando a busca
  // volta do servidor com uma versão mais nova e não há gravação pendente aqui,
  // o pátio na tela é substituído pelo que está no banco
  const versaoNaTela = useRef<string | null>(null);
  useEffect(() => {
    if (!projeto) return;
    const versao = projeto.updated_at ?? "";
    if (data === null) {
      versaoNaTela.current = versao;
      setData(projeto.data);
      return;
    }
    if (pendente.current) return;
    if (versaoNaTela.current !== versao) {
      versaoNaTela.current = versao;
      setData(projeto.data);
    }
  }, [projeto, data]);


  // grava sozinho com respiro de 400 ms, com nova tentativa em caso de erro
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const primeira = useRef(true);
  const pendente = useRef<PatioData | null>(null);
  const gravando = useRef(false);

  const gravar = useCallback(
    async (payload: PatioData, tentativa = 0) => {
      if (gravando.current) {
        // não descarta: reagenda para quando a gravação em curso terminar
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          const atual = pendente.current ?? payload;
          void gravar(atual, tentativa);
        }, 300);
        return;
      }
      gravando.current = true;
      const { error } = await supabase
        .from("proj_projetos")
        .update({ data: payload as unknown as never })
        .eq("id", id);
      gravando.current = false;
      if (!error) {
        if (pendente.current === payload) pendente.current = null;
        if (pendente.current) {
          setEstadoSalvo("salvando");
          void gravar(pendente.current);
        } else {
          setEstadoSalvo("salvo");
        }
        return;
      }
      setEstadoSalvo("erro");
      if (tentativa === 0) toast.error("Não deu para salvar. Tentando de novo…");
      const espera = Math.min(15000, 1500 * Math.pow(2, tentativa));
      setTimeout(() => {
        const atual = pendente.current ?? payload;
        void gravar(atual, tentativa + 1);
      }, espera);
    },
    [id],
  );

  useEffect(() => {
    if (!data) return;
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    pendente.current = data;
    setEstadoSalvo("salvando");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void gravar(data);
    }, 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [data, gravar]);

  // ao sair da tela, grava o que ficou pendente em vez de descartar
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      const p = pendente.current;
      if (p) {
        void supabase
          .from("proj_projetos")
          .update({ data: p as unknown as never })
          .eq("id", id)
          .then(({ error }) => {
            if (error) toast.error("A última alteração não foi salva. Reabra o projeto e confira.");
          });
      }
    };
  }, [id]);


  const opAtual = data ? data.opcoes[data.op] : null;
  const itens: PatioItem[] = opAtual?.itens ?? [];

  // filtro: vale na lista E em todas as exportações; a marca recorta só a exportação
  const {
    itensFiltrados,
    linhasConhecidas,
    linhasOrfas,
    cabecalho,
    marcas: marcasExport,
    setMarcas: setMarcasExport,
    opcoesMarca,
  } = useRecorteExport({
    itens,
    catalogo: catalogoMap,
    filtro,
    projeto: projeto?.nome ?? "Projeto",
    opcao: data && data.opcoes.length > 1 ? (opAtual?.nome ?? null) : null,
  });

  // O PrintRoot espera as fotos carregarem e chama window.print() sozinho.
  const imprimirPdf = useCallback(() => {
    setImprimindo(true);
  }, []);

  const terminarImpressao = useCallback(() => setImprimindo(false), []);

  // PNG com fotos: o coletor assina as URLs do bucket privado; sai com os
  // itens FILTRADOS, igual às demais exportações desta tela
  const { coletor: coletorFotos, exportarPng } = usePngComFotos(
    linhasConhecidas,
    linhasOrfas,
    cabecalho,
  );



  const mutarOpcao = useCallback(
    (fn: (o: PatioItem[]) => PatioItem[]) => {
      setData((prev) => {
        if (!prev) return prev;
        const opcoes = prev.opcoes.map((o, i) =>
          i === prev.op ? { ...o, itens: fn(o.itens) } : o,
        );
        return { ...prev, opcoes };
      });
    },
    [],
  );

  const onSetQtd = useCallback(
    (equip: CatalogEquip, qtd: number, medida?: { c: number; l: number }) => {
      mutarOpcao((lista) => {
        const idx = lista.findIndex((i) => i.equip_id === equip.key);
        if (qtd <= 0) return lista.filter((i) => i.equip_id !== equip.key);
        const base: PatioItem = {
          equip_id: equip.key,
          qtd,
          ...(medida ? { comprimento_cm: medida.c, largura_cm: medida.l } : {}),
        };
        if (idx < 0) return [...lista, base];
        const cp = [...lista];
        cp[idx] = { ...cp[idx], ...base, qtd };
        return cp;
      });
    },
    [mutarOpcao],
  );

  // Comparar (01/12): grava a quantidade em OUTRA opção deste projeto
  const onSetQtdOpcao = useCallback((opId: string, equip: CatalogEquip, qtd: number) => {
    setData((prev) => {
      if (!prev) return prev;
      const opcoes = prev.opcoes.map((o) => {
        if (o.id !== opId) return o;
        if (qtd <= 0) return { ...o, itens: o.itens.filter((i) => i.equip_id !== equip.key) };
        const idx = o.itens.findIndex((i) => i.equip_id === equip.key);
        if (idx < 0) return { ...o, itens: [...o.itens, { equip_id: equip.key, qtd }] };
        const itens = [...o.itens];
        itens[idx] = { ...itens[idx], qtd };
        return { ...o, itens };
      });
      return { ...prev, opcoes };
    });
  }, []);

  // Edição direta no modo VER — mesmo caminho de gravação (setData + gravação
  // automática) usado pelo Editor; muda só o ponto de partida (o item da lista).
  const edicaoVer = useMemo(
    () => ({
      catalogo,
      onQtd: (equipId: string, qtd: number) =>
        mutarOpcao((lista) =>
          qtd <= 0
            ? lista.filter((i) => i.equip_id !== equipId)
            : lista.map((i) => (i.equip_id === equipId ? { ...i, qtd } : i)),
        ),
      onTrocar: (equipId: string, novo: CatalogEquip) =>
        mutarOpcao((lista) => {
          const alvo = lista.find((i) => i.equip_id === equipId);
          if (!alvo) return lista;
          const jaTem = lista.find((i) => i.equip_id === novo.key);
          const sem = lista.filter((i) => i.equip_id !== equipId && i.equip_id !== novo.key);
          return [
            ...sem,
            {
              equip_id: novo.key,
              qtd: alvo.qtd + (jaTem?.qtd ?? 0),
            },
          ];
        }),
      onRepor: (item: PatioItem) =>
        mutarOpcao((lista) =>
          lista.some((i) => i.equip_id === item.equip_id) ? lista : [...lista, item],
        ),
    }),
    [catalogo, mutarOpcao],
  );

  return (
    <PatioFotosProvider>
    <div className="m4-marca m4-tema min-h-screen bg-background text-foreground flex flex-col">
      <ToolHeader
        toolName={TOOLS.patio.name}
        backTo="/ferramentas/patio"
        backLabel="Voltar"
        right={
          <span
            className={`flex items-center gap-1 text-[11px] ${
              estadoSalvo === "erro" ? "text-destructive font-semibold" : "text-muted-foreground"
            }`}
          >
            {estadoSalvo === "salvo" ? (
              <>
                <Check className="size-3.5" /> salvo
              </>
            ) : estadoSalvo === "erro" ? (
              <>
                <AlertTriangle className="size-3.5" /> não salvou
              </>
            ) : (
              "salvando…"
            )}
          </span>
        }
      />

      <main className="flex-1 px-5 sm:px-8 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[1000px]">
          {semProjeto ? (
            <div className="rounded-xl border border-border bg-card p-6">
              <h1 className="font-display font-bold text-lg">Projeto não encontrado</h1>
              <p className="mt-1 text-sm text-muted-foreground max-w-prose">
                Ele pode ter sido apagado, ou o endereço não corresponde a um projeto seu.
              </p>
              <Button className="mt-4" onClick={() => navigate({ to: "/ferramentas/patio" })}>
                <ArrowLeft className="size-4" />
                Voltar para a lista
              </Button>
            </div>
          ) : carregando || !data || !projeto ? (
            <div className="text-sm text-muted-foreground">Carregando…</div>
          ) : (
            <>
              <h1 className="font-display font-extrabold text-2xl tracking-tight truncate">
                {projeto.nome}
              </h1>

              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="mt-3 w-full rounded-lg border border-border bg-card px-3 py-2.5 flex items-center gap-2 text-left"
              >
                <Layers className="size-4 text-primary shrink-0" />
                <span className="min-w-0 flex-1 truncate font-semibold text-[13px]">
                  {opAtual?.nome}
                </span>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {data.opcoes.length} {data.opcoes.length === 1 ? "opção" : "opções"}
                </span>
                <ChevronDown className="size-4 text-muted-foreground shrink-0" />
              </button>

              <div className="mt-3 flex items-center gap-2">
                <div className="rounded-lg border border-border p-0.5 flex">
                  {(["ver", "editar"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setAbrirEm(null);
                        setModo(m);
                      }}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-semibold ${
                        modo === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {m === "ver" ? "Ver" : "Editar"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setFotos((v) => !v)}
                  className="ml-auto rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground flex items-center gap-1.5"
                >
                  {fotos ? <ImageIcon className="size-4" /> : <ImageOff className="size-4" />}
                  {fotos ? "Com foto" : "Sem foto"}
                </button>
              </div>

              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 overflow-x-auto">
                  <BotaoBarra
                    icone={SlidersHorizontal}
                    rotulo="Filtros"
                    ativo={filtroAtivo(filtro)}
                    onClick={() => setFiltrosOpen(true)}
                  />
                  <BotaoBarra
                    icone={BarChart3}
                    rotulo="Análise"
                    onClick={() => setAnaliseOpen(true)}
                  />
                  <BotaoBarra
                    icone={ArrowLeftRight}
                    rotulo="Comparar"
                    ativo={modo === "comparar"}
                    onClick={() => setModo(modo === "comparar" ? "ver" : "comparar")}
                  />
                  <BotaoBarra
                    icone={Download}
                    rotulo="Exportar"
                    onClick={() => setExportarOpen(true)}
                  />
                </div>
              </div>

              {filtroAtivo(filtro) && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2">
                  <span className="min-w-0 flex-1 text-[12px] font-semibold">
                    {textoDoFiltro(filtro)}
                  </span>
                  <button
                    type="button"
                    aria-label="Limpar filtro"
                    onClick={() => setFiltro(FILTRO_VAZIO)}
                    className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              )}

              <div className="mt-5">
                {catalogoQ.isLoading ? (
                  <div className="text-sm text-muted-foreground">Carregando catálogo…</div>
                ) : modo === "comparar" && data ? (
                  <PatioComparar
                    itensA={itens}
                    nomeA={
                      data.opcoes.length > 1
                        ? `${projeto?.nome ?? "Este pátio"} · ${opAtual?.nome ?? ""}`
                        : (projeto?.nome ?? "Este pátio")
                    }
                    opAtualId={opAtual?.id ?? null}
                    data={data}
                    projetoId={id}
                    catalogo={catalogoMap}
                    fotos={fotos}
                    onSetQtd={(e, n) => onSetQtd(e, n)}
                    onRepor={edicaoVer.onRepor}
                    onSetQtdOpcao={onSetQtdOpcao}
                    busca={busca}
                    onLimparBusca={() => setBusca("")}
                    onBusca={setBusca}
                  />
                ) : modo === "ver" ? (
                  <PatioVer
                    itens={itensFiltrados}
                    catalogo={catalogoMap}
                    fotos={fotos}
                    edicao={edicaoVer}
                    busca={busca}
                    onLimparBusca={() => setBusca("")}
                    onBusca={setBusca}
                    onAbrirCatalogo={(marca, linha) => {
                      setAbrirEm({ marca, linha });
                      setModo("editar");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  />
                ) : (
                  <PatioEditor
                    abrirEm={abrirEm}
                    catalogo={catalogo}
                    itens={itens}
                    fotos={fotos}
                    onSetQtd={onSetQtd}
                    onCatalogoMudou={() => catalogoQ.refetch()}
                    filtroPagina={filtro}
                  />
                )}
              </div>

              <FiltrosSheet
                open={filtrosOpen}
                onOpenChange={setFiltrosOpen}
                itens={itens}
                catalogo={catalogoMap}
                filtro={filtro}
                onFiltro={setFiltro}
              />

              {coletorFotos}

              <ExportarSheet
                open={exportarOpen}
                onOpenChange={setExportarOpen}
                linhas={linhasConhecidas}
                orfas={linhasOrfas}
                cab={cabecalho}
                onPdf={imprimirPdf}
                onPng={() => void exportarPng()}
                marcas={marcasExport}
                onMarcas={setMarcasExport}
                opcoesMarca={opcoesMarca}
                buscaAtiva={busca.trim().length > 0}
              />

              <Dialog open={analiseOpen} onOpenChange={setAnaliseOpen}>
                <DialogContent className="m4-marca m4-tema max-w-[900px] max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Análise</DialogTitle>
                    <DialogDescription>
                      Composição do pátio e comparação entre montagens.
                    </DialogDescription>
                  </DialogHeader>
                  <PatioAnalise
                    itens={itens}
                    catalogo={catalogoMap}
                    gruposMusculares={gruposQ.data ?? []}
                    projetoId={id}
                    projetoNome={projeto.nome}
                    data={data}
                  />
                </DialogContent>
              </Dialog>

              {imprimindo && (
                <PrintRoot aoTerminar={terminarImpressao}>
                  <PatioPrintLista
                    linhas={linhasConhecidas}
                    orfas={linhasOrfas}
                    cab={cabecalho}
                  />
                </PrintRoot>
              )}


              <OpcoesSheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                opcoes={data.opcoes}
                atual={data.op}
                onTrocar={(i) => setData((p) => (p ? { ...p, op: i } : p))}
                onRenomear={(i, nome) =>
                  setData((p) =>
                    p ? { ...p, opcoes: p.opcoes.map((o, k) => (k === i ? { ...o, nome } : o)) } : p,
                  )
                }
                onDuplicar={(i) =>
                  setData((p) => {
                    if (!p) return p;
                    const base = p.opcoes[i];
                    const opcoes = [
                      ...p.opcoes,
                      {
                        id: novoOpcaoId(),
                        nome: `${base.nome} (cópia)`,
                        itens: base.itens.map((it) => ({ ...it })),
                        seq: p.opcoes.length,
                      },
                    ];
                    return { opcoes, op: opcoes.length - 1 };
                  })
                }
                onApagar={(i) =>
                  setData((p) => {
                    if (!p || p.opcoes.length < 2) return p;
                    const opcoes = p.opcoes.filter((_, k) => k !== i);
                    const op = Math.min(p.op > i ? p.op - 1 : p.op, opcoes.length - 1);
                    return { opcoes, op: Math.max(0, op) };
                  })
                }
                onNova={(copiar) => {
                  setData((p) => {
                    if (!p) return p;
                    const itensNovos = copiar ? p.opcoes[p.op].itens.map((it) => ({ ...it })) : [];
                    const opcoes = [
                      ...p.opcoes,
                      {
                        id: novoOpcaoId(),
                        nome: `Opção ${p.opcoes.length + 1}`,
                        itens: itensNovos,
                        seq: p.opcoes.length,
                      },
                    ];
                    return { opcoes, op: opcoes.length - 1 };
                  });
                  setSheetOpen(false);
                }}
              />
            </>
          )}
        </div>
      </main>
    </div>
    </PatioFotosProvider>
  );
}

function BotaoBarra({
  icone: Icone,
  rotulo,
  ativo = false,
  onClick,
}: {
  icone: typeof Download;
  rotulo: string;
  ativo?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-semibold flex items-center gap-1.5 transition-colors ${
        ativo
          ? "border-primary bg-primary/10 text-foreground"
          : "border-border text-muted-foreground hover:text-foreground"
      }`}
    >
      <Icone className="size-4" />
      {rotulo}
    </button>
  );
}
