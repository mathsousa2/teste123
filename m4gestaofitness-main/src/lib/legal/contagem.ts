// Regra pura de "quantos itens esta cadeia tem para conferir, e quantos
// faltam". Sem rede, sem Supabase — para poder ter teste.
import { moeda } from "./comparacao";

/** Um campo que a leitura devolveu, e se alguém já o conferiu. */
export interface CampoLido {
  campo: string;
  conferido: boolean;
}

export interface ContagemDaCadeia {
  /** O denominador de «X de Y». */
  conferiveis: number;
  /** Quantos ainda faltam conferir. */
  pendencias: number;
}

/**
 * O gabarito e a leitura respondem perguntas diferentes: `legal_gabaritos` diz
 * o que se DEVIA procurar, `legal_campos` diz o que se ACHOU.
 *
 * Com gabarito, o denominador é o tamanho dele — campo previsto que o leitor
 * não devolveu conta como pendência, que é o ponto: ausência prevista é
 * ausência visível. Se o denominador saísse da leitura, um leitor que
 * produzisse menos o encolheria e ninguém perceberia.
 *
 * SEM gabarito para a categoria (a franquia, hoje), volta a contar o que a
 * leitura produziu: dizer «0 conferíveis» a uma cadeia que tem campos lidos
 * seria «não sei» vestido de «não há».
 *
 * As faixas nunca entram no gabarito — quantos degraus um contrato tem é do
 * contrato, não da categoria.
 */
export function contarConferiveis(entrada: {
  camposLidos: readonly CampoLido[];
  /** Os campos que o gabarito da categoria prevê. `undefined` ou vazio = sem gabarito. */
  previstos: ReadonlySet<string> | undefined;
  faixasTotal: number;
  faixasPendentes: number;
}): ContagemDaCadeia {
  const { camposLidos, previstos, faixasTotal, faixasPendentes } = entrada;

  if (!previstos?.size) {
    return {
      conferiveis: camposLidos.length + faixasTotal,
      pendencias: camposLidos.filter((k) => !k.conferido).length + faixasPendentes,
    };
  }

  // Campo fora do gabarito não entra na conta: o gabarito é o plano, e
  // conferir algo que ninguém previa não abate pendência nenhuma.
  const conferidosPrevistos = camposLidos.filter(
    (k) => previstos.has(k.campo) && k.conferido,
  ).length;

  return {
    conferiveis: previstos.size + faixasTotal,
    // `max(0, …)` porque o gabarito pode encolher depois de a leitura rodar.
    pendencias: Math.max(0, previstos.size - conferidosPrevistos) + faixasPendentes,
  };
}

/** O que a soma de valores precisa saber de cada cadeia. */
export interface ValorDaCadeia {
  /** `null` quando a cadeia não tem cadastro do Finance ligado. */
  extraId: string | null;
  /** O aluguel mensal do cadastro. `null` = não consegui saber. */
  valorMensal: number | null;
}

/**
 * O resultado da soma de valores mensais de um grupo de cadeias.
 *
 * TRÊS situações, e é por isso que não é `number | null`:
 *   · `valor`        — somei, e este é o total;
 *   · `nao_sei`      — uma cadeia COM cadastro não me deixou saber o valor,
 *                      e meia soma é soma errada;
 *   · `nada_a_somar` — nenhuma cadeia do grupo tem cadastro, então não há
 *                      valor mensal em lugar nenhum.
 *
 * 🔴 A terceira existia disfarçada de `0`, e a tela imprimia «R$ 0,00/mês»
 * numa unidade que simplesmente não tem valor mensal. Duas situações num tipo
 * de dois valores obrigam uma a mentir.
 */
export type SomaMensal =
  | { tipo: "valor"; total: number }
  | { tipo: "nao_sei" }
  | { tipo: "nada_a_somar" };

