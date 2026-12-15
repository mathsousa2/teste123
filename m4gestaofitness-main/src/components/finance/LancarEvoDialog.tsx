import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2, AlertTriangle, Lock, ArrowRight, Check } from "lucide-react";
import {
  evoConferencia,
  evoAplicarNoDre,
  type EvoDreRow,
  type EvoPreviewResponse,
  type EvoDumpDepositsResponse,
} from "@/lib/integrations/evo.functions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { MONTHS_FULL } from "@/lib/finance/schema";
import { janelaCompetencia } from "@/lib/integrations/evoCompetencia";
import { MoneyInput } from "@/components/app/MoneyInput";
import {
  MOTIVOS,
  LINHAS_SUBSTITUIVEIS,
  TOL,
  ajusteAtivo,
  ajustePronto,
  estadoGravar,
  linhasParaGravar,
  previaEhDoMes,
  receitaTotal,
  veredicto as calcVeredicto,
  type Ajuste,
  type LinhaEvo,
  type LinhaGravavel,
  type MotivoAjuste,
  type Veredicto,
} from "@/lib/finance/conferenciaEvo";

const fmtBRL = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(v || 0);

const LABELS: Record<EvoDreRow, string> = {
  vendas: "Vendas",
  gympass: "GymPass",
  totalpass: "TotalPass",
  taxas: "Taxas de cartão / maquininha",
  inadimplencia: "Inadimplência do mês",
};

/**
 * As cores deste diálogo, em TOKEN (leva 2e, 16/09/2026). Até a 2d o arquivo inteiro falava em
 * `amber-500`/`emerald-500`/`sky-500`/`red-500` — literais do Tailwind, dívida herdada; trocar uma caixa
 * só seria «diferente por acidente», então trocou-se tudo de uma vez. Quatro vozes, e cada uma com o
 * token que a skill design-m4 nomeia:
 *
 *   aviso    → `--warning`      o que bloqueia ou pede atenção («mês fechado», «importação parcial»,
 *                               prévia de outro mês, «o que ainda falta», «Escolha um motivo»);
 *   positivo → `--positive`     o que confere ou foi gravado («importação completa», «mês aberto», «novo»);
 *   conflito → `--destructive`  o DRE diz um número e o EVO diz outro — é o alerta, distinto do vermelho
 *                               de marca (`--primary` reprova como texto: 2,76:1 sobre `--card`);
 *   nota     → fundo `--foreground` a 6 % sobre `--card` (`NOTA_FUNDO`): informação sem alarme — o painel
 *                               «Discordo deste valor» (texto em `--muted-foreground`) e o selo «ajustado»
 *                               (texto em `--foreground`, como todo chip). É UMA forma para «nota», declarada
 *                               aqui; `CHART_PALETTE` ficou de fora de propósito — cor de série de gráfico
 *                               não é cor de estado.
 *
 * Chip (`Selo`): fundo tênue + `text-foreground` — a receita da skill, a mesma do `Chip` do portal
 * (`color-mix(in srgb, <cor> 18%, var(--card))`): 11,15:1 (aviso), 12,09:1 (positivo), 12,94:1 (conflito).
 * ⚠️ É a SEGUNDA voz de chip do app: o chip «Mês fechado» de Lançamentos e dezenas de sítios põem o token
 * no texto (`bg-warning/10 text-warning`). Escolher UMA forma para o Finance é rodada própria (revisão 2e).
 * Caixa: `border-<token>/40 bg-<token>/10` — a borda e o fundo das 25 caixas do app (Lançamentos «Mês
 * fechado», Resumo «Fechar mesmo assim», Projeção, Legal). ⚠️ O TEXTO aqui fica em `--foreground`
 * (14,93:1 sobre `bg-warning/10` em iron-0), e isso SAI da régua: 22 dessas caixas — todas as do Finance —
 * põem o texto em `text-warning` (10,19:1); só as 3 do Legal ficam em foreground. Era assim antes da leva
 * (as caixas amber não tinham cor de texto) e a leva preservou a voz: o texto destas caixas é instrução
 * de parágrafo inteiro (prévia de outro mês, «O que ainda falta»), e o amarelo vai no ícone. Trocar para
 * `text-warning` e falar na voz das 22 é decisão do Gustavo, não desta leva. `text-<token>` só em ícone e
 * numa frase, onde o contraste sobre o fundo REAL (o diálogo é `bg-background` = iron-0) passa de 4,5:1 —
 * medido na leva 2e: `--warning` 12,09:1 sobre iron-0, 10,19:1 sobre `bg-warning/10`, 9,87:1 sobre o
 * fundo da nota; `--muted-foreground` 4,90:1 sobre o fundo da nota. A caixa «incompleta» fica DENTRO da
 * nota, e o fundo real dela é a nota: `bg-warning/10` sobre #222225 compõe #383229 — foreground 11,56:1,
 * ícone `text-warning` 7,89:1, borda `warning/40` 2,74:1 contra a nota (o fundo é o sinal, não a borda).
 * O chip de motivo selecionado usa a forma de «selecionado» do app (`border-foreground/40 bg-accent
 * text-foreground`, o toggle «Só terceiros» de Lançamentos): 12,57:1.
 * Hierarquia: a caixa de aviso (que bloqueia) fala mais alto que a nota; o selo «conflito» mais que «confere».
 */
