import type { LinhaDeCaixa } from "./dfc";

/**
 * A RÉGUA DIÁRIA: saldo(d+1) − saldo(d) tem de bater com os lançamentos de d.
 *
 * 🔴 A REGRA DE DATA É A DE `pontasDoMes.ts`: o worker lê o saldo às 06:10 (São Paulo), ANTES do
 * movimento do dia. Logo a leitura do dia D descreve a conta no fim de D−1, e o movimento do dia
 * D é `saldo(D+1) − saldo(D)`. É a mesma regra que faz o fechamento do mês ser a leitura do dia 1
 * do mês seguinte — aqui aplicada dia a dia.
 *
 * ⭐ O saldo é disponível + bloqueado + aplicado (`caixaDa`), então a troca de bolso (CONTAMAX)
 * não mexe nele: as linhas do balde `bolso` ficam FORA do movimento do dia, exatamente como ficam
 * fora de `retratoDoMes(...).caixa`.
 *
 * 🔴 TRÊS COISAS QUE A PRIMEIRA VERSÃO (15/09/2026, manhã) FAZIA ERRADO — medidas contra os únicos
 *    sete dias lidos em Rio das Pedras (09→15/09), onde ela reprovava 0 de 6 dias:
 *
 *    1. A leitura de 09/09 foi às 11:40 (as outras às 06:10): «saldo(10) − saldo(09)» já trazia
 *       meio dia de movimento, e o dia saía VERMELHO como divergência (−7.416,02 com 17 linhas).
 *       Agora `lidoEm` é lido, e leitura depois de `HORA_LIMITE_SP` é «fora de hora — não
 *       confere»: sai da régua e a tela diz por quê.
 *    2. Fim de semana: 12/09 (−546,52) e 13/09 (−201,16) sem linha, e 14/09 +722,59 — os três
 *       juntos dão −25,09. O Santander DATA no dia útil o que o saldo já viu no sábado. Por isso a
 *       régua confere por JANELA: dia sem linha se junta ao próximo dia com linha, e a janela
 *       [12, 14] é conferida inteira, como uma coisa só. E «sem linha» deixou de ser dito como
 *       «falta leitura» — a causa não estava medida.
 *    3. Tolerância de R$ 0,01 num saldo que inclui o aplicado: 11/09 «falhava» por R$ 0,45 com
 *       as linhas certas. O retrato documenta que Δ(disponível + aplicado) = caixa + rendimento
 *       capitalizado sem linha (`retratoDoMes.ts`, «não limitado»). Uma janela cuja diferença é
 *       POSITIVA e cabe no teto do rendimento (`TETO_RENDIMENTO_DIARIO` × saldo × dias) fecha
 *       «a menos do rendimento» — estado próprio, nem «fecha» nem «não fecha».
 *
 * ⚠️ «Sem leitura» é «não dá para conferir», nunca «não fecha» (§3). A função devolve `null` quando
 *    não há dois dias consecutivos lidos (todas as contas, na hora certa); dias sem linha no FIM
 *    do intervalo lido ficam «em aberto» — à espera do próximo dia com lançamento — e não contam
 *    como conferidos.
 *
 * ⚠️ Uma unidade com mais de uma conta: a leitura do dia só vale quando TODAS as contas foram
 *    lidas (`contas === contasDaUnidade`) — o mesmo cuidado de `saldos.functions.ts`.
 */

export interface LeituraDiaria {
  /** ISO, YYYY-MM-DD. */
  data: string;
  /** disponível + bloqueado + aplicado, somado nas contas lidas nesse dia. */
  caixa: number;
  /** quantas contas da unidade tinham leitura nesse dia. */
  contas: number;
  /** o instante da leitura (a mais tardia entre as contas do dia), ISO com fuso. `null` = não sei. */
  lidoEm: string | null;
}

export type EstadoDaJanela =
  /** |dif| ≤ tolerância. */
  | "fecha"
  /** dif positiva e dentro do teto do rendimento da aplicação — o saldo cresceu sem linha. */
  | "rendimento"
  /** há lançamentos e eles não explicam o saldo. */
  | "nao-fecha";

export interface JanelaDaRegua {
  /** primeiro e último dia civil cujo movimento a janela cobre (inclusive). Um dia só: `de === ate`. */
  de: string;
  ate: string;
  dias: number;
  /** saldo(ate + 1) − saldo(de). */
  delta: number;
  /** Σ das linhas do extrato de `de` a `ate`, bolso fora (entrou +, saiu −). */
  mov: number;
  /** quantas linhas o extrato tem na janela (bolso fora). */
  qtd: number;
  /** delta − mov: extrato − explicado, a mesma convenção da ponte. */
  dif: number;
  estado: EstadoDaJanela;
}

export interface LeituraForaDeHora {
  dia: string;
  lidoEm: string;
}

export interface JanelaEmAberto {
  de: string;
  ate: string;
  dias: number;
  /** o saldo mexeu isto sem linha nenhuma ainda — a linha pode vir datada no próximo dia útil. */
  delta: number;
}

export interface ReguaDiaria {
  /** as janelas conferidas, em ordem. */
  janelas: JanelaDaRegua[];
  /** Σ dias das janelas conferidas — é isto que se compara com os dias do mês. */
  diasConferidos: number;
  /** janelas em `fecha` ou `rendimento`. */
  fecham: number;
  naoFecham: JanelaDaRegua[];
  comRendimento: JanelaDaRegua[];
  /** leituras excluídas por hora (depois de `HORA_LIMITE_SP`). */
  foraDeHora: LeituraForaDeHora[];
  /** dias sem linha que ainda não encontraram o dia com lançamento que os explique. */
  emAberto: JanelaEmAberto[];
  /** o primeiro e o último dia conferidos. */
  de: string;
  ate: string;
}

