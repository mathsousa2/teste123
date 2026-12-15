/**
 * Trava de fechamento: o cronograma do banco envelhecendo em silêncio.
 *
 * `financiamento_parcelas.status = 'paga'` só é escrito pela importação do PDF
 * do banco; fechar o mês não faz o "já pago" andar. A trava nasceu para evitar
 * que o "já pago" congelasse enquanto o débito acontece de verdade na conta.
 *
 * Desde 21/08/2026 a LEITURA presume pagas as parcelas vencidas depois da
 * posição do banco (débito automático — ver baixaPorVencimento.ts), então o
 * "já pago" não congela mais por causa delas. O que ainda congela é a parcela
 * do mês fechado que a presunção NÃO cobre: vencida na data da posição ou
 * antes (o banco está dizendo que ela está aberta), com vencimento depois de
 * hoje, ou de contrato sem posição nenhuma do banco.
 *
 * A trava, portanto, só levanta o contrato que tem, no mês fechado, alguma
 * parcela `a_pagar` fora do alcance da presunção na data do fechamento.
 *
 * Aqui só mora a decisão (pura e testável). Quem lê o banco e decide barrar é
 * `setMonthClose`, em freeze.functions.ts.
 */

import { ehVencimentoPresumivel } from "./baixaPorVencimento";
import { janelaCompetencia } from "@/lib/integrations/evoCompetencia";

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export type ContratoParaFechamento = {
  id: string;
  label?: string | null;
  nro_contrato: string;
  status?: string | null;
  /** Data da posição do cronograma vigente (vem do PDF do banco). */
  saldo_devedor_em?: string | null;
  /**
   * Quando o cronograma foi reimportado do PDF. É a MESMA base do selo de
   * "cronograma desatualizado" da tela — e a única que serve de baseline para
   * amortização, porque `saldo_devedor_em` é reescrito pelo próprio ato de amortizar.
   */
  cronograma_importado_em?: string | null;
};

export type ContratoAtrasado = {
  id: string;
  nome: string;
  /** ISO 'YYYY-MM-DD', ou null quando o contrato nunca teve cronograma importado. */
  em: string | null;
};

export function nomeDoContrato(c: ContratoParaFechamento): string {
  return c.label?.trim() || c.nro_contrato;
}

/** Último dia do mês em ISO — o cronograma precisa alcançar essa data. */
export function ultimoDiaDoMes(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month + 1, 0));
  return d.toISOString().slice(0, 10);
}

