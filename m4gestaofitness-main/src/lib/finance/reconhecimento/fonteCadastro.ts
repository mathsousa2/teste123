import type { Extra, ExtraKind } from "../combine";
import { effectiveMonthlyValue, isActiveInMonth, installmentIndex } from "../combine";

/**
 * A PRIMEIRA FONTE DO MOTOR: o cadastro do Finance (`extras`).
 *
 * 🔴 POR QUE ELA VEM ANTES DE QUALQUER HEURÍSTICA MINHA.
 *
 * As outras fontes dizem O QUE a linha é e eu deduzo para onde ela vai. Esta
 * diz PARA ONDE ELA VAI, porque uma pessoa já decidiu: cada `extra` carrega
 * `row_id`, que é a linha do DRE. `CDC MOVEMENT → principal` (era `emprestimos`
 * até 15/09/2026 — D1/D25), `ACADEMIA → aluguel`, `ESTACIONAMENTO → iptu`.
 *
 * ⭐ Medido em 09/09/2026 sobre as 214 saídas de agosto de Rio das Pedras:
 * **20 linhas casam com exatamente um cadastro, R$ 316.486,69 — 57% do dinheiro
 * que saiu no mês.** Duas ficam ambíguas. O resto são majoritariamente os ~85
 * PIX da folha, que o financeiro lança como uma linha só.
 *
 * ⚠️ E eu passei o dia inteiro inventando classificação (`grupo`,
 * `financiamento`, `franquia`, `consumo`) sem consultar este cadastro. Cheguei
 * a afirmar que «nada no M4 sabe que a Aricanduva deve R$ 49.862,81» — sabe:
 * está lá como `APORTE ACADEMIA ARICANDUVA · row_id investimentos · 4/4 ·
 * quitado`, desde antes de eu chegar. Quem me mostrou foi o Gustavo.
 *
 * 🔴 E O `row_id` TEM DOIS SIGNIFICADOS, o que é armadilha silenciosa: às vezes
 * é uma LINHA do DRE, às vezes o id de um GRUPO. Tratar os dois como linha manda
 * dinheiro para um `row_id` que não existe — e o §8 do desenho chama isso de
 * «o buraco por onde dinheiro atestado some com carimbo de conferido». Por isso
 * `rowIdEhGrupo` é campo do resultado, não detalhe.
 *
 * ⭐ QUEM SABE DE QUE LADO O ID ESTÁ É `reconhecimento/destino.ts`, e é ele quem
 * responde — aqui não se repete a tabela, nem em versão resumida. Repetir era
 * o defeito: esta fonte decidia pelo `kind` e, para `fixa`, decidia ERRADO.
 * Duas fontes para o mesmo fato é uma delas virando cópia, e cópia diverge
 * (§2.1 do CLAUDE.md). Esta aqui devolve o `row_id` cru e cala sobre a natureza
 * dele; a natureza é pergunta de outra função, que sabe dizer «não sei».
 */

export interface CandidatoDoCadastro {
  extraId: string;
  label: string;
  kind: ExtraKind;
  /**
   * O destino, cru, como o cadastro o guarda. Pode ser linha do DRE ou grupo.
   *
   * 🔴 QUEM DIZ DE QUE LADO ELE ESTÁ É `propostaDoCadastro`, e SÓ ela. Este
   * resultado já teve um campo `rowIdEhGrupo` e ele saiu: um booleano só sabe
   * dizer «é grupo» e «não é grupo», e «não é grupo» era lido como «é linha».
   * Id que não existe em lado nenhum virava linha por omissão — o mesmo
   * defeito que a versão por `kind` tinha, entrando por outra porta.
   * A ponte tem três respostas: grupo, linha, e RECUSO.
   */
  rowId: string | null;
  /** O valor que o cadastro espera neste mês (locação tem degraus). */
  valorEsperado: number;
  /**
   * 🔴 OS JUROS DESTA PARCELA, quando o cadastro é uma linha sintética de
   * financiamento — e é assim que a separação juros × amortização fica
   * disponível SEM a fonte `cronograma` existir ainda.
   *
   * `extras.server.ts` gera essas linhas de `financiamento_parcelas` — desde
   * 15/09/2026 são DUAS por contrato/mês, `principal` e `juros_fin` — e põe
   * `{ parcela, amortizacao, juros }` no `meta` das duas. Elas já chegam
   * aqui pelo `listExtras` — o dado estava a um campo de distância.
   *
   * ⚠️ `undefined` quando o cadastro não é financiamento, e também quando
   *    é mas o `meta` não traz — que é diferente de juro ZERO. Quem soma
   *    trata os dois como «sem juro conhecido», e a amortização absorve
   *    tudo: o comportamento seguro, porque não infla o resultado.
   */
  juros?: number;
  /** Qual parcela cai neste mês, quando o cadastro é parcelado. */
  parcela: number | null;
  parcelasTotal: number | null;
}

