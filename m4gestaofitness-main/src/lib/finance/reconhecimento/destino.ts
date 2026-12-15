import { GROUP_IDS, ROW_IDS as ROW_IDS_DO_SCHEMA } from "../schema";

/**
 * A PONTE ENTRE O CADASTRO E A CONCILIAÇÃO — e ela é curta de propósito.
 *
 * 🔴 O PROBLEMA QUE ELA RESOLVE, e que o desenho do motor chamou de «o buraco
 * por onde dinheiro atestado some com carimbo de conferido».
 *
 * `extras.row_id` tem DUAS naturezas (`combine.ts:18-20`): para
 * `locacao|investimento|financiamento|iptu` é uma LINHA do DRE; para
 * `despesa|entrada` é um GRUPO. E `banco_conciliacoes.row_id` também tem duas,
 * pela mesma divisa (`banco.ts:306`, `chaveDre`): destino `linha`/`evo` grava
 * linha, destino `extra` grava grupo.
 *
 * ⭐ São AS MESMAS DUAS. Não há vocabulário novo a inventar aqui: a natureza do
 * `row_id` do cadastro já É a escolha do destino.
 *
 *     row_id é GRUPO  →  destino "extra"  (com o `label` do cadastro)
 *     row_id é LINHA  →  destino "linha"
 *
 * 🔴 E POR QUE ESTA FUNÇÃO DECIDE PELO ID, E NÃO PELO `kind`.
 *
 * Decidir pelo `kind` é repetir de cabeça uma tabela que o dado já responde —
 * e a cópia diverge (§2.1 do CLAUDE.md). Foi o que aconteceu: `fonteCadastro`
 * tratava `fixa` como GRUPO «por precaução», porque `combine.ts` não põe `fixa`
 * em nenhuma das duas listas. Medido em 09/09/2026, nos 13 cadastros `fixa` de
 * produção, os 10 `row_id` distintos — `contabil, evo, evo_nf, fpp, juridico,
 * manut_ar, manut_maq, mkt_gestor, mkt_social, software` — são **todos LINHA**
 * do SCHEMA, nenhum é grupo. A precaução estava mandando 13 cadastros para o
 * destino errado.
 *
 * ⚠️ Precaução que aponta para o lado errado não é segurança: é um palpite com
 *    roupa de humildade. A saída honesta não é escolher o lado mais tímido — é
 *    perguntar ao dado, e RECUSAR quando ele não responde.
 *
 * ⭐ O QUE TORNA A DECISÃO PELO ID SEGURA, e é medição, não confiança: no
 *    SCHEMA há **11 grupos e 58 linhas, e nenhum id aparece nos dois lados**
 *    (eram 8 e 46 até a DRE por natureza, 15/09/2026).
 *    Uma string, portanto, diz sozinha de que lado está. O teste
 *    `nenhum id de grupo é também id de linha` congela isso — se alguém criar
 *    um grupo com nome de linha, a suíte quebra ANTES de o dinheiro ir para o
 *    lugar errado, que é o único momento em que o aviso serve.
 *
 * 🔴 E O `kind` NÃO É DESCARTADO: ele vira CONFERÊNCIA. Quando o `kind` e o id
 *    discordam, esta função não escolhe um dos dois — ela recusa. Duas fontes
 *    discordando é «não sei» (§3), e «não sei» nunca pode virar um destino.
 */

// Os dois conjuntos são os do SCHEMA (`GROUP_IDS`/`ROW_IDS` em schema.ts) — uma
// fonte só, e os nomes daqui ficam porque `conciliacao.tsx` e os testes os importam.
/** Ids de GRUPO do DRE — `row_id` de `despesa`/`entrada`, destino `extra`. */
export const GRUPO_IDS: ReadonlySet<string> = GROUP_IDS;

/** Ids de LINHA do DRE que vêm do SCHEMA — destino `linha`. */
export const ROW_IDS: ReadonlySet<string> = ROW_IDS_DO_SCHEMA;