type Tom = "aviso" | "positivo" | "conflito" | "nota" | "neutro";

/** O fundo da «nota» — a única forma, usada no painel de ajuste e no selo «ajustado». */
const NOTA_FUNDO = "color-mix(in srgb, var(--foreground) 6%, var(--card))";

const TOM_DO_SELO: Record<Tom, { classe: string; fundo?: string }> = {
  aviso: { classe: "border-transparent text-foreground", fundo: "color-mix(in srgb, var(--warning) 18%, var(--card))" },
  positivo: { classe: "border-transparent text-foreground", fundo: "color-mix(in srgb, var(--positive) 18%, var(--card))" },
  conflito: { classe: "border-transparent text-foreground", fundo: "color-mix(in srgb, var(--destructive) 18%, var(--card))" },
  nota: { classe: "border-transparent text-foreground", fundo: NOTA_FUNDO },
  neutro: { classe: "border-border text-muted-foreground" },
};

/** As caixas: borda e fundo como as do app (Lançamentos, Resumo); o texto fica em foreground — ver o docblock acima. */
const CAIXA_AVISO = "border-warning/40 bg-warning/10";
const CAIXA_POSITIVA = "border-positive/40 bg-positive/10";
const CAIXA_CONFLITO = "border-destructive/40 bg-destructive/10";

const VEREDICTO_UI: Record<Veredicto, { texto: string; tom: Tom }> = {
  novo: { texto: "novo", tom: "positivo" },
  confere: { texto: "confere", tom: "neutro" },
  conflito: { texto: "conflito", tom: "conflito" },
  ajustado: { texto: "ajustado", tom: "nota" },
  "sem-evo": { texto: "o EVO não tem", tom: "neutro" },
};