const cent = (n: number) => Number(n.toFixed(2));

/**
 * A leitura vale como «fim do dia anterior» se foi ANTES desta hora de São Paulo. O worker lê às
 * 06:10; até as 09:00 a conta ainda não viu o movimento do dia útil (PIX de madrugada é o furo
 * conhecido de `pontasDoMes.ts`). A de 11:40 de 09/09/2026 é o caso que fez esta regra.
 */
export const HORA_LIMITE_SP = 9;

const horaSp = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" });

/** A leitura caiu depois de `HORA_LIMITE_SP` em São Paulo. `null` (não sei quando) é aceito. */
export function foraDeHora(lidoEm: string | null): boolean {
  if (lidoEm === null) return false;
  const d = new Date(lidoEm);
  if (Number.isNaN(d.getTime())) return false;
  return Number(horaSp.format(d)) >= HORA_LIMITE_SP;
}

/**
 * Teto do rendimento da aplicação por dia, sobre o saldo do início da janela: 0,1 % ao dia é
 * quase o dobro do CDI de 2026 (~15 % a.a. ≈ 0,055 % ao dia) — folga para o CONTAMAX varrer o
 * saldo inteiro à noite. Diferença positiva até aqui não é linha faltando; acima, é.
 */
export const TETO_RENDIMENTO_DIARIO = 0.001;

/** O dia seguinte em ISO, pelo relógio UTC — a data é civil, sem fuso. */
export function diaSeguinte(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** O dia anterior em ISO — a data civil que a leitura das 06:10 descreve. */
export function diaAnterior(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function reguaDiaria(
  leituras: readonly LeituraDiaria[],
  linhas: readonly Pick<LinhaDeCaixa, "data" | "valor" | "entrou" | "balde">[],
  contasDaUnidade: number,
  tolerancia = 0.01,
  tetoRendimentoDiario = TETO_RENDIMENTO_DIARIO,
): ReguaDiaria | null {
  if (!(contasDaUnidade > 0)) return null;
  const porDia = new Map<string, number>();
  const foraDeHoraLista: LeituraForaDeHora[] = [];
  for (const l of leituras) {
    if (l.contas !== contasDaUnidade) continue;
    if (foraDeHora(l.lidoEm)) { foraDeHoraLista.push({ dia: l.data, lidoEm: l.lidoEm! }); continue; }
    porDia.set(l.data, l.caixa);
  }

  const mov = new Map<string, { mov: number; qtd: number }>();
  for (const l of linhas) {
    if (l.balde === "bolso") continue;
    const m = mov.get(l.data) ?? { mov: 0, qtd: 0 };
    m.mov += l.entrou ? l.valor : -l.valor;
    m.qtd += 1;
    mov.set(l.data, m);
  }

  const dias = [...porDia.keys()].sort();
  const janelas: JanelaDaRegua[] = [];
  const emAberto: JanelaEmAberto[] = [];

  // Uma janela pendente junta dias SEM linha até o próximo dia COM linha; fecha ali.
  let pendente: { de: string; ate: string; dias: number; saldoInicial: number; delta: number; mov: number; qtd: number } | null = null;
  const fechar = (p: NonNullable<typeof pendente>) => {
    const delta = cent(p.delta);
    const dif = cent(delta - p.mov);
    const teto = Math.abs(p.saldoInicial) * tetoRendimentoDiario * p.dias;
    const estado: EstadoDaJanela = Math.abs(dif) <= tolerancia ? "fecha"
      : dif > 0 && dif <= teto ? "rendimento"
      : "nao-fecha";
    janelas.push({ de: p.de, ate: p.ate, dias: p.dias, delta, mov: cent(p.mov), qtd: p.qtd, dif, estado });
  };
  const abandonar = (p: NonNullable<typeof pendente>) => {
    // sem linha e sem movimento é um dia que fecha; com movimento e sem linha, fica em aberto
    if (Math.abs(cent(p.delta)) <= tolerancia) fechar(p);
    else emAberto.push({ de: p.de, ate: p.ate, dias: p.dias, delta: cent(p.delta) });
  };

  for (const dia of dias) {
    const seguinte = diaSeguinte(dia);
    if (!porDia.has(seguinte)) {
      if (pendente) { abandonar(pendente); pendente = null; }
      continue;
    }
    const delta = porDia.get(seguinte)! - porDia.get(dia)!;
    const m = mov.get(dia) ?? { mov: 0, qtd: 0 };
    if (pendente && diaSeguinte(pendente.ate) !== dia) { abandonar(pendente); pendente = null; }
    if (!pendente) pendente = { de: dia, ate: dia, dias: 1, saldoInicial: porDia.get(dia)!, delta: 0, mov: 0, qtd: 0 };
    else { pendente.ate = dia; pendente.dias += 1; }
    pendente.delta += delta;
    pendente.mov += m.mov;
    pendente.qtd += m.qtd;
    if (m.qtd > 0) { fechar(pendente); pendente = null; }
  }
  if (pendente) abandonar(pendente);

  if (janelas.length === 0 && emAberto.length === 0) return null;
  const naoFecham = janelas.filter((j) => j.estado === "nao-fecha");
  const comRendimento = janelas.filter((j) => j.estado === "rendimento");
  const todas = [...janelas, ...emAberto].sort((a, b) => a.de.localeCompare(b.de));
  return {
    janelas,
    diasConferidos: janelas.reduce((s, j) => s + j.dias, 0),
    fecham: janelas.length - naoFecham.length,
    naoFecham,
    comRendimento,
    foraDeHora: foraDeHoraLista,
    emAberto,
    de: todas[0].de,
    ate: todas[todas.length - 1].ate,
  };
}
