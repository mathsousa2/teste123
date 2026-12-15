/**
 * Cálculo da amortização extraordinária por REDUÇÃO DE PRAZO.
 *
 * Conceito: amortizar antecipadamente é COMPRAR PARCELAS FUTURAS PELO VALOR PRESENTE.
 * O valor pago é 100% amortização (0% juros) — o desconto do documento é justamente
 * o juro que deixou de ser pago.
 *
 * Custo de matar as parcelas k..n (da última em aberto para trás) = saldo devedor
 * imediatamente antes da parcela k, trazido para a data do pagamento:
 *   saldo_atual(k-1) * (1 + taxa_am/100) ^ t
 * onde t = meses inteiros entre `saldo_devedor_em` do contrato e a data do pagamento.
 */

export interface ParcelaCalc {
  id: string;
  nro: number;
  vencimento: string; // YYYY-MM-DD
  valor_parcela: number;
  saldo_atual: number;
  status: string;
}

export interface AmortizacaoPreview {
  /** ids das parcelas que serão quitadas antecipadamente */
  parcelaIds: string[];
  parcelasQuitadas: number;
  primeiroNro: number | null;
  ultimoNro: number | null;
  valorParcela: number; // valor da parcela quitada (a última em aberto)
  somaParcelas: number; // soma dos valores nominais eliminados
  custoPresente: number; // custo presente das parcelas compradas
  economiaJuros: number; // somaParcelas - valorPago
  novoUltimoVencimento: string | null;
  saldoDevedorApos: number | null;
  meses: number; // t usado no fator
}

export function mesesEntre(de: string | null | undefined, ate: string): number {
  if (!de) return 0;
  const a = new Date(`${String(de).slice(0, 10)}T00:00:00Z`);
  const b = new Date(`${String(ate).slice(0, 10)}T00:00:00Z`);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
  const m =
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
    (b.getUTCMonth() - a.getUTCMonth()) +
    (b.getUTCDate() >= a.getUTCDate() ? 0 : -1);
  return Math.max(0, m);
}

/** Limite superior aceitável para a taxa implícita (5% a.m.). */
export const TAXA_IMPLICITA_MAX = 0.05;

const num = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);

/**
 * Taxa de desconto IMPLÍCITA no cronograma, por contrato.
 *
 * O `saldo_atual` de cada parcela é o valor presente dela na data de apuração;
 * a razão entre parcelas consecutivas revela a taxa que o banco usou de fato.
 * Nos contratos FGI ela é bem menor que a `taxa_am` cadastrada, e usar a
 * cadastrada superestima o custo futuro das parcelas.
 *
 * Mediana (descarta parcelas atípicas). Volta para a `taxa_am` cadastrada quando
 * há menos de 4 parcelas abertas ou quando a mediana cai fora de (0%, 5%] a.m.
 *
 * @returns taxa mensal em fração (0.0115 = 1,15% a.m.)
 */
export function taxaImplicitaMensal(
  parcelas: { vencimento: string; saldo_atual: number }[],
  taxaAmPercent: number | null | undefined,
): number {
  const fallback = num(taxaAmPercent) / 100;
  const abertas = parcelas
    .filter((p) => num(p.saldo_atual) > 0)
    .slice()
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  if (abertas.length < 4) return fallback;

  const razoes: number[] = [];
  for (let j = 0; j + 1 < abertas.length; j++) {
    razoes.push(num(abertas[j].saldo_atual) / num(abertas[j + 1].saldo_atual) - 1);
  }
  razoes.sort((a, b) => a - b);
  const meio = razoes.length >> 1;
  const mediana = razoes.length % 2 ? razoes[meio] : (razoes[meio - 1] + razoes[meio]) / 2;

  if (!isFinite(mediana) || mediana <= 0 || mediana > TAXA_IMPLICITA_MAX) return fallback;
  return mediana;
}

