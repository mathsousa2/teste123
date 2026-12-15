import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, Check, CircleDollarSign, ExternalLink, FileText, Pencil, TrendingUp, Undo2, X, type LucideIcon } from "lucide-react";
import { BotaoExpandir } from "@/components/marca/moldura/MolduraModulo";
import { EtiquetaDeVolta } from "@/components/legal/EtiquetaDeVolta";
import { toast } from "sonner";
import {
  fichaDoContrato,
  catalogoAcordo,
  conferirCampo,
  desfazerConferencia,
  linkDoDocumento,
  desfazerCorrecao,
  definirRegimePagamento,
  conferirFaixa,
  desfazerConferenciaFaixa,
  type FaixaDaFicha,
} from "@/lib/legal/contratos.functions";
import {
  avisoFaixasNaoAncoradas,
  compararEscalonamento,
  efeitoNoDre,
  frasesDoVeredito,
  TETO_MESES_DRE,
  intervaloDosSteps,
  mesDoPagamento,
  stepsEsperados,
  type Step,
  type VereditoEscalonamento,
} from "@/lib/legal/escalonamento";
import { rotuloMes } from "@/lib/legal/comparacao";
import { vereditoDoContrato } from "@/lib/legal/veredito";
import { listUnits } from "@/lib/finance/entries.functions";
import { useMyProfile } from "@/components/app/useMyProfile";
import { pedirCorrecao, pedidosDoContrato } from "@/lib/legal/correcaoPedida.functions";
import { oQueOferecer } from "@/lib/legal/correcaoPedida";
import {
  alvosDoLote,
  andamentoConferencia,
  classeConfianca,
  MOTIVO_SEM_CITACAO,
  ordenarCampos,
  procedencia,
  rotuloBotaoLote,
  rotuloCampo,
  temCitacao,
  textoExtraidoEm,
  urlComPagina,
  valorExibido,
  type CampoFicha,
} from "@/lib/legal/ficha";
import { PAPEL_LABEL, ehPerfil, type PapelDoc } from "@/lib/legal/upload";
import { contar, plural } from "@/lib/legal/plural";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PaginaComDestaque } from "@/components/legal/PaginaComDestaque";
import { ImportarContratoPanel } from "@/components/legal/ImportarContratoPanel";
import { DocumentosDaCadeia } from "@/components/legal/DocumentosDaCadeia";
import {
  avisoDeLimites,
  avisoFaixas,
  compararCampo,
  moeda,
  placarCadastro,
  resumoComparacao,
  type CadastroDoExtra,
  type Veredito,
} from "@/lib/legal/comparacao";
import {
  fechadosNoIntervalo,
  mesesAfetados,
  novaVigencia,
  quantosMeses,
  rotuloPrimeiroMes,
  rotuloVigencia,
  type AlvoCorrecao,
  type Vigencia,
} from "@/lib/legal/correcao";
import {
  COMPARADO_SEM_REGIME,
  EXIGE_REGIME,
  PERGUNTA_REGIME,
  REGIMES,
  REGIME_OPCAO,
  deslocamentoDoRegime,
  motivoDaSugestao,
  regimeSugerido,
  textoRespondidoEm,
  type RegimePagamento,
} from "@/lib/legal/regime";

/** Campos que seguem em cartão mesmo conferidos: carregam degraus (aluguel) ou a pergunta do regime (vencimento). */
const CAMPO_COM_BLOCO = new Set(["aluguel_mensal", "dia_vencimento"]);
/** DS-28: um ícone e um nome por ALVO de correção do cadastro — campo no mapa, nunca `if (alvo)`. */
const CORRECAO_ALVO: Record<"aluguel" | "vigencia" | "escalonamento", { nome: string; icone: LucideIcon; volta: string }> = {
  aluguel: { nome: "Aluguel", icone: CircleDollarSign, volta: "O aluguel do cadastro no M4 Contas volta para" },
  vigencia: { nome: "Vigência", icone: CalendarRange, volta: "A vigência do cadastro no M4 Contas volta para" },
  escalonamento: { nome: "Escalonamento", icone: TrendingUp, volta: "O escalonamento do cadastro no M4 Contas volta para" },
};
const CONFIANCA_PT: Record<string, string> = { alta: "alta", media: "média", baixa: "baixa" };
/** Selo de confiança (DS-27): média em âmbar (pede atenção), baixa em vermelho, alta discreta. */
const SELO_CONFIANCA: Record<string, string> = {
  alta: "bg-[#e8f1fa] text-[#3e5560]",
  media: "bg-[#fbf1df] text-[#8a5a12]",
  baixa: "bg-[#fbe9e7] text-[#b4332b]",
};

function moedaBR(v: number | null | undefined): string {
  return v == null ? "—" : moeda(v);
}

type AcaoCorrigir =
  | { tipo: "botao"; onClick: () => void; ocupado: boolean }
  | { tipo: "aviso"; texto: string }
  | null;

/** Linha de comparação: o que o cadastro do Finance diz sobre este campo. */
function LinhaComparacao({ v, acao }: { v: Veredito; acao?: AcaoCorrigir }) {
  if (v.tipo === "sem_cadastro") return null;
  if (v.tipo === "sem_contraparte") {
    return <div className="text-[12px] text-muted-foreground/70">o cadastro do M4 Contas não guarda esse dado</div>;
  }
  if (v.tipo === "sem_valor") return null;
  if (v.tipo === "cadastro_sem_fim") {
    return <div className="text-[12px] text-muted-foreground/70">o cadastro não tem fim de vigência</div>;
  }
  const marca = v.corrigidoAMao ? " · comparado pelo valor lido, não pelo texto corrigido" : "";
  if (v.tipo === "confere") {
    return (
      <div className="text-[12px] text-positive">
        no cadastro: {v.noCadastro} · confere
        <span className="text-muted-foreground/70">{marca}</span>
        {v.explicacao && <span className="text-positive/80">{" · "}{v.explicacao}</span>}
        {v.semRegime && <span className="text-warning">{" · "}{COMPARADO_SEM_REGIME}</span>}
      </div>
    );
  }
  return (
    <div className="text-[12px] text-warning">
      no cadastro: {v.noCadastro} · diverge — o cadastro deveria marcar {v.noContrato}
      <span className="text-muted-foreground/70">{marca}</span>
      {v.explicacao && <span className="text-muted-foreground/70">{" · "}{v.explicacao}</span>}
      {v.semRegime && <span>{" · "}{COMPARADO_SEM_REGIME}</span>}
      {acao?.tipo === "botao" && (
        <>
          {" · "}
          <button
            onClick={acao.onClick}
            disabled={acao.ocupado}
            className="text-primary hover:underline disabled:opacity-40"
          >
            solicitar correção ao M4 Contas ›
          </button>
        </>
      )}
      {acao?.tipo === "aviso" && (
        <span className="text-muted-foreground/70">{" · "}{acao.texto}</span>
      )}
    </div>
  );
}


/**
 * A pergunta mora ao lado da prova: dentro do bloco do dia de vencimento, logo
 * abaixo da cláusula que a responde. Gravar aqui não muda número nenhum — só
 * ensina a correção da vigência a deslocar o mês.
 */
function PerguntaRegime({
  regime,
  respondidoEm,
  trecho,
  ocupado,
  onEscolher,
}: {
  regime: RegimePagamento | null;
  respondidoEm: string | null;
  trecho: string | null;
  ocupado: boolean;
  onEscolher: (r: RegimePagamento) => void;
}) {
  const sugerido = regimeSugerido(trecho);
  const quando = textoRespondidoEm(respondidoEm);
  return (
    <div
      className="rounded-lg border border-border bg-muted px-3 py-2.5 space-y-2"
    >
      <div className="text-primary text-[11px] uppercase tracking-wider">
        {PERGUNTA_REGIME}
      </div>
      <p className="text-[12px] text-muted-foreground">
        O cadastro do M4 Contas marca os meses em que o dinheiro sai, não os da ocupação.
      </p>
      <div className="flex flex-wrap gap-2">
        {REGIMES.map((r) => {
          const escolhido = regime === r;
          return (
            <button
              key={r}
              onClick={() => onEscolher(r)}
              disabled={ocupado || escolhido}
              className={`rounded-full border px-[15px] py-1.5 text-[12px] disabled:opacity-60 ${
                escolhido ? "border-primary text-primary font-medium" : "border-border text-muted-foreground hover:bg-accent"
              }`}
            >
              {REGIME_OPCAO[r]}
              {sugerido === r && !escolhido ? " · sugerido" : ""}
            </button>
          );
        })}
      </div>
      <div className="text-[11px] text-muted-foreground/80">
        {regime
          ? quando ?? "respondido"
          : motivoDaSugestao(trecho)}
      </div>
    </div>
  );
}

