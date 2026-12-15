import type { Forca } from "./ordem";

/**
 * A QUINTA FONTE NA ORDEM, E A PRIMEIRA QUE É PROVA — quando é.
 *
 * 🔴 «QUANDO É» É O ACHADO, e ele muda o desenho. Medido em 09/09/2026 sobre
 * as 11.985 transações e os 9 cadastros de `banco_contrapartes`:
 *
 *   contraparte              por CNPJ   por nome
 *   ─────────────────────────────────────────────
 *   TotalPass  (agregador)        33          0
 *   Wellhub    (agregador)        12          0
 *   Del Rio    (fornecedor)        5          0
 *   Dutra      (fornecedor)        2          0
 *   Mercado Pago (fornecedor)      2          0
 *   Vinicius   (fornecedor)        1          0
 *   Aricanduva (grupo)            23         53
 *   LEPADA     (grupo)             0         90
 *   Padaria    (grupo)             0          0
 *
 * ⭐ OS DOIS CAMINHOS SÃO COMPLEMENTARES, não redundantes. Empresa de fora
 * chega com CNPJ no `complemento`; empresa do GRUPO chega só com o nome — o
 * `complemento` da LEPADA é literalmente a palavra «lepada», zero dígitos.
 * São **90 linhas e R$ 864.342,28** que uma fonte só-por-CNPJ não enxergaria.
 *
 * 🔴 E POR ISSO A FORÇA É DA LEITURA, NÃO DA FONTE. `ordem.ts` guarda
 * `FORCA_DA_FONTE.contraparte = "prova"`, com o motivo certo: «documento não
 * trunca, não perde acento». Mas casar por NOME é outra coisa — é substring
 * em texto que o banco escreve, e o §1 do CLAUDE.md registra que substring em
 * nome já enganou («ACADEMIA GAVIOES FRANQUEA» virou empresa do grupo e sumiu
 * R$ 25.666,39). Então:
 *
 *     casou por documento  →  prova   (pode ir para confirmação em lote)
 *     casou por nome       →  pista   (alguém olha antes)
 *
 * ⚠️ O CNPJ do extrato NÃO está no campo `documento` da transação. Medido:
 * `documento` deu ZERO para as nove contrapartes; quem carrega é o
 * `complemento`, sempre. Procurar no campo com o nome certo teria dado
 * «nada» nas nove.
 *
 * ⭐ E A `Padaria Rosa de Ouro` NÃO CASA COM NADA — de propósito, e a razão
 * ensina o que esta tabela é.
 *
 * Ela dá zero por CNPJ e zero por nome em 11.985 linhas. O documento não está
 * errado: conferido contra o contrato em 09/09/2026, `46.279.600/0001-31` e a
 * razão social batem exatamente com o que está semeado. Ela não aparece porque
 * **não é ela que recebe**:
 *
 *   FGI 600K      contrato …58220   42 × R$ 20.189,48   contratado pela PADARIA
 *   FGI 2 Milhões contrato …61330   42 × R$ 66.193,32
 *   no extrato, os dois saem com `complemento = "lepada"` — medido: 11 e 4
 *   linhas até hoje, ZERO com o CNPJ da Padaria.
 *
 * A LEPADA é a indústria do grupo ligada à padaria, e é ela que recebe. A
 * Padaria é **contratante**, não contraparte de extrato.
 *
 * 🔴 DUAS CONSEQUÊNCIAS, e a segunda é a que vale dinheiro:
 *
 * 1. `banco_contrapartes` mistura dois tipos de linha — quem aparece no
 *    extrato (LEPADA, Wellhub, TotalPass, os fornecedores) e quem importa mas
 *    não aparece (a Padaria). Cadastro que casa zero não é cadastro errado;
 *    apagá-lo por «não serve» perderia o CNPJ do dia em que algo vier com ele.
 *
 * 2. **`lepada` no complemento NÃO identifica contraparte em pelo menos 15 das
 *    90 linhas** — identifica um débito de financiamento. Casar «lepada» com
 *    «empresa do grupo» estaria errado justamente nas linhas de maior valor.
 *    É exatamente por isso que `cadastro` e `cronograma` vêm ANTES de
 *    `contraparte` na ordem, e é o par que `PARES_MEDIDOS` guarda com custo de
 *    R$ 154.820,40.
 */