export function dataBr(iso: string | null): string {
  if (!iso) return "sem data";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function mesAnoBr(year: number, month: number): string {
  return `${MESES[month] ?? month + 1}/${year}`;
}

/** Parcela no recorte mínimo que a trava precisa para decidir. */
export type ParcelaParaFechamento = {
  financiamento_id: string;
  status?: string | null;
  /** ISO 'YYYY-MM-DD'. */
  vencimento: string;
};

/**
 * Contratos atrasados para o fechamento de `year/month`: os que têm, no mês
 * fechado, alguma parcela `a_pagar` que a baixa por vencimento NÃO consegue
 * presumir paga em `hoje` (data do fechamento, em America/Sao_Paulo).
 *
 * Se todas as parcelas do mês são presumíveis, o "já pago" não congela e o
 * fechamento passa direto — a presunção cobre exatamente o motivo da trava.
 */
export function contratosComCronogramaAtrasado(
  contratos: ContratoParaFechamento[],
  parcelas: ParcelaParaFechamento[],
  year: number,
  month: number,
  hoje: string,
): ContratoAtrasado[] {
  const limite = ultimoDiaDoMes(year, month);
  const ini = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  return contratos
    .filter((c) => (c.status ?? "ativo") === "ativo")
    .map((c) => ({
      id: c.id,
      nome: nomeDoContrato(c),
      em: c.saldo_devedor_em ? String(c.saldo_devedor_em).slice(0, 10) : null,
    }))
    .filter((c) =>
      parcelas.some((p) => {
        if (p.financiamento_id !== c.id) return false;
        if ((p.status ?? "a_pagar") !== "a_pagar") return false;
        const v = String(p.vencimento).slice(0, 10);
        if (v < ini || v > limite) return false; // só o mês fechado interessa
        return !ehVencimentoPresumivel(c.em, v, hoje);
      }),
    )
    .sort((a, b) => (a.em ?? "").localeCompare(b.em ?? ""));
}

/** Aviso — não bloqueio. Diz a data do documento, o mês e onde mexer. */
export function mensagemCronogramaAtrasado(
  atrasados: ContratoAtrasado[],
  year: number,
  month: number,
): string | null {
  if (!atrasados.length) return null;
  const maisAntigo = atrasados[0]!.em;
  const lista = atrasados.map((c) => `${c.nome} (${dataBr(c.em)})`).join(", ");
  return (
    `O cronograma do Santander é de ${dataBr(maisAntigo)} e você está fechando ${mesAnoBr(year, month)}. ` +
    `As parcelas do mês ainda constam como "a pagar" — reimporte o Documento Descritivo do Crédito ` +
    `antes de fechar, ou o "já pago" vai congelar. Contratos atrasados: ${lista}.`
  );
}

/** Os dois casos podem coexistir; quando coexistem, o dono vê os dois. */
export function juntarAvisos(...msgs: (string | null | undefined)[]): string | null {
  const out = msgs.filter((m): m is string => !!m);
  return out.length ? out.join("\n\n") : null;
}

/**
 * A mensagem de erro do fechamento é um dos avisos das travas a/b/c/d/e/f (possivelmente
 * colados com "\n\n" por `juntarAvisos` — o primeiro da fila abre a string).
 * A tela usa isto para abrir o painel "Fechar mesmo assim" em QUALQUER um
 * deles, não só no de amortização. Os dois da trava (d), os três da (e) e os dois da (f) começam
 * pelas constantes que a própria mensagem usa (`PREFIXO_*`, abaixo): o que imprime é o que detecta.
 */
export function ehAvisoDeFechamento(msg: string): boolean {
  return (
    msg.startsWith("Houve amortização extraordinária") ||
    msg.startsWith("O cronograma do Santander é de") ||
    msg.startsWith("O saldo devedor registrado não fecha") ||
    msg.startsWith(PREFIXO_EXTRATO_INCOMPLETO) ||
    msg.startsWith(PREFIXO_SEM_EXTRATO) ||
    msg.startsWith(PREFIXO_EVO)
  );
}

/* ============ Amortização extraordinária sem reimportação ============ */

export type AmortizacaoParaFechamento = {
  financiamento_id: string;
  /** Dia do pagamento (ISO). */
  data_pagamento: string;
  /** Quando o registro entrou no sistema (ISO timestamp). */
  created_at: string;
};

/**
 * Contratos que amortizaram no mês e NÃO tiveram o cronograma reimportado depois.
 *
 * A regra antiga comparava `saldo_devedor_em < data_pagamento` — nunca disparava:
 * `registrar_amortizacao_lote` grava `saldo_devedor_em = _data_pagamento` no mesmo ato,
 * então a comparação estrita é sempre falsa. O baseline correto é a data de importação.
 */
export function amortizacoesSemReimportacao(
  contratos: ContratoParaFechamento[],
  amorts: AmortizacaoParaFechamento[],
): string[] {
  const out = new Set<string>();
  for (const a of amorts) {
    const c = contratos.find((x) => x.id === a.financiamento_id);
    if (!c) continue;
    const imp = c.cronograma_importado_em ? String(c.cronograma_importado_em) : null;
    if (!imp || imp < String(a.created_at)) out.add(nomeDoContrato(c));
  }
  return [...out];
}

/* ============ Invariante: saldo devedor × parcelas em aberto ============ */

export type ContratoDivergente = { id: string; nome: string; diferenca: number };

const TOL_SALDO = 1; // um real

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

/**
 * `saldo_atual` de cada parcela é a fatia de PRINCIPAL, então a soma das parcelas em
 * aberto tem que fechar com o `saldo_devedor` do contrato. Uma amortização quebra isso:
 * o RPC baixa o saldo pelo `valor_pago` inteiro e não recalcula parcela nenhuma —
 * quem reamortiza é o banco, e a fonte é o PDF. Não recalculamos: expomos a diferença.
 */
export function contratosComSaldoDivergente(
  contratos: ContratoParaFechamento[],
  somaAbertaPorContrato: Map<string, number>,
  saldoPorContrato: Map<string, number | null>,
): ContratoDivergente[] {
  const out: ContratoDivergente[] = [];
  for (const c of contratos) {
    if ((c.status ?? "ativo") !== "ativo") continue;
    const soma = somaAbertaPorContrato.get(c.id);
    const saldo = saldoPorContrato.get(c.id);
    if (soma === undefined || saldo === null || saldo === undefined) continue;
    if (!Number.isFinite(soma) || !Number.isFinite(saldo) || saldo === 0) continue;
    const dif = saldo - soma;
    if (Math.abs(dif) > TOL_SALDO) out.push({ id: c.id, nome: nomeDoContrato(c), diferenca: dif });
  }
  return out.sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca));
}

export function mensagemSaldoDivergente(divergentes: ContratoDivergente[]): string | null {
  if (!divergentes.length) return null;
  const lista = divergentes
    .map((d) => `${d.nome} (${d.diferenca > 0 ? "+" : "\u2212"}${brl(Math.abs(d.diferenca))})`)
    .join(", ");
  return (
    "O saldo devedor registrado não fecha com a soma das parcelas em aberto — " +
    "sinal de amortização registrada sem o cronograma novo do banco. " +
    `Reimporte o Documento Descritivo do Crédito. Diferenças: ${lista}.`
  );
}

/* ============ Trava (d): o extrato do mês incompleto ou ausente ============ */

