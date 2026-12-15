// Escalonamento de aluguel: da forma do papel (faixas lidas do contrato) para o
// mês em que o dinheiro sai (os `steps` do cadastro do M4 Finance).
// Módulo puro — sem React, sem Supabase. Mês é 0-indexed, como todo o Finance.
import { deYm, moeda, rotuloMes, ym } from "./comparacao";
import { deslocamentoDoRegime, type RegimePagamento } from "./regime";
import { contar } from "./plural";

export interface Faixa {
  id: string;
  ordem: number;
  valor: number;
  /** "AAAA-MM-DD" — data em que o dinheiro sai. Não desloca por regime. */
  vencimento: string | null;
  /** Mês de USO informado pelo documento; 0-indexed. Desloca por regime. */
  referenciaAno: number | null;
  referenciaMes: number | null;
  /**
   * A terceira forma: **posição na série**, contada de 1 a partir do início da
   * vigência. "do 1º ao 3º mês" grava `1` — só o começo do intervalo, porque
   * `effectiveMonthlyValue` segura o valor até o degrau seguinte.
   */
  mesOrdinal?: number | null;
  documentoId: string | null;
  pagina: number;
  trecho: string;
  confianca: string | null;
  observacao: string | null;
  conferidoEm: string | null;
}

/** O degrau do jeito que o cadastro do Finance guarda em `meta.steps`. */
export interface Step {
  year: number;
  month: number;
  value: number;
}

/**
 * Em que mês este degrau sai do caixa.
 *
 * - `vencimento` é a data do pagamento: o mês é o da própria data, **sem**
 *   deslocamento nenhum, com qualquer regime.
 * - `referencia` é mês de uso: soma o deslocamento do regime.
 * - `referencia` sem regime respondido → `null`. Não se adivinha.
 * - `mesOrdinal` (posição na série) → `inicio + (N − 1)`, **sem** deslocamento
 *   de regime, e `null` quando `inicio` é nulo.
 *
 * Por que a forma ordinal NÃO desloca por regime: a vigência do cadastro (por
 * decisão de 22/08, reafirmada em 26/08) já marca os meses do PAGAMENTO, não os
 * da ocupação. O 1º mês da locação é, por definição, pago no primeiro mês da
 * vigência do cadastro — o deslocamento do regime já está embutido em `inicio`,
 * e aplicá-lo outra vez deslocaria duas vezes.
 *
 * A data é lida por fatia de texto, nunca com `new Date(s)`: `new Date` traz
 * fuso junto e a fronteira coluna-data / coluna-mês do M4 mora exatamente aqui.
 */
export function mesDoPagamento(
  f: Pick<Faixa, "vencimento" | "referenciaAno" | "referenciaMes"> & { mesOrdinal?: number | null },
  regime: RegimePagamento | null,
  inicio?: { ano: number; mes: number } | null,
): { ano: number; mes: number } | null {
  if (f.vencimento) {
    const s = f.vencimento;
    const ano = Number(s.slice(0, 4));
    const mes = Number(s.slice(5, 7)) - 1;
    if (!Number.isFinite(ano) || !Number.isFinite(mes) || mes < 0 || mes > 11) return null;
    return { ano, mes };
  }
  if (f.referenciaAno != null && f.referenciaMes != null) {
    if (!regime) return null;
    return deYm(ym(f.referenciaAno, f.referenciaMes) + deslocamentoDoRegime(regime));
  }
  const n = f.mesOrdinal;
  if (n == null || !Number.isFinite(Number(n)) || Number(n) < 1) return null;
  if (!inicio) return null;
  return deYm(ym(inicio.ano, inicio.mes) + (Number(n) - 1));
}

export interface ArgsSteps {
  faixas: readonly Faixa[];
  /** Valor do campo `aluguel_mensal` do contrato — o valor da âncora. */
  aluguelBase: number;
  /** Início da vigência DO CADASTRO (mês do pagamento), 0-indexed. */
  inicio: { ano: number; mes: number };
  regime: RegimePagamento | null;
  /** Fim da vigência do cadastro, quando houver. */
  fim?: { ano: number; mes: number } | null;
}

/**
 * Os degraus que o contrato manda, com âncora no início da vigência.
 *
 * A âncora não é elegância: `effectiveMonthlyValue` resolve pelo degrau quando
 * há degrau, e o formulário de locação reescreve `monthly_value` com o valor do
 * PRIMEIRO degrau ao salvar. Sem âncora, gravar só os degraus do aditivo faria
 * um clique inocente derrubar os meses anteriores para o valor do degrau 1.
 */
