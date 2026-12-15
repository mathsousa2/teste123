import type { Forca } from "./ordem";
import { normalizar } from "./fonteContraparte";

/**
 * A SEXTA FONTE: o que o próprio banco escreveu.
 *
 * 🔴 E A DESCOBERTA QUE DESENHA ESTA FONTE: quase tudo que o banco escreve diz
 * COMO o dinheiro andou, não O QUE ele era.
 *
 * Medido em 09/09/2026 sobre as 5.931 linhas de Rio das Pedras:
 *
 *   PIX ENVIADO                        2.091   ← não identifica nada
 *   PIX RECEBIDO                       1.203   ← não identifica nada
 *   PAGAMENTO DE BOLETO OUTROS BANCOS    173   ← não identifica nada
 *   PIX AGENDADO / TED / DEVOLVIDO       ...   ← não identificam nada
 *
 * São 3.574 linhas — 60% do extrato — em que o banco só conta o MEIO. Uma fonte
 * que tentasse tirar destino daí estaria adivinhando.
 *
 * ⭐ Mas as outras identificam, e valem muito. Medido:
 *
 *   vendas       1.265 linhas   R$ 2.591.160,41   cartão de crédito e débito
 *   juros          489 linhas   R$     8.045,87   tarifas do banco
 *   energia         17 linhas   R$   279.339,34
 *   água            17 linhas   R$   117.122,78
 *   imposto         14 linhas   R$    41.934,73   DARF
 *   telefone        27 linhas   R$     2.584,44
 *   emprestimos     10 linhas   R$    39.538,62
 *   ─────────────────────────────────────────────
 *   1.839 linhas e R$ 3.079.726,78
 *
 * ⚠️ Os ids acima são os de 09/09. Na DRE por natureza (15/09/2026) três
 *    trocaram: `juros` → `tarifas_bancarias`, `imposto` (o DARF) → `inss` — o
 *    DARF de jun/2026 era o INSS patronal, medido — e `emprestimos` → `principal`
 *    (a parcela inteira aponta para a linha do cadastro; o motor desdobra os
 *    juros pelas sintéticas). As contagens não mudaram.
 *
 * 🔴 E ELA É PROVA, não pista — `ordem.ts` já dizia. Não é substring de nome
 * escolhido por alguém: é o rótulo que o Santander imprime, e ele não trunca
 * nem varia com quem digitou.
 *
 * ⚠️ O QUE FICOU DE FORA DE PROPÓSITO, e por quê:
 *
 *   PAGAMENTO DE TRIBUTO PMSP (11 linhas, R$ 115.618,50) — tributo municipal
 *     pode ser IPTU ou ISS, e são linhas diferentes do DRE. O banco diz o
 *     município, não o tributo. Adivinhar aqui é caro: o IPTU tem cadastro
 *     próprio e casaria em dobro.
 *   DEBITO AUTOM MENSALIDADE TV A CABO (12 linhas, R$ 1.157,00) — «TV a cabo»
 *     não é linha do DRE. Poderia ser internet; poderia não ser.
 *
 * ⭐ Deixar de fora o que não se sabe é o trabalho, não a falta dele. O §3:
 * «não sei» tem de continuar sendo «não sei».
 */

/** O que o banco escreve, e a linha do DRE que aquilo identifica. */
interface Regra {
  /** Casa quando o histórico normalizado CONTÉM isto. */
  contem: string;
  rowId: string;
  /** A direção esperada. Direção contrária é estorno, e estorno não é destino. */
  entrada: boolean;
  /** Quantas linhas isto pegava em 09/09/2026, em Rio das Pedras. */
  medido: number;
  /**
   * Casa só como PALAVRA inteira (delimitada por espaço), não como pedaço de
   * outra. Existe por causa de «das»: como substring ele mora dentro de
   * «todas», «liquidadas», «agendadas». As regras antigas continuam substring
   * — «tarifa» pega «TARIFAS», e foi assim que as 489 foram medidas.
   */
  palavra?: boolean;
}

