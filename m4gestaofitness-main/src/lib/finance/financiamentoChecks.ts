// Conferências de integridade de um contrato de financiamento + cronograma.
// Puro, client/server safe. Tolerância de R$ 0,05 para arredondamento.

export const TOLERANCIA = 0.05;

/**
 * Tolerâncias da conferência de taxa (calibradas nos 8 contratos reais do banco).
 * O banco cobra juros por dias corridos; o mês de 30 dias faz cada parcela
 * oscilar em torno da taxa nominal. Pior desvio medido nos 8 contratos:
 * 6,72% em uma parcela isolada e 1,54% no total do contrato.
 */
export const TOL_TAXA_TOTAL = 0.05; // 5% no somatório  (pior real: 1,54%)
export const TOL_TAXA_PARCELA = 0.15; // 15% numa parcela (pior real: 6,72%)

export interface ContratoCheckInput {
  valor_liberado: number;
  valor_iof?: number | null;
  valor_tac?: number | null;
  premio_seguro?: number | null;
  juros_ajuste_carencia?: number | null;
  valor_financiado: number;
  prazo_meses: number;
  saldo_devedor?: number | null;
  taxa_am?: number | null;
  data_ultimo_vencimento?: string | null;
}

export interface ParcelaCheckInput {
  nro: number;
  amortizacao: number;
  encargos_remuneratorios: number;
  valor_parcela: number;
  saldo_atual: number;
  status: string;
  vencimento?: string | null;
}

export interface CheckResult {
  id: string;
  label: string;
  ok: boolean;
  esperado: number;
  encontrado: number;
  diff: number;
  detalhe?: string;
}

const n = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);

/** `YYYY-MM-DD` -> índice absoluto de mês (ano*12+mês). Dia é ignorado de propósito. */
const mesIdx = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const m = String(iso).slice(0, 7).match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 12 + Number(m[2]);
};

