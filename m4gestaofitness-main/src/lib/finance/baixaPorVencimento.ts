/**
 * Baixa de parcela por vencimento — PRESUNÇÃO DE LEITURA, nunca de escrita.
 *
 * `financiamento_parcelas.status = 'paga'` só é escrito pela importação do PDF
 * do banco. Entre a posição do documento (`saldo_devedor_em`) e hoje, as
 * parcelas em débito automático já saíram da conta mas continuam `a_pagar` —
 * o app afirmava dívida a mais do que existe.
 *
 * A presunção vive SÓ no caminho de leitura: nenhum UPDATE, nenhuma migração,
 * nenhum job. Se o app gravasse, a próxima reimportação do PDF entraria em
 * conflito com um fato que o app inventou. Quando o PDF novo chega, a
 * presunção some sozinha — as parcelas viram `paga` de verdade.
 *
 * Uma parcela é presumida paga quando as QUATRO condições valem juntas:
 *   1. o contrato está `ativo`;
 *   2. `parcela.status === 'a_pagar'` (paga, paga_parcial e quitada_antecipado
 *      nunca entram — já têm tratamento próprio);
 *   3. `parcela.vencimento > contrato.saldo_devedor_em` — ESTRITAMENTE maior:
 *      se venceu na data da posição ou antes e o banco ainda a lista como
 *      aberta, é o banco dizendo que ela está aberta — respeite;
 *   4. `parcela.vencimento <= hoje`.
 *
 * Contrato sem `saldo_devedor_em` não tem baseline do banco: não presume nada.
 *
 * `hoje` entra como parâmetro `YYYY-MM-DD`, calculado por quem chama — no
 * servidor, em America/Sao_Paulo (ver `hojeSaoPaulo`). A função em si é pura.
 */

export interface ContratoPosicao {
  id: string;
  status?: string | null;
  /** Data da posição do cronograma vigente (vem do PDF do banco). */
  saldo_devedor_em?: string | null;
}

export interface ParcelaBaixa {
  id: string;
  financiamento_id: string;
  status?: string | null;
  /** ISO 'YYYY-MM-DD'. */
  vencimento: string;
  valor_parcela: unknown;
  amortizacao: unknown;
  encargos_remuneratorios: unknown;
  saldo_atual: unknown;
}

export interface BaixaPresumida {
  quantidade: number;
  /** Soma de `valor_parcela` — o que efetivamente saiu do caixa. */
  valorParcela: number;
  /** Soma de `amortizacao` — principal devolvido. */
  amortizacao: number;
  /** Soma de `encargos_remuneratorios` — juros embutidos. */
  encargos: number;
  /**
   * Soma de `saldo_atual` — o valor presente das parcelas na data da posição.
   * É por quanto o saldo devedor cai: no banco vale, por contrato,
   * Σ saldo_atual das a_pagar = saldo_devedor.
   */
  saldoAtual: number;
  /** Vencimento mais recente entre as presumidas. */
  ultimoVencimento: string | null;
  ids: string[];
}

const num = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/* ------------------------- freio da presunção ------------------------- */

/**
 * A presunção só é honesta PERTO da posição do banco. Dois patamares:
 *
 * DIAS_POSICAO_ENVELHECIDA (45) — a partir daí a tela AVISA. O ciclo do
 * Documento Descritivo do Crédito é mensal: 45 dias sem reimportar significa
 * que um vencimento inteiro passou sem o PDF novo.
 *
 * DIAS_PRESUNCAO_MAXIMA (90) — a partir daí a presunção PARA para o contrato.
 * Três ou mais parcelas presumidas deixam de ser "está em débito automático"
 * e viram chute: nesse intervalo a chance de uma não ter debitado (falta de
 * saldo, renegociação, contrato alterado) deixa de ser desprezível. O
 * contrato volta a mostrar o número cru do banco — e, como as parcelas dele
 * deixam de ser presumíveis, a trava de fechamento volta a disparar sozinha:
 * o app para de disfarçar e pede o PDF novo.
 */
