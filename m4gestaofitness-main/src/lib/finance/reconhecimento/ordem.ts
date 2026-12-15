/**
 * A ORDEM DAS FONTES — e ela É a regra, não a organização dela.
 *
 * 🔴 UMA LINHA DO EXTRATO PODE SER DUAS COISAS AO MESMO TEMPO, e as duas serem
 * verdade. O PIX de R$ 66.193,32 para a empresa «lepada» em 17/08/2026 é:
 *   (a) pagamento para uma empresa do grupo  ✓
 *   (b) a parcela do financiamento FGI 2 Milhões  ✓
 * A tela escreve UM rótulo. Quem pergunta primeiro ganha.
 *
 * ⚠️ E o preço da ordem errada foi medido, duas vezes, em 09/09/2026:
 *   · financiamento depois de grupo → R$ 154.820,40 de serviço de dívida viram
 *     «transferência», e o dono acredita ter dinheiro estacionado que já foi.
 *   · franqueadora depois de grupo → R$ 25.666,39 de despesa somem do resultado.
 *
 * ⭐ E POR ISSO ELA É CÓDIGO, NÃO COLUNA. Decisão que custa R$ 154 mil passa por
 * diff, revisão e teste — não por um `update` numa coluna `prioridade` que
 * ninguém revisa. É o inverso do §2 do CLAUDE.md aplicado com a cabeça: o §2
 * manda o que varia por MÓDULO virar dado; a ordem não varia por módulo, varia
 * por consequência.
 */

export const FONTES = [
  "pessoa",       // 1 · o que uma pessoa já respondeu sobre ESTA linha
  "cadastro",     // 2 · `extras` — uma pessoa já decidiu a linha do DRE
  "cronograma",   // 3 · `financiamento_parcelas`
  "contrato",     // 4 · `legal_campos` — só campo CONFERIDO
  "contraparte",  // 5 · CNPJ do extrato × `banco_contrapartes`
  "historico",    // 6 · o texto que o próprio banco escreve
  "lote",         // 7 · 3 ou mais iguais no mesmo dia
  "par",          // 8 · exatamente 2 iguais no mesmo dia
] as const;

export type FonteId = (typeof FONTES)[number];

/**
 * Os pares cuja inversão JÁ CUSTOU DINHEIRO. O teste que os congela traz o
 * valor na mensagem de erro.
 *
 * ⚠️ São DOIS. As outras posições são julgamento, não medição — e isso está
 * dito aqui para ninguém confundir «congelado» com «provado».
 */
export const PARES_MEDIDOS: ReadonlyArray<{
  antes: FonteId; depois: FonteId; motivo: string; custo: number;
}> = [
  {
    antes: "cronograma", depois: "contraparte",
    motivo: "invertido, serviço de dívida vira transferência entre empresas",
    custo: 154820.40,
  },
  {
    antes: "cadastro", depois: "contraparte",
    motivo: "invertido, a franqueadora vira empresa do grupo e a despesa some",
    custo: 25666.39,
  },
];

export function posicaoDe(f: FonteId): number {
  return FONTES.indexOf(f);
}

/** A força de um casamento. Prova entra por uma porta, pista por outra. */
export type Forca = "prova" | "pista";

/**
 * 🔴 FORÇA NÃO ORDENA, e confundir as duas reintroduz o erro de R$ 154.820,40
 * por outro caminho.
 *
 * O CNPJ da «lepada» é PROVA — não trunca, não perde acento. O cronograma casa
 * por valor ± R$ 1,00, o que é PISTA. E ainda assim o cronograma vem antes:
 * a ordem diz QUAL pergunta responde a linha; a força diz QUANTA confiança a
 * resposta merece.
 *
 * Só o que é prova pode ser confirmado em lote sem alguém olhar linha a linha.
 *
 * ⚠️ E ESTA TABELA É O PADRÃO, NÃO A ÚLTIMA PALAVRA. Uma leitura pode trazer
 * força própria em `Leitura.forca` — a `contraparte` traz, porque casar por
 * documento e casar por nome não valem a mesma coisa. Ler só esta tabela e
 * concluir «contraparte é sempre prova» é a leitura errada.
 */
