/**
 * As duas pontas do mês: com quanto a conta começou e com quanto terminou.
 *
 * 🔴 POR QUE ISTO É UM MÓDULO PURO, E COM TESTE.
 *
 * A conferência do mês é `abertura + tudo que passou pelo banco = fechamento`.
 * Ela é a única prova de que o extrato está completo — em 09/09/2026 ela fechou
 * agosto de Rio das Pedras com **R$ 8,06 de diferença em R$ 107 mil**, sobre 384
 * lançamentos e com as duas pontas vindas de anotações independentes.
 *
 * Uma regra que sustenta uma afirmação dessas não pode viver dentro de um
 * componente de tela.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 🔴 A REGRA DE DATA, e ela não é óbvia.
 *
 * O worker lê o saldo dentro da execução das 06:10 (fuso de São Paulo). Uma
 * leitura do dia D, às 06:10, descreve a conta ANTES do movimento do dia D.
 * Logo:
 *
 *     abertura do mês M   = leitura do dia 1 de M
 *     fechamento do mês M = leitura do dia 1 de M+1   ← a abertura do seguinte
 *
 * ⚠️ E o furo conhecido: lançamento que caia entre a virada do dia e as 06:10
 *    fica do lado errado da conta. Nunca foi medido quanto isso vale — o
 *    extrato entrega DATA, não hora, então daqui não dá para medir. Fica
 *    registrado como limite, não como suposição resolvida.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 🔴 TRÊS ESTADOS, NUNCA DOIS (§3 do CLAUDE.md).
 *
 * Uma ponta pode ter vindo do banco, ter vindo de anotação de gente, ou não
 * existir. «Não sei» e «não tem» são coisas diferentes, e zero não é nenhuma
 * das duas. Por isso `Ponta` é união discriminada e não `number | null`:
 * o compilador obriga a tela a tratar os três.
 */

export type Ponta =
  /** Lida da API do banco e gravada em `banco_saldos`. */
  | { estado: "medido"; valor: number; data: string }
  /** Anotação humana. Vale, e a tela tem de dizer que é anotação. */
  | { estado: "anotado"; valor: number; data: string; fonte: string }
  /** Ninguém sabe. NÃO é zero. */
  | { estado: "nao-sei" };

export interface LeituraDeSaldo {
  /** ISO, YYYY-MM-DD. */
  data: string;
  disponivel: number | null;
  bloqueado: number | null;
  aplicado: number | null;
}

export interface AnotacaoDeSaldo {
  data: string;
  valor: number;
  fonte: string;
}

/**
 * O caixa de uma leitura: disponível + bloqueado + aplicado.
 *
 * 🔴 A SOMA É O NÚMERO ESTÁVEL, e isso foi medido. Em 09/09/2026, às 11h29,
 * Rio das Pedras tinha R$ 99.528,19 disponíveis e R$ 3.745,50 aplicados; à
 * noite, depois da varredura do CONTAMAX, a divisão se inverte. É o mesmo
 * dinheiro mudando de bolso. Só a soma descreve o caixa.
 *
 * ⚠️ Campo nulo é IGNORADO, não vira zero: banco que não manda `bloqueado`
 *    está dizendo «não sei», e somar zero ali inventaria uma informação.
 */
export function caixaDa(l: LeituraDeSaldo): number {
  return [l.disponivel, l.bloqueado, l.aplicado]
    .reduce<number>((s, v) => (v === null ? s : s + v), 0);
}

/** O primeiro dia do mês seguinte, em ISO. Sem `Date`, para não depender de fuso. */
export function primeiroDiaDoMesSeguinte(ano: number, mes: number): string {
  const a = mes === 12 ? ano + 1 : ano;
  const m = mes === 12 ? 1 : mes + 1;
  return `${a}-${String(m).padStart(2, "0")}-01`;
}

export function primeiroDia(ano: number, mes: number): string {
  return `${ano}-${String(mes).padStart(2, "0")}-01`;
}

