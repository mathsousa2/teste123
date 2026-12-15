// Simulador de amortização antecipada — bloco AUTOSSUFICIENTE.
//
// REGRA PRINCIPAL: este componente não lê `monthly_entries`, `extras` nem
// qualquer coisa do DRE. Ele depende só dos contratos e do cronograma de
// parcelas (`getSimulacaoFinanciamentos`), então funciona com o DRE vazio.
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { KpiCard } from "@/components/app/KpiCard";
import { useMyProfile } from "@/components/app/useMyProfile";
import { MoneyInput } from "@/components/app/MoneyInput";
import { getSimulacaoFinanciamentos } from "@/lib/finance/financiamentos.functions";
import {
  simularAmortizacao,
  aporteParaPrazo,
  sensibilidadeDePrazo,
  PRAZOS_SENSIBILIDADE,
  efeitoDosAportes,
  resumoQuitacao,
  ESTRATEGIAS,
  ESTRATEGIA_PADRAO,
  REINVESTIR_PADRAO,
  fraseReinvestimentoCenario,
  escolherEstrategiaPadrao,
  type OrdemAtaque,
  type ModoSim,
  type FaixaSim,
  type AporteSim,
} from "@/lib/finance/amortizacaoSim";
import { pontasDoTrade } from "@/lib/finance/pontasDoTrade";
import { descreverOrcamento, normalizarFaixas } from "@/lib/finance/planoOrcamento";

import { MONTHS, fmtBRL, fmtCompact } from "@/lib/finance/schema";
import { FaixaResultadoSim } from "@/components/finance/FaixaResultadoSim";
import {
  TOOLTIP_CONTENT_STYLE,
  TOOLTIP_ITEM_STYLE,
  TOOLTIP_LABEL_STYLE,
} from "@/lib/finance/chart-theme";
import { PlanoAmortizacao } from "@/components/finance/PlanoAmortizacao";
import { TabelaQuitacoes } from "@/components/finance/TabelaQuitacoes";
import { exportPlanoPdf } from "@/lib/finance/planoAmortizacaoPdf";
import { exportPlanoXlsx } from "@/lib/finance/planoAmortizacaoXlsx";
import { getPlanoVigente, definirPlanoVigente } from "@/lib/finance/planos.functions";
import { cn } from "@/lib/utils";

export const ORDENS_SIM: { key: OrdemAtaque; label: string }[] = ESTRATEGIAS.map((e) => ({
  key: e.value,
  label: e.label,
}));
export const ORDEM_LABEL_SIM: Record<OrdemAtaque, string> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, e.objetivo]),
) as Record<OrdemAtaque, string>;
export const ORDEM_AJUDA_SIM: Record<OrdemAtaque, string> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, e.frase]),
) as Record<OrdemAtaque, string>;
/** Modo da TELA: os três do motor + a conta inversa ("quitar até"). */
type ModoTela = ModoSim | "quitar_ate";
const MODOS: { key: ModoTela; label: string }[] = [
  { key: "valor_fixo", label: "Valor fixo" },
  { key: "teto_saida", label: "Teto de saída" },
  { key: "escalonado", label: "Escalonado" },
  { key: "quitar_ate", label: "Quitar até…" },
];

