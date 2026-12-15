// Painel de financiamentos compartilhado entre a tela cheia (/contas/financiamentos)
// e a seção "Financiamentos" dentro de Cadastros. Uma implementação só.
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Building2, TrendingDown, Upload, Landmark } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ImportarContratoPdfDialog } from "@/components/finance/ImportarContratoPdfDialog";
import { AmortizarLoteDialog } from "@/components/finance/AmortizarLoteDialog";

import { usePeriod } from "@/components/app/PeriodContext";
import { useMyProfile } from "@/components/app/useMyProfile";
import { listUnits } from "@/lib/finance/entries.functions";
import { listFinanciamentos, getFinanciamento, resumoDivida } from "@/lib/finance/financiamentos.functions";
import { setMostrarNoPortal } from "@/lib/finance/dividaCongelada.functions";
import { ResumoDivida } from "@/components/finance/ResumoDivida";
import { SimuladorAmortizacao } from "@/components/finance/SimuladorAmortizacao";
import { fmtBRL, MONTHS_FULL } from "@/lib/finance/schema";
import { maskCnpj } from "@/lib/finance/cnpj";
import { custoEntradaTexto } from "@/lib/finance/custoEntrada";
import { cn } from "@/lib/utils";
import {
  FinanciamentoDetalhe,
  CadastroDialog,
  Campo,
  SEM_DOC,
  mono,
  N,
  pct,
  dt,
  nomeContrato,
} from "@/components/finance/FinanciamentoDetalhe";


export type PainelProps = {
  /** Cabeçalho grande da tela cheia. null = a seção que embute cuida do título. */
  titulo?: string | null;
  /** Cards de saldo/parcela/juros — visão de gestão, só na tela cheia. */
  kpis?: boolean;
  /** Rótulo do "voltar" dentro do detalhe. */
  voltarLabel?: string;
  /** Abre o diálogo de amortização em lote assim que montar (atalho vindo do DRE). */
  autoAmortizar?: boolean;
  /** Data de pagamento padrão quando aberto pelo atalho. */
  amortizarDataPadrao?: string;
  /** Chamado quando o diálogo aberto pelo atalho é fechado. */
  onAutoAmortizarDone?: () => void;
};

