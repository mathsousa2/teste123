import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Save, X, Lock, LockOpen, CheckCircle2, Clock } from "lucide-react";
import { usePeriod } from "@/components/app/PeriodContext";
import { KpiCard } from "@/components/app/KpiCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  getEntries, getEntriesAggregated, getCurrentRole, upsertEntry, listUnits,
} from "@/lib/finance/entries.functions";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import {
  getMonthClose, setMonthClose, reopenMonth, getPreviaDoFechamento, type PreviaParaOResumo,
} from "@/lib/finance/freeze.functions";
import { ehAvisoDeFechamento } from "@/lib/finance/fechamentoCronograma";
import type { Snapshot } from "@/lib/finance/fechamento/snapshot";
import { calcMonth, activeCustomRows, MONTHS_FULL, fmtBRL, type EntriesMap } from "@/lib/finance/schema";
import { extrasByRowForMonth, combineEntries } from "@/lib/finance/combine";
import { Moeda } from "@/components/finance/caixa/Moeda";
import { ddmm } from "@/components/finance/caixa/formato";
import { EnviarFechamentoCard } from "@/components/finance/EnviarFechamentoCard";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/_authenticated/contas/resumo")({
  head: () => ({ meta: [{ title: "Resumo — M4 Contas" }] }),
  component: ResumoPage,
});

const KPI_KEYS = [
  "kpi_ativos",
  "kpi_inadimplentes",
  "kpi_checkins_gp",
  "kpi_checkins_tp",
  "kpi_avulsos",
  "kpi_personais",
] as const;
type KpiKey = (typeof KPI_KEYS)[number];

const fmtInt = (n: number) =>
  Math.round(n).toLocaleString("pt-BR", { maximumFractionDigits: 0 });