/** Sexta conferência: os encargos de cada parcela reconstroem a taxa contratada. */
export function checkTaxaReconstroi(
  contrato: ContratoCheckInput,
  parcelas: ParcelaCheckInput[],
): CheckResult {
  const taxa = n(contrato.taxa_am) / 100;
  const base: Omit<CheckResult, "ok" | "diff"> = {
    id: "taxa",
    label: "Encargos de cada parcela batem com a taxa sobre o saldo anterior",
    esperado: 0,
    encontrado: 0,
  };
  if (taxa <= 0 || parcelas.length === 0) {
    return { ...base, ok: true, diff: 0, detalhe: "Sem taxa mensal no cabeçalho — conferência não se aplica." };
  }

  const ordenadas = [...parcelas].sort((a, b) => a.nro - b.nro);
  let saldo = n(contrato.valor_financiado);
  let somaEsperada = 0;
  let somaEncontrada = 0;
  let piorRel = 0;
  let piorNro = 0;

  for (const p of ordenadas) {
    const esperado = taxa * saldo;
    const encontrado = n(p.encargos_remuneratorios);
    somaEsperada += esperado;
    somaEncontrada += encontrado;
    if (esperado > 1) {
      const rel = Math.abs(encontrado - esperado) / esperado;
      if (rel > piorRel) { piorRel = rel; piorNro = p.nro; }
    }
    saldo -= n(p.amortizacao);
  }

  const relTotal = somaEsperada > 0 ? Math.abs(somaEncontrada - somaEsperada) / somaEsperada : 0;
  const ok = relTotal <= TOL_TAXA_TOTAL && piorRel <= TOL_TAXA_PARCELA;
  const pc = (v: number) => `${(v * 100).toFixed(2)}%`;
  return {
    ...base,
    esperado: somaEsperada,
    encontrado: somaEncontrada,
    diff: somaEncontrada - somaEsperada,
    ok,
    detalhe: `Desvio total ${pc(relTotal)} (limite ${pc(TOL_TAXA_TOTAL)}); pior parcela ${
      piorNro ? `#${piorNro} ` : ""
    }${pc(piorRel)} (limite ${pc(TOL_TAXA_PARCELA)}).`,
  };
}

/** Sétima conferência: vencimentos mensais consecutivos e último mês igual ao do cabeçalho. */
export function checkDatasVencimento(
  contrato: ContratoCheckInput,
  parcelas: ParcelaCheckInput[],
): CheckResult {
  const base: Omit<CheckResult, "ok" | "diff"> = {
    id: "datas",
    label: "Vencimentos mensais consecutivos e último mês igual ao do cabeçalho",
    esperado: n(contrato.prazo_meses),
    encontrado: parcelas.length,
  };
  const meses = [...parcelas]
    .sort((a, b) => a.nro - b.nro)
    .map((p) => mesIdx(p.vencimento));
  if (parcelas.length === 0 || meses.some((m) => m === null)) {
    return { ...base, ok: true, diff: 0, detalhe: "Sem datas de vencimento — conferência não se aplica." };
  }

  const ms = meses as number[];
  const problemas: string[] = [];
  for (let i = 1; i < ms.length; i++) {
    const d = ms[i] - ms[i - 1];
    if (d !== 1) {
      problemas.push(
        d <= 0
          ? `parcela ${parcelas[i].nro}: mês repetido ou fora de ordem`
          : `parcela ${parcelas[i].nro}: buraco de ${d} meses`,
      );
    }
  }
  if (ms.length !== n(contrato.prazo_meses)) {
    problemas.push(`${ms.length} vencimentos para prazo de ${n(contrato.prazo_meses)} meses`);
  }
  const hdr = mesIdx(contrato.data_ultimo_vencimento);
  if (hdr !== null && hdr !== ms[ms.length - 1]) {
    problemas.push("último vencimento não bate com o mês informado no cabeçalho");
  }

  return {
    ...base,
    ok: problemas.length === 0,
    diff: parcelas.length - n(contrato.prazo_meses),
    detalhe: problemas.length ? problemas.slice(0, 4).join("; ") : "Comparação por mês (dia escorrega em feriado).",
  };
}

export function runFinanciamentoChecks(
  contrato: ContratoCheckInput,
  parcelas: ParcelaCheckInput[],
): { results: CheckResult[]; allOk: boolean } {
  const mk = (id: string, label: string, esperado: number, encontrado: number, detalhe?: string): CheckResult => {
    const diff = encontrado - esperado;
    return { id, label, ok: Math.abs(diff) <= TOLERANCIA, esperado, encontrado, diff, detalhe };
  };


  const composicao =
    n(contrato.valor_liberado) + n(contrato.valor_iof) + n(contrato.valor_tac) +
    n(contrato.premio_seguro) + n(contrato.juros_ajuste_carencia);

  const somaAmort = parcelas.reduce((s, p) => s + n(p.amortizacao), 0);
  const somaSaldoAPagar = parcelas
    .filter((p) => p.status === "a_pagar")
    .reduce((s, p) => s + n(p.saldo_atual), 0);

  const linhasRuins = parcelas.filter(
    (p) => Math.abs(n(p.amortizacao) + n(p.encargos_remuneratorios) - n(p.valor_parcela)) > TOLERANCIA,
  );

  const results: CheckResult[] = [
    mk("composicao", "Liberado + IOF + TAC + seguro = valor financiado", n(contrato.valor_financiado), composicao),
    mk("amortizacao", "Soma das amortizações = valor financiado", n(contrato.valor_financiado), somaAmort),
    mk("saldo", "Soma dos saldos das parcelas a pagar = saldo devedor", n(contrato.saldo_devedor), somaSaldoAPagar),
    mk("prazo", "Quantidade de parcelas = prazo em meses", n(contrato.prazo_meses), parcelas.length),
    mk(
      "linhas",
      "Amortização + encargos = valor da parcela em toda linha",
      0,
      linhasRuins.length,
      linhasRuins.length ? `Parcelas: ${linhasRuins.map((p) => p.nro).join(", ")}` : undefined,
    ),
    checkTaxaReconstroi(contrato, parcelas),
    checkDatasVencimento(contrato, parcelas),
  ];


  return { results, allOk: results.every((r) => r.ok) };
}
