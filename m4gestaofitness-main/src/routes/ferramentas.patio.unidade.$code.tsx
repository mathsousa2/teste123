import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Download,
  Image as ImageIcon,
  ImageOff,
  Lock,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TOOLS } from "@/lib/tools/registry";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { PatioVer } from "@/components/tools/patio/PatioVer";
import { CampoBuscaPatio } from "@/components/tools/patio/BuscaPatio";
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
import { usePatioCatalog, useMuscleGroups, type CatalogEquip } from "@/lib/tools/patioCatalog";
import { PatioFotosProvider } from "@/components/tools/patio/PatioFotos";
import { usePngComFotos } from "@/components/tools/patio/usePngComFotos";
import {
  FILTRO_VAZIO,
  filtroAtivo,
  textoDoFiltro,
  type PatioFiltro,
} from "@/lib/tools/patioFiltro";
import { useRecorteExport } from "@/components/tools/patio/useRecorteExport";
import { novoOpcaoId, type PatioData } from "@/lib/tools/patio";
import { useUnidadeItens, fetchUnidadePorCodigo } from "@/lib/tools/patioUnidades";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/ferramentas/patio/unidade/$code")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Academia em operação — Pátio de Equipamentos | M4 Ferramentas" },
      {
        name: "description",
        content:
          "Pátio real de uma academia em operação, lido do cadastro do M4 Zelo, em modo somente leitura.",
      },
      { property: "og:title", content: "Academia em operação — Pátio de Equipamentos" },
      {
        property: "og:description",
        content:
          "Pátio real de uma academia em operação, lido do cadastro do M4 Zelo, em modo somente leitura.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // autenticação fica só na rota-mãe (/ferramentas/patio): repetir aqui atrasa
  // a navegação e segura a tela anterior enquanto a rede não responde
  component: UnidadePage,
});

/** Leitura direta do Care: nada aqui pode ser alterado nem gravado. */
function UnidadePage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();

  const unidadeQ = useQuery({
    queryKey: ["patio", "unidade", "info", code],
    queryFn: () => fetchUnidadePorCodigo(code),
    staleTime: 5 * 60 * 1000,
  });
  const itensQ = useUnidadeItens(code, true);
  const itens = useMemo(() => itensQ.data ?? [], [itensQ.data]);

  const catalogoQ = usePatioCatalog();
  const catalogo = catalogoQ.data ?? [];
  const catalogoMap = useMemo(() => {
    const m = new Map<string, CatalogEquip>();
    for (const e of catalogo) m.set(e.key, e);
    return m;
  }, [catalogo]);

  const [fotos, setFotos] = useState(true);
  const [filtro, setFiltro] = useState<PatioFiltro>(FILTRO_VAZIO);
  const [filtrosOpen, setFiltrosOpen] = useState(false);
  // busca da TELA: só esconde linhas da lista; não entra em KPI nem em exportação
  const [busca, setBusca] = useState("");
  const [exportarOpen, setExportarOpen] = useState(false);
  const [analiseOpen, setAnaliseOpen] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);
  const gruposQ = useMuscleGroups();

  // trava por dentro: mesmo que alguém chame, a montagem recusa
  const recusar = useCallback(() => {
    toast.error("Este pátio é somente leitura: vem do cadastro do M4 Zelo.");
    return false;
  }, []);
  const somenteLeitura = useMemo(
    () => ({ adicionar: recusar, remover: recusar }),
    [recusar],
  );

  const nome = unidadeQ.data?.nome ?? code;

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
    projeto: nome,
    opcao: "Pátio atual",
  });

  // montagem só de memória para a Análise: nunca vai para proj_projetos
  const dataMemoria = useMemo<PatioData>(
    () => ({ opcoes: [{ id: novoOpcaoId(), nome: "Pátio atual", itens, seq: 0 }], op: 0 }),
    [itens],
  );

  // O PrintRoot espera as fotos carregarem e chama window.print() sozinho.
  const imprimirPdf = useCallback(() => {
    setImprimindo(true);
  }, []);

  const terminarImpressao = useCallback(() => setImprimindo(false), []);

  // PNG com fotos: o coletor assina as URLs do bucket privado care-photos
  const { coletor: coletorFotos, exportarPng } = usePngComFotos(
    linhasConhecidas,
    linhasOrfas,
    cabecalho,
  );


  const carregando = unidadeQ.isLoading || itensQ.isLoading;

  return (
    <PatioFotosProvider>
      <div className="m4-marca m4-tema min-h-screen bg-background text-foreground flex flex-col">
        <ToolHeader
          toolName={TOOLS.patio.name}
          backTo="/ferramentas/patio"
          backLabel="Voltar"
          right={
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Lock className="size-3.5" /> só leitura
            </span>
          }
        />

        <main className="flex-1 px-5 sm:px-8 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-[1000px]">
            {carregando ? (
              <div className="text-sm text-muted-foreground">Carregando…</div>
            ) : !unidadeQ.data ? (
              <div className="rounded-xl border border-border bg-card p-6">
                <h1 className="font-display font-bold text-lg">Unidade não encontrada</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  <button
                    type="button"
                    className="underline underline-offset-2"
                    onClick={() => navigate({ to: "/ferramentas/patio" })}
                  >
                    Voltar para a lista
                  </button>
                </p>
              </div>
            ) : (
              <>
                <h1 className="font-display font-extrabold text-2xl tracking-tight truncate">
                  {nome}
                </h1>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  Pátio atual · {itens.reduce((a, i) => a + i.qtd, 0)} estações · lido do cadastro do
                  M4 Zelo
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <span className="rounded-lg border border-border bg-card px-3 py-1.5 text-[12px] font-semibold text-muted-foreground flex items-center gap-1.5">
                    <Lock className="size-4" />
                    Somente leitura
                  </span>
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
                      icone={Download}
                      rotulo="Exportar"
                      onClick={() => setExportarOpen(true)}
                    />
                  </div>
                  <CampoBuscaPatio
                    valor={busca}
                    onValor={setBusca}
                    className="w-full sm:ml-auto sm:w-64"
                  />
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

                <div className="mt-5" onDoubleClick={() => somenteLeitura.adicionar()}>
                  {catalogoQ.isLoading ? (
                    <div className="text-sm text-muted-foreground">Carregando catálogo…</div>
                  ) : (
                    <PatioVer
                      itens={itensFiltrados}
                      catalogo={catalogoMap}
                      fotos={fotos}
                      busca={busca}
                      onLimparBusca={() => setBusca("")}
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
                      projetoId={`unidade:${code}`}
                      projetoNome={nome}
                      data={dataMemoria}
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
