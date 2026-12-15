import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { Building2, Check, ChevronLeft, ChevronRight, FileText, Folder, Search, type LucideIcon } from "lucide-react";
import { BotaoExpandir } from "@/components/marca/moldura/MolduraModulo";
import { EtiquetaDeVolta } from "@/components/legal/EtiquetaDeVolta";
import { toast } from "sonner";
import { catalogoAcordo, listContratos, minhasUnidadesLegal, buscarNoAcervo, type LinhaContrato, type ResultadoBusca } from "@/lib/legal/contratos.functions";
import { LEGAL_TRACO } from "@/lib/legal/marca";
import { dataPT, moeda } from "@/lib/legal/comparacao";
import { avisoDeDuplicata, PAPEL_LABEL, POSICAO_LABEL, ehPerfil, type PapelDoc, type PerfilContrato, type StatusContrato } from "@/lib/legal/upload";
import { somaValoresMensais, textoDaSoma } from "@/lib/legal/contagem";
import { contar } from "@/lib/legal/plural";
import { ImportarContratoPanel } from "@/components/legal/ImportarContratoPanel";
import { STATUS_LABEL } from "@/components/legal/DocumentosDaCadeia";
import { imoveisDoAcordo, type ImovelDoAcordo } from "@/lib/m4/imoveis.functions";
import { arvore, daAcademia, filtrarArvore, fichaDaSubcategoria, perfilDoEnvio, subcategoriaDoPerfil, temLeitor } from "@/lib/legal/categorias";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

interface BuscaContratos {
  unidade?: string;
  /** A subcategoria do Acordo (0198). É ela o nível 3 desde 10/12 (proposta B). */
  sub?: string;
  /** Link antigo (`?categoria=locacao`): vira a subcategoria daquele tipo. */
  categoria?: PerfilContrato;
}

export const Route = createFileRoute("/_authenticated/acordo/contratos")({
  head: () => ({ meta: [{ title: "Contratos — M4 Acordo" }] }),
  // Search param, e não `/acordo/contratos/$unitId`: esse lugar já é a ficha
  // (`$contratoId`). De brinde, o botão voltar do navegador anda a árvore
  // de trás para frente. `categoria` só vale acompanhada de `unidade`.
  // Categoria que não existe (link velho, `?categoria=xpto`, `?categoria=`)
  // some daqui — e o componente confere de novo antes de escolher o nível,
  // porque cair no nível 3 vazio é indistinguível de «a unidade esvaziou».
  validateSearch: (busca: Record<string, unknown>): BuscaContratos => ({
    ...(typeof busca.unidade === "string" && busca.unidade ? { unidade: busca.unidade } : {}),
    ...(typeof busca.sub === "string" && /^[a-z_]+$/.test(busca.sub) ? { sub: busca.sub } : {}),
    ...(ehPerfil(busca.categoria) ? { categoria: busca.categoria } : {}),
  }),

  component: ContratosPage,
});




/**
 * Busca por palavra em TODAS as páginas lidas das unidades do crachá (`legal_buscar`).
 * Três estados, nunca um só: buscando ≠ falhou ≠ nada achado.
 */
