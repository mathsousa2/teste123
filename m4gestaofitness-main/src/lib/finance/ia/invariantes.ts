// Conferências de INVARIANTE do Orion.
//
// Regra: antes de devolver qualquer número, o CÓDIGO confere identidades
// baratas do próprio resultado. Se uma quebrar, o Orion não responde com
// número — ele diz que os dados estão inconsistentes e qual conferência
// falhou. Isso protege contra mês meio preenchido, importação que apagou
// histórico e dado mudando debaixo do pé.
import { SCHEMA, GRUPOS_DESPESA, type MonthSummary, type Papel } from "../schema";

export interface Invariante {
  chave: string;
  descricao: string;
}

const TOL = 0.01; // um centavo
const TOL_DIVIDA = 1; // um real

const finito = (v: unknown) => typeof v === "number" && Number.isFinite(v);

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });

/**
 * Confere o resumo de um mês do DRE. Devolve a PRIMEIRA quebra, ou null.
 * As identidades são as da escada por natureza (schema.ts, 15/09/2026):
 * receita líquida → margem de contribuição → EBITDA → EBIT → resultado; a despesa total é o
 * que separa o faturamento do resultado; cada campo é a soma dos grupos do seu papel; e o
 * grupo `caixa` fica FORA do resultado.
 */
export function conferirResumoMes(resumo: MonthSummary, rotulo: string): Invariante | null {
  const numeros: [string, number][] = [
    ["faturamento", resumo.receitaBruta],
    ["deduções", resumo.deducoes],
    ["receita líquida", resumo.receitaLiquida],
    ["custos variáveis", resumo.variaveis],
    ["margem de contribuição", resumo.margemContribuicao],
    ["custos fixos", resumo.fixos],
    ["EBITDA", resumo.ebitda],
    ["depreciação e amortização", resumo.da],
    ["EBIT", resumo.ebit],
    ["resultado financeiro", resumo.financeiro],
    ["resultado líquido", resumo.resultado],
    ["despesa total", resumo.despesaTotal],
    ["margem", resumo.margem],
    ["ponto de equilíbrio", resumo.pontoEquilibrio],
    ["abaixo da linha", resumo.abaixoDaLinha],
  ];
  for (const [nome, v] of numeros) {
    if (!finito(v)) {
      return { chave: "valor_nao_finito", descricao: `o valor de ${nome} em ${rotulo} não é um número válido` };
    }
  }
  for (const [id, v] of Object.entries(resumo.byGroup)) {
    if (!finito(v)) {
      return { chave: "grupo_nao_finito", descricao: `o grupo ${id} em ${rotulo} não é um número válido` };
    }
  }

  // 1) a escada: cada degrau é o anterior menos o papel daquele degrau
  const degraus: { chave: string; nome: string; esperado: number; valor: number; conta: string }[] = [
    {
      chave: "receita_liquida_nao_fecha", nome: "receita líquida",
      esperado: resumo.receitaBruta - resumo.deducoes, valor: resumo.receitaLiquida,
      conta: `faturamento (${brl(resumo.receitaBruta)}) menos deduções (${brl(resumo.deducoes)})`,
    },
    {
      chave: "margem_contribuicao_nao_fecha", nome: "margem de contribuição",
      esperado: resumo.receitaLiquida - resumo.variaveis, valor: resumo.margemContribuicao,
      conta: `receita líquida (${brl(resumo.receitaLiquida)}) menos variáveis (${brl(resumo.variaveis)})`,
    },
    {
      chave: "ebitda_nao_fecha", nome: "EBITDA",
      esperado: resumo.margemContribuicao - resumo.fixos, valor: resumo.ebitda,
      conta: `margem de contribuição (${brl(resumo.margemContribuicao)}) menos fixos (${brl(resumo.fixos)})`,
    },
    {
      chave: "ebit_nao_fecha", nome: "EBIT",
      esperado: resumo.ebitda - resumo.da, valor: resumo.ebit,
      conta: `EBITDA (${brl(resumo.ebitda)}) menos depreciação e amortização (${brl(resumo.da)})`,
    },
    {
      chave: "resultado_nao_fecha", nome: "resultado líquido",
      esperado: resumo.ebit - resumo.financeiro, valor: resumo.resultado,
      conta: `EBIT (${brl(resumo.ebit)}) menos resultado financeiro (${brl(resumo.financeiro)})`,
    },
    {
      chave: "despesa_total_nao_fecha", nome: "despesa total",
      esperado: resumo.receitaBruta - resumo.resultado, valor: resumo.despesaTotal,
      conta: `faturamento (${brl(resumo.receitaBruta)}) menos resultado líquido (${brl(resumo.resultado)})`,
    },
  ];
  for (const d of degraus) {
    if (Math.abs(d.esperado - d.valor) > TOL) {
      return {
        chave: d.chave,
        descricao: `em ${rotulo}, ${d.conta} dá ${brl(d.esperado)}, mas ${d.nome} está em ${brl(d.valor)}`,
      };
    }
  }

  // 2) cada campo do resumo é a soma dos grupos do seu papel (byGroup soma por papel)
  const somaPapel = (p: Papel) =>
    SCHEMA.filter((g) => g.papel === p).reduce((s, g) => s + (resumo.byGroup[g.id] ?? 0), 0);
  const porPapel: { papel: Papel; nome: string; valor: number }[] = [
    { papel: "receita", nome: "faturamento", valor: resumo.receitaBruta },
    { papel: "deducao", nome: "deduções", valor: resumo.deducoes },
    { papel: "variavel", nome: "custos variáveis", valor: resumo.variaveis },
    { papel: "fixo", nome: "custos fixos", valor: resumo.fixos },
    { papel: "da", nome: "depreciação e amortização", valor: resumo.da },
    { papel: "financeiro", nome: "resultado financeiro", valor: resumo.financeiro },
    { papel: "caixa", nome: "abaixo da linha", valor: resumo.abaixoDaLinha },
  ];
  for (const p of porPapel) {
    const soma = somaPapel(p.papel);
    if (Math.abs(soma - p.valor) > TOL) {
      return {
        chave: p.papel === "receita" ? "receita_nao_soma" : "grupos_nao_somam",
        descricao: `em ${rotulo}, a soma dos grupos de ${p.nome} (${brl(soma)}) não bate com o campo do resumo (${brl(p.valor)})`,
      };
    }
  }

  // 3) caixa fora do resultado: a despesa total é só o que está acima da linha
  //    (deduções, variáveis, fixos, D&A e financeiro) — principal, CAPEX e aportes não entram
  const somaDespesa = GRUPOS_DESPESA.reduce((s, g) => s + (resumo.byGroup[g.id] ?? 0), 0);
  if (Math.abs(somaDespesa - resumo.despesaTotal) > TOL) {
    return {
      chave: "caixa_dentro_do_resultado",
      descricao: `em ${rotulo}, a soma dos grupos de despesa acima da linha (${brl(somaDespesa)}) não bate com a despesa total (${brl(resumo.despesaTotal)}) — algo do caixa entrou no resultado`,
    };
  }

  return null;
}