export type LeituraDoCadastro =
  /** Um cadastro, e só um, explica esta linha. */
  | { situacao: "casou"; candidato: CandidatoDoCadastro }
  /** Mais de um cadastro tem esse valor. NÃO escolhe: devolve todos. */
  | { situacao: "varios"; candidatos: CandidatoDoCadastro[] }
  /** Valor abaixo do piso — casaria com qualquer coisa, então não casa. */
  | { situacao: "abaixo-do-piso" }
  /** Nenhum cadastro tem esse valor neste mês. */
  | { situacao: "nada" };

/**
 * 🔴 O QUE NÃO SE PROPÕE POR VALOR — decisão do Gustavo em 09/09/2026,
 * olhando um cartão que dizia «Social Media» sobre um PIX para uma pessoa.
 *
 * Uma despesa FIXA é recorrente e redonda, e redondo colide com tudo.
 * Medido, os valores dos 13 cadastros `fixa` de Rio das Pedras:
 *
 *     0 · 75 · 299 · 690,87 · 880 · 1.000 · 1.440 · 1.500 · 2.000
 *
 * Um só é distintivo. E o de R$ 1.500 casava com 32 débitos de SETE
 * contrapartes diferentes — uma sócia, uma fornecedora de acessórios, uma
 * processadora, três pessoas físicas —, 3 a 5 por mês.
 *
 * ⭐ «Isso não é suficiente para recomendar uma possível classificação»,
 * e ele está certo: valor igual não é evidência quando o valor é redondo.
 * A fixa continua no DRE, continua projetando, continua na pergunta
 * somar × substituir — o que ela deixa de fazer é PROPOR.
 *
 * ⚠️ Custo, dito inteiro: 10 cadastros acima do piso param de sugerir. Não
 * há compensação por outra fonte — as linhas deles (contábil, jurídico,
 * software, mkt_social…) não aparecem no histórico do banco. Menos
 * proposta e mais silêncio é melhor que proposta com cara de certeza.
 */
const KINDS_QUE_NAO_PROPOEM: ReadonlyArray<string> = ["fixa"];

/** Quais tipos de cadastro descrevem dinheiro ENTRANDO. */
const KINDS_DE_ENTRADA: ReadonlyArray<string> = ["entrada"];

export interface LinhaParaCadastro {
  /** Valor absoluto, em reais. */
  valor: number;
  entrou: boolean;
}

export interface OpcoesDoCadastro {
  /**
   * 🔴 TOLERÂNCIA DE UM REAL, e o número veio de um erro.
   * Com R$ 0,02 a regra achava SEIS parcelas de agosto; a sétima —
   * `CDC Aricanduva 370K` — tem R$ 9.846,72 no cronograma e saiu do banco por
   * R$ 9.846,76. Quatro centavos. Cadastro é projeção, extrato é o que saiu.
   */
  tolerancia?: number;
  /**
   * 🔴 PISO DE R$ 200, e ele também veio de medição, não de gosto.
   * Sem piso, «Assentos (Vestiário) R$ 99,98» casou com SEIS linhas diferentes
   * de agosto. Valor pequeno colide com qualquer coisa, e casamento por
   * coincidência é pior que casamento nenhum: ele vem com aparência de certeza.
   */
  piso?: number;
}