export function stepsEsperados(args: ArgsSteps): { steps: Step[]; problemas: string[] } {
  const problemas: string[] = [];
  // Sem faixa não há degrau nenhum: a âncora sozinha não é escalonamento, e
  // devolvê-la faria todo contrato sem degrau parecer ter um.
  if (!args.faixas.length) return { steps: [], problemas };
  const inicioYm = ym(args.inicio.ano, args.inicio.mes);
  const fimYm = args.fim ? ym(args.fim.ano, args.fim.mes) : null;


  const convertidas: Step[] = [];
  for (const f of [...args.faixas].sort((a, b) => a.ordem - b.ordem)) {
    const m = mesDoPagamento(f, args.regime, args.inicio);
    if (!m) {
      // A frase tem de dizer a forma que a faixa realmente carrega — mensagem
      // pega-tudo manda quem lê procurar no lugar errado.
      const cabeca = `degrau ${f.ordem} (${moeda(f.valor)})`;
      problemas.push(
        f.vencimento
          ? `${cabeca} tem data de vencimento que eu não consegui ler`
          : f.referenciaAno != null && f.referenciaMes != null
          ? `${cabeca} veio por mês de referência e o regime de pagamento ainda não foi respondido — não dá para dizer em que mês ele sai`
          : f.mesOrdinal != null
          ? `${cabeca} é contado a partir do início da vigência, e o cadastro não tem início`
          : `${cabeca} não diz em que mês ele sai`,
      );
      continue;
    }
    const n = ym(m.ano, m.mes);
    if (n < inicioYm) {
      problemas.push(
        `degrau ${f.ordem} (${moeda(f.valor)}) cai em ${rotuloMes(m.ano, m.mes)}, antes do início da vigência do cadastro (${rotuloMes(args.inicio.ano, args.inicio.mes)})`,
      );
    }
    if (fimYm != null && n > fimYm) {
      problemas.push(
        `degrau ${f.ordem} (${moeda(f.valor)}) cai em ${rotuloMes(m.ano, m.mes)}, depois do fim da vigência do cadastro (${rotuloMes(args.fim!.ano, args.fim!.mes)})`,
      );
    }
    convertidas.push({ year: m.ano, month: m.mes, value: f.valor });
  }

  const temNoInicio = convertidas.some((s) => ym(s.year, s.month) === inicioYm);
  const steps = temNoInicio
    ? convertidas
    : [{ year: args.inicio.ano, month: args.inicio.mes, value: args.aluguelBase }, ...convertidas];

  steps.sort((a, b) => ym(a.year, a.month) - ym(b.year, b.month));
  return { steps, problemas };
}

export type VereditoEscalonamento =
  | { tipo: "sem_faixas" }
  | { tipo: "sem_cadastro" }
  | { tipo: "confere"; degraus: number }
  /** A leitura não fechou: há degrau que não virou mês. Nunca é verde. */
  | { tipo: "incompleto"; problemas: string[]; esperados: Step[]; noCadastro: Step[] }
  | {
      tipo: "diverge";
      esperados: Step[];
      noCadastro: Step[];
      faltando: Step[];
      sobrando: Step[];
      diferentes: Array<{ mes: Step; noCadastro: number }>;
    };


function ehStep(v: unknown): v is Step {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  return Number.isFinite(Number(s['year'])) && Number.isFinite(Number(s['month'])) && Number.isFinite(Number(s['value']));
}

/** `meta.steps` pode ser qualquer coisa: nada aqui pode lançar. */
export function lerSteps(noCadastro: unknown): Step[] {
  if (!Array.isArray(noCadastro)) return [];
  return noCadastro.filter(ehStep).map((s) => ({
    year: Number(s.year),
    month: Number(s.month),
    value: Number(s.value),
  }));
}

/**
 * Compara ignorando a ordem — `effectiveMonthlyValue` também ignora — e o valor
 * até o centavo.
 *
 * `problemas` são os degraus que a conversão não conseguiu situar no tempo:
 * eles ficaram de fora de `esperados`, então a lista está incompleta e dizer
 * "confere" contra ela seria inventar. Havendo qualquer um, o veredito é
 * `incompleto` — nunca verde.
 */
export function compararEscalonamento(
  esperados: Step[],
  noCadastro: unknown,
  problemas: readonly string[] = [],
): VereditoEscalonamento {
  const tem = lerSteps(noCadastro);
  if (problemas.length) {
    return { tipo: "incompleto", problemas: [...problemas], esperados, noCadastro: tem };
  }
  if (!esperados.length) return { tipo: "sem_faixas" };

  const porMes = new Map<number, number>();
  for (const s of tem) porMes.set(ym(s.year, s.month), s.value);

  const faltando: Step[] = [];
  const diferentes: Array<{ mes: Step; noCadastro: number }> = [];
  const vistos = new Set<number>();
  for (const e of esperados) {
    const n = ym(e.year, e.month);
    vistos.add(n);
    if (!porMes.has(n)) { faltando.push(e); continue; }
    const v = porMes.get(n)!;
    if (v !== e.value) diferentes.push({ mes: e, noCadastro: v });
  }
  const sobrando = tem.filter((s) => !vistos.has(ym(s.year, s.month)));

  if (!faltando.length && !sobrando.length && !diferentes.length) {
    return { tipo: "confere", degraus: esperados.length };
  }
  return { tipo: "diverge", esperados, noCadastro: tem, faltando, sobrando, diferentes };
}