/**
 * Os degraus do contrato, cada um ao lado da sua prova. A âncora NÃO entra
 * nesta lista: ela é conclusão do sistema, não coisa que o documento diz — e
 * mostrar como degrau um número sem trecho quebraria a regra da citação.
 */
function BlocoDegraus({
  degraus,
  regime,
  inicio,
  aviso,
  frases,
  problemas,
  diverge,
  acao,
  ocupado,
  abrindo,
  onConferir,
  onVerPdf,
}: {
  degraus: FaixaDaFicha[];
  regime: RegimePagamento | null;
  inicio: { ano: number; mes: number } | null;
  aviso: string | null;
  frases: { principal: string; detalhes: string[] } | null;
  problemas: string[];
  diverge: boolean;
  acao?: AcaoCorrigir;
  ocupado: (id: string) => boolean;
  abrindo: string | null;
  onConferir: (id: string, desfazer: boolean) => void;
  onVerPdf: (f: FaixaDaFicha) => void;
}) {
  if (!degraus.length && !aviso) return null;
  const ordenados = [...degraus].sort((a, b) => {
    const ma = mesDoPagamento(a, regime, inicio);
    const mb = mesDoPagamento(b, regime, inicio);
    if (!ma || !mb) return a.ordem - b.ordem;
    return ma.ano * 12 + ma.mes - (mb.ano * 12 + mb.mes);
  });
  return (
    <div className="space-y-2 pt-1">
      {aviso && <div className="text-[12px] text-warning">{aviso}</div>}

      {ordenados.length > 0 && (
        <div className="space-y-2.5">
          {ordenados.map((f) => {
            const m = mesDoPagamento(f, regime, inicio);
            const conferido = !!f.conferidoEm;
            return (
              <div key={f.id} className="border-l-2 border-primary/40 pl-3 py-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px]">
                  <span className="font-mono">
                    {m ? rotuloMes(m.ano, m.mes) : "mês indefinido"} · {moeda(f.valor)}
                  </span>
                  <span className={`text-[11px] ${classeConfianca(f.confianca as never)}`}>
                    confiança {f.confianca ?? "—"}
                  </span>
                  {conferido ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[12px] text-positive">
                        <Check className="size-3.5" /> conferido
                      </span>
                      <button
                        onClick={() => onConferir(f.id, true)}
                        disabled={ocupado(f.id)}
                        className="text-[12px] text-muted-foreground hover:underline disabled:opacity-40"
                      >
                        Desfazer
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => onConferir(f.id, false)}
                      disabled={ocupado(f.id)}
                      className="text-primary text-[12px] hover:underline disabled:opacity-40"
                    >
                      Confirmar
                    </button>
                  )}
                </div>
                <p className="mt-0.5 font-serif text-[13px] italic leading-relaxed text-foreground/85">{f.trecho}</p>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  {procedencia(f.papelDocumento, f.pagina)}
                  {f.documentoId && (
                    <>
                      {" · "}
                      <button
                        onClick={() => onVerPdf(f)}
                        disabled={abrindo === `faixa-${f.id}`}
                        className="text-primary hover:underline disabled:opacity-40"
                      >
                        ver no PDF ›
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {frases && (
        <div className="space-y-0.5">
          <div className={`text-[12px] ${diverge ? "text-warning" : "text-positive"}`}>
            {frases.principal}
            {acao?.tipo === "botao" && (
              <>
                {" · "}
                <button
                  onClick={acao.onClick}
                  disabled={acao.ocupado}
                  className="text-primary hover:underline disabled:opacity-40"
                >
                  corrigir o escalonamento ›
                </button>
              </>
            )}
            {acao?.tipo === "aviso" && (
              <span className="text-muted-foreground/70">{" · "}{acao.texto}</span>
            )}
          </div>
          {frases.detalhes.map((d, i) => (
            <div key={i} className="text-[12px] text-warning/90">{d}</div>
          ))}
        </div>
      )}

      {problemas.map((p, i) => (
        <div key={i} className="text-[11px] text-muted-foreground/70">{p}</div>
      ))}
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/acordo/contratos_/$contratoId")({
  head: () => ({ meta: [{ title: "Ficha do contrato — M4 Acordo" }] }),
  beforeLoad: ({ context }) => {
    // Mesmo portão de `/acordo/contratos`: só administrador entra.
    const role = (context as { profile?: { role?: string } }).profile?.role;
    if (role !== "admin") throw redirect({ to: "/contas/cadastros" });
  },
  component: FichaPage,
});

function FichaPage() {
  const { contratoId } = Route.useParams();
  const fetchFicha = useServerFn(fichaDoContrato);
  const fetchUnits = useServerFn(listUnits);
  const fetchCatalogo = useServerFn(catalogoAcordo);
  // Só para «Adicionar documento» numa cadeia sem tipo de leitura (0199): a ficha sai da subcategoria.
  const { data: catalogoAc } = useQuery({ queryKey: ["acordoCatalogo"], queryFn: () => fetchCatalogo(), staleTime: 300_000 });
  const conferir = useServerFn(conferirCampo);
  const desfazer = useServerFn(desfazerConferencia);
  const pegarLink = useServerFn(linkDoDocumento);
  const conferirUmaFaixa = useServerFn(conferirFaixa);
  const desfazerFaixa = useServerFn(desfazerConferenciaFaixa);
  const qc = useQueryClient();
  const [editando, setEditando] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [abrindo, setAbrindo] = useState<string | null>(null);
  // leitor v2: a página com o trecho citado pintado em cima (painel)
  const [naPagina, setNaPagina] = useState<{ rotulo: string; documentoId: string; pagina: number; trecho: string | null } | null>(null);
  // DS-27 (14/12): um campo aberto por vez no «Para conferir»; ao conferir, abre o próximo que falta.
  const [aberto, setAberto] = useState<string | null>(null);
  const ordemAnterior = useRef<string[]>([]);
  const trechoMostrado = useRef<string | null>(null);
  const [verConferidos, setVerConferidos] = useState(false);
  const [desfazendoCorrecao, setDesfazendoCorrecao] = useState<string | null>(null);
  // Tela larga: o trecho fica FIXO à direita, ao lado dos campos (desenho de 14/12); estreita: abre por cima.
  const [telaLarga, setTelaLarga] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const ver = () => setTelaLarga(mq.matches);
    ver();
    mq.addEventListener("change", ver);
    return () => mq.removeEventListener("change", ver);
  }, []);
  const [lote, setLote] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const pedir = useServerFn(pedirCorrecao);
  const buscarPedidos = useServerFn(pedidosDoContrato);

  /**
   * 🔴 Os pedidos de correcao desta cadeia. Desde 08/09 o M4 Acordo NAO corrige
   * mais o cadastro do M4 Contas: ele PEDE, e a direcao do Finance decide.
   * Medido no dia: `aplicarCorrecao` tinha guardas fortes sobre a PROVA e
   * NENHUMA sobre a AUTORIDADE — quem conferia aqui reescrevia dado financeiro
   * sem que ninguem do Finance soubesse.
   *
   * `null` = nao deu para saber, e `oQueOferecer` trata isso sem virar «pode»
   * nem «nao pode».
   */
  /**
   * O cargo de QUEM ESTÁ OLHANDO.
   *
   * ⚠️ `meuPerfil`, e não `perfil`: neste arquivo `perfil` já é a CATEGORIA do
   * contrato (locação, IPTU, franquia). Duas coisas com o mesmo nome no mesmo
   * arquivo é como se faz um defeito que ninguém enxerga lendo.
   *
   * `isDiretor` é booleano próprio, e não `role === "diretor"`: o diretor
   * também tem `admin`, e a hierarquia do `role` resolveria para «admin»,
   * escondendo o cargo.
   */
  const { data: meuPerfil } = useMyProfile();
  const ehDiretor = meuPerfil?.isDiretor ?? false;

  const { data: pedidos } = useQuery({
    queryKey: ["legal", "pedidosCorrecao", contratoId],
    queryFn: () => buscarPedidos({ data: { contratoId } }),
    retry: false,
    staleTime: 10_000,
  });
  const desfazerCor = useServerFn(desfazerCorrecao);
  const definirRegime = useServerFn(definirRegimePagamento);
  const [proposta, setProposta] = useState<{
    alvo: AlvoCorrecao;
    titulo: string;
    de: string;
    para: string;
    primeiroMes: string;
    /** `null` quando a vigência é aberta: sem número, em vez de número errado. */
    meses: number | null;
    /** `null` quando não deu para ler os meses fechados. */
    fechados: number | null;
    trechos: string[];
    /** Só no escalonamento: os degraus propostos e o que muda no DRE. */
    degraus?: Array<{ ano: number; mes: number; valor: number; ancora: boolean }>;
    dre?: { linhas: Array<{ ano: number; mes: number; de: number; para: number }>; total: number; parou: boolean };
  } | null>(null);


  const { data, isLoading, error } = useQuery({
    queryKey: ["legalFicha", contratoId],
    queryFn: () => fetchFicha({ data: { contratoId } }),
    staleTime: 5_000,
  });
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });

  function atualizar() {
    qc.invalidateQueries({ queryKey: ["legalFicha", contratoId] });
    qc.invalidateQueries({ queryKey: ["legalContratos"] });
    qc.invalidateQueries({ queryKey: ["legalEstados"] });
    // As mesmas chaves que o cadastro do Finance invalida ao gravar.
    qc.invalidateQueries({ queryKey: ["extras"] });
    qc.invalidateQueries({ queryKey: ["yearEntries"] });
    qc.invalidateQueries({ queryKey: ["customRows"] });
  }



  const mutPedir = useMutation({
    mutationFn: (p: NonNullable<typeof proposta>) =>
      pedir({
        data: {
          contratoId,
          alvo: p.alvo,
          // O RETRATO da divergencia no momento do pedido — o que cada lado
          // dizia, para o diretor decidir vendo o que voce viu. Nao e fonte de
          // verdade: ao aprovar, `aplicarCorrecao` roda do zero e recalcula.
          resumo: {
            campo: p.titulo,
            noContrato: p.para,
            noCadastro: p.de,
            trecho: p.trechos[0] ?? "",
            origem: "ficha do contrato",
          },
        },
      }),
    onSuccess: () => {
      setProposta(null);
      toast.success("Pedido enviado à direção do M4 Contas.");
      qc.invalidateQueries({ queryKey: ["legal", "pedidosCorrecao", contratoId] });
      atualizar();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui enviar o pedido"),
  });

  const mutDesfazerCorrecao = useMutation({
    mutationFn: (correcaoId: string) => desfazerCor({ data: { correcaoId } }),
    onSuccess: () => { toast.success("Correção desfeita."); atualizar(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao desfazer a correção"),
  });

  const mutRegime = useMutation({
    mutationFn: (regime: RegimePagamento) => definirRegime({ data: { contratoId, regime } }),
    onSuccess: () => { toast.success("Resposta gravada. Nenhum número mudou por isto."); atualizar(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao gravar a resposta"),
  });

  const mutConferir = useMutation({
    mutationFn: (v: { campoId: string; valor?: string }) => conferir({ data: v }),
    onSuccess: () => atualizar(),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao conferir"),
  });

  const mutFaixa = useMutation({
    mutationFn: (v: { faixaId: string; desfazer: boolean }) =>
      v.desfazer ? desfazerFaixa({ data: { faixaId: v.faixaId } }) : conferirUmaFaixa({ data: { faixaId: v.faixaId } }),
    onSuccess: () => atualizar(),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao conferir o degrau"),
  });

  const mutDesfazer = useMutation({
    mutationFn: (campoId: string) => desfazer({ data: { campoId } }),
    onSuccess: () => atualizar(),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao desfazer"),
  });

  // A aba nasce no clique; a URL de 60s só existe depois do await.
  async function verDocumento(chave: string, documentoId: string | null, pagina: number | null) {
    if (!documentoId) return;
    const janela = window.open("", "_blank");
    if (!janela) {
      toast.error("O navegador bloqueou a janela. Libere pop-ups para este site.");
      return;
    }
    janela.opener = null;
    setAbrindo(chave);
    try {
      const { url } = await pegarLink({ data: { documentoId } });
      janela.location.replace(urlComPagina(url, pagina));
    } catch (e) {
      janela.close();
      toast.error(e instanceof Error ? e.message : "Falha ao abrir o documento");
    } finally {
      setAbrindo((atual) => (atual === chave ? null : atual));
    }
  }

  const verNoPdf = (c: CampoFicha) => verDocumento(c.id, c.documentoId, c.pagina);

  if (isLoading) return <div className="py-10 text-center text-muted-foreground">Carregando ficha…</div>;
  if (error || !data) {
    return (
      <div className="py-10 text-center text-warning">
        {error instanceof Error ? error.message : "Contrato não encontrado."}
      </div>
    );
  }

  // Do gabarito da categoria, e de mais lugar nenhum. `null` = não consegui ler
  // o gabarito; os mapas ficam vazios e a tela mostra o nome do campo.
  // Sem `useMemo`: este ponto fica DEPOIS dos returns antecipados da tela, e
  // hook depois de return condicional é proibido. Montado uma vez por render,
  // nunca dentro do `map` dos cartões.
  const rotulos = new Map((data?.gabarito ?? []).map((g) => [g.campo, g.rotulo]));
  const ordemDoGabarito = new Map((data?.gabarito ?? []).map((g) => [g.campo, g.ordem]));

  const campos = ordenarCampos(data.campos, ordemDoGabarito) as CampoFicha[];
  /** `null` = a consulta falhou; nesse caso NÃO desligamos nada. */
  const devolucoes = data.devolucoesAbertas;
  const impedidoPorDevolucao = devolucoes !== null && devolucoes.length > 0;
  const alvos = alvosDoLote(campos);
  const unidade = units.find((u) => u.id === data.contrato.unitId)?.name ?? data.contrato.unitId;
  const subDaFicha = catalogoAc?.subcategorias.find((x) => x.key === data.subcategoria);
  const extraido = textoExtraidoEm(data.contrato.extraidoEm, data.contrato.modelo);
  const cadastro = (data.cadastro ?? null) as CadastroDoExtra | null;
  const temCadastro = !!data.contrato.extraId && !!cadastro;
  const regime = data.contrato.regimePagamento;
  const deslocamento = deslocamentoDoRegime(regime);
  const faixas = temCadastro ? avisoFaixas(cadastro!.faixas) : null;

  const porNome = new Map(campos.map((c) => [c.campo, c] as const));

  // Os degraus: o contrato manda, o cadastro tem — e a conta é feita aqui, sem
  // escrever nada. A âncora vem do valor lido para `aluguel_mensal`.
  const aluguelLido = porNome.get("aluguel_mensal")?.valorNum ?? null;
  const degraus = data.faixas as FaixaDaFicha[];
  const converteu =
    degraus.length > 0 && temCadastro && cadastro!.startYear != null && cadastro!.startMonth != null && aluguelLido != null
      ? stepsEsperados({
          faixas: degraus,
          aluguelBase: aluguelLido,
          inicio: { ano: cadastro!.startYear!, mes: cadastro!.startMonth! },
          fim:
            cadastro!.endYear != null && cadastro!.endMonth != null
              ? { ano: cadastro!.endYear, mes: cadastro!.endMonth }
              : null,
          regime,
        })
      : null;
  const vd = vereditoDoContrato({
    rotulos,
    campos,
    cadastro: temCadastro ? cadastro : null,
    faixas: degraus,
    steps: data.cadastro?.steps ?? [],
    regime,
    aluguelLido,
    faixasAviso: data.faixasAviso,
  });
  const vEscalonamento: VereditoEscalonamento = vd.escalonamento;
  const frases = frasesDoVeredito(vEscalonamento);
  const avisoNaoAncorado = avisoFaixasNaoAncoradas(data.faixasAviso);

  const placar = placarCadastro(vd.resumo);
  const SUSTENTA: Record<AlvoCorrecao, string[]> = {
    aluguel: ["aluguel_mensal"],
    vigencia: ["inicio_vigencia", "prazo_meses"],
    escalonamento: ["aluguel_mensal", "inicio_vigencia"],
  };

  function alvoDoCampo(campo: string): AlvoCorrecao | null {
    if (campo === "aluguel_mensal") return "aluguel";
    if (campo === "inicio_vigencia" || campo === "prazo_meses") return "vigencia";
    return null;
  }

  function abrirProposta(alvo: AlvoCorrecao) {
    if (!cadastro) return;
    if (alvo === "escalonamento") {
      if (!converteu || cadastro.startYear == null || cadastro.startMonth == null || aluguelLido == null) return;
      const inicio = { ano: cadastro.startYear, mes: cadastro.startMonth };
      const fim =
        cadastro.endYear != null && cadastro.endMonth != null
          ? { ano: cadastro.endYear, mes: cadastro.endMonth }
          : null;
      const atuais: Step[] = (data!.cadastro?.steps ?? []) as Step[];
      const dre = efeitoNoDre({ antes: atuais, depois: converteu.steps, base: aluguelLido, inicio, fim });
      // Os meses do aviso de fechamento são os que MUDAM, não a vigência toda.
      const mesesQueMudam = dre.linhas.map((l) => l.ano * 12 + l.mes);
      const intervalo = mesesQueMudam.length
        ? { primeiroYm: Math.min(...mesesQueMudam), ultimoYm: Math.max(...mesesQueMudam) }
        : { primeiroYm: inicio.ano * 12 + inicio.mes, ultimoYm: inicio.ano * 12 + inicio.mes };
      const mesesDasFaixas = new Set(
        degraus
          .map((f) => mesDoPagamento(f, regime, inicio))
          .filter((m): m is { ano: number; mes: number } => !!m)
          .map((m) => m.ano * 12 + m.mes),
      );
      setProposta({
        alvo,
        titulo: `Corrigir o escalonamento do cadastro ${data!.contrato.extraLabel ?? ""}`.trim(),
        de: atuais.length ? `${atuais.length} ${atuais.length === 1 ? "degrau" : "degraus"}` : "nenhum degrau",
        para: `${converteu.steps.length} ${converteu.steps.length === 1 ? "degrau" : "degraus"}`,
        primeiroMes: rotuloPrimeiroMes(intervalo),
        meses: quantosMeses(intervalo),
        fechados: data!.mesesFechados == null ? null : fechadosNoIntervalo(data!.mesesFechados, intervalo),
        trechos: [...new Set(degraus.map((f) => (f.trecho ?? "").trim()).filter((t) => t.length > 0))],
        degraus: converteu.steps.map((st) => ({
          ano: st.year,
          mes: st.month,
          valor: st.value,
          ancora: !mesesDasFaixas.has(st.year * 12 + st.month),
        })),
        dre,
      });
      return;
    }
    const usados = SUSTENTA[alvo].map((n) => porNome.get(n)!).filter(Boolean);
    // Um trecho, dois campos, é o normal em contrato: mostra uma vez só.
    const trechos = [
      ...new Set(usados.map((k) => (k.trecho ?? "").trim()).filter((t) => t.length > 0)),
    ];
    const fechadosDe = (i: { primeiroYm: number; ultimoYm: number | null }) =>
      data!.mesesFechados == null ? null : fechadosNoIntervalo(data!.mesesFechados, i);

    if (alvo === "aluguel") {
      const k = porNome.get("aluguel_mensal");
      if (!k || k.valorNum == null) return;
      const antesV: Vigencia = {
        startYear: cadastro.startYear ?? 0,
        startMonth: cadastro.startMonth ?? 0,
        endYear: cadastro.endYear,
        endMonth: cadastro.endMonth,
      };
      const intervalo = mesesAfetados({ antes: antesV, depois: antesV });
      setProposta({
        alvo,
        titulo: `Corrigir o aluguel do cadastro ${data!.contrato.extraLabel ?? ""}`.trim(),
        de: moedaBR(cadastro.monthlyValue),
        para: moedaBR(k.valorNum),
        primeiroMes: rotuloPrimeiroMes(intervalo),
        meses: quantosMeses(intervalo),
        fechados: fechadosDe(intervalo),
        trechos,
      });
      return;
    }
    if (!regime) return;
    const nova = novaVigencia({
      valorData: porNome.get("inicio_vigencia")?.valorData ?? null,
      prazoMeses: porNome.get("prazo_meses")?.valorNum ?? null,
      deslocamento,
    });
    if (!nova || cadastro.startYear == null || cadastro.startMonth == null) return;
    const antesV: Vigencia = {
      startYear: cadastro.startYear,
      startMonth: cadastro.startMonth,
      endYear: cadastro.endYear,
      endMonth: cadastro.endMonth,
    };
    const intervalo = mesesAfetados({ antes: antesV, depois: nova });
    setProposta({
      alvo,
      titulo: `Corrigir a vigência do cadastro ${data!.contrato.extraLabel ?? ""}`.trim(),
      de: rotuloVigencia(antesV),
      para: rotuloVigencia(nova),
      primeiroMes: rotuloPrimeiroMes(intervalo),
      meses: quantosMeses(intervalo),
      fechados: fechadosDe(intervalo),
      trechos,
    });
  }

  /**
   * O que o PEDIDO permite, antes de tudo o que a ficha sabe.
   *
   * 🔴 A ordem e a regra, e ela e a mesma de `oQueOferecer`: pedido aberto
   * ganha ate de «falta conferir». Se «pedir» viesse antes, a tela ofereceria
   * um segundo pedido e o indice unico do banco recusaria — a pessoa levaria um
   * erro no lugar de uma explicacao.
   *
   * ⚠️ Passo `conferidos: true` de proposito: quem chama esta funcao ja passou
   * pelas checagens de conferencia DA FICHA, que sao mais ricas que a da regra
   * pura (campo a mao, regime, vigencia calculavel). Aqui so se pergunta o que
   * o PEDIDO impede.
   */
  function avisoDoPedido(alvo: AlvoCorrecao): AcaoCorrigir {
    if (pedidos === undefined) return null;      // ainda carregando
    const r = oQueOferecer({
      diverge: true,
      conferidos: pedidos === null ? null : true,
      pedido: pedidos?.[alvo] ?? null,
    });
    if (r.acao === "esperando") return { tipo: "aviso", texto: r.motivo };
    if (r.acao === "devolvido") {
      return { tipo: "aviso", texto: `a direção do M4 Contas devolveu: “${r.devolucao}”` };
    }
    if (r.acao === "nao_sei") return { tipo: "aviso", texto: r.motivo };
    return null;
  }

  function acaoDoCampo(c: CampoFicha, v: Veredito): AcaoCorrigir {
    if (v.tipo !== "diverge" || !temCadastro) return null;
    if (impedidoPorDevolucao) {
      return { tipo: "aviso", texto: "documento devolvido ao gerente — resolva a devolução antes de lançar" };
    }
    const alvo = alvoDoCampo(c.campo);
    if (!alvo) return null;
    const doPedido = avisoDoPedido(alvo);
    if (doPedido) return doPedido;
    const usados = SUSTENTA[alvo].map((n) => porNome.get(n));
    if (usados.some((k) => !k)) return null;
    const naoConferido = usados.some((k) => !k!.conferidoEm);
    if (naoConferido) {
      return {
        tipo: "aviso",
        texto:
          alvo === "vigencia"
            ? "confirme o início e o prazo para poder corrigir o cadastro"
            : "confirme este campo para poder corrigir o cadastro",
      };
    }
    const aMao = usados.some((k) => !!k!.valorConfirmado && k!.valorConfirmado !== k!.valorTexto);
    if (aMao) {
      return {
        tipo: "aviso",
        texto:
          "campo corrigido à mão — a correção do cadastro usa o valor normalizado que o leitor leu, e ainda não sabe ler texto digitado",
      };
    }
    if (alvo === "aluguel") {
      if (porNome.get("aluguel_mensal")?.valorNum == null) return null;
    } else {
      // Sem regime a vigência não tem mês de início defensável: o botão some e
      // no lugar dele fica o pedido da resposta.
      if (!regime) return { tipo: "aviso", texto: EXIGE_REGIME };
      if (
        !novaVigencia({
          valorData: porNome.get("inicio_vigencia")?.valorData ?? null,
          prazoMeses: porNome.get("prazo_meses")?.valorNum ?? null,
          deslocamento,
        })
      ) {
        return null;
      }
    }
    return { tipo: "botao", onClick: () => abrirProposta(alvo), ocupado: mutPedir.isPending };
  }


  /** O botão do escalonamento: só com tudo conferido e a leitura fechada. */
  function acaoDoEscalonamento(): AcaoCorrigir {
    if (impedidoPorDevolucao) {
      return { tipo: "aviso", texto: "documento devolvido ao gerente — resolva a devolução antes de lançar" };
    }
    if (vEscalonamento.tipo === "incompleto") {
      return { tipo: "aviso", texto: vEscalonamento.problemas[0] ?? "leitura incompleta" };
    }
    if (vEscalonamento.tipo !== "diverge" || !temCadastro || !converteu) return null;
    const doPedido = avisoDoPedido("escalonamento");
    if (doPedido) return doPedido;
    const naoConferidos = degraus.filter((f) => !f.conferidoEm).length;
    if (naoConferidos) {
      return {
        tipo: "aviso",
        texto: `confirme ${naoConferidos === 1 ? "o degrau que falta" : `os ${naoConferidos} degraus que faltam`} para poder corrigir o cadastro`,
      };
    }
    const usados = SUSTENTA.escalonamento.map((n) => porNome.get(n));
    if (usados.some((k) => !k)) return null;
    if (usados.some((k) => !k!.conferidoEm)) {
      return { tipo: "aviso", texto: "confirme o aluguel e o início da vigência para poder corrigir o cadastro" };
    }
    return { tipo: "botao", onClick: () => abrirProposta("escalonamento"), ocupado: mutPedir.isPending };
  }

  async function confirmarLote() {
    setLote(true);
    let feitos = 0;
    try {
      for (const c of alvos) {
        await conferir({ data: { campoId: c.id } });
        feitos += 1;
      }
      toast.success(`${feitos} ${feitos === 1 ? "campo confirmado" : "campos confirmados"}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao confirmar em lote");
    } finally {
      setLote(false);
      atualizar();
    }
  }

  // Desenho de 14/12: o que falta conferir em cima, em cartões; o que já foi conferido embaixo, uma linha por
  // campo (com Desfazer). Aluguel e vencimento seguem em cartão porque carregam os degraus e o regime.
  const pendentes = campos.filter((c) => !c.conferidoEm);
  const conferidos = campos.filter((c) => !!c.conferidoEm);
  const mostrarTrecho = (c: CampoFicha) => {
    if (c.documentoId && c.pagina != null) setNaPagina({ rotulo: rotuloCampo(c.campo, rotulos), documentoId: c.documentoId, pagina: c.pagina, trecho: c.trecho });
  };
  // Qual campo está aberto: o escolhido; se ele acabou de ser conferido, o próximo que falta depois dele na ordem
  // de antes (não necessariamente o de baixo); senão, o primeiro. Guardado no estado na hora, sem esperar um efeito.
  const idsPend = pendentes.map((c) => c.id);
  let abertoId = aberto && idsPend.includes(aberto) ? aberto : null;
  if (!abertoId && idsPend.length) {
    const antes = ordemAnterior.current;
    const i = aberto ? antes.indexOf(aberto) : -1;
    abertoId = (i >= 0 ? antes.slice(i + 1).find((id) => idsPend.includes(id)) : undefined) ?? idsPend[0]!;
  }
  if (abertoId !== aberto) setAberto(abertoId);
  else ordemAnterior.current = idsPend;
  const campoAberto = pendentes.find((c) => c.id === abertoId) ?? null;
  // Tela larga: a página ao lado já mostra o trecho do campo aberto, sem clique.
  if (telaLarga && campoAberto && trechoMostrado.current !== campoAberto.id) {
    trechoMostrado.current = campoAberto.id;
    if (campoAberto.documentoId && campoAberto.pagina != null) mostrarTrecho(campoAberto);
  }
  const posAberto = abertoId ? idsPend.indexOf(abertoId) : -1;
  const irPara = (delta: number) => {
    const j = posAberto + delta;
    if (j >= 0 && j < idsPend.length) { setEditando(null); setAberto(idsPend[j]!); }
  };
  const cartaoDoCampo = (c: CampoFicha) => {
            const citado = temCitacao(c);
            const conferido = !!c.conferidoEm;
            const emEdicao = editando === c.id || (!citado && !conferido);
            const valor = valorExibido(c);
            // Uma mutação serve os oito blocos: só o campo em voo fica travado.
            const conferindoEste = mutConferir.isPending && mutConferir.variables?.campoId === c.id;
            const desfazendoEste = mutDesfazer.isPending && mutDesfazer.variables === c.id;
            return (
              <div key={c.id} className={`space-y-2.5 rounded-[24px] border bg-white px-5 py-4 ${naPagina && naPagina.documentoId === c.documentoId && naPagina.pagina === c.pagina && naPagina.rotulo === rotuloCampo(c.campo, rotulos) ? "border-[#2878c0]" : "border-[#dbe7f3]"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-[14px] font-semibold text-[#3e5560]">{rotuloCampo(c.campo, rotulos)}</div>
                  {citado ? (
                    <span className={`rounded-full px-[13px] py-1 text-[12px] font-semibold ${SELO_CONFIANCA[c.confianca ?? ""] ?? "bg-[#e8f1fa] text-[#3e5560]"}`}>
                      confiança {c.confianca ? CONFIANCA_PT[c.confianca] ?? c.confianca : "—"}
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#fbf1df] px-[13px] py-1 text-[12px] font-semibold text-[#8a5a12]">não encontrado no contrato</span>
                  )}
                </div>

                {(citado || conferido) && (
                  <div className="font-display text-[22px] font-semibold leading-snug text-[#0f2e3d]">
                    {valor ?? <span className="text-muted-foreground">—</span>}
                  </div>
                )}

                {citado && c.trecho && !(telaLarga && !conferido) && (
                  <div className="border-l-2 border-primary/40 pl-3 py-1">
                    <p className="font-serif text-[13px] italic leading-relaxed text-foreground/85">{c.trecho}</p>
                    <div className="mt-1 text-[13px] text-[#3e5560]">
                      {procedencia(c.papelDocumento, c.pagina)}
                      {c.documentoId && (
                        <>
                          {" · "}
                          {c.pagina != null && (
                            <>
                              <button
                                onClick={() => setNaPagina({ rotulo: rotuloCampo(c.campo, rotulos), documentoId: c.documentoId!, pagina: c.pagina!, trecho: c.trecho })}
                                className="text-primary hover:underline"
                              >
                                ver o trecho na página
                              </button>
                              {" · "}
                            </>
                          )}
                          <button
                            onClick={() => void verNoPdf(c)}
                            disabled={abrindo === c.id}
                            className="text-primary hover:underline disabled:opacity-40"
                          >
                            abrir o PDF
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {c.campo === "dia_vencimento" && (
                  <PerguntaRegime
                    regime={regime}
                    respondidoEm={data.contrato.regimeDefinidoEm}
                    trecho={c.trecho}
                    ocupado={mutRegime.isPending}
                    onEscolher={(r) => mutRegime.mutate(r)}
                  />
                )}

                <div className="space-y-0.5">
                  {(() => {
                    const v = compararCampo(c, temCadastro ? cadastro : null, regime, vd.degrauNoInicio);
                    return <LinhaComparacao v={v} acao={acaoDoCampo(c, v)} />;
                  })()}
                  {c.campo === "aluguel_mensal" && faixas && (
                    <div className="text-[12px] text-muted-foreground/70">{faixas}</div>
                  )}
                </div>

                {c.campo === "aluguel_mensal" && (
                  <BlocoDegraus
                    degraus={degraus}
                    regime={regime}
                    inicio={
                      cadastro && cadastro.startYear != null && cadastro.startMonth != null
                        ? { ano: cadastro.startYear, mes: cadastro.startMonth }
                        : null
                    }
                    // O aviso de faixas não ancoradas subiu para junto do placar
                    // do cadastro, no cabeçalho — aqui ficaria duplicado.
                    aviso={null}
                    frases={frases}
                    problemas={converteu?.problemas ?? []}
                    diverge={vEscalonamento.tipo === "diverge" || vEscalonamento.tipo === "incompleto"}
                    acao={acaoDoEscalonamento()}
                    ocupado={(id) => mutFaixa.isPending && mutFaixa.variables?.faixaId === id}
                    abrindo={abrindo}
                    onConferir={(id, d) => mutFaixa.mutate({ faixaId: id, desfazer: d })}
                    onVerPdf={(f) => void verDocumento(`faixa-${f.id}`, f.documentoId, f.pagina)}
                  />
                )}



                {c.observacao && (
                  <p className="text-[14px] leading-relaxed text-[#3e5560]">
                    <span className="font-semibold">Nota do leitor:</span> {c.observacao}
                  </p>
                )}

                {!citado && !conferido && (
                  <div className="text-[11px] text-muted-foreground">{MOTIVO_SEM_CITACAO}</div>
                )}

                {emEdicao ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={rascunho[c.id] ?? (citado ? valor ?? "" : "")}
                      onChange={(e) => setRascunho((r) => ({ ...r, [c.id]: e.target.value }))}
                      placeholder={citado ? "corrigir o valor" : "digitar o valor à mão"}
                      className="min-w-[220px] flex-1 rounded-full border border-[#b9cbe0] bg-white px-5 py-2 text-[15px] outline-none focus:border-[#2878c0]"
                    />
                    <button
                      onClick={() => {
                        const v = (rascunho[c.id] ?? (citado ? valor ?? "" : "")).trim();
                        if (!v) { toast.error("Digite um valor."); return; }
                        mutConferir.mutate({ campoId: c.id, valor: v });
                        setEditando(null);
                      }}
                      disabled={conferindoEste}
                      className="rounded-full bg-[#2878c0] px-5 py-2 text-[14px] font-semibold text-white disabled:opacity-50"
                    >
                      Gravar
                    </button>
                    {citado && (
                      <button
                        onClick={() => setEditando(null)}
                        className="rounded-md px-3 py-1.5 text-[12px] text-muted-foreground hover:bg-accent"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {conferido ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-[12px] text-positive">
                          <Check className="size-3.5" /> conferido
                        </span>
                        <button
                          onClick={() => mutDesfazer.mutate(c.id)}
                          disabled={desfazendoEste}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[12px] text-muted-foreground hover:bg-accent disabled:opacity-50"
                        >
                          <Undo2 className="size-3.5" /> Desfazer conferência
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => mutConferir.mutate({ campoId: c.id })}
                          disabled={conferindoEste}
                          className="rounded-full bg-[#2878c0] px-5 py-2 text-[14px] font-semibold text-white hover:bg-[#1f6aad] disabled:opacity-50"
                        >
                          Confirmar
                        </button>
                        <button
                          onClick={() => setEditando(c.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#dbe7f3] pl-[11px] pr-5 py-2 text-[14px] font-medium text-[#0f2e3d] hover:bg-[#eef3f9]"
                        >
                          <Pencil className="size-3.5" /> Corrigir
                        </button>
                        {citado && c.documentoId && c.pagina != null && (
                          <button
                            type="button"
                            onClick={() => mostrarTrecho(c)}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#e8f1fa] pl-2.5 pr-5 py-2 text-[14px] font-semibold text-[#2878c0] hover:bg-[#dcebf8]"
                          >
                            <FileText className="size-4" aria-hidden /> {telaLarga ? "Trecho ao lado" : "Ver trecho"} · página {c.pagina}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* DS-23: a etiqueta de volta e o título na mesma linha dos botões; a unidade fica só na frase do topo. */}
        <div className="flex min-w-0 items-center gap-3">
          <EtiquetaDeVolta rotulo={subDaFicha?.nome ?? "os contratos da unidade"}>
            <Link
              to="/acordo/contratos"
              search={subDaFicha ? { unidade: data.contrato.unitId, sub: subDaFicha.key } : { unidade: data.contrato.unitId }}
            >
              <ChevronLeft className="size-4" aria-hidden />
              {subDaFicha?.nome ?? "Contratos"}
            </Link>
          </EtiquetaDeVolta>
          <h1 className="font-display flex min-w-0 items-center gap-3 truncate text-[30px] font-bold text-[#0b3a5e]">
            <span aria-hidden="true" className="h-[0.85em] w-[5px] shrink-0 rounded-[3px] bg-[#2878c0]" />
            <span className="truncate">{data.contrato.identificador}</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAdicionando(true)}
            className="rounded-full bg-[#2878c0] px-[25px] py-2.5 text-[15px] font-semibold text-white hover:bg-[#1f6aad]"
          >
            + Adicionar documento
          </button>
          <BotaoExpandir />
        </div>
      </div>

      <Sheet open={adicionando} onOpenChange={(v) => { if (!v) setAdicionando(false); }}>
        <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-[600px] [&>button.absolute]:hidden">
          <SheetTitle className="sr-only">
            Adicionar documento — {data.contrato.identificador}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Envie mais um documento para este contrato.
          </SheetDescription>
          <ImportarContratoPanel
            destino={{
              unitId: data.contrato.unitId,
              unidade,
              perfil: ehPerfil(data.perfil) ? data.perfil : null,
              subcategoria: ehPerfil(data.perfil) ? undefined : catalogoAc?.subcategorias.find((x) => x.key === data.subcategoria),
              extraId: data.contrato.extraId,
              titulo: data.contrato.identificador,
              vigencia: "",
              valor: "",
              contratoId: data.contrato.id,
            }}
            onClose={() => setAdicionando(false)}
            onEnviado={() => { setAdicionando(false); atualizar(); }}
          />
        </SheetContent>
      </Sheet>

      <Dialog open={!!naPagina && !telaLarga} onOpenChange={(o) => !o && setNaPagina(null)}>
        <DialogContent className="max-w-[760px] max-h-[92vh] overflow-y-auto">
          <DialogTitle className="text-[14px]">
            {naPagina?.rotulo} <span className="text-muted-foreground font-normal">· página {naPagina?.pagina}</span>
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            De onde o leitor tirou este campo. Confira o número na imagem antes de confirmar.
          </DialogDescription>
          {naPagina && (
            <PaginaComDestaque documentoId={naPagina.documentoId} pagina={naPagina.pagina} trecho={naPagina.trecho} />
          )}
        </DialogContent>
      </Dialog>


      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="min-w-0">
            <div className="text-[14px] text-[#3e5560]">
              {data.contrato.extraLabel ? `${data.contrato.extraLabel} · ` : ""}
              <span className="font-mono">{data.contrato.documentos}</span>{" "}
              {plural(data.contrato.documentos, "documento", "documentos")} ·{" "}
              <span className="font-mono">{data.contrato.paginas}</span>{" "}
              {plural(data.contrato.paginas, "página", "páginas")}
            </div>
            {extraido && <div className="mt-0.5 text-[13px] text-[#6b7f8a]">{extraido}</div>}
          </div>
        </div>
        <div className="flex items-start gap-6 text-right">

          <div>
            <div className="text-[13px] font-semibold text-[#3e5560]">Andamento</div>
            <div className="font-display text-[24px] font-bold text-[#0b3a5e]">{andamentoConferencia(campos)}</div>
          </div>
          <div>
            <div className="text-[13px] font-semibold text-[#3e5560]">Cadastro</div>
            {temCadastro ? (
              <div
                className={`font-mono text-xl ${placar.tom === "ok" ? "text-positive" : placar.tom === "aviso" ? "text-warning" : "text-muted-foreground"}`}
              >
                {placar.texto}
              </div>
            ) : (
              <div className="text-xl text-muted-foreground/70">sem cadastro ligado</div>
            )}
            {vd.degrausNaoLidos && (
              <>
                <div className="text-[12px] text-warning mt-0.5">Degraus não lidos — não dá para conciliar</div>
                {avisoNaoAncorado && (
                  <div className="text-[11px] text-muted-foreground max-w-[320px]">{avisoNaoAncorado}</div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div
        className="rounded-[20px] border border-[#dbe7f3] bg-white px-5 py-3 text-[13px] leading-relaxed text-[#3e5560]"
      >
        {avisoDeLimites({
          gabarito: data.gabarito,
          // Degraus dos DOIS lados: o contrato pode escalonar sem o cadastro
          // saber, e o cadastro pode ter `meta.steps` sem o contrato ter sido
          // lido ainda. A comparação roda se qualquer um dos dois tiver.
          temDegraus: degraus.length > 0 || (cadastro?.faixas ?? 0) > 0,
          documentos: data.contrato.documentos,
          temCadastro,
        })}
      </div>

      {/* Aviso ACIMA dos botões de corrigir: o gatilho do banco recusa o
          lançamento com devolução aberta — o Diretor tem de ver antes. */}
      {devolucoes === null && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-warning">
          Não foi possível conferir se há devolução aberta nesta cadeia. Os botões seguem
          disponíveis — se houver devolução, o banco recusa o lançamento.
        </div>
      )}
      {devolucoes !== null && devolucoes.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 space-y-1">
          <div className="text-[12px] text-warning font-medium">
            O lançamento está impedido até a devolução ser resolvida.
          </div>
          {devolucoes.map((d) => (
            <div key={d.documentoId} className="text-[12px] text-warning">
              {(d.papelDocumento ? PAPEL_LABEL[d.papelDocumento as PapelDoc] ?? d.papelDocumento : "Documento")}
              {" devolvido em "}
              {new Date(d.devolvidoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              {" — "}
              {d.motivo}
            </div>
          ))}
        </div>
      )}


      {alvos.length > 0 && (
        <button
          onClick={() => void confirmarLote()}
          disabled={lote}
          className="rounded-full border border-[#2878c0] px-5 py-2 text-[14px] font-semibold text-[#2878c0] hover:bg-[#eef3f9] disabled:opacity-50"
        >
          {lote ? "Confirmando…" : rotuloBotaoLote(alvos.length)}
        </button>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="min-w-0 space-y-6">
      {campos.length === 0 ? (
        <div className="rounded-[24px] border border-[#dbe7f3] bg-white px-4 py-8 text-center text-[#6b7f8a]">
          Este contrato ainda não tem campos lidos.
        </div>
      ) : (
        <div className="space-y-6">
          {pendentes.length > 0 && (
            <div
              className="space-y-3"
              onKeyDown={(e) => {
                const alvo = e.target as HTMLElement;
                if (alvo.closest("input, textarea, select")) return;
                if (e.key === "ArrowDown") { e.preventDefault(); irPara(1); }
                if (e.key === "ArrowUp") { e.preventDefault(); irPara(-1); }
              }}
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-[18px] font-semibold text-[#0b3a5e]">Para conferir</h2>
                <div className="flex items-center gap-2 text-[15px] text-[#3e5560]">
                  <button type="button" onClick={() => irPara(-1)} disabled={posAberto <= 0} aria-label="Campo anterior" className="grid size-8 place-items-center rounded-full border border-[#c9dcef] bg-white text-[#0b3a5e] hover:bg-[#f3f8fd] disabled:opacity-40">
                    <ChevronLeft className="size-4" />
                  </button>
                  <span aria-live="polite">{posAberto + 1} de {pendentes.length}</span>
                  <button type="button" onClick={() => irPara(1)} disabled={posAberto >= pendentes.length - 1} aria-label="Próximo campo" className="grid size-8 place-items-center rounded-full border border-[#c9dcef] bg-white text-[#0b3a5e] hover:bg-[#f3f8fd] disabled:opacity-40">
                    <ChevronRight className="size-4" />
                  </button>
                </div>
                <div className="ml-auto flex items-center gap-2 text-[13px] text-[#3e5560]">
                  <span aria-hidden className="h-1.5 w-[160px] overflow-hidden rounded-full bg-[#c9dcef]">
                    <span className="block h-full rounded-full bg-[#2878c0]" style={{ width: `${Math.round((conferidos.length / campos.length) * 100)}%` }} />
                  </span>
                  {conferidos.length} de {campos.length} conferidos
                </div>
              </div>
              {campoAberto && <div className="rounded-[24px] ring-[1.5px] ring-[#2878c0]">{cartaoDoCampo(campoAberto)}</div>}
              {pendentes.length > 1 && (
                <div className="overflow-hidden rounded-[24px] border border-[#dbe7f3] bg-white">
                  {pendentes.filter((c) => c.id !== abertoId).map((c) => {
                    const citado = temCitacao(c);
                    return (
                      <div key={c.id} className="flex items-center gap-3 border-b border-[#e3ebf3] px-5 py-3 last:border-b-0 hover:bg-[#f7fafd]">
                        <button
                          type="button"
                          onClick={() => { setEditando(null); setAberto(c.id); }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <ChevronRight className="size-4 shrink-0 text-[#6b7f8a]" aria-hidden />
                          <span className="w-[170px] shrink-0 text-[14px] font-medium text-[#3e5560]">{rotuloCampo(c.campo, rotulos)}</span>
                          <span className={`min-w-0 flex-1 truncate text-[15px] font-semibold ${citado ? "text-[#0b3a5e]" : "text-[#6b7f8a]"}`}>
                            {citado ? valorExibido(c) ?? "—" : "não encontrado no contrato"}
                          </span>
                          {citado && c.confianca && (
                            <span className={`shrink-0 text-[12px] font-semibold ${c.confianca === "alta" ? "text-[#3e5560]" : c.confianca === "baixa" ? "text-[#b4332b]" : "text-[#8a5a12]"}`}>
                              {CONFIANCA_PT[c.confianca] ?? c.confianca}
                            </span>
                          )}
                        </button>
                        {citado && c.documentoId && c.pagina != null && (
                          <button
                            type="button"
                            onClick={() => { setEditando(null); setAberto(c.id); trechoMostrado.current = c.id; mostrarTrecho(c); }}
                            className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#2878c0] hover:underline"
                          >
                            <FileText className="size-[15px]" aria-hidden /> ver trecho
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {conferidos.length > 0 && !(verConferidos || pendentes.length === 0) && (
            <button
              type="button"
              onClick={() => setVerConferidos(true)}
              className="flex w-full items-center gap-2 rounded-[24px] border border-[#dbe7f3] bg-white px-5 py-4 text-left hover:bg-[#f7fafd]"
            >
              <Check className="size-4 text-[#2878c0]" aria-hidden />
              <span className="text-[16px] font-semibold text-[#0b3a5e]">Conferidos <span className="font-normal text-[#3e5560]">· {conferidos.length}</span></span>
              <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-semibold text-[#2878c0]">mostrar <ChevronDown className="size-4" aria-hidden /></span>
            </button>
          )}
          {conferidos.length > 0 && (verConferidos || pendentes.length === 0) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[18px] font-semibold text-[#0b3a5e]">
                  Conferidos <span className="font-normal text-[#3e5560]">· {conferidos.length}</span>
                </h2>
                {pendentes.length > 0 && (
                  <button type="button" onClick={() => setVerConferidos(false)} className="ml-auto text-[13px] font-semibold text-[#2878c0] hover:underline">
                    esconder
                  </button>
                )}
              </div>
              <div className="overflow-hidden rounded-[24px] border border-[#dbe7f3] bg-white">
                {conferidos.filter((c) => !CAMPO_COM_BLOCO.has(c.campo)).map((c) => {
                  const desfazendoEste = mutDesfazer.isPending && mutDesfazer.variables === c.id;
                  return (
                    <div key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#e3ebf3] px-5 py-3 last:border-b-0">
                      <Check className="size-4 shrink-0 text-[#2878c0]" aria-label="conferido" />
                      <span className="min-w-[180px] text-[14px] font-semibold text-[#3e5560]">{rotuloCampo(c.campo, rotulos)}</span>
                      <span className="min-w-0 flex-1 text-[15px] text-[#0f2e3d]">{valorExibido(c) ?? "—"}</span>
                      {c.documentoId && c.pagina != null && (
                        <button
                          type="button"
                          onClick={() => setNaPagina({ rotulo: rotuloCampo(c.campo, rotulos), documentoId: c.documentoId!, pagina: c.pagina!, trecho: c.trecho })}
                          className="text-[13px] font-medium text-[#2878c0] hover:underline"
                        >
                          ver trecho
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => mutDesfazer.mutate(c.id)}
                        disabled={desfazendoEste}
                        className="inline-flex items-center gap-1 rounded-full pl-[7px] pr-[15px] py-1 text-[13px] text-[#3e5560] hover:bg-[#eef3f9] disabled:opacity-50"
                      >
                        <Undo2 className="size-3.5" /> Desfazer
                      </button>
                    </div>
                  );
                })}
              </div>
              {conferidos.filter((c) => CAMPO_COM_BLOCO.has(c.campo)).map((c) => cartaoDoCampo(c))}
            </div>
          )}
        </div>
      )}

      </div>

      {telaLarga && (
        <aside className="sticky top-0 self-start space-y-3 rounded-[24px] border border-[#dbe7f3] bg-white p-4" aria-label="Trecho do contrato">
          {naPagina ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[15px] font-semibold text-[#0f2e3d]">{naPagina.rotulo}</div>
                  <div className="text-[13px] text-[#6b7f8a]">página {naPagina.pagina} · confira o número na imagem antes de confirmar</div>
                  <button
                    type="button"
                    onClick={() => void verDocumento(`lado-${naPagina.documentoId}`, naPagina.documentoId, naPagina.pagina)}
                    className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#2878c0] hover:underline"
                  >
                    Abrir o PDF <ExternalLink className="size-3.5" aria-hidden />
                  </button>
                </div>
                <button type="button" onClick={() => setNaPagina(null)} aria-label="Fechar o trecho" className="rounded-full p-1.5 text-[#6b7f8a] hover:bg-[#eef3f9]">
                  <X className="size-4" />
                </button>
              </div>
              <PaginaComDestaque documentoId={naPagina.documentoId} pagina={naPagina.pagina} trecho={naPagina.trecho} />
            </>
          ) : (
            <div className="px-2 py-10 text-center text-[14px] text-[#6b7f8a]">
              Clique em «ver trecho» de um campo para ver aqui de onde o leitor tirou o valor.
            </div>
          )}
        </aside>
      )}
      </div>

      {/* Os arquivos da cadeia moram aqui desde 14/12 (antes só na lista): Abrir, Baixar,
          Reenviar para leitura, Devolver e Remover — com as mesmas perguntas antes de cada um. */}
      <section className="space-y-3" aria-label="Documentos do contrato">
        <h2 className="text-[18px] font-semibold text-[#0b3a5e]">
          Documentos <span className="font-normal text-[#3e5560]">· {data.contrato.documentos}</span>
        </h2>
        <div className="overflow-hidden rounded-[28px] border border-[#dbe7f3] bg-white">
          <DocumentosDaCadeia
            contratoId={data.contrato.id}
            conferidos={
              conferidos.length + (data.faixas as FaixaDaFicha[]).filter((f) => !!f.conferidoEm).length
            }
          />
        </div>
      </section>

      {/* DS-28 (14/12): a linha começa pelo QUE mudou; quem, quando e o trecho embaixo; desfazer pergunta antes. */}
      {data.correcoes == null ? (
        <section className="space-y-3 pt-2" aria-label="Correções no cadastro">
          <h2 className="text-[18px] font-semibold text-[#0b3a5e]">Correções no cadastro</h2>
          <div className="rounded-[28px] border border-[#e8c27a] bg-[#fff8ea] px-6 py-4 text-[14px] text-[#7a5a14]">
            Não consegui carregar o histórico de correções.
          </div>
        </section>
      ) : data.correcoes.length > 0 ? (
        <section className="space-y-3 pt-2" aria-label="Correções no cadastro">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0b3a5e]">
              Correções no cadastro <span className="font-normal text-[#3e5560]">· {data.correcoes.length}</span>
            </h2>
            <p className="text-[14px] text-[#3e5560]">O que já foi mudado no M4 Contas a partir deste contrato.</p>
          </div>
          <div className="overflow-hidden rounded-[28px] border border-[#dbe7f3] bg-white">
            {data.correcoes.map((r) => {
              const fmt = (d: string) => new Date(d).toLocaleString("pt-BR", {
                day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo",
              });
              const alvo = CORRECAO_ALVO[r.alvo] ?? { nome: r.alvo, icone: Pencil, volta: "O cadastro volta para" };
              const Icone = alvo.icone;
              const desfeita = r.desfeitoEm ? fmt(r.desfeitoEm) : null;
              const perguntando = desfazendoCorrecao === r.id;
              return (
                <div key={r.id} className={`border-b border-[#dbe7f3] px-6 py-[18px] last:border-b-0 ${desfeita ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-4">
                    <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[9px] bg-[#e8f1fa] text-[#2878c0]">
                      <Icone className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[16px] text-[#3e5560]">
                        <span className="font-semibold text-[#0b3a5e]">{alvo.nome}:</span>{" "}
                        {r.mudanca.detalhe ? `${r.mudanca.detalhe} ` : "de "}
                        {r.mudanca.detalhe ? r.mudanca.de : r.mudanca.de}
                        {r.mudanca.detalhe ? ", passou para " : " para "}
                        <b className={`font-bold text-[#0b3a5e] ${desfeita ? "line-through" : ""}`}>{r.mudanca.para}</b>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-[#3e5560]">
                        <span>
                          {r.aplicadoPor ? `Aplicada por ${r.aplicadoPor} · ` : "Aplicada em "}
                          {fmt(r.aplicadoEm)}
                          {r.fonte ? ` · contrato, página ${r.fonte.pagina}` : ""}
                          {desfeita ? ` · desfeita em ${desfeita}` : ""}
                        </span>
                        {r.fonte && (
                          <button
                            type="button"
                            onClick={() => setNaPagina({ rotulo: `Correção · ${alvo.nome}`, documentoId: r.fonte!.documentoId, pagina: r.fonte!.pagina, trecho: r.fonte!.trecho })}
                            className="inline-flex items-center gap-1 font-semibold text-[#2878c0] hover:underline"
                          >
                            <FileText className="size-[14px]" aria-hidden /> ver trecho
                          </button>
                        )}
                      </div>
                    </div>
                    {desfeita ? null : ehDiretor ? (
                      <button
                        type="button"
                        onClick={() => setDesfazendoCorrecao(perguntando ? null : r.id)}
                        disabled={mutDesfazerCorrecao.isPending}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#c9dcef] bg-white pl-2.5 pr-[18px] py-2 text-[14px] font-semibold text-[#0b3a5e] hover:bg-[#f3f8fd] disabled:opacity-50"
                      >
                        <Undo2 className="size-4" aria-hidden /> Desfazer
                      </button>
                    ) : (
                      /* Frase, não botão desabilitado: a guarda de verdade está no servidor. */
                      <span className="shrink-0 text-[13px] text-[#6b7f8a]">só a direção do M4 Contas desfaz</span>
                    )}
                  </div>
                  {perguntando && !desfeita && (
                    <div className="ml-[60px] mt-3 space-y-3 rounded-[20px] border border-[#dbe7f3] bg-white px-5 py-4 shadow-[0_8px_24px_rgba(11,58,94,0.12)]">
                      <div className="flex items-center gap-2 text-[16px] font-semibold text-[#0b3a5e]">
                        <AlertTriangle className="size-[18px] text-[#8a5a12]" aria-hidden /> Desfazer a correção {r.alvo === "vigencia" ? "da vigência" : r.alvo === "aluguel" ? "do aluguel" : "do escalonamento"}?
                      </div>
                      <p className="text-[14px] text-[#3e5560]">
                        {alvo.volta} {r.mudanca.de}, o valor de antes desta correção.
                      </p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setDesfazendoCorrecao(null)} className="rounded-full border border-[#c9dcef] px-5 py-2 text-[14px] font-semibold text-[#0b3a5e] hover:bg-[#f3f8fd]">
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => { mutDesfazerCorrecao.mutate(r.id); setDesfazendoCorrecao(null); }}
                          disabled={mutDesfazerCorrecao.isPending}
                          className="rounded-full bg-[#2878c0] px-5 py-2 text-[14px] font-semibold text-white hover:bg-[#1f6aad] disabled:opacity-50"
                        >
                          Desfazer a correção
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}


      {proposta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-semibold">{proposta.titulo}</h2>
            <div className="text-[13px] leading-relaxed">
              de <strong>{proposta.de}</strong>
              <br />
              para <strong>{proposta.para}</strong>
            </div>
            <div className="text-[12px] text-muted-foreground">
              O DRE recalcula de <strong>{proposta.primeiroMes}</strong> em diante —{" "}
              {proposta.meses == null
                ? "todos os meses da vigência, que é aberta"
                : contar(proposta.meses, "mês", "meses")}.
            </div>
            {proposta.fechados == null ? (
              <div className="text-[12px] text-warning">
                não consegui conferir se há mês fechado neste intervalo
              </div>
            ) : (
              proposta.fechados > 0 && (
                <div className="text-[12px] text-warning">
                  Atenção: {proposta.fechados} {proposta.fechados === 1 ? "desses meses já foi fechado" : "desses meses já foram fechados"}.
                </div>
              )
            )}

            {proposta.degraus && proposta.degraus.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Os degraus que vão para o cadastro
                </div>
                <div className="rounded-lg border border-border">
                  {proposta.degraus.map((d) => (
                    <div
                      key={`${d.ano}-${d.mes}`}
                      className="flex items-center justify-between border-b border-border/60 px-3 py-1.5 text-[12px] last:border-b-0"
                    >
                      <span>
                        {rotuloMes(d.ano, d.mes)}
                        {d.ancora && (
                          <span className="ml-1.5 text-muted-foreground/70">
                            (âncora — o valor que já vale no início da vigência)
                          </span>
                        )}
                      </span>
                      <span className="font-mono">{moeda(d.valor)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {proposta.dre && (
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">O que muda no DRE</div>
                {proposta.dre.linhas.length === 0 ? (
                  <div className="text-[12px] text-muted-foreground">nenhum mês muda de valor.</div>
                ) : (
                  <>
                    <div className="rounded-lg border border-border">
                      {proposta.dre.linhas.map((l) => (
                        <div
                          key={`${l.ano}-${l.mes}`}
                          className="flex items-center justify-between border-b border-border/60 px-3 py-1.5 text-[12px] last:border-b-0"
                        >
                          <span>{rotuloMes(l.ano, l.mes)}</span>
                          <span className="font-mono">
                            {moeda(l.de)} → {moeda(l.para)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="text-[12px]">
                      soma das diferenças: <strong className="font-mono">{moeda(proposta.dre.total)}</strong>
                      {proposta.dre.parou && (
                        <span className="text-warning">
                          {" "}
                          — a vigência é aberta e eu parei de somar depois de {TETO_MESES_DRE} meses.
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {proposta.trechos.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Justificativa, do contrato</div>
                {proposta.trechos.map((t, i) => (
                  <p
                    key={i}
                    className="border-l-2 border-primary/40 pl-3 font-serif text-[13px] italic leading-relaxed text-foreground/85"
                  >
                    {t}
                  </p>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                onClick={() => mutPedir.mutate(proposta)}
                disabled={mutPedir.isPending}
                className="rounded-lg border border-primary px-3.5 py-2 text-[13px] font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
              >
                {mutPedir.isPending ? "Enviando…" : "Solicitar correção ao M4 Contas"}
              </button>
              <button
                onClick={() => setProposta(null)}
                disabled={mutPedir.isPending}
                className="rounded-lg px-3 py-2 text-[13px] text-muted-foreground hover:bg-accent disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
