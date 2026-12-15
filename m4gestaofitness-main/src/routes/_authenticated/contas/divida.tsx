// Tela de dívida — mesma rota, conteúdo diferente por papel.
//
// - socio_investidor / viewer: só leitura (ResumoDivida + lista de contratos),
//   sempre da unidade dele, nunca consolidado da rede.
// - manager / admin: o mesmo, mais o simulador de amortização.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { usePeriod } from "@/components/app/PeriodContext";
import { useMyProfile } from "@/components/app/useMyProfile";
import { listUnits } from "@/lib/finance/entries.functions";
import { listFinanciamentos, getFinanciamento, resumoDivida, contratosCronogramaDesatualizado } from "@/lib/finance/financiamentos.functions";
import { ResumoDivida, type PlanoNaFaixa } from "@/components/finance/ResumoDivida";
import { FinanciamentoDetalhe } from "@/components/finance/FinanciamentoDetalhe";
import { PlanoVigenteCard } from "@/components/finance/PlanoVigenteCard";
import { usePlanoVigenteResumo, listaDoPlano } from "@/components/finance/usePlanoVigenteResumo";
import { descreverOrcamento } from "@/lib/finance/planoOrcamento";
import { SimuladorAmortizacao } from "@/components/finance/SimuladorAmortizacao";
import { HistoricoAmortizacoes } from "@/components/finance/HistoricoAmortizacoes";
import { fmtBRL } from "@/lib/finance/schema";
import { custoEntradaTexto } from "@/lib/finance/custoEntrada";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_authenticated/contas/divida")({
  head: () => ({
    meta: [
      { title: "Dívida — M4 Contas" },
      { name: "description", content: "Posição consolidada dos financiamentos da unidade: saldo devedor, juros e quitação." },
      { property: "og:title", content: "Dívida — M4 Contas" },
      { property: "og:description", content: "Posição consolidada dos financiamentos da unidade: saldo devedor, juros e quitação." },
    ],
  }),
  component: DividaPage,
});

const mono = "tabular-nums-mono";
const N = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);
const pct = (v: number | null | undefined, d = 2) =>
  typeof v === "number" && isFinite(v) ? `${v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d })}%` : "—";
