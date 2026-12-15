import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { Plus, Pencil, Trash2, X, Search, TrendingUp, Calculator, Bell, MoreVertical } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ImportarContratoPanel } from "@/components/legal/ImportarContratoPanel";
import { LegalMark, LegalSelo } from "@/components/legal/LegalMark";

import { LegalMarcaBotao } from "@/components/legal/LegalMarcaBotao";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { listEstadoPorExtra } from "@/lib/legal/contratos.functions";
import { toast } from "sonner";
import { usePeriod } from "@/components/app/PeriodContext";
import { listUnits, getCurrentRole } from "@/lib/finance/entries.functions";
import { listExtras, saveExtra, deleteExtra, setFixedExpense, unfixFixedExpense } from "@/lib/finance/extras.functions";
import { listLeaseAdjustments, addLeaseAdjustment, deleteLeaseAdjustment } from "@/lib/finance/lease.functions";
import { createUtilityRowsForLocacao, endDateUtilityRows } from "@/lib/finance/custom-rows.functions";
import { buildSchedule, scheduleTotals, type AmortSystem } from "@/lib/finance/financing";
import { SCHEMA, GRUPOS_DESPESA, MONTHS_FULL, aceitaDespesaExtra, fmtBRL, type DreGroup } from "@/lib/finance/schema";
import { META_CADASTRO, META_IPTU } from "@/lib/finance/meta";
import {
  KIND_LABEL, isActiveInMonth, installmentIndex, effectiveMonthlyValue, iptuReminder,
  conferirFaixas, parcelasDoExtra, saldoParcelado, totalParcelado,
  type ExtraKind, type Extra, type FaixaParcela,
} from "@/lib/finance/combine";
import { perfilDoKind } from "@/lib/legal/upload";
import { NativeSelect } from "@/components/app/NativeSelect";
import { EscolhaImovel } from "@/components/finance/EscolhaImovel";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FinanciamentosPainel } from "@/components/finance/FinanciamentosPainel";
import { OcupacaoPorImovel } from "@/components/finance/OcupacaoPorImovel";
import { cn } from "@/lib/utils";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

export const Route = createFileRoute("/_authenticated/contas/cadastros")({
  head: () => ({ meta: [{ title: "Cadastros — M4 Contas" }] }),
  validateSearch: (search: Record<string, unknown>): { fin?: "1" | "amortizar" } => {
    const fin = search.fin;
    return fin === "1" || fin === "amortizar" ? { fin } : {};
  },
  component: CadastrosPage,
});

interface SaveExtraPayload {
  id?: string | null;
  imovel_id?: string | null;
  unit_id: string;
  kind: ExtraKind;
  label: string;
  row_id: string;
  monthly_value: number;
  start_year: number;
  start_month: number;
  end_year: number | null;
  end_month: number | null;
  installments_total: number | null;
  notes: string | null;
  category?: string | null;
  meta?: Record<string, unknown>;
  metaChaves?: string[];
}
// Gustavo 10/12 (passo 6): «Despesas Fixas» vira «Despesas de Ocupação» (por imóvel, como o grupo do DRE) e
// «Outras fixas» sobe a aba própria.
type TopTab = "ocupacao" | "fixas" | "investimento" | "financiamento" | "entrada";
type SubFixa = "imoveis" | "locacao" | "iptu";

const TABS: { id: TopTab; label: string }[] = [
  { id: "ocupacao", label: "Despesas de Ocupação" },
  { id: "fixas", label: "Outras fixas" },
  { id: "investimento", label: "Investimentos" },
  { id: "financiamento", label: "Financiamentos" },
  { id: "entrada", label: "Entradas Extras" },
];

const SUB_FIXAS: { id: SubFixa; label: string }[] = [
  { id: "imoveis", label: "Por imóvel" },
  { id: "locacao", label: "Locações" },
  { id: "iptu", label: "IPTUs" },
];

const normalizeStr = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// D7 (folha de 15/09): despesa extra só em deduções, variáveis, fixos e financeiro — `da` e `caixa` não aceitam.

/** Último dia do mês (ISO). */
function ultimoDiaISO(year: number, month: number) {
  const d = new Date(Date.UTC(year, month + 1, 0));
  return d.toISOString().slice(0, 10);
}