function ResumoPage() {
  const { unit, year, month } = usePeriod();
  const isAll = unit === "ALL";

  const fetchUnits = useServerFn(listUnits);
  const fetchEntries = useServerFn(getEntries);
  const fetchAgg = useServerFn(getEntriesAggregated);
  const fetchExtras = useServerFn(listExtras);
  const fetchCustomRows = useServerFn(listCustomRows);
  const fetchRole = useServerFn(getCurrentRole);
  const saveEntry = useServerFn(upsertEntry);
  const qc = useQueryClient();

  const unitParam = isAll ? null : unit;

  const { data: units = [] } = useQuery({
    queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000,
  });
  const { data: role } = useQuery({
    queryKey: ["currentRole"], queryFn: () => fetchRole(), staleTime: 60_000,
  });
  const canEdit = (role?.canEdit ?? false) && !isAll;
  const isAdminRole = (role?.roles ?? []).includes("admin");
  const [closeBlock, setCloseBlock] = useState<string | null>(null);

  // Entries (per unit) or aggregated total (ALL)
  const { data: entries = {} } = useQuery<EntriesMap>({
    queryKey: isAll ? ["aggEntries", year, month] : ["entries", unit, year, month],
    queryFn: async () =>
      isAll
        ? (await fetchAgg({ data: { year, month } })).total
        : await fetchEntries({ data: { unitId: unit as string, year, month } }),
  });

  const { data: extras = [] } = useQuery({
    queryKey: ["extras", unitParam],
    queryFn: () => fetchExtras({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });
  const { data: customRows = [] } = useQuery({
    queryKey: ["customRows", unitParam],
    queryFn: () => fetchCustomRows({ data: { unitId: unitParam } }),
    staleTime: 30_000,
  });

  const monthExtras = extrasByRowForMonth(extras, year, month, unitParam);
  const combined = combineEntries(entries, monthExtras.totals, monthExtras.fixed);
  const summary = calcMonth(combined, month, activeCustomRows(customRows, year, month));
  // M6: o fechamento publicado NÃO pode depender de preferência de visualização. O botão
  // «Com/Sem financiamentos» saiu em 15/09 (o financeiro sempre entra no resultado; o caixa nunca),
  // então o que se fecha é exatamente o que a tela mostra — o nome fica para marcar a intenção.
  const fechamento = summary;

  const unitMeta = isAll
    ? { name: "Consolidado", color: "var(--primary)" }
    : units.find((u) => u.id === unit) ?? { name: unit, color: "var(--primary)" };

  // Edit state
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<KpiKey, number>>(() =>
    KPI_KEYS.reduce((acc, k) => ({ ...acc, [k]: 0 }), {} as Record<KpiKey, number>),
  );

  // Read current stored values (raw entries — never extras)
  const stored: Record<KpiKey, number> = KPI_KEYS.reduce((acc, k) => {
    acc[k] = Number(entries[k] || 0);
    return acc;
  }, {} as Record<KpiKey, number>);

  useEffect(() => {
    if (!editing) setDraft(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, editing]);

  const values = editing ? draft : stored;
  const ativos = values.kpi_ativos;
  const inad = values.kpi_inadimplentes;
  const adimp = Math.max(0, ativos - inad);
  const inadPct = ativos > 0 ? (inad / ativos) * 100 : 0;
  const totalCheckins = values.kpi_checkins_gp + values.kpi_checkins_tp;

  const saveMut = useMutation({
    mutationFn: async () => {
      if (isAll || !unit) throw new Error("Selecione uma unidade");
      for (const k of KPI_KEYS) {
        await saveEntry({
          data: { unitId: unit as string, year, month, rowId: k, value: Number(draft[k] || 0) },
        });
      }
    },
    onSuccess: async () => {
      toast.success("Indicadores salvos");
      setEditing(false);
      await qc.invalidateQueries({ queryKey: ["entries", unit, year, month] });
      await qc.invalidateQueries({ queryKey: ["yearEntries", unit, year] });
      await qc.invalidateQueries({ queryKey: ["aggEntries"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao salvar"),
  });

  // Fechamento do mês — leva 4 (15/09/2026): fechar GRAVA o snapshot (DRE + DFC) que o portal do
  // investidor lê; o override do resultado (por unidade e por investidor) e o congelamento saíram
  // (decisão 1626: nasceram de confundir resultado com distribuído).
  const fetchMonthClose = useServerFn(getMonthClose);
  const saveMonthClose = useServerFn(setMonthClose);
  const reopenMonthFn = useServerFn(reopenMonth);
  const { data: monthClose = null } = useQuery({
    queryKey: ["monthClose", unit, year, month],
    queryFn: () =>
      fetchMonthClose({ data: { unitId: unit as string, year, month } }),
    enabled: !isAll && canEdit,
    staleTime: 30_000,
  });

  const [closeOpen, setCloseOpen] = useState(false);
  const [closeObs, setCloseObs] = useState("");

  function openCloseDialog() {
    setCloseObs(monthClose?.observacao ?? "");
    setCloseBlock(null);
    setCloseOpen(true);
  }

  async function invalidateClose() {
    await qc.invalidateQueries({ queryKey: ["monthClose", unit, year, month] });
    await qc.invalidateQueries({ queryKey: ["mesesFechadosComSnapshot"] });
    await qc.invalidateQueries({ queryKey: ["previaDoFechamento"] });
  }

  const closeMut = useMutation({
    mutationFn: async (force?: boolean) => {
      if (isAll || !unit) throw new Error("Selecione uma unidade");
      return saveMonthClose({
        data: {
          unitId: unit as string,
          year,
          month,
          observacao: closeObs.trim() ? closeObs.trim() : null,
          force: force === true,
        },
      });
    },
    onSuccess: async (r) => {
      // Mês já fechado com snapshot: só a observação mudou — os números do portal não (1626).
      toast.success(r.snapshotMantido ? "Observação salva — os números gravados não mudaram" : "Mês fechado — números gravados para o portal");
      setCloseBlock(null);
      setCloseOpen(false);
      await invalidateClose();
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : "Falha ao fechar";
      // Qualquer trava do fechamento (a–f; `ehAvisoDeFechamento` é quem as conhece) abre o painel
      // com o caminho "Fechar mesmo assim" — não só a de amortização.
      if (ehAvisoDeFechamento(msg)) setCloseBlock(msg);
      toast.error(msg);
    },
  });

  const reopenMut = useMutation({
    mutationFn: async () => {
      if (isAll || !unit) throw new Error("Selecione uma unidade");
      await reopenMonthFn({ data: { unitId: unit as string, year, month } });
    },
    onSuccess: async () => {
      toast.success("Mês reaberto");
      await invalidateClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao reabrir"),
  });

  // O que está publicado: o resultado do snapshot quando o fechamento o gravou; senão (mês fechado
  // antes do registro do caixa) o calculado das entries — que é o que o portal também mostra.
  const snapshot = monthClose?.fechado ? monthClose.snapshot : null;
  const publishedValue = snapshot ? snapshot.resultado : fechamento.resultado;
  const valorOuTraco = (v: number | null) => (v === null ? "—" : fmtBRL(v));
  const dataBrDe = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  // A PRÉVIA (leva 4b): num mês que VAI gravar (aberto, ou fechado antes do registro do caixa), o
  // diálogo mostra o que o servidor vai gravar — a mesma leitura e a mesma régua de `setMonthClose`,
  // sem gravar. Só admin (as tabelas de banco são de admin; para outro papel a RLS diria «sem conta»).
  // Mês fechado com snapshot não pede prévia: o diálogo mostra o gravado.
  const fetchPrevia = useServerFn(getPreviaDoFechamento);
  const vaiGravar = !snapshot;
  const previaQ = useQuery({
    queryKey: ["previaDoFechamento", unit, year, month],
    queryFn: () => fetchPrevia({ data: { unitId: unit as string, year, month } }),
    enabled: closeOpen && !isAll && isAdminRole && vaiGravar,
    retry: false,
  });


  return (
    <div className="space-y-6">
      <div className="flex items-baseline gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-semibold">
            Resumo da unidade —{" "}
            <span style={{ color: unitMeta.color as string }}>{unitMeta.name}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {MONTHS_FULL[month]} de {year}
          </p>
        </div>
        {canEdit && (
          <div className="ml-auto flex gap-2">
            {!editing ? (
              <button
                onClick={() => { setDraft(stored); setEditing(true); }}
                className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40 inline-flex items-center gap-1.5"
              >
                <Pencil className="size-3.5" /> Editar indicadores
              </button>
            ) : (
              <>
                <button
                  onClick={() => setEditing(false)}
                  disabled={saveMut.isPending}
                  className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <X className="size-3.5" /> Cancelar
                </button>
                <button
                  onClick={() => saveMut.mutate()}
                  disabled={saveMut.isPending}
                  className="text-xs px-3 py-1.5 rounded-md border border-primary/60 text-primary bg-primary/10 hover:bg-primary/20 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="size-3.5" /> {saveMut.isPending ? "Salvando…" : "Salvar"}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Fechamento do mês (só para unidade específica + editor) */}
      {canEdit && !isAll && (
        <section
          className={cn(
            "rounded-2xl border p-4 sm:p-5",
            monthClose?.fechado
              ? "border-positive/40 bg-positive/5"
              : "border-warning/40 bg-warning/5",
          )}
        >
          <div className="flex items-start gap-3 flex-wrap">
            <div className="flex-1 min-w-[220px]">
              <div className="flex items-center gap-2 mb-1">
                {monthClose?.fechado ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-positive/15 text-positive">
                    <CheckCircle2 className="size-3" /> Fechado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-warning/20 text-foreground">
                    <Clock className="size-3" /> Em aberto
                  </span>
                )}
                {monthClose?.fechado && (
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    publicado ao investidor
                  </span>
                )}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {monthClose?.fechado ? "Resultado publicado" : "Resultado calculado"}
              </div>
              <div
                className={cn(
                  "font-mono text-2xl font-bold tabular-nums mt-1",
                  (monthClose?.fechado ? publishedValue : summary.resultado) >= 0
                    ? "text-positive"
                    : "text-warning",
                )}
              >
                {fmtBRL(monthClose?.fechado ? publishedValue : summary.resultado)}
              </div>
              {monthClose?.fechado && (
                <div className="text-[11px] text-muted-foreground mt-2 space-y-0.5">
                  {snapshot ? (
                    <>
                      <div>
                        Distribuível <span className="font-mono tabular-nums text-foreground">{valorOuTraco(snapshot.distribuivel)}</span>
                        {snapshot.caixaGerado === null
                          ? " · caixa não medido no fechamento (sem conta ou sem extrato no mês)"
                          : snapshot.reserva === null
                            ? <> · caixa gerado <Moeda v={snapshot.caixaGerado} /> · reserva de 13º/férias não medida (Salários em branco)</>
                            : <> · caixa gerado <Moeda v={snapshot.caixaGerado} /> − reserva <Moeda v={snapshot.reserva} /></>}
                      </div>
                      {monthClose.snapshotEm && <div>números gravados no fechamento em {dataBrDe(monthClose.snapshotEm)}</div>}
                    </>
                  ) : (
                    <div>Fechado antes do registro do caixa — o portal mostra o resultado dos lançamentos e o distribuível fica «—». Em «Editar fechamento», «Gravar os números» grava o resultado e o caixa agora.</div>
                  )}
                  {monthClose.observacao && <div className="text-xs">{monthClose.observacao}</div>}
                </div>
              )}
            </div>
            <div className="flex gap-2">
              {monthClose?.fechado ? (
                <>
                  <button
                    type="button"
                    onClick={openCloseDialog}
                    className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-foreground/40 inline-flex items-center gap-1.5"
                  >
                    <Pencil className="size-3.5" /> Editar fechamento
                  </button>
                  <button
                    type="button"
                    onClick={() => reopenMut.mutate()}
                    disabled={reopenMut.isPending}
                    className="text-xs px-3 py-1.5 rounded-md border border-warning/50 text-foreground hover:bg-warning/10 inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <LockOpen className="size-3.5" /> Reabrir mês
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={openCloseDialog}
                  className="text-xs px-3 py-1.5 rounded-md border border-positive/60 text-positive bg-positive/10 hover:bg-positive/20 inline-flex items-center gap-1.5"
                >
                  <Lock className="size-3.5" /> Fechar mês
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* O e-mail de fechamento aos sócios vivia na tela Congelamento, que saiu na leva 4 (decisão
          1626). O cartão continua aqui, com as mesmas portas de antes (admin, unidade escolhida) —
          fechar e comunicar são o mesmo ato. Decisão pendente do Gustavo: fica aqui, ou sai com as
          três server fns de e-mail; reverter é apagar esta linha. */}
      {isAdminRole && !isAll && <EnviarFechamentoCard unitId={unit as string} />}

      {/* O diálogo só existe enquanto está aberto. Medido em 15/09/2026 no navegador (5175, RDP): com o
          diálogo fechado ainda montado (saída animada do Radix `Presence`), a prévia carregada e o foco
          no campo de observação, trocar o mês para um mês FECHADO derrubava a tela inteira («Maximum
          update depth exceeded» em `Presence.setNode`); reproduzido 3× em carga limpa, 0× com o foco fora
          do diálogo ou sem a prévia. Desmontar ao fechar tira a fase de saída do caminho; custa o fade de
          200 ms. A causa dentro do Radix não foi cravada — está no registro da leva 4. */}
      {closeOpen && (
      <Dialog open onOpenChange={setCloseOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="size-5 text-positive" />
              {monthClose?.fechado ? "Editar fechamento de" : "Fechar"} {MONTHS_FULL[month]}/{year}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="rounded-md bg-muted/30 p-3 space-y-2" data-testid="previa-do-fechamento">
              <div className="flex items-baseline justify-between gap-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  O investidor vai ver
                </div>
                {vaiGravar && previaQ.isFetching && previaQ.data && !previaQ.isError && (
                  <span className="text-[10px] text-muted-foreground">medindo de novo…</span>
                )}
              </div>
              {snapshot ? (
                <>
                  <LinhasDoSnapshot s={snapshot} extrato={null} />
                  <div className="text-[11px] text-muted-foreground">
                    Números gravados no fechamento{monthClose?.snapshotEm ? ` em ${dataBrDe(monthClose.snapshotEm)}` : ""}. Editar a observação não os regrava — o que o investidor viu não muda. Para regravar, reabra o mês e feche de novo.
                  </div>
                </>
              ) : !isAdminRole ? (
                <div className="text-[11px] text-muted-foreground">
                  Só administradores fecham o mês — a prévia dos números que o fechamento grava é deles.
                </div>
              ) : previaQ.isError ? (
                // §3: consulta que falha diz que falhou — não mostra zero, não mostra «sem extrato», e não
                // mostra a medição ANTERIOR como atual: o TanStack guarda o `data` velho ao entrar em erro,
                // por isso este ramo vem ANTES de `previaQ.data`. Enquanto o «tentar de novo» corre, «medindo…».
                // O motivo cru pode vir do Postgres, em inglês — fica no `title`, fora da frase.
                previaQ.isFetching ? (
                  <div className="text-[11px] text-muted-foreground" data-testid="previa-medindo">medindo…</div>
                ) : (
                  <div
                    className="text-[11px] text-warning"
                    data-testid="previa-erro"
                    title={previaQ.error instanceof Error ? previaQ.error.message : undefined}
                  >
                    Não foi possível medir o caixa —{" "}
                    <button type="button" onClick={() => previaQ.refetch()} className="underline underline-offset-2 hover:text-foreground">
                      tentar de novo
                    </button>
                  </div>
                )
              ) : previaQ.data ? (
                <>
                  <LinhasDoSnapshot s={previaQ.data.snapshot} extrato={previaQ.data.extrato} />
                  {/* A trava (d), ANTES do clique — a mesma régua do servidor. Linha, não caixa: a caixa com
                      o «Fechar mesmo assim» (abaixo, pelo erro do servidor) é a que pede decisão, e tem de
                      falar mais alto que o aviso. Quando essa caixa está aberta ela já carrega a MESMA frase
                      (o servidor remede e devolve a régua no clique), e a linha sai — texto idêntico em dois
                      pesos ensina o olho a ignorar o segundo, que é o que pede decisão. */}
                  {!closeBlock && previaQ.data.avisos.map((a) => (
                    <div key={a} className="text-[11px] text-warning" data-testid="previa-aviso">{a}</div>
                  ))}
                  <div className="text-[11px] text-muted-foreground">
                    {monthClose?.fechado ? "Este mês foi fechado antes do registro do caixa: «Gravar os números» grava" : "«Confirmar fechamento» grava"} estes números, medidos de novo no clique — é o que o portal lê, e não muda até o mês ser reaberto. Resultado antes da provisão de 13º/férias; distribuível = o menor entre o resultado e o caixa livre (caixa gerado − reserva de 13º/férias), nunca negativo.
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-muted-foreground" data-testid="previa-medindo">medindo…</div>
              )}
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Observação (opcional)
              </label>
              <textarea
                value={closeObs}
                onChange={(e) => setCloseObs(e.target.value)}
                rows={2}
                className="mt-1 w-full bg-background border border-border rounded-md px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Ex.: reinvestimento em obra, etc."
              />
            </div>
            {closeBlock && (
              <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning space-y-2">
                {/* `juntarAvisos` cola as travas com "\n\n" — sem `whitespace-pre-line` os parágrafos se colam. */}
                <div className="whitespace-pre-line">{closeBlock}</div>
                {isAdminRole && (
                  <button
                    type="button"
                    onClick={() => closeMut.mutate(true)}
                    disabled={closeMut.isPending}
                    className="rounded-md border border-warning/50 px-2.5 py-1.5 font-semibold hover:bg-warning/15 disabled:opacity-50"
                  >
                    Fechar mesmo assim
                  </button>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCloseOpen(false)}
                disabled={closeMut.isPending}
                className="flex-1 px-4 py-2.5 rounded-md border border-border text-sm hover:border-foreground/40 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => closeMut.mutate(undefined)}
                disabled={closeMut.isPending}
                className="flex-1 px-4 py-2.5 rounded-md bg-positive text-positive-foreground text-sm font-semibold hover:bg-positive/90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                <Lock className="size-4" />
                {closeMut.isPending ? "Salvando…" : snapshot ? "Salvar observação" : monthClose?.fechado ? "Gravar os números" : "Confirmar fechamento"}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      )}



      {/* DRE cards */}

      <section className="space-y-2">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">do DRE</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <KpiCard
            label="Faturamento bruto"
            value={fmtBRL(summary.receitaBruta)}
            accent={unitMeta.color as string}
            hint="do DRE"
          />
          <KpiCard
            label="Resultado do mês"
            value={fmtBRL(summary.resultado)}
            tone={summary.resultado >= 0 ? "positive" : "negative"}
            hint="do DRE"
          />
          <KpiCard
            label="Margem"
            value={`${summary.margem.toFixed(1)}%`}
            tone={summary.margem >= 0 ? "positive" : "negative"}
            hint="do DRE"
          />
        </div>
      </section>

      {/* Base de alunos */}
      <section className="space-y-2">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Base de alunos <span className="normal-case text-[11px] tracking-normal text-muted-foreground/70">(posição no fechamento)</span>
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <CountCard
            label="Alunos ativos"
            value={values.kpi_ativos}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, kpi_ativos: v }))}
          />
          <CountCard
            label="Inadimplentes"
            value={values.kpi_inadimplentes}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, kpi_inadimplentes: v }))}
            tone="negative"
          />
          <CountCard label="Adimplentes" value={adimp} auto tone="positive" />
          <CountCard
            label="Inadimplência"
            value={inadPct}
            auto
            display={`${inadPct.toFixed(1)}%`}
            tone={inadPct > 10 ? "negative" : "positive"}
          />
        </div>
      </section>

      {/* Do mês */}
      <section className="space-y-2">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Do mês <span className="normal-case text-[11px] tracking-normal text-muted-foreground/70">(fluxo do mês)</span>
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <CountCard
            label="Check-ins GymPass"
            value={values.kpi_checkins_gp}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, kpi_checkins_gp: v }))}
          />
          <CountCard
            label="Check-ins Totalpass"
            value={values.kpi_checkins_tp}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, kpi_checkins_tp: v }))}
          />
          <CountCard label="Total de check-ins" value={totalCheckins} auto />
          <CountCard
            label="Planos avulsos"
            value={values.kpi_avulsos}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, kpi_avulsos: v }))}
          />
          <CountCard
            label="Planos personais"
            value={values.kpi_personais}
            editing={editing}
            onChange={(v) => setDraft((d) => ({ ...d, kpi_personais: v }))}
          />
        </div>
      </section>

      <p className="text-[11px] text-muted-foreground/80 pt-2">
        Os indicadores são registrados por unidade/mês e não afetam o DRE — servem para o resumo do investidor.
      </p>
    </div>
  );
}

