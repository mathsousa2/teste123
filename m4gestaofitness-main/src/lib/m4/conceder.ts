// Regra pura de «como esta pessoa ganha acesso a este módulo». Sem rede — para
// poder ter teste. Quem executa é `conceder.functions.ts`.
//
// 🔴 A decisão de 06/09: os DOIS caminhos, conforme o caso. Quem não tem conta
// recebe convite; quem já usa o M4 recebe o acesso direto, com aviso por e-mail.
// Convidar por e-mail alguém que já está lá dentro é fazer a pessoa clicar num
// link para entrar onde ela já entrou.
//
// ⚠️ Mas «tem conta ou não» não basta: uma conta pode estar esperando aprovação,
// já ter papel no módulo, ou ter um convite parado. São cinco situações, e cada
// uma pede coisa diferente — inclusive «não faça nada».

import type { ModuloComPapel } from "./pessoas";

/** `profiles.status` — o enum `account_status` do banco. */
export type EstadoDaConta = "pending" | "approved" | "denied" | "suspended";

export interface SituacaoDaPessoa {
  /** `null` quando não existe conta para este e-mail. */
  conta: { userId: string; status: EstadoDaConta } | null;
  /** Já tem papel NESTE módulo? */
  papelAtual: string | null;
  /** Há convite pendente para este módulo? */
  convitePendente: boolean;
}

/**
 * 🔴 Nem todo módulo concede direto — e isso não é lacuna, é desenho.
 *
 *   Finance  `rpc("change_user_role")`            → concede
 *   Care     `updateCareMember` (delete+insert)   → concede
 *   Legal    ZERO inserts em `legal_user_roles`   → NÃO concede
 *
 * ⚠️ O Legal ENTROU nesta lista em 07/09, pela migration
 * `0031_legal_conceder_papel`. Até ali o crachá do Legal só nascia no aceite —
 * `legal_convite_aceitar()` tem `Args: never` e só age sobre quem está logado,
 * então nem a direção podia dar acesso a alguém.
 *
 * Isso NÃO era proteção pensada: o M4 Legal nasceu de uma função do M4 Finance
 * (conciliar contrato) e cresceu sem planejamento — a regra era herança da
 * origem. Medida a causa, a assimetria virou defeito, e a migration a fechou
 * sem afrouxar nada: a guarda continua sendo `legal_direcao()`, a mesma que o
 * convite já exigia, e `created_by` grava quem concedeu.
 *
 * ⚠️ Mora aqui, e não no `registry.ts`, porque é capacidade de escrita e não
 * identidade de módulo. Hoje os três são `true` — a constante fica porque o
 * dia em que um módulo novo NÃO conceder, a tela precisa saber sozinha.
 */
export const CONCEDE_DIRETO: Record<ModuloComPapel, boolean> = {
  finance: true,
  care: true,
  legal: true,
};

export type Caminho =
  /** Não tem conta: convite por e-mail, como sempre foi. */
  | "convidar"
  /** Tem conta ativa e não tem papel aqui: concede direto e avisa. */
  | "conceder"
  /** Já tem papel neste módulo: é troca, não concessão. */
  | "trocar_papel"
  /** Já existe convite parado: reenviar ou cancelar, não criar outro. */
  | "convite_ja_existe"
  /** A conta ainda não foi aprovada: aprovar vem antes de dar módulo. */
  | "aprovar_conta_antes"
  /** Conta negada ou suspensa: não se concede acesso a ela. */
  | "conta_bloqueada"
  /** Tem conta, mas o módulo exige aceite: convite, mesmo para quem já usa o M4. */
  | "convidar_mesmo_com_conta";

export interface Decisao {
  caminho: Caminho;
  /** O que a tela escreve no botão. */
  acao: string;
  /** Por que este caminho, em português — vai na tela, não no log. */
  motivo: string;
  /** Manda e-mail? Convite sempre; concessão avisa; o resto, não. */
  avisaPorEmail: boolean;
}

/**
 * Qual caminho seguir para dar a `modulo` a esta pessoa.
 *
 * A ordem das perguntas importa e não é arbitrária: primeiro o que IMPEDE
 * (conta bloqueada, conta pendente), depois o que já está em andamento
 * (convite parado, papel existente), e só então os dois caminhos de verdade.
 * Invertida, a função ofereceria «conceder» a uma conta suspensa.
 */
export function decidirCaminho(
  s: SituacaoDaPessoa,
  modulo: ModuloComPapel,
  /**
   * Quem concede direto. Injetável porque hoje os três são `true` — e um ramo
   * que nenhum caso de produção alcança é um ramo que ninguém testa. No dia em
   * que um módulo disser não, o teste já provou que a tela responde certo.
   */
  concedeDireto: Partial<Record<ModuloComPapel, boolean>> = CONCEDE_DIRETO,
): Decisao {
  const nome = modulo === "finance" ? "M4 Contas" : modulo === "care" ? "M4 Zelo" : "M4 Acordo";

  if (!s.conta) {
    return {
      caminho: "convidar",
      acao: "Convidar",
      motivo: `Esta pessoa ainda não tem conta no M4. O convite cria a conta e já dá o acesso ao ${nome}.`,
      avisaPorEmail: true,
    };
  }

  if (s.conta.status === "denied" || s.conta.status === "suspended") {
    return {
      caminho: "conta_bloqueada",
      acao: "Reativar a conta",
      motivo: s.conta.status === "suspended"
        ? "A conta está suspensa: enquanto estiver, nenhum módulo abre. Reative antes de dar acesso."
        : "Esta conta foi negada. Reveja a decisão antes de dar qualquer acesso.",
      avisaPorEmail: false,
    };
  }

  if (s.conta.status === "pending") {
    return {
      caminho: "aprovar_conta_antes",
      acao: "Aprovar a conta",
      motivo: "A conta ainda espera aprovação. Aprovar vem antes de escolher módulos — senão o acesso fica guardado para alguém que talvez não entre.",
      avisaPorEmail: false,
    };
  }

  if (s.papelAtual) {
    return {
      caminho: "trocar_papel",
      acao: "Mudar papel",
      motivo: `Esta pessoa já entra no ${nome} como ${s.papelAtual}. Aqui você troca o papel, não concede de novo.`,
      avisaPorEmail: false,
    };
  }

  if (s.convitePendente) {
    return {
      caminho: "convite_ja_existe",
      acao: "Reenviar ou cancelar",
      motivo: `Já existe um convite do ${nome} esperando esta pessoa. Criar outro deixaria dois convites válidos para o mesmo acesso.`,
      avisaPorEmail: false,
    };
  }

  if (concedeDireto[modulo] === false) {
    return {
      caminho: "convidar_mesmo_com_conta",
      acao: "Convidar",
      motivo: `No ${nome} o acesso nasce quando a pessoa aceita — nem o administrador cria o papel por ela. Ela vai receber um convite mesmo já usando o M4.`,
      avisaPorEmail: true,
    };
  }

  return {
    caminho: "conceder",
    acao: `Dar acesso ao ${nome}`,
    motivo: `Esta pessoa já usa o M4. O acesso vale na hora, e ela recebe um aviso por e-mail — não precisa aceitar nada.`,
    avisaPorEmail: true,
  };
}

/** Os caminhos em que a tela oferece um botão que MUDA acesso. */
export const CAMINHOS_QUE_ESCREVEM: readonly Caminho[] =
  ["convidar", "conceder", "trocar_papel", "convidar_mesmo_com_conta"];

export function mudaAcesso(c: Caminho): boolean {
  return CAMINHOS_QUE_ESCREVEM.includes(c);
}