export const FORCA_DA_FONTE: Record<FonteId, Forca> = {
  pessoa: "prova",       // alguém disse, sobre esta linha
  cadastro: "pista",     // casa por VALOR; dois cadastros podem ter o mesmo
  cronograma: "pista",   // idem, com tolerância de R$ 1,00
  contrato: "pista",     // nome truncado, ou relação aritmética
  contraparte: "prova",  // documento não trunca
  historico: "prova",    // o banco escreveu
  lote: "pista",         // forma, não identidade
  par: "pista",          // dois valores iguais podem ser coincidência
};

export interface Leitura<T = unknown> {
  fonte: FonteId;
  situacao: "casou" | "varios" | "nao-sei" | "nada";
  /**
   * 🔴 A FORÇA DESTA LEITURA, quando ela não é a da fonte inteira.
   *
   * `FORCA_DA_FONTE` responde «quanto vale esta FONTE», e para sete das oito
   * isso basta. Para `contraparte`, não: medido em 09/09/2026, ela casa por
   * DOCUMENTO (33 do TotalPass, 12 do Wellhub — documento não trunca, é
   * prova) e também por NOME (90 da LEPADA, cujo complemento é a palavra
   * «lepada» e mais nada — substring em texto, é pista).
   *
   * ⚠️ Sem este campo, as 90 linhas da LEPADA entrariam em confirmação de
   *    lote com carimbo de prova, por substring de nome — que é exatamente
   *    o erro que custou R$ 25.666,39 quando «ACADEMIA GAVIOES FRANQUEA»
   *    virou empresa do grupo.
   *
   * ⭐ Ausente = usa a da fonte. A regra geral continua sendo a tabela.
   */
  forca?: Forca;
  /** O destino no DRE, quando a fonte sabe. */
  rowId?: string | null;
  rowIdEhGrupo?: boolean;
  /** A frase que a tela mostra. Descreve o que casou; nunca inventa. */
  porque?: string;
  dados?: T;
}

export interface Reconhecimento {
  vencedora: Leitura | null;
  /** 🔴 As perdedoras NÃO são descartadas: são a segunda leitura. */
  outras: Leitura[];
  forca: Forca | null;
  /** true só quando a força é prova E nenhuma fonte de ordem superior calou. */
  confirmavelEmLote: boolean;
  /**
   * 🔴 O INVARIANTE QUE FALTAVA. Se uma fonte de ordem SUPERIOR à vencedora
   * respondeu «nao-sei» — a consulta dela falhou, não é que ela olhou e não
   * achou —, a decisão caiu num degrau mais baixo POR ACIDENTE. A proposta
   * então sai como pista e fora do lote, com o motivo gravado NA LINHA.
   *
   * ⚠️ Sem isto, «não sei» vira «não tem» exatamente na junta onde isso vale
   * R$ 154.820,40 — e a pessoa confirma em lote sem nunca ver o aviso.
   */
  degrausMudos: FonteId[];
}

export function arbitrar(leituras: Leitura[]): Reconhecimento {
  const porPosicao = [...leituras].sort((a, b) => posicaoDe(a.fonte) - posicaoDe(b.fonte));
  const vencedora = porPosicao.find((l) => l.situacao === "casou") ?? null;

  const degrausMudos = vencedora
    ? porPosicao
        .filter((l) => posicaoDe(l.fonte) < posicaoDe(vencedora.fonte) && l.situacao === "nao-sei")
        .map((l) => l.fonte)
    : porPosicao.filter((l) => l.situacao === "nao-sei").map((l) => l.fonte);

  // A força da LEITURA vence a da fonte quando existe — ver `Leitura.forca`.
  const forcaBruta = vencedora ? (vencedora.forca ?? FORCA_DA_FONTE[vencedora.fonte]) : null;
  const forca: Forca | null =
    forcaBruta === "prova" && degrausMudos.length > 0 ? "pista" : forcaBruta;

  return {
    vencedora,
    outras: porPosicao.filter((l) => l !== vencedora && l.situacao !== "nada"),
    forca,
    confirmavelEmLote: forca === "prova" && degrausMudos.length === 0,
    degrausMudos,
  };
}