/**
 * As linhas que o investidor vai ver — do snapshot GRAVADO (mês fechado; `extrato` nulo, o alcance
 * do extrato não é guardado) ou da PRÉVIA (mês que vai gravar; `extrato` medido agora). Uma peça
 * para as duas fontes, para o diálogo não falar em duas vozes. §3 em cada linha: distribuível «—»
 * diz qual dos dois faltou (caixa ou reserva); caixa nulo diz se é «sem conta» («não tem») ou «sem
 * extrato» («não sei») quando o extrato foi medido, e admite as duas quando não foi.
 */
function LinhasDoSnapshot({ s, extrato }: { s: Snapshot; extrato: PreviaParaOResumo["extrato"] | null }) {
  const motivoSemDistribuivel = s.distribuivel !== null ? null
    : s.caixaGerado === null ? "caixa não medido"
    : s.reserva === null ? "reserva de 13º/férias não medida (Salários em branco)"
    : null;
  const semDestino = extrato?.semDestino ?? 0;
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm">Resultado do mês (DRE)</span>
        <span className={cn("font-mono text-lg font-bold tabular-nums", s.resultado >= 0 ? "text-positive" : "text-warning")} data-testid="previa-resultado">
          {fmtBRL(s.resultado)}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm">Distribuível</span>
        <span className="text-right" data-testid="previa-distribuivel">
          {s.distribuivel === null
            ? <><span className="font-mono tabular-nums text-foreground">—</span>{motivoSemDistribuivel && <span className="ml-1.5 text-[11px] text-muted-foreground">{motivoSemDistribuivel}</span>}</>
            : <span className="font-mono font-semibold tabular-nums">{fmtBRL(s.distribuivel)}</span>}
        </span>
      </div>
      <div className="text-[11px] text-muted-foreground" data-testid="previa-caixa">
        {s.recebimentos === null || s.pagamentos === null || s.caixaGerado === null ? (
          extrato === null
            ? "Caixa não medido no fechamento — sem conta bancária ou sem extrato no mês."
            : extrato.contas === 0
              ? "Caixa não medido — a unidade ainda não tem conta bancária ligada."
              : "Caixa não medido — sem extrato do mês."
        ) : (
          <>
            Caixa: recebimentos <Moeda v={s.recebimentos} /> · pagamentos <Moeda v={s.pagamentos} /> · caixa gerado <Moeda v={s.caixaGerado} />
            {s.reserva !== null && <> · reserva de 13º/férias <Moeda v={s.reserva} /></>}
            {" · saldo "}{s.saldoFechamento === null ? <span className="font-mono tabular-nums">—</span> : <Moeda v={s.saldoFechamento} />}
          </>
        )}
      </div>
      {extrato?.extratoAte && (
        <div className="text-[11px] text-muted-foreground" data-testid="previa-extrato">
          Extrato até <span className="font-mono tabular-nums">{ddmm(extrato.extratoAte)}</span>
          {" · "}
          {semDestino === 0
            ? "nenhuma linha sem destino"
            : <><span className="font-mono tabular-nums text-warning">{semDestino}</span> {semDestino === 1 ? "linha" : "linhas"} sem destino — {semDestino === 1 ? "entra" : "entram"} no saldo, em natureza nenhuma</>}
        </div>
      )}
      {/* A mesma frase da aba Caixa: linha sem destino pode ser CAPEX, principal ou troca de bolso que
          ficou contada como operação — o caixa gerado (e o distribuível) é teto, não medição. Visto em
          junho/2026 de RDP: 276 linhas sem destino e um distribuível de R$ 78 mil na prévia (15/09). */}
      {semDestino > 0 && (
        <div className="text-[11px] text-warning" data-testid="previa-teto">
          Com {semDestino} {semDestino === 1 ? "linha" : "linhas"} sem destino, «caixa gerado» e o distribuível são teto, não medição — dê o destino na Conciliação antes de fechar.
        </div>
      )}
    </>
  );
}

function CountCard({
  label, value, editing, onChange, auto, display, tone,
}: {
  label: string;
  value: number;
  editing?: boolean;
  onChange?: (v: number) => void;
  auto?: boolean;
  display?: string;
  tone?: "default" | "positive" | "negative";
}) {
  const toneClass =
    tone === "positive" ? "text-positive" : tone === "negative" ? "text-warning" : "text-foreground";
  return (
    <div className="relative rounded-xl border border-border bg-card p-4 overflow-hidden">
      <div className="flex items-center gap-2">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground flex-1">{label}</div>
        {auto && (
          <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground">
            auto
          </span>
        )}
      </div>
      {editing && !auto ? (
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange?.(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
          className={cn(
            "mt-2 w-full bg-transparent border-b border-primary/50 focus:border-primary outline-none",
            "font-display font-semibold text-2xl md:text-3xl tabular-nums-mono",
            toneClass,
          )}
        />
      ) : (
        <div className={cn("mt-2 font-display font-semibold text-2xl md:text-3xl tabular-nums-mono", toneClass)}>
          {display ?? fmtInt(value)}
        </div>
      )}
    </div>
  );
}