export interface Contraparte {
  documento: string;
  nome: string;
  apelido: string | null;
  /** `agregador | fornecedor | grupo | …` — governa o que a tela diz, não o destino. */
  tipo: string;
  /** Linha do DRE, quando a contraparte tem uma fixa. Nulo é comum e legítimo. */
  rowId: string | null;
  /**
   * Quantos meses ANTES o dinheiro pertence. Wellhub e TotalPass pagam em M
   * o que foi consumido em M−1, e por isso os dois têm −1.
   */
  competenciaOffsetMeses: number;
}

/** O que a fonte lê de um lançamento. `complemento` é o campo que importa. */
export interface LinhaParaContraparte {
  complemento: string;
  historico: string;
}

export type ComoCasou = "documento" | "nome";

export type LeituraDaContraparte =
  | { situacao: "casou"; contraparte: Contraparte; comoCasou: ComoCasou; forca: Forca }
  /** Mais de uma contraparte no mesmo texto. NÃO escolhe. */
  | { situacao: "varios"; contrapartes: Contraparte[] }
  | { situacao: "nada" };

/**
 * 🔴 PISO DE 5 CARACTERES PARA O NOME, e ele não é gosto.
 *
 * Casar por nome é substring. Um apelido de 3 letras casaria com metade do
 * extrato, e casamento por coincidência é pior que casamento nenhum: vem com
 * aparência de certeza. O menor apelido real hoje é «LEPADA», com 6 — o piso
 * de 5 não corta nenhum cadastro existente e barra os que ninguém deveria
 * cadastrar.
 */
const PISO_DO_NOME = 5;

/** Minúsculas, sem acento, sem pontuação — para o nome do banco bater com o cadastro. */
export function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Só os dígitos — para o CNPJ/CPF que vem embutido no texto do complemento. */
export function soDigitos(s: string): string {
  return s.replace(/\D+/g, "");
}

export function lerContraparte(
  linha: LinhaParaContraparte,
  contrapartes: readonly Contraparte[],
): LeituraDaContraparte {
  const digitos = soDigitos(linha.complemento);
  const texto = normalizar(linha.complemento);

  // ── 1. Documento primeiro. Dentro desta fonte, prova ganha de pista. ──
  const porDocumento = contrapartes.filter(
    (c) => c.documento.length > 0 && digitos.includes(c.documento),
  );
  if (porDocumento.length === 1) {
    return { situacao: "casou", contraparte: porDocumento[0], comoCasou: "documento", forca: "prova" };
  }
  // ⚠️ Dois documentos no mesmo texto é raro e não se resolve por chute.
  if (porDocumento.length > 1) return { situacao: "varios", contrapartes: porDocumento };

  // ── 2. Nome, e só acima do piso. ──
  const porNome = contrapartes.filter((c) => {
    for (const candidato of [c.apelido, c.nome]) {
      if (!candidato) continue;
      const alvo = normalizar(candidato);
      if (alvo.length < PISO_DO_NOME) continue;
      if (texto.includes(alvo)) return true;
    }
    return false;
  });
  if (porNome.length === 1) {
    return { situacao: "casou", contraparte: porNome[0], comoCasou: "nome", forca: "pista" };
  }
  if (porNome.length > 1) return { situacao: "varios", contrapartes: porNome };

  return { situacao: "nada" };
}

/** O texto que a tela mostra. Diz COMO casou, porque isso muda o que vale. */
export function porqueDaContraparte(l: LeituraDaContraparte): string | null {
  if (l.situacao === "casou") {
    const nome = l.contraparte.apelido ?? l.contraparte.nome;
    return l.comoCasou === "documento"
      ? `O banco mandou o documento de «${nome}» neste lançamento.`
      : `O texto do banco cita «${nome}» — é o nome, não o documento, então confira.`;
  }
  if (l.situacao === "varios") {
    const nomes = l.contrapartes.map((c) => c.apelido ?? c.nome).join(", ");
    return `Este lançamento cita mais de uma contraparte: ${nomes}. Só você sabe qual é.`;
  }
  return null;
}