/**
 * A soma dos valores mensais de um grupo de cadeias.
 *
 * DUAS AUSÊNCIAS, E ELAS NÃO SÃO A MESMA:
 *   · cadeia SEM cadastro (`extraId === null`) não tem valor mensal porque não
 *     há de onde tirar um — ela sai da conta e NÃO envenena o total;
 *   · cadeia COM cadastro e `valorMensal === null` é «não consegui saber», e aí
 *     o total inteiro é `nao_sei`: meia soma é soma errada.
 */
export function somaValoresMensais(linhas: readonly ValorDaCadeia[]): SomaMensal {
  let total = 0;
  let contaram = 0;
  for (const l of linhas) {
    // Cadeia avulsa não tem cadastro, então não tem valor mensal — e «não tem»
    // não é «não sei». Ela não entra na soma e não a envenena.
    if (l.extraId === null) continue;
    if (l.valorMensal === null) return { tipo: "nao_sei" };
    total += l.valorMensal;
    contaram += 1;
  }
  return contaram === 0 ? { tipo: "nada_a_somar" } : { tipo: "valor", total };
}

/**
 * O texto do valor mensal para a legenda da árvore — ou `null` quando não há
 * nada a dizer.
 *
 * ⭐ `null` significa OMITIR o pedaço, não imprimir zero. Calar sobre o que não
 * existe é honesto; imprimir «R$ 0,00/mês» é afirmar.
 */
export function textoDaSoma(s: SomaMensal): string | null {
  if (s.tipo === "nada_a_somar") return null;
  if (s.tipo === "nao_sei") return "valor não sei";
  return `${moeda(s.total)}/mês`;
}

/** O que a contagem de conferências precisa saber de uma linha da árvore. */
export interface ConferenciasDaLinha {
  /** Quantos itens dá para conferir. `null` = não consegui saber. */
  conferiveis: number | null;
  /** Quantos ainda faltam. `null` = não consegui saber. */
  pendencias: number | null;
}

/**
 * Quantos itens desta cadeia alguém JÁ atestou.
 *
 * Sai da diferença entre o que dá para conferir e o que falta — os dois já
 * chegam na linha da árvore, então não há consulta nova.
 *
 * 🔴 `null` em qualquer um dos dois devolve `null`, nunca zero. Zero diria
 * «não há nada em jogo», e essa é justamente a afirmação perigosa aqui:
 * quem lê decide clicar com base nela.
 */
export function conferidosDaCadeia(l: ConferenciasDaLinha): number | null {
  if (l.conferiveis === null || l.pendencias === null) return null;
  return Math.max(0, l.conferiveis - l.pendencias);
}

/**
 * O que perguntar antes de reenviar um documento para leitura — ou `null`
 * quando não há conferência em jogo e a pergunta seria só atrito.
 *
 * 🔴 Existe por causa do L79. Até 04/09, reler refazia só o OCR e a ficha
 * ficava intacta. Desde o L79, terminar o OCR devolve a cadeia para a fila da
 * EXTRAÇÃO — e o bloco `igual` de `legal_worker_campo` só preserva a
 * conferência quando o campo volta EXATAMENTE igual. **O botão passou a
 * apostar trabalho de gente, e não avisava.**
 *
 * ⚠️ Com `null` a pergunta aparece do mesmo jeito, dizendo que não sabe.
 * Calar porque não se sabe é o mesmo defeito de afirmar que não há.
 */
export function avisoDeReleitura(conferidos: number | null): string | null {
  if (conferidos === null) {
    return "Não consegui saber quantos itens desta cadeia já foram conferidos. "
      + "Reenviar refaz a leitura E a ficha: item cujo valor voltar diferente perde a "
      + "conferência. Continuar?";
  }
  if (conferidos <= 0) return null;
  const n = conferidos === 1 ? "1 item conferido" : `${conferidos} itens conferidos`;
  return `Esta cadeia tem ${n}. Reenviar refaz a leitura E a ficha: item cujo valor voltar `
    + "diferente PERDE a conferência, e quem atestou terá de atestar de novo. Item que voltar "
    + "igual mantém. Continuar?";
}