/**
 * A quarta trava (leva 4b, 15/09/2026), na forma das três acima: aviso + `force` só para admin.
 *
 * 🔴 POR QUÊ. O fechamento GRAVA o caixa do mês (`fechamento/snapshot.ts`) e o portal declara
 * «números gravados no fechamento». `caixaMedido` exige só «há conta e há linha no mês» — e continua
 * exigindo, a trava é aditiva: extrato importado até o dia 12 virava snapshot DEFINITIVO de caixa —
 * recebimentos, pagamentos, caixa gerado e distribuível parciais, publicados como inteiros. E extrato
 * nenhum virava «não medido» em silêncio. A trava AVISA; com `force` o caixa parcial é gravado do mesmo
 * jeito, e a observação registra até onde o extrato ia.
 *
 * Três estados, e §3 em cada um («não sei» ≠ «não há» ≠ «não tem»):
 *   - `contas = 0` → a unidade ainda não tem contraparte bancária (Taipas, §1.1). É «não tem»: NÃO
 *     avisa; o snapshot grava caixa `null` como sempre;
 *   - `contas > 0 ∧ lancamentos = 0` → extrato não importado. É «não sei»: avisa, porque o caixa iria
 *     como «não medido» e o distribuível como «—» sem ninguém ter escolhido isso;
 *   - `contas > 0 ∧ lancamentos > 0 ∧ extratoAte < último dia − folga` → extrato incompleto: avisa,
 *     porque o caixa gravado seria parcial.
 *
 * Aqui só mora a decisão (pura e testável), como nas outras três. Quem lê o banco é
 * `previaDoFechamento` (`fechamento/snapshot.server.ts`); quem barra é `setMonthClose`; quem mostra
 * o aviso ANTES do clique é o diálogo do Resumo, pela MESMA função — uma régua, dois consumidores.
 */

/**
 * A folga no fim do mês, em dias: extrato que alcança `último dia − 3` conta como inteiro. Bancos
 * não lançam em sábado, domingo nem feriado, e o fim do mês cai neles com frequência — sem a folga,
 * um mês importado inteiro no dia útil seguinte seria acusado de parcial. Três dias cobrem
 * sábado + domingo + um feriado emendado. Parâmetro declarado, não medido (leva 4b).
 *
 * ⚠️ Limitação declarada: a régua mede a ÚLTIMA LINHA do extrato (`extratoAte`, caixa/dfc.ts), não
 * até onde a sincronização foi. Um mês inteiro sem movimento nos últimos quatro dias seria acusado de
 * parcial — e o `force` registraria «caixa parcial» falso. `banco_sync_execucoes.janela_ate` seria a
 * régua direta; trocar a fonte é outra leva.
 */
export const FOLGA_FIM_DO_MES_DIAS = 3;

/** O dia (ISO) até onde o extrato precisa alcançar para o mês contar como inteiro. */
export function limiteDoExtrato(year: number, month: number): string {
  // dia 0 é o último dia de `month`; dia −3 é três dias antes dele (Date.UTC normaliza).
  return new Date(Date.UTC(year, month + 1, -FOLGA_FIM_DO_MES_DIAS)).toISOString().slice(0, 10);
}

/**
 * O extrato do mês está INCOMPLETO: há linha, e a última é anterior ao limite.
 * `null` (sem linha) NÃO é «incompleto» — é «sem extrato», outro estado com o próprio aviso.
 */
export function extratoIncompleto(extratoAte: string | null, year: number, month: number): boolean {
  if (extratoAte === null) return false;
  return extratoAte.slice(0, 10) < limiteDoExtrato(year, month);
}

/** O que a trava (d) precisa saber do extrato do mês — `previaDoFechamento` mede; aqui só se decide. */
export type MedidasDoExtrato = {
  /** Contas bancárias ativas da unidade. 0 = ainda não tem contraparte bancária («não tem»). */
  contas: number;
  /** Linhas do extrato no mês. 0 com conta = extrato não importado («não sei»). */
  lancamentos: number;
  /** A última data entre as linhas (`extratoAte` de caixa/dfc.ts). `null` sem linha. */
  extratoAte: string | null;
};

export type EstadoDoExtrato = "inteiro" | "incompleto" | "sem-extrato" | "sem-conta";

export interface TravaDoExtrato {
  estado: EstadoDoExtrato;
  /** O aviso que barra o fechamento sem `force`. `null` = passa. */
  aviso: string | null;
  /** O que entra na observação quando o admin força — como a/b/c registram. */
  observacao: string | null;
}

const PREFIXO_EXTRATO_INCOMPLETO = "O extrato de ";
const PREFIXO_SEM_EXTRATO = "Não há extrato importado em ";
/** Os três avisos da trava (e) e os dois da (f) abrem com o mesmo prefixo — «O EVO de setembro/2026 …». */
const PREFIXO_EVO = "O EVO de ";