function Selo({ children, tom }: { children: React.ReactNode; tom: Tom }) {
  const t = TOM_DO_SELO[tom];
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[11px] leading-4 ${t.classe}`}
      style={t.fundo ? { background: t.fundo } : undefined}
    >
      {children}
    </span>
  );
}

/**
 * «2026, 6» → «julho/2026» — a grafia com que este diálogo já fala o mês (`periodo`, o botão de
 * abrir) e com que as travas (d) e (e) o dizem. O aviso «a prévia é de outro mês» é justamente o
 * lugar em que a pessoa compara dois meses de relance: não pode ser a terceira grafia da tela.
 */
function nomeMes(year: number, month: number) {
  return `${MONTHS_FULL[month].toLowerCase()}/${year}`;
}

/**
 * «2026-08-01» → «01/08». Recebe a data CIVIL de `janelaCompetencia` (São Paulo),
 * sem passar por `Date`: um `Date.UTC` lido com `getDate()` num navegador de São
 * Paulo mostrava «31/07 → 30/08» para agosto (medido em produção, 16/09/2026).
 */
function ddmmCivil(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/** Rótulo de seção do diálogo — a forma é a mesma para as quatro. */
function RotuloSecao({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </div>
  );
}

export interface LancarEvoDialogProps {
  unitId: string;
  unitName: string;
  year: number;
  month: number;
  /**
   * Prévia completa — formas de pagamento, contagem, completude, e os valores que viram linha.
   * 🔴 Os valores a gravar (`novos`) nascem DAQUI, dentro do diálogo — não são prop. A barreira
   * `previaEhDoMes` confere `preview.year/month`; se o payload viesse por outra prop, nada garantiria
   * que ele é da mesma prévia que passou na barreira (revisão da leva 2d).
   */
  preview?: EvoPreviewResponse;
  /** Diagnóstico da última varredura desta unidade (descartes). */
  diag?: EvoDumpDepositsResponse;
  /** Continuar a importação de onde parou. */
  onContinuarImportacao?: () => void;
}

/** Os valores que viram linha do DRE, lidos da prévia — a MESMA que a barreira confere. */
function valoresDaPrevia(preview: EvoPreviewResponse | undefined): Record<EvoDreRow, number> {
  return {
    vendas: preview?.lineTotals.vendas ?? 0,
    gympass: preview?.lineTotals.gympass ?? 0,
    totalpass: preview?.lineTotals.totalpass ?? 0,
    taxas: preview?.totalFees ?? 0,
    inadimplencia: preview?.inadimplencia ?? 0,
  };
}

export function LancarEvoDialog({
  unitId,
  unitName,
  year,
  month,
  preview,
  diag,
  onContinuarImportacao,
}: LancarEvoDialogProps) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [gravado, setGravado] = useState<LinhaEvo[] | null>(null);
  const [sel, setSel] = useState<Record<LinhaEvo, boolean>>({
    vendas: true,
    // Dedução da receita (grupo 02): nasce marcada — sem ela a Receita Líquida
    // fica acima do real (R$ 10.237,30 em ago/2026 de RDP, medido em 16/09).
    inadimplencia: true,
    gympass: false,
    totalpass: false,
    taxas: false,
  });
  const [ajustes, setAjustes] = useState<Partial<Record<LinhaEvo, Ajuste | null>>>({});
  const [aberto, setAberto] = useState<Partial<Record<LinhaEvo, boolean>>>({});

  const confFn = useServerFn(evoConferencia);
  const aplicarFn = useServerFn(evoAplicarNoDre);

  // 🔴 A barreira ANTES do botão: a prévia tem de ser do mês que este diálogo diz gravar. O
  // servidor grava o que a tela mandar; em 16/09 o diálogo de julho abriu com a prévia de
  // setembro e o «Substituir» teria gravado setembro dentro de julho (registro 2026-09-16_0246).
  // Prévia de outro mês (ou nenhuma): nada de linhas, nada de botão de gravar — só o aviso, que
  // nomeia o botão da página que resolve («Conferir e lançar julho no DRE»). A página de hoje só
  // monta o diálogo com a prévia do mês; os dois ramos são a defesa para qualquer outro chamador.
  const previaDoMes = previaEhDoMes(preview, year, month);
  const mesDaTela = nomeMes(year, month);
  const botaoDaPrevia = `«Conferir e lançar ${MONTHS_FULL[month].toLowerCase()} no DRE»`;
  const avisoPrevia = previaDoMes
    ? null
    : preview
      ? `A prévia é de ${nomeMes(preview.year, preview.month)}; refaça a conferência de ${mesDaTela} — o botão ${botaoDaPrevia}, acima.`
      : `Não há prévia de ${mesDaTela} — clique em ${botaoDaPrevia} primeiro.`;
  // Os valores a gravar saem da prévia que passou na barreira — nunca de outra fonte.
  const novos = useMemo(() => valoresDaPrevia(preview), [preview]);

  const { data, isLoading } = useQuery({
    queryKey: ["evoConferencia", unitId, year, month],
    queryFn: () => confFn({ data: { unitId, year, month } }),
    enabled: open && previaDoMes,
  });

  useEffect(() => {
    if (open) {
      setGravado(null);
      setAjustes({});
      setAberto({});
    }
  }, [open]);

  const fechado = data?.fechado ?? false;
  // `null` = o DRE não tem a linha (§3: ausente ≠ 0). Antes de a consulta chegar, tudo é ausente.
  const atual: Record<EvoDreRow, number | null> = data?.atual ?? {
    vendas: null, gympass: null, totalpass: null, taxas: null, inadimplencia: null,
  };
  const anterior = data?.anterior ?? { vendas: 0, gympass: 0, totalpass: 0, taxas: 0, inadimplencia: 0 };
  // A trava de «parcial» vale também para o mês cuja corrida por competência
  // não chegou ao fim (`completo === false`) ou nem existe (`null`: dump antigo,
  // por recebimento, ou nenhum) — §3: mês pela metade não vira número no DRE.
  const parcial = Boolean(preview?.partial || diag?.partial || preview?.completo !== true);

  const linhasGravacao = useMemo(
    () => linhasParaGravar({ selecionadas: sel, doEvo: novos, ajustes }),
    [sel, novos, ajustes],
  );
  const ajustesProntos = LINHAS_SUBSTITUIVEIS.every(
    (k) => !sel[k] || ajustePronto(novos[k] ?? 0, ajustes[k] ?? null),
  );
  const trava = estadoGravar({ parcial, fechado, linhas: linhasGravacao, ajustesProntos });

  const mut = useMutation({
    mutationFn: () => aplicarFn({ data: { unitId, year, month, linhas: linhasGravacao } }),
    onSuccess: () => {
      setGravado(linhasGravacao.map((l) => l.rowId));
      qc.invalidateQueries({ queryKey: ["entries"] });
      qc.invalidateQueries({ queryKey: ["entriesOrigem"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      qc.invalidateQueries({ queryKey: ["agg"] });
      qc.invalidateQueries({ queryKey: ["evoConferencia", unitId, year, month] });
      toast.success("Lançado no DRE");
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao lançar"),
  });

  const periodo = `${MONTHS_FULL[month].toLowerCase()}/${year}`;
  const mesLabel = MONTHS_FULL[month].toLowerCase();
  const mesAnterior = data?.mesAnteriorLabel ?? "o mês anterior";
  // A janela de competência em datas civis de São Paulo — a mesma que o importador usa.
  const janela = janelaCompetencia(year, month);

  function setAjuste(k: LinhaEvo, patch: Partial<Ajuste>) {
    setAjustes((a) => {
      const base = a[k] ?? { valor: novos[k] ?? 0, motivo: null, texto: "" };
      return { ...a, [k]: { ...base, ...patch } };
    });
  }

  function vered(k: LinhaEvo): Veredicto {
    return calcVeredicto({ linha: k, hoje: atual[k], doEvo: novos[k] ?? 0, ajuste: ajustes[k] ?? null });
  }

  /** «Hoje no DRE»: a linha ausente imprime «—», não R$ 0,00 (§3). */
  function hojeNoDre(k: LinhaEvo): string {
    const h = atual[k];
    return h == null ? "—" : fmtBRL(h);
  }

  function valorFinal(k: LinhaEvo): number {
    const aj = ajustes[k] ?? null;
    return ajusteAtivo(novos[k] ?? 0, aj) ? aj!.valor : novos[k] ?? 0;
  }

  function variacao(k: LinhaEvo) {
    const ant = anterior[k] ?? 0;
    if (Math.abs(ant) < 0.005) return null;
    const pct = ((valorFinal(k) - ant) / ant) * 100;
    return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%`;
  }

  // Painel "o que ainda falta"
  const receitaMes = receitaTotal({
    vendas: valorFinal("vendas"),
    gympass: atual.gympass ?? 0,
    totalpass: atual.totalpass ?? 0,
  });
  const receitaAnterior = receitaTotal(anterior);
  // Ausente ou 0: nos dois casos a passe ainda não foi lançada neste mês.
  const faltamPasses =
    Math.abs(atual.gympass ?? 0) < 0.005 || Math.abs(atual.totalpass ?? 0) < 0.005;
  const passesAnterior = (anterior.gympass || 0) + (anterior.totalpass || 0);
  const unidadesSemDump = data?.unidadesSemDump ?? [];
  const mostrarPainel = faltamPasses || unidadesSemDump.length > 0;

  function LinhaSubstituivel({ k, descricao }: { k: LinhaGravavel; descricao: React.ReactNode }) {
    const v = vered(k);
    const ui = VEREDICTO_UI[v];
    const aj = ajustes[k] ?? null;
    const ativo = ajusteAtivo(novos[k] ?? 0, aj);
    return (
      <div className="rounded-lg border border-border p-3">
        <div className="flex items-start justify-between gap-3">
          <label className="flex min-w-0 items-center gap-2">
            <Checkbox
              checked={sel[k]}
              onCheckedChange={(x) => setSel((s) => ({ ...s, [k]: x === true }))}
            />
            <span className="text-sm font-medium">{LABELS[k]}</span>
            <Selo tom={ui.tom}>{ui.texto}</Selo>
          </label>
          <div className="text-right">
            <div className="font-mono text-sm">{fmtBRL(valorFinal(k))}</div>
            {ativo && (
              <div className="font-mono text-[11px] text-muted-foreground line-through">
                {fmtBRL(novos[k] ?? 0)}
              </div>
            )}
          </div>
        </div>

        <div className="mt-2 space-y-2 text-xs text-muted-foreground">{descricao}</div>

        {v === "conflito" && (
          <div className={`mt-2 flex items-center gap-3 rounded-md border px-2 py-1 text-[11px] ${CAIXA_CONFLITO}`}>
            <span>
              Hoje no DRE <strong className="font-mono">{hojeNoDre(k)}</strong>
            </span>
            <ArrowRight className="size-3" />
            <span>
              Do EVO <strong className="font-mono">{fmtBRL(novos[k] ?? 0)}</strong>
            </span>
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>
            Hoje no DRE: <span className="font-mono">{hojeNoDre(k)}</span> · {mesAnterior}:{" "}
            <span className="font-mono">{fmtBRL(anterior[k] ?? 0)}</span>
            {variacao(k) && <> · {variacao(k)}</>}
          </span>
          {!aberto[k] && (
            <button
              type="button"
              className="underline underline-offset-2 hover:text-foreground"
              onClick={() => {
                setAberto((a) => ({ ...a, [k]: true }));
                if (!ajustes[k]) setAjuste(k, {});
              }}
            >
              Discordo deste valor
            </button>
          )}
        </div>

        {aberto[k] && (
          <div className="mt-3 space-y-2 rounded-md border border-border p-2" style={{ background: NOTA_FUNDO }}>
            <div className="text-[11px] text-muted-foreground">
              O EVO trouxe <span className="font-mono">{fmtBRL(novos[k] ?? 0)}</span>. Digite de
              volta esse valor para desfazer o ajuste.
            </div>
            <MoneyInput
              value={aj?.valor ?? novos[k] ?? 0}
              onCommit={(x) => setAjuste(k, { valor: x })}
              className="border-border"
            />
            <div className="flex flex-wrap gap-1">
              {MOTIVOS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAjuste(k, { motivo: m.id as MotivoAjuste })}
                  className={`rounded-full border px-2 py-0.5 text-[11px] ${
                    aj?.motivo === m.id
                      ? "border-foreground/40 bg-accent text-foreground"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {aj?.motivo === "outro" && (
              <Input
                value={aj.texto}
                onChange={(e) => setAjuste(k, { texto: e.target.value })}
                placeholder="Qual o motivo?"
                className="h-8 text-xs"
              />
            )}
            {aj?.motivo === "incompleta" && (
              <div className={`flex items-start gap-2 rounded-md border p-2 text-[11px] ${CAIXA_AVISO}`}>
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
                <div className="space-y-1">
                  <div>
                    Então o caminho é terminar a importação — o valor ajustado à mão vai ficar
                    errado de novo no mês que vem.
                  </div>
                  {onContinuarImportacao && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 text-[11px]"
                      onClick={() => {
                        setOpen(false);
                        onContinuarImportacao();
                      }}
                    >
                      Continuar a importação
                    </Button>
                  )}
                </div>
              </div>
            )}
            {ativo && !ajustePronto(novos[k] ?? 0, aj) && (
              <div className="text-[11px] text-warning">Escolha um motivo para gravar.</div>
            )}
          </div>
        )}
      </div>
    );
  }

  function LinhaSemEvo({ k }: { k: "gympass" | "totalpass" }) {
    return (
      <div className="rounded-lg border border-dashed border-border p-3 opacity-90">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Checkbox checked={false} disabled />
            <span className="text-sm font-medium text-muted-foreground">{LABELS[k]}</span>
            <Selo tom={VEREDICTO_UI["sem-evo"].tom}>o EVO não tem</Selo>
          </div>
          <div className="font-mono text-sm text-muted-foreground">—</div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {k === "gympass"
            ? "Nenhum recebimento de GymPass no EVO, e isso é o esperado: a plataforma paga por repasse mensal, não recebível a recebível. Continua sendo lançado à mão."
            : "Mesmo caso do GymPass — repasse mensal, fora do EVO. Continua sendo lançado à mão."}{" "}
          Em {mesAnterior} foram{" "}
          <span className="font-mono">{fmtBRL(anterior[k] ?? 0)}</span>.
        </p>
      </div>
    );
  }

  const grupos = preview?.groups ?? [];
  // 🔴 Só o que VIRA faturamento entra neste bruto. Somar aqui uma forma que
  // `lineTotals` deixou de fora — `Sales credit`, ou uma forma desconhecida —
  // inflaria o número que a tela explica como base da taxa. Total meio certo é
  // total errado (§3). Por competência o bruto tem recebido E em aberto.
  const grupoLancados = grupos.filter((g) => g.destino === "linha");
  const bruto = grupoLancados.reduce((s, g) => s + g.gross, 0);
  // «Nada ficou em aberto» é afirmação de medição: só vale com a corrida por
  // competência INTEIRA. Dump antigo (por recebimento, só `received`) e corrida
  // parcial também dão 0 — e esse 0 é «não sei», não «não tem» (§3).
  const inadimplenciaZero = !parcial && Math.abs(novos.inadimplencia ?? 0) <= TOL;

  return (
    <>
      <Button onClick={() => setOpen(true)}>Conferir e lançar no DRE ({periodo})</Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Conferência do EVO — {unitName}</DialogTitle>
            <DialogDescription>
              {/* Com a barreira levantada não há linha nenhuma: prometer «substitui» aqui seria
                  descrever um diálogo que não é este. */}
              {avisoPrevia ? (
                periodo
              ) : (
                <>
                  {periodo} · o valor de cada linha marcada <strong>substitui</strong> o que está hoje
                  no DRE. Nada é somado.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {avisoPrevia ? (
            <div className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${CAIXA_AVISO}`}>
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              <span data-testid="previa-de-outro-mes">{avisoPrevia}</span>
            </div>
          ) : isLoading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Lendo o que está hoje no DRE…
            </div>
          ) : gravado ? (
            <div className="space-y-3 text-sm">
              <div className={`rounded-lg border p-3 ${CAIXA_POSITIVA}`}>
                <div className="font-medium">Gravado no DRE de {periodo}</div>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {gravado.map((k) => (
                    <li key={k} className="flex justify-between gap-3">
                      <span>{LABELS[k]}</span>
                      <span className="font-mono">{fmtBRL(valorFinal(k))}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button asChild variant="secondary" className="w-full">
                <Link
                  to="/contas/lancamentos"
                  search={{ unit: unitId, year, month } as never}
                  onClick={() => setOpen(false)}
                >
                  Abrir Lançamentos de {periodo} <ArrowRight className="ml-1 size-4" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 1 — cabeçalho de saúde */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {parcial ? (
                    <Selo tom="aviso">
                      {preview?.completo === null && !preview?.partial && !diag?.partial ? "dump antigo — reimporte por competência" : "importação parcial"}
                      {diag?.daApi ? ` · ${fmtN(preview?.count ?? 0)} de ~${fmtN(diag.daApi)}` : ""}
                    </Selo>
                  ) : (
                    <Selo tom="positivo">
                      importação completa
                      {diag?.daApi ? ` · ${fmtN(preview?.count ?? 0)} de ~${fmtN(diag.daApi)}` : ""}
                    </Selo>
                  )}
                  {fechado ? (
                    <Selo tom="aviso">mês fechado</Selo>
                  ) : (
                    <Selo tom="positivo">mês aberto</Selo>
                  )}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {fmtN(preview?.count ?? 0)} recebíveis do mês · competência{" "}
                  <span className="font-mono tabular-nums">
                    {ddmmCivil(janela.start)} → {ddmmCivil(janela.end)}
                  </span>
                  {data?.ultimaImportacao && (
                    <>
                      {" "}
                      · importado em{" "}
                      <span className="font-mono tabular-nums">
                        {new Date(data.ultimaImportacao).toLocaleString("pt-BR", {
                          timeZone: "America/Sao_Paulo",
                        })}
                      </span>
                    </>
                  )}
                </div>
                {/* Sem o `/80`: sobre `bg-background` (--iron-0) o /80 media 4,22:1; cheio dá 6,00:1. */}
                {diag && (diag.descStatus || diag.descCancelado || diag.descFilial) ? (
                  <div className="text-[11px] text-muted-foreground">
                    {fmtN(diag.descStatus ?? 0)} ainda não recebidos · {fmtN(diag.descCancelado ?? 0)}{" "}
                    cancelados · descartados: {fmtN(diag.descFilial ?? 0)} de outra filial
                  </div>
                ) : null}
              </div>

              {/* 2 — receita. «Receita», não «Dinheiro»: por competência o valor
                  inclui o que ainda não caiu — a seção seguinte diz exatamente isso. */}
              <div className="space-y-2">
                <RotuloSecao>Receita · entra no resultado do mês</RotuloSecao>

                <LinhaSubstituivel
                  k="vendas"
                  descricao={
                    <>
                      <div>Tudo que o EVO vendeu no mês (competência), por forma de pagamento:</div>
                      {grupos.length > 0 && (
                        <table className="w-full text-[11px]">
                          <tbody>
                            {grupos.map((g) => (
                              <tr key={g.paymentType} className="border-b border-border/50 last:border-0">
                                <td className="py-0.5">{g.paymentType}</td>
                                <td className="py-0.5 text-right tabular-nums">{fmtN(g.count)}</td>
                                <td className="py-0.5 text-right font-mono">{fmtBRL(g.gross)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </>
                  }
                />
              </div>

              {/* 3 — dedução */}
              <div className="space-y-2">
                <RotuloSecao>Dedução · sai da receita</RotuloSecao>

                <LinhaSubstituivel
                  k="inadimplencia"
                  descricao={
                    <>
                      {inadimplenciaZero ? (
                        <div className="text-foreground">
                          <span className="font-mono tabular-nums">{fmtBRL(0)}</span> — nada vendido
                          ficou em aberto.
                        </div>
                      ) : (
                        <div>
                          O que {mesLabel} vendeu e ainda não caiu: no EVO são os «Balance due» (saldo
                          devedor de cancelamento) e os recebíveis em aberto.
                        </div>
                      )}
                      <div>
                        Entra no grupo 02 (Deduções da receita). Quando cair, a competência não muda
                        — é caixa do mês seguinte.
                      </div>
                    </>
                  }
                />
              </div>

              {/* 4 — despesa */}
              <div className="space-y-2">
                <RotuloSecao>Despesa · sai do resultado</RotuloSecao>

                <LinhaSubstituivel
                  k="taxas"
                  descricao={
                    <>
                      <div>
                        A estimativa do EVO: bruto menos líquido de cada recebível já recebido. O
                        mês vendeu <span className="font-mono">{fmtBRL(bruto)}</span> (recebido e em
                        aberto); o que está em aberto não paga taxa, e a taxa real é a do extrato.
                      </div>
                      <div>É despesa — desmarque se você já lançou por outro caminho.</div>
                    </>
                  }
                />
              </div>

              {/* 5 — repasses (receita bruta que o EVO não vê; o selo das linhas já diz «o EVO não tem») */}
              <div className="space-y-2">
                <RotuloSecao>Repasses · fora do EVO, lançados à mão</RotuloSecao>

                <LinhaSemEvo k="gympass" />
                <LinhaSemEvo k="totalpass" />
              </div>

              {/* 6 — o que ainda falta */}
              {mostrarPainel && (
                <div className={`space-y-2 rounded-lg border p-3 text-xs ${CAIXA_AVISO}`}>
                  <div className="font-medium">O que ainda falta para {mesLabel} fechar</div>
                  {faltamPasses && (
                    <p>
                      GymPass e TotalPass desta unidade — em {mesAnterior} foram{" "}
                      <span className="font-mono">{fmtBRL(passesAnterior)}</span>
                      {receitaAnterior > 0 && passesAnterior / receitaAnterior > 0.5
                        ? ", mais da metade da receita"
                        : ""}
                      . Sem elas, {mesLabel} fecha com{" "}
                      <span className="font-mono">{fmtBRL(receitaMes)}</span> de receita contra os{" "}
                      <span className="font-mono">{fmtBRL(receitaAnterior)}</span> de {mesAnterior}.
                      Lance à mão em Lançamentos.
                    </p>
                  )}
                  {unidadesSemDump.length > 0 && (
                    <p>
                      {unidadesSemDump.join(" e ")} — nada importado em {mesLabel} ainda. O mês da
                      rede está em {(data?.totalUnidades ?? 0) - unidadesSemDump.length} de{" "}
                      {data?.totalUnidades ?? 0} unidades.
                    </p>
                  )}
                </div>
              )}

              {fechado && (
                <div className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${CAIXA_AVISO}`}>
                  <Lock className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Este mês está <strong>fechado</strong>. Reabra o mês em Resumo antes de lançar.
                  </span>
                </div>
              )}
            </div>
          )}

          {!gravado && !isLoading && (
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              {avisoPrevia ? null : trava.motivo === "parcial" ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setOpen(false);
                    onContinuarImportacao?.();
                  }}
                  disabled={!onContinuarImportacao}
                >
                  {preview?.completo === null ? "Reimportar por competência" : "Continuar de onde parou"}
                </Button>
              ) : (
                <Button
                  onClick={() => mut.mutate()}
                  disabled={!trava.podeGravar || mut.isPending}
                  title={trava.motivo === "fechado" ? "Mês fechado — reabra em Resumo" : undefined}
                >
                  {mut.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      <Check className="mr-1 size-4" />
                      Substituir {linhasGravacao.length} linha
                      {linhasGravacao.length === 1 ? "" : "s"}
                    </>
                  )}
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