const dt = (s: string | null | undefined) => {
  if (!s) return "—";
  const [y, m, d] = String(s).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
const nomeContrato = (c: { label?: string | null; nro_contrato: string }) =>
  c.label && c.label.trim() ? c.label.trim() : c.nro_contrato;

function Campo({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <span className="font-sans text-[10px] uppercase tracking-wide text-muted-foreground">{k} </span>
      <span className="text-foreground">{v}</span>
    </div>
  );
}

function DividaPage() {
  const period = usePeriod();
  const { data: profile } = useMyProfile();
  // Contrato aberto: o detalhe substitui a lista, com "voltar" para a Dívida.
  const [openId, setOpenId] = useState<string | null>(null);
  // Gestão (admin/manager) é quem oficializa o plano e registra amortização.
  // O sócio-investidor simula tudo, mas só na unidade dele.
  const podeGerir = profile?.role === "admin" || profile?.role === "manager";
  const podeSimular = podeGerir || profile?.role === "socio_investidor";

  const unitsFn = useServerFn(listUnits);
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => unitsFn() });

  // Leitura (sócio/investidor): nunca consolidado — cai na unidade do usuário.
  const selecionada = period.unit === "ALL" ? null : (period.unit as string);
  const unitId = podeGerir ? selecionada : (selecionada ?? units[0]?.id ?? null);
  const unitName = unitId ? (units.find((u) => u.id === unitId)?.name ?? unitId) : "Consolidado";

  // Trocar de unidade fecha qualquer detalhe aberto: o contrato visível muda,
  // e durante o refetch a lista fica vazia — limpar evita voltar "sem motivo".
  const [prevUnitId, setPrevUnitId] = useState<string | null>(unitId ?? null);
  useEffect(() => {
    if (unitId !== prevUnitId) {
      setOpenId(null);
      setPrevUnitId(unitId ?? null);
    }
  }, [unitId, prevUnitId]);

  const listFn = useServerFn(listFinanciamentos);
  const { data: contratos = [], isLoading } = useQuery({
    queryKey: ["financiamentos", unitId],
    queryFn: () => listFn({ data: { unitId } }),
  });
  const ativos = contratos.filter((c) => c.status === "ativo");

  const detFn = useServerFn(getFinanciamento);
  const { data: detalhes = [] } = useQuery({
    queryKey: ["financiamentos-parcelas-mes", ativos.map((c) => c.id).join(","), period.year, period.month],
    enabled: ativos.length > 0,
    queryFn: async () => Promise.all(ativos.map((c) => detFn({ data: { id: c.id } }))),
  });
  const mesRef = `${period.year}-${String(period.month + 1).padStart(2, "0")}`;

  const resumoFn = useServerFn(resumoDivida);
  const { data: resumo } = useQuery({
    queryKey: ["resumo-divida", unitId, period.year, period.month],
    queryFn: () => resumoFn({ data: { unitId, year: period.year, month: period.month } }),
  });

  // A tela de Dívida é sempre "hoje": saldo é instante, não período. O retrato
  // (`divida_congelada`) continua sendo gravado no fechamento, mas NÃO é lido aqui —
  // religá-lo trocaria o significado do número grande "SALDO DEVEDOR HOJE".

  const staleFn = useServerFn(contratosCronogramaDesatualizado);
  const { data: desatualizados = [] } = useQuery({
    queryKey: ["cronograma-desatualizado", unitId],
    enabled: podeGerir,
    queryFn: () => staleFn({ data: { unitId } }),
  });

  // O plano vigente muda os números da faixa do passado (falta pagar / total do
  // compromisso). Mesmo cálculo do cartão "Plano de quitação", logo abaixo.
  const { plano, res: planoRes } = usePlanoVigenteResumo(unitId);
  const planoFaixa: PlanoNaFaixa | null =
    plano && planoRes
      ? {
          faltaComPlano: planoRes.comAmort.totalPago,
          economia: planoRes.economia,
          antecipacaoMeses: planoRes.antecipacao,
          saidaMensal: planoRes.comAmort.saidaMedia,
          esforcoTexto: descreverOrcamento({
            modo: plano.modo,
            valorMensal: plano.valor_mensal,
            tetoMensal: plano.teto_mensal,
            faixas: listaDoPlano(plano.faixas),
            aportes: listaDoPlano(plano.aportes),
          }),
        }
      : null;



  const aberto = openId ? contratos.find((c) => c.id === openId) ?? null : null;
  if (aberto)
    return (
      <FinanciamentoDetalhe
        id={aberto.id}
        onBack={() => setOpenId(null)}
        unitName={units.find((u) => u.id === aberto.unit_id)?.name ?? aberto.unit_id}
        mesRef={mesRef}
        voltarLabel="Dívida"
        units={units}
        unitId={aberto.unit_id}
      />
    );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Dívida — {unitName}</h1>
        <p className="text-sm text-muted-foreground">
          Posição consolidada dos financiamentos da unidade. Os valores vêm dos contratos, não
          dependem do fechamento do mês.
        </p>
      </div>

      {resumo && (
        <ResumoDivida data={resumo} escopo={unitId ? unitName : "rede"} plano={planoFaixa} />
      )}

      <PlanoVigenteCard unitId={unitId} />

      <div className="space-y-2">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Contratos</div>
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Carregando…</div>
        ) : contratos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Nenhum contrato de financiamento {unitId ? "nesta unidade" : "cadastrado"}.
          </div>
        ) : (
          contratos.map((c) => {
            const det = detalhes.find((d) => d.header.id === c.id);
            const pm = det?.parcelas.find((x) => String(x.vencimento).slice(0, 7) === mesRef) ?? null;
            const pagas = det?.parcelas.filter((x) => x.status === "paga").length ?? null;
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                aria-label={`Abrir contrato ${nomeContrato(c)}`}
                onClick={() => setOpenId(c.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpenId(c.id);
                  }
                }}
                className="cursor-pointer rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{nomeContrato(c)}</span>
                  <span className="text-xs text-muted-foreground">{c.banco}</span>
                  {c.status === "quitado" && (
                    <span className="rounded bg-positive/15 px-1.5 py-0.5 text-[10px] text-positive">Quitado</span>
                  )}
                  {desatualizados.includes(c.id) && (
                    <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] text-warning">
                      Cronograma desatualizado
                    </span>
                  )}
                </div>
                {desatualizados.includes(c.id) && (
                  <p className="mt-1 text-[11px] text-warning">
                    Houve amortização depois da última importação. Baixe o cronograma novo no banco e
                    reimporte o PDF — até lá a projeção e o simulador usam saldos defasados.
                  </p>
                )}
                <div className={cn("mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4", mono)}>
                  <Campo k="Taxa a.m." v={pct(c.taxa_am)} />
                  <Campo k="Parcela" v={pm ? fmtBRL(N(pm.valor_parcela)) : "—"} />
                  <Campo
                    k="Posição"
                    v={pagas !== null ? `parcela ${Math.min(pagas + 1, c.prazo_meses)} de ${c.prazo_meses}` : `${c.prazo_meses} meses`}
                  />
                  <Campo k="Saldo devedor" v={fmtBRL(N(c.saldo_devedor))} />
                  <Campo k="Crédito liberado" v={fmtBRL(N(c.valor_liberado))} />
                  <Campo k="Liberado em" v={dt(c.data_liberacao)} />
                  <Campo k="Último vencimento" v={dt(c.data_ultimo_vencimento)} />
                </div>
                {custoEntradaTexto(c) && (
                  <div className="mt-1.5 text-[11px] text-muted-foreground">{custoEntradaTexto(c)}</div>
                )}

              </div>
            );
          })
        )}
      </div>

      {podeSimular && (
        <HistoricoAmortizacoes unitId={unitId} year={period.year} month={period.month} podeGerir={podeGerir} />
      )}

      {podeSimular && (
        <SimuladorAmortizacao
          unitId={unitId}
          unitName={unitName}
          podeDefinirPlano={podeGerir}
          podeRegistrar={podeGerir}
        />
      )}
    </div>
  );
}