/* ============ As frases automáticas do «Fechar mesmo assim» ============ */

/**
 * Quando o admin força o fechamento por cima de uma trava, `setMonthClose` grava na observação
 * uma frase por trava (a/b/c/d/e/f) — «Fechado com o extrato até 18/09/2026 — caixa parcial.» —,
 * colada ao texto dele por " — ". A frase descreve o ESTADO daquele fechamento; reaberto o mês,
 * ela deixa de ser verdade, e o caminho normal da trava (d) é justamente «força, importa o resto
 * do extrato, reabre, fecha de novo»: sem limpar, a linha guardaria «caixa parcial» ao lado de um
 * snapshot inteiro (achado da revisão da leva 4b, 15/09/2026). `reopenMonth` passa a observação
 * por `semFrasesAutomaticas`; o texto do admin fica.
 *
 * 🔴 Quem ESCREVE a frase é `FRASES_DO_FORCE`, e quem a RECONHECE é `RE_FRASES_DO_FORCE`, ao lado,
 * com a mesma cabeça — o que imprime é o que detecta. Cada expressão vai até o ponto final que
 * antecede o próximo " — " (ou o fim), porque nome de contrato pode ter ponto no meio.
 */
export const FRASES_DO_FORCE = {
  amortizacao: (nomes: string) =>
    `Fechado sem reimportação do cronograma após amortização extraordinária em ${nomes}.`,
  cronograma: (mesAno: string, lista: string) =>
    `Fechado com o cronograma do banco anterior a ${mesAno} (${lista}).`,
  saldo: (lista: string) => `Fechado com saldo divergente das parcelas em aberto (${lista}).`,
  semExtrato: () => "Fechado sem extrato do mês — caixa não medido.",
  extratoParcial: (dataAte: string) => `Fechado com o extrato até ${dataAte} — caixa parcial.`,
  evoSemCorrida: (mesAno: string) =>
    `Fechado sem o EVO de ${mesAno} inteiro por competência (Vendas e inadimplência como estavam em Lançamentos).`,
  evoAntesDoFim: (dataEm: string) =>
    `Fechado com o EVO importado em ${dataEm}, antes do fim do mês.`,
  /** Trava (e), estado «parcial» (leva 2e): a corrida por competência começou e não chegou ao fim. */
  evoParcial: (mesAno: string) => `Fechado com o EVO de ${mesAno} importado pela metade.`,
  /** Trava (f) (leva 2e): a corrida está inteira, mas Lançamentos não recebeu o «Substituir». */
  evoNaoLancado: (mesAno: string, lista: string) =>
    `Fechado com o EVO de ${mesAno} importado mas não lançado (${lista}).`,
  /** Trava (f), estado «manual»: alguém digitou por cima do EVO depois da corrida. */
  evoPorCima: (linhas: string, mesAno: string) =>
    `Fechado com ${linhas} à mão por cima do EVO de ${mesAno}.`,
} as const;

/**
 * «setembro/2026» como `mesAnoBr` escreve: letras minúsculas (com ç) e o ano. Fechar o pedaço
 * variável em vez de `.*?` impede a expressão de atravessar um « — » e engolir o texto do admin
 * entre duas frases automáticas.
 */
const MES_ANO = "[a-zç]+\\/\\d{4}";

const RE_FRASES_DO_FORCE: readonly RegExp[] = [
  /Fechado sem reimportação do cronograma após amortização extraordinária em .*?\.(?= — |$)/gsu,
  /Fechado com o cronograma do banco anterior a .*?\)\.(?= — |$)/gsu,
  /Fechado com saldo divergente das parcelas em aberto \(.*?\)\.(?= — |$)/gsu,
  /Fechado sem extrato do mês — caixa não medido\./gu,
  /Fechado com o extrato até \d{2}\/\d{2}\/\d{4} — caixa parcial\./gu,
  /Fechado sem o EVO de .*? inteiro por competência \(Vendas e inadimplência como estavam em Lançamentos\)\./gsu,
  /Fechado com o EVO importado em \d{2}\/\d{2}\/\d{4}, antes do fim do mês\./gu,
  new RegExp(`Fechado com o EVO de ${MES_ANO} importado pela metade\\.`, "gu"),
  new RegExp(`Fechado com o EVO de ${MES_ANO} importado mas não lançado \\([^()]*\\)\\.`, "gu"),
  new RegExp(`Fechado com (?:Vendas|Inadimplência|Vendas e Inadimplência) à mão por cima do EVO de ${MES_ANO}\\.`, "gu"),
];

export function semFrasesAutomaticas(observacao: string | null | undefined): string | null {
  if (!observacao) return null;
  let out = observacao;
  for (const re of RE_FRASES_DO_FORCE) out = out.replace(re, "");
  // sobra de separadores: " —  — ", " — " nas pontas, espaços
  out = out.replace(/( — )+/g, " — ").replace(/^ — | — $/g, "").trim();
  return out.length ? out : null;
}