/**
 * FONTE ÚNICA do preço de comprar uma parcela futura.
 *
 * Simulador (`amortizacaoSim`), distribuição em lote (`amortizacaoLote`), prévia da
 * tela e gravação no servidor (`calcAmortizacaoPrazo`) passam TODOS por aqui — se
 * cada caminho aplicasse seu próprio fator, o "Distribuir" compraria por um preço e
 * a prévia/gravação por outro.
 *
 * @param saldoAtual valor presente da parcela na data de apuração do contrato
 * @param taxaMensal taxa em FRAÇÃO (0.0115 = 1,15% a.m.) — use `taxaImplicitaMensal`
 * @param meses meses inteiros entre `saldo_devedor_em` e a data do pagamento
 */
export function custoDaParcela(saldoAtual: number, taxaMensal: number, meses: number): number {
  return num(saldoAtual) * Math.pow(1 + num(taxaMensal), Math.max(0, meses));
}

export function calcAmortizacaoPrazo(params: {
  parcelas: ParcelaCalc[];
  valorPago: number;
  dataPagamento: string;
  taxaAm: number | null;
  saldoDevedorEm: string | null;
  saldoDevedor: number | null;
}): AmortizacaoPreview {
  const abertas = params.parcelas
    .filter((p) => p.status === "a_pagar" || p.status === "paga_parcial")
    .sort((a, b) => a.nro - b.nro);

  const t = mesesEntre(params.saldoDevedorEm, params.dataPagamento);
  // MESMA taxa do simulador e do lote: a implícita no cronograma, com fallback
  // para a cadastrada.
  const i = taxaImplicitaMensal(abertas, params.taxaAm);

  const vazio: AmortizacaoPreview = {
    parcelaIds: [],
    parcelasQuitadas: 0,
    primeiroNro: null,
    ultimoNro: null,
    valorParcela: 0,
    somaParcelas: 0,
    custoPresente: 0,
    economiaJuros: 0,
    novoUltimoVencimento: abertas.length ? abertas[abertas.length - 1].vencimento : null,
    saldoDevedorApos: params.saldoDevedor ?? null,
    meses: t,
  };
  if (!abertas.length || params.valorPago <= 0) return vazio;

  // `saldo_atual` de cada parcela é a parcela de PRINCIPAL (valor presente na data
  // de `saldo_devedor_em`) — a soma das parcelas em aberto fecha com o saldo devedor.
  // Comprar as parcelas k..n custa a soma desses valores presentes, trazida para a
  // data do pagamento pelo fator (1 + i)^t.
  let escolhido = -1; // índice inicial (0-based em `abertas`) das parcelas compradas
  let acumulado = 0;
  let custoEscolhido = 0;
  for (let idx = abertas.length - 1; idx >= 0; idx--) {
    const proximo = acumulado + (Number(abertas[idx].saldo_atual) || 0);
    const custo = custoDaParcela(proximo, i, t);
    if (custo > params.valorPago + 0.005) break;
    acumulado = proximo;
    custoEscolhido = custo;
    escolhido = idx;
  }
  if (escolhido < 0) return vazio;

  const compradas = abertas.slice(escolhido);
  const somaParcelas = compradas.reduce((s, p) => s + (Number(p.valor_parcela) || 0), 0);
  const custoPresente = Math.round(custoEscolhido * 100) / 100;
  const restantes = abertas.slice(0, escolhido);

  return {
    parcelaIds: compradas.map((p) => p.id),
    parcelasQuitadas: compradas.length,
    primeiroNro: compradas[0].nro,
    ultimoNro: compradas[compradas.length - 1].nro,
    valorParcela: Math.round((Number(compradas[0].valor_parcela) || 0) * 100) / 100,
    somaParcelas: Math.round(somaParcelas * 100) / 100,
    custoPresente,
    economiaJuros: Math.round((somaParcelas - params.valorPago) * 100) / 100,
    novoUltimoVencimento: restantes.length ? restantes[restantes.length - 1].vencimento : null,
    saldoDevedorApos: Math.round(Math.max(0, Number(params.saldoDevedor ?? 0) - params.valorPago) * 100) / 100,
    meses: t,
  };
}
