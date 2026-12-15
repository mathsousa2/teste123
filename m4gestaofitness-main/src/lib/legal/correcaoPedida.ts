// A regra de «o que esta divergência permite fazer agora». Pura, sem rede —
// para poder ter teste. Quem executa é `contratos.functions.ts`.
//
// 🔴 O que ela substitui: até 08/09, quem conferia no M4 Acordo clicava
// «Corrigir cadastro» e a escrita ia DIRETO em `extras`, a tabela do M4
// Finance. Medido: `aplicarCorrecao` tem guardas fortes sobre a PROVA — campo
// conferido, trecho com ≥12 caracteres, valor não corrigido à mão — e NENHUMA
// sobre a AUTORIDADE. Agora o Legal pede e a direção do Finance decide.
//
// ⚠️ Esta função NÃO decide se a pessoa PODE — isso é do banco, em
// `legal_pode_conferir` e `has_role(uid,'diretor')`. Aqui só se decide o que a
// tela OFERECE, e a tela nunca é a guarda.

/** O mesmo vocabulário de `legal_correcoes.alvo`. */
export type AlvoCorrecao = "aluguel" | "vigencia" | "escalonamento";

export type EstadoPedido = "pendente" | "aplicada" | "devolvida";

/**
 * Mínimo de caracteres do motivo da devolução. ⭐ UM número, em UM lugar: o
 * `check` do banco (migration 0034), o `zod` da server function e o botão da
 * tela usam este mesmo. Três cópias divergiriam, e a que divergisse para menos
 * deixaria o banco recusar o que a tela aceitou.
 */
export const MOTIVO_MIN = 12;

export interface PedidoDeCorrecao {
  id: string;
  alvo: AlvoCorrecao;
  estado: EstadoPedido;
  pedidoPorNome: string | null;
  pedidoEm: string;
  decididoPorNome: string | null;
  decididoEm: string | null;
  /** Só quando devolvida. O banco exige ≥12 caracteres. */
  motivo: string | null;
}

export interface SituacaoDaDivergencia {
  /** O cadastro está diferente do contrato NESTE alvo? */
  diverge: boolean;
  /**
   * Os campos que SUSTENTAM este alvo estão conferidos?
   * `null` = não deu para saber — e aí a tela não oferece nada, porque oferecer
   * seria apostar que estão.
   */
  conferidos: boolean | null;
  /** O pedido mais recente para este alvo, se houver. */
  pedido: PedidoDeCorrecao | null;
}

export type OQueOferecer =
  /** Nada a fazer: o cadastro e o contrato dizem a mesma coisa. */
  | { acao: "nada"; motivo: string }
  /** Não dá para saber se dá para pedir. */
  | { acao: "nao_sei"; motivo: string }
  /** Falta conferir o que sustenta o pedido. */
  | { acao: "conferir_antes"; motivo: string }
  /** Dá para pedir. */
  | { acao: "pedir"; rotulo: string; motivo: string }
  /** Já pedido, esperando a direção do Finance. */
  | { acao: "esperando"; motivo: string }
  /** A direção devolveu — o motivo dela vai junto, sempre. */
  | { acao: "devolvido"; motivo: string; devolucao: string; podePedirDeNovo: boolean };

/**
 * O que a tela do M4 Acordo oferece nesta divergência.
 *
 * 🔴 A ORDEM É A REGRA, e é a mesma disciplina de `conceder.ts`: o que IMPEDE
 * vem antes do que se quer fazer. Se «pedir» viesse antes de «já existe pedido
 * aberto», a tela ofereceria um segundo pedido para a mesma divergência — e o
 * índice único do banco recusaria, entregando um erro no lugar de uma
 * explicação.
 */
export function oQueOferecer(s: SituacaoDaDivergencia): OQueOferecer {
  // 1. Sem divergência não há o que pedir — nem que exista pedido antigo.
  if (!s.diverge) {
    return { acao: "nada", motivo: "O cadastro do M4 Contas e o contrato dizem a mesma coisa." };
  }

  // 2. Pedido aberto ganha de tudo. Enquanto ninguém decide, não se pede de novo.
  if (s.pedido?.estado === "pendente") {
    const quem = s.pedido.pedidoPorNome;
    return {
      acao: "esperando",
      motivo: quem
        ? `${quem} já pediu a correção. Esperando a direção do M4 Contas decidir.`
        : "A correção já foi pedida. Esperando a direção do M4 Contas decidir.",
    };
  }

  // 3. Devolvida: o motivo aparece SEMPRE, mesmo que não dê para pedir de novo.
  //    Esconder o motivo por causa de outra pendência faria a pessoa refazer a
  //    conferência sem saber o que o Finance já respondeu.
  if (s.pedido?.estado === "devolvida") {
    return {
      acao: "devolvido",
      motivo: "A direção do M4 Contas devolveu este pedido. O cadastro não foi alterado, e a divergência continua aberta.",
      devolucao: s.pedido.motivo ?? "(sem motivo registrado)",
      podePedirDeNovo: s.conferidos === true,
    };
  }

  // 4. «Não sei» nunca vira «pode» nem «não pode» (§3).
  if (s.conferidos == null) {
    return {
      acao: "nao_sei",
      motivo: "Não consegui ler o estado das conferências, então não ofereço o pedido — seria apostar que os campos estão conferidos.",
    };
  }

  // 5. Sem prova conferida não há pedido: é a mesma exigência que
  //    `aplicarCorrecao` faz há tempos, dita antes em vez de virar erro depois.
  if (!s.conferidos) {
    return {
      acao: "conferir_antes",
      motivo: "Confirme os campos que sustentam esta diferença. O pedido vai com o trecho do contrato e a sua conferência.",
    };
  }

  return {
    acao: "pedir",
    rotulo: "Solicitar correção ao M4 Contas",
    motivo: "Você conferiu os campos que sustentam esta diferença. Quem corrige o cadastro é a direção do M4 Contas.",
  };
}

/** Os caminhos em que a tela mostra um botão que ESCREVE. */
export const OFERECE_BOTAO: OQueOferecer["acao"][] = ["pedir", "devolvido"];

/**
 * O que a tela do M4 FINANCE oferece num pedido.
 *
 * ⚠️ Separada de propósito: são duas telas, dois papéis e duas perguntas. Uma
 * função só, com um `if (sou o Finance)`, esconderia que a autoridade é
 * diferente dos dois lados.
 */
export function oQueODiretorPodeFazer(p: PedidoDeCorrecao): {
  decide: boolean;
  motivo: string;
} {
  if (p.estado === "pendente") {
    return { decide: true, motivo: "Enquanto ninguém decide, o cadastro segue como está." };
  }
  const quem = p.decididoPorNome ? ` por ${p.decididoPorNome}` : "";
  return {
    decide: false,
    motivo: p.estado === "aplicada"
      ? `Este pedido já foi aplicado${quem}.`
      : `Este pedido já foi devolvido ao M4 Acordo${quem}.`,
  };
}
