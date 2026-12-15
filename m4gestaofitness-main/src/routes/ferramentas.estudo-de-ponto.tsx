import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type ReactNode } from "react";
import { MapPin, Search, Loader2, FileDown, Pin, X, ChevronDown } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { TOOLS } from "@/lib/tools/registry";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { MapaEstudo, type CorSetor } from "@/components/tools/estudo/MapaEstudo";
import { EstudoRelatorio, type EstudoFixado, type ModoRelatorio } from "@/components/tools/estudo/EstudoRelatorio";
import { ConcorrenciaTela } from "@/components/tools/estudo/ConcorrenciaTela";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buscarEndereco, buscarLugares, concorrenciaPonto, concorrenciaRotas, estudoDePonto, lugaresNoEndereco, termometroGavioes, termometroMarcasDados, type LugarGoogle } from "@/lib/tools/estudoPonto.functions";
import { TermometroMarcasTela } from "@/components/tools/estudo/TermometroMarcasTela";
import {
  OPCOES_AREA,
  academiasUnicas,
  analisar,
  mercadoPotencial,
  polosDeFluxo,
  raioxTexto,
  regua,
  reaisCurto,
  temDadoCapital,
  foraDaGrandeSp,
  termometro as calcTermometro,
  rotuloStart,
  type Concorrencia,
  textosTicket,
  type LinhaTermometro,
  enderecoPorExtenso,
  indicadores,
  diferenca,
  INDICADOR_EM_PONTOS,
  INDICADOR_SEM_REGUA,
  type Diferenca,
  ROTULO_TIPO,
  metros,
  n,
  pct,
  reais,
  rotuloArea,
  type ClasseRenda,
  type EnderecoAchado,
  type Estudo,
  type TipoArea,
} from "@/lib/tools/estudoPonto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/ferramentas/estudo-de-ponto")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Estudo de ponto — M4 Ferramentas" },
      { name: "description", content: "População, renda, crescimento, vendas e entorno de qualquer endereço do estado de São Paulo." },
    ],
  }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: EstudoDePontoPage,
});