export function lerCadastro(
  linha: LinhaParaCadastro,
  extras: Extra[],
  ano: number,
  mes: number,
  opcoes: OpcoesDoCadastro = {},
): LeituraDoCadastro {
  const tolerancia = opcoes.tolerancia ?? 1.0;
  const piso = opcoes.piso ?? 200;

  if (linha.valor < piso) return { situacao: "abaixo-do-piso" };

  const candidatos: CandidatoDoCadastro[] = [];
  for (const e of extras) {
    // 🔴 Despesa fixa não propõe: ver `KINDS_QUE_NAO_PROPOEM`.
    if (KINDS_QUE_NAO_PROPOEM.includes(e.kind)) continue;

    // ⚠️ Direção primeiro: cadastro de entrada não explica saída, e vice-versa.
    //    Sem isto, um «entrada» de R$ 11.000 casaria com uma despesa de R$ 11.000.
    const ehEntrada = KINDS_DE_ENTRADA.includes(e.kind);
    if (ehEntrada !== linha.entrou) continue;

    if (!isActiveInMonth(e, ano, mes)) continue;

    const m = (e.meta ?? {}) as Record<string, unknown>;
    // ⚠️ Sintética desdobrada de outra (os `juros_fin` da parcela): o banco não
    //    debita juros à parte — quem casa com o débito é a linha do principal.
    //    Sem isto, um débito qualquer igual aos juros viraria «casou».
    if (typeof m.desdobrada_de === "string") continue;

    // 🔴 O que o banco debita é a PARCELA INTEIRA. A sintética `principal` soma
    //    no DRE só a amortização (monthly_value), mas casa pela parcela que o
    //    cronograma pôs em `meta.parcela` — como a `emprestimos` de antes casava.
    const esperado = typeof m.parcela === "number" ? m.parcela : effectiveMonthlyValue(e, ano, mes);
    if (!(esperado > 0)) continue;
    if (Math.abs(esperado - linha.valor) > tolerancia) continue;

    candidatos.push({
      extraId: e.id,
      label: e.label,
      kind: e.kind as ExtraKind,
      rowId: e.row_id,
      valorEsperado: esperado,
      juros: typeof m.juros === "number" ? m.juros : undefined,
      parcela: installmentIndex(e, ano, mes),
      parcelasTotal: e.installments_total,
    });
  }

  if (candidatos.length === 0) return { situacao: "nada" };
  if (candidatos.length === 1) return { situacao: "casou", candidato: candidatos[0] };
  return { situacao: "varios", candidatos };
}

/**
 * O texto que a tela mostra.
 *
 * 🔴 A FRASE DIZIA «Está no cadastro do Finance como «Social Media»», e isso
 * era uma AFIRMAÇÃO DE IDENTIDADE que a fonte não tem como fazer.
 *
 * Esta fonte casa por VALOR, direção e mês — e mais nada. Ela nunca olha com
 * quem foi o lançamento. Medido em 09/09/2026, em Rio das Pedras: há **32
 * débitos de ~R$ 1.500,00, de SETE contrapartes diferentes** (uma sócia, uma
 * fornecedora de acessórios, uma processadora, três pessoas físicas), e
 * nenhuma delas se chama «Social Media». O cartão pegava um desses e
 * carimbava o nome do cadastro que espera R$ 1.500 naquele mês.
 *
 * ⚠️ E o Gustavo perguntou exatamente isso — «ele pegou o primeiro valor de
 *    1500 que viu e marcou?». Pegou. A lógica estava certa e honesta
 *    (`ordem.ts` chama esta fonte de PISTA, não prova); a FRASE é que
 *    prometia mais do que a fonte sabe.
 *
 * ⚠️ E a primeira correção dizia «o banco não disse com quem foi» — o que
 * ficou FALSO no minuto seguinte, quando o cartão passou a mostrar o texto do
 * banco logo abaixo. A frase negava o que a linha de baixo exibia. Consertar
 * uma mentira com outra é fácil quando não se olha a tela renderizada.
 *
 * ⭐ Agora ela descreve o que de fato casou: um cadastro ESPERA este valor
 * neste mês. Quem decide se é ele continua sendo a pessoa — e a tela mostra
 * quantos outros lançamentos do mês têm o mesmo valor, que é o número que
 * transforma a desconfiança em decisão.
 */
export function porqueDoCadastro(l: LeituraDoCadastro): string | null {
  if (l.situacao === "casou") {
    const c = l.candidato;
    const parcela = c.parcela && c.parcelasTotal ? `, parcela ${c.parcela}/${c.parcelasTotal}` : "";
    return `Um cadastro do M4 Contas espera este valor neste mês: «${c.label}»${parcela}. `
      + `Casou pelo VALOR — confira no texto do banco abaixo se é ele mesmo.`;
  }
  if (l.situacao === "varios") {
    return `Este valor bate com ${l.candidatos.length} cadastros diferentes: `
      + `${l.candidatos.map((c) => c.label).join(", ")}. Só você sabe qual é.`;
  }
  return null;
}