/** `YYYY-MM` <-> {year, month 0-indexed} para os <input type="month"> das faixas. */
const toMesInput = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, "0")}`;
const fromMesInput = (v: string) => {
  const [y, m] = v.split("-").map(Number);
  return { year: y, month: (m || 1) - 1 };
};
const jsonParaLista = (v: unknown): { year: number; month: number; valor: number }[] =>
  Array.isArray(v)
    ? v
        .map((x) => x as Record<string, unknown>)
        .filter(
          (x) => x && Number.isFinite(Number(x["year"])) && Number.isFinite(Number(x["month"])),
        )
        .map((x) => ({
          year: Number(x["year"]),
          month: Number(x["month"]),
          valor: Number(x["valor"]) || 0,
        }))
    : [];

function mesLabel(y: number | null, m: number | null) {
  if (y === null || m === null) return "—";
  return `${MONTHS[m]}/${y}`;
}

/** Duração em meses do mês base (inclusive) até o mês de quitação (inclusive). */
function duracaoMeses(y: number | null, m: number | null, baseYear: number, baseMonth: number) {
  if (y === null || m === null) return null;
  return y * 12 + m - (baseYear * 12 + baseMonth) + 1;
}
function mesesTxt(n: number | null) {
  if (n === null) return "—";
  return `${n} ${n === 1 ? "mês" : "meses"}`;
}

export function SimuladorAmortizacao({
  unitId,
  unitName,
  podeDefinirPlano = false,
  podeRegistrar = true,
}: {
  unitId: string | null;
  unitName?: string;
  /** Só manager/admin oficializam o plano vigente. */
  podeDefinirPlano?: boolean;
  /** Só manager/admin registram a amortização no banco. */
  podeRegistrar?: boolean;
}) {
  const qc = useQueryClient();
  // Sócio-investidor não planeja: some o FORMULÁRIO de aporte pontual, nunca a
  // informação — os aportes já lançados seguem à vista, em leitura.
  const { data: perfil } = useMyProfile();
  const somenteLeituraAportes = perfil?.role === "socio_investidor";

  const fetchSimData = useServerFn(getSimulacaoFinanciamentos);
  const planoFn = useServerFn(getPlanoVigente);
  const definirFn = useServerFn(definirPlanoVigente);
  const [confirmar, setConfirmar] = useState(false);
  const [exportando, setExportando] = useState<null | "pdf" | "xlsx">(null);

  const [modo, setModo] = useState<ModoTela>("valor_fixo");
  const [amortMensal, setAmortMensal] = useState(0);
  const [tetoMensal, setTetoMensal] = useState(0);
  const [ordem, setOrdem] = useState<OrdemAtaque>(ESTRATEGIA_PADRAO);
  // enquanto ninguém escolher um critério (nem plano vigente), o padrão é dinâmico:
  // roda os quatro e fica com o que quita no menor prazo; empate → menor saída total.
  const criterioTocado = useRef(false);
  const [empatePadrao, setEmpatePadrao] = useState(false);
  const [reinvestir, setReinvestir] = useState<boolean>(REINVESTIR_PADRAO);
  // Decisão SEPARADA: o título resgatado é montante caindo de uma vez, que os
  // sócios podem querer distribuir em vez de reinvestir.
  const [reinvestirCapitalizacao, setReinvestirCapitalizacao] =
    useState<boolean>(REINVESTIR_PADRAO);

  const baseYear = new Date().getFullYear();
  const baseMonth = new Date().getMonth();

  // Conta inversa: prazo alvo em meses (o <input type="month"> escreve o mesmo estado).
  const [alvoMeses, setAlvoMeses] = useState(24);

  const [faixas, setFaixas] = useState<FaixaSim[]>([
    { year: baseYear, month: baseMonth, valor: 0 },
  ]);
  const [aportes, setAportes] = useState<AporteSim[]>([]);
  // rascunho do bloco "Vou aportar" (valor + mês antes de acrescentar à lista)
  const [novoAporte, setNovoAporte] = useState(0);
  const [novoAporteMes, setNovoAporteMes] = useState(toMesInput(baseYear, baseMonth));

  const { data: plano } = useQuery({
    queryKey: ["plano-vigente", unitId],
    queryFn: () => planoFn({ data: { unitId } }),
  });

  const { data: simData, isLoading } = useQuery({
    queryKey: ["simFinanciamentos", unitId],
    queryFn: () => fetchSimData({ data: { unitId } }),
    staleTime: 60_000,
  });

  // Ao abrir a tela, os controles já vêm com o plano vigente da unidade.
  const preenchido = useRef<string | null>(null);
  useEffect(() => {
    if (!plano || preenchido.current === plano.id) return;
    preenchido.current = plano.id;
    setModo(
      plano.modo === "teto_saida"
        ? "teto_saida"
        : plano.modo === "escalonado"
          ? "escalonado"
          : "valor_fixo",
    );
    setAmortMensal(plano.valor_mensal);
    setTetoMensal(plano.teto_mensal);
    criterioTocado.current = true;
    setOrdem(plano.estrategia as OrdemAtaque);
    setReinvestir(plano.reinvestir);
    setReinvestirCapitalizacao(plano.reinvestir_capitalizacao ?? plano.reinvestir);
    const fx = jsonParaLista(plano.faixas);
    setFaixas(fx.length ? fx : [{ year: baseYear, month: baseMonth, valor: plano.valor_mensal }]);
    setAportes(jsonParaLista(plano.aportes));
  }, [plano, baseYear, baseMonth]);

  // Existe título retido no escopo? Sem isso, o segundo interruptor não aparece.
  const temCapitalizacao = useMemo(
    () => (simData?.contratos ?? []).some((c) => (c.capitalizacao ?? 0) > 0),
    [simData],
  );

  // A primeira faixa começa obrigatoriamente no mês base da simulação.
  const faixasEfetivas = useMemo<FaixaSim[]>(() => {
    const fs = normalizarFaixas(faixas);
    if (!fs.length) return [{ year: baseYear, month: baseMonth, valor: 0 }];
    return [{ ...fs[0], year: baseYear, month: baseMonth }, ...fs.slice(1)];
  }, [faixas, baseYear, baseMonth]);
  const aportesEfetivos = useMemo(
    () => normalizarFaixas(aportes).filter((a) => a.valor > 0),
    [aportes],
  );

  const definirM = useMutation({
    mutationFn: () =>
      definirFn({
        data: {
          unitId: unitId!,
          modo: modoMotor,
          valorMensal:
            modoMotor === "escalonado" ? (faixasEfetivas[0]?.valor ?? 0) : valorMensalEfetivo,
          tetoMensal,
          faixas: modoMotor === "escalonado" ? faixasEfetivas : [],
          aportes: aportesEfetivos,
          estrategia: ordem,
          reinvestir: modoMotor === "teto_saida" ? false : reinvestir,
          reinvestirCapitalizacao,
        },
      }),
    onSuccess: () => {
      toast.success("Plano vigente atualizado.");
      setConfirmar(false);
      qc.invalidateQueries({ queryKey: ["plano-vigente", unitId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao definir o plano"),
  });

  const totalAportes = aportesEfetivos.reduce((s, a) => s + a.valor, 0);

  // --- Conta inversa: o valor mensal deixa de ser entrada e vira resposta. ---
  const inversa = useMemo(() => {
    if (modo !== "quitar_ate" || !simData?.parcelas.length) return null;
    return aporteParaPrazo({
      contratos: simData.contratos,
      parcelas: simData.parcelas,
      baseYear,
      baseMonth,
      alvo: { meses: Math.max(1, Math.round(alvoMeses)) },
      estrategia: ordem,
      reinvestir,
      reinvestirCapitalizacao,
      aportes: aportesEfetivos,
    });
  }, [
    modo,
    simData,
    baseYear,
    baseMonth,
    alvoMeses,
    ordem,
    reinvestir,
    reinvestirCapitalizacao,
    aportesEfetivos,
  ]);

  const sensibilidade = useMemo(() => {
    if (modo !== "quitar_ate" || !simData?.parcelas.length) return [];
    const prazos = [...new Set([...PRAZOS_SENSIBILIDADE, Math.max(1, Math.round(alvoMeses))])].sort(
      (a, b) => a - b,
    );
    return sensibilidadeDePrazo(
      {
        contratos: simData.contratos,
        parcelas: simData.parcelas,
        baseYear,
        baseMonth,
        estrategia: ordem,
        reinvestir,
        reinvestirCapitalizacao,
        aportes: aportesEfetivos,
      },
      prazos,
    );
  }, [
    modo,
    simData,
    baseYear,
    baseMonth,
    alvoMeses,
    ordem,
    reinvestir,
    reinvestirCapitalizacao,
    aportesEfetivos,
  ]);

  // Modo que o motor entende + valor mensal efetivo (na conta inversa, o achado).
  const modoMotor: ModoSim = modo === "quitar_ate" ? "valor_fixo" : modo;
  const valorMensalEfetivo =
    modo === "quitar_ate"
      ? inversa && (inversa.status === "ok" || inversa.status === "ja_quita")
        ? inversa.valorMensal
        : 0
      : amortMensal;

  const orcamento =
    modo === "teto_saida"
      ? tetoMensal
      : modo === "escalonado"
        ? (faixasEfetivas[0]?.valor ?? 0) + totalAportes
        : valorMensalEfetivo + totalAportes;
  const simAtiva = orcamento > 0 && !!simData?.parcelas.length;

  const cfgOrcamento = {
    modo: modoMotor,
    valorMensal: valorMensalEfetivo,
    tetoMensal,
    faixas: faixasEfetivas,
    aportes: aportesEfetivos,
  };
  const frase = descreverOrcamento(cfgOrcamento);

  // OS QUATRO CRITÉRIOS rodados de uma vez: serve para o padrão dinâmico e para
  // as DUAS PONTAS do trade (terminar antes × gastar menos).
  const escolhaPadrao = useMemo(() => {
    if (!simData?.parcelas.length || orcamento <= 0) return null;
    return escolherEstrategiaPadrao({
      contratos: simData.contratos,
      parcelas: simData.parcelas.map((p) => ({ ...p })),
      baseYear,
      baseMonth,
      reinvestir,
      reinvestirCapitalizacao,
      modo: modoMotor,
      valorMensal: valorMensalEfetivo,
      tetoMensal,
      faixas: modoMotor === "escalonado" ? faixasEfetivas : [],
      aportes: aportesEfetivos,
    });
  }, [
    simData,
    baseYear,
    baseMonth,
    reinvestir,
    reinvestirCapitalizacao,
    modoMotor,
    valorMensalEfetivo,
    tetoMensal,
    faixasEfetivas,
    aportesEfetivos,
    orcamento,
  ]);

  // As duas pontas — a escolha volta para o dono. Sem conflito, uma só.
  const trade = useMemo(
    () => (escolhaPadrao ? pontasDoTrade(escolhaPadrao) : null),
    [escolhaPadrao],
  );

  // PADRÃO DINÂMICO do critério (só enquanto o usuário não escolher um).
  useEffect(() => {
    if (criterioTocado.current || !escolhaPadrao) return;
    setEmpatePadrao(escolhaPadrao.empateNoPrazo);
    setOrdem(escolhaPadrao.ordem);
  }, [escolhaPadrao]);

  const sim = useMemo(() => {
    if (!simData?.parcelas.length) return null;
    const args = {
      contratos: simData.contratos,
      baseYear,
      baseMonth,
      ordem,
      reinvestir,
      reinvestirCapitalizacao,
    };
    const semAmort = simularAmortizacao({
      ...args,
      parcelas: simData.parcelas.map((p) => ({ ...p })),
      valorMensal: 0,
      ordem: ESTRATEGIA_PADRAO,
      reinvestir: false,
      reinvestirCapitalizacao: false,
    });
    const comAmort =
      orcamento > 0
        ? simularAmortizacao({
            ...args,
            parcelas: simData.parcelas.map((p) => ({ ...p })),
            modo: modoMotor,
            valorMensal: valorMensalEfetivo,
            tetoMensal,
            faixas: modoMotor === "escalonado" ? faixasEfetivas : [],
            aportes: aportesEfetivos,
          })
        : null;
    return { semAmort, comAmort };
  }, [
    simData,
    baseYear,
    baseMonth,
    ordem,
    reinvestir,
    reinvestirCapitalizacao,
    modoMotor,
    valorMensalEfetivo,
    tetoMensal,
    orcamento,
    faixasEfetivas,
    aportesEfetivos,
  ]);

  // O que os aportes pontuais mudam DENTRO do cenário atual: mesma simulação,
  // com e sem eles (motor: `efeitoDosAportes`). Nada de matemática nova aqui.
  const efeitoAportes = useMemo(() => {
    if (!simData?.parcelas.length || !aportesEfetivos.length || orcamento <= 0) return null;
    return efeitoDosAportes({
      contratos: simData.contratos,
      parcelas: simData.parcelas,
      baseYear,
      baseMonth,
      ordem,
      reinvestir,
      reinvestirCapitalizacao,
      modo: modoMotor,
      valorMensal: valorMensalEfetivo,
      tetoMensal,
      faixas: modoMotor === "escalonado" ? faixasEfetivas : [],
      aportes: aportesEfetivos,
    });
  }, [
    simData,
    aportesEfetivos,
    orcamento,
    baseYear,
    baseMonth,
    ordem,
    reinvestir,
    reinvestirCapitalizacao,
    modoMotor,
    valorMensalEfetivo,
    tetoMensal,
    faixasEfetivas,
  ]);

  const dividaChart = useMemo(() => {
    if (!sim?.comAmort) return [];
    const semMap = new Map(sim.semAmort.meses.map((m) => [`${m.year}-${m.month}`, m.saldoDevedor]));
    const comMap = new Map(sim.comAmort.meses.map((m) => [`${m.year}-${m.month}`, m.saldoDevedor]));
    const keys = [
      ...new Set([...sim.semAmort.meses, ...sim.comAmort.meses].map((m) => `${m.year}-${m.month}`)),
    ];
    keys.sort((a, b) => {
      const [ay, am] = a.split("-").map(Number);
      const [by, bm] = b.split("-").map(Number);
      return ay * 12 + am - (by * 12 + bm);
    });
    return keys.map((k) => {
      const [y, m] = k.split("-").map(Number);
      return {
        label: `${MONTHS[m]}/${String(y).slice(2)}`,
        "Sem amortizar": semMap.get(k) ?? 0,
        "Com amortização": comMap.get(k) ?? 0,
      };
    });
  }, [sim]);

  // Quitação prevista pelo plano vigente — usada só para mostrar o que muda.
  const simPlano = useMemo(() => {
    if (!plano || !simData?.parcelas.length) return null;
    const fxPlano = jsonParaLista(plano.faixas);
    const apPlano = jsonParaLista(plano.aportes);
    const orcamentoPlano =
      plano.modo === "teto_saida"
        ? plano.teto_mensal
        : plano.modo === "escalonado"
          ? (fxPlano[0]?.valor ?? 0) + apPlano.reduce((s, a) => s + a.valor, 0)
          : plano.valor_mensal + apPlano.reduce((s, a) => s + a.valor, 0);
    if (orcamentoPlano <= 0) return null;
    return simularAmortizacao({
      contratos: simData.contratos,
      parcelas: simData.parcelas.map((p) => ({ ...p })),
      baseYear,
      baseMonth,
      ordem: plano.estrategia as OrdemAtaque,
      reinvestir: plano.reinvestir,
      reinvestirCapitalizacao: plano.reinvestir_capitalizacao,
      modo: plano.modo,
      valorMensal: plano.valor_mensal,
      tetoMensal: plano.teto_mensal,
      faixas: plano.modo === "escalonado" ? fxPlano : [],
      aportes: apPlano,
    });
  }, [plano, simData, baseYear, baseMonth]);

  // O resumo que o PDF do plano mostra ao sócio/investidor: capitalização,
  // economia líquida e a escada de liberação de caixa. Nada é recalculado aqui.
  const resumoParaExport = useMemo(() => {
    if (!sim?.comAmort || !simData?.parcelas.length) return null;
    return resumoQuitacao({
      base: sim.semAmort,
      com: sim.comAmort,
      aporteMensal: valorMensalEfetivo,
      contratos: simData.contratos,
      parcelas: simData.parcelas,
      baseYear,
      baseMonth,
    });
  }, [sim, simData, valorMensalEfetivo, baseYear, baseMonth]);

  const parametrosExport = useMemo(
    () => [
      frase.charAt(0).toUpperCase() + frase.slice(1),
      fraseReinvestimentoCenario(
        modo !== "teto_saida" && reinvestir,
        reinvestirCapitalizacao && temCapitalizacao,
      ),
    ],
    [frase, modo, reinvestir, reinvestirCapitalizacao, temCapitalizacao],
  );

  // O export sempre reflete o cenário que está na tela — nada é recalculado.
  const exportar = async (formato: "pdf" | "xlsx") => {
    if (exportando || !sim?.comAmort) return;
    setExportando(formato);
    try {
      const comum = {
        unidade: unitName ?? "Consolidado",
        criterioLabel: ORDEM_LABEL_SIM[ordem],
        parametros: parametrosExport,
        sim: sim.comAmort,
        semAmort: sim.semAmort,
      };
      if (formato === "pdf") {
        await exportPlanoPdf({
          ...comum,
          ordem,
          resumo: resumoParaExport,
          reinvestirCapitalizacao: reinvestirCapitalizacao && temCapitalizacao,
        });
      } else {
        await exportPlanoXlsx(comum);
      }
    } catch (e) {
      console.error(e);
      toast.error(
        formato === "pdf"
          ? "Não consegui gerar o PDF do plano."
          : "Não consegui gerar a planilha do plano.",
        { description: e instanceof Error ? e.message : "Tente de novo em alguns segundos." },
      );
    } finally {
      setExportando(null);
    }
  };

  return (
    <div id="simulador-amortizacao" className="space-y-4 scroll-mt-24">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold">Simulador de amortização</h3>
            <p className="text-xs text-muted-foreground">
              Cálculo baseado apenas nos contratos e no cronograma de parcelas. Independe do
              faturamento e do resultado das unidades.
            </p>
          </div>
          {/* EXPORTS DO PLANO INTEIRO — moram aqui, junto do critério e do aporte. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={!!exportando || !sim?.comAmort}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-60"
            >
              {exportando ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              {exportando ? "Gerando…" : "Exportar"}
              <ChevronDown className="size-3.5 opacity-60" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void exportar("pdf")} className="gap-2 text-xs">
                <FileText className="size-3.5" /> Plano completo (PDF)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void exportar("xlsx")} className="gap-2 text-xs">
                <FileSpreadsheet className="size-3.5" /> Plano completo (Excel)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
              Modo
            </div>
            <div className="inline-flex rounded-md border border-border overflow-hidden">
              {MODOS.map((o, i) => (
                <button
                  key={o.key}
                  onClick={() => {
                    setModo(o.key);
                    // Para um prazo alvo, "quitar mais rápido" é o critério que exige o menor aporte.
                    if (o.key === "quitar_ate") setOrdem("mais_distante");
                  }}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium transition-colors",
                    i > 0 && "border-l border-border",
                    modo === o.key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          {modo === "quitar_ate" && (
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                Quitar até
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={toMesInput(
                    Math.floor(
                      (baseYear * 12 + baseMonth + Math.max(1, Math.round(alvoMeses)) - 1) / 12,
                    ),
                    (baseYear * 12 + baseMonth + Math.max(1, Math.round(alvoMeses)) - 1) % 12,
                  )}
                  onChange={(e) => {
                    const { year, month } = fromMesInput(e.target.value);
                    if (!Number.isFinite(year)) return;
                    setAlvoMeses(year * 12 + month - (baseYear * 12 + baseMonth) + 1);
                  }}
                  className="h-9 rounded-md border border-border bg-background px-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={Math.max(1, Math.round(alvoMeses))}
                  onChange={(e) => setAlvoMeses(Number(e.target.value) || 1)}
                  className="h-9 w-[80px] rounded-md border border-border bg-background px-2 text-xs"
                />
                <span className="text-[11px] text-muted-foreground">meses</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                O simulador responde quanto amortizar por mês para fechar nesse prazo.
              </p>
            </div>
          )}
          {modo !== "escalonado" && modo !== "quitar_ate" && (
            <div className="w-[180px]">
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                {modo === "teto_saida" ? "Teto de saída/mês" : "Amortizar por mês"}
              </div>
              {modo === "teto_saida" ? (
                <MoneyInput value={tetoMensal} onCommit={setTetoMensal} />
              ) : (
                <MoneyInput value={amortMensal} onCommit={setAmortMensal} />
              )}
              <p className="text-[10px] text-muted-foreground mt-1">
                {modo === "teto_saida"
                  ? "Parcelas + amortização somam no máximo este valor."
                  : "Valor extra amortizado todo mês."}
              </p>
            </div>
          )}
          <div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
              Critério de ataque
            </div>
            <div className="inline-flex flex-wrap rounded-md border border-border overflow-hidden">
              {ORDENS_SIM.map((o, i) => (
                <button
                  key={o.key}
                  onClick={() => {
                    criterioTocado.current = true;
                    setOrdem(o.key);
                    setEmpatePadrao(false);
                  }}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium transition-colors",
                    i > 0 && "border-l border-border",
                    ordem === o.key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 max-w-[420px]">
              {ORDEM_AJUDA_SIM[ordem]}
            </p>
          </div>
          <label
            className={cn(
              "flex items-center gap-2 text-xs text-muted-foreground pb-1.5 cursor-pointer",
              modo === "teto_saida" && "opacity-40 pointer-events-none",
            )}
          >
            <input
              type="checkbox"
              disabled={modo === "teto_saida"}
              checked={reinvestir}
              onChange={(e) => setReinvestir(e.target.checked)}
              className="size-3.5 accent-[var(--primary)]"
            />
            Reinvestir as parcelas liberadas
          </label>
          {/* Só aparece quando existe título retido no escopo: controle que não
              faz nada é ruído. */}
          {temCapitalizacao && (
            <label
              className={cn(
                "flex items-center gap-2 text-xs text-muted-foreground pb-1.5 cursor-pointer",
                modo === "teto_saida" && "opacity-40 pointer-events-none",
              )}
              data-testid="sim-check-reinvestir-capitalizacao"
            >
              <input
                type="checkbox"
                disabled={modo === "teto_saida"}
                checked={reinvestirCapitalizacao}
                onChange={(e) => setReinvestirCapitalizacao(e.target.checked)}
                className="size-3.5 accent-[var(--primary)]"
              />
              Reinvestir a capitalização resgatada
            </label>
          )}
        </div>

        {/* AS DUAS PONTAS — só quando há conflito de verdade (limiar em
            pontasDoTrade). Nenhuma vem pré-selecionada nem "recomendada":
            são duas respostas certas para perguntas diferentes. */}
        {trade?.conflito && trade.maisBarato && (
          <div className="mt-4 rounded-lg border border-border p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { titulo: "Terminar antes", p: trade.maisRapido },
                { titulo: "Gastar menos", p: trade.maisBarato },
              ].map(({ titulo, p }) => (
                <button
                  key={titulo}
                  onClick={() => {
                    criterioTocado.current = true;
                    setOrdem(p.ordem);
                    setEmpatePadrao(false);
                  }}
                  className={cn(
                    "rounded-md border border-border p-3 text-left transition-colors hover:bg-accent/40",
                    ordem === p.ordem && criterioTocado.current && "border-primary",
                  )}
                >
                  <div className="text-xs font-semibold">{titulo}</div>
                  <div className="mt-1 text-sm tabular-nums-mono">
                    {p.mesLabel} · saída {fmtBRL(Math.round(p.saidaLiquida))}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">{p.criterio}</div>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] italic text-muted-foreground">{trade.frasePreco}</p>
          </div>
        )}

        {modo === "escalonado" && (
          <div className="mt-4 rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold">Faixas de capacidade</div>
                <p className="text-[11px] text-muted-foreground">
                  Cada faixa vale a partir do mês informado, até a faixa seguinte. A primeira começa
                  no mês atual.
                </p>
              </div>
              <button
                onClick={() => {
                  const ult = faixasEfetivas[faixasEfetivas.length - 1];
                  const a = (ult ? ult.year * 12 + ult.month : baseYear * 12 + baseMonth) + 12;
                  setFaixas([...faixas, { year: Math.floor(a / 12), month: a % 12, valor: 0 }]);
                }}
                className="rounded-md border border-border px-2 py-1 text-[11px]"
              >
                Adicionar faixa
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {faixas.map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="month"
                    disabled={i === 0}
                    value={toMesInput(i === 0 ? baseYear : f.year, i === 0 ? baseMonth : f.month)}
                    onChange={(e) => {
                      const { year, month } = fromMesInput(e.target.value);
                      setFaixas(faixas.map((x, j) => (j === i ? { ...x, year, month } : x)));
                    }}
                    className="h-9 rounded-md border border-border bg-background px-2 text-xs disabled:opacity-50"
                  />
                  <div className="w-[160px]">
                    <MoneyInput
                      value={f.valor}
                      onCommit={(v) =>
                        setFaixas(faixas.map((x, j) => (j === i ? { ...x, valor: v } : x)))
                      }
                    />
                  </div>
                  {i > 0 && (
                    <button
                      onClick={() => setFaixas(faixas.filter((_, j) => j !== i))}
                      className="text-[11px] text-muted-foreground hover:text-destructive"
                    >
                      remover
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* APORTE DIRETO — "vou aportar R$X em <mês>", com o efeito ao lado.
            Vale nos quatro modos; é só simulação, não grava nada.

            SÓCIO-INVESTIDOR: o formulário some (planejamento não é papel dele),
            mas os aportes já lançados CONTINUAM à vista, em leitura. Sem isso o
            resultado não fecharia com o aporte mensal do cabeçalho e ele não
            teria como explicar a diferença. */}
        {(!somenteLeituraAportes || aportesEfetivos.length > 0) && (
          <div className="mt-4 rounded-lg border border-primary/40 bg-primary/[0.04] p-3">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <div className="text-xs font-semibold">
                  {somenteLeituraAportes ? "Aportes pontuais no cenário" : "Vou aportar"}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {somenteLeituraAportes
                    ? "Dinheiro que entra uma única vez naquele mês, além do aporte mensal. Já está embutido nos resultados abaixo."
                    : "Dinheiro que entra uma única vez naquele mês. Vale em qualquer modo do simulador e pode ter vários aportes."}
                </p>
                {!somenteLeituraAportes && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="w-[150px]">
                      <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                        Valor
                      </div>
                      <MoneyInput value={novoAporte} onCommit={setNovoAporte} />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
                        Mês
                      </div>
                      <input
                        type="month"
                        value={novoAporteMes}
                        onChange={(e) => setNovoAporteMes(e.target.value)}
                        className="h-9 rounded-md border border-border bg-background px-2 text-xs"
                      />
                    </div>
                    <button
                      disabled={!(novoAporte > 0)}
                      onClick={() => {
                        const { year, month } = fromMesInput(novoAporteMes);
                        if (!Number.isFinite(year)) return;
                        setAportes([...aportes, { year, month, valor: novoAporte }]);
                        setNovoAporte(0);
                      }}
                      className="h-9 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                    >
                      Acrescentar
                    </button>
                  </div>
                )}

                {somenteLeituraAportes
                  ? aportesEfetivos.length > 0 && (
                      <ul className="mt-3 space-y-1">
                        {aportesEfetivos.map((a, i) => (
                          <li
                            key={i}
                            className="flex items-center justify-between gap-3 text-sm"
                            data-testid="aporte-leitura"
                          >
                            <span className="text-muted-foreground">
                              {mesLabel(a.year, a.month)}
                            </span>
                            <span className="font-mono">{fmtBRL(a.valor)}</span>
                          </li>
                        ))}
                      </ul>
                    )
                  : aportes.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {aportes.map((a, i) => (
                          <div key={i} className="flex flex-wrap items-center gap-2">
                            <input
                              type="month"
                              value={toMesInput(a.year, a.month)}
                              onChange={(e) => {
                                const { year, month } = fromMesInput(e.target.value);
                                setAportes(
                                  aportes.map((x, j) => (j === i ? { ...x, year, month } : x)),
                                );
                              }}
                              className="h-9 rounded-md border border-border bg-background px-2 text-xs"
                            />
                            <div className="w-[150px]">
                              <MoneyInput
                                value={a.valor}
                                onCommit={(v) =>
                                  setAportes(
                                    aportes.map((x, j) => (j === i ? { ...x, valor: v } : x)),
                                  )
                                }
                              />
                            </div>
                            <button
                              onClick={() => setAportes(aportes.filter((_, j) => j !== i))}
                              className="text-[11px] text-muted-foreground hover:text-destructive"
                            >
                              remover
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                {!somenteLeituraAportes && (
                  <p className="mt-3 text-[11px] text-muted-foreground">
                    Isto é só simulação: nada é gravado. Para levar o resultado adiante, use os
                    botões de exportar do plano — os aportes vão no cabeçalho do cenário.
                  </p>
                )}
              </div>

              <div className="rounded-md border border-border bg-card p-3">
                <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  O que muda com esses aportes
                </div>
                {efeitoAportes ? (
                  <>
                    <div className="mt-1 font-display text-lg font-semibold">
                      Zera em {mesLabel(efeitoAportes.fimYear, efeitoAportes.fimMonth)}
                      <span className="text-sm font-normal text-muted-foreground">
                        {" "}
                        em vez de {mesLabel(efeitoAportes.fimSemYear, efeitoAportes.fimSemMonth)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {efeitoAportes.mesesAntes > 0 ? (
                        <>
                          <span className="text-foreground font-medium">
                            {mesesTxt(efeitoAportes.mesesAntes)}
                          </span>{" "}
                          antes
                          {" e "}
                        </>
                      ) : (
                        <>Mesmo mês de quitação, mas </>
                      )}
                      <span className="text-foreground font-medium">
                        {fmtBRL(efeitoAportes.economiaExtra)}
                      </span>{" "}
                      a mais de economia, com {fmtBRL(efeitoAportes.total)} aportados.
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {aportesEfetivos.length === 0
                      ? "Acrescente um aporte para ver em quanto a dívida zera antes e quanto se economiza a mais."
                      : "Informe também o orçamento mensal (ou um prazo alvo) para comparar os cenários."}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {podeDefinirPlano && unitId && (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3">
            <button
              disabled={orcamento <= 0}
              onClick={() => setConfirmar(true)}
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
            >
              Definir como plano vigente
            </button>
            <span className="text-[11px] text-muted-foreground">
              {plano
                ? `Plano vigente: ${descreverOrcamento({ modo: plano.modo, valorMensal: plano.valor_mensal, tetoMensal: plano.teto_mensal, faixas: jsonParaLista(plano.faixas), aportes: jsonParaLista(plano.aportes) })} (${ORDEM_LABEL_SIM[plano.estrategia as OrdemAtaque]}).`
                : "Ainda não há um plano de amortização definido para esta unidade."}
            </span>
          </div>
        )}
      </div>

      {confirmar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setConfirmar(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-card p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-display text-sm font-semibold">Definir como plano vigente</h4>
            <div className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
              {plano ? (
                <p>
                  O plano vigente era{" "}
                  <span className="text-foreground font-medium">
                    {descreverOrcamento({
                      modo: plano.modo,
                      valorMensal: plano.valor_mensal,
                      tetoMensal: plano.teto_mensal,
                      faixas: jsonParaLista(plano.faixas),
                      aportes: jsonParaLista(plano.aportes),
                    })}
                  </span>{" "}
                  com quitação em{" "}
                  <span className="text-foreground font-medium">
                    {mesLabel(simPlano?.fimYear ?? null, simPlano?.fimMonth ?? null)}
                  </span>
                  . O novo é <span className="text-foreground font-medium">{frase}</span> com
                  quitação em{" "}
                  <span className="text-foreground font-medium">
                    {mesLabel(sim?.comAmort?.fimYear ?? null, sim?.comAmort?.fimMonth ?? null)}
                  </span>
                  .
                </p>
              ) : (
                <p>
                  Este será o primeiro plano da unidade:{" "}
                  <span className="text-foreground font-medium">{frase}</span> com o objetivo de{" "}
                  <span className="text-foreground font-medium">{ORDEM_LABEL_SIM[ordem]}</span>, com
                  quitação prevista em{" "}
                  <span className="text-foreground font-medium">
                    {mesLabel(sim?.comAmort?.fimYear ?? null, sim?.comAmort?.fimMonth ?? null)}
                  </span>
                  .
                </p>
              )}

              <p>
                O plano anterior fica guardado no histórico. A meta do “plano versus realizado”
                passa a ser a deste plano.
              </p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setConfirmar(false)}
                className="rounded-md border border-border px-3 py-1.5 text-xs"
              >
                Cancelar
              </button>
              <button
                onClick={() => definirM.mutate()}
                disabled={definirM.isPending}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                {definirM.isPending ? "Salvando…" : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modo === "quitar_ate" && inversa && (
        <div className="rounded-xl border border-border bg-card p-4">
          {inversa.status === "ok" ? (
            <>
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Para quitar até {mesLabel(inversa.alvoYear, inversa.alvoMonth)}
              </div>
              <div className="font-display text-2xl font-semibold tabular-nums-mono">
                {fmtBRL(inversa.valorMensal)}
                <span className="text-sm font-normal text-muted-foreground"> por mês</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Quitação em {mesLabel(inversa.fimYear, inversa.fimMonth)} · saída total no período{" "}
                <span className="text-foreground">{fmtBRL(inversa.saidaTotalNoPeriodo)}</span> ·
                economia <span className="text-foreground">{fmtBRL(inversa.economia)}</span>.
                Critério:{" "}
                <span className="text-foreground">{ORDEM_LABEL_SIM[inversa.estrategia]}</span> —{" "}
                {ORDEM_AJUDA_SIM[inversa.estrategia]}
              </p>
            </>
          ) : inversa.status === "ja_quita" ? (
            <p className="text-sm text-muted-foreground">
              Não precisa amortizar nada: o cronograma natural já quita em{" "}
              <span className="text-foreground">{mesLabel(inversa.fimYear, inversa.fimMonth)}</span>
              , antes de {mesLabel(inversa.alvoYear, inversa.alvoMonth)}.
            </p>
          ) : (
            <p className="text-sm text-warning">
              Não dá para quitar nesse prazo: {inversa.mensagem}
            </p>
          )}

          {sensibilidade.length > 0 && (
            <div className="mt-4 overflow-hidden rounded-lg border border-border">
              <div className="grid grid-cols-[80px_1fr_1fr_1fr] px-3 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <div>Prazo</div>
                <div className="text-right">Por mês</div>
                <div className="text-right">Saída total</div>
                <div className="text-right">Quita em</div>
              </div>
              {sensibilidade.map((l) => (
                <div
                  key={l.meses}
                  className={cn(
                    "grid grid-cols-[80px_1fr_1fr_1fr] px-3 py-1.5 text-xs border-b border-border/30 tabular-nums-mono",
                    l.meses === Math.max(1, Math.round(alvoMeses)) && "bg-accent/40",
                  )}
                >
                  <div className="font-sans">{l.meses} m</div>
                  <div className="text-right">
                    {l.impossivel ? "—" : l.jaQuita ? "R$ 0" : fmtBRL(l.valorMensal ?? 0)}
                  </div>
                  <div className="text-right text-muted-foreground">
                    {l.saidaTotal === null ? "—" : fmtBRL(l.saidaTotal)}
                  </div>
                  <div className="text-right text-muted-foreground">
                    {mesLabel(l.fimYear, l.fimMonth)}
                  </div>
                </div>
              ))}
              <p className="px-3 py-2 text-[11px] text-muted-foreground">
                O custo de antecipar não é linear: encurtar o prazo pela metade costuma mais que
                triplicar o valor mensal.
              </p>
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Carregando cronograma…</div>
      ) : !simData?.parcelas.length ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nenhum cronograma de parcelas importado — sem isso não há o que simular.
        </div>
      ) : !simAtiva || !sim?.comAmort ? (
        modo === "quitar_ate" ? null : (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Informe{" "}
            {modo === "teto_saida"
              ? "o teto de saída mensal"
              : modo === "escalonado"
                ? "ao menos a primeira faixa (ou um aporte)"
                : "quanto amortizar por mês"}{" "}
            para simular.
          </div>
        )
      ) : (
        <>
          <FaixaResultadoSim
            com={sim.comAmort}
            sem={sim.semAmort}
            resumo={resumoParaExport}
            baseYear={baseYear}
            baseMonth={baseMonth}
            reinvestir={modo !== "teto_saida" && reinvestirCapitalizacao}
          />

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard
              label="Saída no 1º mês"
              value={fmtBRL(sim.comAmort.saidaPrimeiroMes)}
              tone="negative"
              hint="Parcelas + amortização"
            />
            <KpiCard
              label="Saída média/mês"
              value={fmtBRL(sim.comAmort.saidaMedia)}
              tone="negative"
              hint="Média ao longo de todo o plano"
            />
            <KpiCard
              label="Total amortizado"
              value={fmtBRL(sim.comAmort.totalAmortizado)}
              hint="Dinheiro usado para comprar parcelas futuras"
            />
            <KpiCard
              label="Total aportado"
              value={fmtBRL(sim.comAmort.totalAportado)}
              hint={
                sim.comAmort.totalAportesPontuais > 0
                  ? `Inclui ${fmtBRL(sim.comAmort.totalAportesPontuais)} em aportes pontuais`
                  : "Dinheiro colocado no plano ao longo dos meses"
              }
            />
          </div>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border">
              <h3 className="font-display text-sm font-semibold">
                Alívio do caixa — linha do tempo
              </h3>
              <p className="text-xs text-muted-foreground">
                Quando cada contrato morre e para quanto cai a parcela mensal.
              </p>
            </div>
            {sim.comAmort.quitacoes.map((q) => (
              <div
                key={q.id}
                className="px-4 py-2 text-sm border-b border-border/30 flex items-baseline gap-2 flex-wrap"
              >
                <span className="font-mono text-positive w-[90px]">
                  {mesLabel(q.quitadoYear, q.quitadoMonth)}
                </span>
                <span className="font-medium truncate">{q.label}</span>
                <span className="text-muted-foreground">quitado — parcela cai para</span>
                <span className="font-mono text-foreground">{fmtBRL(q.parcelaDepois)}/mês</span>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-display text-sm font-semibold mb-2">Saldo devedor</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={dividaChart} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--muted-foreground)" tick={{ fontSize: 11 }} />
                <YAxis
                  stroke="var(--muted-foreground)"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => fmtCompact(Number(v))}
                />
                <Tooltip
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  formatter={(v: number) => fmtBRL(v)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line dataKey="Sem amortizar" stroke="var(--chart-3)" strokeWidth={2.5} dot={false} />
                <Line dataKey="Com amortização" stroke="var(--primary)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <TabelaQuitacoes linhas={sim.comAmort.quitacoes} />

          <PlanoAmortizacao
            unitId={unitId}
            unidade={unitName ?? "Consolidado"}
            sim={sim.comAmort}
            ordem={ordem}
            podeRegistrar={podeRegistrar}
          />

          <p className="text-xs text-muted-foreground">
            Estratégia: <span className="text-foreground font-medium">{frase}</span>, com o objetivo
            de <span className="text-foreground font-medium">{ORDEM_LABEL_SIM[ordem]}</span>
            {modo !== "teto_saida" && (reinvestir || (reinvestirCapitalizacao && temCapitalizacao))
              ? `, e ${fraseReinvestimentoCenario(reinvestir, reinvestirCapitalizacao && temCapitalizacao).replace(/^R/, "r")}`
              : ""}
            .
            {!criterioTocado.current && (
              <>
                {" "}
                Critério escolhido automaticamente: o que quita no menor prazo
                {empatePadrao
                  ? " — como os quatro empatam no mês da quitação, desempatei pelo que gasta menos no total"
                  : ""}
                .
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}