function EstudoDePontoPage() {
  const tool = TOOLS.estudo;
  const buscar = useServerFn(buscarEndereco);
  const estudar = useServerFn(estudoDePonto);

  const [texto, setTexto] = useState("");
  const [achados, setAchados] = useState<EnderecoAchado[] | null>(null);
  const [ponto, setPonto] = useState<EnderecoAchado | null>(null);
  const [area, setArea] = useState<{ tipo: TipoArea; valor: number }>({ tipo: "raio", valor: 1500 });
  const [cor, setCor] = useState<CorSetor>("dens");
  const [fixados, setFixados] = useState<EstudoFixado[]>([]);
  const [anexoDistrito, setAnexoDistrito] = useState(false);
  // Termômetro Gaviões: opcional; só busca os dados (internos) quando alguém pede, na tela ou no PDF interno
  const [termoNoPdf, setTermoNoPdf] = useState(false);
  const [termoNaTela, setTermoNaTela] = useState(false);
  const [concNaTela, setConcNaTela] = useState(false);
  const pegarTermo = useServerFn(termometroGavioes);
  // Termômetro de marcas (01/12/2026): também interno e sob demanda; usa o desempenho das Gaviões ao lado das parecidas
  const [marcasNaTela, setMarcasNaTela] = useState(false);
  const pegarMarcas = useServerFn(termometroMarcasDados);
  const marcas = useQuery({ queryKey: ["termometro-marcas"], queryFn: () => pegarMarcas(), enabled: marcasNaTela, staleTime: 60 * 60_000 });
  const termo = useQuery({ queryKey: ["termometro-gavioes"], queryFn: () => pegarTermo(), enabled: termoNoPdf || termoNaTela || marcasNaTela, staleTime: 60 * 60_000 });
  const fotoMapa = useRef<(() => string | null) | null>(null);
  const [relatorio, setRelatorio] = useState<{ mapa: string | null; modo: ModoRelatorio } | null>(null);

  async function imprimir(modo: ModoRelatorio) {
    // termômetro marcado: garante os dados antes de montar o PDF
    if (modo.termometro && !termo.data) await termo.refetch();
    if (modo.termometro && conc.data === undefined) await conc.refetch();
    const mapa = fotoMapa.current?.() ?? null;
    setRelatorio({ mapa, modo });
    // o Chrome usa o título da aba como nome do PDF ao salvar
    const tituloOriginal = document.title;
    if (ponto) {
      const nomes = [...fixados.map((f) => enderecoPorExtenso(f.ponto)), enderecoPorExtenso(ponto)].filter((x, i, a) => a.indexOf(x) === i);
      document.title =
        modo.tamanho === "comparacao" ? `Comparação ${nomes.join(" x ")} - M4 Estudo de ponto` : `${enderecoPorExtenso(ponto)} - M4 Estudo de ponto${modo.tamanho === "resumo" ? " (resumo)" : ""}`;
    }
    const limpar = () => {
      document.title = tituloOriginal;
      setRelatorio(null);
      window.removeEventListener("afterprint", limpar);
    };
    window.addEventListener("afterprint", limpar);
    // dois quadros para o portal montar e a imagem decodificar antes do diálogo de impressão
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => window.print(), 150)));
  }
  // «Comparar» numa unidade Gaviões parecida: estuda a região dela com a mesma área e põe lado a lado com o ponto atual
  const estudarUnidade = useMutation({
    mutationFn: async (a: LinhaTermometro) => {
      const atual = estudo.data;
      if (!atual) throw new Error("Estude um endereço primeiro");
      return { a, r: await estudar({ data: { lat: a.lat, lon: a.lon, tipo: atual.parametros.tipo, valor: atual.parametros.valor } }) };
    },
    onSuccess: ({ a, r: ru }) => {
      if (!ponto || !estudo.data) return;
      const atual = estudo.data;
      const m = a.endereco.match(/^(.*?),\s*(\d+)/);
      const pu: EnderecoAchado = {
        logradouro: `Gaviões ${a.unidade} — ${m ? m[1] : a.endereco}`, numero: m ? Number(m[2]) : 0, lat: a.lat, lon: a.lon, semelhanca: 1,
        bairro: null, distrito: null, cep: null, aproximado: false, municipio: a.municipio,
      };
      setFixados((f) => {
        const igual = (x: EstudoFixado, lat: number, lon: number) => x.ponto.lat === lat && x.ponto.lon === lon && x.r.parametros.tipo === atual.parametros.tipo && x.r.parametros.valor === atual.parametros.valor;
        let novo = f.some((x) => igual(x, ponto.lat, ponto.lon)) ? f : [...f, { ponto, r: atual, mapa: fotoMapa.current?.() ?? null }];
        if (!novo.some((x) => igual(x, a.lat, a.lon))) novo = [...novo, { ponto: pu, r: ru, mapa: null }];
        return novo.slice(-4);
      });
    },
  });
  function fixar() {
    if (!ponto || !estudo.data) return;
    const r = estudo.data;
    setFixados((f) => {
      const ja = f.some((x) => x.ponto.lat === ponto.lat && x.ponto.lon === ponto.lon && x.r.parametros.tipo === r.parametros.tipo && x.r.parametros.valor === r.parametros.valor);
      return ja ? f : [...f, { ponto, r, mapa: fotoMapa.current?.() ?? null }].slice(-4);
    });
  }

  const porNome = useServerFn(buscarLugares);
  const [lugares, setLugares] = useState<LugarGoogle[] | null>(null);
  const busca = useMutation({
    mutationFn: async (t: string) => {
      // endereço (cadastro da Prefeitura) e nome de lugar (Google, se a chave existir) ao mesmo tempo;
      // a busca por nome falhar não derruba a de endereço
      const [enderecos, nomes] = await Promise.all([buscar({ data: { texto: t } }), porNome({ data: { texto: t } }).catch(() => null)]);
      // lugar sem endereço do cadastro a até 120 m (fora do estado, ou área sem número no CNEFE): aparece, mas não abre o estudo
      return { enderecos, nomes: nomes ?? [] };
    },
    onSuccess: ({ enderecos, nomes }) => {
      setAchados(enderecos);
      setLugares(nomes.length ? nomes : null);
      if (enderecos.length === 1 && !nomes.some((l) => l.endereco)) escolher(enderecos[0]);
    },
  });
  const estudo = useMutation({
    mutationFn: (p: { lat: number; lon: number; tipo: TipoArea; valor: number }) => estudar({ data: p }),
  });
  const pegarConc = useServerFn(concorrenciaPonto);
  const raioConc = estudo.data?.parametros.tipo === "raio" ? estudo.data.parametros.valor : 1500;
  const conc = useQuery({
    // «v2» = com os pontos do mapa. O cache das consultas fica no IndexedDB por 24 h e NÃO vira a cada deploy
    // (VITE_BUILD_ID não existe): sem trocar a chave, quem abriu antes recebe a resposta velha, sem «pontos».
    queryKey: ["concorrencia", "v2", ponto?.lat, ponto?.lon, raioConc],
    queryFn: () => pegarConc({ data: { lat: ponto!.lat, lon: ponto!.lon, raio: raioConc } }),
    enabled: !!ponto && (termoNoPdf || termoNaTela || concNaTela), staleTime: 60 * 60_000, retry: false,
  });

  // como chegar: só quando a tela de concorrência está aberta (é a parte mais pesada: caminho pelas ruas até cada academia)
  const pegarRotas = useServerFn(concorrenciaRotas);
  const rotas = useQuery({
    queryKey: ["concorrencia-rotas", ponto?.lat, ponto?.lon, raioConc],
    queryFn: () => pegarRotas({ data: { lat: ponto!.lat, lon: ponto!.lon, raio: raioConc } }),
    enabled: !!ponto && concNaTela, staleTime: 60 * 60_000, retry: false,
  });

  function escolher(e: EnderecoAchado, a = area) {
    setPonto(e);
    setAchados(null);
    setLugares(null);
    estudo.mutate({ lat: e.lat, lon: e.lon, tipo: a.tipo, valor: a.valor });
  }
  function trocarArea(a: { tipo: TipoArea; valor: number }) {
    setArea(a);
    if (ponto) estudo.mutate({ lat: ponto.lat, lon: ponto.lon, tipo: a.tipo, valor: a.valor });
  }

  const r = estudo.data;
  const nEnderecos = ponto && fixados.length ? new Set([...fixados.map((f) => `${f.ponto.lat},${f.ponto.lon}`), `${ponto.lat},${ponto.lon}`]).size : 0;
  function exemplo(t: string) {
    setTexto(t);
    busca.mutate(t);
  }

  return (
    <div className="m4-marca m4-tema min-h-screen bg-background text-foreground flex flex-col">
      <ToolHeader toolName={tool.name} backTo="/ferramentas" backLabel="Ferramentas" />
      <main className="flex-1 px-5 sm:px-8 py-8">
        <div className="mx-auto max-w-[1000px] flex flex-col gap-6">
          <form
            className="flex gap-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (texto.trim().length >= 3) busca.mutate(texto.trim());
            }}
          >
            <Input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Endereço no estado de SP ou nome do lugar — ex.: Rua Ibitirama, 1951 · av general carneiro 2218 sorocaba"
              aria-label="Endereço"
              className="h-11 bg-card text-[15px] focus-visible:outline-none! focus-visible:ring-0 focus-visible:border-foreground"
            />
            <Button type="submit" disabled={busca.isPending}>
              {busca.isPending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              Buscar
            </Button>
          </form>

          {busca.error ? <Aviso>{(busca.error as Error).message}</Aviso> : null}
          {achados && achados.length === 0 && !lugares?.length ? <Aviso>Nenhum endereço ou lugar parecido no estado de São Paulo.</Aviso> : null}
          <div className="flex flex-col gap-6 empty:hidden">
          {lugares?.length ? (
            // texto que termina em número é endereço: os lugares do Google (lojas da rua) vão para depois dos endereços
            <div className={`flex flex-col gap-1 ${/\d\s*$/.test(texto.trim()) ? "order-last" : ""}`}>
              <p className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground">Lugares com esse nome <span className="normal-case tracking-normal">· Google</span></p>
              {lugares.map((l, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={!l.endereco}
                  onClick={() => l.endereco && escolher(l.endereco)}
                  className="w-full text-left rounded-lg border border-border bg-card/60 enabled:hover:bg-card disabled:opacity-70 disabled:cursor-not-allowed px-4 py-2.5 text-sm flex items-center gap-2"
                >
                  <MapPin className={`size-4 shrink-0 ${l.endereco ? "text-[#3f9b52]" : "text-muted-foreground"}`} />
                  <span className="min-w-0">
                    <span className="block font-semibold">{l.nome}{l.tipo ? <span className="font-normal text-muted-foreground"> · {l.tipo}</span> : null}</span>
                    <span className="block text-[12px] text-muted-foreground">{l.endereco_google ?? ""}</span>
                    {l.endereco ? null : (
                      <span className="block text-[12px] text-warning mt-0.5">Sem endereço do cadastro a até 120 m deste lugar (o estudo cobre o estado de São Paulo) — busque pela rua, número e cidade.</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {achados && (achados.length > 1 || (achados.length === 1 && lugares?.length)) ? (
            <ul className="flex flex-col gap-1">
              {lugares?.length ? <li className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground">Endereços</li> : null}
              {achados.map((a) => (
                <li key={`${a.logradouro}-${a.numero}`}>
                  <button
                    type="button"
                    onClick={() => escolher(a)}
                    className="w-full text-left rounded-lg border border-border bg-card/60 hover:bg-card px-4 py-2.5 text-sm flex items-center gap-2"
                  >
                    <MapPin className="size-4 text-muted-foreground shrink-0" />
                    <span className="min-w-0">
                      <span className="block">{a.logradouro}, {a.numero}</span>
                      <span className="block text-[12px] text-muted-foreground">{deOnde(a)}</span>
                      {achados.indexOf(a) < 3 ? <TambemAqui lat={a.lat} lon={a.lon} /> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          </div>

          {ponto ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm mr-2">
                <span className="font-semibold"><MapPin className="inline size-4 -mt-0.5" /> {ponto.logradouro}, {ponto.numero}</span>
                <span className="block text-[12px] text-muted-foreground ml-5">{deOnde(ponto)}</span>
              </span>
              {OPCOES_AREA.map((o) => {
                const ativo = o.tipo === area.tipo && o.valor === area.valor;
                // a pé e de carro usam a malha de ruas (pgRouting), que por enquanto só existe na Grande SP
                const semRuas = o.tipo !== "raio" && !!r && foraDaGrandeSp(r);
                return (
                  <button
                    key={o.rotulo}
                    type="button"
                    disabled={semRuas}
                    title={semRuas ? "A pé e de carro ainda só na Grande São Paulo" : undefined}
                    onClick={() => trocarArea(o)}
                    className={`rounded-full px-3 py-1 text-[12px] border disabled:opacity-40 disabled:cursor-not-allowed ${ativo ? "bg-foreground text-background border-foreground" : "border-border enabled:hover:bg-accent"}`}
                  >
                    {o.rotulo}
                  </button>
                );
              })}
            </div>
          ) : null}

          {estudo.isPending ? <div className="text-sm text-muted-foreground">Calculando…</div> : null}
          {estudo.error ? <Aviso>{(estudo.error as Error).message}</Aviso> : null}
          {r && ponto && !estudo.isPending ? (
            <div className="flex flex-wrap gap-2 -mt-2">
              <Button size="sm" variant="outline" onClick={fixar}>
                <Pin className="size-4" />
                Fixar para comparar
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm">
                    <FileDown className="size-4" />
                    Relatório PDF
                    <ChevronDown className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72">
                  <DropdownMenuLabel>Interno (M4)</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => imprimir({ publico: "interno", tamanho: "completo", anexoDistrito, termometro: termoNoPdf })}>
                    Completo — com método e fontes
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => imprimir({ publico: "interno", tamanho: "resumo" })}>Resumo</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Para cliente — sem método nem fontes detalhadas</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => imprimir({ publico: "cliente", tamanho: "completo", anexoDistrito })}>Completo</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => imprimir({ publico: "cliente", tamanho: "resumo" })}>Resumo</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    checked={anexoDistrito}
                    onCheckedChange={(v) => setAnexoDistrito(v === true)}
                    onSelect={(e) => e.preventDefault()}
                    disabled={!r.distrito}
                  >
                    <span>
                      Anexo: área × distrito
                      <span className="block text-[11px] text-muted-foreground">complementar, no fim do relatório completo</span>
                    </span>
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={termoNoPdf}
                    onCheckedChange={(v) => setTermoNoPdf(v === true)}
                    onSelect={(e) => e.preventDefault()}
                  >
                    <span>
                      Termômetro Gaviões
                      <span className="block text-[11px] text-muted-foreground">opcional · só no relatório interno completo</span>
                    </span>
                  </DropdownMenuCheckboxItem>
                  {/* a comparação só aparece quando há pelo menos 2 endereços diferentes para comparar */}
                  {nEnderecos >= 2 ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Comparação de pontos ({nEnderecos} endereços)</DropdownMenuLabel>
                      <DropdownMenuItem onSelect={() => imprimir({ publico: "interno", tamanho: "comparacao" })}>Interno</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => imprimir({ publico: "cliente", tamanho: "comparacao" })}>Para cliente</DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="text-[12px] text-muted-foreground self-center">
                Fixe este endereço e estude outros para ver lado a lado (até 4). O relatório inclui a comparação.
              </span>
            </div>
          ) : null}
          {fixados.length ? (
            <Comparacao
              colunas={[...fixados, ...(r && ponto && !fixados.some((f) => f.r === r) ? [{ ponto, r }] : [])]}
              atual={r ?? null}
              remover={(i) => setFixados((f) => f.filter((_, j) => j !== i))}
              encerrar={() => setFixados([])}
            />
          ) : null}
          {r && !estudo.isPending ? (
            <>
            <TermometroTela r={r} aberto={termoNaTela} abrir={setTermoNaTela} linhas={termo.data ?? null} carregando={termo.isFetching} erro={termo.error as Error | null} concorrencia={conc.data ?? null} verConcorrencia={() => setConcNaTela(true)} comparar={(a) => estudarUnidade.mutate(a)} comparando={estudarUnidade.isPending ? (estudarUnidade.variables?.unidade ?? null) : null} erroComparar={estudarUnidade.error as Error | null} naComparacao={(a) => fixados.some((f) => f.ponto.lat === a.lat && f.ponto.lon === a.lon)} />
            <TermometroMarcasTela r={r} aberto={marcasNaTela} abrir={setMarcasNaTela} dados={marcas.data ?? null} carregando={marcas.isFetching} erro={marcas.error as Error | null} gavioes={termo.data ?? null} />
            </>
          ) : null}
          {r && ponto && !estudo.isPending ? (
            <ConcorrenciaTela c={conc.data ?? null} lat={ponto.lat} lon={ponto.lon} aberto={concNaTela} abrir={setConcNaTela} carregando={conc.isFetching} erro={conc.error as Error | null} rotas={rotas.data ?? null} carregandoRotas={rotas.isFetching} />
          ) : null}
          {r && !estudo.isPending ? <Resultado r={r} cor={cor} setCor={setCor} aoMapa={(f) => (fotoMapa.current = f)} /> : null}
          {relatorio && r && ponto ? <EstudoRelatorio ponto={ponto} r={r} mapa={relatorio.mapa} fixados={fixados} modo={relatorio.modo} termometro={termo.data ?? null} concorrencia={conc.data ?? null} /> : null}
          {!ponto && !busca.isPending && !achados?.length ? <Inicio exemplo={exemplo} /> : null}
        </div>
      </main>
    </div>
  );
}

/** Termômetro Gaviões na tela — fechado por padrão; abre com um clique. Dado interno: unidades reais da rede. */
function TermometroTela({ r, aberto, abrir, linhas, carregando, erro, concorrencia, verConcorrencia, comparar, comparando, erroComparar, naComparacao }: {
  r: Estudo; aberto: boolean; abrir: (v: boolean) => void; linhas: LinhaTermometro[] | null; carregando: boolean; erro: Error | null; concorrencia: Concorrencia | null; verConcorrencia: () => void;
  comparar: (a: LinhaTermometro) => void; comparando: string | null; erroComparar: Error | null; naComparacao: (a: LinhaTermometro) => boolean;
}) {
  const [verMais, setVerMais] = useState(false);
  if (!aberto) {
    return (
      <div className="-mt-2">
        <Button size="sm" variant="outline" onClick={() => abrir(true)}>Termômetro Gaviões (interno)</Button>
      </div>
    );
  }
  const t = linhas ? calcTermometro(r, linhas) : null;
  const tk = t ? textosTicket(t) : null;
  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-[15px]">Termômetro Gaviões <span className="text-muted-foreground font-normal text-[12px]">· interno</span></h2>
          <p className="text-[12px] text-muted-foreground">Onde este ponto ficaria na rede: a faixa das unidades da Grande SP, as Gaviões vizinhas e as de região parecida. Referência, não previsão.</p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => abrir(false)}>Fechar</Button>
      </div>
      {erro ? <Aviso>{erro.message}</Aviso> : carregando && !t ? <p className="text-sm text-muted-foreground mt-2">Carregando…</p> : t && tk ? (
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <Linha k={`Check-ins de agregadores/mês — ${t.n} unidades (${t.periodo})`} v={`${n(t.faixa.checkins[0])} a ${n(t.faixa.checkins[2])} · metade abaixo de ${n(t.faixa.checkins[1])}`} />
            {t.faixa.ativos ? <Linha k={`Alunos ativos — ${t.nAtivos} unidades com o dado`} v={`${n(t.faixa.ativos[0])} a ${n(t.faixa.ativos[2])} · metade abaixo de ${n(t.faixa.ativos[1])}`} /> : null}
            {tk.faixa ? <Linha k={tk.faixa[0]} v={tk.faixa[1]} /> : null}
            {tk.ref ? <Linha k={tk.ref[0]} v={tk.ref[1]} /> : null}
          </div>
          <div>
            <p className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground mb-1">Gaviões a até 5 km</p>
            {t.proximas.length ? t.proximas.map((a) => (
              <Linha key={a.unidade} k={`${a.unidade} · ${metros(a.distanciaKm * 1000)}`} v={`${n(a.checkins)} check-ins${a.ativos != null ? ` · ${n(a.ativos)} ativos` : ""} · Start ${rotuloStart(a)}`} />
            )) : <p className="text-[13px] text-muted-foreground">Nenhuma Gaviões a até 5 km.</p>}
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <p className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground">Região mais parecida</p>
              {t.parecidas.length > 3 ? (
                <button type="button" className="text-[12px] font-medium underline underline-offset-2" onClick={() => setVerMais((v) => !v)}>
                  {verMais ? "Mostrar só as 3 mais parecidas" : `… ver mais unidades semelhantes (${t.parecidas.length - 3})`}
                </button>
              ) : null}
            </div>
            {/* 3 cartões cabem na largura; com «ver mais», a faixa rola para o lado */}
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2">
              {(verMais ? t.parecidas : t.analogos).map((a) => (
                <div key={a.unidade} className="snap-start flex-none w-[calc((100%-1.5rem)/3)] min-w-[260px] rounded-lg border border-border px-4 py-3 flex flex-col">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display font-bold">{a.unidade}</span>
                    <span className="text-[11px] text-muted-foreground">{a.semelhanca}% parecida</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{a.endereco}{a.municipio && a.municipio !== "São Paulo" ? ` · ${a.municipio}` : ""} · {metros(a.distanciaKm * 1000)}</p>
                  <Linha k="Check-ins de agregadores/mês" v={n(a.checkins)} />
                  <Linha k="Alunos ativos" v={n(a.ativos)} />
                  <Linha k="Start mensal (ticket)" v={rotuloStart(a)} />
                  {a.perfil.wellhub || a.perfil.totalpass ? <Linha k="Plano mínimo" v={`Wellhub ${a.perfil.wellhub ?? "—"} · TotalPass ${a.perfil.totalpass ?? "não informado"}`} /> : null}
                  <div className="mt-auto pt-2">
                    {naComparacao(a) ? (
                      <span className="text-[12px] text-muted-foreground">Na comparação ↑</span>
                    ) : (
                      <Button size="sm" variant="outline" disabled={comparando != null} onClick={() => comparar(a)}>
                        {comparando === a.unidade ? <Loader2 className="size-4 animate-spin" /> : <Pin className="size-4" />}
                        Comparar com este ponto
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {erroComparar ? <Aviso>{erroComparar.message}</Aviso> : null}
          </div>
          {concorrencia ? (
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
              <span className="text-muted-foreground">
                Concorrência a até {metros(concorrencia.raio)}: {n(concorrencia.n)} unidades de rede · {n(concorrencia.independentes?.n ?? 0)} outras com TotalPass
              </span>
              <button type="button" className="text-[12px] font-medium underline underline-offset-2" onClick={verConcorrencia}>Ver concorrência ↓</button>
            </div>
          ) : null}
          <p className="text-[11px] text-muted-foreground">
            {t.comparavel ? "" : "As unidades foram medidas com raio de 1,5 km; esta área é outra, então a semelhança é aproximada. "}
            Rede Gaviões da Grande SP (site oficial): check-ins do ranking de agregadores de {t.periodo} (Gympass + TotalPass somados); ativos só das unidades
            da regional Rodrigo Alaminos. Nas {t.n} unidades, o perfil da região NÃO acompanhou os check-ins (correlação ≈ 0) — região parecida não garante
            resultado parecido. Já o ticket (Start Recorrente Mensal da página de matrícula{tk.data ? `, lido em ${tk.data}` : ""}) acompanha a renda
            per capita (r = 0,43) e os check-ins (r = 0,36); o Plus vale em todas as unidades e fica fora. Para incluir no PDF interno, marque
            «Termômetro Gaviões» no menu do relatório.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Resultado({ r, cor, setCor, aoMapa }: { r: Estudo; cor: CorSetor; setCor: (c: CorSetor) => void; aoMapa: (f: () => string | null) => void }) {
  const c = r.censo;
  const v = r.vendas_12m;
  const nv = r.novos_pos_censo;
  const prox = (r.entorno.mais_proximos ?? []).filter((p) => p.rk === 1 && p.tipo !== "his_hmp_alvara");
  const area = rotuloArea(r.parametros.tipo, r.parametros.valor);

  return (
    <>
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Numero rotulo="Moradores hoje" valor={n(r.populacao_atual)} nota={temDadoCapital(r) ? `Censo ${n(c.pessoas)} + ${n(nv.moradores)} em prédios novos` : "Censo 2022 (prédios novos só na capital)"} />
        <Numero rotulo="Densidade" valor={`${n(r.densidade_atual_km2)}/km²`} nota={`${r.area_km2.toLocaleString("pt-BR")} km² · ${area}`} />
        <Numero rotulo="Renda per capita" valor={reais(r.renda_corrigida?.renda_pc_media ?? c.renda_pc_media)} nota={r.renda_corrigida ? `por morador, IPCA até ${mesAno(r.renda_corrigida.ate)} · Censo: ${reais(c.renda_pc_media)}` : "média por morador · Censo 2022"} />
        <Numero rotulo="Renda domiciliar" valor={reais(r.renda_corrigida?.renda_dom_media ?? c.renda_dom_media)} nota={r.renda_corrigida ? `por domicílio, IPCA até ${mesAno(r.renda_corrigida.ate)} · Censo: ${reais(c.renda_dom_media)}` : "média por domicílio · Censo 2022"} />
        <Numero
          rotulo="Academias na área"
          valor={n(academiasUnicas(r).length)}
          nota={academiasUnicas(r)[0] ? `CNPJ ativo de condicionamento físico · ${academiasUnicas(r)[0].d < 25 ? "há uma no próprio endereço" : `a mais perto a ${metros(academiasUnicas(r)[0].d)}`}` : "CNPJ ativo de condicionamento físico"}
        />
      </section>

      {r.cobertura && foraDaGrandeSp(r) ? (
        <Aviso>
          Endereço em <strong>{r.cobertura.municipio}</strong>, fora da Grande SP: moradores, renda, classes, empresas, empregos, polos e mercado potencial
          estão completos; a pé e de carro, ônibus, prédios novos, vendas de imóveis e zoneamento ainda não existem aqui. A comparação é com a média do
          estado de SP fora da Grande SP.
        </Aviso>
      ) : r.cobertura && !r.cobertura.capital ? (
        <Aviso>
          Endereço em <strong>{r.cobertura.municipio}</strong>, fora da capital: moradores, renda, empresas, empregos e mercado potencial estão completos;
          prédios novos, vendas de imóveis, ônibus e zoneamento são da Prefeitura de São Paulo e não existem aqui. A comparação é com a média da Grande SP.
        </Aviso>
      ) : r.cobertura && (r.cobertura.pct_pop_capital ?? 100) < 95 ? (
        <Aviso>{100 - (r.cobertura.pct_pop_capital ?? 100)}% dos moradores da área ficam fora da capital: imóveis, prédios novos e ônibus contam só a parte da capital.</Aviso>
      ) : null}
      <DestaquesTela r={r} />
      <PolosTela r={r} />

      <section>
        <div className="flex items-center justify-between mb-2">
          <Titulo>Mapa</Titulo>
          <div className="flex gap-1 text-[12px]">
            {(["dens", "renda"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCor(k)}
                className={`rounded-full px-3 py-1 border ${cor === k ? "bg-foreground text-background border-foreground" : "border-border"}`}
              >
                {k === "dens" ? "Densidade" : "Renda"}
              </button>
            ))}
          </div>
        </div>
        <MapaEstudo estudo={r} cor={cor} aoPronto={aoMapa} />
      </section>

      <div className="columns-1 md:columns-2 gap-6 [&>*]:break-inside-avoid [&>*]:mb-6">
        <Bloco titulo="Idade e sexo" nota="Censo 2022">
          <div className="flex gap-4 text-[11px] text-muted-foreground mb-1">
            <span><span className="inline-block size-2.5 rounded-sm bg-[#0F2E3D] mr-1 align-middle" />Homens</span>
            <span><span className="inline-block size-2.5 rounded-sm bg-[#90D67C] mr-1 align-middle" />Mulheres</span>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={c.idade ?? []} layout="vertical" margin={{ left: 8, right: 8 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="faixa" width={48} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(x: number) => n(x)} />
              <Bar dataKey="homens" stackId="s" fill="#0F2E3D" name="Homens" />
              <Bar dataKey="mulheres" stackId="s" fill="#90D67C" name="Mulheres" />
            </BarChart>
          </ResponsiveContainer>
          <Linha k="Homens / mulheres" v={`${n(c.homens)} / ${n(c.mulheres)}`} />
          <Linha k="15 a 59 anos — público principal de academia" v={`${n(somaFaixas(c, FAIXAS_15_59))} · ${pct(somaFaixas(c, FAIXAS_15_59), c.pessoas)}`} />
          <Linha k="20 a 39 anos" v={`${n(somaFaixas(c, ["20-24", "25-29", "30-39"]))} · ${pct(somaFaixas(c, ["20-24", "25-29", "30-39"]), c.pessoas)}`} />
          <Linha k="60 anos ou mais" v={`${n(somaFaixas(c, ["60-69", "70+"]))} · ${pct(somaFaixas(c, ["60-69", "70+"]), c.pessoas)}`} />
          <Linha k="Idade mediana (aprox.)" v={idadeMediana(c)} />
        </Bloco>

        <Bloco titulo="Renda" nota="moradores pela renda média do responsável do setor, em salários mínimos de 2022">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={(c.renda_faixas ?? []).filter((f) => f.faixa !== "não divulgada")} margin={{ left: 8, right: 8 }}>
              <XAxis dataKey="faixa" tick={{ fontSize: 10 }} />
              <YAxis hide />
              <Tooltip formatter={(x: number) => n(x)} />
              <Bar dataKey="pessoas" fill="#e8954a" name="Moradores" />
            </BarChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 text-[13px] py-1 border-b border-border/50">
            <span className="text-muted-foreground text-[11px]">mensal</span>
            <span className="text-muted-foreground text-[11px] text-right">Censo (jul/2022)</span>
            <span className="text-muted-foreground text-[11px] text-right">{r.renda_corrigida ? `IPCA até ${mesAno(r.renda_corrigida.ate)}` : "corrigida"}</span>
            {(
              [
                ["Per capita — média", c.renda_pc_media, r.renda_corrigida?.renda_pc_media],
                ["Per capita — mediana", c.renda_pc_mediana, r.renda_corrigida?.renda_pc_mediana],
                ["Domiciliar — média", c.renda_dom_media, r.renda_corrigida?.renda_dom_media],
                ["Do responsável — média", c.renda_media_resp, r.renda_corrigida?.renda_media_resp],
              ] as [string, number | null, number | null | undefined][]
            ).map(([k, a, b]) => (
              <div key={k} className="contents">
                <span className="text-muted-foreground py-0.5">{k}</span>
                <span className="text-right py-0.5">{reais(a)}</span>
                <span className="text-right py-0.5 font-medium">{reais(b)}</span>
              </div>
            ))}
          </div>
          {(c.areas_ponderacao ?? []).length ? (
            <details className="mt-1 text-[13px]">
              <summary className="cursor-pointer text-muted-foreground py-1">
                Renda per capita por área de ponderação ({(c.areas_ponderacao ?? []).length}) — média / mediana, Censo
              </summary>
              {(c.areas_ponderacao ?? []).map((a) => (
                <Linha key={a.codigo} k={a.nome} v={`${reais(a.renda_pc_media)} / ${reais(a.renda_pc_mediana)}`} />
              ))}
            </details>
          ) : null}
          {c.pessoas_sem_renda_divulgada ? <Linha k="Em setor sem renda divulgada (sigilo)" v={n(c.pessoas_sem_renda_divulgada)} /> : null}
          <p className="text-[11px] text-muted-foreground mt-2">
            Per capita: soma da renda de todos os moradores ÷ moradores, da amostra do Censo por área de ponderação (pedaços de bairro),
            pesada pelos moradores de cada setor dentro da área. Domiciliar: per capita × moradores por domicílio ocupado do setor.
            Corrigida: só inflação (IPCA {r.renda_corrigida ? `×${r.renda_corrigida.fator.toLocaleString("pt-BR")}` : ""}) — não supõe ganho real.
            As faixas acima usam a renda do responsável, que sai por setor.
          </p>
        </Bloco>

        <Bloco titulo="Classes de renda" nota="domicílios por renda domiciliar mensal — estimativa a partir do Censo 2022">
          <Termometro titulo="Faixas dos relatórios DS/Geofusion (renda corrigida até hoje)" classes={r.classes?.ds ?? null} />
          <Termometro titulo="Régua do IBGE em salários mínimos (2022)" classes={r.classes?.sm ?? null} />
          <p className="text-[11px] text-muted-foreground mt-2">
            Estimativa: para cada setor, o Censo dá a média e a mediana da renda do responsável; supondo a curva usual de renda
            (log-normal), conta-se a fração de domicílios em cada faixa. Conferida com o IBGE para a cidade de SP: acerta por 0 a 2,5
            pontos acima de ½ salário mínimo per capita e subestima uns 6 pontos os mais pobres (quem não tem renda fica fora da média do Censo).
          </p>
        </Bloco>

        <Bloco titulo="Moradias" nota="Censo 2022 + IPTU 2026">
          <Linha k="Domicílios" v={n(c.domicilios)} />
          <Linha k="Ocupados" v={`${n(c.dom_ocupados)} · vagos ${pct(c.dom_vagos, c.domicilios)}`} />
          <Linha k="Apartamento / casa" v={`${pct(c.dom_apto, (c.dom_apto ?? 0) + (c.dom_casa ?? 0) + (c.dom_casa_vila ?? 0))} / ${pct((c.dom_casa ?? 0) + (c.dom_casa_vila ?? 0), (c.dom_apto ?? 0) + (c.dom_casa ?? 0) + (c.dom_casa_vila ?? 0))}`} />
          <Linha k="Padrão construtivo das moradias (IPTU: A = mais simples … F = mais alto)" v={padroes(r.imoveis.unid_res_por_padrao)} />
          <Linha k="Valor do m² de terreno (IPTU, mediana)" v={reais(r.imoveis.vm2_terreno_mediana)} />
          <Linha k="Lotes com terreno vago" v={n(r.imoveis.lotes_terreno_vago)} />
        </Bloco>

        <MercadoTela r={r} />



        {temDadoCapital(r) && r.onibus ? (
          <Bloco titulo="Ônibus que passam perto" nota="GTFS SPTrans, dia útil — linhas a até 300 m, cada linha contada uma vez por hora">
            <Linha k="Ônibus por hora no pico da manhã (6h–9h)" v={`${n(r.onibus.pico_manha)} · média da cidade ${n(r.referencia?.onibus_pico)}`} />
            <Linha k="Ônibus por hora entre 18h e 20h" v={n(r.onibus.noite)} />
            <Linha k="Linhas diferentes / paradas" v={`${n(r.onibus.linhas)} / ${n(r.onibus.paradas)}`} />
            {r.onibus.por_hora ? (
              <div className="mt-2">
                <div className="flex items-end gap-[2px] h-16 border-b border-border">
                  {r.onibus.por_hora.map((x, h) => (
                    <div key={h} title={`${h}h: ${x} ônibus`} className={(h >= 6 && h <= 8) || (h >= 18 && h <= 19) ? "bg-[#3f9b52]" : "bg-muted-foreground/30"}
                      style={{ flex: 1, height: `${Math.max(3, (100 * x) / Math.max(1, ...(r.onibus?.por_hora ?? [1])))}%` }} />
                  ))}
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
              </div>
            ) : null}
          </Bloco>
        ) : null}

        <Bloco titulo="Crescimento" nota="prédios entregues depois do Censo e os que vêm aí">
          {temDadoCapital(r) ? null : <Aviso>Sem dado fora da capital: prédios, vendas e projetos vêm da Prefeitura de São Paulo.</Aviso>}
          <Linha k="Unidades novas no IPTU (2023+ e metade de 2022)" v={n(nv.unid)} />
          <Linha k="Moradores estimados nelas" v={n(nv.moradores)} />
          <Linha k="Vendas na planta em 12 meses (ITBI)" v={`${n(v.vendas_em_terreno)} em ${n(v.lotes_vendidos_em_terreno)} lotes`} />
          <Linha k="HIS/HMP com alvará de 2024 a 2026" v={`${n(r.entorno.his_hmp?.unidades)} unidades`} />
          {r.entorno.projetos ? (
            <>
              <Linha k="Projetos de mercado com pedido de alvará desde 2024 (sem habite-se)" v={`${n(r.entorno.projetos.mercado.projetos)} · ${n(r.entorno.projetos.mercado.unidades)} unidades`} />
              <Linha k="Projetos de HIS/HMP com pedido de alvará desde 2024" v={`${n(r.entorno.projetos.his.projetos)} · ${n(r.entorno.projetos.his.unidades)} unidades`} />
            </>
          ) : null}
          <Linha k="Unidades residenciais por ano de construção" v={porAno(nv.por_ano)} />
        </Bloco>

        <Bloco titulo="Vendas de imóveis" nota={`ITBI, compra e venda, ${v.desde ?? "—"} a ${v.ate ?? "—"}`}>
          <Linha k="Vendas" v={n(v.vendas)} />
          <Linha k={`Preço típico de um apartamento vendido aqui (${n(v.vendas_apto)} vendas)`} v={reais(v.apto_valor_mediano)} />
          <Linha k="Preço típico do m² de apartamento*" v={reais(v.apto_m2_mediano)} />
          <Linha k={`Preço típico de uma casa vendida aqui (${n(v.vendas_casa)} vendas)`} v={reais(v.casa_valor_mediano)} />
          <p className="text-[11px] text-muted-foreground mt-2">
            «Típico» = mediana: metade das vendas dos últimos 12 meses saiu por menos que isso, metade por mais. Mostra o padrão de quem
            mora e compra na região. * O m² usa a área construída do IPTU, que inclui a fração da área comum — por isso fica abaixo do m² de anúncio.
          </p>
        </Bloco>

        <Bloco titulo="Entorno" nota="GeoSampa — distância em linha reta do endereço">
          <Linha k="Zona (Lei 18.177/24)" v={temDadoCapital(r) ? r.entorno.zona_do_endereco ?? "—" : "sem dado (só capital)"} />
          {prox.map((p) => (
            <Linha key={p.tipo + p.categoria} k={`${ROTULO_TIPO[p.tipo] ?? p.tipo}${p.categoria === "transporte_projetado" ? " (projetado)" : ""}`} v={`${p.nome ?? "—"} · ${metros(p.d)}${p.detalhe?.entradas_du ? ` · ${n(Number(p.detalhe.entradas_du))} entradas/dia útil` : ""}`} />
          ))}
          {temDadoCapital(r) ? (
            <>
              <Linha k="Pontos de ônibus na área" v={n(r.entorno.contagem?.["transporte.ponto_onibus"] ?? 0)} />
              <Linha k="Favelas na área" v={`${n(r.entorno.favelas?.quantidade ?? 0)} (${n(r.entorno.favelas?.domicilios)} domicílios)`} />
            </>
          ) : <Linha k="Pontos de ônibus, escolas, parques, feiras, favelas, zona" v="sem dado (só capital)" />}
        </Bloco>
        <Bloco titulo="Empresas e empregos" nota="RAIS 2025 (empregos formais, sem identificação) e CNPJ da Receita (ativos, sem MEI)">
          <Linha k="Empregos formais na área" v={n(r.empregos.rais.empregos)} />
          <Linha k="Em empresas com 50+ funcionários" v={`${n(r.empregos.rais.em_50mais)} (${n(r.empregos.rais.estab_50mais)} estabelecimentos)`} />
          <Linha k="Em empresas com 250+ funcionários" v={n(r.empregos.rais.em_250mais)} />
          <Linha k="Empregos por morador" v={r.populacao_atual ? (r.empregos.rais.empregos / r.populacao_atual).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "—"} />
          {(r.empregos.rais.por_setor ?? []).slice(0, 5).map((s) => (
            <Linha key={s.setor} k={s.setor} v={n(s.empregos)} />
          ))}
          <Linha k="Empresas ativas (CNPJ)" v={`${n(r.empregos.cnpj?.ativos)} · ${n(r.empregos.cnpj?.grandes)} de porte grande`} />
          <div className="text-[11px] text-muted-foreground mt-2">Sedes de empresas grandes</div>
          {(r.empregos.cnpj?.maiores ?? []).slice(0, 8).map((m, i) => (
            <Linha key={`s-${i}`} k={`${m.nome ?? "—"}${m.cnae_descricao ? ` · ${m.cnae_descricao}` : ""}`} v={metros(m.d)} />
          ))}
          <div className="text-[11px] text-muted-foreground mt-2">Filiais de empresas grandes</div>
          {(r.empregos.cnpj?.filiais_de_grandes ?? []).slice(0, 8).map((m, i) => (
            <Linha key={`f-${i}`} k={`${m.nome ?? "—"}${m.cnae_descricao ? ` · ${m.cnae_descricao}` : ""}`} v={metros(m.d)} />
          ))}
          <p className="text-[11px] text-muted-foreground mt-2">
            Quem oferece Wellhub ou TotalPass não é público. Empregos em empresas maiores são o público típico desses benefícios.
            A RAIS registra o emprego no endereço do estabelecimento — sedes concentram funcionários que trabalham em outros lugares.
          </p>
        </Bloco>

        <Bloco titulo="Academias registradas" nota="CNPJ ativo com CNAE 9313-1/00 (condicionamento físico) — inclui estúdios e personal">
          {academiasUnicas(r).length === 0 ? <Linha k="Nenhuma na área" v="" /> : null}
          {academiasUnicas(r).slice(0, 25).map((a, i) => (
            <Linha
              key={i}
              k={`${a.nome ?? "(sem nome fantasia)"}${a.abertura ? ` · desde ${a.abertura.slice(0, 4)}` : ""}`}
              v={`${a.localizado_por === "cep" ? "~" : ""}${metros(a.d)}`}
            />
          ))}
          <p className="text-[11px] text-muted-foreground mt-2">~ = localizada pelo centro do CEP, não pelo número.</p>
        </Bloco>
      </div>

      <section className="text-[11px] text-muted-foreground leading-relaxed">
        <Titulo>Como foi calculado</Titulo>
        Setores do Censo 2022 que cruzam a borda entram pela fração das unidades residenciais do IPTU que caem dentro da área ({c.setores_borda_iptu} setores);
        sem cobertura do IPTU (favela, área informal), pela fração de área ({c.setores_borda_area}); {c.setores_inteiros} setores entram inteiros.
        Prédios novos: unidades residenciais do IPTU 2026 com construção em 2023 ou depois, mais metade das de 2022, vezes a média de moradores por domicílio do setor.
        Isócronas pela malha viária do OpenStreetMap: 4,7 km/h a pé; de carro, velocidade de trânsito urbano típico por tipo de via (sem trânsito em tempo real).
        Fontes: IBGE (Censo 2022, agregados por setor e rendimento do responsável), Prefeitura de SP (IPTU 2026, ITBI 2024–26, GeoSampa), Ministério do Trabalho (RAIS 2025), Receita Federal (CNPJ, 11/2026), © OpenStreetMap.
      </section>
    </>
  );
}

/** «Também nesse endereço: …» — estabelecimentos do Google a até 30 m (só na lista; nada disso vai para o estudo nem o PDF). */
function TambemAqui({ lat, lon }: { lat: number; lon: number }) {
  const consultar = useServerFn(lugaresNoEndereco);
  const q = useQuery({
    queryKey: ["estudo-tambem-aqui", lat, lon],
    queryFn: () => consultar({ data: { lat, lon } }),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const nomes = (q.data ?? []).map((l) => l.nome).filter(Boolean);
  if (!nomes.length) return null;
  return (
    <span className="block text-[12px] mt-0.5">
      <span className="text-muted-foreground">Também nesse endereço: </span>
      <span className="font-medium">{nomes.slice(0, 3).join(" · ")}</span>
      <span className="text-muted-foreground"> · Google</span>
    </span>
  );
}

function MercadoTela({ r }: { r: Estudo }) {
  const mp = mercadoPotencial(r);
  if (mp.gastoMes == null && mp.ativos == null) return null;
  return (
    <Bloco titulo="Mercado potencial" nota="estimativa: POF 2017-18 (recreação e esportes) × renda da área; Vigitel 2023 × idade da área">
      <Linha k="Gasto das famílias da área com recreação e esportes, por mês" v={reaisCurto(mp.gastoMes)} />
      <Linha k="Por domicílio / por academia da área" v={`${reais(mp.porDomicilio)} / ${reaisCurto(mp.porAcademia)}`} />
      <Linha k="Adultos que já praticam atividade física no tempo livre" v={mp.ativos != null ? `≈ ${n(mp.ativos)} (${Math.round(mp.pctAtivos ?? 0)}%)` : "—"} />
      {mp.porClasse.map((x) => <Linha key={x.classe} k={`Gasto por família — classe ${x.classe} (${x.faixa})`} v={reais(x.gasto)} />)}
    </Bloco>
  );
}

/** Polos de fluxo em faixa larga, logo abaixo dos destaques: o que está na porta não pode passar despercebido. */
function PolosTela({ r }: { r: Estudo }) {
  const pf = polosDeFluxo(r);
  if (!pf) return null;
  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display font-bold text-[15px]">Polos de fluxo</h2>
        <span className="text-[12px] text-muted-foreground">
          {n(pf.porta)} na porta (até 300 m) · {n(pf.caminhavel)} caminháveis (até 800 m){pf.entradas800 ? ` · ${n(pf.entradas800)} entradas/dia no metrô` : ""}
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground mb-2">o que traz gente até a porta, a pé · ★ transporte de massa colado (o que mais acompanhou o movimento da rede Gaviões)</p>
      {pf.polos.length ? (
        <div className="flex flex-col gap-1.5">
          {pf.polos.slice(0, 12).map((x, i) => {
            const rx = raioxTexto(x);
            return (
              <div key={i} className={`rounded-lg border px-3 py-2 ${x.faixa === "porta" ? "border-foreground" : "border-border"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                  <span className={x.faixa === "porta" ? "font-medium" : ""}>{x.forte ? "★ " : ""}{x.rotulo}{x.nome !== x.rotulo ? `: ${x.nome}` : ""}</span>
                  <span className="text-[12px] text-muted-foreground">{metros(x.d)} · {x.faixa === "porta" ? "na porta" : "caminhável"}{x.entradas_du ? ` · ${n(x.entradas_du)} entradas/dia` : ""}</span>
                </div>
                {rx ? <p className={`text-[11px] mt-0.5 ${x.academiasDentro ? "text-warning" : "text-muted-foreground"}`}>{rx}</p> : null}
              </div>
            );
          })}
        </div>
      ) : <p className="text-[13px] text-muted-foreground">Nenhum polo a até 800 m.</p>}
    </section>
  );
}

function DestaquesTela({ r }: { r: Estudo }) {
  const an = analisar(r);
  if (!an.fortes.length && !an.atencao.length) return null;
  return (
    <section className="grid sm:grid-cols-2 gap-3">
      <div className="rounded-xl border border-border bg-card px-5 py-4 border-l-4 border-l-[#3f9b52]">
        <h2 className="font-display font-bold text-[15px]">Pontos fortes</h2>
        <p className="text-[11px] text-muted-foreground mb-2">comparado com a média {regua(r).curto === "cidade" ? "da cidade de São Paulo" : regua(r).da}</p>
        {an.fortes.length ? <ul className="list-disc pl-4 text-[13px] space-y-1">{an.fortes.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="text-[13px] text-muted-foreground">Nenhum indicador acima da régua da cidade.</p>}
      </div>
      <div className="rounded-xl border border-border bg-card px-5 py-4 border-l-4 border-l-[#e8954a]">
        <h2 className="font-display font-bold text-[15px]">Pontos de atenção</h2>
        <p className="text-[11px] text-muted-foreground mb-2">comparado com a média {regua(r).curto === "cidade" ? "da cidade de São Paulo" : regua(r).da}</p>
        {an.atencao.length ? <ul className="list-disc pl-4 text-[13px] space-y-1">{an.atencao.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="text-[13px] text-muted-foreground">Nenhum indicador abaixo da régua da cidade.</p>}
      </div>
    </section>
  );
}

function Comparacao({ colunas, atual, remover, encerrar }: { colunas: EstudoFixado[]; atual: Estudo | null; remover: (i: number) => void; encerrar: () => void }) {
  if (colunas.length < 2) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground">
        <Pin className="inline size-4 -mt-0.5 mr-1" />
        {colunas[0]?.ponto.logradouro}, {colunas[0]?.ponto.numero} fixado. Estude outro endereço para comparar lado a lado.
        <button type="button" className="ml-2 underline" onClick={() => remover(0)}>remover</button>
      </div>
    );
  }
  const linhas = indicadores(colunas[0].r);
  // base da diferença: o endereço em estudo agora (ou o 1º); com 2 endereços a régua fica no meio, com 3–4 vai embaixo do número
  const base = Math.max(0, colunas.findIndex((f) => f.r === atual));
  const meio = colunas.length === 2;
  const cab = (f: EstudoFixado, i: number) => (
    <th key={i} className="text-right font-semibold px-2 pb-2 align-bottom">
      <div className={`text-foreground ${f.r === atual ? "underline decoration-[#90D67C] decoration-2 underline-offset-4" : ""}`}>
        {f.ponto.logradouro}, {f.ponto.numero}
      </div>
      <div className="font-normal">{rotuloArea(f.r.parametros.tipo, f.r.parametros.valor)}</div>
      {f.r !== atual ? (
        <button type="button" className="font-normal inline-flex items-center gap-0.5 hover:text-foreground" onClick={() => remover(i)}>
          <X className="size-3" /> remover
        </button>
      ) : (
        <span className="font-normal">atual</span>
      )}
    </th>
  );
  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4 overflow-x-auto">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display font-bold text-[15px]">Comparação</h2>
        {/* encerra a comparação inteira: solta os endereços fixados e fica só o estudo atual */}
        <Button size="sm" variant="ghost" onClick={encerrar}>Encerrar comparação</Button>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3">
        os mesmos números para cada endereço — confira se a área (raio ou tempo) é a mesma ·{" "}
        {meio ? "a régua do meio cresce para o lado de quem tem mais; a % compara com o endereço atual" : "a % embaixo de cada número compara com o endereço atual"}
      </p>
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-[11px] text-muted-foreground">
            <th />
            {meio ? (
              <>
                {cab(colunas[0], 0)}
                <th className="w-[34%] px-5 pb-2 align-bottom font-normal">
                  <div className="flex justify-between"><span>← mais aqui</span><span>mais lá →</span></div>
                </th>
                {cab(colunas[1], 1)}
              </>
            ) : colunas.map(cab)}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, li) => {
            const valores = colunas.map((f) => indicadores(f.r)[li].valor);
            const max = Math.max(...valores.map((x) => x ?? -Infinity));
            const semRegua = INDICADOR_SEM_REGUA.has(l.chave);
            const dif = (i: number) => (semRegua || i === base ? null : diferenca(valores[base], valores[i], INDICADOR_EM_PONTOS.has(l.chave)));
            const celula = (f: EstudoFixado, i: number) => (
              <td key={i} className={`py-1 px-2 text-right align-top ${valores[i] === max && colunas.length > 1 && l.chave !== "acad_perto" ? "font-semibold" : ""}`}>
                {indicadores(f.r)[li].texto}
                {!meio && dif(i) ? <span className="block text-[10.5px] font-medium text-muted-foreground">{dif(i)!.igual ? "≈ " : ""}{dif(i)!.texto}</span> : null}
              </td>
            );
            return (
              <tr key={l.chave} className="border-t border-border/50">
                <td className="py-1 pr-3 text-muted-foreground">{l.rotulo}</td>
                {meio ? (
                  <>
                    {celula(colunas[0], 0)}
                    <td className="px-5"><Regua d={dif(1 - base)} direita={(valores[1] ?? -Infinity) > (valores[0] ?? -Infinity)} /></td>
                    {celula(colunas[1], 1)}
                  </>
                ) : colunas.map(celula)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Régua do meio (2 endereços): traço central, barra para o lado de quem tem mais; 50% de diferença = meia régua cheia. */
function Regua({ d, direita }: { d: Diferenca | null; direita: boolean }) {
  if (!d) return <div className="relative h-5"><span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">—</span></div>;
  const w = Math.max(3, Math.min(Math.abs(d.rel) / 0.5, 1) * 100);
  const cor = d.igual ? "bg-border" : "bg-foreground/70";
  return (
    <div className="relative h-5 grid grid-cols-2 items-center" title={`${d.texto} em relação ao endereço atual`}>
      <div className="relative h-2">{!direita ? <span className={`absolute right-0 top-0 h-2 rounded-l ${cor}`} style={{ width: `${w}%` }} /> : null}</div>
      <div className="relative h-2">{direita ? <span className={`absolute left-0 top-0 h-2 rounded-r ${cor}`} style={{ width: `${w}%` }} /> : null}</div>
      <span className="absolute left-1/2 top-0.5 bottom-0.5 w-px bg-muted-foreground/60" />
      <span className={`absolute top-1/2 -translate-y-1/2 bg-card px-1 text-[11px] font-semibold text-muted-foreground whitespace-nowrap ${direita ? "right-[calc(50%+6px)]" : "left-[calc(50%+6px)]"}`}>
        {d.igual ? "≈ " : ""}{d.texto}
      </span>
    </div>
  );
}

const COR_CLASSE: Record<string, string> = {
  "D/E": "#c9c2b4", E: "#c9c2b4", C2: "#f2c792", D: "#f2c792", C1: "#e8954a", C: "#e8954a",
  B2: "#90D67C", B1: "#3f9b52", B: "#3f9b52", "A+": "#1f5a3a", A: "#0F2E3D", "A++": "#0F2E3D",
};
function Termometro({ titulo, classes }: { titulo: string; classes: ClasseRenda[] | null }) {
  if (!classes?.length) return <Linha k={titulo} v="—" />;
  return (
    <div className="mb-3">
      <div className="text-[12px] text-muted-foreground mb-1">{titulo}</div>
      <div className="flex h-6 rounded-md overflow-hidden border border-border">
        {classes.map((c) => (
          <div key={c.classe} title={`${c.classe} · ${c.faixa} · ${c.pct.toLocaleString("pt-BR")}%`}
            style={{ width: `${c.pct}%`, background: COR_CLASSE[c.classe] ?? "#999" }} />
        ))}
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] gap-x-3 text-[12px] mt-1.5">
        {classes.map((c) => (
          <div key={c.classe} className="contents">
            <span className="font-medium"><span className="inline-block size-2.5 rounded-sm mr-1.5 align-middle" style={{ background: COR_CLASSE[c.classe] ?? "#999" }} />{c.classe}</span>
            <span className="text-muted-foreground">{c.faixa}</span>
            <span className="text-right">{c.pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
function deOnde(a: { bairro?: string | null; distrito?: string | null; cep?: string | null; aproximado?: boolean; municipio?: string | null }): string {
  const partes = [a.aproximado ? "posição aproximada (número fora do cadastro, entre os vizinhos)" : null, a.bairro, a.distrito && a.distrito !== a.bairro ? `distrito ${a.distrito}` : null, `${a.municipio ?? "São Paulo"} – SP`, a.cep ? `CEP ${a.cep.slice(0, 5)}-${a.cep.slice(5)}` : null];
  return partes.filter(Boolean).join(" · ");
}
function mesAno(p: string): string {
  const [a, m] = p.split("-");
  return `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(m) - 1]}/${a}`;
}
const FAIXAS_15_59 = ["15-19", "20-24", "25-29", "30-39", "40-49", "50-59"];
/** Idade mediana por interpolação dentro da faixa (70+ tratado como 70–89). */
function idadeMediana(c: Estudo["censo"]): string {
  if (!c.idade || !c.pessoas) return "—";
  const lim: Record<string, [number, number]> = { "0-4": [0, 5], "5-9": [5, 10], "10-14": [10, 15], "15-19": [15, 20], "20-24": [20, 25], "25-29": [25, 30], "30-39": [30, 40], "40-49": [40, 50], "50-59": [50, 60], "60-69": [60, 70], "70+": [70, 90] };
  const tot = c.idade.reduce((s, f) => s + f.total, 0);
  let acc = 0;
  for (const f of c.idade) {
    if (acc + f.total >= tot / 2 && f.total > 0) {
      const [a, b] = lim[f.faixa] ?? [0, 0];
      return `${Math.round(a + ((tot / 2 - acc) / f.total) * (b - a))} anos`;
    }
    acc += f.total;
  }
  return "—";
}
function somaFaixas(c: Estudo["censo"], faixas: string[]): number | null {
  if (!c.idade) return null;
  return c.idade.filter((f) => faixas.includes(f.faixa)).reduce((s, f) => s + f.total, 0);
}
function padroes(p: Record<string, number> | null): string {
  if (!p) return "—";
  const tot = Object.values(p).reduce((s, x) => s + x, 0);
  return ["A", "B", "C", "D", "E", "F"].filter((k) => p[k]).map((k) => `${k} ${pct(p[k], tot)}`).join(" · ");
}
function porAno(p: Record<string, number> | null): string {
  if (!p) return "—";
  return Object.entries(p).sort(([a], [b]) => a.localeCompare(b)).filter(([a]) => Number(a) >= 2019).map(([a, x]) => `${a}: ${n(x)}`).join(" · ");
}

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">{rotulo}</div>
      <div className="mt-1 font-display font-bold text-xl">{valor}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{nota}</div>
    </div>
  );
}
function Titulo({ children }: { children: ReactNode }) {
  return <div className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground font-semibold mb-2">{children}</div>;
}
function Bloco({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4">
      <h2 className="font-display font-bold text-[15px]">{titulo}</h2>
      <p className="text-[11px] text-muted-foreground mb-3">{nota}</p>
      {children}
    </section>
  );
}
function Linha({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-[13px] border-b border-border/50 last:border-0">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}
function Aviso({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">{children}</div>;
}
const EXEMPLOS = ["Rua Ibitirama, 1951", "Rua Nossa Senhora das Mercês, 847", "Av. Rio das Pedras, 341", "Rua Oscar Freire, 1000"];
const PERGUNTAS: [string, string, string][] = [
  ["Público", "Quantas pessoas moram aqui?", "Moradores do Censo 2022 somados aos prédios entregues depois, densidade, idade e sexo — e quantos têm de 15 a 59 anos."],
  ["Poder de compra", "Quanto ganham?", "Renda por morador e por domicílio corrigida pela inflação até hoje, e as classes A a E num termômetro."],
  ["Crescimento", "A região está crescendo?", "Prédios entregues por ano, vendas na planta e habitação social com alvará — os moradores que ainda vão chegar."],
  ["Concorrência", "Quem já atende aqui?", "Academias e estúdios com CNPJ ativo por distância, e quantos moradores há para cada um."],
  ["Empresas", "Quanta gente trabalha perto?", "Empregos formais, empresas com 50+ funcionários e as maiores da área — o público de Wellhub e TotalPass."],
  ["Acesso e imóveis", "Como se chega e quanto vale?", "Metrô, trem, ônibus, escolas, parques, zoneamento e o preço típico dos imóveis vendidos em 12 meses."],
];
function Inicio({ exemplo }: { exemplo: (t: string) => void }) {
  return (
    <div className="flex flex-col gap-8 pt-2">
      <section className="rounded-2xl bg-[#0F2E3D] text-[#F3EFE6] px-7 py-8 sm:px-10 sm:py-10">
        <p className="text-[11px] tracking-[0.2em] uppercase text-[#8fd47e] font-semibold">Estudo de ponto</p>
        <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-tight mt-2 max-w-[640px]">
          Tudo o que a região de um endereço tem a dizer, em segundos.
        </h1>
        <p className="text-[14px] text-[#F3EFE6]/75 mt-3 max-w-[640px] leading-relaxed">
          Escolha um raio ou o que se alcança a pé ou de carro. O estudo cruza Censo, IPTU, vendas de imóveis, empregos,
          empresas e transporte, compara com a média da cidade e sai em relatório PDF — interno ou para cliente.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[#F3EFE6]/60 mr-1">Experimente:</span>
          {EXEMPLOS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => exemplo(e)}
              className="rounded-full border border-[#F3EFE6]/25 px-3 py-1 text-[12px] hover:bg-[#F3EFE6] hover:text-[#0F2E3D] transition-colors"
            >
              {e}
            </button>
          ))}
        </div>
      </section>

      <section>
        <Titulo>O que o estudo responde</Titulo>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
          {PERGUNTAS.map(([tema, pergunta, texto], i) => (
            <div key={tema} className="rounded-xl border border-border bg-card px-5 py-4">
              <div className="flex items-baseline gap-2">
                <span className="font-display font-bold text-[#3f9b52] text-[13px] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground">{tema}</span>
              </div>
              <p className="font-display font-bold text-[16px] mt-1.5">{pergunta}</p>
              <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">{texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <Titulo>Como funciona</Titulo>
        <div className="grid md:grid-cols-3 gap-3 mt-3">
          {([
            ["Busque e escolha a área", "Digite o endereço e escolha o recorte: raio de 1, 1,5 ou 2 km, ou a área real alcançada pelas ruas em 5, 10 ou 15 min a pé e 5 ou 10 min de carro."],
            ["Compare, se quiser", "Fixe o endereço e estude outros: até 4 lado a lado, com placar por tema e um relatório só da comparação."],
            ["Exporte o relatório", "PDF completo ou resumo. O interno traz método e fontes; o para cliente traz os números e as conclusões, sem revelar como foram calculados."],
          ] as const).map(([titulo, texto], i) => (
            <div key={titulo} className="rounded-xl border border-border bg-card px-5 py-4 flex gap-3">
              <span className="shrink-0 size-7 rounded-full bg-[#0F2E3D] text-[#F3EFE6] font-display font-bold text-[13px] flex items-center justify-center">{i + 1}</span>
              <span>
                <span className="block font-display font-bold text-[15px]">{titulo}</span>
                <span className="block text-[13px] text-muted-foreground mt-1 leading-relaxed">{texto}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