function BuscaNoAcervo() {
  const buscar = useServerFn(buscarNoAcervo);
  const [texto, setTexto] = useState("");
  const [termo, setTermo] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["legalBusca", termo],
    queryFn: () => buscar({ data: { q: termo! } }),
    enabled: !!termo,
    staleTime: 30_000,
  });
  const partes = (t: string) => t.split(/(«[^»]*»)/g).map((p, i) =>
    p.startsWith("«") ? <mark key={i} className="bg-primary/15 text-foreground rounded px-0.5">{p.slice(1, -1)}</mark> : <Fragment key={i}>{p}</Fragment>);
  return (
    <div className="space-y-2">
      <form
        onSubmit={(e) => { e.preventDefault(); const t = texto.trim(); setTermo(t.length >= 2 ? t : null); }}
        className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2"
      >
        <Search className="size-4 text-muted-foreground shrink-0" />
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar nas páginas dos contratos — ex.: fiador, multa, reajuste"
          aria-label="Buscar nas páginas dos contratos"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
        />
        {termo && (
          <button type="button" onClick={() => { setTexto(""); setTermo(null); }} className="text-[11px] text-muted-foreground hover:underline">
            limpar
          </button>
        )}
      </form>
      {termo && (
        <div className={CARTAO}>
          {q.isPending ? (
            <div className="px-4 py-3 text-[12px] text-muted-foreground">Buscando «{termo}»…</div>
          ) : q.isError ? (
            <div className="px-4 py-3 text-[12px] text-warning">Não consegui buscar agora. {q.error instanceof Error ? q.error.message : ""}</div>
          ) : !q.data.length ? (
            <div className="px-4 py-3 text-[12px] text-muted-foreground">Nenhuma página com «{termo}».</div>
          ) : (
            <div className="divide-y divide-border/30">
              <div className="px-4 py-2 text-[11px] text-muted-foreground">
                {contar(q.data.length, "página", "páginas")} com «{termo}»{q.data.length === 30 ? " (mostrando as 30 mais relevantes)" : ""}
              </div>
              {q.data.map((r: ResultadoBusca) => (
                <Link
                  key={`${r.documentoId}-${r.pagina}`}
                  to="/acordo/contratos/$contratoId"
                  params={{ contratoId: r.contratoId }}
                  className="block px-4 py-2 hover:bg-accent"
                >
                  <div className="text-[12px] truncate">{r.nomeArquivo} <span className="text-muted-foreground">· pág. {r.pagina}</span></div>
                  <div className="text-[11px] text-muted-foreground">{partes(r.trecho)}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A soma de pendências de um grupo. Se QUALQUER contrato do grupo vier com
 * `null`, o grupo inteiro é `null` — meia contagem é contagem errada.
 */
function somaPendencias(linhas: LinhaContrato[]): number | null {
  let total = 0;
  for (const l of linhas) {
    if (l.pendencias === null) return null;
    total += l.pendencias;
  }
  return total;
}

/**
 * A etiqueta de pendência, a mesma nos três níveis.
 * `null` → «não sei» · `0` → nada · `n > 0` → «n por conferir», NEUTRA.
 * O âmbar é o acento do M4 Zelo e fica reservado ao que grita.
 */
function EtiquetaPendencia({ pendencias }: { pendencias: number | null }) {
  if (pendencias === null) {
    return (
      <span className="shrink-0 rounded-full border border-warning/40 bg-warning/10 px-3 py-0.5 text-[12px] font-semibold text-warning">
        não sei
      </span>
    );
  }
  if (pendencias === 0) return null;
  return (
    <span className="shrink-0 rounded-full bg-[#2878c0] px-3 py-0.5 text-[12px] font-semibold text-white">
      {pendencias} por conferir
    </span>
  );
}

/**
 * A soma de conferíveis — o denominador. Mesma regra do `somaPendencias`:
 * um `null` no recorte apaga o total inteiro.
 */
function somaConferiveis(linhas: LinhaContrato[]): number | null {
  let total = 0;
  for (const l of linhas) {
    if (l.conferiveis === null) return null;
    total += l.conferiveis;
  }
  return total;
}

/**
 * `unidades` só no nível 1: nos níveis 2 e 3 a unidade já está no título, e
 * ali «em 1 unidade» só sugere que existem outras.
 */
function FaixaResumo({
  linhas,
  unidades,
  totalMensal,
}: {
  linhas: LinhaContrato[];
  unidades?: { com: number; total: number };
  /** Nível 3: o 4º cartão é a soma por mês da subcategoria (omitida quando não há o que somar). */
  totalMensal?: boolean;
}) {
  const docs = linhas.reduce((a, r) => a + r.documentos, 0);
  const paginas = linhas.reduce((a, r) => a + r.paginasLidas, 0);
  const pend = somaPendencias(linhas);
  const total = somaConferiveis(linhas);
  const caixas = [
    {
      k: "Documentos",
      v: String(linhas.length),
      sub: unidades
        ? `em ${unidades.com} de ${unidades.total} ${unidades.total === 1 ? "unidade" : "unidades"}`
        : "",
    },
    { k: "Arquivos", v: String(docs), sub: `${paginas} ${paginas === 1 ? "página lida" : "páginas lidas"}` },
    {
      k: "Para conferir",
      v: pend === null ? "não sei" : String(pend),
      // Sem total conhecido, nada de inventar denominador.
      sub: total === null ? "campos e degraus" : `de ${total} campos e degraus`,
    },
  ];
  if (totalMensal) {
    const t = textoDaSoma(somaValoresMensais(linhas));
    if (t) caixas.push({ k: "Por mês", v: t.replace("/mês", ""), sub: "soma dos contratos" });
  }
  return (
    <div className={`grid grid-cols-1 gap-3 ${caixas.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
      {caixas.map((c) => (
        <div key={c.k} className="rounded-[20px] border border-[#dbe7f3] bg-white px-5 py-4">
          <div className="font-display text-[30px] font-bold leading-none text-[#0b3a5e] tabular-nums">{c.v}</div>
          <div className="mt-2 text-[14px] text-[#3e5560]">
            {c.k}
            {c.sub && <span className="text-[#6b7f8a]"> · {c.sub}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Cabecalho({ titulo, abaixo, acao, antes }: { titulo: string; abaixo?: React.ReactNode; acao?: React.ReactNode; antes?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* A marca do Acordo e o «M4 Acordo» já estão na moldura (design-m4 v2): aqui fica o título com o traço do módulo. */}
      {antes}
      <div className="min-w-0 flex-1">
        <h1 className="font-display flex items-center gap-3 text-[30px] font-bold text-[#0b3a5e]">
          <span aria-hidden="true" className="h-[0.85em] w-[5px] shrink-0 rounded-[3px] bg-[#2878c0]" />
          {titulo}
        </h1>
        {abaixo && <div className="text-[11px] text-muted-foreground">{abaixo}</div>}
      </div>
      {acao}
    </div>
  );
}

/** O rótulo de seção acima de cada lista. */
function RotuloLista({ children }: { children: React.ReactNode }) {
  return <div className="text-[14px] font-semibold text-[#3e5560]">{children}</div>;
}

/**
 * A casca de uma linha da árvore — a mesma nos três níveis: quadrado de 46 px
 * com o ícone do módulo, nome em cima, legenda embaixo, seta à direita.
 */
function CorpoLinha({
  Icone,
  nome,
  legenda,
  selos,
  seta,
}: {
  Icone: LucideIcon;
  nome: React.ReactNode;
  legenda: string;
  selos?: React.ReactNode;
  seta: React.ReactNode;
}) {
  return (
    <>
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-[8px] bg-[#eef3f9] text-[#2878c0]"
        style={{ width: 46, height: 46 }}
      >
        <Icone size={26} strokeWidth={LEGAL_TRACO} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate text-[15px] font-medium text-foreground">{nome}</span>
          {selos}
        </span>
        <span className="mt-1 block whitespace-normal font-mono text-[12px] tabular-nums text-muted-foreground sm:truncate">
          {legenda}
        </span>
      </span>
      {seta}
    </>
  );
}

const CLASSE_LINHA = "flex items-center gap-4 px-5 py-4 border-b border-[#e3ebf3] last:border-b-0";
const CARTAO = "overflow-hidden rounded-[24px] border border-[#dbe7f3] bg-white";

/** A linha dos níveis 1 e 2: clicável vira `Link`, morta vira `div`. */
function LinhaLista({
  icone,
  nome,
  detalhe,
  pendencias,
  para,
}: {
  icone: LucideIcon;
  nome: string;
  detalhe: string;
  pendencias: number | null;
  para?: BuscaContratos;
}) {
  const conteudo = (
    <CorpoLinha
      Icone={icone}
      nome={nome}
      legenda={detalhe}
      selos={<EtiquetaPendencia pendencias={pendencias} />}
      seta={
        para ? (
          <ChevronRight className="size-[18px] shrink-0 text-muted-foreground" />
        ) : (
          <span className="size-[18px] shrink-0" />
        )
      }
    />
  );
  // Unidade e categoria sem contrato aparecem e NÃO são clicáveis: sumir
  // faria parecer que elas não existem.
  if (!para) return <div className={`${CLASSE_LINHA} text-muted-foreground opacity-45`}>{conteudo}</div>;
  return (
    <Link to="/acordo/contratos" search={para} className={`${CLASSE_LINHA} hover:bg-accent/30`}>
      {conteudo}
    </Link>
  );
}



/** «ESTACIONAMENTO» → «Estacionamento»: o identificador às vezes vem todo em maiúsculas do cadastro. */
function caixaNormal(t: string): string {
  if (t !== t.toUpperCase() || !/[A-ZÀ-Ú]{3}/.test(t)) return t;
  const m = t.toLowerCase();
  return m.charAt(0).toUpperCase() + m.slice(1);
}

/** A legenda sem o valor (o valor tem coluna própria): os papéis da cadeia e as páginas. */
function legendaSemValor(r: LinhaContrato): string {
  const partes: string[] = [];
  for (const d of r.documentosDetalhe.slice(0, 3)) {
    const papel = PAPEL_LABEL[d.papel as PapelDoc] ?? d.papel;
    partes.push(d.dataDocumento ? `${papel} ${dataPT(d.dataDocumento)}` : papel);
  }
  if (r.documentosDetalhe.length > 3) partes.push(`+${contar(r.documentosDetalhe.length - 3, "documento", "documentos")}`);
  partes.push(`${r.paginasLidas} ${r.paginasLidas === 1 ? "página" : "páginas"}`);
  return partes.join(" · ");
}

const GRADE_CONTRATO =
  "grid grid-cols-[46px_minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-4 border-b border-[#e3ebf3] px-5 py-4 last:border-b-0";

/** A situação do contrato numa palavra: quanto falta conferir, «Tudo conferido», ou o estado da leitura. */
function SituacaoDoContrato({ r, leSub }: { r: LinhaContrato; leSub: boolean }) {
  const aviso =
    r.temDevolucaoAberta === true ? "devolvido" : r.temDevolucaoAberta === null ? "não sei se há devolução" : r.semContratoPrincipal ? "sem contrato principal" : null;
  let principal: React.ReactNode;
  if (!leSub && r.status === "recebido") principal = <span className="text-[14px] text-[#6b7f8a]">Guardado, sem leitura</span>;
  else if (r.status === "recebido" || r.status === "lendo" || r.status === "erro" || r.status.startsWith("aguardando"))
    principal = <span className={`text-[14px] ${r.status === "erro" ? "text-warning" : "text-[#6b7f8a]"}`}>{caixaNormal(STATUS_LABEL[r.status] ?? r.status).replace(/^./, (c) => c.toUpperCase())}</span>;
  else if (r.pendencias === null) principal = <EtiquetaPendencia pendencias={null} />;
  else if (r.pendencias > 0)
    principal = <span className="rounded-full bg-[#2878c0] px-[15px] py-1 text-[13px] font-semibold text-white">{r.pendencias} por conferir</span>;
  else
    principal = (
      <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0b3a5e]">
        <Check className="size-4 text-[#2878c0]" aria-hidden /> Tudo conferido
      </span>
    );
  return (
    <span className="flex flex-col items-start gap-1">
      {principal}
      {aviso && <span className="text-[12px] text-warning">{aviso}</span>}
    </span>
  );
}

/** Uma linha = um contrato; a linha inteira abre a ficha (os arquivos moram lá, em «Documentos»). */
function LinhaDoContrato({ r, leSub, titulo, endereco }: { r: LinhaContrato; leSub: boolean; titulo: string; endereco?: string | null }) {
  return (
    <Link to="/acordo/contratos/$contratoId" params={{ contratoId: r.id }} className={`${GRADE_CONTRATO} hover:bg-[#f6f9fc]`}>
      <span className="inline-flex size-[46px] items-center justify-center rounded-[8px] bg-[#eef3f9] text-[#2878c0]">
        <FileText size={24} strokeWidth={LEGAL_TRACO} />
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate text-[16px] font-semibold text-[#0f2e3d]">{titulo}</span>
          {r.posicao && (
            <span className="rounded-full border border-[#b9cbe0] px-3 py-0.5 text-[12px] font-medium text-[#0b3a5e]">{POSICAO_LABEL[r.posicao]}</span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-[13px] text-[#6b7f8a]">
          {endereco !== undefined ? (endereco ?? "endereço não cadastrado") + " · " : ""}
          {legendaSemValor(r)}
        </span>
      </span>
      <span className="text-[15px] tabular-nums text-[#0f2e3d]">
        {r.valorMensal !== null ? `${moeda(r.valorMensal)}/mês` : <span className="text-[#6b7f8a]">{r.extraId ? "valor não sei" : "sem cadastro ligado"}</span>}
      </span>
      <SituacaoDoContrato r={r} leSub={leSub} />
      <ChevronRight className="size-[18px] text-[#6b7f8a]" aria-hidden />
    </Link>
  );
}

/**
 * Subcategoria de Imóvel: uma linha por imóvel ATIVO da unidade (com o contrato dele), o imóvel sem contrato
 * com «Adicionar», e no fim o contrato que não está ligado a imóvel nenhum — separado, porque «não ligado» não
 * é «não tem imóvel».
 */
function ListaPorImovel({
  imoveis,
  linhas,
  leSub,
  substantivo,
  onAdicionar,
}: {
  imoveis: ImovelDoAcordo[];
  linhas: LinhaContrato[];
  leSub: boolean;
  substantivo: string;
  onAdicionar: (im: ImovelDoAcordo) => void;
}) {
  const ids = new Set(imoveis.map((i) => i.id));
  const soltos = linhas.filter((r) => !r.imovelId || !ids.has(r.imovelId));
  if (imoveis.length === 0 && linhas.length === 0)
    return <div className="px-5 py-8 text-center text-[14px] text-[#6b7f8a]">A unidade não tem imóvel cadastrado nem {substantivo} guardado.</div>;
  return (
    <>
      {imoveis.map((im) => {
        const doImovel = linhas.filter((r) => r.imovelId === im.id);
        if (doImovel.length > 0)
          return doImovel.map((r) => <LinhaDoContrato key={r.id} r={r} leSub={leSub} titulo={im.nome} endereco={im.endereco} />);
        return (
          <div key={im.id} className={GRADE_CONTRATO}>
            <span className="inline-flex size-[46px] items-center justify-center rounded-[8px] border border-dashed border-[#b9cbe0] text-[#6b7f8a]">
              <Building2 size={22} strokeWidth={LEGAL_TRACO} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-semibold text-[#0f2e3d]">{im.nome}</span>
              <span className="mt-0.5 block truncate text-[13px] text-[#6b7f8a]">{im.endereco ?? "endereço não cadastrado"}</span>
            </span>
            <span className="text-[14px] text-[#6b7f8a]">Sem {substantivo} guardado</span>
            <span />
            <button type="button" onClick={() => onAdicionar(im)} className="flex items-center gap-1 text-[14px] font-semibold text-[#2878c0] hover:underline">
              Adicionar <ChevronRight className="size-4" />
            </button>
          </div>
        );
      })}
      {soltos.length > 0 && (
        <>
          <div className="border-b border-[#e3ebf3] bg-[#f6f9fc] px-5 py-2 text-[13px] font-medium text-[#3e5560]">Não ligado a um imóvel</div>
          {soltos.map((r) => <LinhaDoContrato key={r.id} r={r} leSub={leSub} titulo={caixaNormal(r.identificador)} />)}
        </>
      )}
    </>
  );
}


function ContratosPage() {
  const fetchContratos = useServerFn(listContratos);
  const fetchUnidades = useServerFn(minhasUnidadesLegal);
  const fetchCatalogo = useServerFn(catalogoAcordo);
  const { unidade, sub: subBruta, categoria: categoriaAntiga } = Route.useSearch();
  const [catAbertas, setCatAbertas] = useState<Set<string> | null>(null);
  const [todas, setTodas] = useState(false);
  const [busca, setBusca] = useState("");
  const [criando, setCriando] = useState(false);
  // O imóvel de onde veio o «Adicionar» (linha do imóvel sem contrato). `null` = botão do topo, sem imóvel.
  const [imovelDoEnvio, setImovelDoEnvio] = useState<ImovelDoAcordo | null>(null);
  const qc = useQueryClient();

  // ⚠️ Nada de `?? []` aqui: transformar «ainda não sei» em «lista vazia» é
  // exatamente o defeito — a tela afirmava «zero unidades» antes de saber.
  const qContratos = useQuery({
    queryKey: ["legalContratos"], queryFn: () => fetchContratos(), staleTime: 10_000,
  });
  // As unidades do CRACHÁ. Nunca `listUnits` do Finance: «sem contrato» e
  // «sem acesso» não são a mesma coisa.
  const qUnidades = useQuery({
    queryKey: ["legalMinhasUnidades"], queryFn: () => fetchUnidades(), staleTime: 60_000,
  });
  const qCatalogo = useQuery({
    queryKey: ["acordoCatalogo"], queryFn: () => fetchCatalogo(), staleTime: 300_000,
  });
  const catalogo = qCatalogo.data;
  // Imóvel (Locação, IPTU, Condomínio…): a lista é uma linha por IMÓVEL da unidade, inclusive o que ainda não
  // tem contrato (o contrato é ligado ao imóvel desde a 0207). Só consulta quando a subcategoria é de imóvel.
  const fetchImoveis = useServerFn(imoveisDoAcordo);
  const ehDeImovel = !!unidade && (subBruta ?? "").startsWith("imovel_");
  const qImoveis = useQuery({
    queryKey: ["acordoImoveis", unidade], queryFn: () => fetchImoveis({ data: { unitId: unidade! } }),
    enabled: ehDeImovel, staleTime: 60_000,
  });
  const subsAcademia = catalogo ? daAcademia(catalogo.subcategorias) : [];
  // Segunda tranca, depois do `validateSearch`: o nível 3 só existe para uma
  // subcategoria REAL. `xpto` cai no nível 2 — nunca numa tabela vazia que se
  // confunde com «a unidade esvaziou». Link antigo `?categoria=` acha a dele.
  const subAtual =
    subsAcademia.find((s) => s.key === subBruta) ??
    (categoriaAntiga ? subcategoriaDoPerfil(subsAcademia, categoriaAntiga) : null) ??
    undefined;
  const rows = qContratos.data ?? [];
  const unidades = qUnidades.data ?? [];
  const erroUnidades = qUnidades.error;

  const nomeDaUnidade = (id: string) => unidades.find((u) => u.id === id)?.name ?? id;
  // `categoria` sozinha é ignorada: sem unidade, a tela é o nível 1.
  const nivel = !unidade ? 1 : !subAtual ? 2 : 3;
  const daUnidade = unidade ? rows.filter((r) => r.unitId === unidade) : [];
  const unidadeConhecida = unidades.some((u) => u.id === unidade);

  // ---------------------------------------------------------------- nível 1
  if (nivel === 1) {
    // Três estados, nunca um só: carregando ≠ falhou ≠ vazio de verdade.
    // Enquanto QUALQUER uma das duas consultas não respondeu, a faixa NÃO é
    // desenhada — `0 · 0 · 0` antes da resposta é número inventado.
    if (qUnidades.isPending || qContratos.isPending) {
      return (
        <div className="space-y-5">
          <Cabecalho titulo="Contratos" />
          <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-[12px] text-muted-foreground">
            Carregando as suas unidades…
          </div>
        </div>
      );
    }
    if (qUnidades.isError || qContratos.isError) {
      return (
        <div className="space-y-5">
          <Cabecalho titulo="Contratos" />
          <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-[12px] text-warning">
            <div>Não consegui carregar as suas unidades.</div>
            <button
              type="button"
              onClick={() => { void qUnidades.refetch(); void qContratos.refetch(); }}
              className="mt-2 rounded-lg border border-warning/40 px-3 py-1.5 text-[12px] hover:bg-warning/10"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }
    const nomes = unidades.map((u) => u.name).join(" · ");
    return (
      <div className="space-y-5">
        <Cabecalho
          titulo="Contratos"
          abaixo={
            unidades.length === 1
              ? `Você tem acesso a uma unidade: ${unidades[0]!.name}`
              : `${nomes} — as unidades do seu acesso`
          }
        />
        {/* O consolidado (documentos · arquivos · para conferir) saiu em 10/12 a pedido do Gustavo: «depois nós
            fazemos ele novamente, mas primeiro vamos juntar informações». */}
        <BuscaNoAcervo />
        <RotuloLista>Unidades</RotuloLista>
        <div className={CARTAO}>
          {unidades.length === 0 ? (
            <div className="px-4 py-8 text-center text-muted-foreground text-[12px]">
              Seu crachá do M4 Acordo ainda não tem nenhuma unidade.
            </div>
          ) : (
            unidades.map((u) => {
              const linhas = rows.filter((r) => r.unitId === u.id);
              const soma = somaValoresMensais(linhas);
              return (
                <LinhaLista
                  key={u.id}
                  icone={Building2}
                  nome={u.name}
                  detalhe={
                    linhas.length === 0
                      ? `${u.id.toUpperCase()} · nada guardado`
                      : [
                          u.id.toUpperCase(),
                          ...(catalogo
                            ? arvore(catalogo.categorias, subsAcademia)
                                .map((g) => ({ nome: g.categoria.nome, n: linhas.filter((r) => g.subs.some((s) => s.key === r.subcategoria)).length }))
                                .filter((x) => x.n > 0)
                                .map((x) => `${x.nome} ${x.n}`)
                            : []),
                          textoDaSoma(soma),
                        ].filter((x): x is string => x !== null).join(" · ")
                  }
                  pendencias={linhas.length === 0 ? 0 : somaPendencias(linhas)}
                  // Unidade vazia ABRE: é lá dentro que fica a porta de criar.
                  // Fechar o nó vazio fazia sentido quando não havia porta nenhuma.
                  para={{ unidade: u.id }}
                />
              );
            })
          )}
        </div>
      </div>
    );
  }

  if (erroUnidades) {
    return (
      <div className="space-y-5">
        <Cabecalho titulo="Contratos" />
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-[12px] text-warning">
          Não foi possível saber quais unidades você pode ver:{" "}
          {erroUnidades instanceof Error ? erroUnidades.message : String(erroUnidades)}
        </div>
      </div>
    );
  }


  // A unidade do endereço tem de estar no crachá. Não mostre unidade vazia
  // como se ela existisse e simplesmente não tivesse nada.
  if (!unidadeConhecida && unidades.length > 0) {
    return (
      <div className="space-y-5">
        <Cabecalho titulo="Unidade fora do seu acesso" />
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-[12px] text-warning">
          A unidade «{unidade}» não está no seu acesso do M4 Acordo.
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- nível 2
  // Desenho aprovado em 14/12 (Figma «Telas · Aprovadas», G3): as categorias COM documento viram cartões com a
  // tabela das subcategorias; as vazias ficam embaixo, em pílulas tracejadas (clicar abre o cartão dela).
  // «Todas as categorias» mostra os cartões de todas. A busca vale nos dois.
  if (nivel === 2) {
    const grupos = catalogo ? arvore(catalogo.categorias, subsAcademia) : [];
    const comDoc = (g: (typeof grupos)[number]) => daUnidade.some((r) => g.subs.some((s) => s.key === r.subcategoria));
    const nCom = grupos.filter(comDoc).length;
    const filtrados = filtrarArvore(grupos, busca);
    const buscando = busca.trim() !== "";
    const verCartao = (g: (typeof grupos)[number]) => buscando || todas || comDoc(g) || (catAbertas?.has(g.categoria.key) ?? false);
    const cartoes = filtrados.filter(verCartao);
    const vazias = buscando || todas ? [] : filtrados.filter((g) => !verCartao(g));
    return (
      <div className="space-y-6">
        <Cabecalho titulo={nomeDaUnidade(unidade!)} />
        <FaixaResumo linhas={daUnidade} />
        <div className="flex flex-wrap items-center gap-2">
          {[
            { v: false, t: `Com documento · ${nCom}` },
            { v: true, t: `Todas as categorias · ${grupos.length}` },
          ].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              aria-pressed={todas === o.v}
              onClick={() => setTodas(o.v)}
              className={`rounded-full px-5 py-1.5 text-[14px] font-medium transition-colors ${
                todas === o.v ? "bg-[#2878c0] text-white" : "border border-[#dbe7f3] bg-white text-[#0f2e3d] hover:bg-[#eef3f9]"
              }`}
            >
              {o.t}
            </button>
          ))}
          {/* Gustavo 10/12: «precisamos de um buscar pra ajudar» — são 11 categorias e 54 subcategorias na academia. */}
          <label className="ml-auto flex min-w-[280px] flex-1 items-center gap-2 rounded-full border border-[#dbe7f3] bg-white pl-[11px] pr-5 py-2 sm:max-w-[440px]">
            <Search className="size-4 shrink-0 text-[#6b7f8a]" aria-hidden />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar categoria ou subcategoria (ex.: franquia, alvará, CLT)"
              aria-label="Buscar categoria ou subcategoria"
              className="w-full bg-transparent text-[14px] text-foreground outline-none placeholder:text-[#6b7f8a]"
            />
          </label>
        </div>
        {qCatalogo.error ? (
          <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-[13px] text-warning">
            Não consegui carregar as categorias do Acordo:{" "}
            {qCatalogo.error instanceof Error ? qCatalogo.error.message : String(qCatalogo.error)}
          </div>
        ) : !catalogo ? (
          <div className={`${CARTAO} px-4 py-8 text-center text-[13px] text-muted-foreground`}>Carregando as categorias…</div>
        ) : (
          <>
            {filtrados.length === 0 && (
              <div className={`${CARTAO} px-5 py-8 text-center text-[13px] text-muted-foreground`}>
                Nenhuma categoria ou subcategoria com «{busca.trim()}».
              </div>
            )}
            {!buscando && !todas && nCom === 0 && (
              <div className={`${CARTAO} px-5 py-8 text-center text-[14px] text-[#3e5560]`}>
                Nada guardado ainda nesta unidade. Escolha uma categoria abaixo para adicionar o primeiro contrato.
              </div>
            )}
            {cartoes.map(({ categoria: cat, subs }) => {
              const doGrupo = daUnidade.filter((r) => subs.some((s) => s.key === r.subcategoria));
              const comLinhas = subs.filter((sb) => daUnidade.some((r) => r.subcategoria === sb.key));
              const semLinhas = subs.filter((sb) => !comLinhas.includes(sb));
              // Categoria vazia aberta (ou «todas»): todas as subcategorias viram linha, para dar onde clicar.
              const linhasDaTabela = comLinhas.length > 0 ? comLinhas : subs;
              const rodape = comLinhas.length > 0 ? semLinhas : [];
              return (
                <section key={cat.key} className={CARTAO}>
                  <header className="flex items-center gap-4 border-b border-[#e3ebf3] bg-[#f6f9fc] px-5 py-4">
                    {/* canto concêntrico: cartão 24 − folga 16 = 8 */}
                    <span className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-[8px] bg-[#eef3f9] text-[#2878c0]">
                      <Folder size={22} strokeWidth={LEGAL_TRACO} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-[19px] font-bold text-[#0f2e3d]">{cat.nome}</span>
                      <span className="block text-[13px] text-[#6b7f8a]">
                        {doGrupo.length === 0
                          ? `${contar(subs.length, "subcategoria", "subcategorias")} · nada guardado`
                          : `${contar(doGrupo.length, "contrato", "contratos")} · ${contar(subs.length, "subcategoria", "subcategorias")}`}
                      </span>
                    </span>
                    <EtiquetaPendencia pendencias={doGrupo.length === 0 ? 0 : somaPendencias(doGrupo)} />
                  </header>
                  {linhasDaTabela.map((sb) => {
                    const linhas = daUnidade.filter((r) => r.subcategoria === sb.key);
                    const soma = somaValoresMensais(linhas);
                    const le = temLeitor(sb, catalogo.perfisComLeitor);
                    const pend = linhas.length === 0 ? 0 : somaPendencias(linhas);
                    return (
                      <Link
                        key={sb.key}
                        to="/acordo/contratos"
                        search={{ unidade: unidade!, sub: sb.key }}
                        className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto] items-center gap-4 border-b border-[#e3ebf3] px-5 py-3.5 text-[15px] last:border-b-0 hover:bg-[#f6f9fc]"
                      >
                        <span className={`truncate font-medium ${linhas.length === 0 ? "text-[#6b7f8a]" : "text-[#0f2e3d]"}`}>{sb.nome}</span>
                        <span className="text-[#3e5560]">{linhas.length === 0 ? "—" : contar(linhas.length, "contrato", "contratos")}</span>
                        <span className="tabular-nums text-[#3e5560]">{linhas.length === 0 ? "" : textoDaSoma(soma) ?? ""}</span>
                        <span className="text-[#6b7f8a]">{le ? "Lido pelo leitor" : "Guardado, sem leitura"}</span>
                        <span>
                          {pend === null ? (
                            <EtiquetaPendencia pendencias={null} />
                          ) : pend > 0 ? (
                            <span className="rounded-full bg-[#eef3f9] px-3 py-0.5 text-[12px] font-semibold text-[#0b3a5e]">{pend} por conferir</span>
                          ) : null}
                        </span>
                        <span className="flex items-center gap-1 text-[14px] font-semibold text-[#2878c0]">
                          {linhas.length === 0 ? "Adicionar" : "Abrir"} <ChevronRight className="size-4" />
                        </span>
                      </Link>
                    );
                  })}
                  {rodape.length > 0 && (
                    <div className="border-t border-[#e3ebf3] px-5 py-3 text-[13px] text-[#3e5560]">
                      Sem documento ainda:{" "}
                      {rodape.map((sb, k) => (
                        <Fragment key={sb.key}>
                          {k > 0 && " · "}
                          <Link to="/acordo/contratos" search={{ unidade: unidade!, sub: sb.key }} className="hover:text-[#2878c0] hover:underline">
                            {sb.nome}
                          </Link>
                        </Fragment>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
            {vazias.length > 0 && (
              <div className="space-y-2">
                <RotuloLista>Categorias sem documento ainda</RotuloLista>
                <div className="flex flex-wrap gap-2">
                  {vazias.map(({ categoria: cat, subs }) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setCatAbertas(new Set([...(catAbertas ?? []), cat.key]))}
                      className="flex items-center gap-2 rounded-full border border-dashed border-[#b9cbe0] px-5 py-2 text-[14px] text-[#3e5560] hover:border-[#2878c0] hover:text-[#2878c0]"
                    >
                      {cat.nome} <span className="text-[12px] text-[#6b7f8a]">{subs.length}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- nível 3
  const sub = subAtual!;
  const catDaSub = catalogo?.categorias.find((c) => c.key === sub.categoria);
  const fichaSub = fichaDaSubcategoria(sub);
  const leSub = catalogo ? temLeitor(sub, catalogo.perfisComLeitor) : true;
  const linhas = daUnidade.filter((r) => r.subcategoria === sub.key);
  const aviso = ehPerfil(sub.perfil) ? avisoDeDuplicata(sub.perfil, linhas.length) : null;

  return (
    <div className="space-y-5">
      <Cabecalho
        titulo={sub.nome}
        antes={
          <EtiquetaDeVolta rotulo={catDaSub?.nome ?? "a unidade"}>
            <Link to="/acordo/contratos" search={{ unidade: unidade! }}>
              <ChevronLeft className="size-4" aria-hidden />
              {catDaSub?.nome ?? "Categorias"}
            </Link>
          </EtiquetaDeVolta>
        }
        acao={
          <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => { setImovelDoEnvio(null); setCriando(true); }}
            className="rounded-full bg-[#2878c0] px-[25px] py-2.5 text-[15px] font-semibold text-white hover:bg-[#1f6aad]"
          >
            + {/* «Adicionar X» e não «Novo X»: «novo» concorda em gênero e a
                próxima categoria pode ser feminina. «Adicionar» não concorda
                com nada — é a mesma escolha do `mensagemSePrincipalDuplicado`. */}
            Adicionar {fichaSub.substantivo.um}
          </button>
          <BotaoExpandir />
          </div>
        }
      />
      <FaixaResumo linhas={linhas} totalMensal />
      {!leSub && (
        <div className="rounded-lg border border-border bg-card px-3 py-2 text-[12px] text-muted-foreground">
          Esta subcategoria ainda não tem leitor: o PDF fica guardado e classificado, e é lido quando ela ganhar o gabarito.
        </div>
      )}

      {sub.categoria === "imovel" && qImoveis.isError && (
        <div className="rounded-[16px] border border-[#e8c27a] bg-[#fff8ea] px-4 py-3 text-[14px] text-[#7a5a14]">
          Não consegui ler os imóveis da unidade — a lista abaixo mostra os contratos sem saber a que imóvel cada um pertence.
        </div>
      )}
      <div className={CARTAO}>
        {qContratos.isLoading || (sub.categoria === "imovel" && qImoveis.isLoading) ? (
          <div className="px-5 py-8 text-center text-[14px] text-[#6b7f8a]">Carregando…</div>
        ) : sub.categoria === "imovel" && qImoveis.data ? (
          <ListaPorImovel
            imoveis={qImoveis.data}
            linhas={linhas}
            leSub={leSub}
            substantivo={fichaSub.substantivo.um}
            onAdicionar={(im) => { setImovelDoEnvio(im); setCriando(true); }}
          />
        ) : linhas.length === 0 ? (
          <div className="px-5 py-8 text-center text-[14px] text-[#6b7f8a]">
            Nenhum {fichaSub.substantivo.um} guardado nesta subcategoria.
          </div>
        ) : (
          linhas.map((r) => <LinhaDoContrato key={r.id} r={r} leSub={leSub} titulo={caixaNormal(r.identificador)} />)
        )}
      </div>

      {/* Gaveta à direita, por cima da lista (desenho de 14/12), no lugar da janela no centro. */}
      <Sheet open={criando} onOpenChange={(v) => { if (!v) setCriando(false); }}>
        <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-[600px] [&>button.absolute]:hidden">
          <SheetTitle className="sr-only">
            Adicionar {fichaSub.substantivo.um} — {sub.nome}{imovelDoEnvio ? ` — ${imovelDoEnvio.nome}` : ""} — {nomeDaUnidade(unidade!)}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Envie os arquivos deste contrato para leitura no M4 Acordo.
          </SheetDescription>
          {aviso && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] text-warning">
              {aviso}
            </div>
          )}
          <ImportarContratoPanel
            destino={{
              unitId: unidade!,
              unidade: nomeDaUnidade(unidade!),
              perfil: perfilDoEnvio(sub),
              subcategoria: sub,
              extraId: null,
              ...(imovelDoEnvio ? { imovel: { id: imovelDoEnvio.id, nome: imovelDoEnvio.nome, uso: imovelDoEnvio.uso } } : {}),
              titulo: "",
              vigencia: "",
              valor: "",
            }}
            onClose={() => setCriando(false)}
            onEnviado={() => {
              setCriando(false);
              qc.invalidateQueries({ queryKey: ["legalContratos"] });
            }}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