export function travaDoExtrato(m: MedidasDoExtrato, year: number, month: number): TravaDoExtrato {
  if (m.contas === 0) return { estado: "sem-conta", aviso: null, observacao: null };
  if (m.lancamentos === 0 || m.extratoAte === null) {
    return {
      estado: "sem-extrato",
      aviso:
        `${PREFIXO_SEM_EXTRATO}${mesAnoBr(year, month)} — o caixa seria gravado como «não medido» ` +
        "e o distribuível ficaria «—». Importe o extrato antes de fechar.",
      observacao: FRASES_DO_FORCE.semExtrato(),
    };
  }
  if (extratoIncompleto(m.extratoAte, year, month)) {
    return {
      estado: "incompleto",
      aviso:
        `${PREFIXO_EXTRATO_INCOMPLETO}${mesAnoBr(year, month)} vai até ${dataBr(m.extratoAte)} — ` +
        "o caixa gravado ficaria parcial. Importe o extrato até o fim do mês antes de fechar.",
      observacao: FRASES_DO_FORCE.extratoParcial(dataBr(m.extratoAte)),
    };
  }
  return { estado: "inteiro", aviso: null, observacao: null };
}

/* ============ Trava (e): o EVO do mês importado por competência, DEPOIS do fim do mês ============ */

/**
 * A quinta trava (leva 2d, 16/09/2026), na forma da (d): aviso + `force` só para admin.
 *
 * 🔴 POR QUÊ. `setMonthClose` grava Vendas e Inadimplência do que estiver em `monthly_entries` — e
 * o que está lá é o que o último «Substituir» da Integração EVO deixou. Em setembro/2026 as três
 * unidades tinham o dump de 16/09 (parcial: 1.041, 594 e 953 recebíveis contra ~1.800 de um mês
 * inteiro), e nada impedia fechar o mês com ele: a (d) olha o extrato, não o EVO. A competência de
 * um mês só está inteira quando a corrida completa de `competenceDate` TERMINOU depois das 00:00
 * de São Paulo do dia 1 do mês seguinte — antes disso o EVO ainda podia receber venda daquele mês.
 *
 * Cinco estados, e §3 em cada um («não sei» ≠ «não há» ≠ «não tem»):
 *   - `temChave = false` → a unidade não tem chave do EVO configurada. É «não tem», como
 *     `contas = 0` na (d): NÃO avisa;
 *   - `corridaCompletaEm = null` e `corridaParcialIniciadaEm` com data → a corrida por competência
 *     COMEÇOU e não chegou ao fim (`complete = false`: parou por orçamento, ou a varredura deu erro).
 *     Estado `parcial` (leva 2e): o aviso diz QUANDO começou e manda «Continuar de onde parou» — o
 *     botão que a Integração EVO já tem. Até a 2d isto caía em `sem-corrida`, e o texto dizia «não
 *     está importado por inteiro» para não afirmar «não há» onde o dado dizia «não sei se está inteiro»;
 *   - `corridaCompletaEm = null` e nenhuma parcial → nenhuma corrida por competência do mês: nunca
 *     importado, ou importado só por recebimento (o regime antigo, sem linha em `evo_dump_runs`).
 *     Estado `sem-corrida`: «não sei», avisa;
 *   - corrida completa terminada ANTES do fim do mês → avisa: a competência ainda podia mudar. O
 *     aviso diz A PARTIR DE QUANDO reimportar (o dia 1 seguinte): enquanto o mês corre, reimportar
 *     devolve o mesmo aviso com a data de hoje e gasta cota do EVO (100 requisições/dia);
 *   - corrida completa terminada no dia 1 do mês seguinte (00:00 SP) ou depois → passa.
 *
 * ⚠️ A régua é o `finished_at` da corrida, não o `dumped_at` das linhas (que a leva 2d passou a
 * renovar, mas que não diz se a corrida chegou ao fim). Quem mede é `lerCaixaDoMes` (já lê
 * `evo_dump_runs` para o «a receber») via `previaDoFechamento`; quem barra é `setMonthClose`; quem
 * mostra antes do clique é o diálogo do Resumo, pela mesma `avisos` da (d).
 *
 * ⚠️ Limitação declarada (registro da leva 2d): `finished_at` é o FIM da corrida — uma corrida que
 * começa 23:50 SP de 30/09 e termina 00:05 de 01/10 passa, embora as primeiras páginas tenham sido
 * lidas antes do fim do mês; `started_at` seria a régua estrita (já chega em `lerCaixaDoMes`; trocar a
 * régua é decisão, não leva). A segunda limitação da 2d — a trava media a IMPORTAÇÃO, não o
 * «Substituir» — virou a trava (f), abaixo.
 */