export function FinanciamentosPainel({ titulo = "Financiamentos", kpis = false, voltarLabel = "Financiamentos", autoAmortizar = false, amortizarDataPadrao, onAutoAmortizarDone }: PainelProps) {
  const period = usePeriod();
  const { data: profile } = useMyProfile();
  // Oficializar plano e registrar amortização são ações de gestão.
  const podeGerirPlano = profile?.role === "admin" || profile?.role === "manager";
  // Escrita no cadastro de contratos: admin e manager (canEdit do perfil).
  const podeEditar = profile?.canEdit === true;
  // O interruptor "Mostrar no portal" é de admin: muda só o que o investidor vê.
  const isAdmin = profile?.role === "admin";
  const [openId, setOpenId] = useState<string | null>(null);
  const [importando, setImportando] = useState(false);
  const [criando, setCriando] = useState(false);
  const [amortizandoLote, setAmortizandoLote] = useState(false);
  const [dataPadraoLote, setDataPadraoLote] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!autoAmortizar) return;
    setDataPadraoLote(amortizarDataPadrao);
    setAmortizandoLote(true);
  }, [autoAmortizar, amortizarDataPadrao]);




  const unitsFn = useServerFn(listUnits);
  const listFn = useServerFn(listFinanciamentos);

  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => unitsFn() });
  const unitId = period.unit === "ALL" ? null : (period.unit as string);

  const { data: contratos = [], isLoading } = useQuery({
    queryKey: ["financiamentos", unitId],
    queryFn: () => listFn({ data: { unitId } }),
  });

  const qc = useQueryClient();
  const portalFn = useServerFn(setMostrarNoPortal);
  const togglePortal = useMutation({
    mutationFn: (v: { id: string; mostrar: boolean }) => portalFn({ data: v }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["financiamentos"] }); },
  });

  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? id;

  const ativos = contratos.filter((c) => c.status === "ativo");

  const detFn = useServerFn(getFinanciamento);
  const { data: detalhes = [] } = useQuery({
    queryKey: ["financiamentos-parcelas-mes", ativos.map((c) => c.id).join(","), period.year, period.month],
    enabled: ativos.length > 0,
    queryFn: async () => Promise.all(ativos.map((c) => detFn({ data: { id: c.id } }))),
  });

  const mesRef = `${period.year}-${String(period.month + 1).padStart(2, "0")}`;

  const resumoFn = useServerFn(resumoDivida);
  const { data: resumoDividaData } = useQuery({
    queryKey: ["resumo-divida", unitId, period.year, period.month],
    queryFn: () => resumoFn({ data: { unitId, year: period.year, month: period.month } }),
  });


  const aberto = openId ? contratos.find((c) => c.id === openId) ?? null : null;

  if (aberto)
    return (
      <FinanciamentoDetalhe
        id={aberto.id}
        onBack={() => setOpenId(null)}
        unitName={unitName(aberto.unit_id)}
        mesRef={mesRef}
        voltarLabel={voltarLabel}
        units={units}
        unitId={aberto.unit_id}
      />
    );


  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {titulo === null ? (
          <span />
        ) : (
          <div>
            <h1 className="font-display text-2xl font-semibold">{titulo}</h1>
            <p className="text-sm text-muted-foreground">
              Contratos de crédito e cronograma de parcelas — {MONTHS_FULL[period.month]}/{period.year}.
            </p>
          </div>
        )}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            to="/contas/divida"
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
          >
            <Landmark className="size-3.5" /> Ver posição da dívida
          </Link>
          {/* Escrita: só admin/manager (canEdit). Quem não pode, não vê. */}
          {podeEditar && (
            <button
              onClick={() => setAmortizandoLote(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
            >
              <TrendingDown className="size-3.5" /> Amortizar
            </button>
          )}
          {podeEditar && (
            <button
              onClick={() => setImportando(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
            >
              <Upload className="size-3.5" /> Importar contrato (PDF)
            </button>
          )}
        </div>
      </div>


      {amortizandoLote && (
        <AmortizarLoteDialog
          unitId={unitId}
          dataInicial={dataPadraoLote}
          onClose={() => { setAmortizandoLote(false); setDataPadraoLote(undefined); onAutoAmortizarDone?.(); }}
        />
      )}


      {importando && (
        <ImportarContratoPdfDialog
          units={units}
          unitIdInicial={unitId}
          onClose={() => setImportando(false)}
          onImported={(id) => { setImportando(false); setOpenId(id); }}
        />
      )}

      {criando && (
        <CadastroDialog
          header={null}
          units={units}
          unitIdInicial={unitId}
          onClose={() => setCriando(false)}
          onCreated={(id) => { setCriando(false); setOpenId(id); }}
          onImportInstead={() => { setCriando(false); setImportando(true); }}
        />
      )}



      {resumoDividaData && (
        <ResumoDivida
          data={resumoDividaData}
          compact={!kpis}
          escopo={unitId ? unitName(unitId) : "rede (todas as unidades)"}
        />
      )}


      {isLoading ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : contratos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Nenhum contrato {unitId ? "nesta unidade" : "cadastrado"}. Os contratos vêm do
            “Documento Descritivo do Crédito” que o banco disponibiliza em PDF — é ele que traz o
            cronograma completo de parcelas.
          </p>
          {podeEditar && (
            <button
              onClick={() => setImportando(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              <Upload className="size-4" /> Importar contrato (PDF)
            </button>
          )}
          {podeEditar && (
            <div className="mt-3">
              <button
                onClick={() => setCriando(true)}
                className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                cadastrar sem documento
              </button>
            </div>
          )}
        </div>

      ) : (
        <div className="space-y-2">
          {contratos.map((c) => {
            const det = detalhes.find((d) => d.header.id === c.id);
            const pm = det?.parcelas.find((x) => String(x.vencimento).slice(0, 7) === mesRef) ?? null;
            const pagas = det?.parcelas.filter((x) => x.status === "paga").length ?? null;
            const outroTitular = c.titular.trim().toLowerCase() !== unitName(c.unit_id).trim().toLowerCase();
            return (
              <div key={c.id}>
              <button
                onClick={() => setOpenId(c.id)}
                className="w-full text-left rounded-xl border border-border bg-card p-4 hover:border-primary/50 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{nomeContrato(c)}</span>
                  {c.banco !== SEM_DOC && (
                    <span className="text-xs text-muted-foreground">{c.banco} · {c.nro_contrato}</span>
                  )}
                  {c.banco === SEM_DOC && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">sem documento do banco</span>
                  )}
                  {c.modalidade && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{c.modalidade}</span>
                  )}
                  {outroTitular && (
                    <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: "color-mix(in srgb, var(--warning) 12%, transparent)", color: "var(--warning)" }}>
                      <Building2 className="size-3" /> Titular ≠ unidade
                    </span>
                  )}
                  {c.status === "quitado" && (
                    <span className="rounded bg-positive/15 px-1.5 py-0.5 text-[10px] text-positive">Quitado</span>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground truncate">{c.titular}</div>
                {c.titular_cnpj && (
                  <div className={cn("text-[11px] text-muted-foreground/70", mono)}>{maskCnpj(c.titular_cnpj)}</div>
                )}
                <div className={cn("mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4", mono)}>
                  <Campo k="Taxa a.m." v={pct(c.taxa_am)} />
                  <Campo k="CET a.m." v={pct(c.cet_am)} />
                  <Campo k="Parcela" v={pm ? fmtBRL(N(pm.valor_parcela)) : "—"} />
                  <Campo k="Posição" v={pagas !== null ? `parcela ${Math.min(pagas + 1, c.prazo_meses)} de ${c.prazo_meses}` : `${c.prazo_meses} meses`} />
                  <Campo k="Saldo devedor" v={fmtBRL(N(c.saldo_devedor))} />
                  <Campo k="Crédito liberado" v={fmtBRL(N(c.valor_liberado))} />
                  <Campo k="Liberado em" v={dt(c.data_liberacao)} />
                  <Campo k="Último vencimento" v={dt(c.data_ultimo_vencimento)} />
                </div>
                {custoEntradaTexto(c) && (
                  <div className="mt-1.5 text-[11px] text-muted-foreground">{custoEntradaTexto(c)}</div>
                )}

              </button>
              {isAdmin && (
                <label className="mt-1 flex items-start gap-2 px-4 text-[11px] text-muted-foreground">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-3.5 accent-primary"
                    checked={c.mostrar_no_portal !== false}
                    onChange={(e) => togglePortal.mutate({ id: c.id, mostrar: e.target.checked })}
                  />
                  <span>
                    Mostrar no portal do investidor — muda só o que o investidor vê; não altera o DRE
                    nem o retrato do fechamento, que grava todos os contratos.
                  </span>
                </label>
              )}
              </div>
            );
          })}
        </div>
      )}

      <SimuladorAmortizacao unitId={unitId} podeDefinirPlano={podeGerirPlano} podeRegistrar={podeGerirPlano} />
    </div>

  );
}