/**
 * 🔴 A LISTA É CONGELADA E MEDIDA, e cada linha traz quantas ela pegava. Regra
 * nova entra com número; sem número não entra. É o §1 do CLAUDE.md: número de
 * aceite não se arredonda, e regra sem medição é palpite com aparência de dado.
 *
 * ⚠️ A ÚNICA exceção é a regra do DAS (D10, 15/09/2026): entrou por decisão
 *    do Gustavo com `medido: 0`, e o zero é afirmação honesta — «regra nova,
 *    não medida». Quando for medida em Rio das Pedras, o número entra aqui.
 */
export const REGRAS: ReadonlyArray<Regra> = [
  // ⭐ O maior pedaço: a receita de cartão da academia.
  { contem: "cartao de credito", rowId: "vendas", entrada: true, medido: 771 },
  { contem: "cartao de debito", rowId: "vendas", entrada: true, medido: 494 },

  // ⚠️ Até 15/09 a linha se chamava `juros` e o nome dela já era «Tarifas
  //    bancárias» — o id enganava. Agora o id diz o que a linha é
  //    (`tarifas_bancarias`, grupo `financeiro`). Conferido em `schema.ts`.
  { contem: "tarifa", rowId: "tarifas_bancarias", entrada: false, medido: 489 },

  { contem: "agua e esgoto", rowId: "agua", entrada: false, medido: 17 },
  { contem: "energia eletrica", rowId: "energia", entrada: false, medido: 7 },
  { contem: "conta luz", rowId: "energia", entrada: false, medido: 10 },
  { contem: "telefone", rowId: "telefone", entrada: false, medido: 12 },
  { contem: "celular", rowId: "telefone", entrada: false, medido: 15 },
  // ⚠️ Era `imposto`. O DARF de jun/2026 era o INSS patronal (medido, 09/09) —
  //    a linha `darf` do DRE saiu por isso, e o DARF aponta para `inss`.
  { contem: "darf", rowId: "inss", entrada: false, medido: 14 },
  // Era `emprestimos`: a parcela inteira aponta para a linha do cadastro
  // (`principal`, D1/D25); juros × amortização é o motor quem desdobra.
  { contem: "prest emprest", rowId: "principal", entrada: false, medido: 10 },

  // D10 — regra nova, não medida (ver o aviso acima): o DAS do Simples é a
  // dedução `das`. «das» só como palavra inteira; «simples nacional» pode ser substring.
  { contem: "das", rowId: "das", entrada: false, medido: 0, palavra: true },
  { contem: "simples nacional", rowId: "das", entrada: false, medido: 0 },
];

export interface LinhaParaHistorico {
  historico: string;
  entrou: boolean;
}

export type LeituraDoHistorico =
  | { situacao: "casou"; rowId: string; forca: Forca; porque: string }
  /** O banco escreveu, mas na direção contrária — estorno, devolução. */
  | { situacao: "invertido"; rowId: string; porque: string }
  /** O banco só disse COMO o dinheiro andou. */
  | { situacao: "nada" };

export function lerHistorico(l: LinhaParaHistorico): LeituraDoHistorico {
  const t = normalizar(l.historico);
  for (const r of REGRAS) {
    // `palavra`: o texto normalizado só tem espaços simples; cercar os dois
    // lados de espaço é o que faz «das» não casar dentro de «todas».
    const casa = r.palavra ? ` ${t} `.includes(` ${r.contem} `) : t.includes(r.contem);
    if (!casa) continue;
    if (r.entrada !== l.entrou) {
      // ⚠️ Direção contrária é fato, não ruído: uma tarifa que ENTRA é estorno
      //    de tarifa, e mandar isso para «Tarifas bancárias» soma despesa
      //    onde houve devolução. A fonte diz o que viu e não escolhe.
      return {
        situacao: "invertido",
        rowId: r.rowId,
        porque: `O banco escreveu «${l.historico}», mas o dinheiro foi na direção contrária — parece estorno.`,
      };
    }
    return {
      situacao: "casou",
      rowId: r.rowId,
      // 🔴 Prova: é o rótulo que o banco imprime, não um nome que alguém digitou.
      forca: "prova",
      porque: `O banco escreveu «${l.historico}».`,
    };
  }
  return { situacao: "nada" };
}

/** O texto que a tela mostra. */
export function porqueDoHistorico(l: LeituraDoHistorico): string | null {
  return l.situacao === "nada" ? null : l.porque;
}
