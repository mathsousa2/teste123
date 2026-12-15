/**
 * Explicação do MÉTODO de amortização — texto fixo, palavra por palavra.
 *
 * O modelo não redige nada aqui: explicação sobre o motor não pode ser gerada,
 * senão inventa com cara de verdade. Nenhum número de contrato ou de saldo
 * entra neste texto — é explicação de método, não resposta com dado.
 */

import { ESTRATEGIA, ESTRATEGIA_PADRAO, ESTRATEGIAS, type OrdemAtaque } from "./amortizacaoSim";

export interface CriterioTexto {
  /** nome como aparece na tela do simulador */
  nome: string;
  /** o que ele persegue — uma linha, é a coluna da varredura */
  persegue: string;
  /** o porquê, para quem quiser o detalhe */
  porque: string;
}

/**
 * FONTE ÚNICA: o motor (`ESTRATEGIAS` em `amortizacaoSim.ts`). Nome e explicação
 * derivam de lá — aqui só se acrescenta o "persegue", que é a coluna da varredura.
 */
const PERSEGUE: Record<OrdemAtaque, string> = {
  mais_distante: "Termina antes",
  maior_desconto: "Gasta menos caixa no total",
  maior_taxa: "Reduz o desembolso do mês que vem",
  menor_saldo: "Reduz o número de contratos abertos",
};

const PORQUE: Record<OrdemAtaque, string> = {
  mais_distante:
    "Ataca as parcelas de vencimento mais distante. O mês em que a dívida acaba é definido pela parcela sobrevivente mais distante; matando as mais distantes primeiro, a data final é puxada para trás.",
  maior_desconto:
    "Ataca a parcela com o maior desconto por real gasto — valor da parcela dividido pelo custo de comprá-la hoje. Como o desconto cresce com o prazo, uma parcela distante de um contrato barato pode render mais que uma próxima de um contrato caro.",
  maior_taxa:
    "Ataca o contrato de maior taxa até ele morrer, e só então passa para o próximo. Como cada contrato é eliminado inteiro, a parcela mensal cai a cada quitação.",
  menor_saldo: "Quita primeiro os contratos de menor saldo.",
};

export const CRITERIOS_TEXTO: CriterioTexto[] = ESTRATEGIAS.map((e) => ({
  nome: e.label,
  persegue: PERSEGUE[e.value],
  porque: PORQUE[e.value],
}));

/** Verdade por CONSTRUÇÃO: é a regra fixa do simulador, não um apuramento. */
export const CRITERIO_PADRAO_SISTEMA = {
  nome: ESTRATEGIA[ESTRATEGIA_PADRAO].label,
  regra: "Quita no menor prazo; havendo empate no prazo, escolhe a menor saída total.",
};

/**
 * Tendência do MECANISMO — nunca um empate apurado. Só a simulação, rodada
 * sobre os contratos de hoje, pode afirmar que os quatro empatam.
 */
export const TENDENCIA_CONVERGENCIA =
  'Com "reinvestir as parcelas liberadas" ligado, que é o padrão, os quatro critérios tendem a convergir para o mesmo mês de quitação — e aí "quitar mais rápido" deixa de ser o mais barato. É tendência do mecanismo, não conferida nos seus contratos: para saber o que acontece hoje, peça a simulação.';

export const TEXTO_CRITERIOS = [
  "São quatro critérios de ataque, e cada um otimiza uma coisa diferente:",
  "",
  ...CRITERIOS_TEXTO.flatMap((c) => [`**${c.nome}** — ${c.porque} ${c.persegue}.`, ""]),
  TENDENCIA_CONVERGENCIA,
  "",
  `Por isso o padrão da simulação é: ${CRITERIO_PADRAO_SISTEMA.regra.toLowerCase()}`,
].join("\n");