/**
 * Resolve uma ponta: banco primeiro, anotação depois, «não sei» por último.
 *
 * ⭐ A ordem importa e é deliberada: medição do banco vence anotação de gente.
 * Não é desconfiança — é que a anotação é do fechamento contábil e a leitura é
 * do saldo real, e quando as duas existem a diferença entre elas É a informação
 * (foi ela que produziu os R$ 8,06).
 */
export function resolverPonta(
  data: string,
  leituras: LeituraDeSaldo[],
  anotacoes: AnotacaoDeSaldo[],
): Ponta {
  const lida = leituras.find((l) => l.data === data);
  if (lida) return { estado: "medido", valor: caixaDa(lida), data };
  const anotada = anotacoes.find((a) => a.data === data);
  if (anotada) return { estado: "anotado", valor: anotada.valor, data, fonte: anotada.fonte };
  return { estado: "nao-sei" };
}

export interface PontasDoMes {
  abertura: Ponta;
  fechamento: Ponta;
}

export function pontasDoMes(
  ano: number,
  mes: number,
  leituras: LeituraDeSaldo[],
  anotacoes: AnotacaoDeSaldo[] = [],
): PontasDoMes {
  return {
    abertura: resolverPonta(primeiroDia(ano, mes), leituras, anotacoes),
    fechamento: resolverPonta(primeiroDiaDoMesSeguinte(ano, mes), leituras, anotacoes),
  };
}

export type Veredicto =
  /** As duas pontas existem e a conta fecha dentro da tolerância. */
  | { tipo: "fecha"; diferenca: number; abertura: number; fechamento: number }
  /** As duas pontas existem e a conta NÃO fecha. Falta lançamento, ou a ponta está errada. */
  | { tipo: "nao-fecha"; diferenca: number; abertura: number; fechamento: number }
  /** Falta pelo menos uma ponta. NÃO é «não fecha» — é «não dá para conferir». */
  | { tipo: "incompleto"; falta: "abertura" | "fechamento" | "as duas" };

/**
 * Confere o mês.
 *
 * 🔴 «NÃO DÁ PARA CONFERIR» NÃO É «NÃO FECHA». Sem uma das pontas o veredicto é
 * `incompleto`, nunca `nao-fecha` — dizer que não fecha quando falta o dado é a
 * mesma confusão entre «não sei» e «não tem» que o §3 persegue, e aqui ela
 * acusaria o extrato de estar incompleto sem prova nenhuma.
 *
 * ⭐ A régua (decisão do Gustavo, 13/12/2026): quando as DUAS pontas foram lidas
 * do banco, a conta tem de fechar no centavo (R$ 0,01). Basta uma ponta anotada
 * por gente — que arredonda — para valer a folga de R$ 50. Quem chama pode
 * passar outra tolerância, mas o padrão é este, igual em toda tela.
 */
export const TOLERANCIA_MEDIDA = 0.01;
export const TOLERANCIA_ANOTADA = 50;

export function toleranciaDoMes(pontas: PontasDoMes): number {
  return pontas.abertura.estado === "medido" && pontas.fechamento.estado === "medido" ? TOLERANCIA_MEDIDA : TOLERANCIA_ANOTADA;
}

export function conferirMes(
  pontas: PontasDoMes,
  movimentoDoMes: number,
  tolerancia: number = toleranciaDoMes(pontas),
): Veredicto {
  const temA = pontas.abertura.estado !== "nao-sei";
  const temF = pontas.fechamento.estado !== "nao-sei";
  if (!temA || !temF) {
    return {
      tipo: "incompleto",
      falta: !temA && !temF ? "as duas" : !temA ? "abertura" : "fechamento",
    };
  }
  const abertura = (pontas.abertura as { valor: number }).valor;
  const fechamento = (pontas.fechamento as { valor: number }).valor;
  const diferenca = Number((abertura + movimentoDoMes - fechamento).toFixed(2));
  return {
    tipo: Math.abs(diferenca) <= tolerancia ? "fecha" : "nao-fecha",
    diferenca, abertura, fechamento,
  };
}