/**
 * Quanto o cadastro paga neste mês, pela mesma regra do DRE.
 *
 * Reimplementa `effectiveMonthlyValue` (`src/lib/finance/combine.ts`) de
 * propósito: aquela recebe um `Extra` do Finance e este módulo é do Legal. O
 * degrau vale **a partir** do mês dele e persiste até o próximo; antes do
 * primeiro vale a `base`; a ordem do array não importa.
 */
export function valorNoMes(steps: readonly Step[], base: number, ano: number, mes: number): number {
  const agora = ym(ano, mes);
  let val = base;
  let melhor = -Infinity;
  for (const s of steps) {
    const n = ym(Number(s.year), Number(s.month));
    if (n <= agora && n >= melhor) { melhor = n; val = Number(s.value); }
  }
  return val;
}

/** Teto de meses percorridos quando a vigência é aberta. */
export const TETO_MESES_DRE = 120;

/**
 * O que muda no DRE, mês a mês da vigência do cadastro: só os meses em que o
 * número muda, e a soma das diferenças (negativa quando o cadastro passa a
 * pagar menos). Vigência aberta para em `TETO_MESES_DRE` e avisa que parou —
 * diálogo não pode prometer soma que não terminou de somar.
 */
export function efeitoNoDre(args: {
  antes: readonly Step[];
  depois: readonly Step[];
  base: number;
  inicio: { ano: number; mes: number };
  fim: { ano: number; mes: number } | null;
}): { linhas: Array<{ ano: number; mes: number; de: number; para: number }>; total: number; parou: boolean } {
  const de0 = ym(args.inicio.ano, args.inicio.mes);
  const fimReal = args.fim ? ym(args.fim.ano, args.fim.mes) : null;
  const teto = de0 + TETO_MESES_DRE - 1;
  const ate = fimReal == null ? teto : Math.min(fimReal, teto);
  const parou = fimReal == null || fimReal > teto;

  const linhas: Array<{ ano: number; mes: number; de: number; para: number }> = [];
  let total = 0;
  for (let n = de0; n <= ate; n++) {
    const { ano, mes } = deYm(n);
    const de = valorNoMes(args.antes, args.base, ano, mes);
    const para = valorNoMes(args.depois, args.base, ano, mes);
    if (de === para) continue;
    linhas.push({ ano, mes, de, para });
    total += para - de;
  }
  return { linhas, total, parou };
}

/** O intervalo dos degraus, escrito por extenso: "de Dez/2024 a Ago/2025". */
export function intervaloDosSteps(steps: readonly Step[]): string | null {
  if (!steps.length) return null;
  const ordenados = [...steps].sort((a, b) => ym(a.year, a.month) - ym(b.year, b.month));
  const p = ordenados[0]!;
  const u = ordenados[ordenados.length - 1]!;
  return `de ${rotuloMes(p.year, p.month)} a ${rotuloMes(u.year, u.month)}`;
}

/** A frase do veredito, em português — a tela não escreve JSON. */
export function frasesDoVeredito(v: VereditoEscalonamento): { principal: string; detalhes: string[] } | null {
  if (v.tipo === "sem_faixas" || v.tipo === "sem_cadastro") return null;
  if (v.tipo === "confere") {
    return { principal: `no cadastro: ${contar(v.degraus, "degrau", "degraus")} · confere`, detalhes: [] };
  }
  if (v.tipo === "incompleto") {
    return {
      principal: "não dá para comparar o escalonamento: o leitor não conseguiu situar todos os degraus no tempo",
      detalhes: [...v.problemas],
    };
  }

  const quantos = v.esperados.length;
  const intervalo = intervaloDosSteps(v.esperados);
  const onde = v.noCadastro.length
    ? `${v.noCadastro.length} ${v.noCadastro.length === 1 ? "degrau" : "degraus"}`
    : "sem escalonamento";
  const principal =
    `no cadastro: ${onde} · diverge — o contrato manda ${quantos} ${quantos === 1 ? "degrau" : "degraus"}` +
    (intervalo ? `, ${intervalo}` : "");

  const detalhes: string[] = [];
  for (const d of v.diferentes) {
    detalhes.push(
      `${rotuloMes(d.mes.year, d.mes.month)}: o contrato diz ${moeda(d.mes.value)}, o cadastro tem ${moeda(d.noCadastro)}`,
    );
  }
  for (const f of v.faltando) {
    detalhes.push(`${rotuloMes(f.year, f.month)}: o contrato diz ${moeda(f.value)}, o cadastro não tem degrau nesse mês`);
  }
  for (const s of v.sobrando) {
    detalhes.push(`${rotuloMes(s.year, s.month)}: o cadastro tem ${moeda(s.value)} e o contrato não manda degrau nesse mês`);
  }
  return { principal, detalhes };
}

export function avisoFaixasNaoAncoradas(aviso: string | null | undefined): string | null {
  if (!aviso || !aviso.trim()) return null;
  return `o leitor viu um escalonamento e não conseguiu ancorá-lo: «${aviso.trim()}»`;
}
