import { createFileRoute, Link, redirect, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRightLeft, ChevronDown, ChevronRight, ListChecks, Loader2, Search, Undo2, X } from "lucide-react";
import {
  conciliarBancoLote,
  desfazerLoteBanco,
  getBancoConciliadoDetalhe,
  getBancoConciliadoPorLinha,
  getBancoPendentes,
  getBancoSaude,
  listBancoContrapartes,
  type BancoConciliadoLinha,
  type BancoContraparteInfo,
  type BancoContaInfo,
  type BancoPendente,
} from "@/lib/integrations/banco.functions";
import {
  chaveDre,
  correspondeBusca,
  destinosPara,
  faixaCompetencia,
  fmtDataBR,
  intervaloIds,
  janelaMes,
  rotuloDestino,
  type DestinoConciliacao,
} from "@/lib/integrations/banco";
import {
  MONTHS_FULL,
  SCHEMA,
  activeCustomRows,
  calcMonth,
  fmtBRL,
  sumGroup,
  type CustomRowRef,
  type DreGroup,
  aceitaDespesaExtra,
} from "@/lib/finance/schema";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { getEntries } from "@/lib/finance/entries.functions";
import {
  KIND_LABEL,
  combineEntries,
  effectiveMonthlyValue,
  extrasByRowForMonth,
  type Extra,
} from "@/lib/finance/combine";
import { vigenciasAtivas } from "@/lib/finance/fixedPlan";
import { GRUPO_IDS } from "@/lib/finance/reconhecimento/destino";
import { cobertura, sugestoesDoCadastro, type Sugestao } from "@/lib/finance/reconhecimento/sugestoes";
import { usePeriod } from "@/components/app/PeriodContext";
import { getRetratoDoMes } from "@/lib/finance/retratoDoMes.functions";
import { pontasDoMesDaUnidade } from "@/lib/finance/saldos.functions";
import { conferirMes, type PontasDoMes } from "@/lib/finance/pontasDoMes";
import { RetratoLeigo, RetratoTecnico } from "@/components/finance/RetratoDoMes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/app/NativeSelect";
import { MoneyInput } from "@/components/app/MoneyInput";
import { SeletorDiaMes } from "@/components/finance/SeletorDiaMes";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// ⚠️ `GRUPO_IDS` era declarado AQUI e também em `reconhecimento/destino.ts`.
//    Duas fontes para o mesmo fato é uma delas virando cópia, e cópia diverge
//    (§2.1 do CLAUDE.md). Agora vem de lá, que é quem decide o destino.

/** Kinds de cadastro que caem numa linha real do DRE (espelha ROW_KINDS de combine.ts). */
const KINDS_CADASTRO: ReadonlySet<string> = new Set(["locacao", "iptu", "financiamento", "investimento"]);

// D7 (folha de 15/09): despesa extra só em deduções, variáveis, fixos e financeiro — `da` e `caixa` não aceitam.

/** Direção de uma linha: +1 entra, −1 sai. O grupo dá o sinal; `entrada` na ficha da linha inverte. */
const sinalDaLinha = (g: DreGroup, entrada?: boolean) => ((g.papel === "receita") !== !!entrada ? 1 : -1);