/**
 * 🔴 AS DUAS LISTAS SÃO EXPLÍCITAS, e a segunda existe por causa de um buraco
 * que só apareceu quando alguém tentou derrubar a regra.
 *
 * A primeira versão tinha só `KINDS_DE_GRUPO` e tratava todo o resto como linha.
 * Parecia equivalente e não era: um `kind` que ninguém ensinou — o `trabalhista` que
 * a folha vinda do Legal vai exigir — caía no «resto» e, com um `row_id` que
 * por acaso fosse linha, PASSAVA. A conferência contra o `kind` só pegava o caso
 * em que o id era grupo. Metade da guarda.
 *
 * ⭐ Com as duas listas, kind fora de ambas não tem resposta — e não ter
 *    resposta é resposta: RECUSO. É o §3 outra vez, no lugar em que ele mais
 *    custa: «não sei» não pode escolher o lado que der menos trabalho.
 *
 * ⚠️ O arame que congela isto está em `destinoDoCadastro.test.ts`: a união das
 *    duas listas tem de ser exatamente os `kind` que `ExtraKind` declara. Kind
 *    novo quebra a suíte antes de classificar dinheiro.
 */
/** `row_id` é GRUPO do DRE — `combine.ts:20`. */
export const KINDS_DE_GRUPO: ReadonlySet<string> = new Set(["despesa", "entrada"]);
/**
 * `row_id` é LINHA do DRE. Os quatro primeiros por `combine.ts:18`; `fixa` por
 * medição (09/09/2026), porque `combine.ts` não o lista em lado nenhum e o
 * consome como linha crua em `combine.ts:81` + `combineEntries` + `sumGroup`.
 */
export const KINDS_DE_LINHA: ReadonlySet<string> = new Set([
  "locacao", "investimento", "financiamento", "iptu", "fixa",
]);

/** O mínimo do cadastro que a ponte lê. Aceita `Extra` inteiro sem conversão. */
export interface CadastroParaDestino {
  kind: string;
  row_id: string | null;
  label: string;
}

/**
 * 🔴 OS DOIS DESTINOS SÃO RAMOS SEPARADOS DO TIPO, e não um objeto com campos
 * que às vezes valem. Escrito como um ramo só, o compilador aceitava
 * `label: null` num destino `extra` — e `banco_conciliar` grava o que recebe,
 * sem validar nada (medido na função SQL em 09/09/2026). Um `extra` sem rótulo
 * é uma despesa no DRE que ninguém consegue nomear depois.
 *
 * ⭐ Separados assim, a regra vira estrutura: `extra` SEMPRE tem rótulo e é
 * grupo; `linha` NUNCA tem rótulo e nunca é grupo. Não há como escrever o
 * contrário sem o compilador reclamar.
 */
export type PropostaDeDestino =
  /** `row_id` é linha do DRE (SCHEMA ou custom row). Sem rótulo: a linha já tem nome. */
  | { pode: true; destino: "linha"; rowId: string; label: null; ehGrupo: false }
  /** `row_id` é GRUPO do DRE. O rótulo do cadastro vira o nome da despesa/entrada extra. */
  | { pode: true; destino: "extra"; rowId: string; label: string; ehGrupo: true }
  /** Não dá para propor destino. `motivo` é frase de tela, não código de erro. */
  | { pode: false; motivo: string };

/**
 * Traduz um cadastro em destino de conciliação, ou recusa dizendo por quê.
 *
 * @param customRowIds ids de `custom_rows` da unidade. Linha criada pelo
 *   usuário não está no SCHEMA e mesmo assim é linha legítima do DRE; sem esta
 *   lista ela seria recusada por engano. Vazio = «não há», que é diferente de
 *   não passar o argumento — por isso ele é obrigatório.
 */