export const DIAS_POSICAO_ENVELHECIDA = 45;
export const DIAS_PRESUNCAO_MAXIMA = 90;

/** Dias de `a` até `b` (datas ISO 'YYYY-MM-DD'; negativo quando b < a). */
export function diasEntreDatas(a: string, b: string): number {
  const utc = (s: string) =>
    Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  return Math.round((utc(b.slice(0, 10)) - utc(a.slice(0, 10))) / 86_400_000);
}

/** Idade da posição do banco em dias. Null quando não há posição. */
export function idadeDaPosicao(saldoDevedorEm: string | null | undefined, hoje: string): number | null {
  if (!saldoDevedorEm) return null;
  return diasEntreDatas(String(saldoDevedorEm).slice(0, 10), hoje);
}

/**
 * "Hoje" em America/Sao_Paulo, como 'YYYY-MM-DD'.
 * `new Date().toISOString().slice(0,10)` devolve a data em UTC — depois das
 * 21h (UTC-3) vira o dia seguinte e a presunção passaria a valer cedo demais.
 */
export function hojeSaoPaulo(agora: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(agora);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * "Agora" em America/Sao_Paulo, como 'HH:MM'.
 * Sem `timeZone` explícito o Node formata no fuso do PROCESSO. A Vercel roda
 * em UTC e não deixa cadastrar `TZ` — é nome reservado —, então a hora sairia
 * três horas adiantada para quem lê no Brasil. Na Lovable saía certa por
 * acidente, porque lá o processo já rodava em São Paulo.
 */
export function horaSaoPaulo(quando: Date = new Date()): string {
  return quando.toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * As condições 3 e 4 isoladas — reutilizada pela trava de fechamento.
 * O teto de 90 dias vale aqui dentro, então a trava de fechamento VOLTA a
 * disparar sozinha para o contrato cuja posição envelheceu demais.
 */
export function ehVencimentoPresumivel(
  saldoDevedorEm: string | null | undefined,
  vencimento: string,
  hoje: string,
): boolean {
  if (!saldoDevedorEm) return false; // sem posição do banco, sem baseline
  const em = String(saldoDevedorEm).slice(0, 10);
  const v = String(vencimento).slice(0, 10);
  if (diasEntreDatas(em, hoje) > DIAS_PRESUNCAO_MAXIMA) return false; // posição velha demais: não presume
  return v > em && v <= hoje;
}

export function ehParcelaPresumidaPaga(
  parcela: Pick<ParcelaBaixa, "status" | "vencimento">,
  contrato: ContratoPosicao | undefined,
  hoje: string,
): boolean {
  if (!contrato || (contrato.status ?? "ativo") !== "ativo") return false;
  if (parcela.status !== "a_pagar") return false;
  return ehVencimentoPresumivel(contrato.saldo_devedor_em, parcela.vencimento, hoje);
}

export function presumirBaixas(
  contratos: readonly ContratoPosicao[],
  parcelas: readonly ParcelaBaixa[],
  hoje: string,
): BaixaPresumida {
  const porId = new Map(contratos.map((c) => [c.id, c]));
  const out: BaixaPresumida = {
    quantidade: 0,
    valorParcela: 0,
    amortizacao: 0,
    encargos: 0,
    saldoAtual: 0,
    ultimoVencimento: null,
    ids: [],
  };
  for (const p of parcelas) {
    if (!ehParcelaPresumidaPaga(p, porId.get(p.financiamento_id), hoje)) continue;
    out.quantidade += 1;
    out.valorParcela += num(p.valor_parcela);
    out.amortizacao += num(p.amortizacao);
    out.encargos += num(p.encargos_remuneratorios);
    out.saldoAtual += num(p.saldo_atual);
    const v = String(p.vencimento).slice(0, 10);
    if (out.ultimoVencimento === null || v > out.ultimoVencimento) out.ultimoVencimento = v;
    out.ids.push(p.id);
  }
  return out;
}
