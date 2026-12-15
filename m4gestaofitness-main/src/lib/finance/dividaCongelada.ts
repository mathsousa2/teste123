// Retrato da dívida no fechamento do mês — parte PURA (sem banco).
//
// ESTADO DE HOJE: o retrato É GRAVADO a cada fechamento (`gravarRetratoDivida`)
// e APAGADO na reabertura, mas NÃO É EXIBIDO em tela nenhuma. Ele serve ao
// e-mail trimestral de dívida e a um gráfico de evolução no futuro.
//
// `fonteDaDivida` fica pronta para quando existir uma tela HISTÓRICA ("como
// estava em julho"). Não a religue em `/contas/divida`: aquela tela diz
// "SALDO DEVEDOR HOJE" e "os valores vêm dos contratos, não dependem do
// fechamento do mês" — dívida é saldo, existe num instante, não num período.
// Quem religar isso ali está trocando o significado da tela, não corrigindo um bug.

//
// Por que isto existe: `financiamentos.saldo_devedor` é reescrito a cada
// amortização extraordinária. Sem retrato, um mês JÁ FECHADO passaria a mostrar
// outro número para o investidor, retroativamente. O retrato congela o número;
// estas funções decidem qual fonte a tela usa e como o retrato vira o mesmo
// formato que `ResumoDivida` já sabe desenhar.
import { MONTHS_FULL } from "./schema";
import type { ResumoDividaData } from "@/components/finance/ResumoDivida";

/** Uma linha de `divida_congelada` (mês 0-indexed, igual a resultado_congelado). */
export interface RetratoDividaLinha {
  financiamento_id: string;
  label: string | null;
  nro_contrato: string | null;
  banco: string | null;
  titular: string | null;
  titular_cnpj: string | null;
  taxa_am: number | null;
  saldo_devedor: number | null;
  saldo_devedor_em: string | null;
  a_pagar_total: number | null;
  parcela_mes: number | null;
  amortizacao_mes: number | null;
  juros_mes: number | null;
  parcelas_pagas: number | null;
  parcelas_total: number | null;
  cronograma_importado_em: string | null;
  /** Vem de `financiamentos` — controla só o que o investidor vê. */
  mostrar_no_portal: boolean;
}

const n = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);

/**
 * Converte o retrato no formato do bloco de dívida.
 *
 * O lado PAGO (histórico acumulado) não está no retrato; quando existe cálculo
 * vivo à mão, ele é carregado de lá — é fato histórico, não posição de dívida.
 */
export function resumoDoRetrato(
  linhas: RetratoDividaLinha[],
  vivo?: ResumoDividaData | null,
): ResumoDividaData {
  const saldoTotal = linhas.reduce((s, l) => s + n(l.saldo_devedor), 0);
  const aPagarTotal = linhas.reduce((s, l) => s + n(l.a_pagar_total), 0);
  const parcelaMes = linhas.reduce((s, l) => s + n(l.parcela_mes), 0);
  const amortMes = linhas.reduce((s, l) => s + n(l.amortizacao_mes), 0);
  const jurosMes = linhas.reduce((s, l) => s + n(l.juros_mes), 0);
  const custoMedioAm =
    saldoTotal > 0
      ? linhas.reduce((s, l) => s + n(l.taxa_am) * n(l.saldo_devedor), 0) / saldoTotal
      : 0;
  const posicoes = linhas
    .map((l) => (l.saldo_devedor_em ? String(l.saldo_devedor_em).slice(0, 10) : null))
    .filter((v): v is string => !!v)
    .sort();

  return {
    contratos: linhas.length,
    saldoTotal,
    aPagarTotal,
    jurosFuturos: Math.max(0, aPagarTotal - saldoTotal),
    custoMedioAm,
    cetMedioAm: 0,
    proximaQuitacao: null,
    proximaQuitacaoLabel: null,
    ultimoVencimento: null,
    ultimoVencimentoLabel: null,
    parcelaMes,
    amortMes,
    jurosMes,
    // Estatística de amortizações é posição corrente, não retrato: fica de fora.
    jaAmortizado: 0,
    operacoes: 0,
    parcelasEliminadas: 0,
    valorEliminado: 0,
    economia: 0,
    // Histórico do que já foi pago: fato passado, pode vir do cálculo vivo.
    pagoPrincipal: vivo?.pagoPrincipal ?? 0,
    pagoJuros: vivo?.pagoJuros ?? 0,
    pagoMora: vivo?.pagoMora ?? 0,
    pagoTotal: vivo?.pagoTotal ?? 0,
    parcelasPagas: linhas.reduce((s, l) => s + n(l.parcelas_pagas), 0),
    posicaoEm: posicoes[posicoes.length - 1] ?? null,
  };
}

export interface FonteDivida {
  data: ResumoDividaData | null;
  /** Linha discreta abaixo do bloco. Mês aberto = null (comportamento de hoje). */
  aviso: string | null;
  origem: "retrato" | "vivo";
}

/**
 * Qual fonte a tela usa.
 *
 * REGRA TRAVADA POR TESTE: mês fechado COM retrato nunca usa cálculo vivo —
 * é isso que impede uma amortização futura de reescrever o passado.
 */
export function fonteDaDivida({
  fechado,
  retrato,
  vivo,
  year,
  month,
}: {
  fechado: boolean;
  retrato: RetratoDividaLinha[] | null | undefined;
  vivo: ResumoDividaData | null | undefined;
  year: number;
  /** 0-indexed */
  month: number;
}): FonteDivida {
  const visiveis = (retrato ?? []).filter((l) => l.mostrar_no_portal);
  if (fechado && (retrato ?? []).length > 0) {
    return {
      data: resumoDoRetrato(visiveis, vivo ?? null),
      aviso: `Retrato do fechamento de ${MONTHS_FULL[month]}/${year} — não muda com amortizações posteriores.`,
      origem: "retrato",
    };
  }
  if (fechado) {
    return {
      data: vivo ?? null,
      aviso: "Mês fechado antes do retrato existir — número calculado agora.",
      origem: "vivo",
    };
  }
  return { data: vivo ?? null, aviso: null, origem: "vivo" };
}