/**
 * A DECISÃO PELO ID, sem olhar `kind` — porque nem toda fonte tem `kind`.
 *
 * ⭐ A `contraparte` também guarda um `row_id` (o Wellhub aponta para `gympass`,
 * o TotalPass para `totalpass`) e precisa da MESMA divisa. Repetir a regra
 * lá seria a cópia que o §2.1 do CLAUDE.md proíbe — e a cópia que diverge
 * é como o `fixa` foi para o lado errado.
 *
 * ⚠️ Sem o `kind` não há conferência cruzada: esta função confia no id. Quem
 *    TEM `kind` deve usar `propostaDoCadastro`, que confere e recusa na
 *    discordância.
 */
export function propostaPorRowId(
  rowId: string | null,
  label: string,
  customRowIds: ReadonlySet<string>,
): PropostaDeDestino {
  const id = (rowId ?? "").trim();
  if (id === "") {
    return { pode: false, motivo: `«${label}» não tem linha do DRE cadastrada.` };
  }
  const ehGrupo = GRUPO_IDS.has(id);
  const ehLinha = ROW_IDS.has(id) || customRowIds.has(id);

  if (ehGrupo && ehLinha) {
    return {
      pode: false,
      motivo: `«${id}» é ao mesmo tempo grupo e linha do DRE — não dá para saber para onde vai.`,
    };
  }
  if (!ehGrupo && !ehLinha) {
    return { pode: false, motivo: `Não reconheço «${id}» como linha nem grupo do DRE.` };
  }
  if (!ehGrupo) return { pode: true, destino: "linha", rowId: id, label: null, ehGrupo: false };

  const rotulo = label.trim();
  if (rotulo === "") {
    return { pode: false, motivo: `O cadastro em «${id}» não tem nome, e despesa extra sem nome ninguém identifica depois.` };
  }
  return { pode: true, destino: "extra", rowId: id, label: rotulo, ehGrupo: true };
}

export function propostaDoCadastro(
  e: CadastroParaDestino,
  customRowIds: ReadonlySet<string>,
): PropostaDeDestino {
  const id = (e.row_id ?? "").trim();

  // §3: cadastro sem destino gravado é «não tem», e diz isso.
  if (id === "") {
    return { pode: false, motivo: `O cadastro «${e.label}» não tem linha do DRE gravada.` };
  }

  // 🔴 A CONFERÊNCIA CONTRA O `kind`, que só esta função pode fazer — e com
  //    TRÊS saídas. Ela vem ANTES da decisão pelo id: discordância é «não
  //    sei», e «não sei» não escolhe o lado mais cômodo.
  const kindDizGrupo = KINDS_DE_GRUPO.has(e.kind);
  const kindDizLinha = KINDS_DE_LINHA.has(e.kind);
  if (!kindDizGrupo && !kindDizLinha) {
    return {
      pode: false,
      motivo: `Não sei o que o tipo «${e.kind}» aponta no DRE — ninguém me ensinou esse tipo de cadastro.`,
    };
  }
  const ehGrupo = GRUPO_IDS.has(id);
  const ehLinha = ROW_IDS.has(id) || customRowIds.has(id);
  if (ehGrupo && ehLinha) {
    return {
      pode: false,
      motivo: `«${id}» é ao mesmo tempo grupo e linha do DRE — não dá para saber para onde vai.`,
    };
  }
  if (!ehGrupo && !ehLinha) {
    return { pode: false, motivo: `Não reconheço «${id}» como linha nem grupo do DRE.` };
  }
  if (kindDizGrupo !== ehGrupo) {
    return {
      pode: false,
      motivo:
        `O cadastro «${e.label}» é do tipo ${e.kind}, que aponta para ` +
        `${kindDizGrupo ? "grupo" : "linha"}, mas «${id}» é ` +
        `${ehGrupo ? "grupo" : "linha"}. Confira o cadastro antes de classificar.`,
    };
  }

  // Conferido, a decisão é a mesma de qualquer fonte que traga um row_id.
  return propostaPorRowId(id, e.label, customRowIds);
}