export interface ContratoConferivel {
  label: string;
  saldoDeclarado: number | null;
  somaParcelasAbertas: number;
}

/** Confere, contrato a contrato, o saldo devedor contra as parcelas em aberto. */
export function conferirDivida(contratos: ContratoConferivel[]): Invariante | null {
  for (const c of contratos) {
    if (!finito(c.somaParcelasAbertas)) {
      return { chave: "divida_nao_finita", descricao: `as parcelas do contrato ${c.label} não somam um número válido` };
    }
    if (c.saldoDeclarado === null || !finito(c.saldoDeclarado) || c.saldoDeclarado === 0) continue;
    if (Math.abs(c.saldoDeclarado - c.somaParcelasAbertas) > TOL_DIVIDA) {
      return {
        chave: "saldo_divergente",
        descricao: `no contrato ${c.label}, o saldo devedor registrado (${brl(c.saldoDeclarado)}) não bate com a soma das parcelas em aberto (${brl(c.somaParcelasAbertas)})`,
      };
    }
  }
  return null;
}

/**
 * TRAVA DO LADO PAGO: principal + juros + mora tem que fechar com o total pago.
 * Divergência acima de R$ 0,05 é sinal de importação incompleta do cronograma —
 * some pelo mesmo caminho dos demais invariantes, nunca em silêncio.
 */
export function conferirPago(p: {
  pagoPrincipal: number; pagoJuros: number; pagoMora: number; pagoTotal: number;
}): Invariante | null {
  const nums = [p.pagoPrincipal, p.pagoJuros, p.pagoMora, p.pagoTotal];
  if (nums.some((v) => !finito(v))) {
    return { chave: "pago_nao_finito", descricao: "os valores já pagos não somam um número válido" };
  }
  if (p.pagoTotal === 0 && p.pagoPrincipal === 0 && p.pagoJuros === 0 && p.pagoMora === 0) return null;
  const soma = p.pagoPrincipal + p.pagoJuros + p.pagoMora;
  if (Math.abs(soma - p.pagoTotal) > 0.05) {
    return {
      chave: "pago_nao_fecha",
      descricao: `o que já foi pago não fecha: principal (${brl(p.pagoPrincipal)}) mais juros (${brl(p.pagoJuros)}) mais mora (${brl(p.pagoMora)}) dá ${brl(soma)}, mas o total debitado registrado é ${brl(p.pagoTotal)} — o cronograma importado do banco provavelmente está incompleto`,
    };
  }
  return null;
}


/** Texto que o usuário vê quando um invariante quebra. */
export function mensagemDeInconsistencia(inv: Invariante): string {
  return `Os dados desse período estão inconsistentes — ${inv.descricao}. Não vou te dar um número que eu não consigo verificar.`;
}
