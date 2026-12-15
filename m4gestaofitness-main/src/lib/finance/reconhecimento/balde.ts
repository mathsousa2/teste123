import type { Balde } from "../retratoDoMes";
import { normalizar } from "./fonteContraparte";

/**
 * DE «O QUE É ESTA LINHA» PARA «EM QUE BALDE ELA CAI».
 *
 * 🔴 A ORDEM AQUI É A ORDEM DO `ordem.ts`, e ela custou R$ 154.820,40 quando
 * estava invertida.
 *
 * O PIX de R$ 66.193,32 com `complemento = "lepada"` é, ao mesmo tempo,
 * pagamento para empresa do grupo E parcela do FGI 2 Milhões. Medido: quatro
 * linhas desse valor e mais onze de R$ 20.189,48, todas iguais. Se `grupo`
 * viesse antes de `financiamento`, R$ 154.820,40 de serviço de dívida virariam
 * «transferência», e o dono acreditaria ter dinheiro estacionado que já foi.
 *
 * ⭐ Por isso esta função pergunta na ordem, e a primeira que responde ganha:
 *
 *     1. o banco escreveu CONTAMAX?        →  bolso   (prova: é a palavra dele)
 *     2. o destino é linha de financiamento? →  financiamento
 *     3. a contraparte é empresa do grupo?  →  grupo
 *     4. o resto                            →  operação
 *
 * ⚠️ E o passo 4 NÃO é «não sei»: é «nada disto», que é uma resposta. Linha que
 *    o motor não reconheceu É operação até prova em contrário — o dia a dia é
 *    o caso comum, e jogá-la num balde de dúvida faria a ponte não fechar.
 */

/**
 * As duas linhas do DRE que são CAIXA de financiamento (grupo `caixa`, abaixo da
 * linha): o principal da parcela e a amortização extraordinária. Era
 * `emprestimos` + `amortizacao_extra` até 15/09/2026. `juros_fin` fica de fora
 * de propósito: juros são despesa financeira, entram no resultado — balde de
 * operação, não de financiamento.
 */
const LINHAS_DE_FINANCIAMENTO: ReadonlySet<string> = new Set(["principal", "amortizacao_extra"]);

export interface SinaisDaLinha {
  historico: string;
  complemento: string;
  /** O destino que o motor propôs, quando propôs. */
  rowId?: string | null;
  /** `tipo` da contraparte que casou, quando casou. */
  tipoContraparte?: string | null;
}

export interface LeituraDoBalde {
  balde: Balde;
  /** A frase que explica a escolha. A tela mostra; o teste congela. */
  porque: string;
}

/**
 * 🔴 «CONTAMAX» É A PALAVRA DO BANCO, e é por isso que ela vem primeiro.
 *
 * Não é heurística minha sobre um nome: é o rótulo que o Santander escreve na
 * linha da aplicação automática. Medido em agosto/2026: 21 linhas em Rio das
 * Pedras, R$ 233.732,26 de ida e R$ 216.267,92 de volta.
 */
function ehContamax(s: SinaisDaLinha): boolean {
  const t = normalizar(`${s.historico} ${s.complemento}`);
  return t.includes("contamax");
}

export function baldeDaLinha(s: SinaisDaLinha): LeituraDoBalde {
  if (ehContamax(s)) {
    return {
      balde: "bolso",
      porque: "O banco escreveu CONTAMAX: é a aplicação automática, o mesmo dinheiro mudando de bolso.",
    };
  }

  const row = (s.rowId ?? "").trim();
  if (row && LINHAS_DE_FINANCIAMENTO.has(row)) {
    return {
      balde: "financiamento",
      porque: "Vai para o principal de financiamento do DRE — abaixo da linha. A parcela tem juros dentro, e só os juros são despesa (resultado financeiro).",
    };
  }

  if (s.tipoContraparte === "grupo") {
    return {
      balde: "grupo",
      porque: "A contraparte é uma empresa do grupo: não é despesa nem receita, mas mexe no caixa.",
    };
  }

  return {
    balde: "operacao",
    porque: "É o dia a dia da academia.",
  };
}