function CadastrosPage() {
  const [tab, setTab] = useState<TopTab>("ocupacao");
  const [subFixa, setSubFixa] = useState<SubFixa>("imoveis");
  const { fin } = Route.useSearch();
  const navigate = Route.useNavigate();
  const period = usePeriod();
  const [autoAmortizar, setAutoAmortizar] = useState(false);
  const [dataAmortPadrao, setDataAmortPadrao] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!fin) return;
    setTab("financiamento");
    if (fin === "amortizar") {
      if (period.unit === "ALL") {
        toast.warning("Escolha uma unidade no seletor de período — a amortização é sempre de contrato de uma unidade.");
      } else {
        const hoje = new Date();
        const isMesCorrente = hoje.getFullYear() === period.year && hoje.getMonth() === period.month;
        setDataAmortPadrao(isMesCorrente ? hojeSaoPaulo() : ultimoDiaISO(period.year, period.month));
        setAutoAmortizar(true);
      }
    }
    void navigate({ search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fin]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Cadastros</h1>
        <p className="text-sm text-muted-foreground">
          Itens recorrentes que se aplicam automaticamente a cada mês dentro da vigência.
        </p>
      </div>

      <div className="flex items-center gap-1 border-b border-border flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id} onClick={() => setTab(t.id)}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "ocupacao" && (
        <div className="flex items-center gap-1 border-b border-border/60">
          {SUB_FIXAS.map((s) => (
            <button
              key={s.id} onClick={() => setSubFixa(s.id)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors",
                subFixa === s.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {tab === "financiamento" ? (
        <FinanciamentosPainel
          titulo={null}
          voltarLabel="Cadastros"
          autoAmortizar={autoAmortizar}
          amortizarDataPadrao={dataAmortPadrao}
          onAutoAmortizarDone={() => setAutoAmortizar(false)}
        />
      ) : tab === "ocupacao"
        ? (subFixa === "imoveis" ? <OcupacaoPorImovel irPara={setSubFixa} />
          : subFixa === "locacao" ? <ExtrasPanel kind="locacao" />
          : <IptusPanel />)
        : tab === "fixas" ? <OutrasFixasPanel />
        : <ExtrasPanel kind={tab as ExtraKind} />}

    </div>
  );
}

function ExtrasPanel({ kind }: { kind: ExtraKind }) {
  const { unit } = usePeriod();
  const unitParam = unit === "ALL" ? null : unit;
  const fetchExtras = useServerFn(listExtras);
  const fetchUnits = useServerFn(listUnits);
  const fetchRole = useServerFn(getCurrentRole);
  const save = useServerFn(saveExtra);
  const remove = useServerFn(deleteExtra);
  const createUtils = useServerFn(createUtilityRowsForLocacao);
  const endUtils = useServerFn(endDateUtilityRows);
  const qc = useQueryClient();

  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });
  const { data: all = [] } = useQuery({
    queryKey: ["extras", unitParam], queryFn: () => fetchExtras({ data: { unitId: unitParam } }), staleTime: 10_000,
  });
  const { data: role } = useQuery({ queryKey: ["role"], queryFn: () => fetchRole(), staleTime: 60_000 });
  const canEdit = role?.canEdit ?? false;
  const isAdmin = role?.roles.includes("admin") ?? false;

  // Estado do contrato no M4 Acordo por cadastro (só locação usa).
  const fetchEstados = useServerFn(listEstadoPorExtra);
  // isLoading (não isPending): a consulta fica desabilitada fora de locação
  // admin, e no Query v5 isPending seria true para sempre nesse caso.
  const { data: estados = {}, isLoading: carregandoEstados } = useQuery({
    queryKey: ["legalEstados", unitParam],
    queryFn: () => fetchEstados({ data: { unitId: unitParam } }),
    staleTime: 15_000,
    enabled: kind === "locacao" && isAdmin,
  });

  const items = all.filter((e) => e.kind === kind);

  const [editing, setEditing] = useState<Partial<Extra> | null>(null);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [amortFor, setAmortFor] = useState<Extra | null>(null);
  const [importFor, setImportFor] = useState<Extra | null>(null);
  const [escolhendoNovo, setEscolhendoNovo] = useState(false);


  const saveMut = useMutation({
    mutationFn: async ({ payload, utilities }: { payload: SaveExtraPayload; utilities?: { energia: boolean; agua: boolean } }) => {
      const res = await save({ data: payload });
      if (payload.kind === "locacao" && utilities && (utilities.energia || utilities.agua) && res?.id) {
        await createUtils({ data: { unitId: payload.unit_id, extraId: res.id, label: payload.label, energia: utilities.energia, agua: utilities.agua } });
      }
      return res;
    },
    onSuccess: (_res, vars) => {
      toast.success("Cadastro salvo");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      if (vars.payload.kind === "locacao" && vars.utilities && (vars.utilities.energia || vars.utilities.agua)) {
        qc.invalidateQueries({ queryKey: ["customRows"] });
      }
      setEditing(null);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao salvar"),
  });
  const delMut = useMutation({
    mutationFn: async ({ id, kind: k }: { id: string; kind: ExtraKind }) => {
      if (k === "locacao") {
        const now = new Date();
        await endUtils({ data: { sourceExtraId: id, year: now.getFullYear(), month: now.getMonth() } });
      }
      return remove({ data: { id } });
    },
    onSuccess: (_r, vars) => {
      toast.success("Excluído");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      if (vars.kind === "locacao") qc.invalidateQueries({ queryKey: ["customRows"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao excluir"),
  });

  function novoCadastro() {
    setEscolhendoNovo(false);
    setEditing({
      kind, unit_id: unit === "ALL" ? units[0]?.id ?? "" : unit,
      start_year: new Date().getFullYear(), start_month: new Date().getMonth(),
      end_year: null, end_month: null, installments_total: null,
      monthly_value: 0, label: "", row_id: defaultRowFor(kind), notes: "",
    });
  }

  const singular = SINGULAR_LABEL[kind] ?? KIND_LABEL[kind];
  const totalMensalAtivo = items.reduce((acc, e) => {
    const now = new Date();
    return isActiveInMonth(e, now.getFullYear(), now.getMonth()) ? acc + effectiveMonthlyValue(e, now.getFullYear(), now.getMonth()) : acc;
  }, 0);
  const unitScopeLabel = unit === "ALL" ? "Todas as unidades" : (units.find((u) => u.id === unit)?.name ?? "");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-display text-base font-semibold">
            {KIND_LABEL[kind]}{unitScopeLabel ? ` · ${unitScopeLabel}` : ""}
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? "item" : "itens"} · total mensal:{" "}
            <span className="font-mono text-foreground">{fmtBRL(totalMensalAtivo)}</span>
          </div>
          {canEdit && (
            <button
              onClick={() => { if (kind === "locacao") { setEscolhendoNovo(true); setImportFor(null); } else novoCadastro(); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-3.5" /> Novo {singular}
            </button>
          )}
        </div>
      </div>

      {escolhendoNovo && !editing && (
        <EscolherComoCadastrar
          singular={singular}
          isAdmin={isAdmin}
          onManual={novoCadastro}
          onClose={() => setEscolhendoNovo(false)}
        />
      )}

      {editing && (
        <ExtraDialog
          key={editing.id ?? "novo"}
          extra={editing} units={units} kind={kind} allExtras={all}
          onClose={() => setEditing(null)}
          onSave={(payload, utilities) => saveMut.mutate({ payload, utilities })}
          saving={saveMut.isPending}
        />
      )}

      <Dialog open={importFor != null} onOpenChange={(v) => { if (!v) setImportFor(null); }}>
        {/* O painel já desenha o próprio cabeçalho e o próprio ✕. O título do
            Radix continua existindo para o leitor de tela, escondido, e o ✕ do
            Radix sai de cena — dois ✕ empilhados era o cabeçalho dobrado. */}
        <DialogContent
          className="max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden"
        >
          <DialogTitle className="sr-only">Importar contrato{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>
          <DialogDescription className="sr-only">
            Envie o contrato, um aditivo ou um anexo desta locação para leitura no M4 Acordo.
          </DialogDescription>
          {importFor && (
        <ImportarContratoPanel
          key={importFor.id}
          destino={{
            unitId: importFor.unit_id,
            unidade: units.find((u) => u.id === importFor.unit_id)?.name ?? importFor.unit_id,
            perfil: perfilDoKind(importFor.kind),
            extraId: importFor.id,
            titulo: importFor.label,
            vigencia: `${MONTHS_FULL[importFor.start_month].slice(0, 3)}/${importFor.start_year}${
              importFor.end_year !== null ? ` → ${MONTHS_FULL[importFor.end_month!].slice(0, 3)}/${importFor.end_year}` : " →"
            }`,
            valor: `${fmtBRL(effectiveMonthlyValue(importFor, new Date().getFullYear(), new Date().getMonth()))} mensal`,
          }}
          onClose={() => setImportFor(null)}
          onEnviado={() => {
            qc.invalidateQueries({ queryKey: ["legalEstados"] });
            qc.invalidateQueries({ queryKey: ["legalContratos"] });
          }}
        />
          )}
        </DialogContent>
      </Dialog>



      <div className="rounded-xl border border-border bg-card overflow-hidden">

        <div className="px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
          Cadastrados
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhum {singular} cadastrado.
          </div>
        ) : items.map((e) => {
          const unitMeta = units.find((u) => u.id === e.unit_id);
          const isGroupKind = e.kind === "despesa" || e.kind === "entrada";
          const groupMeta = isGroupKind ? SCHEMA.find((g) => g.id === e.row_id) : null;
          const rowMeta = isGroupKind ? null : SCHEMA.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.label }))).find((r) => r.id === e.row_id);
          const targetLabel = groupMeta?.label ?? rowMeta?.name ?? e.row_id;
          const now = new Date();
          const active = isActiveInMonth(e, now.getFullYear(), now.getMonth());
          const isFin = e.kind === "financiamento";
          const isParcelado = isFin || e.kind === "investimento";
          const isLease = e.kind === "locacao";
          const hasSteps = isLease && Array.isArray((e.meta as Record<string, unknown> | null)?.steps) && (((e.meta as Record<string, unknown>).steps as unknown[]).length > 0);
          const nowYM = now.getFullYear() * 12 + now.getMonth();
          const startYM = e.start_year * 12 + e.start_month;
          const totalParc = e.installments_total ?? 0;
          const pagas = isParcelado ? Math.min(Math.max(nowYM - startYM, 0), totalParc) : 0;
          const restantes = isParcelado ? Math.max(0, totalParc - pagas) : 0;
          // 🔴 Soma das parcelas em aberto, nunca `restantes × valor`: com
          // faixa aquela conta cobra a parcela cheia por uma de resíduo.
          const saldo = isParcelado ? saldoParcelado(e, now.getFullYear(), now.getMonth()) : 0;
          const temFaixas = isParcelado && Array.isArray((e.meta as Record<string, unknown> | null)?.faixas)
            && (((e.meta as Record<string, unknown>).faixas as unknown[]).length > 0);
          const quitYM = startYM + totalParc - 1;
          const quitLabel = isParcelado && totalParc
            ? `${MONTHS_FULL[((quitYM % 12) + 12) % 12].slice(0, 3)}/${Math.floor(quitYM / 12)}`
            : "";
          const pct = isParcelado && totalParc ? Math.round((pagas / totalParc) * 100) : 0;
          // Lease metrics
          const lStartYM = e.start_year * 12 + e.start_month;
          const lEndYM = (e.end_year != null && e.end_month != null) ? e.end_year * 12 + e.end_month : null;
          const lTotalMonths = lEndYM != null ? (lEndYM - lStartYM + 1) : 0;
          const lDecorrido = lEndYM != null ? Math.min(Math.max(nowYM - lStartYM, 0), lTotalMonths) : 0;
          const lPctDec = lTotalMonths ? Math.round((lDecorrido / lTotalMonths) * 100) : 0;
          const lRestM = lEndYM != null ? Math.max(0, lEndYM - nowYM) : 0;
          const lRestLabel = `${Math.floor(lRestM / 12) > 0 ? Math.floor(lRestM / 12) + "a " : ""}${lRestM % 12}m`;
          // Soma mês a mês: `effectiveMonthlyValue` honra os degraus, então um
          // contrato escalonado deixa de virar prazo × primeiro degrau.
          let lTotalEst = 0;
          if (lEndYM != null) {
            for (let n = lStartYM; n <= lEndYM; n++) {
              lTotalEst += effectiveMonthlyValue(e, Math.floor(n / 12), ((n % 12) + 12) % 12);
            }
          }
          const lMonthsToEnd = lEndYM != null ? (lEndYM - nowYM) : null;
          const payerId = (e.meta as Record<string, unknown> | null)?.paid_by_unit_id as string | undefined;
          const ownedHere = unit === "ALL" || e.unit_id === unit;
          const payerMeta = payerId ? units.find((u) => u.id === payerId) : null;
          const ownerMeta = units.find((u) => u.id === e.unit_id);

          // Sub-line: kind-specific details block (kept identical in content).
          let subLine: React.ReactNode;
          if (isParcelado && totalParc) {
            subLine = (
              <div className="mt-1 space-y-1">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-muted-foreground">Parcela <span className="font-mono text-foreground">{pagas}/{totalParc}</span></span>
                  <div className="flex-1 h-1 bg-border rounded-full overflow-hidden max-w-[120px]">
                    <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  {/* Mesma etiqueta que a locação escalonada usa — só troca a palavra. */}
                  {temFaixas && <span className="text-warning">· valores variáveis</span>}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {restantes === 0
                    ? <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-positive/15 text-positive font-medium">Quitado</span>
                    : <>faltam {restantes} · saldo <span className="font-mono text-foreground">{fmtBRL(saldo)}</span> · quita em {quitLabel}</>}
                </div>
              </div>
            );
          } else if (isLease) {
            subLine = (
              <div className="mt-1 space-y-1">
                <div className="text-[11px] text-muted-foreground">
                  {active ? <span className="text-positive">● Ativo</span> : <span>○ Inativo</span>}
                  <span className="mx-1.5 opacity-50">·</span>
                  {MONTHS_FULL[e.start_month].slice(0,3)}/{e.start_year}
                  {e.end_year !== null ? ` → ${MONTHS_FULL[e.end_month!].slice(0,3)}/${e.end_year}` : " →"}
                  {hasSteps && <span className="ml-1.5 text-warning">· escalonado</span>}
                </div>
                {lEndYM != null ? (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-muted-foreground">Decorrido <span className="font-mono text-foreground">{lPctDec}%</span></span>
                    <div className="flex-1 h-1 bg-border rounded-full overflow-hidden max-w-[120px]">
                      <div className="h-full bg-primary" style={{ width: `${lPctDec}%` }} />
                    </div>
                    <span className="text-muted-foreground">· faltam {lRestLabel}</span>
                    {lMonthsToEnd != null && lMonthsToEnd >= 0 && lMonthsToEnd <= 12 && (
                      <span className={cn(
                        "inline-flex items-center",
                        lMonthsToEnd <= 6 ? "text-warning font-medium" : lMonthsToEnd <= 7 ? "text-warning/80" : "text-muted-foreground",
                      )}>
                        {lMonthsToEnd <= 6 ? "● " : ""}vence em {lMonthsToEnd}m
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-[11px] text-muted-foreground">sem prazo definido</div>
                )}
                {(() => {
                  const r = readReajuste(e.meta);
                  const v = readVencimento(e.meta);
                  if (!r && !v) return null;
                  let reajTxt: React.ReactNode = null;
                  if (r) {
                    const proxYM = proximoAniversarioYM(r, nowYM);
                    const fora = lEndYM != null && proxYM > lEndYM;
                    reajTxt = (
                      <>
                        {indiceTexto(r)} · {periodicidadeTexto(r.periodicidade_meses)} · aniversário {MONTHS_FULL[r.mes_aniversario].toLowerCase()} ·{" "}
                        {fora
                          ? "— fim da vigência antes do próximo"
                          : `próximo em ${MONTHS_FULL[((proxYM % 12) + 12) % 12].slice(0, 3).toLowerCase()}/${Math.floor(proxYM / 12)}`}
                        {r.trava_negativa === "nao" && (
                          <span className="text-warning"> · sem trava para índice negativo</span>
                        )}
                      </>
                    );
                  }
                  const vencTxt = v
                    ? (v.ultimo_dia
                      ? `vence no último dia do ${v.regime === "mes_seguinte" ? "mês seguinte" : "próprio mês"}`
                      : `vence dia ${v.dia} do ${v.regime === "mes_seguinte" ? "mês seguinte" : "próprio mês"}`)
                    : null;
                  return (
                    <div className="text-[11px] text-muted-foreground">
                      {reajTxt}
                      {reajTxt && vencTxt && <span className="mx-1.5 opacity-50">·</span>}
                      {vencTxt}
                    </div>
                  );
                })()}
              </div>



            );
          } else {
            subLine = (
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {active ? <span className="text-positive">● Ativo</span> : <span>○ Inativo</span>}
                {e.installments_total ? ` · ${e.installments_total}x` : ""}
                <span className="mx-1.5 opacity-50">·</span>
                {MONTHS_FULL[e.start_month].slice(0,3)}/{e.start_year}
                {e.end_year !== null ? ` → ${MONTHS_FULL[e.end_month!].slice(0,3)}/${e.end_year}` : " →"}
                {isGroupKind && e.end_year === null && !e.installments_total && (
                  <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-warning/15 text-warning font-medium">
                    sem fim definido
                  </span>
                )}
              </div>
            );
          }

          const rightInfo = (
            <div className="text-right">
              <div className="font-mono text-sm">{fmtBRL(effectiveMonthlyValue(e, now.getFullYear(), now.getMonth()))}</div>
              <div className="text-[11px] text-muted-foreground">
                {isParcelado
                  ? (totalParc
                    ? (restantes === 0 ? <span className="text-positive">Quitado</span> : <>quita {quitLabel}</>)
                    : "—")
                  : isLease
                    ? "mensal"
                    : (e.installments_total ? `${e.installments_total}× mensal` : "mensal")}
              </div>
              {isLease && (
                <div className="text-[11px] text-muted-foreground">
                  Total est. <span className="font-mono">{lEndYM != null ? fmtBRL(lTotalEst) : "sem prazo definido"}</span>
                </div>
              )}
            </div>
          );

          const estLegal = estados[e.id];

          return (
            <div key={e.id} className="border-b border-border/30 hover:bg-accent/30">
              <div className="grid grid-cols-[1fr_auto] gap-3 px-4 py-3 items-start">
              <div className="min-w-0">

                <div className="flex items-center gap-2 font-medium truncate">
                  <span className="truncate">{e.label}</span>
                  {unitMeta && (
                    <span
                      className="shrink-0 inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground"
                      title={unitMeta.name}
                    >
                      <span className="inline-block size-1.5 rounded-full" style={{ background: unitMeta.color }} />
                      {unitMeta.name}
                    </span>
                  )}
                  <span className="shrink-0 bg-accent text-muted-foreground text-[10px] px-1.5 py-0.5 rounded truncate max-w-[140px]" title={targetLabel}>
                    {targetLabel}
                  </span>
                  {isFin && payerId && (
                    ownedHere
                      ? <span className="shrink-0 bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded">pago por {payerMeta?.name ?? "—"}</span>
                      : <span className="shrink-0 bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded">pago aqui · de {ownerMeta?.name ?? "—"}</span>
                  )}
                </div>
                {subLine}
              </div>
              <div className="flex items-stretch gap-2">
              {rightInfo}
              <div className="flex flex-col items-end justify-between shrink-0 gap-1">
              <div className="flex items-center justify-end gap-1">
                {isLease ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button title="Ações" className="p-1.5 rounded hover:bg-accent">
                        <MoreVertical className="size-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[300px]">
                      <DropdownMenuItem onSelect={() => setAdjustingId(e.id)}>
                        <TrendingUp className="size-3.5" /> Histórico de reajustes
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={!canEdit || !ownedHere} onSelect={() => setEditing(e)}>
                        <Pencil className="size-3.5" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={!canEdit || !ownedHere}
                        className="text-warning"
                        onSelect={() => { if (confirm(`Excluir "${e.label}"?`)) delMut.mutate({ id: e.id, kind: e.kind as ExtraKind }); }}
                      >
                        <Trash2 className="size-3.5" /> Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <>
                    {kind === "financiamento" && (
                      <button onClick={() => setAmortFor(e)} title="Tabela de amortização"
                        className="p-1.5 rounded hover:bg-accent text-primary">
                        <Calculator className="size-3.5" />
                      </button>
                    )}
                    <button onClick={() => setEditing(e)} disabled={!canEdit || !ownedHere} className="p-1.5 rounded hover:bg-accent disabled:opacity-30">
                      <Pencil className="size-3.5" />
                    </button>
                    <button onClick={() => { if (confirm(`Excluir "${e.label}"?`)) delMut.mutate({ id: e.id, kind: e.kind as ExtraKind }); }} disabled={!canEdit || !ownedHere}
                      className="p-1.5 rounded hover:bg-accent text-warning disabled:opacity-30">
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                )}
              </div>
              {isLease && isAdmin && (
                <LegalMarcaBotao
                  est={estLegal}
                  nome={e.label}
                  podeImportar={canEdit && ownedHere && isAdmin}
                  motivoTrava={!isAdmin ? "só administrador pode importar contrato" : "sem permissão para editar este cadastro"}
                  onImportar={() => setImportFor(e)}
                  carregando={carregandoEstados}
                />
              )}
              </div>
              </div>
              </div>
            </div>

          );
        })}
      </div>



      {adjustingId && (
        <LeaseAdjustmentsModal
          extra={items.find((x) => x.id === adjustingId)!}
          canEdit={canEdit}
          onClose={() => setAdjustingId(null)}
        />
      )}
      {amortFor && (
        <AmortizationModal extra={amortFor} onClose={() => setAmortFor(null)} />
      )}
    </div>
  );
}

const SINGULAR_LABEL: Record<ExtraKind, string> = {
  locacao: "locação",
  investimento: "investimento",
  financiamento: "financiamento",
  despesa: "despesa extra",
  entrada: "entrada extra",
  iptu: "IPTU",
  fixa: "despesa fixa",
};

function defaultRowFor(kind: ExtraKind) {
  if (kind === "locacao") return "aluguel";
  if (kind === "financiamento") return "principal"; // D1/D25: a parcela inteira aponta para cá; o motor desdobra juros/principal
  if (kind === "entrada") return "rec"; // group id (Faturamento)
  if (kind === "despesa") return "pessoal"; // group id (default expense group)
  return "manut_estrutura";
}

/**
 * Bifurcação do `+ Novo locação`: o formulário de sempre, ou o contrato como
 * ponto de partida. O segundo caminho depende da extração de campos, que ainda
 * não existe — cadastro criado vazio entraria no DRE valendo R$ 0,00.
 */
function EscolherComoCadastrar({
  singular, isAdmin, onManual, onClose,
}: {
  singular: string;
  isAdmin: boolean;
  onManual: () => void;
  onClose: () => void;
}) {
  const manualRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { manualRef.current?.focus(); }, []);

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-base font-semibold">Novo {singular}</h3>
        <button onClick={onClose} className="p-1.5 rounded hover:bg-accent" title="Fechar"><X className="size-4" /></button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <button
          ref={manualRef}
          onClick={onManual}
          className="text-left rounded-lg border border-primary/50 bg-primary/5 hover:bg-primary/10 px-4 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-2">
            <Pencil className="size-4 text-primary" />
            <span className="font-medium text-sm">Lançar manualmente</span>
          </div>
          <div className="text-[12px] text-muted-foreground mt-1">
            O formulário de sempre. Você digita valor, vigência e prazo.
          </div>
        </button>

        <div
          aria-disabled
          className="text-left rounded-lg border border-border bg-background/40 px-4 py-3 opacity-70 cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <LegalMark size={22} />
            <span className="font-medium text-sm">Importar contrato</span>
            <LegalSelo />
          </div>
          <div className="text-[12px] text-muted-foreground mt-1">
            Lê o contrato e preenche o cadastro, com o trecho de origem em cada campo.
          </div>
          <div className="text-[11px] text-warning mt-2">
            {isAdmin
              ? "em construção — disponível quando o leitor extrair os campos do contrato"
              : "só administrador pode importar contrato"}
          </div>
        </div>
      </div>
    </div>
  );
}