export type MedidasDoEvo = {
  /** A unidade tem chave do EVO (`evo_credentials.secret_id`). `false` = «não tem»: não se avisa. */
  temChave: boolean;
  /** `finished_at` (ISO) da corrida COMPLETA de `competenceDate` do mês. `null` = nenhuma completa. */
  corridaCompletaEm: string | null;
  /**
   * `started_at` (ISO) da corrida de `competenceDate` do mês que NÃO chegou ao fim (`complete = false`).
   * `null` = não há corrida parcial. Há UMA linha por (unidade, mês, campo) em `evo_dump_runs`, então
   * completa e parcial são excludentes: uma reimportação que parou pela metade apaga a completa.
   */
  corridaParcialIniciadaEm: string | null;
};

export type EstadoDoEvo = "ok" | "antes-do-fim" | "parcial" | "sem-corrida" | "sem-chave";

export interface TravaDoEvo {
  estado: EstadoDoEvo;
  /** O aviso que barra o fechamento sem `force`. `null` = passa. */
  aviso: string | null;
  /** O que entra na observação quando o admin força — como a/b/c/d registram. */
  observacao: string | null;
}

/**
 * O instante (ISO, UTC) das 00:00 de São Paulo do dia 1 do mês seguinte — o fim do mês de
 * competência. É o MESMO `fimIso` da janela do importador (`janelaCompetencia`): uma régua, não duas.
 */
export function fimDoMesSp(year: number, month: number): string {
  return janelaCompetencia(year, month).fimIso;
}

/**
 * «2026-09-16T02:06:20.644+00:00» → «15/09/2026»: a data CIVIL em São Paulo do instante. `dataBr`
 * fatia os dez primeiros caracteres — em instante UTC isso dá o dia de UTC, e 02:06Z de 16/09 é
 * 23:06 de 15/09 no Brasil (medido nas corridas de 16/09).
 */