export const Route = createFileRoute("/_authenticated/contas/conciliacao")({
  head: () => ({
    meta: [
      { title: "Conciliação bancária — M4 Contas" },
      {
        name: "description",
        content: "Classificação dos lançamentos do extrato Santander em linhas do DRE, extras ou fora do DRE.",
      },
      { property: "og:title", content: "Conciliação bancária — M4 Contas" },
      { property: "og:description", content: "Classificação dos lançamentos do extrato." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: ({ context }) => {
    // O beforeLoad do layout já devolveu { user, profile } — ler do contexto,
    // sem rede.
    if (context.profile.role !== "admin") throw redirect({ to: "/contas/dashboard" });
  },
  component: ConciliacaoPage,
});

function Bloco({
  titulo,
  subtitulo,
  acao,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  /** Ação à direita do cabeçalho (ex.: o botão "Selecionar vários"). */
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">{titulo}</div>
          {subtitulo && <div className="text-[11px] text-muted-foreground mt-0.5">{subtitulo}</div>}
        </div>
        {acao}
      </div>
      {children}
    </Card>
  );
}

const DESTINO_DETALHE: Record<string, string> = {
  linha: "Linha do DRE",
  extra: "Extra",
  evo: "Já veio do EVO",
  fora: "Não é DRE",
};

function LinhaPendente({
  p,
  marcado,
  multi,
  destacado,
  onClique,
  onCliqueCapture,
  onDblClique,
  onMouseDownRow,
  onToggleMarcado,
  onPointerDownRow,
  onPointerEnterRow,
}: {
  p: BancoPendente;
  marcado: boolean;
  /** Modo "Selecionar vários": caixa visível; senão, a linha inteira é o alvo. */
  multi: boolean;
  /** Citado na mensagem de erro do lote — contorno vermelho para o operador achar. */
  destacado?: boolean;
  onClique: (e: React.MouseEvent) => void;
  onCliqueCapture: (e: React.MouseEvent) => void;
  /** Atalho: abre o diálogo de destinos no centro da tela. */
  onDblClique: (e: React.MouseEvent) => void;
  /** Shift+mousedown é o que inicia a seleção de texto do navegador. */
  onMouseDownRow: (e: React.MouseEvent) => void;
  onToggleMarcado: (v: boolean) => void;
  onPointerDownRow: (e: React.PointerEvent) => void;
  onPointerEnterRow: () => void;
}) {
  const saida = p.creditoDebito === "DEBITO";
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={marcado}
      onClick={onClique}
      onClickCapture={onCliqueCapture}
      onDoubleClick={onDblClique}
      onMouseDown={onMouseDownRow}
      onPointerDown={onPointerDownRow}
      onPointerEnter={onPointerEnterRow}
      onKeyDown={(e) => {
        // Só quando o foco está na linha; dentro da caixa, quem age é ela.
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleMarcado(!marcado);
        }
      }}
      className={cn(
        "flex items-start gap-3 rounded-md px-2 py-2 cursor-pointer",
        marcado && "bg-primary/5",
        destacado && "bg-destructive/10 ring-1 ring-inset ring-destructive/60",
      )}
    >
      {multi && (
        <Checkbox
          checked={marcado}
          onCheckedChange={(v) => onToggleMarcado(v === true)}
          aria-label={`Selecionar ${p.historico}`}
          className="mt-0.5"
        />
      )}
      <span className="w-[76px] shrink-0 text-[12px] text-muted-foreground tabular-nums">
        {fmtDataBR(p.dataLancamento)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px]">{p.historico}</span>
        {(p.complemento || p.documento) && (
          <span className="block truncate text-[11px] text-muted-foreground">
            {[p.complemento, p.documento ? `Doc. ${p.documento}` : ""].filter(Boolean).join(" · ")}
          </span>
        )}
        {p.alocado > 0 && (
          <span className="block text-[11px] text-warning">
            já classificado {fmtBRL(p.alocado)} · resta {fmtBRL(p.resta)}
          </span>
        )}
      </span>
      <span
        className={cn(
          "shrink-0 text-right text-[13px] font-medium tabular-nums",
          saida ? "text-negative" : "text-positive",
        )}
      >
        {saida ? "−" : "+"}
        {fmtBRL(Math.abs(p.valor))}
      </span>
    </div>
  );
}

// ===== Diálogo de destinos (duplo clique) =====

/** Frase curta que ensina o que cada destino faz — no centro da tela cabe explicar. */
function fraseOpcaoDialogo(d: DestinoConciliacao | "dividir", sinal: string): string {
  switch (d) {
    case "linha":
      return "Diz em que linha do DRE este lançamento entra. O painel mostra o valor atual da linha.";
    case "extra":
      return sinal === "CREDITO"
        ? "Entrada extra: fica registrada no grupo do DRE que você escolher, com um nome seu."
        : "Despesa extra: fica registrada no grupo do DRE que você escolher, com um nome seu.";

    case "evo":
      return "Sai da fila sem somar — esse valor já está no DRE, lançado pelo EVO.";
    case "fora":
      return "Sai da fila e não soma no DRE — transferência entre contas, aplicação, retirada.";
    case "dividir":
      return "Classifica só uma parte do valor agora; o resto continua pendente para outro destino.";
  }
}

function DialogoDestinos({
  p,
  onFechar,
  onEscolher,
}: {
  p: BancoPendente | null;
  onFechar: () => void;
  onEscolher: (d: DestinoConciliacao | "dividir") => void;
}) {
  const opcoes = useMemo<(DestinoConciliacao | "dividir")[]>(
    () => (p ? [...destinosPara([p.creditoDebito]), "dividir"] : []),
    [p],
  );
  const saida = p?.creditoDebito === "DEBITO";
  return (
    <Dialog open={!!p} onOpenChange={(o) => (!o ? onFechar() : undefined)}>
      <DialogContent
        className="sm:max-w-md"
        onKeyDown={(e) => {
          // Teclas 1..N escolhem o destino sem tirar a mão do teclado.
          const n = Number(e.key);
          if (Number.isInteger(n) && n >= 1 && n <= opcoes.length) {
            e.preventDefault();
            onEscolher(opcoes[n - 1]);
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-base">Classificar lançamento</DialogTitle>
          {/* Só leitura para leitor de tela — o lançamento já aparece no topo do diálogo. */}
          <DialogDescription className="sr-only">
            {p
              ? `Escolha o destino do lançamento de ${fmtDataBR(p.dataLancamento)} — ${p.historico}.`
              : "Escolha o destino do lançamento do extrato."}
          </DialogDescription>
        </DialogHeader>
        {p && (
          <>
            <div className="space-y-0.5">
              <div className="text-[11px] text-muted-foreground tabular-nums">{fmtDataBR(p.dataLancamento)}</div>
              <div className="text-[13px] font-medium">{p.historico}</div>
              {p.complemento && <div className="text-[12px] text-muted-foreground">{p.complemento}</div>}
              <div
                className={cn(
                  "pt-1 text-lg font-semibold tabular-nums",
                  saida ? "text-negative" : "text-positive",
                )}
              >
                {saida ? "−" : "+"}
                {fmtBRL(Math.abs(p.valor))}
              </div>
            </div>
            <div className="space-y-1.5">
              {opcoes.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  autoFocus={i === 0}
                  onClick={() => onEscolher(d)}
                  className="flex w-full items-start gap-3 rounded-md border border-border/60 px-3 py-2 text-left transition-colors hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <kbd className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-border bg-muted text-[11px] font-medium">
                    {i + 1}
                  </kbd>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">
                      {d === "dividir" ? "Dividir valor" : rotuloDestino(d, p.creditoDebito)}
                    </span>
                    <span className="block text-[11px] leading-snug text-muted-foreground">
                      {fraseOpcaoDialogo(d, p.creditoDebito)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <div className="text-[11px] text-muted-foreground">
              Teclas 1–{opcoes.length} escolhem · Esc fecha
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ===== Painel do DRE (escolha da linha) =====

function LinhaComposicao({
  rotulo,
  valor,
  riscado,
  forte,
}: {
  rotulo: string;
  valor: number;
  /** Fixa cadastrada mas não aplicada (há lançamento manual): aparece riscada. */
  riscado?: boolean;
  forte?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12px]">
      <span className={cn("min-w-0 truncate", riscado && "line-through text-muted-foreground", forte && "font-medium")}>
        {rotulo}
      </span>
      <span
        className={cn(
          "shrink-0 tabular-nums",
          riscado && "line-through text-muted-foreground",
          forte && "font-medium",
        )}
      >
        {fmtBRL(valor)}
      </span>
    </div>
  );
}

/** Lançamentos conciliados na linha neste mês — ainda fora do DRE. */
function ConciliadoSecao({
  unitId,
  ano,
  mes0,
  rowId,
  info,
  sinal,
}: {
  unitId: string;
  ano: number;
  mes0: number;
  rowId: string;
  info: BancoConciliadoLinha;
  /** Direção da linha do DRE (`sinalDaLinha`): −1 sai, +1 entra. A RPC devolve o
   *  valor em módulo, então o sinal NÃO vem do dado — vem da linha. */
  sinal: number;
}) {
  const detalheFn = useServerFn(getBancoConciliadoDetalhe);
  const q = useQuery({
    queryKey: ["banco-conciliado-detalhe", unitId, ano, mes0, rowId],
    queryFn: () => detalheFn({ data: { unitId, ano, mes: mes0, rowId } }),
  });
  const saida = sinal < 0;
  return (
    <div className="space-y-1 pt-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Conciliado neste mês — ainda não entra no DRE
        </span>
        <span className={cn("shrink-0 text-[12px] tabular-nums", saida ? "text-negative" : "text-positive")}>
          {saida ? "−" : "+"}
          {fmtBRL(Math.abs(info.valor))}
        </span>
      </div>
      {info.substitui && (
        <span className="text-[10px] uppercase tracking-wider text-warning">substitui a fixa</span>
      )}
      {q.isLoading && <div className="text-[12px] text-muted-foreground">Carregando…</div>}
      {q.error && (
        <div className="text-[12px] text-destructive/80">
          Não foi possível carregar o que já foi conciliado neste mês: {q.error.message}
        </div>
      )}
      {q.data?.map((d) => (
        <div key={d.conciliacaoId} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[12px]">
          <span className="text-muted-foreground tabular-nums">{fmtDataBR(d.dataLancamento)}</span>
          <span>{d.historico}</span>
          {d.complemento && <span className="text-muted-foreground">{d.complemento}</span>}
          <span className={cn("tabular-nums", saida ? "text-negative" : "text-positive")}>
            {saida ? "−" : "+"}
            {fmtBRL(Math.abs(d.valor))}
          </span>
          <span className="text-muted-foreground">{DESTINO_DETALHE[d.destino] ?? d.destino}</span>
        </div>
      ))}
    </div>
  );
}

interface LinhaPainel {
  id: string;
  nome: string;
  /** `entrada` da ficha da linha (rendimentos, aportes): num grupo de saída, ela entra. */
  entrada?: boolean;
}

/**
 * Painel com o DRE do mês para escolher a linha de destino. Morre numa Sheet
 * própria (nunca dentro da barra fixa): a barra mostra o resumo e o confirmar;
 * aqui se olha a composição de cada linha e se decide.
 */
function PainelDre({
  aberto,
  onOpenChange,
  unitId,
  ano,
  mes0,
  destino,
  sinalUnico,
  hojeNoDre,
  diretoMap,
  extrasAll,
  extrasDoMes,
  fixaValores,
  customRowsData,
  conciliadoPorChave,
  conciliadoErro,
  onEscolher,
}: {
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  unitId: string;
  ano: number;
  mes0: number;
  destino: "linha" | "evo";
  sinalUnico: string | null;
  /** Mapa combinado do DRE do mês (combineEntries) — só leitura. */
  hojeNoDre: Record<string, number>;
  /** monthly_entries cru — o "lançamento manual" de cada linha. */
  diretoMap: Record<string, number>;
  extrasAll: Extra[];
  extrasDoMes: ReturnType<typeof extrasByRowForMonth> | null;
  fixaValores: Record<string, number>;
  customRowsData: CustomRowRef[];
  conciliadoPorChave: Map<string, BancoConciliadoLinha>;
  /** Erro da query de totais conciliados do mês (getBancoConciliadoPorLinha). */
  conciliadoErro: string | null;
  onEscolher: (rowId: string) => void;
}) {
  const [buscaPainel, setBuscaPainel] = useState("");
  const [expandido, setExpandido] = useState<string | null>(null);
  const buscaRef = useRef<HTMLInputElement>(null);

  // Cada abertura recomeça: busca limpa, nada expandido, foco na busca.
  useEffect(() => {
    if (aberto) {
      setBuscaPainel("");
      setExpandido(null);
      const t = setTimeout(() => buscaRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [aberto]);

  const customAtivas = useMemo(() => activeCustomRows(customRowsData, ano, mes0), [customRowsData, ano, mes0]);

  const todosExtrasMes = useMemo(
    () => [...(extrasDoMes?.items ?? []), ...(extrasDoMes?.synthetic ?? [])],
    [extrasDoMes],
  );

  const grupos = useMemo(() => {
    const filtrando = buscaPainel.trim().length > 0;
    return SCHEMA.map((g) => {
      const linhas: LinhaPainel[] = [
        // onlyMonths segue respeitado (Décimo Terceiro só em nov/dez).
        ...g.rows
          .filter((r) => !r.onlyMonths || r.onlyMonths.includes(mes0))
          .map((r) => ({ id: r.id, nome: r.name, entrada: r.entrada })),
        ...customAtivas.filter((cr) => cr.group_id === g.id).map((cr) => ({ id: cr.id, nome: cr.name })),
      ];
      const linhasVis = filtrando ? linhas.filter((l) => correspondeBusca({ historico: l.nome }, buscaPainel)) : linhas;
      const totalGrupo = sumGroup(g, hojeNoDre, mes0, customAtivas);
      const extrasGrupo = todosExtrasMes.filter(
        (e) => (e.kind === "despesa" || e.kind === "entrada") && e.row_id === g.id,
      );
      // Direção: o lado que não serve aparece apagado e não clicável — ver o
      // DRE inteiro é o ponto do painel.
      const habilitado =
        sinalUnico === "CREDITO" ? g.papel === "receita" : sinalUnico === "DEBITO" ? g.papel !== "receita" : true;
      return {
        g,
        linhas: linhasVis,
        totalGrupo,
        extrasGrupo: { qtd: extrasGrupo.length, total: hojeNoDre[`__g_${g.id}`] ?? 0 },
        habilitado,
      };
    }).filter((gg) => gg.linhas.length > 0);
  }, [buscaPainel, customAtivas, hojeNoDre, mes0, sinalUnico, todosExtrasMes]);

  const resumo = useMemo(
    () => calcMonth(hojeNoDre, mes0, customAtivas),
    [hojeNoDre, mes0, customAtivas],
  );

  const cadastrosDaLinha = (id: string) =>
    todosExtrasMes.filter((e) => e.row_id === id && KINDS_CADASTRO.has(e.kind));

  const filtrando = buscaPainel.trim().length > 0;

  return (
    <Sheet open={aberto} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-3 sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="text-base">Escolher a linha do DRE</SheetTitle>
          <SheetDescription className="text-[12px]">
            <span className="font-medium text-foreground">
              DRE de {MONTHS_FULL[mes0]} de {ano}.
            </span>{" "}
            {destino === "evo"
              ? "O lançamento sai da fila e fica ligado à linha, sem somar: o valor já está no DRE pelo EVO."
              : "Você está dizendo em que linha este lançamento entra. O número do DRE não muda por isso — a ligação é a próxima etapa. Clique numa linha para ver de onde vem o valor dela."}
          </SheetDescription>
        </SheetHeader>

        <Input
          ref={buscaRef}
          autoFocus
          value={buscaPainel}
          onChange={(e) => setBuscaPainel(e.target.value)}
          placeholder="Buscar linha por nome…"
          aria-label="Buscar linha do DRE"
          className="h-8 text-[13px]"
        />

        <div className="-mx-6 min-h-0 flex-1 overflow-y-auto px-6">
          {grupos.length === 0 && filtrando && (
            <div className="py-6 text-center text-[12px] text-muted-foreground">
              nenhuma linha com esse nome
            </div>
          )}
          {grupos.map(({ g, linhas, totalGrupo, extrasGrupo, habilitado }) => (
            <div key={g.id} className="pb-2">
              <div className="sticky top-0 z-10 flex items-baseline justify-between gap-3 bg-background py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                <span>{g.label}</span>
                <span className="tabular-nums">{fmtBRL(totalGrupo)}</span>
              </div>
              {!habilitado && (
                <div className="pb-1 text-[11px] italic text-muted-foreground">
                  {sinalUnico === "DEBITO"
                    ? "Este lançamento é uma saída — linhas de receita não recebem."
                    : "Este lançamento é uma entrada — linhas de despesa não recebem."}
                </div>
              )}
              <div className={cn("divide-y divide-border/40", !habilitado && "pointer-events-none opacity-40")}>
                {linhas.map((row) => {
                  const hoje = hojeNoDre[row.id] ?? 0;
                  const manual = diretoMap[row.id] ?? 0;
                  const cadastros = cadastrosDaLinha(row.id);
                  const fixaValor = fixaValores[row.id];
                  const concInfo = conciliadoPorChave.get(row.id);
                  const abertoRow = expandido === row.id;

                  return (
                    <div key={row.id}>
                      <button
                        type="button"
                        onClick={() => setExpandido(abertoRow ? null : row.id)}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded px-1 py-2 text-left hover:bg-muted/40"
                        aria-expanded={abertoRow}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {abertoRow ? (
                            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="truncate text-[13px]">{row.nome}</span>
                          {cadastros.length > 0 && (
                            <span className="shrink-0 rounded border border-border/60 px-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                              cadastro{cadastros.length > 1 ? ` ×${cadastros.length}` : ""}
                            </span>
                          )}
                          {fixaValor != null && (
                            <span className="shrink-0 rounded border border-border/60 px-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                              fixa
                            </span>
                          )}
                          {concInfo && (
                            <span className="shrink-0 rounded border border-border/60 px-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                              conciliado
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-right text-[12px] tabular-nums text-muted-foreground">
                          {fmtBRL(hoje)}
                        </span>
                      </button>
                      {abertoRow && (
                        <ComposicaoLinha
                          row={row}
                          ano={ano}
                          mes0={mes0}
                          manual={manual}
                          cadastros={cadastros}
                          fixaValor={fixaValor}
                          fixaRotulo={
                            extrasAll.find(
                              (e) =>
                                e.kind === "fixa" &&
                                e.row_id === row.id &&
                                vigenciasAtivas([e], ano, mes0).length > 0,
                            )?.label ?? null
                          }
                          hoje={hoje}
                          destino={destino}
                          concInfo={concInfo ?? null}
                          conciliadoErro={conciliadoErro}
                          unitId={unitId}
                          sinal={sinalDaLinha(g, row.entrada)}
                          onUsar={() => onEscolher(row.id)}
                        />
                      )}
                    </div>
                  );
                })}
                {!filtrando && extrasGrupo.qtd > 0 && (
                  <div className="flex items-center justify-between gap-3 px-1 py-2 italic text-muted-foreground">
                    <span className="min-w-0 truncate text-[12px]">
                      Extras do grupo · {extrasGrupo.qtd} {extrasGrupo.qtd === 1 ? "item" : "itens"}
                      <span className="ml-2 rounded border border-border/60 px-1 not-italic text-[10px] uppercase tracking-wider">
                        grupo
                      </span>
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums">{fmtBRL(extrasGrupo.total)}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-[12px]">
          <span className="text-muted-foreground">
            Receita <span className="font-medium text-foreground tabular-nums">{fmtBRL(resumo.receitaBruta)}</span>
          </span>
          <span className="text-muted-foreground">
            Despesa <span className="font-medium text-foreground tabular-nums">{fmtBRL(resumo.despesaTotal)}</span>
          </span>
          <span className="text-muted-foreground">
            Resultado{" "}
            <span
              className={cn(
                "font-medium tabular-nums",
                resumo.resultado < 0 ? "text-negative" : "text-positive",
              )}
            >
              {fmtBRL(resumo.resultado)}
            </span>
          </span>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Composição de uma linha: de onde vem o número dela, parcela por parcela. */
function ComposicaoLinha({
  row,
  ano,
  mes0,
  manual,
  cadastros,
  fixaValor,
  fixaRotulo,
  hoje,
  destino,
  concInfo,
  conciliadoErro,
  unitId,
  sinal,
  onUsar,
}: {
  row: LinhaPainel;
  ano: number;
  mes0: number;
  manual: number;
  cadastros: Extra[];
  fixaValor: number | undefined;
  fixaRotulo: string | null;
  hoje: number;
  destino: "linha" | "evo";
  concInfo: BancoConciliadoLinha | null;
  /** Erro da query de totais conciliados do mês — discreto, sem derrubar a tela. */
  conciliadoErro: string | null;
  unitId: string;
  /** Direção da linha do DRE (`sinalDaLinha`): dá o sinal da seção "Conciliado neste mês". */
  sinal: number;
  onUsar: () => void;
}) {
  // Mesma regra de combineEntries: a fixa só entra se o manual é zero/ausente.
  const fixaAplicada = fixaValor != null && manual === 0;
  const vazia = manual === 0 && cadastros.length === 0 && fixaValor == null;
  return (
    <div className="ml-6 space-y-1.5 border-l border-border/60 pb-2 pl-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">De onde vem este valor</div>
      {vazia ? (
        <div className="text-[12px] text-muted-foreground">
          Linha vazia neste mês: nenhum lançamento, nenhum cadastro, nenhuma fixa.
        </div>
      ) : (
        <>
          <LinhaComposicao rotulo="Lançamento manual do mês" valor={manual} />
          {cadastros.map((e) => (
            <LinhaComposicao
              key={e.id}
              rotulo={`Cadastro · ${e.label || KIND_LABEL[e.kind as keyof typeof KIND_LABEL] || e.kind}`}
              valor={effectiveMonthlyValue(e, ano, mes0)}
            />
          ))}
          {fixaValor != null && (
            <LinhaComposicao
              rotulo={`Despesa fixa${fixaRotulo ? ` · ${fixaRotulo}` : ""}`}
              valor={fixaValor}
              riscado={!fixaAplicada}
            />
          )}
          {fixaValor != null && !fixaAplicada && (
            <div className="text-[11px] text-muted-foreground">
              A fixa não entra porque já existe lançamento manual nesta linha neste mês.
            </div>
          )}
          <div className="border-t border-border/60" />
          <LinhaComposicao rotulo={`Total da linha em ${MONTHS_FULL[mes0].toLowerCase()}`} valor={hoje} forte />
        </>
      )}
      {concInfo && (
        <ConciliadoSecao unitId={unitId} ano={ano} mes0={mes0} rowId={row.id} info={concInfo} sinal={sinal} />
      )}
      {conciliadoErro && (
        <div className="text-[11px] text-destructive/80">
          Não foi possível carregar o que já foi conciliado neste mês: {conciliadoErro}
        </div>
      )}
      {destino === "evo" && (
        <div className="text-[11px] text-muted-foreground">
          Estes lançamentos não somam: já vieram do EVO.
        </div>
      )}
      <div className="pt-1">
        <Button size="sm" className="h-7 px-2.5 text-[11px]" onClick={onUsar}>
          Usar «{row.nome}»
        </Button>
      </div>
    </div>
  );
}

// ===== O motor: o que o cadastro já explica =====

/**
 * O PAINEL DE SUGESTÕES — e o que ele NÃO é.
 *
 * 🔴 Ele não é um caminho novo de classificação. Tudo que ele faz é encher a
 * MESMA `sel` que o «Selecionar vários» enche, escolher o MESMO `destino` que
 * os botões da barra escolhem, e parar. Quem aperta «Classificar» continua
 * sendo a pessoa — §9 do CLAUDE.md: atestar é ato de pessoa.
 *
 * ⭐ O TRABALHO QUE ELE TIRA é o garimpo. Hoje, para classificar as 17 parcelas
 * de um cadastro, alguém liga «Selecionar vários», acha as 17 no meio de 130
 * linhas e marca uma a uma. O cadastro já sabe quais são.
 *
 * 🔴 E ELE NÃO INVENTA CLASSIFICAÇÃO. A fonte é `extras` — cadastro que uma
 * PESSOA preencheu, com o `row_id` que ela escolheu. Medido em 09/09/2026:
 * 20 linhas de agosto, R$ 316.486,69, 57% do que saiu no mês. Um andaime
 * anterior classificava por substring de nome e por «3 iguais no mesmo dia», e
 * entregava isso com botão de confirmar — enquanto `ordem.ts:80` chama essas
 * fontes de PISTA, que por definição não se confirma em lote. Aqui só entra a
 * fonte que `ordem.ts` põe em segundo lugar e o andaime nunca consultou.
 *
 * ⚠️ CINCO ARMADILHAS DA TELA QUE O BOTÃO TEM DE DESARMAR, todas medidas no
 *    próprio arquivo antes de escrever isto:
 *    1. o efeito da seleção tira de `sel` tudo que o filtro esconde e conta em
 *       «saíram da seleção» — então aplicar LIMPA os filtros antes de marcar,
 *       senão a pessoa clica em «17» e recebe 12 mais um aviso que parece bug;
 *    2. com «Selecionar vários» desligado, um clique em qualquer linha troca a
 *       seleção inteira por ela — então aplicar LIGA o modo múltiplo;
 *    3. `destino` e `rowId` são UM SÓ para o lote — por isso cada cartão é um
 *       cadastro só, e aplicar dois é duas gravações, não uma;
 *    4. seleção de sinal misto encolhe os destinos oferecidos e o efeito limpa
 *       o destino em silêncio — cartão daqui nunca mistura, porque a fonte casa
 *       por direção antes de casar por valor;
 *    5. `nomeLinha` devolve o id cru quando não acha a linha, e `confirmarPronto`
 *       só testa `!!rowId` — por isso `propostaDoCadastro` RECUSA id que não é
 *       linha nem grupo, em vez de deixar passar um rótulo sem nome.
 */
/** O texto do banco de uma linha, no mesmo formato que vira título do cartão. */
function textoDoBanco(l: { historico: string; complemento: string }): string {
  const c = (l.complemento ?? "").trim();
  return c ? `${(l.historico ?? "").trim()} · ${c}` : (l.historico ?? "").trim();
}

export function PainelSugestoes({
  pendentes,
  extras,
  contrapartes,
  extrasErro,
  extrasCarregando,
  ano,
  mes0,
  customRowIds,
  unitId,
  sel,
  fixaAplicadaNa,
  nomeLinha,
  nomeGrupo,
  onAplicar,
}: {
  pendentes: BancoPendente[];
  extras: Extra[];
  contrapartes: BancoContraparteInfo[];
  /** 🔴 §3: consulta que falhou não é lista vazia. Sem isto, «não sei» viraria «não tem». */
  extrasErro: string | null;
  extrasCarregando: boolean;
  ano: number;
  mes0: number;
  customRowIds: ReadonlySet<string>;
  /**
   * 🔴 A unidade da CONTA que está sendo conciliada, e null é caso real:
   * conta pode não estar ligada a unidade nenhuma — `banco_conciliar` recusa
   * com «a conta deste lançamento não está ligada a nenhuma unidade».
   * Sem unidade não há cadastro a consultar, e isso é «não tem», não «nada».
   */
  unitId: string | null;
  sel: ReadonlySet<string>;
  /** A linha já é alimentada por uma despesa fixa vigente? Vira aviso no cartão. */
  fixaAplicadaNa: (rowId: string) => boolean;
  nomeLinha: (id: string) => string;
  nomeGrupo: (id: string) => string;
  onAplicar: (s: Sugestao) => void;
}) {
  const sugestoes = useMemo(
    () =>
      unitId
        ? sugestoesDoCadastro(pendentes, extras, ano, mes0, customRowIds, unitId, contrapartes)
        : { cartoes: [], ambiguas: [], parcialmenteClassificados: 0 },
    [pendentes, extras, ano, mes0, customRowIds, unitId, contrapartes],
  );
  const cob = useMemo(() => cobertura(sugestoes), [sugestoes]);

  // 🔴 §3 — as situações são distintas, e a tela distingue todas.
  if (!unitId) {
    return (
      <Bloco titulo="O que o cadastro já explica">
        <div className="text-[12px] text-muted-foreground">
          Esta conta não está ligada a nenhuma unidade, então não há cadastro do M4 Contas para
          consultar. Não é que nada tenha casado: é que não há onde procurar.
        </div>
      </Bloco>
    );
  }
  if (extrasErro) {
    return (
      <Bloco titulo="O que o cadastro já explica">
        <div className="text-[12px] text-warning">
          Não consegui ler o cadastro do M4 Contas, então não sei o que ele explicaria: {extrasErro}
        </div>
      </Bloco>
    );
  }
  if (extrasCarregando) {
    return (
      <Bloco titulo="O que o cadastro já explica">
        <div className="text-[12px] text-muted-foreground">Lendo o cadastro…</div>
      </Bloco>
    );
  }
  if (sugestoes.cartoes.length === 0 && sugestoes.ambiguas.length === 0) return null;

  return (
    <Bloco
      titulo="O que o cadastro já explica"
      subtitulo={
        cob.linhas > 0
          ? `${cob.linhas} de ${pendentes.length} lançamentos batem com um cadastro do M4 Contas — ${fmtBRL(cob.valor)}. `
            + "Escolher um cartão marca esses lançamentos e preenche o destino; conferir e classificar continua com você."
          : "Nenhum lançamento bate com um cadastro sozinho neste mês."
      }
    >
      <div className="space-y-2">
        {sugestoes.cartoes.map((s) => {
          const ids = s.linhas.map((l) => l.id);
          const aplicado = ids.length > 0 && ids.every((id) => sel.has(id)) && sel.size === ids.length;
          const destinoTexto = s.proposta.pode
            ? s.proposta.destino === "extra"
              ? `${rotuloDestino("extra", s.entrou ? "CREDITO" : "DEBITO")} · ${nomeGrupo(s.proposta.rowId)}`
              : `Linha do DRE · ${nomeLinha(s.proposta.rowId)}`
            : null;
          // ⚠️ A linha já entra no DRE pela fixa? A barra vai perguntar somar ×
          //    substituir, com «somar» marcado — e somar a fixa com o pagamento
          //    dela conta o mesmo dinheiro duas vezes. O cartão avisa; quem
          //    decide é a pessoa, na pergunta que já existe.
          const avisaFixa =
            s.proposta.pode && s.proposta.destino === "linha" && fixaAplicadaNa(s.proposta.rowId);
          return (
            <div
              key={s.chave}
              className={cn(
                "rounded-md border px-3 py-2.5",
                aplicado ? "border-primary bg-primary/5" : "border-border/60",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[13px] font-medium">{s.label}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {s.linhas.length} lançamento{s.linhas.length === 1 ? "" : "s"}
                    </span>
                    <span
                      className={cn(
                        "text-[13px] font-medium tabular-nums",
                        s.entrou ? "text-positive" : "text-negative",
                      )}
                    >
                      {s.entrou ? "+" : "−"}
                      {fmtBRL(s.soma)}
                    </span>
                  </div>
                  <div className="text-[11px] leading-snug text-muted-foreground">{s.porque}</div>
                  {destinoTexto && <div className="text-[11px] text-muted-foreground">→ {destinoTexto}</div>}
                  {/* 🔴 A PROVA, e não só a conclusão — pedido do Gustavo em
                      09/09/2026, olhando um cartão que dizia «CDC Life Fitness»
                      e escondia o «PREST. EMPREST/FINANC. C/ GARANTIA · PARC
                      009/036» que o banco escreveu.

                      ⭐ É o melhor conserto para o problema de identificação, e
                      melhor que o aviso que eu tinha escrito: a fonte `cadastro`
                      casa por VALOR e não olha com quem foi, então mostrar o
                      texto do banco deixa QUALQUER coincidência visível de
                      relance. O R$ 1.500 que virou «Social Media» era um PIX
                      para uma pessoa — e isso estava escrito no extrato o tempo
                      todo, só não estava no cartão.

                      Três linhas no máximo: o cartão é resumo, não a lista. */}
                  <div className="space-y-0.5 pt-0.5">
                    {s.linhas.slice(0, 3).map((l) => (
                      <div key={l.id} className="flex items-baseline gap-2 text-[11px] text-muted-foreground">
                        <span className="shrink-0 tabular-nums">{fmtDataBR(l.dataLancamento)}</span>
                        {/* ⚠️ Não repete o título. Quando ele JÁ é o texto do
                            banco, esta linha mostra só a data — dizer a mesma
                            coisa duas vezes é ruído com aparência de rigor. */}
                        <span className="min-w-0 truncate">
                          {textoDoBanco(l) === s.label ? null : (
                            <>
                              {l.historico}
                              {l.complemento ? <span className="opacity-70"> · {l.complemento}</span> : null}
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                    {s.linhas.length > 3 && (
                      <div className="text-[11px] text-muted-foreground opacity-70">
                        e mais {s.linhas.length - 3} — a lista completa fica abaixo.
                      </div>
                    )}
                  </div>
                  {/* ⚠️ Recusa é resposta legítima, mas beco sem saída não é.
                      Quando falta a linha do DRE, o cartão diz o que fazer —
                      senão ele só informa que não vai fazer nada. */}
                  {!s.proposta.pode && (
                    <div className="text-[11px] leading-snug text-warning">
                      {s.proposta.motivo}
                      {s.fonte === "contraparte" && s.proposta.motivo.includes("não tem linha") && (
                        <span className="block opacity-90">
                          Escolha a linha na barra abaixo, ou cadastre uma para «{s.label}» — aí eu passo a propor sozinho.
                        </span>
                      )}
                    </div>
                  )}
                  {/* 🔴 «MARCOU MAIS DO QUE DEVERIA» — o aviso que faltava, e
                      que o Gustavo achou olhando um cartão: «ele pegou o
                      primeiro valor de 1500 que viu e marcou?». Pegou.

                      A fonte `cadastro` casa por VALOR, direção e mês, e mais
                      nada — nunca olha com quem foi. Medido em Rio das Pedras:
                      32 débitos de ~R$ 1.500, de SETE contrapartes diferentes,
                      3 a 5 por mês. Um cadastro mensal casa com todos eles.

                      ⭐ Este aviso não diz «tenha cuidado» — diz um FATO com
                      número: o cadastro espera uma vez, e isto marcou N. */}
                  {s.proposta.pode && s.valorEsperadoNoMes !== null && s.linhas.length > 1 && (
                    <div className="text-[11px] leading-snug text-warning">
                      O cadastro espera {fmtBRL(s.valorEsperadoNoMes)} uma vez neste mês, e isto marcou{" "}
                      {s.linhas.length} lançamentos do mesmo valor — provavelmente só um deles é ele.
                    </div>
                  )}
                  {/* 🔴 O AVISO É SÓ PARA O DEGRAU MUDO, e a mudança veio de
                      ver a tela renderizada: «isto é pista» saía em SEIS dos
                      oito cartões, em âmbar. Aviso que aparece em quase tudo
                      é o denominador, não a exceção — e empurrava para baixo
                      o aviso da despesa fixa, que é decisão de dinheiro.

                      ⭐ E ele era redundante por outro motivo: aqui NÃO existe
                      confirmação em lote. Todo cartão passa pelo botão
                      «Classificar», que é da pessoa. `confirmavelEmLote` é
                      informação para quem um dia construir esse botão; até lá,
                      dizer «confira antes» a quem já vai conferir é ruído.

                      O degrau mudo continua: ele não diz «tenha cuidado», diz
                      «a fonte que deveria responder não respondeu, e esta
                      proposta caiu aqui por acidente». Isso é fato novo. */}
                  {s.degrausMudos.length > 0 && s.proposta.pode && (
                    <div className="text-[11px] leading-snug text-warning">
                      A fonte mais forte não respondeu, então esta proposta caiu aqui por acidente —
                      confira lançamento a lançamento.
                    </div>
                  )}
                  {/* ⭐ As perdedoras não são descartadas: são a segunda leitura. */}
                  {s.outras.map((o) => (
                    <div key={o.fonte} className="text-[11px] leading-snug text-muted-foreground">
                      Também: {o.porque}
                    </div>
                  ))}
                  {/* 🔴 O agregador paga em M o que foi consumido em M−1. Sem
                      isto a receita cai no mês errado, calada. */}
                  {s.competenciaOffsetMeses !== 0 && (
                    <div className="text-[11px] leading-snug text-warning">
                      Este dinheiro é de {MONTHS_FULL[(mes0 + s.competenciaOffsetMeses + 12) % 12]} — chega
                      num mês e pertence ao anterior. Marcar já ajusta a competência.
                    </div>
                  )}
                  {avisaFixa && (
                    <div className="text-[11px] leading-snug text-warning">
                      Esta linha já entra no DRE pela despesa fixa cadastrada. A barra vai perguntar se
                      soma ou substitui — somar conta o mesmo dinheiro duas vezes.
                    </div>
                  )}
                </div>
                {s.proposta.pode && (
                  <Button
                    size="sm"
                    variant={aplicado ? "secondary" : "outline"}
                    className="h-7 shrink-0 px-2.5 text-[11px]"
                    aria-pressed={aplicado}
                    onClick={() => onAplicar(s)}
                  >
                    {aplicado
                      ? "Marcados"
                      : `Marcar ${s.linhas.length === 1 ? "o lançamento" : `os ${s.linhas.length}`}`}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ⚠️ Ambíguo NÃO vira cartão: vira pergunta. Escolher por quem não sabe é
          o casamento por coincidência com aparência de certeza. */}
      {sugestoes.ambiguas.length > 0 && (
        <div className="text-[11px] leading-snug text-muted-foreground">
          {sugestoes.ambiguas.length === 1
            ? "1 lançamento bate com mais de um cadastro do mesmo valor — só você sabe qual é. Está na lista abaixo."
            : `${sugestoes.ambiguas.length} lançamentos batem com mais de um cadastro do mesmo valor `
              + "— só você sabe quais são. Estão na lista abaixo."}
        </div>
      )}
      {sugestoes.parcialmenteClassificados > 0 && (
        <div className="text-[11px] leading-snug text-muted-foreground">
          {sugestoes.parcialmenteClassificados} lançamento
          {sugestoes.parcialmenteClassificados === 1 ? "" : "s"} já{" "}
          {sugestoes.parcialmenteClassificados === 1 ? "tem" : "têm"} parte classificada e ficaram de fora:
          o cadastro descreve o pagamento inteiro, e mexer neles pisaria numa decisão já começada.
        </div>
      )}
    </Bloco>
  );
}

/**
 * ⭐ UMA INSTÂNCIA SÓ, DUAS ABAS — e é isso que faz «marcar» funcionar.
 *
 * Os cartões vivem na aba «O mês» e a fila na aba «Classificar», mas os dois
 * são o MESMO componente e o MESMO estado. Se fossem instâncias separadas, o
 * botão «Marcar os 17» encheria uma seleção que a outra aba não veria.
 *
 * ⚠️ Por isso `aba` entra como propriedade em vez de o componente ser montado
 *    duas vezes: seleção é estado, e estado não atravessa desmontagem.
 */
function ConciliacaoConta({ conta, ano, mes0, aba, onAplicou }: {
  conta: BancoContaInfo; ano: number; mes0: number;
  aba: "mes" | "fila";
  /** Marcar leva para o trabalho: o cartão é porta, não cópia da fila. */
  onAplicou: () => void;
}) {
  const qc = useQueryClient();
  const pendentesFn = useServerFn(getBancoPendentes);
  const customRowsFn = useServerFn(listCustomRows);
  const extrasFn = useServerFn(listExtras);
  const entriesFn = useServerFn(getEntries);
  const conciliarFn = useServerFn(conciliarBancoLote);
  const desfazerFn = useServerFn(desfazerLoteBanco);
  const conciliadoFn = useServerFn(getBancoConciliadoPorLinha);
  const contrapartesFn = useServerFn(listBancoContrapartes);

  const unitId = conta.unitId;
  const janela = useMemo(() => janelaMes(ano, mes0), [ano, mes0]);

  // Competência da classificação: o mês a que a despesa PERTENCE, que nem
  // sempre é o mês em que o dinheiro saiu (boleto de junho pago em julho).
  // null = o mês da tela. compEdit é o rascunho enquanto os selects estão
  // abertos; ao confirmar, igual ao mês da tela volta a ser null.
  // Fica ANTES das queries do DRE: quando difere do mês da tela, elas leem
  // a competência, não a tela.
  const [comp, setComp] = useState<{ ano: number; mes: number } | null>(null);
  const [compEdit, setCompEdit] = useState<{ ano: number; mes: number } | null>(null);
  const compAno = comp?.ano ?? ano;
  const compMes0 = comp?.mes ?? mes0;
  const compDiferente = comp !== null && (comp.ano !== ano || comp.mes !== mes0);

  const pendentesQ = useQuery({
    queryKey: ["banco-pendentes", conta.id, ano, mes0],
    queryFn: () => pendentesFn({ data: { contaId: conta.id, de: janela.de, ate: janela.ate } }),
  });
  const customRowsQ = useQuery({
    queryKey: ["customRows", unitId],
    queryFn: () => customRowsFn({ data: { unitId: unitId! } }),
    enabled: !!unitId,
  });
  // Recorte por ano (item 4): as linhas sintéticas de financiamento vêm só
  // do ano da competência; os cadastros da tabela `extras` vêm inteiros.
  // Chave própria para não colidir com o extras completo das outras telas.
  const extrasQ = useQuery({
    queryKey: ["extras", unitId, compAno],
    queryFn: () => extrasFn({ data: { unitId, ano: compAno } }),
    enabled: !!unitId,
  });
  // Leitura idêntica à de /finance/lancamentos (monthly_entries + extras por
  // combineEntries) — é a base do "hoje no DRE" da prévia. SÓ LEITURA: esta
  // tela ainda não aplica nada no DRE. O mês lido é o da COMPETÊNCIA
  // (compAno/compMes0): com competência diferente, o painel mostra o DRE
  // de onde o lançamento vai cair, não o do seletor Período.
  const dreQ = useQuery({
    queryKey: ["entries", unitId, compAno, compMes0],
    queryFn: () => entriesFn({ data: { unitId: unitId!, year: compAno, month: compMes0 } }),
    enabled: !!unitId,
  });
  // Totais classificados por linha no mês da competência — alimenta a
  // etiqueta "conciliado" e a seção "Conciliado neste mês" da composição.
  // As contrapartes não têm recorte por unidade: o CNPJ descreve QUEM é,
  // não de quem é cliente. O mesmo Wellhub paga as três academias.
  const contrapartesQ = useQuery({
    queryKey: ["banco-contrapartes"],
    queryFn: () => contrapartesFn(),
  });
  const conciliadoQ = useQuery({
    queryKey: ["banco-conciliado", unitId, compAno, compMes0],
    queryFn: () => conciliadoFn({ data: { unitId: unitId!, ano: compAno, mes: compMes0 } }),
    enabled: !!unitId,
  });

  const extrasDoMes = useMemo(
    () => (unitId ? extrasByRowForMonth(extrasQ.data ?? [], compAno, compMes0, unitId) : null),
    [extrasQ.data, compAno, compMes0, unitId],
  );
  // O que já está no DRE neste mês, por linha e por chave __g_<grupo>.
  const hojeNoDre = useMemo(
    () => (extrasDoMes ? combineEntries(dreQ.data ?? {}, extrasDoMes.totals, extrasDoMes.fixed) : {}),
    [extrasDoMes, dreQ.data],
  );
  // Valor da despesa fixa vigente por linha (para a frase de substituição).
  const fixaValores = extrasDoMes?.fixed ?? {};

  // Conciliação do mês por chave do DRE (linha real ou __g_<grupo>).
  const conciliadoPorChave = useMemo(() => {
    const m = new Map<string, BancoConciliadoLinha>();
    for (const l of conciliadoQ.data ?? []) {
      const chave = chaveDre(l.rowId, GRUPO_IDS);
      const ant = m.get(chave);
      m.set(
        chave,
        ant
          ? { ...l, valor: ant.valor + l.valor, lancamentos: ant.lancamentos + l.lancamentos, substitui: ant.substitui || l.substitui }
          : l,
      );
    }
    return m;
  }, [conciliadoQ.data]);

  // Linhas do DRE com despesa fixa vigente no mês da competência — dispara
  // a pergunta somar/substituir.
  const fixaPorRow = useMemo(() => {
    const set = new Set<string>();
    for (const e of extrasQ.data ?? []) {
      if (e.kind !== "fixa") continue;
      // O próprio Extra carrega start/end — vale como uma vigência única.
      if (vigenciasAtivas([e], compAno, compMes0).length > 0) set.add(e.row_id);
    }
    return set;
  }, [extrasQ.data, compAno, compMes0]);

  const pendentes = useMemo(() => pendentesQ.data ?? [], [pendentesQ.data]);

  const [sel, setSel] = useState<Set<string>>(new Set());
  // Modo "Selecionar vários" é OPT-IN: desligado, não há caixa nenhuma na
  // tela e clicar numa linha seleciona só ela.
  const [multi, setMulti] = useState(false);
  const [busca, setBusca] = useState("");
  // Filtro opcional por dia (data_lancamento ISO). null = o mês inteiro.
  const [dia, setDia] = useState<string | null>(null);
  // Filtro por sinal do lançamento e só os parcialmente classificados.
  const [sinalFiltro, setSinalFiltro] = useState<"tudo" | "saidas" | "entradas">("tudo");
  const [soComecados, setSoComecados] = useState(false);
  // Quantos lançamentos saíram da seleção por não estarem no filtro atual.
  const [sairam, setSairam] = useState(0);
  const [destino, setDestino] = useState<DestinoConciliacao | null>(null);
  const [rowId, setRowId] = useState("");
  const [substitui, setSubstitui] = useState<"somar" | "substituir">("somar");
  const [extraModo, setExtraModo] = useState<"agrupar" | "individual">("agrupar");
  const [extraLabelAgrupado, setExtraLabelAgrupado] = useState("");
  const [extraLabels, setExtraLabels] = useState<Record<string, string>>({});
  const [dividir, setDividir] = useState(false);
  const [valorParcial, setValorParcial] = useState<number | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  // Lançamento citado na mensagem de erro do lote (uuid), quando bate com
  // uma linha visível — ganha destaque para o operador achar o problema.
  const [falhaId, setFalhaId] = useState<string | null>(null);
  const [lotes, setLotes] = useState<{ loteId: string; rotulo: string; qtd: number }[]>([]);
  const [erroDesfazer, setErroDesfazer] = useState<Record<string, string>>({});
  // Painel do DRE (Sheet) e diálogo de destinos (duplo clique).
  const [painelAberto, setPainelAberto] = useState(false);
  const [dialogoP, setDialogoP] = useState<BancoPendente | null>(null);
  // Arrasto por cima das linhas (só mouse): marca enquanto o ponteiro passa.
  const arrastoRef = useRef<{ ativo: boolean; inicioId: string } | null>(null);
  const [arrastando, setArrastando] = useState(false);
  // Âncora do shift+clique e trava do clique que fecha um arrasto.
  const ultimoClicadoRef = useRef<string | null>(null);
  const supressaoCliqueRef = useRef(false);

  // Seleção e filtro não sobrevivem à troca de mês: a competência muda junto.
  useEffect(() => {
    setSel(new Set());
    setBusca("");
    setDia(null);
    setSairam(0);
    setDestino(null);
    setRowId("");
    setErroAcao(null);
    setFalhaId(null);
    setDividir(false);
    setValorParcial(null);
    setPainelAberto(false);
    setDialogoP(null);
    setComp(null);
    setCompEdit(null);
  }, [ano, mes0, conta.id]);

  const selecionados = useMemo(() => pendentes.filter((p) => sel.has(p.id)), [pendentes, sel]);
  const sinais = useMemo(() => [...new Set(selecionados.map((p) => p.creditoDebito))], [selecionados]);
  const sinalUnico = sinais.length === 1 ? sinais[0] : null;
  const destinos = useMemo(
    () => (selecionados.length > 0 ? destinosPara(sinais) : []),
    [selecionados.length, sinais],
  );
  const soma = selecionados.reduce((s, p) => s + p.resta, 0);
  const unico = selecionados.length === 1 ? selecionados[0] : null;

  // ===== Competência (mês a que o lançamento pertence no DRE) =====
  // compAno/compMes0/compDiferente estão lá em cima, antes das queries:
  // quando a competência difere do mês da tela, TUDO que lê DRE — painel,
  // prévia, "Conciliado neste mês", rodapé — segue a competência. Mostrar
  // o número de julho para uma despesa classificada em junho seria mentira.
  // Faixa permitida: 6 meses antes do lançamento mais antigo até 1 mês
  // depois do mais recente. Fora dela, a tela não oferece.
  const faixaComp = useMemo(() => {
    const f = faixaCompetencia(selecionados.map((p) => p.dataLancamento));
    return { ...f, minValor: f.minAno * 12 + f.minMes, maxValor: f.maxAno * 12 + f.maxMes };
  }, [selecionados]);
  const mesesValidosParaAno = (a: number): number[] => {
    const out: number[] = [];
    for (let m = 0; m < 12; m++) {
      const v = a * 12 + m;
      if (v >= faixaComp.minValor && v <= faixaComp.maxValor) out.push(m);
    }
    return out;
  };
  const anosValidosComp = useMemo(() => {
    const out: number[] = [];
    for (let a = faixaComp.minAno; a <= faixaComp.maxAno; a++) out.push(a);
    return out;
  }, [faixaComp]);
  const mesesValidosComp = compEdit ? mesesValidosParaAno(compEdit.ano) : [];
  // A seleção encolheu e a competência (ou o rascunho) caiu fora da faixa?
  // Volta para o mês da tela em vez de classificar onde não pode.
  useEffect(() => {
    if (comp) {
      const v = comp.ano * 12 + comp.mes;
      if (v < faixaComp.minValor || v > faixaComp.maxValor) setComp(null);
    }
    if (compEdit) {
      const v = compEdit.ano * 12 + compEdit.mes;
      if (v < faixaComp.minValor || v > faixaComp.maxValor) setCompEdit(null);
    }
  }, [comp, compEdit, faixaComp]);
  const rotuloComp =
    selecionados.length > 1
      ? "Estes lançamentos são de"
      : sinalUnico === "CREDITO"
        ? "Esta entrada é de"
        : "Esta despesa é de";
  const confirmarComp = () => {
    if (!compEdit) return;
    setComp(compEdit.ano === ano && compEdit.mes === mes0 ? null : compEdit);
    setCompEdit(null);
  };

  // Filtros compõem, nesta ordem: texto (histórico, complemento, documento e
  // valor) → sinal → começados → dia. As contagens do calendário saem do que
  // sobra ANTES do dia, para o calendário respeitar os filtros como já
  // respeitava o texto. A seleção em massa e a marcação individual agem sobre
  // os VISÍVEIS.
  const filtroAtivo = busca.trim().length > 0;
  const porTexto = useMemo(
    () => (filtroAtivo ? pendentes.filter((p) => correspondeBusca(p, busca)) : pendentes),
    [pendentes, busca, filtroAtivo],
  );
  const nSaidas = porTexto.reduce((n, p) => n + (p.creditoDebito === "DEBITO" ? 1 : 0), 0);
  const nEntradas = porTexto.length - nSaidas;
  const porSinal = useMemo(
    () =>
      sinalFiltro === "tudo"
        ? porTexto
        : porTexto.filter((p) => (sinalFiltro === "saidas" ? p.creditoDebito === "DEBITO" : p.creditoDebito !== "DEBITO")),
    [porTexto, sinalFiltro],
  );
  // Parcialmente classificado: a linha já mostra "já classificado X · resta Y".
  const nComecados = porSinal.reduce((n, p) => n + (p.alocado > 0 ? 1 : 0), 0);
  const porComecados = useMemo(
    () => (soComecados ? porSinal.filter((p) => p.alocado > 0) : porSinal),
    [porSinal, soComecados],
  );
  // Pastilha que some (ou zera) não pode continuar filtrando escondida.
  useEffect(() => {
    if (soComecados && nComecados === 0) setSoComecados(false);
  }, [soComecados, nComecados]);
  useEffect(() => {
    if (sinalFiltro === "saidas" && nSaidas === 0) setSinalFiltro("tudo");
    if (sinalFiltro === "entradas" && nEntradas === 0) setSinalFiltro("tudo");
  }, [sinalFiltro, nSaidas, nEntradas]);
  const porDia = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of porComecados) m.set(p.dataLancamento, (m.get(p.dataLancamento) ?? 0) + 1);
    return m;
  }, [porComecados]);
  // O dia escolhido zerou no calendário? Volta para o mês inteiro.
  useEffect(() => {
    if (dia && !porDia.has(dia)) setDia(null);
  }, [dia, porDia]);
  const visiveis = useMemo(
    () => (dia ? porComecados.filter((p) => p.dataLancamento === dia) : porComecados),
    [porComecados, dia],
  );

  const visiveisIds = useMemo(() => new Set(visiveis.map((p) => p.id)), [visiveis]);

  // A seleção nunca contém lançamento fora do filtro: o que a troca de texto
  // ou de dia esconde sai da seleção, e a barra conta quantos saíram.
  useEffect(() => {
    const removidos = [...sel].filter((id) => !visiveisIds.has(id));
    if (removidos.length === 0) return;
    setSairam((n) => n + removidos.length);
    setSel((prev) => new Set([...prev].filter((id) => visiveisIds.has(id))));
  }, [sel, visiveisIds]);
  const marcadosVisiveis = visiveis.reduce((n, p) => n + (sel.has(p.id) ? 1 : 0), 0);
  const estadoTodos: boolean | "indeterminate" =
    visiveis.length > 0 && marcadosVisiveis === visiveis.length ? true : marcadosVisiveis > 0 ? "indeterminate" : false;
  const toggleTodos = (v: boolean) =>
    setSel((prev) => {
      const prox = new Set(prev);
      for (const p of visiveis) {
        if (v) prox.add(p.id);
        else prox.delete(p.id);
      }
      return prox;
    });

  // Seleção mista (entrada + saída): somar os dois sinais não significa nada —
  // a barra mostra cada lado separado.
  const selSaidas = selecionados.filter((p) => p.creditoDebito === "DEBITO");
  const selEntradas = selecionados.filter((p) => p.creditoDebito === "CREDITO");
  const selecaoMista = selSaidas.length > 0 && selEntradas.length > 0;
  const somaSaidas = selSaidas.reduce((s, p) => s + p.resta, 0);
  const somaEntradas = selEntradas.reduce((s, p) => s + p.resta, 0);

  // Se a seleção mudou e o destino atual não vale mais, limpa.
  const destinosKey = destinos.join(",");
  useEffect(() => {
    if (destino && !destinosKey.split(",").includes(destino)) setDestino(null);
  }, [destinosKey, destino]);
  useEffect(() => {
    if (!unico && dividir) setDividir(false);
  }, [unico, dividir]);

  // Grupo de destino de um extra: entrada → receita; saída → os que aceitam despesa extra (D7).
  const gruposSinal = useMemo(
    () =>
      sinalUnico === "CREDITO"
        ? SCHEMA.filter((g) => g.papel === "receita")
        : sinalUnico === "DEBITO"
          ? SCHEMA.filter(aceitaDespesaExtra)
          : SCHEMA,
    [sinalUnico],
  );

  const nomeLinha = (id: string): string => {
    for (const g of SCHEMA) for (const r of g.rows) if (r.id === id) return r.name;
    return (customRowsQ.data ?? []).find((c) => c.id === id)?.name ?? id;
  };
  const nomeGrupo = (id: string) => SCHEMA.find((g) => g.id === id)?.label ?? id;

  const toggle = (id: string, v: boolean) =>
    setSel((prev) => {
      const prox = new Set(prev);
      if (v) prox.add(id);
      else prox.delete(id);
      return prox;
    });

  // Modo normal: a linha clicada é a única selecionada; clicar de novo solta.
  const selecionarSo = (id: string) =>
    setSel((prev) => (prev.size === 1 && prev.has(id) ? new Set() : new Set([id])));

  // Shift+clique: marca o intervalo inteiro na lista visível, nunca alterna.
  const marcarIntervalo = (alvoId: string): boolean => {
    const ancora = ultimoClicadoRef.current;
    if (!ancora || ancora === alvoId) return false;
    const ids = intervaloIds(visiveis, ancora, alvoId);
    if (ids.length === 0) return false;
    setSel((prev) => {
      const prox = new Set(prev);
      for (const id of ids) prox.add(id);
      return prox;
    });
    ultimoClicadoRef.current = alvoId;
    return true;
  };

  // Clique na linha. Multi: alterna (shift marca intervalo). Normal: só ela.
  const cliqueLinha = (e: React.MouseEvent, p: BancoPendente) => {
    if (supressaoCliqueRef.current) {
      supressaoCliqueRef.current = false;
      return;
    }
    // Clique direto na caixa: quem alterna é o onCheckedChange dela.
    if ((e.target as HTMLElement).closest('[role="checkbox"]')) return;
    if (multi && e.shiftKey && marcarIntervalo(p.id)) return;
    if (multi) toggle(p.id, !sel.has(p.id));
    else selecionarSo(p.id);
    ultimoClicadoRef.current = p.id;
  };

  // Shift+clique EM CIMA da caixa: intercepta antes de ela alternar sozinha.
  const cliqueCaptureLinha = (e: React.MouseEvent, p: BancoPendente) => {
    if (!multi || !e.shiftKey) return;
    if (marcarIntervalo(p.id)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Shift+mousedown é o que dispara a seleção de texto do navegador — sem
  // prevenir aqui, o shift+clique pinta as linhas de azul.
  const mouseDownLinha = (e: React.MouseEvent) => {
    if (multi && e.shiftKey) e.preventDefault();
  };

  // Duplo clique: atalho que traz os destinos para o centro da tela. É
  // atalho, não caminho único — o clique simples e a barra seguem iguais.
  // Força a seleção a ser só este lançamento (no modo "Selecionar vários" os
  // dois cliques do duplo marcam e desmarcam, e a linha ficaria de fora).
  const dblCliqueLinha = (e: React.MouseEvent, p: BancoPendente) => {
    e.preventDefault();
    // Duplo clique seleciona a palavra sob o cursor — limpa a seleção de texto.
    window.getSelection()?.removeAllRanges();
    setSel(new Set([p.id]));
    ultimoClicadoRef.current = p.id;
    setDialogoP(p);
  };

  const escolherDoDialogo = (d: DestinoConciliacao | "dividir") => {
    setDialogoP(null);
    setErroAcao(null);
    setFalhaId(null);
    if (d === "dividir") {
      setDividir(true);
      setValorParcial(null);
      return;
    }
    setDestino(d);
    // "Linha do DRE" e "Já veio do EVO" escolhem linha — abrem o painel do DRE.
    if (d === "linha" || d === "evo") setPainelAberto(true);
  };

  // Arrasto de seleção: só no modo múltiplo e só com mouse — em toque o
  // gesto é o scroll da página, então o toque segue marcando linha a linha.
  const pointerDownLinha = (e: React.PointerEvent, p: BancoPendente) => {
    if (!multi || e.pointerType !== "mouse" || e.button !== 0) return;
    arrastoRef.current = { ativo: false, inicioId: p.id };
  };
  const pointerEnterLinha = (p: BancoPendente) => {
    const a = arrastoRef.current;
    if (!a || p.id === a.inicioId) return;
    if (!a.ativo) {
      // Primeiro cruzamento de linha: o gesto vira arrasto e marca a origem.
      a.ativo = true;
      setArrastando(true);
      setSel((prev) => new Set(prev).add(a.inicioId));
    }
    setSel((prev) => {
      if (prev.has(p.id)) return prev;
      const prox = new Set(prev);
      prox.add(p.id);
      return prox;
    });
    ultimoClicadoRef.current = p.id;
  };

  // Fim do arrasto: o clique que fecha o gesto não pode desmarcar a linha.
  useEffect(() => {
    const up = () => {
      if (arrastoRef.current?.ativo) {
        supressaoCliqueRef.current = true;
        // Se nenhum clique vier depois do gesto, a trava se desarma sozinha.
        setTimeout(() => {
          supressaoCliqueRef.current = false;
        }, 0);
      }
      arrastoRef.current = null;
      setArrastando(false);
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const toggleMarcadoLinha = (p: BancoPendente, v: boolean) => {
    if (multi) toggle(p.id, v);
    else selecionarSo(p.id);
    ultimoClicadoRef.current = p.id;
  };

  const precisaLinha = destino === "linha" || destino === "evo";
  // O painel só existe para destinos que escolhem linha; trocou de destino, fecha.
  useEffect(() => {
    if (!precisaLinha) setPainelAberto(false);
  }, [precisaLinha]);
  const labelsExtraOk =
    destino !== "extra"
      ? true
      : !unico && extraModo === "agrupar"
        ? extraLabelAgrupado.trim().length > 0
        : selecionados.every((p) => (extraLabels[p.id] ?? "").trim().length > 0);
  const valorParcialOk = !dividir || (valorParcial !== null && valorParcial > 0);
  const confirmarPronto =
    selecionados.length > 0 &&
    destino !== null &&
    (destino === "fora" || (precisaLinha && !!rowId) || (destino === "extra" && !!rowId && labelsExtraOk)) &&
    valorParcialOk;

  // ===== Prévia do efeito na linha do DRE (só leitura; nada grava) =====
  const chaveSelecao = rowId ? chaveDre(rowId, GRUPO_IDS) : null;
  const hojeSelecao = chaveSelecao ? (hojeNoDre[chaveSelecao] ?? 0) : 0;
  // Com "dividir valor" ligado e valor ainda não digitado, o efeito fica
  // indeterminado — a frase esconde o total até a pessoa digitar.
  const valorPrevia = dividir && unico ? valorParcial : soma;
  // A pergunta "somar × substituir" só faz sentido quando a fixa está DE FATO
  // aplicada: existe fixa vigente E o lançamento manual da linha é zero ou
  // ausente (é a regra de combineEntries). Destino "evo" nunca soma no DRE,
  // então nunca pergunta.
  const fixaAplicadaNa = (id: string) => fixaPorRow.has(id) && !dreQ.data?.[id];
  const fixaAplicadaSelecao = Boolean(destino === "linha" && rowId && fixaAplicadaNa(rowId));
  const substituindo = fixaAplicadaSelecao && substitui === "substituir";
  const fixaValor = rowId ? (fixaValores[rowId] ?? null) : null;
  // Substituir a fixa: ela sai da base quando era ela que alimentava a linha
  // (combineEntries só aplica a fixa se a linha não tem lançamento direto).
  const diretoSelecao = chaveSelecao ? (dreQ.data?.[chaveSelecao] ?? 0) : 0;
  const basePrevia =
    substituindo && fixaValor !== null && diretoSelecao === 0 ? hojeSelecao - fixaValor : hojeSelecao;

  // Linha alimentada por cadastro (locação, IPTU, financiamento, investimento):
  // ela já entra no DRE todo mês por conta própria. É exatamente a linha em que
  // alguém classificaria o pagamento achando que está lançando a despesa.
  const cadastrosDaSelecao = useMemo(() => {
    if (destino !== "linha" || !rowId) return [] as Extra[];
    const todos = [...(extrasDoMes?.items ?? []), ...(extrasDoMes?.synthetic ?? [])];
    return todos.filter((e) => e.row_id === rowId && KINDS_CADASTRO.has(e.kind));
  }, [destino, rowId, extrasDoMes]);


  const classificar = useMutation({
    // A competência viaja nos vars (não na closure): se a pessoa mexer nela
    // enquanto a gravação corre, o aviso de sucesso ainda diz a competência
    // certa — a que foi gravada.
    mutationFn: (vars: { loteId: string; rotulo: string; compRotulo: string | null; itens: {
      transacaoId: string;
      destino: DestinoConciliacao;
      rowId: string | null;
      label: string | null;
      valor: number;
      substituiFixa: boolean;
    }[] }) =>
      conciliarFn({
        data: { loteId: vars.loteId, competenciaAno: compAno, competenciaMes: compMes0, itens: vars.itens },
      }),
    onMutate: () => {
      // Nova tentativa: o aviso e o destaque da falha anterior saem da tela.
      setErroAcao(null);
      setFalhaId(null);
    },
    onSuccess: (r, vars) => {
      // Com competência diferente, o aviso diz qual — senão a pessoa olha o
      // mês da tela, não vê o lançamento e acha que não pegou.
      toast.success(
        vars.compRotulo
          ? `${r.gravados} lançamento(s) classificado(s) na competência de ${vars.compRotulo}.`
          : `${r.gravados} lançamento(s) classificado(s).`,
      );
      // O lote inteiro vira UMA entrada de desfazer, com o lote_id que a RPC
      // devolveu — é ele que banco_desfazer_lote conhece.
      setLotes((h) => [{ loteId: r.loteId, rotulo: vars.rotulo, qtd: r.gravados }, ...h]);
      setSel(new Set());
      setSairam(0);
      setDestino(null);
      setRowId("");
      setSubstitui("somar");
      setExtraModo("agrupar");
      setExtraLabels({});
      setExtraLabelAgrupado("");
      setDividir(false);
      setValorParcial(null);
      setErroAcao(null);
      setFalhaId(null);
      setComp(null);
      setCompEdit(null);
      void qc.invalidateQueries({ queryKey: ["banco-pendentes", conta.id] });
      void qc.invalidateQueries({ queryKey: ["banco-conciliado"] });
      void qc.invalidateQueries({ queryKey: ["banco-pendentes-contagem"] });
    },
    // A gravação é atômica: quando um item falha, a RPC aborta o lote inteiro
    // e NADA foi gravado. Por isso aqui a seleção fica intacta (o operador
    // corrige o item e repete), nada entra em "Feito nesta visita" e nenhuma
    // entrada de desfazer é criada.
    onError: (e: Error) => {
      // A mensagem da RPC já termina em "— nada foi gravado"; garantimos a
      // frase caso o erro venha de outra falha.
      const msg = /nada foi gravado/i.test(e.message) ? e.message : `${e.message} — nada foi gravado.`;
      setErroAcao(msg);
      // A mensagem cita o lançamento pelo começo do uuid ("lançamento 3f2a…").
      // Se bater com uma linha visível, ela ganha destaque; se não bater com
      // nada visível, não inventamos destaque.
      const m = /lançamento\s+([0-9a-f]{4,})/i.exec(e.message);
      const alvo = m ? visiveis.find((p) => p.id.startsWith(m[1].toLowerCase())) : undefined;
      setFalhaId(alvo?.id ?? null);
      // Mesmo sem gravar nada, a fila volta ao estado real do banco.
      void qc.invalidateQueries({ queryKey: ["banco-pendentes", conta.id] });
      void qc.invalidateQueries({ queryKey: ["banco-pendentes-contagem"] });
    },
  });

  const desfazer = useMutation({
    mutationFn: (loteId: string) => desfazerFn({ data: { loteId } }),
    onSuccess: (r, loteId) => {
      toast.success(`Classificação desfeita — ${r.removidos} lançamento(s) de volta à lista.`);
      setLotes((h) => h.filter((l) => l.loteId !== loteId));
      void qc.invalidateQueries({ queryKey: ["banco-pendentes", conta.id] });
      void qc.invalidateQueries({ queryKey: ["banco-conciliado"] });
      void qc.invalidateQueries({ queryKey: ["banco-pendentes-contagem"] });
    },
    onError: (e: Error, loteId) => setErroDesfazer((m) => ({ ...m, [loteId]: e.message })),
  });

  // Linha criada pelo usuário é linha legítima do DRE e não está no SCHEMA —
  // sem esta lista a ponte recusaria um cadastro que aponta para ela.
  const customRowIds = useMemo(
    () => new Set((customRowsQ.data ?? []).map((c) => c.id)),
    [customRowsQ.data],
  );

  /**
   * Aplicar uma sugestão = encher a seleção e o destino, e parar aí.
   *
   * 🔴 A ordem importa, e cada passo desarma uma armadilha medida nesta tela:
   * limpar os filtros ANTES de marcar (senão o efeito da seleção poda o que o
   * filtro esconde, e quem clicou em «marcar os 17» recebe 12 mais um aviso
   * que parece defeito), ligar o modo múltiplo (senão um clique solto na
   * lista troca a seleção inteira por uma linha só) e NÃO abrir o painel do
   * DRE — a linha já foi escolhida por quem preencheu o cadastro.
   */
  const aplicarSugestao = (s: Sugestao) => {
    if (!s.proposta.pode) return;
    setBusca("");
    setDia(null);
    setSinalFiltro("tudo");
    setSoComecados(false);
    setSairam(0);
    setMulti(true);
    setSel(new Set(s.linhas.map((l) => l.id)));
    setDestino(s.proposta.destino);
    setRowId(s.proposta.rowId);
    if (s.proposta.destino === "extra") {
      setExtraModo("agrupar");
      setExtraLabelAgrupado(s.proposta.label);
    }
    // ⚠️ `substitui` volta ao padrão da tela, e isso é o oposto de decidir por
    //    ninguém: sem esta linha, um «substituir» escolhido para OUTRA linha e
    //    nunca gravado viajaria junto com a sugestão nova, e viraria resposta a
    //    uma pergunta que ninguém fez. O cartão avisa que a pergunta existe;
    //    respondê-la continua sendo ato de pessoa (§9).
    setSubstitui("somar");
    setDividir(false);
    setValorParcial(null);
    setErroAcao(null);
    setFalhaId(null);
    // 🔴 A COMPETÊNCIA, quando a contraparte diz que o dinheiro é de outro mês.
    //    Wellhub e TotalPass pagam em M o que foi consumido em M−1 — está
    //    gravado em `banco_contrapartes.competencia_offset_meses`, medido, não
    //    suposto. Sem isto a receita do agregador cai no mês errado e nada na
    //    tela avisa; com isto o cartão já diz qual mês, e o rodapé confirma.
    if (s.competenciaOffsetMeses !== 0) {
      const alvo = mes0 + s.competenciaOffsetMeses;
      const anoAlvo = ano + Math.floor(alvo / 12);
      const mesAlvo = ((alvo % 12) + 12) % 12;
      setComp(anoAlvo === ano && mesAlvo === mes0 ? null : { ano: anoAlvo, mes: mesAlvo });
    } else {
      setComp(null);
    }
    setCompEdit(null);
  };

  const confirmar = () => {
    if (!destino) return;
    const base =
      destino === "fora"
        ? "Não é DRE"
        : destino === "extra"
          ? `${rotuloDestino("extra", sinalUnico)} · ${nomeGrupo(rowId)}`
          : `${rotuloDestino(destino, sinalUnico)} · ${nomeLinha(rowId)}`;
    const rotulo =
      destino === "extra" && !unico && extraModo === "agrupar"
        ? `${base} — “${extraLabelAgrupado.trim()}”`
        : base;
    const itens = selecionados.map((p) => ({
      transacaoId: p.id,
      destino,
      rowId: destino === "fora" ? null : rowId,
      label:
        destino !== "extra"
          ? null
          : !unico && extraModo === "agrupar"
            ? extraLabelAgrupado.trim()
            : (extraLabels[p.id] ?? "").trim(),
      // O valor é o que resta do lançamento (abs(valor) quando nada foi
      // classificado ainda); a divisão é o único caminho com valor digitado.
      valor: dividir && unico ? (valorParcial ?? 0) : p.resta,
      // "Substituir a fixa" só existe quando ela está de fato aplicada —
      // nos outros casos grava false em vez de deixar o rádio decidir.
      substituiFixa: Boolean(destino === "linha" && rowId && fixaAplicadaNa(rowId) && substitui === "substituir"),
    }));
    classificar.mutate({
      loteId: crypto.randomUUID(),
      rotulo,
      compRotulo: compDiferente ? `${MONTHS_FULL[compMes0]} de ${compAno}` : null,
      itens,
    });
  };

  return (
    <>
      {aba === "mes" && (
      <PainelSugestoes
        pendentes={pendentes}
        extras={extrasQ.data ?? []}
        contrapartes={contrapartesQ.data ?? []}
        extrasErro={extrasQ.error?.message ?? null}
        extrasCarregando={extrasQ.isLoading}
        ano={compAno}
        mes0={compMes0}
        customRowIds={customRowIds}
        unitId={unitId}
        sel={sel}
        fixaAplicadaNa={fixaAplicadaNa}
        nomeLinha={nomeLinha}
        nomeGrupo={nomeGrupo}
        onAplicar={aplicarSugestao}
      />
      )}

      {aba === "fila" && (
      <>
      <Bloco
        titulo="Pendente de classificação"
        subtitulo={`Lançamentos de ${MONTHS_FULL[mes0]} de ${ano} na conta Ag. ${conta.agencia} · Cc. ${conta.numero}. Classificar aqui ainda não muda nenhum número do DRE. Duplo clique abre os destinos no centro da tela.`}
        acao={
          pendentes.length > 0 ? (
            <Button
              size="sm"
              variant={multi ? "secondary" : "outline"}
              className="h-7 shrink-0 px-2.5 text-[11px]"
              aria-pressed={multi}
              onClick={() => {
                // Desligar limpa a seleção e esconde as caixas.
                if (multi) setSel(new Set());
                setMulti(!multi);
              }}
            >
              <ListChecks className="size-3.5 mr-1" />
              Selecionar vários
            </Button>
          ) : undefined
        }
      >
        {pendentesQ.isLoading && <div className="text-[12px] text-muted-foreground">Carregando…</div>}
        {pendentesQ.error && <div className="text-[12px] text-destructive">{pendentesQ.error.message}</div>}
        {pendentesQ.data && pendentes.length === 0 && (
          <div className="text-[12px] text-muted-foreground">
            Nada pendente neste mês — tudo classificado ou o extrato ainda não foi importado.
          </div>
        )}
        {pendentes.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {multi && (
              <label className="flex items-center gap-2 text-[12px] text-muted-foreground cursor-pointer">
                <Checkbox
                  checked={estadoTodos}
                  onCheckedChange={(v) => toggleTodos(v === true)}
                  aria-label="Selecionar todos os lançamentos visíveis"
                  className="data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground"
                />
                Todos os visíveis
              </label>
            )}
            <div className="relative w-full sm:w-[340px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Filtrar por histórico, complemento, documento ou valor…"
                aria-label="Filtrar lançamentos"
                className="h-8 w-full pl-8 pr-7 text-[13px]"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca("")}
                  aria-label="Limpar filtro"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {filtroAtivo && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {porTexto.length} de {pendentes.length}
              </span>
            )}
          </div>
        )}
        {pendentes.length > 0 && porTexto.length > 0 && (
          <div className="space-y-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  ["tudo", "Tudo", porTexto.length],
                  ["saidas", "Saídas", nSaidas],
                  ["entradas", "Entradas", nEntradas],
                ] as const).map(([chave, rotulo, n]) => (
                  <button
                    key={chave}
                    type="button"
                    disabled={n === 0 && sinalFiltro !== chave}
                    aria-pressed={sinalFiltro === chave}
                    onClick={() => setSinalFiltro(chave)}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums transition-colors motion-reduce:transition-none",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      sinalFiltro === chave
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border/60 text-muted-foreground hover:text-foreground",
                      n === 0 && sinalFiltro !== chave && "opacity-40",
                    )}
                  >
                    {rotulo} ({n})
                  </button>
                ))}
                {nComecados > 0 && (
                  <button
                    type="button"
                    aria-pressed={soComecados}
                    onClick={() => setSoComecados(!soComecados)}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums transition-colors motion-reduce:transition-none",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      soComecados
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    só os começados ({nComecados})
                  </button>
                )}
                <SeletorDiaMes ano={ano} mes0={mes0} contagens={porDia} dia={dia} onChange={setDia} />
              </div>
            </div>
            {/* Barra de resultado: só a contagem do que a lista mostra agora. */}
            <div className="rounded-[9px] border border-border bg-muted px-3 py-[9px] font-mono text-[12px]" aria-live="polite">
              <span className="font-semibold tabular-nums text-foreground">{visiveis.length}</span>{" "}
              <span className="text-muted-foreground">{visiveis.length === 1 ? "transação" : "transações"}</span>
            </div>
          </div>
        )}
        {pendentes.length > 0 && visiveis.length === 0 && (
          <div className="text-[12px] text-muted-foreground">
            {dia && filtroAtivo
              ? "nenhum lançamento neste dia com esse texto"
              : dia
                ? "nenhum lançamento neste dia"
                : "Nenhum lançamento corresponde ao filtro."}
          </div>
        )}
        {visiveis.length > 0 && (
          // select-none enquanto o modo "Selecionar vários" está ligado, não só
          // durante o arrasto — senão o shift+clique pinta o texto de azul.
          <div className={cn("divide-y divide-border/40", (multi || arrastando) && "select-none")}>
            {visiveis.map((p) => (
              <LinhaPendente
                key={p.id}
                p={p}
                marcado={sel.has(p.id)}
                destacado={p.id === falhaId}
                multi={multi}
                onClique={(e) => cliqueLinha(e, p)}
                onCliqueCapture={(e) => cliqueCaptureLinha(e, p)}
                onDblClique={(e) => dblCliqueLinha(e, p)}
                onMouseDownRow={mouseDownLinha}
                onToggleMarcado={(v) => toggleMarcadoLinha(p, v)}
                onPointerDownRow={(e) => pointerDownLinha(e, p)}
                onPointerEnterRow={() => pointerEnterLinha(p)}
              />
            ))}
          </div>
        )}
      </Bloco>

      {selecionados.length > 0 && (
        <Card className="sticky bottom-0 z-20 max-h-[55vh] overflow-y-auto border-primary/40 bg-card p-3 space-y-3 shadow-lg">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[13px] font-medium">
              {selecaoMista ? (
                <>
                  {selecionados.length} selecionados · {selSaidas.length} saída{selSaidas.length === 1 ? "" : "s"}{" "}
                  <span className="tabular-nums">{fmtBRL(somaSaidas)}</span> · {selEntradas.length} entrada
                  {selEntradas.length === 1 ? "" : "s"} <span className="tabular-nums">{fmtBRL(somaEntradas)}</span>
                </>
              ) : (
                <>
                  {selecionados.length} selecionado(s) — <span className="tabular-nums">{fmtBRL(soma)}</span>
                </>
              )}
              {sairam > 0 && (
                <span className="block pt-0.5 text-[11px] font-normal text-warning">
                  {sairam} lançamento{sairam === 1 ? "" : "s"} saíram da seleção porque não
                  {sairam === 1 ? " está" : " estão"} neste filtro.
                </span>
              )}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {destinos.map((d) => (
                <Button
                  key={d}
                  size="sm"
                  variant={destino === d ? "default" : "outline"}
                  className="h-7 px-2.5 text-[11px]"
                  onClick={() => {
                    setDestino(d);
                    setErroAcao(null);
                    setFalhaId(null);
                    if (d === "linha" || d === "evo") setPainelAberto(true);
                  }}
                >
                  {rotuloDestino(d, sinalUnico)}
                </Button>
              ))}
            </div>
            {unico && (
              <Button
                size="sm"
                variant={dividir ? "secondary" : "ghost"}
                className="h-7 px-2.5 text-[11px]"
                onClick={() => {
                  setDividir((v) => !v);
                  setValorParcial(null);
                }}
              >
                Dividir valor
              </Button>
            )}
          </div>
          {selecaoMista && (
            <div className="text-[11px] text-muted-foreground">
              Seleção mista: só aparecem os destinos que servem para entrada e saída.
            </div>
          )}

          {destino && (
            <div className="space-y-3 border-t border-border/60 pt-3">
              {/* Competência: na maioria esmagadora é o mês da tela e ninguém
                  toca. Quando difere, a linha ganha a cor de atenção e um
                  atalho para voltar — e o botão de confirmar escreve por
                  extenso para não passar batido num lote. */}
              <div
                className={cn(
                  "flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12px]",
                  compDiferente ? "font-medium text-warning" : "text-muted-foreground",
                )}
              >
                {compEdit ? (
                  <>
                    <span>{rotuloComp}</span>
                    <NativeSelect
                      size="sm"
                      value={compEdit.mes}
                      onChange={(e) => setCompEdit({ ...compEdit, mes: Number(e.target.value) })}
                      aria-label="Mês da competência"
                      wrapperClassName="w-auto"
                    >
                      {mesesValidosComp.map((m) => (
                        <option key={m} value={m}>
                          {MONTHS_FULL[m]}
                        </option>
                      ))}
                    </NativeSelect>
                    <NativeSelect
                      size="sm"
                      value={compEdit.ano}
                      onChange={(e) => {
                        const a = Number(e.target.value);
                        // O ano novo pode não ter o mês atual dentro da faixa —
                        // prende no primeiro mês válido daquele ano.
                        const meses = mesesValidosParaAno(a);
                        setCompEdit({ ano: a, mes: meses.includes(compEdit.mes) ? compEdit.mes : meses[0] });
                      }}
                      aria-label="Ano da competência"
                      wrapperClassName="w-auto"
                    >
                      {anosValidosComp.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={confirmarComp}>
                      pronto
                    </Button>
                  </>
                ) : (
                  <>
                    <span>
                      {rotuloComp}{" "}
                      <span className={cn("tabular-nums", compDiferente ? "font-semibold" : "font-medium text-foreground")}>
                        {MONTHS_FULL[compMes0]} de {compAno}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="underline underline-offset-2 hover:text-foreground"
                      onClick={() => setCompEdit({ ano: compAno, mes: compMes0 })}
                    >
                      trocar
                    </button>
                    {compDiferente && (
                      <button
                        type="button"
                        className="underline underline-offset-2 hover:text-foreground"
                        onClick={() => setComp(null)}
                      >
                        voltar para {MONTHS_FULL[mes0]}
                      </button>
                    )}
                  </>
                )}
              </div>

              {precisaLinha && (
                <div className="space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Linha do DRE</div>
                  {rowId ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium">{nomeLinha(rowId)}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => setPainelAberto(true)}
                      >
                        trocar linha
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-[12px]"
                      onClick={() => setPainelAberto(true)}
                    >
                      Escolher a linha do DRE…
                    </Button>
                  )}
                </div>
              )}

              {destino === "linha" && rowId && fixaAplicadaNa(rowId) && (
                <div className="space-y-1.5">
                  <div className="text-[12px] text-warning">
                    Esta linha já tem despesa fixa em {MONTHS_FULL[compMes0]}:
                  </div>
                  <label className="flex items-center gap-2 text-[13px]">
                    <input
                      type="radio"
                      className="accent-primary"
                      checked={substitui === "somar"}
                      onChange={() => setSubstitui("somar")}
                    />
                    Somar com a fixa
                  </label>
                  <label className="flex items-center gap-2 text-[13px]">
                    <input
                      type="radio"
                      className="accent-primary"
                      checked={substitui === "substituir"}
                      onChange={() => setSubstitui("substituir")}
                    />
                    Substituir a fixa deste mês
                  </label>
                </div>
              )}

              {destino === "linha" && rowId && fixaPorRow.has(rowId) && !fixaAplicadaNa(rowId) && (
                <div className="text-[12px] text-muted-foreground">
                  Esta linha tem despesa fixa cadastrada
                  {fixaValor !== null && (
                    <>
                      {" "}
                      (<span className="tabular-nums">{fmtBRL(fixaValor)}</span>)
                    </>
                  )}
                  , mas ela não está valendo neste mês porque já existe lançamento manual.
                </div>
              )}

              {destino === "extra" && (
                <>
                  <div className="space-y-1">
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Grupo do DRE</div>
                    <NativeSelect value={rowId} onChange={(e) => setRowId(e.target.value)} aria-label="Grupo do DRE">
                      <option value="">Escolha o grupo…</option>
                      {gruposSinal.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  {!unico && (
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 text-[13px]">
                        <input
                          type="radio"
                          className="accent-primary"
                          checked={extraModo === "agrupar"}
                          onChange={() => setExtraModo("agrupar")}
                        />
                        Agrupar — um nome só para todos
                      </label>
                      <label className="flex items-center gap-2 text-[13px]">
                        <input
                          type="radio"
                          className="accent-primary"
                          checked={extraModo === "individual"}
                          onChange={() => setExtraModo("individual")}
                        />
                        Individual — um nome para cada
                      </label>
                    </div>
                  )}
                  {!unico && extraModo === "agrupar" ? (
                    <Input
                      value={extraLabelAgrupado}
                      onChange={(e) => setExtraLabelAgrupado(e.target.value)}
                      placeholder="Nome do extra"
                      aria-label="Nome do extra"
                    />
                  ) : (
                    selecionados.map((p) => (
                      <div key={p.id} className="space-y-1">
                        <div className="truncate text-[11px] text-muted-foreground">
                          {fmtDataBR(p.dataLancamento)} · {p.historico}
                        </div>
                        <Input
                          value={extraLabels[p.id] ?? ""}
                          onChange={(e) => setExtraLabels((m) => ({ ...m, [p.id]: e.target.value }))}
                          placeholder="Nome do extra"
                          aria-label={`Nome do extra para ${p.historico}`}
                        />
                      </div>
                    ))
                  )}
                </>
              )}

              {dividir && unico && (
                <div className="space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Valor desta classificação — resta {fmtBRL(unico.resta)}
                  </div>
                  <MoneyInput
                    value={valorParcial ?? 0}
                    onCommit={(v) => setValorParcial(v > 0 ? v : null)}
                    className="w-[180px]"
                  />
                  <div className="text-[11px] text-muted-foreground">
                    O que sobrar continua pendente, para outro destino.
                  </div>
                </div>
              )}

              {destino !== "fora" && rowId && (
                <div className="rounded-md bg-muted/50 px-3 py-2 text-[12px] leading-relaxed">
                  {destino === "evo" ? (
                    <>
                      <span className="font-medium">{nomeLinha(rowId)}</span> — hoje{" "}
                      <span className="tabular-nums">{fmtBRL(hojeSelecao)}</span> no DRE · estes lançamentos não
                      somam: já vieram do EVO.
                    </>
                  ) : (
                    <>
                      <span className="font-medium">
                        {destino === "extra" ? nomeGrupo(rowId) : nomeLinha(rowId)}
                      </span>{" "}
                      — <span className="tabular-nums">{fmtBRL(hojeSelecao)}</span> no DRE hoje
                      {valorPrevia !== null && (
                        <>
                          {" "}
                          · você está classificando{" "}
                          <span className="tabular-nums font-medium">{fmtBRL(valorPrevia)}</span>{" "}
                          {destino === "extra" ? "neste grupo" : "nesta linha"}
                        </>
                      )}
                      {substituindo && (
                        <>
                          {" "}
                          · a fixa
                          {fixaValor !== null && (
                            <>
                              {" "}
                              de <span className="tabular-nums">{fmtBRL(fixaValor)}</span>
                            </>
                          )}{" "}
                          deste mês fica marcada como substituída — sem efeito no DRE por enquanto
                        </>
                      )}
                      {cadastrosDaSelecao.length > 0 && (
                        <div className="mt-1 text-[11px] text-muted-foreground/70">
                          este valor vem do cadastro «{cadastrosDaSelecao[0].label}» e entra no DRE todo mês por
                          conta própria
                        </div>
                      )}
                    </>

                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm" disabled={!confirmarPronto || classificar.isPending} onClick={confirmar}>
                  {classificar.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : compDiferente ? (
                    // Num lote a competência passa despercebida — o botão a
                    // escreve por extenso.
                    `Classificar ${selecionados.length} lançamento(s) na competência de ${MONTHS_FULL[compMes0]} de ${compAno}`
                  ) : (
                    `Classificar ${selecionados.length} lançamento(s)`
                  )}
                </Button>
                {erroAcao && (
                  <div
                    role="alert"
                    className="max-w-prose rounded-[9px] border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] leading-snug text-destructive"
                  >
                    {erroAcao}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {lotes.length > 0 && (
        <Bloco
          titulo="Feito nesta visita"
          subtitulo="Enquanto a conciliação não é ligada ao DRE, cada ação pode ser desfeita."
        >
          <div className="divide-y divide-border/40">
            {lotes.map((l) => (
              <div key={l.loteId} className="py-1.5 space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px]">
                    {l.rotulo} — {l.qtd} lançamento(s)
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    disabled={desfazer.isPending}
                    onClick={() => desfazer.mutate(l.loteId)}
                  >
                    <Undo2 className="size-3 mr-1" />
                    Desfazer
                  </Button>
                </div>
                {erroDesfazer[l.loteId] && <div className="text-[11px] text-destructive">{erroDesfazer[l.loteId]}</div>}
              </div>
            ))}
          </div>
        </Bloco>
      )}

      {unitId && precisaLinha && destino && (
        <PainelDre
          aberto={painelAberto}
          onOpenChange={setPainelAberto}
          unitId={unitId}
          ano={compAno}
          mes0={compMes0}
          destino={destino}
          sinalUnico={sinalUnico}
          hojeNoDre={hojeNoDre}
          diretoMap={dreQ.data ?? {}}
          extrasAll={extrasQ.data ?? []}
          extrasDoMes={extrasDoMes}
          fixaValores={fixaValores}
          customRowsData={customRowsQ.data ?? []}
          conciliadoPorChave={conciliadoPorChave}
          conciliadoErro={conciliadoQ.error?.message ?? null}
          onEscolher={(id) => {
            setRowId(id);
            setPainelAberto(false);
          }}
        />
      )}

      <DialogoDestinos p={dialogoP} onFechar={() => setDialogoP(null)} onEscolher={escolherDoDialogo} />
      </>
      )}
    </>
  );
}

function ConciliacaoPage() {
  const period = usePeriod();
  const { year: ano, month: mes0 } = period;
  const saudeFn = useServerFn(getBancoSaude);
  const { data: saude, isLoading } = useQuery({ queryKey: ["banco-saude"], queryFn: () => saudeFn() });

  // Item 3 — aquecimento: as quatro leituras do ConciliacaoConta que NÃO
  // dependem da conta começam aqui, junto com getBancoSaude. Mesmas chaves,
  // funções e opções do filho — quando ele monta, o React Query deduplica e
  // ele encontra os dados já em voo ou prontos. Nada é renderizado daqui.
  const unitWarm = period.unit === "ALL" ? null : period.unit;
  const warmCustomRowsFn = useServerFn(listCustomRows);
  const warmExtrasFn = useServerFn(listExtras);
  const warmEntriesFn = useServerFn(getEntries);
  const warmConciliadoFn = useServerFn(getBancoConciliadoPorLinha);
  useQuery({
    queryKey: ["customRows", unitWarm],
    queryFn: () => warmCustomRowsFn({ data: { unitId: unitWarm! } }),
    enabled: !!unitWarm,
  });
  useQuery({
    queryKey: ["extras", unitWarm, ano],
    queryFn: () => warmExtrasFn({ data: { unitId: unitWarm, ano } }),
    enabled: !!unitWarm,
  });
  useQuery({
    queryKey: ["entries", unitWarm, ano, mes0],
    queryFn: () => warmEntriesFn({ data: { unitId: unitWarm!, year: ano, month: mes0 } }),
    enabled: !!unitWarm,
  });
  useQuery({
    queryKey: ["banco-conciliado", unitWarm, ano, mes0],
    queryFn: () => warmConciliadoFn({ data: { unitId: unitWarm!, ano, mes: mes0 } }),
    enabled: !!unitWarm,
  });

  // Mesma conta das outras telas: a ativa da unidade atual; ALL → a primeira.
  const contaAlvo = useMemo(() => {
    if (!saude) return null;
    const contas = saude.conexoes.flatMap((c) => c.contas).filter((c) => c.ativa);
    if (contas.length === 0) return null;
    if (period.unit !== "ALL") return contas.find((c) => c.unitId === period.unit) ?? contas[0];
    return contas[0];
  }, [saude, period.unit]);

  const de = useSearch({
    strict: false,
    select: (s) => (s as { de?: string } | undefined)?.de,
  });

  /**
   * ⭐ DUAS ABAS, e a ordem é a decisão: o MÊS primeiro, a fila depois.
   *
   * O Gustavo pediu que a tela do «sobrou» entrasse aqui, e a medição dá razão
   * a ele: o retrato é lido do extrato INTEIRO, classificado ou não, e o total
   * é imune a erro de classificação. Ele não é resultado do trabalho de
   * conciliar — é o contexto dele. Lado a lado, «o caixa caiu R$ 17.464,34» e
   * «130 linhas por classificar» se explicam mutuamente.
   */
  const [aba, setAba] = useState<"mes" | "fila">("mes");
  const [modo, setModo] = useState<"leigo" | "tecnico">("leigo");
  const retratoFn = useServerFn(getRetratoDoMes);
  const pontasFn = useServerFn(pontasDoMesDaUnidade);
  const retratoQ = useQuery({
    queryKey: ["retrato-do-mes", unitWarm, ano, mes0],
    queryFn: () => retratoFn({ data: { unitId: unitWarm!, ano, mes: mes0 } }),
    enabled: !!unitWarm && aba === "mes",
  });
  const pontasQ = useQuery({
    queryKey: ["pontas-do-mes", unitWarm, ano, mes0],
    queryFn: () => pontasFn({ data: { unitId: unitWarm!, ano, mes: mes0 } }),
    enabled: !!unitWarm && aba === "mes",
  });
  const retrato = retratoQ.data?.retrato;
  const veredicto = useMemo(
    () => (pontasQ.data && retrato ? conferirMes(pontasQ.data.pontas as PontasDoMes, retrato.caixa) : null),
    [pontasQ.data, retrato],
  );

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      {de === "integracao-banco" && (
        <Link
          to="/contas/integracao-banco"
          className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Integração bancária
        </Link>
      )}
      <header className="flex items-center gap-2">
        <ArrowRightLeft className="size-5 text-primary" />
        <div>
          <h1 className="text-lg font-semibold">Conciliação bancária</h1>
          <p className="text-[12px] text-muted-foreground">
            Diga o que cada lançamento do extrato é no DRE. A ligação com o DRE é a próxima etapa — classificar aqui
            ainda não muda nenhum número.
          </p>
        </div>
      </header>

      {isLoading && <div className="text-[13px] text-muted-foreground">Carregando…</div>}

      {saude && !contaAlvo && (
        <div className="text-[13px] text-muted-foreground">Nenhuma conta bancária ativa.</div>
      )}

      {contaAlvo && (
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ["mes", "O mês"],
            ["fila", "Classificar"],
          ] as const).map(([k, rot]) => (
            <button
              key={k}
              type="button"
              aria-pressed={aba === k}
              onClick={() => setAba(k)}
              className={cn(
                "rounded-full border px-3 py-1 text-[12px] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                aba === k
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {rot}
            </button>
          ))}
          {/* ⭐ O seletor de leitura só existe na aba do mês. */}
          {aba === "mes" && (
            <div className="ml-auto flex gap-1">
              {([
                ["leigo", "Em palavras"],
                ["tecnico", "Demonstração"],
              ] as const).map(([k, rot]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={modo === k}
                  onClick={() => setModo(k)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] transition-colors motion-reduce:transition-none",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    modo === k
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {rot}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {contaAlvo && aba === "mes" && (
        <>
          {/* 🔴 DEFEITO ACHADO PELO GUSTAVO EM 09/09/2026: com o Período em
              «todas as unidades» a aba abria VAZIA — cabeçalho, abas, e nada.
              As duas consultas ficam desligadas (`enabled: !!unitWarm`) e não
              havia estado nenhum para isso.

              ⚠️ A mensagem existia na rota separada e eu a perdi ao mover o
              componente para cá. Tela em branco não é «não tem»: é a tela sem
              saber dizer o que houve, que é o §3 na sua forma mais crua. */}
          {!unitWarm && (
            <div className="text-[13px] text-muted-foreground">
              Escolha uma unidade no seletor de Período. Esta conta é de uma academia por vez —
              somar unidades diferentes num número só esconde qual delas está pagando a conta.
            </div>
          )}
          {retratoQ.isLoading && (
            <div className="text-[13px] text-muted-foreground">Lendo o extrato…</div>
          )}
          {/* 🔴 §3: consulta que falha diz que falhou; não vira mês sem movimento. */}
          {retratoQ.error && (
            <div className="text-[13px] text-destructive">
              Não consegui ler o extrato, então não sei o que aconteceu no mês:{" "}
              {retratoQ.error.message}
            </div>
          )}
          {retrato && retratoQ.data && retratoQ.data.lancamentos === 0 && (
            <div className="text-[13px] text-muted-foreground">
              Nenhum lançamento em {MONTHS_FULL[mes0]}. Ou o mês não teve movimento, ou o extrato
              ainda não foi importado.
            </div>
          )}
          {retrato && retratoQ.data && retratoQ.data.lancamentos > 0 && (
            modo === "leigo" ? (
              <RetratoLeigo
                retrato={retrato}
                linhas={retratoQ.data.linhas}
                lancamentos={retratoQ.data.lancamentos}
                reconhecidas={retratoQ.data.reconhecidas}
                veredicto={veredicto}
                contasDaUnidade={pontasQ.data?.contasDaUnidade}
                contasComLeituraNaAbertura={pontasQ.data?.contasComLeitura.abertura}
              />
            ) : (
              <RetratoTecnico
                retrato={retrato}
                linhas={retratoQ.data.linhas}
                lancamentos={retratoQ.data.lancamentos}
                reconhecidas={retratoQ.data.reconhecidas}
                veredicto={veredicto}
              />
            )
          )}
        </>
      )}

      {contaAlvo && (
        <ConciliacaoConta
          key={contaAlvo.id}
          conta={contaAlvo}
          ano={ano}
          mes0={mes0}
          aba={aba}
          onAplicou={() => setAba("fila")}
        />
      )}
    </div>
  );
}