// Exportado para o «teste de cima» (`faixasNaTelaCadastro.test.tsx`): montar o
// diálogo de verdade é o que prova que a TELA usa `combine.ts`, e não só que
// `combine.ts` funciona sozinho.
export function ExtraDialog({
  extra, units, kind, allExtras, onClose, onSave, saving,
}: {
  extra: Partial<Extra>;
  units: { id: string; name: string; color: string }[];
  kind: ExtraKind;
  allExtras: Extra[];
  onClose: () => void;
  onSave: (payload: {
    id?: string | null; unit_id: string; kind: ExtraKind; label: string; row_id: string;
    monthly_value: number; start_year: number; start_month: number;
    end_year: number | null; end_month: number | null; installments_total: number | null;
    notes: string | null; meta?: Record<string, unknown>; metaChaves?: string[]; imovel_id?: string | null;
  }, utilities?: { energia: boolean; agua: boolean }) => void;
  saving: boolean;
}) {
  const isGroupKind = kind === "despesa" || kind === "entrada";
  // financiamento/investimento moram em `caixa` (principal · investimentos) — era o grupo `isFinancing`;
  // os demais kinds continuam com o mesmo filtro que a despesa extra usa (D7).
  const allowedGroups = kind === "financiamento" || kind === "investimento"
    ? SCHEMA.filter((g) => g.papel === "caixa")
    : kind === "entrada"
      ? SCHEMA.filter((g) => g.papel === "receita")
      : SCHEMA.filter(aceitaDespesaExtra);
  const allRows = allowedGroups.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.label })));
  // Para despesa/entrada, "row_id" é o id do grupo (lançamento avulso/parcelado no grupo).
  const groupOptions = isGroupKind ? allowedGroups : [];

  const isFin = kind === "financiamento";
  const isLease = kind === "locacao";
  const isParcelado = isFin || kind === "investimento";

  const initialRefYM = (() => {
    const nowYM = new Date().getFullYear() * 12 + new Date().getMonth();
    if (!isParcelado || extra.start_year === undefined || extra.start_month === undefined || !extra.installments_total) return nowYM;
    const m = (extra.meta ?? {}) as Record<string, unknown>;
    if (typeof m.refYear === "number" && typeof m.refMonth === "number") return (m.refYear as number) * 12 + (m.refMonth as number);
    const startYM = extra.start_year * 12 + extra.start_month;
    const lastYM = startYM + extra.installments_total - 1;
    return Math.min(nowYM, lastYM);
  })();
  const initialRefYear = Math.floor(initialRefYM / 12);
  const initialRefMonth = ((initialRefYM % 12) + 12) % 12;
  const initialPaid = (() => {
    if (!isParcelado || extra.start_year === undefined || extra.start_month === undefined) return 0;
    const total = extra.installments_total ?? 0;
    const startYM = extra.start_year * 12 + extra.start_month;
    return Math.min(Math.max(initialRefYM - startYM, 0), Math.max(0, total - 1));
  })();

  const initialTermYears: number | null = (() => {
    if (!isLease) return null;
    if (extra.end_year == null || extra.end_month == null || extra.start_year === undefined || extra.start_month === undefined) return null;
    const months = (extra.end_year * 12 + extra.end_month) - (extra.start_year * 12 + extra.start_month) + 1;
    return Math.max(1, Math.round(months / 12));
  })();

  const initialSteps = (() => {
    const m = (extra.meta ?? {}) as Record<string, unknown>;
    const s = m.steps as Array<{ year: number; month: number; value: number }> | undefined;
    if (Array.isArray(s) && s.length) return s.map((x) => ({ month: Number(x.month), year: Number(x.year), value: Number(x.value) }));
    return null;
  })();

  // Faixas por número de parcela (`meta.faixas`) — ver `combine.ts`.
  const initialFaixas = (() => {
    if (!isParcelado) return null;
    const m = (extra.meta ?? {}) as Record<string, unknown>;
    const f = m.faixas as FaixaParcela[] | undefined;
    if (!Array.isArray(f) || !f.length) return null;
    return f.map((x) => ({ desde: Number(x.desde), valor: Number(x.valor) })).sort((a, b) => a.desde - b.desde);
  })();

  const [state, setState] = useState({
    id: extra.id ?? null,
    unit_id: extra.unit_id ?? units[0]?.id ?? "",
    label: extra.label ?? "",
    imovel_id: extra.imovel_id ?? null,
    row_id: extra.row_id ?? (isGroupKind ? (groupOptions[0]?.id ?? "") : (kind === "investimento" ? "investimentos" : (allRows[0]?.id ?? ""))),
    monthly_value: extra.monthly_value !== undefined ? Number(extra.monthly_value) : 0,
    start_year: extra.start_year ?? new Date().getFullYear(),
    start_month: extra.start_month ?? new Date().getMonth(),
    hasEnd: extra.end_year !== null && extra.end_year !== undefined,
    end_year: extra.end_year ?? new Date().getFullYear() + 1,
    end_month: extra.end_month ?? 11,
    installments_total: extra.installments_total ?? null,
    paid: initialPaid,
    refMonth: initialRefMonth,
    refYear: initialRefYear,
    termYears: initialTermYears as number | null,
    notes: extra.notes ?? "",
    paidByUnit: ((extra.meta as Record<string, unknown> | null)?.paid_by_unit_id as string) ?? "",
    escalonado: isLease && initialSteps != null,
    steps: initialSteps ?? [{ month: extra.start_month ?? new Date().getMonth(), year: extra.start_year ?? new Date().getFullYear(), value: extra.monthly_value !== undefined ? Number(extra.monthly_value) : 0 }],
    variavel: isParcelado && initialFaixas != null,
    faixas: initialFaixas ?? [{ desde: 1, valor: extra.monthly_value !== undefined ? Number(extra.monthly_value) : 0 }],
  });

  const [energiaConta, setEnergiaConta] = useState(false);
  const [aguaConta, setAguaConta] = useState(false);
  const existingLocacoesInUnit = isLease
    ? allExtras.filter((e) => e.kind === "locacao" && e.unit_id === state.unit_id && e.id !== state.id).length
    : 0;
  const showUtilities = isLease && existingLocacoesInUnit >= 1;

  const years: number[] = [];
  for (let y = 2023; y <= new Date().getFullYear() + 12; y++) years.push(y);

  // --- Locação: regra de reajuste e vencimento (só captura/exibição) ---
  const initialReajuste = readReajuste(extra.meta);
  const initialVencimento = readVencimento(extra.meta);
  const [temReajuste, setTemReajuste] = useState(initialReajuste != null);
  const [reaj, setReaj] = useState<ReajusteMeta>(() => initialReajuste ?? {
    indice: "IGPM",
    indice_outro: null,
    periodicidade_meses: 12,
    mes_aniversario: extra.start_month ?? new Date().getMonth(),
    ano_primeiro: (extra.start_year ?? new Date().getFullYear()) + 1,
    trava_negativa: "nao_consta",
  });
  const [perOutra, setPerOutra] = useState((initialReajuste?.periodicidade_meses ?? 12) !== 12);
  const [venc, setVenc] = useState<{ dia: string; regime: "mes_seguinte" | "mes_competencia" }>(() => ({
    dia: initialVencimento ? (initialVencimento.ultimo_dia ? "ultimo" : String(initialVencimento.dia)) : "",
    regime: initialVencimento?.regime ?? "mes_seguinte",
  }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!state.label.trim()) return toast.error("Informe a descrição");
    if (!state.unit_id) return toast.error("Selecione a unidade");
    if (state.monthly_value < 0) return toast.error("Valor mensal inválido");

    let start_year = state.start_year;
    let start_month = state.start_month;
    let end_year: number | null = state.hasEnd ? state.end_year : null;
    let end_month: number | null = state.hasEnd ? state.end_month : null;
    let installments_total = state.installments_total || null;

    if (isParcelado) {
      const total = Number(state.installments_total) || 0;
      if (total < 1) return toast.error("Informe o total de parcelas");
      const paid = Math.min(Math.max(0, Math.floor(state.paid)), total - 1);
      const refYM = state.refYear * 12 + state.refMonth;
      const startYM = refYM - paid;
      start_year = Math.floor(startYM / 12);
      start_month = ((startYM % 12) + 12) % 12;
      end_year = null;
      end_month = null;
      installments_total = total;
    } else if (isLease) {
      const startYM = state.start_year * 12 + state.start_month;
      if (state.termYears && state.termYears >= 1) {
        const endYM = startYM + state.termYears * 12 - 1;
        end_year = Math.floor(endYM / 12);
        end_month = ((endYM % 12) + 12) % 12;
      } else {
        end_year = null;
        end_month = null;
      }
    }


    const meta: Record<string, unknown> = {};
    if (isFin && state.paidByUnit && state.paidByUnit !== state.unit_id) meta.paid_by_unit_id = state.paidByUnit;
    if (isParcelado) { meta.refYear = state.refYear; meta.refMonth = state.refMonth; }
    let outMonthly = state.monthly_value;
    if (isParcelado && state.variavel) {
      const problemas = conferirFaixas(state.faixas, installments_total ?? 0);
      // 🔴 Recusa a gravação: total que a tela não soube somar não pode chegar
      // ao DRE (§3). A primeira frase basta — a tela já lista todas.
      if (problemas.length) return toast.error(problemas[0]);
      const ord = [...state.faixas].sort((a, b) => a.desde - b.desde);
      meta.faixas = ord.map((f) => ({ desde: f.desde, valor: Number(f.valor) }));
      // A coluna `monthly_value` continua sendo a parcela 1 — assim ela não
      // mente para quem lê a tabela sem passar por `effectiveMonthlyValue`.
      outMonthly = Number(ord[0].valor);
    }
    if (isLease && state.escalonado) {
      if (!state.steps.length) return toast.error("Adicione ao menos uma faixa");
      const sorted = [...state.steps].sort((a, b) => (a.year * 12 + a.month) - (b.year * 12 + b.month));
      meta.steps = sorted.map((s) => ({ year: s.year, month: s.month, value: Number(s.value) }));
      // Com carência o primeiro degrau é zero: gravar zero na base faria a
      // coluna mentir (o DRE não usa a base quando há degrau no início).
      if (Number(sorted[0].value) > 0) outMonthly = Number(sorted[0].value);
    }
    if (isLease && temReajuste) {
      meta.reajuste = {
        indice: reaj.indice,
        indice_outro: reaj.indice === "OUTRO" ? (reaj.indice_outro?.trim() || null) : null,
        periodicidade_meses: Math.max(1, Math.floor(reaj.periodicidade_meses) || 12),
        mes_aniversario: reaj.mes_aniversario,
        ano_primeiro: reaj.ano_primeiro,
        trava_negativa: reaj.trava_negativa,
      };
    }
    if (isLease && venc.dia !== "") {
      meta.vencimento = venc.dia === "ultimo"
        ? { dia: null, ultimo_dia: true, regime: venc.regime }
        : { dia: Number(venc.dia), ultimo_dia: false, regime: venc.regime };
    }

    onSave({
      id: state.id ?? undefined,
      unit_id: state.unit_id, kind, label: state.label.trim(), row_id: state.row_id,
      monthly_value: outMonthly,
      start_year, start_month, end_year, end_month, installments_total,
      notes: state.notes.trim() || null,
      meta,
      metaChaves: [...META_CADASTRO],
      ...(isLease ? { imovel_id: state.imovel_id } : {}),
    }, isLease && showUtilities ? { energia: energiaConta, agua: aguaConta } : undefined);
  }

  // Resumo calculado para financiamento (preview ao editar/criar)
  /** Faixas problemáticas — o formulário recusa gravar enquanto houver. */
  const faixasProblemas = isParcelado && state.variavel
    ? conferirFaixas(state.faixas, Number(state.installments_total) || 0)
    : [];

  const finPreview = (() => {
    if (!isParcelado) return null;
    const total = Number(state.installments_total) || 0;
    if (total < 1) return null;
    const paid = Math.min(Math.max(0, Math.floor(state.paid)), total);
    const now = new Date();
    const nowYM = now.getFullYear() * 12 + now.getMonth();
    const refYM = state.refYear * 12 + state.refMonth;
    const startYM = refYM - Math.min(paid, total - 1);
    const quitYM = startYM + total - 1;
    const quitLabel = `${MONTHS_FULL[((quitYM % 12) + 12) % 12].slice(0, 3)}/${Math.floor(quitYM / 12)}`;
    const restantes = Math.max(0, Math.min(total, total - Math.max(0, nowYM - startYM)));
    // 🔴 Sob conflito o painel não imprime NENHUM derivado — travessão. Total
    // que a tela acabou de dizer que não sabe somar é «não sei» vestido de
    // número (§3), e foi assim que o andaime errou antes de ser conferido.
    if (faixasProblemas.length) return { total, quitLabel, travado: true as const };
    // Um `Extra` de mentira só para reaproveitar as MESMAS funções que o DRE
    // usa: uma conta só, e o preview não pode divergir do que será gravado.
    const ord = [...state.faixas].sort((a, b) => a.desde - b.desde);
    const ensaio = {
      kind, installments_total: total,
      start_year: Math.floor(startYM / 12), start_month: ((startYM % 12) + 12) % 12,
      monthly_value: state.variavel ? Number(ord[0]?.valor ?? 0) : Number(state.monthly_value || 0),
      meta: state.variavel ? { faixas: ord } : {},
    } as unknown as Extra;
    const parcelas = parcelasDoExtra(ensaio);
    const saldo = saldoParcelado(ensaio, now.getFullYear(), now.getMonth());
    const total_contrato = totalParcelado(ensaio);
    const seriaHoje = total * Number(state.monthly_value || 0);
    return {
      paid, total, restantes, saldo, quitLabel, parcelas, total_contrato, seriaHoje,
      travado: false as const,
    };
  })();

  return (
    <form onSubmit={submit} className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-display text-sm font-semibold">
          {state.id ? "Editar" : "Novo"} {KIND_LABEL[kind]}
        </h4>
        <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
      </div>

      <Field label={isLease ? "Imóvel" : "Descrição"}>
        {isLease ? (
          <EscolhaImovel unitId={state.unit_id} imovelId={state.imovel_id} rotulo={state.label}
            onEscolher={(imovel_id, nome) => setState({ ...state, imovel_id, label: nome })} placeholder="Ex: Academia" />
        ) : (
          <input value={state.label} onChange={(e) => setState({ ...state, label: e.target.value })}
            placeholder="Ex: Aluguel sede" className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm" />
        )}
      </Field>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Unidade">
          <NativeSelect value={state.unit_id} onChange={(e) => setState({ ...state, unit_id: e.target.value, ...(isLease && e.target.value !== state.unit_id ? { imovel_id: null } : {}) })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label={isGroupKind ? "Grupo do DRE" : "Linha de DRE"}>
          <NativeSelect value={state.row_id} onChange={(e) => setState({ ...state, row_id: e.target.value })}>
            {isGroupKind
              ? groupOptions.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)
              : allRows.map((r) => <option key={r.id} value={r.id}>{r.group} — {r.name}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {!(isLease && state.escalonado) && !(isParcelado && state.variavel) && (
        <Field label={isParcelado ? "Valor da parcela (R$)" : "Valor mensal (R$)"}>
          <input type="number" step="0.01"
            value={state.monthly_value === 0 ? "" : state.monthly_value}
            onChange={(e) => setState({ ...state, monthly_value: e.target.value === "" ? 0 : Number(e.target.value) })}
            placeholder="0,00"
            onFocus={(e) => e.target.select()}
            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
        </Field>
      )}

      {isLease && (
        <div className="rounded-md border border-border bg-surface/40 p-3 space-y-2">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>
              <span className="block text-sm">Escalonado</span>
              <span className="block text-[11px] text-muted-foreground">Valor muda em faixas de tempo</span>
            </span>
            <input type="checkbox" checked={state.escalonado} onChange={(e) => setState({ ...state, escalonado: e.target.checked })} />
          </label>
          {state.escalonado && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Faixas de valor</span>
                <span className="text-[11px] text-muted-foreground">{state.steps.length} faixa(s)</span>
              </div>
              {state.steps.map((s, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_1.2fr_auto] gap-2 items-center">
                  <NativeSelect size="sm" value={s.month} onChange={(e) => { const steps = [...state.steps]; steps[i] = { ...steps[i], month: Number(e.target.value) }; setState({ ...state, steps }); }}>
                    {MONTHS_FULL.map((m, mi) => <option key={mi} value={mi}>{m}</option>)}
                  </NativeSelect>
                  <NativeSelect size="sm" value={s.year} onChange={(e) => { const steps = [...state.steps]; steps[i] = { ...steps[i], year: Number(e.target.value) }; setState({ ...state, steps }); }}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </NativeSelect>
                  <input type="number" step="0.01" value={s.value === 0 ? "" : s.value} placeholder="0,00" onFocus={(e) => e.target.select()}
                    onChange={(e) => { const steps = [...state.steps]; steps[i] = { ...steps[i], value: e.target.value === "" ? 0 : Number(e.target.value) }; setState({ ...state, steps }); }}
                    className="min-w-0 bg-surface border border-border rounded-md px-2 py-1.5 text-sm font-mono" />
                  {state.steps.length > 1 ? (
                    <button type="button" onClick={() => setState({ ...state, steps: state.steps.filter((_, j) => j !== i) })} className="p-1 rounded hover:bg-accent text-warning"><X className="size-3.5" /></button>
                  ) : <span />}
                </div>
              ))}
              <button type="button"
                onClick={() => { const last = state.steps[state.steps.length - 1]; setState({ ...state, steps: [...state.steps, { month: last ? last.month : 0, year: last ? last.year + 1 : new Date().getFullYear(), value: last ? last.value : 0 }] }); }}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-dashed border-border hover:border-primary/60 hover:text-primary transition-colors">
                <Plus className="size-3.5" /> Adicionar faixa
              </button>
              <p className="text-[11px] text-muted-foreground">A 1ª faixa vale a partir do início da locação. No DRE, cada mês usa o valor da faixa vigente; meses anteriores não mudam.</p>
            </div>
          )}
        </div>
      )}

      {isLease && (
        <div className="rounded-md border border-border bg-surface/40 p-3 space-y-2">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>
              <span className="block text-sm">Tem reajuste contratual</span>
              <span className="block text-[11px] text-muted-foreground">Índice, periodicidade e mês de aniversário</span>
            </span>
            <input type="checkbox" checked={temReajuste} onChange={(e) => setTemReajuste(e.target.checked)} />
          </label>
          {temReajuste && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Índice">
                  <div className={reaj.indice === "OUTRO" ? "grid grid-cols-2 gap-2" : ""}>
                    <NativeSelect size="sm" value={reaj.indice}
                      onChange={(e) => setReaj({ ...reaj, indice: e.target.value as IndiceId })}>
                      {INDICES.map((i) => <option key={i} value={i}>{INDICE_LABEL[i]}</option>)}
                    </NativeSelect>
                    {reaj.indice === "OUTRO" && (
                      <input value={reaj.indice_outro ?? ""} onChange={(e) => setReaj({ ...reaj, indice_outro: e.target.value })}
                        placeholder="Qual índice?"
                        className="min-w-0 bg-surface border border-border rounded-md px-2 py-1.5 text-sm" />
                    )}
                  </div>
                </Field>
                <Field label="Periodicidade">
                  <div className={perOutra ? "grid grid-cols-2 gap-2" : ""}>
                    <NativeSelect size="sm" value={perOutra ? "outra" : "12"}
                      onChange={(e) => {
                        if (e.target.value === "outra") { setPerOutra(true); }
                        else { setPerOutra(false); setReaj({ ...reaj, periodicidade_meses: 12 }); }
                      }}>
                      <option value="12">Anual (12 meses)</option>
                      <option value="outra">Outra</option>
                    </NativeSelect>
                    {perOutra && (
                      <input type="number" min="1" value={reaj.periodicidade_meses || ""}
                        onChange={(e) => setReaj({ ...reaj, periodicidade_meses: e.target.value === "" ? 0 : Math.max(1, Number(e.target.value)) })}
                        onFocus={(e) => e.target.select()} placeholder="meses"
                        className="min-w-0 bg-surface border border-border rounded-md px-2 py-1.5 text-sm font-mono" />
                    )}
                  </div>
                </Field>
                <Field label="Mês de aniversário">
                  <NativeSelect size="sm" value={reaj.mes_aniversario}
                    onChange={(e) => setReaj({ ...reaj, mes_aniversario: Number(e.target.value) })}>
                    {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Ano do primeiro reajuste">
                  <input type="number" value={reaj.ano_primeiro || ""}
                    onChange={(e) => setReaj({ ...reaj, ano_primeiro: e.target.value === "" ? 0 : Number(e.target.value) })}
                    onFocus={(e) => e.target.select()}
                    className="w-full bg-surface border border-border rounded-md px-2 py-1.5 text-sm font-mono" />
                </Field>
                <Field label="Trava para índice negativo">
                  <NativeSelect size="sm" value={reaj.trava_negativa}
                    onChange={(e) => setReaj({ ...reaj, trava_negativa: e.target.value as ReajusteMeta["trava_negativa"] })}>
                    <option value="nao_consta">Não consta</option>
                    <option value="sim">Sim</option>
                    <option value="nao">Não</option>
                  </NativeSelect>
                </Field>
              </div>
              {reaj.periodicidade_meses > 0 && reaj.periodicidade_meses < 12 && (
                <p className="text-[11px] text-warning">
                  Reajuste com periodicidade inferior a um ano é nulo — Lei 10.192/2001, art. 2º, §1º. Confira o contrato.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {isLease && (
        <div className="rounded-md border border-border bg-surface/40 p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Dia do vencimento">
            <NativeSelect size="sm" value={venc.dia} onChange={(e) => setVenc({ ...venc, dia: e.target.value })}>
              <option value="">—</option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={String(d)}>{d}</option>)}
              <option value="ultimo">Último dia do mês</option>
            </NativeSelect>
          </Field>
          <Field label="O aluguel de um mês vence">
            <NativeSelect size="sm" value={venc.regime}
              onChange={(e) => setVenc({ ...venc, regime: e.target.value as "mes_seguinte" | "mes_competencia" })}>
              <option value="mes_seguinte">no mês seguinte</option>
              <option value="mes_competencia">no próprio mês</option>
            </NativeSelect>
          </Field>
        </div>
      )}



      {showUtilities && (
        <div className="rounded-md border border-border bg-surface/40 p-3 space-y-2">
          <div className="text-sm font-medium">Criar contas separadas para este imóvel:</div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={energiaConta} onChange={(e) => setEnergiaConta(e.target.checked)} />
            Energia
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={aguaConta} onChange={(e) => setAguaConta(e.target.checked)} />
            Água
          </label>
          <p className="text-[11px] text-muted-foreground">Cria uma linha própria por conta, com o nome do imóvel, logo abaixo da conta principal em Lançamentos.</p>
        </div>
      )}


      {isParcelado ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Total de parcelas">
              <input type="number" min="1" value={state.installments_total ?? ""}
                onChange={(e) => setState({ ...state, installments_total: e.target.value ? Number(e.target.value) : null })}
                placeholder="Ex: 36"
                onFocus={(e) => e.target.select()}
                className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
            </Field>
            <Field label="Parcela atual">
              <input type="number" min="1"
                max={state.installments_total ?? undefined}
                value={state.paid + 1}
                onChange={(e) => { const v = e.target.value === "" ? 1 : Math.max(1, Number(e.target.value) || 1); setState({ ...state, paid: v - 1 }); }}
                placeholder="1"
                onFocus={(e) => e.target.select()}
                className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
            </Field>
          </div>
          <Field label="Essa parcela caiu em">
            <div className="grid grid-cols-2 gap-3">
              <NativeSelect value={state.refMonth} onChange={(e) => setState({ ...state, refMonth: Number(e.target.value) })}>
                {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </NativeSelect>
              <NativeSelect value={state.refYear} onChange={(e) => setState({ ...state, refYear: Number(e.target.value) })}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
            </div>
          </Field>
          <p className="text-[11px] text-muted-foreground">Deixe no mês atual se o financiamento está em andamento.</p>

          {/* Faixas de valor por número de parcela — entrada, resíduo, balão. */}
          <div className="rounded-md border border-border bg-surface/40 p-3 space-y-2">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span>
                <span className="block text-sm">Parcelas com valores diferentes</span>
                <span className="block text-[11px] text-muted-foreground">
                  Entrada, resíduo, balão — o valor muda a partir de uma parcela
                </span>
              </span>
              <input type="checkbox" checked={state.variavel}
                onChange={(e) => {
                  const ligando = e.target.checked;
                  // Ao ligar, a faixa 1 herda o valor já digitado — senão a
                  // pessoa veria zero num campo que ela acabou de preencher.
                  const faixas = ligando && state.faixas.length === 1 && state.faixas[0].desde === 1
                    ? [{ desde: 1, valor: Number(state.monthly_value) || state.faixas[0].valor }]
                    : state.faixas;
                  setState({ ...state, variavel: ligando, faixas });
                }} />
            </label>
            {state.variavel && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Faixas de valor</span>
                  <span className="text-[11px] text-muted-foreground">{state.faixas.length} faixa(s)</span>
                </div>
                {state.faixas.map((f, i) => {
                  const parcelas = finPreview && !finPreview.travado ? finPreview.parcelas : [];
                  const ord = [...state.faixas].sort((a, b) => a.desde - b.desde);
                  const proxima = ord.find((x) => x.desde > f.desde)?.desde;
                  const ate = Math.min(proxima ? proxima - 1 : (Number(state.installments_total) || 0), Number(state.installments_total) || 0);
                  const fora = f.desde > (Number(state.installments_total) || 0);
                  const doBloco = parcelas.filter((p) => p.n >= f.desde && p.n <= ate);
                  return (
                    <div key={i} className="space-y-1">
                      <div className="grid grid-cols-[auto_64px_auto_1fr_auto] gap-2 items-center">
                        <span className="text-[11px] text-muted-foreground">a partir da</span>
                        <input type="number" min="1" value={f.desde}
                          readOnly={i === 0}
                          onChange={(e) => {
                            const v = Math.max(1, Number(e.target.value) || 1);
                            const faixas = [...state.faixas];
                            faixas[i] = { ...faixas[i], desde: v };
                            setState({ ...state, faixas });
                          }}
                          onFocus={(e) => e.target.select()}
                          className={cn(
                            "min-w-0 bg-surface border border-border rounded-md px-2 py-1.5 text-sm font-mono text-center",
                            i === 0 && "opacity-60",
                          )} />
                        <span className="text-[11px] text-muted-foreground">→</span>
                        <input type="number" step="0.01" value={f.valor === 0 ? "" : f.valor}
                          placeholder="0,00"
                          onChange={(e) => {
                            const faixas = [...state.faixas];
                            faixas[i] = { ...faixas[i], valor: e.target.value === "" ? 0 : Number(e.target.value) };
                            setState({ ...state, faixas });
                          }}
                          onFocus={(e) => e.target.select()}
                          className="min-w-0 bg-surface border border-border rounded-md px-2 py-1.5 text-sm font-mono" />
                        {i > 0 ? (
                          <button type="button"
                            onClick={() => setState({ ...state, faixas: state.faixas.filter((_, j) => j !== i) })}
                            className="p-1 rounded hover:bg-accent text-warning"><X className="size-3.5" /></button>
                        ) : <span />}
                      </div>
                      {/* Legenda derivada: intervalo, meses e subtotal da faixa. */}
                      <div className="text-[11px] text-muted-foreground">
                        {fora ? (
                          <span className="text-warning">fora do contrato</span>
                        ) : doBloco.length ? (
                          <>
                            {doBloco.length === 1 ? `parcela ${f.desde}` : `parcelas ${f.desde}–${ate}`}
                            {" · "}
                            {rotuloMesAno(doBloco[0].year, doBloco[0].month)}
                            {doBloco.length > 1 && `–${rotuloMesAno(doBloco[doBloco.length - 1].year, doBloco[doBloco.length - 1].month)}`}
                            {" · "}
                            <span className="font-mono text-foreground">
                              {fmtBRL(doBloco.reduce((s, p) => s + p.valor, 0))}
                            </span>
                          </>
                        ) : "—"}
                      </div>
                    </div>
                  );
                })}
                <button type="button"
                  onClick={() => {
                    const ord = [...state.faixas].sort((a, b) => a.desde - b.desde);
                    const ultima = ord[ord.length - 1];
                    const total = Number(state.installments_total) || 0;
                    setState({
                      ...state,
                      faixas: [...state.faixas, { desde: Math.min(total || 1, (ultima?.desde ?? 0) + 1), valor: 0 }],
                    });
                  }}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-dashed border-border hover:border-primary/60 hover:text-primary transition-colors">
                  <Plus className="size-3.5" /> Adicionar faixa
                </button>
                {faixasProblemas.length > 0 && (
                  <div className="space-y-0.5 pt-1">
                    {faixasProblemas.map((p, i) => (
                      <p key={i} className="text-[11px] text-warning">{p}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {finPreview && (
            <div className="rounded-md border border-border bg-surface/50 px-3 py-2 text-[11px] text-muted-foreground space-y-0.5">
              {finPreview.travado ? (
                <div className="text-warning">
                  Enquanto a faixa não fechar, o cadastro não salva — o DRE não pode receber um
                  total que a tela não soube somar.
                </div>
              ) : (
                <>
                  <div>
                    Parcela <span className="font-mono text-foreground">{finPreview.paid + 1}/{finPreview.total}</span>
                    {" · "}faltam <span className="font-mono text-foreground">{finPreview.restantes}</span>
                  </div>
                  <div>
                    Saldo <span className="font-mono text-foreground">{fmtBRL(finPreview.saldo)}</span>
                    {" · "}quita em <span className="text-foreground">{finPreview.quitLabel}</span>
                  </div>
                  {state.variavel && (
                    <div>
                      Total do contrato <span className="font-mono text-foreground">{fmtBRL(finPreview.total_contrato)}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          {isFin && (
            <>
              <Field label="Unidade pagadora (opcional)">
                <NativeSelect value={state.paidByUnit} onChange={(e) => setState({ ...state, paidByUnit: e.target.value })}>
                  <option value="">— A própria unidade —</option>
                  {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </NativeSelect>
              </Field>
              <p className="text-[11px] text-muted-foreground">Se outra unidade paga este financiamento, o custo entra no DRE dela.</p>
            </>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Início — mês">
              <NativeSelect value={state.start_month} onChange={(e) => setState({ ...state, start_month: Number(e.target.value) })}>
                {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Início — ano">
              <NativeSelect value={state.start_year} onChange={(e) => setState({ ...state, start_year: Number(e.target.value) })}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
            </Field>
          </div>
          {isLease ? (
            <Field label="Prazo do contrato (anos)">
              <input type="number" min="1" value={state.termYears ?? ""}
                onChange={(e) => setState({ ...state, termYears: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
                placeholder="Ex: 10"
                onFocus={(e) => e.target.select()}
                className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
            </Field>
          ) : (
            <Field label={<label className="flex items-center gap-2 cursor-pointer text-xs text-muted-foreground">
              <input type="checkbox" checked={state.hasEnd} onChange={(e) => setState({ ...state, hasEnd: e.target.checked })} />
              Tem data de término
            </label>}>
              {state.hasEnd && (
                <div className="grid grid-cols-2 gap-3">
                  <NativeSelect value={state.end_month} onChange={(e) => setState({ ...state, end_month: Number(e.target.value) })}>
                    {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
                  </NativeSelect>
                  <NativeSelect value={state.end_year} onChange={(e) => setState({ ...state, end_year: Number(e.target.value) })}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </NativeSelect>
                </div>
              )}
            </Field>
          )}
          {isGroupKind && (
          <Field label="Nº de parcelas (vazio = avulsa, 1 mês)">
              <input type="number" min="1" value={state.installments_total ?? ""}
                onChange={(e) => setState({ ...state, installments_total: e.target.value ? Number(e.target.value) : null })}
                placeholder="Ex: 12"
                onFocus={(e) => e.target.select()}
                className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
            </Field>
          )}
        </>
      )}
      <Field label="Notas (opcional)">
        <textarea value={state.notes} onChange={(e) => setState({ ...state, notes: e.target.value })} rows={2}
          className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm" />
      </Field>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
        <button type="button" onClick={onClose} className="px-3 py-2 rounded-md text-sm border border-border hover:border-foreground/40">Cancelar</button>
        <button type="submit" disabled={saving}
          className="px-3 py-2 rounded-md text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {saving ? "..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}

/** «mai/2026» — o mesmo formato curto que a lista e o preview já usam. */
function rotuloMesAno(year: number, month: number) {
  return `${MONTHS_FULL[month].slice(0, 3).toLowerCase()}/${year}`;
}

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      {typeof label === "string"
        ? <div className="text-xs text-muted-foreground mb-1">{label}</div>
        : label}
      <div className={typeof label === "string" ? "" : "mt-1"}>{children}</div>
    </div>
  );
}

// ---------------- Locação: regra de reajuste e vencimento (meta) ----------------
// Apenas captura e exibição. Nada aqui entra em cálculo de DRE.
const INDICES = ["IGPM", "IPCA", "INPC", "IGPDI", "IVAR", "OUTRO"] as const;
type IndiceId = (typeof INDICES)[number];
const INDICE_LABEL: Record<IndiceId, string> = {
  IGPM: "IGP-M", IPCA: "IPCA", INPC: "INPC", IGPDI: "IGP-DI", IVAR: "IVAR", OUTRO: "Outro",
};

interface ReajusteMeta {
  indice: IndiceId;
  indice_outro: string | null;
  periodicidade_meses: number;
  mes_aniversario: number;
  ano_primeiro: number;
  trava_negativa: "sim" | "nao" | "nao_consta";
}
interface VencimentoMeta {
  dia: number | null;
  ultimo_dia: boolean;
  regime: "mes_seguinte" | "mes_competencia";
}

function readReajuste(meta: unknown): ReajusteMeta | null {
  const r = (meta as Record<string, unknown> | null)?.["reajuste"] as Record<string, unknown> | null | undefined;
  if (!r || typeof r !== "object") return null;
  const indice = (INDICES as readonly string[]).includes(String(r.indice)) ? (String(r.indice) as IndiceId) : "OUTRO";
  const trava = r.trava_negativa === "sim" || r.trava_negativa === "nao" ? r.trava_negativa : "nao_consta";
  return {
    indice,
    indice_outro: typeof r.indice_outro === "string" && r.indice_outro ? r.indice_outro : null,
    periodicidade_meses: Number(r.periodicidade_meses) > 0 ? Math.floor(Number(r.periodicidade_meses)) : 12,
    mes_aniversario: Number.isFinite(Number(r.mes_aniversario)) ? Math.min(11, Math.max(0, Math.floor(Number(r.mes_aniversario)))) : 0,
    ano_primeiro: Number.isFinite(Number(r.ano_primeiro)) ? Math.floor(Number(r.ano_primeiro)) : new Date().getFullYear(),
    trava_negativa: trava,
  };
}

function readVencimento(meta: unknown): VencimentoMeta | null {
  const v = (meta as Record<string, unknown> | null)?.["vencimento"] as Record<string, unknown> | null | undefined;
  if (!v || typeof v !== "object") return null;
  const ultimo = v.ultimo_dia === true;
  const dia = ultimo ? null : (Number.isFinite(Number(v.dia)) ? Math.min(31, Math.max(1, Math.floor(Number(v.dia)))) : null);
  if (!ultimo && dia == null) return null;
  return { dia, ultimo_dia: ultimo, regime: v.regime === "mes_competencia" ? "mes_competencia" : "mes_seguinte" };
}

/** Primeiro aniversário igual ou posterior ao mês corrente (em year*12+month). */
function proximoAniversarioYM(r: ReajusteMeta, nowYM: number): number {
  const per = Math.max(1, r.periodicidade_meses);
  let ym = r.ano_primeiro * 12 + r.mes_aniversario;
  while (ym < nowYM) ym += per;
  return ym;
}

function indiceTexto(r: ReajusteMeta): string {
  return r.indice === "OUTRO" ? (r.indice_outro ?? "Outro") : INDICE_LABEL[r.indice];
}

function periodicidadeTexto(meses: number): string {
  if (meses === 12) return "anual";
  if (meses === 6) return "semestral";
  if (meses === 24) return "bienal";
  return `a cada ${meses} meses`;
}


// ---------------- Lease adjustments modal ----------------
function LeaseAdjustmentsModal({ extra, canEdit, onClose }: { extra: Extra; canEdit: boolean; onClose: () => void }) {
  const fetchAdj = useServerFn(listLeaseAdjustments);
  const addAdj = useServerFn(addLeaseAdjustment);
  const delAdj = useServerFn(deleteLeaseAdjustment);
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({
    queryKey: ["lease_adj", extra.id], queryFn: () => fetchAdj({ data: { extraId: extra.id } }),
  });
  const regra = readReajuste(extra.meta);
  const proxYM = (() => {
    if (!regra) return null;
    const now = new Date();
    return proximoAniversarioYM(regra, now.getFullYear() * 12 + now.getMonth());
  })();
  const [form, setForm] = useState({
    year: proxYM != null ? Math.floor(proxYM / 12) : new Date().getFullYear(),
    month: proxYM != null ? ((proxYM % 12) + 12) % 12 : new Date().getMonth(),
    new_value: Number(extra.monthly_value) || 0,
    note: "",
    applyToExtra: true,
  });
  const addMut = useMutation({
    mutationFn: () => addAdj({ data: {
      extraId: extra.id,
      effective_year: form.year, effective_month: form.month,
      new_value: form.new_value, note: form.note || null, applyToExtra: form.applyToExtra,
    } }),
    onSuccess: () => {
      toast.success("Reajuste registrado");
      qc.invalidateQueries({ queryKey: ["lease_adj", extra.id] });
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      setForm({ ...form, note: "" });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha"),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => delAdj({ data: { id } }),
    onSuccess: () => { toast.success("Removido"); qc.invalidateQueries({ queryKey: ["lease_adj", extra.id] }); },
  });
  const years: number[] = [];
  for (let y = 2023; y <= new Date().getFullYear() + 12; y++) years.push(y);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="font-display text-lg font-semibold">Reajustes — {extra.label}</h2>
            <div className="text-xs text-muted-foreground">Valor atual: {fmtBRL(Number(extra.monthly_value))}</div>
            {regra && (
              <div className="text-xs text-muted-foreground mt-0.5">
                Regra do contrato: {indiceTexto(regra)}, {periodicidadeTexto(regra.periodicidade_meses)}, aniversário {MONTHS_FULL[regra.mes_aniversario].toLowerCase()}.
              </div>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
        </div>

        {canEdit && (
          <div className="px-5 py-4 border-b border-border bg-surface/40 space-y-3">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Novo reajuste</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <NativeSelect value={form.month} onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}>
                {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </NativeSelect>
              <NativeSelect value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
              <input type="number" step="0.01"
                value={form.new_value === 0 ? "" : form.new_value}
                onChange={(e) => setForm({ ...form, new_value: e.target.value === "" ? 0 : Number(e.target.value) })}
                placeholder="0,00"
                onFocus={(e) => e.target.select()}
                className="bg-surface border border-border rounded-md px-2 py-2 text-sm font-mono" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.applyToExtra}
                  onChange={(e) => setForm({ ...form, applyToExtra: e.target.checked })} />
                Atualizar valor mensal
              </label>
            </div>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Observação (opcional)"
              className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm" />
            <div className="flex justify-end">
              <button onClick={() => addMut.mutate()} disabled={addMut.isPending}
                className="px-3 py-2 rounded-md text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
                {addMut.isPending ? "..." : "Registrar reajuste"}
              </button>
            </div>
          </div>
        )}

        <div className="px-5 py-3">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Histórico</div>
          {rows.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Nenhum reajuste registrado.</div>
          ) : (
            <div className="divide-y divide-border/60">
              {rows.map((r) => (
                <div key={r.id} className="grid grid-cols-[110px_1fr_140px_40px] items-center py-2 text-sm">
                  <div className="text-xs">{MONTHS_FULL[r.effective_month].slice(0, 3)}/{r.effective_year}</div>
                  <div className="text-xs text-muted-foreground truncate">{r.note ?? "—"}</div>
                  <div className="text-right font-mono">{fmtBRL(Number(r.new_value))}</div>
                  <div className="text-right">
                    {canEdit && (
                      <button onClick={() => { if (confirm("Remover este reajuste do histórico?")) delMut.mutate(r.id); }}
                        className="p-1 rounded hover:bg-accent text-warning"><Trash2 className="size-3.5" /></button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- Amortization modal ----------------
function AmortizationModal({ extra, onClose }: { extra: Extra; onClose: () => void }) {
  const periods = extra.installments_total ?? 12;
  const monthlyPayment = Number(extra.monthly_value) || 0;
  const [system, setSystem] = useState<AmortSystem>("price");
  const [principal, setPrincipal] = useState(() => Math.round(monthlyPayment * periods * 0.7 * 100) / 100);
  const [ratePct, setRatePct] = useState(1.25);
  const schedule = buildSchedule(principal, ratePct / 100, periods, system);
  const tot = scheduleTotals(schedule);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card border border-border rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="font-display text-lg font-semibold">Amortização — {extra.label}</h2>
            <div className="text-xs text-muted-foreground">{periods} parcelas · sistema simulado</div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
        </div>

        <div className="px-5 py-4 border-b border-border bg-surface/40 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <div className="text-xs text-muted-foreground mb-1">Principal (R$)</div>
            <MoneyInput
              value={principal}
              onCommit={(v) => setPrincipal(Math.round(v * 100) / 100)}
              className="bg-surface border-border text-left px-3 py-2"
            />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Taxa (% a.m.)</div>
            <input type="number" step="0.01"
              value={ratePct === 0 ? "" : ratePct}
              onChange={(e) => setRatePct(e.target.value === "" ? 0 : Math.round(Number(e.target.value) * 100) / 100)}
              onFocus={(e) => e.target.select()}
              placeholder="0,00"
              className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Sistema</div>
            <NativeSelect value={system} onChange={(e) => setSystem(e.target.value as AmortSystem)}>
              <option value="price">Price (parcela fixa)</option>
              <option value="sac">SAC (amortização constante)</option>
            </NativeSelect>
          </div>
          <div className="text-xs text-muted-foreground">
            <div>Total pago: <span className="font-mono text-foreground">{fmtBRL(tot.payment)}</span></div>
            <div>Juros: <span className="font-mono text-warning">{fmtBRL(tot.interest)}</span></div>
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="grid grid-cols-[60px_1fr_1fr_1fr_1fr] px-2 py-2 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
            <div>#</div>
            <div className="text-right">Parcela</div>
            <div className="text-right">Juros</div>
            <div className="text-right">Amortização</div>
            <div className="text-right">Saldo</div>
          </div>
          <div className="divide-y divide-border/60 max-h-[40vh] overflow-y-auto">
            {schedule.map((r) => (
              <div key={r.n} className="grid grid-cols-[60px_1fr_1fr_1fr_1fr] px-2 py-1.5 text-xs font-mono">
                <div className="text-muted-foreground">{r.n}</div>
                <div className="text-right">{fmtBRL(r.payment)}</div>
                <div className="text-right text-warning">{fmtBRL(r.interest)}</div>
                <div className="text-right text-positive">{fmtBRL(r.principal)}</div>
                <div className="text-right">{fmtBRL(r.balance)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


// ---------------- IPTUs panel ----------------
function IptusPanel() {
  const { unit } = usePeriod();
  const fetchRole = useServerFn(getCurrentRole);
  const fetchUnits = useServerFn(listUnits);
  const { data: role } = useQuery({ queryKey: ["role"], queryFn: () => fetchRole(), staleTime: 60_000 });
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });
  const canEdit = role?.canEdit ?? false;
  const isAdmin = role?.roles.includes("admin") ?? false;

  if (unit === "ALL") {
    return <div className="text-sm text-muted-foreground">Selecione uma unidade específica no topo para gerenciar IPTUs.</div>;
  }
  const unitMeta = units.find((u) => u.id === unit);
  return <IptusCard unitId={unit} unitName={unitMeta?.name ?? unit} canEdit={canEdit} isAdmin={isAdmin} />;
}

interface IptuFormState {
  id?: string | null;
  identificacao: string;
  /** Imóvel da unidade (0207). */
  imovel_id: string | null;
  modo: "avista" | "parcelada";
  totalValue: number;
  installments: number;
  start_month: number;
  start_year: number;
  dueDay: string;
  /** `AAAA-MM-DD` do `<input type="date">`, ou vazio. */
  dueDate: string;
  /** O NL como está escrito no papel. */
  nl: string;
}

function emptyIptuForm(): IptuFormState {
  const now = new Date();
  return {
    id: null,
    identificacao: "",
    imovel_id: null,
    modo: "avista",
    totalValue: 0,
    installments: 10,
    start_month: now.getMonth(),
    start_year: now.getFullYear(),
    dueDay: "",
    dueDate: "",
    nl: "",
  };
}

function IptusCard({ unitId, unitName, canEdit, isAdmin }: { unitId: string; unitName: string; canEdit: boolean; isAdmin: boolean }) {
  const fetchExtras = useServerFn(listExtras);
  const save = useServerFn(saveExtra);
  const remove = useServerFn(deleteExtra);
  const qc = useQueryClient();

  const { data: all = [] } = useQuery({
    queryKey: ["extras", unitId],
    queryFn: () => fetchExtras({ data: { unitId } }),
    staleTime: 10_000,
  });
  const fetchEstados = useServerFn(listEstadoPorExtra);
  // isLoading (não isPending): a consulta fica desabilitada para quem não é
  // admin, e no Query v5 isPending seria true para sempre nesse caso.
  const { data: estados = {}, isLoading: carregandoEstados } = useQuery({
    queryKey: ["legalEstados", unitId],
    queryFn: () => fetchEstados({ data: { unitId } }),
    staleTime: 15_000,
    enabled: isAdmin,
  });
  const [importFor, setImportFor] = useState<Extra | null>(null);

  const items = all
    .filter((e) => e.kind === "iptu" && e.unit_id === unitId)
    .sort((a, b) => {
      const ya = (a.meta as Record<string, unknown> | null)?.ano as number | undefined ?? a.start_year;
      const yb = (b.meta as Record<string, unknown> | null)?.ano as number | undefined ?? b.start_year;
      if (yb !== ya) return yb - ya;
      return a.label.localeCompare(b.label);
    });

  const currentYear = new Date().getFullYear();
  const totalAno = items.reduce((acc, e) => {
    const meta = (e.meta as Record<string, unknown> | null) ?? {};
    const ano = (meta.ano as number | undefined) ?? e.start_year;
    if (ano !== currentYear) return acc;
    const totalValue = meta.totalValue as number | undefined;
    if (typeof totalValue === "number") return acc + totalValue;
    const parc = e.installments_total ?? 1;
    return acc + Number(e.monthly_value) * parc;
  }, 0);

  const [editing, setEditing] = useState<IptuFormState | null>(null);
  const [showForm, setShowForm] = useState(false);

  const saveMut = useMutation({
    mutationFn: (payload: SaveExtraPayload) => save({ data: payload }),
    onSuccess: () => {
      toast.success("IPTU salvo");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      setEditing(null);
      setShowForm(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao salvar"),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      toast.success("Excluído");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao excluir"),
  });

  function handleSave(form: IptuFormState) {
    const id = form.id ?? undefined;
    const label = form.identificacao.trim();
    if (!label) { toast.error("Escolha o imóvel"); return; }
    if (!form.totalValue || form.totalValue <= 0) { toast.error("Informe o valor"); return; }

    // ⭐ Uma fonte só. Com data, o dia sai dela e o campo de dia fica desligado
    // na tela — duas fontes para o mesmo dado é uma delas virando cópia.
    const dueDate = form.dueDate.trim() || null;
    const dueDay = dueDate
      ? Number(dueDate.slice(8, 10))
      : (form.dueDay ? Number(form.dueDay) : null);
    const nl = form.nl.trim() || null;
    if (form.modo === "avista") {
      saveMut.mutate({
        id, unit_id: unitId, kind: "iptu", row_id: "iptu", label, imovel_id: form.imovel_id,
        monthly_value: form.totalValue,
        start_year: form.start_year, start_month: form.start_month,
        end_year: form.start_year, end_month: form.start_month,
        installments_total: 1,
        notes: null,
        meta: { modo: "avista", ano: form.start_year, identificacao: label, dueDay, dueDate, nl, totalValue: form.totalValue },
        metaChaves: [...META_IPTU],
      });
    } else {
      const n = Math.max(1, Math.min(10, Math.floor(form.installments)));
      const parcela = Math.round((form.totalValue / n) * 100) / 100;
      saveMut.mutate({
        id, unit_id: unitId, kind: "iptu", row_id: "iptu", label, imovel_id: form.imovel_id,
        monthly_value: parcela,
        start_year: form.start_year, start_month: form.start_month,
        end_year: null, end_month: null,
        installments_total: n,
        notes: null,
        meta: { modo: "parcelada", ano: form.start_year, totalValue: form.totalValue, identificacao: label, dueDay, dueDate, nl },
        metaChaves: [...META_IPTU],
      });
    }
  }

  function toForm(e: Extra): IptuFormState {
    const meta = (e.meta as Record<string, unknown> | null) ?? {};
    const modo = (meta.modo as string | undefined) === "parcelada" ? "parcelada" : "avista";
    const totalValue = (meta.totalValue as number | undefined) ??
      (modo === "parcelada" ? Number(e.monthly_value) * (e.installments_total ?? 1) : Number(e.monthly_value));
    const dueDay = meta.dueDay;
    const dueDate = typeof meta.dueDate === "string" ? meta.dueDate : "";
    const nl = typeof meta.nl === "string" ? meta.nl : "";
    return {
      id: e.id,
      identificacao: e.label,
      imovel_id: e.imovel_id ?? null,
      modo,
      totalValue,
      installments: e.installments_total ?? 10,
      start_month: e.start_month,
      start_year: e.start_year,
      dueDay: dueDay == null ? "" : String(dueDay),
      dueDate,
      nl,
    };
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-display text-base font-semibold">IPTUs · {unitName}</h3>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-muted-foreground">
            {items.length} imóvel{items.length === 1 ? "" : "(is)"} · total {currentYear}: <span className="font-mono text-foreground">{fmtBRL(totalAno)}</span>
          </div>
          {canEdit && !showForm && !editing && (
            <button
              onClick={() => { setEditing(emptyIptuForm()); setShowForm(true); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-3.5" /> Novo IPTU
            </button>
          )}
        </div>
      </div>

      {(showForm || editing?.id) && editing && canEdit && (
        <IptuForm
          unitId={unitId}
          state={editing}
          onChange={setEditing}
          onCancel={() => { setEditing(null); setShowForm(false); }}
          onSave={() => handleSave(editing)}
          saving={saveMut.isPending}
        />
      )}

      {(() => {
        const reminder = iptuReminder(all, unitId, currentYear);
        if (!reminder.needed || !canEdit) return null;
        const first = reminder.lastYearItems[0];
        const meta = (first.meta ?? {}) as Record<string, unknown>;
        const modo = (meta.modo as string | undefined) === "parcelada" ? "parcelada" : "avista";
        const totalValue = (meta.totalValue as number | undefined) ??
          (modo === "parcelada" ? Number(first.monthly_value) * (first.installments_total ?? 1) : Number(first.monthly_value));
        function repeatLastYear() {
          setEditing({
            id: null,
            identificacao: first.label,
            imovel_id: first.imovel_id ?? null,
            modo,
            totalValue,
            installments: first.installments_total ?? 10,
            start_month: first.start_month,
            start_year: currentYear,
            dueDay: meta.dueDay == null ? "" : String(meta.dueDay),
            dueDate: typeof meta.dueDate === "string" ? meta.dueDate : "",
            nl: typeof meta.nl === "string" ? meta.nl : "",
          });
          setShowForm(true);
        }
        return (
          <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 text-foreground px-4 py-3">
            <Bell className="size-4 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0 text-sm">
              <div className="font-medium">Cadastre o IPTU de {currentYear} — {unitName}.</div>
              <div className="text-xs opacity-90 mt-0.5">
                No ano passado havia {reminder.lastYearItems.length} imóvel{reminder.lastYearItems.length === 1 ? "" : "(is)"}.
              </div>
            </div>
            <button onClick={repeatLastYear}
              className="shrink-0 px-3 py-1.5 text-xs font-semibold rounded-md bg-warning/20 hover:bg-warning/30 text-foreground border border-warning/40">
              Repetir do ano passado
            </button>
          </div>
        );
      })()}



      <Dialog open={importFor != null} onOpenChange={(v) => { if (!v) setImportFor(null); }}>
        <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden">
          <DialogTitle className="sr-only">Importar documento{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>
          <DialogDescription className="sr-only">
            Envie o carnê ou o boleto do IPTU deste imóvel para leitura no M4 Acordo.
          </DialogDescription>
          {importFor && (() => {
            const meta = (importFor.meta as Record<string, unknown> | null) ?? {};
            const ano = (meta.ano as number | undefined) ?? importFor.start_year;
            const n = importFor.installments_total ?? 1;
            const parcela = Number(importFor.monthly_value);
            return (
              <ImportarContratoPanel
                key={importFor.id}
                destino={{
                  unitId: importFor.unit_id,
                  unidade: unitName,
                  perfil: perfilDoKind(importFor.kind),
                  extraId: importFor.id,
                  titulo: importFor.label,
                  vigencia: `Exercício ${ano}`,
                  valor: n > 1 ? `${n}× ${fmtBRL(parcela)}` : `${fmtBRL(parcela)} à vista`,
                }}
                onClose={() => setImportFor(null)}
                onEnviado={() => {
                  qc.invalidateQueries({ queryKey: ["legalEstados"] });
                  qc.invalidateQueries({ queryKey: ["legalContratos"] });
                }}
              />
            );
          })()}
        </DialogContent>
      </Dialog>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
          Cadastrados
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum IPTU cadastrado.</div>
        ) : items.map((e) => {
          const meta = (e.meta as Record<string, unknown> | null) ?? {};
          const modo = (meta.modo as string | undefined) === "parcelada" ? "parcelada" : "avista";
          const totalValue = (meta.totalValue as number | undefined) ??
            (modo === "parcelada" ? Number(e.monthly_value) * (e.installments_total ?? 1) : Number(e.monthly_value));
          const now = new Date();
          const startLabel = `${MONTHS_FULL[e.start_month].slice(0, 3)}/${e.start_year}`;
          let subLine: React.ReactNode;
          let rightInfo: React.ReactNode;
          if (modo === "parcelada") {
            const n = e.installments_total ?? 1;
            const parcela = Number(e.monthly_value);
            const endYM = e.start_year * 12 + e.start_month + (n - 1);
            const endY = Math.floor(endYM / 12);
            const endM = ((endYM % 12) + 12) % 12;
            const endLabel = `${MONTHS_FULL[endM].slice(0, 3)}/${endY}`;
            const idx = installmentIndex(e, now.getFullYear(), now.getMonth());
            const cur = idx == null ? 1 : Math.max(1, Math.min(n, idx));
            const remaining = Math.max(0, n - cur);
            const saldo = remaining * parcela;
            subLine = <>{n}× {fmtBRL(parcela)} · {startLabel}–{endLabel}</>;
            rightInfo = (
              <div className="text-right">
                <div className="font-mono text-sm">{cur}/{n}</div>
                <div className="text-[11px] text-muted-foreground">saldo <span className="font-mono">{fmtBRL(saldo)}</span></div>
              </div>
            );
          } else {
            const nowYM = now.getFullYear() * 12 + now.getMonth();
            const refYM = e.start_year * 12 + e.start_month;
            const pago = refYM <= nowYM;
            subLine = <>Pagamento único · {MONTHS_FULL[e.start_month]}/{e.start_year}</>;
            rightInfo = (
              <div className="text-right">
                <div className="font-mono text-sm">{fmtBRL(totalValue)}</div>
                <div className="text-[11px] text-muted-foreground">{pago ? "pago" : "previsto"}</div>
              </div>
            );
          }
          return (
            <div key={e.id} className="grid grid-cols-[1fr_auto_auto] gap-3 px-4 py-3 border-b border-border/30 hover:bg-accent/30 items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-medium truncate">
                  <span className="truncate">{e.label}</span>
                  {modo === "parcelada"
                    ? <span className="shrink-0 bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded">Parcelado</span>
                    : <span className="shrink-0 bg-accent text-muted-foreground text-[10px] px-1.5 py-0.5 rounded">À vista</span>}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{subLine}</div>
              </div>
              {rightInfo}
              <div className="flex items-center justify-end gap-1">
                {isAdmin && (
                  <LegalMarcaBotao
                    est={estados[e.id]}
                    nome={e.label}
                    podeImportar={canEdit && isAdmin}
                    motivoTrava={!isAdmin ? "só administrador pode importar contrato" : "sem permissão para editar este cadastro"}
                    carregando={carregandoEstados}
                    onImportar={() => setImportFor(e)}
                  />
                )}
                <button onClick={() => { setEditing(toForm(e)); setShowForm(true); }} disabled={!canEdit}
                  className="p-1.5 rounded hover:bg-accent disabled:opacity-30">
                  <Pencil className="size-3.5" />
                </button>
                <button onClick={() => { if (confirm(`Excluir IPTU "${e.label}"?`)) delMut.mutate(e.id); }} disabled={!canEdit}
                  className="p-1.5 rounded hover:bg-accent text-warning disabled:opacity-30">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IptuForm({
  unitId, state, onChange, onCancel, onSave, saving,
}: {
  unitId: string;
  state: IptuFormState;
  onChange: (s: IptuFormState) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const years: number[] = [];
  const currentY = new Date().getFullYear();
  for (let y = currentY - 2; y <= currentY + 2; y++) years.push(y);

  const n = Math.max(1, Math.min(10, Math.floor(state.installments || 1)));
  const parcela = state.totalValue > 0 ? state.totalValue / n : 0;
  const endYM = state.start_year * 12 + state.start_month + (n - 1);
  const endY = Math.floor(endYM / 12);
  const endM = ((endYM % 12) + 12) % 12;

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-display text-sm font-semibold">{state.id ? "Editar IPTU" : "Novo IPTU"}</h4>
        <button onClick={onCancel} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
      </div>

      <Field label="Imóvel">
        <EscolhaImovel unitId={unitId} imovelId={state.imovel_id} rotulo={state.identificacao}
          onEscolher={(imovel_id, nome) => onChange({ ...state, imovel_id, identificacao: nome })} placeholder="Ex: Academia" />
      </Field>

      <Field label="Forma de pagamento">
        <div className="inline-flex rounded-md border border-border overflow-hidden">
          <button type="button"
            onClick={() => onChange({ ...state, modo: "avista" })}
            className={cn("px-3 py-1.5 text-xs font-medium",
              state.modo === "avista" ? "bg-primary text-primary-foreground" : "bg-surface text-muted-foreground hover:text-foreground")}>
            À vista (1 mês)
          </button>
          <button type="button"
            onClick={() => onChange({ ...state, modo: "parcelada" })}
            className={cn("px-3 py-1.5 text-xs font-medium border-l border-border",
              state.modo === "parcelada" ? "bg-primary text-primary-foreground" : "bg-surface text-muted-foreground hover:text-foreground")}>
            Parcelado
          </button>
        </div>
      </Field>

      {state.modo === "avista" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Valor (R$)">
            <MoneyInput value={state.totalValue} onCommit={(v) => onChange({ ...state, totalValue: v })} />
          </Field>
          <Field label="Mês de referência">
            <NativeSelect value={state.start_month} onChange={(e) => onChange({ ...state, start_month: Number(e.target.value) })}>
              {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Ano">
            <NativeSelect value={state.start_year} onChange={(e) => onChange({ ...state, start_year: Number(e.target.value) })}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </NativeSelect>
          </Field>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Field label="Valor total (R$)">
              <MoneyInput value={state.totalValue} onCommit={(v) => onChange({ ...state, totalValue: v })} />
            </Field>
            <Field label="Nº de parcelas">
              <NativeSelect value={state.installments} onChange={(e) => onChange({ ...state, installments: Number(e.target.value) })}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((k) => <option key={k} value={k}>{k}x</option>)}
              </NativeSelect>
            </Field>
            <Field label="Mês da 1ª parcela">
              <NativeSelect value={state.start_month} onChange={(e) => onChange({ ...state, start_month: Number(e.target.value) })}>
                {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Ano">
              <NativeSelect value={state.start_year} onChange={(e) => onChange({ ...state, start_year: Number(e.target.value) })}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
            </Field>
          </div>
          <div className="text-[11px] text-muted-foreground">
            Cada parcela: <span className="font-mono text-foreground">{fmtBRL(parcela)}</span> · cobre {MONTHS_FULL[state.start_month].slice(0, 3)}/{state.start_year} → {MONTHS_FULL[endM].slice(0, 3)}/{endY}
          </div>
        </>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="Vencimento da 1ª parcela (data)">
          <input type="date"
            value={state.dueDate}
            onChange={(e) => onChange({ ...state, dueDate: e.target.value })}
            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono"
          />
        </Field>
        <Field label="Dia de vencimento">
          <input type="number" min="1" max="31"
            value={state.dueDate ? String(Number(state.dueDate.slice(8, 10))) : state.dueDay}
            onChange={(e) => onChange({ ...state, dueDay: e.target.value })}
            onFocus={(e) => e.target.select()}
            disabled={!!state.dueDate}
            placeholder="Ex: 10"
            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono disabled:opacity-60"
          />
        </Field>
        <Field label="Nº da Notificação (NL)">
          <input type="text" inputMode="numeric" maxLength={10}
            value={state.nl}
            onChange={(e) => onChange({ ...state, nl: e.target.value })}
            placeholder="Ex: 02"
            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono"
          />
        </Field>
      </div>
      <div className="text-[11px] text-muted-foreground">
        Com a data preenchida, o dia sai dela. O <strong>NL</strong> é o número da Notificação: no
        mesmo exercício, a de número maior cancela e substitui a anterior.
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
        <button type="button" onClick={onCancel} className="px-3 py-2 rounded-md text-sm border border-border hover:border-foreground/40">Cancelar</button>
        <button type="button" onClick={onSave} disabled={saving}
          className="px-3 py-2 rounded-md text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {saving ? "..." : "Salvar"}
        </button>
      </div>
    </div>
  );
}

// ---------------- Outras fixas panel ----------------
function OutrasFixasPanel() {
  const { unit } = usePeriod();
  const fetchRole = useServerFn(getCurrentRole);
  const fetchUnits = useServerFn(listUnits);
  const { data: role } = useQuery({ queryKey: ["role"], queryFn: () => fetchRole(), staleTime: 60_000 });
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });
  const canEdit = role?.canEdit ?? false;

  if (unit === "ALL") {
    return <div className="text-sm text-muted-foreground">Selecione uma unidade específica no topo para gerenciar despesas fixas.</div>;
  }
  const unitMeta = units.find((u) => u.id === unit);
  return <OutrasFixasCard unitId={unit} unitName={unitMeta?.name ?? unit} canEdit={canEdit} />;
}

interface FixaFormState {
  mode: "new" | "edit";
  rowId: string;
  rowName: string;
  value: number;
  month: number;
  year: number;
}

function OutrasFixasCard({ unitId, unitName, canEdit }: { unitId: string; unitName: string; canEdit: boolean }) {
  const fetchExtras = useServerFn(listExtras);
  const setFixed = useServerFn(setFixedExpense);
  const unfix = useServerFn(unfixFixedExpense);
  const remove = useServerFn(deleteExtra);
  const qc = useQueryClient();

  const { data: all = [] } = useQuery({
    queryKey: ["extras", unitId],
    queryFn: () => fetchExtras({ data: { unitId } }),
    staleTime: 10_000,
  });

  const fixas = all.filter((e) => e.kind === "fixa" && e.unit_id === unitId);

  // Linhas de saída que aceitam valor fixo: os grupos de despesa (sem `caixa`), sem as linhas
  // `calculada` (juros e principal do cronograma não se digitam).
  const expenseGroups: DreGroup[] = GRUPOS_DESPESA.map((g) => ({ ...g, rows: g.rows.filter((r) => !r.calculada) }));
  const rowNameOf = (rowId: string): string => {
    for (const g of expenseGroups) {
      const r = g.rows.find((rr) => rr.id === rowId);
      if (r) return r.name;
    }
    return rowId;
  };

  // Group segments by row_id
  const grouped = new Map<string, Extra[]>();
  for (const e of fixas) {
    const list = grouped.get(e.row_id) ?? [];
    list.push(e);
    grouped.set(e.row_id, list);
  }
  for (const [k, list] of grouped)
    grouped.set(k, list.sort((a, b) => (a.start_year * 12 + a.start_month) - (b.start_year * 12 + b.start_month)));

  const now = new Date();
  const currentY = now.getFullYear();
  const currentM = now.getMonth();

  const totalMensalAtivo = Array.from(grouped.values()).reduce((acc, list) => {
    const vig = list.find((e) => e.end_year == null || e.end_month == null) ?? list[list.length - 1];
    if (!vig) return acc;
    return isActiveInMonth(vig, currentY, currentM) ? acc + Number(vig.monthly_value) : acc;
  }, 0);

  const [editing, setEditing] = useState<FixaFormState | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [q, setQ] = useState("");

  const saveMut = useMutation({
    mutationFn: (payload: { rowId: string; label: string; value: number; year: number; month: number }) =>
      setFixed({ data: { unitId, ...payload } }),
    onSuccess: () => {
      toast.success("Despesa fixa salva");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      qc.invalidateQueries({ queryKey: ["entries"] });
      setEditing(null);
      setShowForm(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao salvar"),
  });

  const unfixMut = useMutation({
    mutationFn: (rowId: string) => unfix({ data: { unitId, rowId, year: currentY, month: currentM } }),
    onSuccess: () => {
      toast.success("Desafixado");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      qc.invalidateQueries({ queryKey: ["entries"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao desafixar"),
  });

  const delAllMut = useMutation({
    mutationFn: async (rowId: string) => {
      const list = grouped.get(rowId) ?? [];
      for (const s of list) await remove({ data: { id: s.id } });
    },
    onSuccess: () => {
      toast.success("Registros removidos");
      qc.invalidateQueries({ queryKey: ["extras"] });
      qc.invalidateQueries({ queryKey: ["yearEntries"] });
      qc.invalidateQueries({ queryKey: ["entries"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao excluir"),
  });

  function openNew() {
    const firstRow = expenseGroups[0]?.rows[0];
    setEditing({
      mode: "new",
      rowId: firstRow?.id ?? "",
      rowName: firstRow?.name ?? "",
      value: 0,
      month: currentM,
      year: currentY,
    });
    setShowForm(true);
  }

  function openEdit(rowId: string) {
    const list = grouped.get(rowId) ?? [];
    const vig = list.find((e) => e.end_year == null || e.end_month == null) ?? list[list.length - 1];
    setEditing({
      mode: "edit",
      rowId,
      rowName: rowNameOf(rowId),
      value: Number(vig?.monthly_value ?? 0),
      month: currentM,
      year: currentY,
    });
    setShowForm(true);
  }

  const groupedArr = Array.from(grouped.entries());
  const term = normalizeStr(q.trim());
  const filtered = groupedArr.filter(([rowId]) => !term || normalizeStr(rowNameOf(rowId)).includes(term));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-display text-base font-semibold">Outras despesas fixas · {unitName}</h3>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-muted-foreground">
            {groupedArr.length} {groupedArr.length === 1 ? "linha" : "linhas"} · total mensal:{" "}
            <span className="font-mono text-foreground">{fmtBRL(totalMensalAtivo)}</span>
          </div>
          {canEdit && !showForm && (
            <button
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-3.5" /> Nova despesa fixa
            </button>
          )}
        </div>
      </div>

      {showForm && editing && canEdit && (
        <FixaForm
          state={editing}
          expenseGroups={expenseGroups}
          onChange={setEditing}
          onCancel={() => { setEditing(null); setShowForm(false); }}
          onSave={() => {
            if (!editing.rowId) { toast.error("Selecione a linha do DRE"); return; }
            if (editing.value < 0) { toast.error("Valor inválido"); return; }
            const rowName = editing.mode === "edit" ? editing.rowName : rowNameOf(editing.rowId);
            saveMut.mutate({
              rowId: editing.rowId,
              label: rowName,
              value: editing.value,
              year: editing.year,
              month: editing.month,
            });
          }}
          saving={saveMut.isPending}
        />
      )}

      {groupedArr.length > 0 && (
        <div className="relative">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar item…"
            className="w-full bg-card border border-border rounded-lg pl-9 pr-9 py-2 text-sm outline-none focus:border-foreground/40" />
          {q && (<button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Limpar busca"><X className="size-4" /></button>)}
        </div>
      )}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
          Cadastradas
        </div>
        {groupedArr.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhuma despesa fixa cadastrada.</div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhuma despesa fixa encontrada.</div>
        ) : filtered.map(([rowId, list]) => {
          const rowName = rowNameOf(rowId);
          const vig = list.find((e) => e.end_year == null || e.end_month == null) ?? list[list.length - 1];
          const history = list.filter((s) => s !== vig);
          return (
            <div key={rowId} className="px-4 py-3 border-b border-border/30 hover:bg-accent/30">
              <div className="grid grid-cols-[1fr_auto_auto] gap-3 items-center">
                <div className="min-w-0">
                  <div className="font-medium truncate">{rowName}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    desde {MONTHS_FULL[vig.start_month]}/{vig.start_year}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm">{fmtBRL(Number(vig.monthly_value))}</div>
                  <div className="text-[11px] text-muted-foreground">mensal</div>
                </div>
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => openEdit(rowId)}
                    disabled={!canEdit}
                    title="Editar valor"
                    className="p-1.5 rounded hover:bg-accent disabled:opacity-30"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Desafixar "${rowName}" a partir de ${MONTHS_FULL[currentM]}/${currentY}? Os meses anteriores são mantidos.`))
                        unfixMut.mutate(rowId);
                    }}
                    disabled={!canEdit}
                    title="Desafixar"
                    className="p-1.5 rounded hover:bg-accent text-warning disabled:opacity-30"
                  >
                    <X className="size-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`ATENÇÃO: excluir TODOS os segmentos de "${rowName}" (${list.length}). Isso mexe no passado. Continuar?`))
                        delAllMut.mutate(rowId);
                    }}
                    disabled={!canEdit}
                    title="Excluir tudo (mexe no passado)"
                    className="p-1.5 rounded hover:bg-accent text-warning disabled:opacity-30"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
              {history.length > 0 && (
                <div className="mt-2 pl-2 border-l border-border/60 space-y-0.5">
                  {history.map((s) => {
                    const endLabel = s.end_year != null && s.end_month != null
                      ? `${MONTHS_FULL[s.end_month].slice(0, 3)}/${s.end_year}`
                      : "—";
                    return (
                      <div key={s.id} className="text-[11px] text-muted-foreground">
                        <span className="font-mono text-foreground/80">{fmtBRL(Number(s.monthly_value))}</span>
                        {" · "}{MONTHS_FULL[s.start_month].slice(0, 3)}/{s.start_year} – {endLabel}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FixaForm({
  state, expenseGroups, onChange, onCancel, onSave, saving,
}: {
  state: FixaFormState;
  expenseGroups: readonly DreGroup[];
  onChange: (s: FixaFormState) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const years: number[] = [];
  const currentY = new Date().getFullYear();
  for (let y = 2023; y <= currentY; y++) years.push(y);

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-display text-sm font-semibold">
          {state.mode === "edit" ? `Editar valor — ${state.rowName}` : "Nova despesa fixa"}
        </h4>
        <button onClick={onCancel} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
      </div>

      {state.mode === "new" ? (
        <Field label="Linha do DRE">
          <NativeSelect
            value={state.rowId}
            onChange={(e) => onChange({ ...state, rowId: e.target.value })}
          >
            {expenseGroups.map((g) => (
              <optgroup key={g.id} label={g.label}>
                {g.rows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </optgroup>
            ))}
          </NativeSelect>
        </Field>
      ) : (
        <Field label="Linha do DRE">
          <div className="w-full bg-surface/60 border border-border rounded-md px-3 py-2 text-sm text-muted-foreground">
            {state.rowName}
          </div>
        </Field>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="Valor mensal (R$)">
          <MoneyInput value={state.value} onCommit={(v) => onChange({ ...state, value: v })} />
        </Field>
        <Field label="Vigente a partir de — mês">
          <NativeSelect value={state.month} onChange={(e) => onChange({ ...state, month: Number(e.target.value) })}>
            {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Ano">
          <NativeSelect value={state.year} onChange={(e) => onChange({ ...state, year: Number(e.target.value) })}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <p className="text-[11px] text-muted-foreground">Vale a partir deste mês; meses anteriores não mudam.</p>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
        <button type="button" onClick={onCancel} className="px-3 py-2 rounded-md text-sm border border-border hover:border-foreground/40">Cancelar</button>
        <button type="button" onClick={onSave} disabled={saving}
          className="px-3 py-2 rounded-md text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {saving ? "..." : "Salvar"}
        </button>
      </div>
    </div>
  );
}