export function dataBrSaoPaulo(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function travaDoEvo(m: MedidasDoEvo, year: number, month: number): TravaDoEvo {
  if (!m.temChave) return { estado: "sem-chave", aviso: null, observacao: null };
  const mesAno = mesAnoBr(year, month);
  if (m.corridaCompletaEm === null) {
    if (m.corridaParcialIniciadaEm !== null) {
      // A mesma guarda de `Date.parse` da corrida completa, abaixo: data ilegível lança, não passa.
      if (Number.isNaN(Date.parse(m.corridaParcialIniciadaEm))) {
        throw new Error(`travaDoEvo: corridaParcialIniciadaEm ilegível («${m.corridaParcialIniciadaEm}»)`);
      }
      const em = dataBrSaoPaulo(m.corridaParcialIniciadaEm);
      return {
        estado: "parcial",
        aviso:
          `${PREFIXO_EVO}${mesAno} começou a ser importado por competência em ${em} e parou pela ` +
          "metade — em Integração EVO, «Continuar de onde parou» antes de fechar.",
        observacao: FRASES_DO_FORCE.evoParcial(mesAno),
      };
    }
    return {
      estado: "sem-corrida",
      // «não está importado por inteiro», não «não foi importado»: sem linha em `evo_dump_runs` não
      // se sabe se houve importação por recebimento (o regime antigo não deixa linha) — §3.
      aviso:
        `${PREFIXO_EVO}${mesAno} não está importado por inteiro por competência — Vendas e inadimplência ` +
        "seriam gravadas com o que está em Lançamentos. Importe (ou termine de importar) o mês na " +
        "Integração EVO antes de fechar.",
      observacao: FRASES_DO_FORCE.evoSemCorrida(mesAno),
    };
  }
  // Comparação numérica de instantes: os dois ISO podem vir com offsets diferentes («+00:00» do
  // PostgREST, «Z» do JavaScript) — em texto a ordem mentiria.
  const corridaEm = Date.parse(m.corridaCompletaEm);
  // `Date.parse` ilegível dá NaN, e `NaN < x` é `false`: sem a guarda, uma data que não se soube
  // ler passaria como «ok» — «não sei» virando afirmação (§3). Hoje `finished_at` é `timestamptz` e
  // chega em ISO; se um dia não chegar, o erro diz o quê, em vez de fechar o mês em silêncio.
  if (Number.isNaN(corridaEm)) {
    throw new Error(`travaDoEvo: corridaCompletaEm ilegível («${m.corridaCompletaEm}»)`);
  }
  const fim = fimDoMesSp(year, month);
  if (corridaEm < Date.parse(fim)) {
    const em = dataBrSaoPaulo(m.corridaCompletaEm);
    // O dia a partir do qual reimportar vale: a data civil (SP) do MESMO instante que decide a
    // régua — uma régua, não duas.
    const aPartirDe = dataBrSaoPaulo(fim);
    return {
      estado: "antes-do-fim",
      aviso:
        `${PREFIXO_EVO}${mesAno} foi importado em ${em}, antes do fim do mês — a competência ainda ` +
        `podia mudar. Reimporte na Integração EVO a partir de ${aPartirDe}, antes de fechar.`,
      observacao: FRASES_DO_FORCE.evoAntesDoFim(em),
    };
  }
  return { estado: "ok", aviso: null, observacao: null };
}

/* ============ Trava (f): o «Substituir» depois da corrida ============ */

/**
 * A sexta trava (leva 2e, 16/09/2026), na forma da (e): aviso + `force` só para admin.
 *
 * 🔴 POR QUÊ. A (e) mede a IMPORTAÇÃO — a corrida de `evo_dump_runs` chegou ao fim depois do fim do
 * mês. Mas o fechamento grava o que está em `monthly_entries`, e o que está lá é o que o último
 * «Substituir» do diálogo de conferência deixou: corrida inteira sem o «Substituir» fecha o mês com as
 * Vendas de uma importação antiga, ou em branco, ou digitadas à mão — sem aviso. Medido em 16/09: RDP
 * maio/2026 tem corrida completa (15:01 UTC) e NENHUMA linha de Vendas/Inadimplência; junho tem a
 * corrida e as Vendas de 03/07, sem origem registrada. A (f) compara as duas linhas que o «Substituir»
 * grava (`vendas`, `inadimplencia`) com a corrida: `origem` do EVO e `updated_at >= finished_at`.
 *
 * Quatro estados, e §3 em cada um:
 *   - `corridaCompletaEm = null` → a (e) não deu «ok» (sem chave, sem corrida, parcial, antes do fim):
 *     não há corrida com que comparar, e a (e) já avisou. Estado `sem-corrida`, sem aviso — quem chama
 *     (`previaDoFechamento`) passa `null` de propósito quando a (e) não passou;
 *   - alguma das duas linhas NÃO tem `origem in ('evo', 'evo_ajustado')` com `updated_at` na corrida ou
 *     depois, E não é uma digitação POSTERIOR à corrida → `desatualizado`: o aviso diz o que cada uma é
 *     («em branco» = sem linha; «de DD/MM» = do EVO, de uma importação anterior; «digitada à mão» =
 *     `manual` antes da corrida; «marcada «não tem»»; «de DD/MM, sem origem registrada» = `origem` nulo,
 *     anterior à coluna — não se afirma que foi digitada) e manda abrir o diálogo que resolve. 🔴 «Não
 *     tem» e origem nula são `desatualizada` em QUALQUER data, também depois da corrida: um «não tem»
 *     marcado depois da importação é afirmação sobre a linha, não digitação por cima, e o aviso o chama
 *     pelo nome; a origem nula é «não sei quem gravou» — chamá-la de «digitada à mão» seria §3 invertido.
 *     (Hoje nenhum escritor deixa `origem` nula — `upsertEntry`, `evoAplicarNoDre` e
 *     `duplicatePreviousMonth` gravam sempre; as 66 nulas do banco são anteriores à coluna, 15/09.)
 *     Revisão da leva 2e: a primeira versão punha os três em «digitada à mão» depois da corrida;
 *   - as duas estão em dia, ou a que não está é `manual` com `updated_at >= finished_at` → `manual`:
 *     alguém DIGITOU por cima do EVO de propósito — o único caso em que o aviso afirma «digitada à mão
 *     depois da importação». O aviso pede confirmação; o `force` cobre;
 *   - as duas do EVO, na corrida ou depois → `ok`.
 *
 * Quando uma linha está desatualizada e a outra foi digitada por cima, vale `desatualizado`: o aviso lista
 * só a desatualizada, e o «Substituir» que a resolve remede o mês — se a digitação ficar, a próxima prévia
 * diz `manual`. Uma decisão por vez.
 *
 * Limite declarado: `updated_at = finished_at` exato é «ok» — o «Substituir» nunca precede a corrida
 * que ele lê; 1 s antes é «desatualizado». Quem mede é `lerCaixaDoMes` (as MESMAS entries do mês, com
 * `origem` e `updated_at`); quem barra é `setMonthClose`; quem mostra antes do clique é o Resumo.
 */
export type LinhaLancadaDoEvo = {
  /** `monthly_entries.origem`: 'evo' · 'evo_ajustado' · 'manual' · 'nao_tem' · null (anterior à coluna). */
  origem: string | null;
  /** `monthly_entries.updated_at` (ISO). */
  updatedAt: string;
};

export type LinhasDoLancamentoEvo = {
  /** `null` = a linha não existe em `monthly_entries` («em branco»). */
  vendas: LinhaLancadaDoEvo | null;
  inadimplencia: LinhaLancadaDoEvo | null;
};

export type MedidasDoLancamentoEvo = {
  /** A corrida completa da (e) — só quando a (e) deu «ok». `null` = não se compara. */
  corridaCompletaEm: string | null;
  linhas: LinhasDoLancamentoEvo;
};

export type EstadoDoLancamentoEvo = "ok" | "desatualizado" | "manual" | "sem-corrida";

export interface TravaDoLancamentoEvo {
  estado: EstadoDoLancamentoEvo;
  /** O aviso que barra o fechamento sem `force`. `null` = passa. */
  aviso: string | null;
  /** O que entra na observação quando o admin força — como a–e registram. */
  observacao: string | null;
}

const ORIGENS_DO_EVO: ReadonlySet<string> = new Set(["evo", "evo_ajustado"]);

/** Os nomes das duas linhas como o aviso as diz. */
const NOME_DA_LINHA: Record<keyof LinhasDoLancamentoEvo, string> = {
  vendas: "Vendas",
  inadimplencia: "Inadimplência",
};

/** «15/09» — a data civil de São Paulo, sem o ano (a corrida já o diz). */
function ddmmSaoPaulo(iso: string): string {
  return dataBrSaoPaulo(iso).slice(0, 5);
}

export type SituacaoDaLinhaLancada =
  | { tipo: "ok" }
  /** desatualizada: `texto` é como o aviso a descreve */
  | { tipo: "desatualizada"; texto: string }
  /** `manual` DEPOIS da corrida — o único caso que o aviso chama de «digitada à mão depois da importação» */
  | { tipo: "por-cima" };

/**
 * A situação de UMA linha diante da corrida. Exportada para o teste cravar cada rótulo; quem decide o
 * estado do mês é `travaDoLancamentoEvo`. A data só decide para o EVO («ok» ou «de DD/MM») e para o
 * `manual` («por cima» ou «digitada à mão»); «não tem» e origem nula têm o mesmo rótulo antes e depois.
 */
export function situacaoDaLinhaLancada(
  linha: LinhaLancadaDoEvo | null,
  corridaEm: number,
): SituacaoDaLinhaLancada {
  if (linha === null) return { tipo: "desatualizada", texto: "em branco" };
  const em = Date.parse(linha.updatedAt);
  if (Number.isNaN(em)) {
    throw new Error(`travaDoLancamentoEvo: updated_at ilegível («${linha.updatedAt}»)`);
  }
  if (linha.origem === "nao_tem") return { tipo: "desatualizada", texto: "marcada «não tem»" };
  if (linha.origem === null) {
    return { tipo: "desatualizada", texto: `de ${ddmmSaoPaulo(linha.updatedAt)}, sem origem registrada` };
  }
  const doEvo = ORIGENS_DO_EVO.has(linha.origem);
  if (em >= corridaEm) return doEvo ? { tipo: "ok" } : { tipo: "por-cima" };
  if (doEvo) return { tipo: "desatualizada", texto: `de ${ddmmSaoPaulo(linha.updatedAt)}` };
  return { tipo: "desatualizada", texto: "digitada à mão" };
}

export function travaDoLancamentoEvo(
  m: MedidasDoLancamentoEvo,
  year: number,
  month: number,
): TravaDoLancamentoEvo {
  if (m.corridaCompletaEm === null) return { estado: "sem-corrida", aviso: null, observacao: null };
  const corridaEm = Date.parse(m.corridaCompletaEm);
  if (Number.isNaN(corridaEm)) {
    throw new Error(`travaDoLancamentoEvo: corridaCompletaEm ilegível («${m.corridaCompletaEm}»)`);
  }
  const mesAno = mesAnoBr(year, month);
  const em = dataBrSaoPaulo(m.corridaCompletaEm);
  const chaves = ["vendas", "inadimplencia"] as const;
  const situacoes = chaves.map((k) => ({ nome: NOME_DA_LINHA[k], s: situacaoDaLinhaLancada(m.linhas[k], corridaEm) }));

  const desatualizadas = situacoes.flatMap((x) => (x.s.tipo === "desatualizada" ? [`${x.nome} ${x.s.texto}`] : []));
  if (desatualizadas.length > 0) {
    const lista = desatualizadas.join(" e ");
    return {
      estado: "desatualizado",
      // «na Integração EVO»: quem lê está no diálogo do Resumo, e os três avisos da (e) dizem a tela — o
      // botão vive em integracao-evo.tsx (revisão da leva 2e).
      aviso:
        `${PREFIXO_EVO}${mesAno} foi importado em ${em}, mas Lançamentos ainda não recebeu: ${lista} — ` +
        `abra «Conferir e lançar ${MESES[month] ?? month + 1} no DRE» na Integração EVO antes de fechar.`,
      observacao: FRASES_DO_FORCE.evoNaoLancado(mesAno, lista),
    };
  }

  const porCima = situacoes.filter((x) => x.s.tipo === "por-cima");
  if (porCima.length > 0) {
    const linhas = porCima.map((x) => x.nome).join(" e ");
    const plural = porCima.length > 1;
    return {
      estado: "manual",
      aviso:
        `${PREFIXO_EVO}${mesAno} foi importado em ${em}, mas ${linhas} ${plural ? "foram digitadas" : "foi digitada"} ` +
        "à mão depois da importação — confirme que é de propósito.",
      observacao: FRASES_DO_FORCE.evoPorCima(linhas, mesAno),
    };
  }

  return { estado: "ok", aviso: null, observacao: null };
}
