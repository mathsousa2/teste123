import type { Extra } from "../combine";
import { lerCadastro, porqueDoCadastro, type OpcoesDoCadastro } from "./fonteCadastro";
import { lerContraparte, porqueDaContraparte, type Contraparte } from "./fonteContraparte";
import { lerHistorico, porqueDoHistorico } from "./fonteHistorico";
import { propostaDoCadastro, propostaPorRowId, type PropostaDeDestino } from "./destino";
import { arbitrar, type FonteId, type Forca, type Leitura } from "./ordem";

/**
 * DE LEITURA POR LINHA PARA PROPOSTA POR CARTÃO.
 *
 * 🔴 O QUE ISTO ACRESCENTA À TELA QUE JÁ EXISTE, e é uma coisa só.
 *
 * A `/contas/conciliacao` já sabe classificar em lote: «Selecionar vários», os
 * quatro destinos com teclas 1–4, `banco_conciliar_lote` gravando tudo ou nada,
 * e o Desfazer por lote. O que ela NÃO faz é achar o lote: o operador abre 130
 * lançamentos e garimpa a olho os que são a mesma coisa.
 *
 * ⭐ Um cartão daqui É uma seleção já feita. «Marcar os 17» enche a mesma `sel`,
 * escolhe o mesmo destino, e a pessoa aperta o mesmo botão de sempre.
 *
 * 🔴 E A PESSOA CONTINUA APERTANDO. Isto propõe; não confirma. §9 do CLAUDE.md.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 🔴 TRÊS FONTES, E É POR ISSO QUE `arbitrar()` EXISTE.
 *
 * Com uma fonte só não há o que arbitrar, e por isso o `ordem.ts` ficou escrito,
 * testado e chamado por ninguém. Com duas, a pergunta aparece — e ela é a que
 * já custou dinheiro duas vezes:
 *
 *   O PIX de R$ 66.193,32 com `complemento = "lepada"` é, ao mesmo tempo:
 *     · pagamento para uma empresa do grupo         (contraparte, posição 5)
 *     · a parcela do FGI 2 Milhões                  (cadastro,    posição 2)
 *
 * Medido em 09/09/2026: são QUATRO linhas desse valor, e mais ONZE de
 * R$ 20.189,48, todas com `complemento = "lepada"`. O `cadastro` vence pela
 * ordem — é serviço de dívida, não transferência —, e é exatamente a inversão
 * que `PARES_MEDIDOS` guarda com custo de R$ 25.666,39.
 *
 * ⚠️ E O SINAL ENTRA NA CHAVE DO CARTÃO. `lerCadastro` casa por direção antes
 *    de casar por valor, então cartão de cadastro nunca mistura. `lerContraparte`
 *    NÃO: a LEPADA tem entrada e saída. Sem o sinal na chave, um cartão misto
 *    ofereceria menos destinos do que promete — `destinosPara` (banco.ts:214)
 *    corta para «Linha do DRE» e «Não é DRE» quando os sinais se misturam.
 */

/** O que a sugestão precisa saber de um lançamento pendente. Subconjunto de `BancoPendente`. */
export interface LinhaPendenteParaSugestao {
  id: string;
  valor: number;
  resta: number;
  alocado: number;
  creditoDebito: string;
  dataLancamento: string;
  historico: string;
  complemento: string;
}

export interface Sugestao {
  /** `<fonte>:<id>:<sinal>` — o sinal entra porque cartão misto não pode existir. */
  chave: string;
  fonte: FonteId;
  label: string;
  /** A frase que a tela mostra. Sai da fonte; nunca é inventada aqui. */
  porque: string;
  /** Para onde vai, ou por que não dá. Cartão que não pode não ganha botão. */
  proposta: PropostaDeDestino;
  linhas: LinhaPendenteParaSugestao[];
  /** Soma do que seria classificado — o `resta`, que é o que a gravação usa. */
  soma: number;
  entrou: boolean;
  /** 🔴 `prova` pode ir para lote sem alguém olhar linha a linha; `pista`, não. */
  forca: Forca;
  confirmavelEmLote: boolean;
  /** Fontes de ordem superior que responderam «não sei» — ver `ordem.ts`. */
  degrausMudos: FonteId[];
  /** 🔴 As perdedoras NÃO são descartadas: são a segunda leitura. */
  outras: { fonte: FonteId; porque: string }[];
  /**
   * 🔴 O QUE O CADASTRO ESPERA POR MÊS — e ele existe para uma pergunta:
   * «isto marcou mais lançamentos do que deveria?».
   *
   * A fonte `cadastro` casa por VALOR e mais nada. Um cadastro mensal de
   * R$ 1.500 casa com QUALQUER débito de R$ 1.500 daquele mês — e medido em
   * Rio das Pedras há 3 a 5 desses por mês, de contrapartes que não têm
   * relação nenhuma com ele. Com `linhas.length > 1`, a tela avisa.
   *
   * `null` para a `contraparte`, que não casa por valor.
   */
  valorEsperadoNoMes: number | null;
  /**
   * Meses a recuar na competência. O Wellhub e o TotalPass pagam em M o que foi
   * consumido em M−1, e a tela precisa saber disso para não jogar a receita no
   * mês errado.
   */
  competenciaOffsetMeses: number;
}

export interface Sugestoes {
  /** Cartões, do maior valor para o menor: o dinheiro que mais pesa primeiro. */
  cartoes: Sugestao[];
  /** Linhas que casaram com mais de um candidato NA MESMA fonte. Viram pergunta. */
  ambiguas: { linha: LinhaPendenteParaSugestao; porque: string }[];
  /**
   * ⚠️ Quantos pendentes ficaram de fora por já terem classificação parcial.
   * Mexer neles pisaria numa decisão em curso.
   */
  parcialmenteClassificados: number;
}

/** A unidade que o DRE usa para este cadastro — a mesma regra de `combine.ts:71`. */
function unidadeEfetiva(e: Extra): string {
  const meta = (e.meta ?? {}) as Record<string, unknown>;
  const pagador = e.kind === "financiamento" ? (meta.paid_by_unit_id as string | undefined) : undefined;
  return pagador || e.unit_id;
}

/**
 * 🔴 A UNIDADE É PARÂMETRO OBRIGATÓRIO, e isso custou uma segunda leitura.
 *
 * `lerCadastro` casa por VALOR, mês e direção — nunca por unidade. E
 * `banco_conciliar` tira o `unit_id` da CONTA do lançamento, nunca do cadastro.
 * Sem filtrar aqui, um débito de Rio das Pedras que bata dentro de R$ 1,00 com
 * um cadastro da Aricanduva casa como «casou», e a tela mostra uma justificativa
 * que descreve outra academia.
 *
 * ⚠️ Hoje a tela já passa `extras` de uma unidade só. Isso não basta: quem
 *    protege o dado não pode ser o hábito do chamador.
 */
export function sugestoesDoCadastro(
  pendentes: readonly LinhaPendenteParaSugestao[],
  extras: readonly Extra[],
  ano: number,
  mes: number,
  customRowIds: ReadonlySet<string>,
  unitId: string,
  contrapartes: readonly Contraparte[] = [],
  opcoes: OpcoesDoCadastro = {},
): Sugestoes {
  const daUnidade = extras.filter((e) => unidadeEfetiva(e) === unitId);
  const porChave = new Map<string, Sugestao>();
  const ambiguas: Sugestoes["ambiguas"] = [];
  let parcialmenteClassificados = 0;

  for (const p of pendentes) {
    if (p.alocado > 0) {
      parcialmenteClassificados++;
      continue;
    }
    const entrou = p.creditoDebito !== "DEBITO";
    const sinal = entrou ? "C" : "D";

    // ── as duas fontes, cada uma respondendo o que sabe ──────────────
    const doCadastro = lerCadastro({ valor: Math.abs(p.valor), entrou }, daUnidade as Extra[], ano, mes, opcoes);
    const doHistorico = lerHistorico({ historico: p.historico ?? "", entrou });
    const daContraparte = lerContraparte(
      { complemento: p.complemento ?? "", historico: p.historico ?? "" },
      contrapartes,
    );

    // ⚠️ Ambiguidade dentro de uma fonte é pergunta, não escolha — e uma
    //    fonte ambígua NÃO impede a outra de responder: `arbitrar` só olha
    //    quem disse «casou».
    if (doCadastro.situacao === "varios" && daContraparte.situacao !== "casou") {
      ambiguas.push({ linha: p, porque: porqueDoCadastro(doCadastro) ?? "" });
      continue;
    }
    if (daContraparte.situacao === "varios" && doCadastro.situacao !== "casou") {
      ambiguas.push({ linha: p, porque: porqueDaContraparte(daContraparte) ?? "" });
      continue;
    }

    const leituras: Leitura[] = [
      {
        fonte: "cadastro",
        situacao: doCadastro.situacao === "abaixo-do-piso" ? "nada" : doCadastro.situacao,
        rowId: doCadastro.situacao === "casou" ? doCadastro.candidato.rowId : null,
        porque: porqueDoCadastro(doCadastro) ?? undefined,
      },
      {
        fonte: "contraparte",
        situacao: daContraparte.situacao === "casou" ? "casou" : daContraparte.situacao === "varios" ? "varios" : "nada",
        // 🔴 A força da LEITURA, não a da fonte: documento é prova, nome é pista.
        forca: daContraparte.situacao === "casou" ? daContraparte.forca : undefined,
        rowId: daContraparte.situacao === "casou" ? daContraparte.contraparte.rowId : null,
        porque: porqueDaContraparte(daContraparte) ?? undefined,
      },
      {
        fonte: "historico",
        // ⚠️ «invertido» é «nada» para a arbitragem: o banco escreveu, mas na
        //    direção contrária. Não é destino — é aviso de estorno, e ele
        //    viaja no `porque` para a tela mostrar.
        situacao: doHistorico.situacao === "casou" ? "casou" : "nada",
        rowId: doHistorico.situacao === "casou" ? doHistorico.rowId : null,
        porque: porqueDoHistorico(doHistorico) ?? undefined,
      },
    ];

    const r = arbitrar(leituras);
    if (!r.vencedora || r.forca === null) continue;

    // ── quem ganhou decide a chave, o rótulo e a proposta ────────────
    let chave: string;
    let label: string;
    let proposta: PropostaDeDestino;
    let offset = 0;
    let esperado: number | null = null;

    if (r.vencedora.fonte === "cadastro" && doCadastro.situacao === "casou") {
      const c = doCadastro.candidato;
      chave = `cadastro:${c.extraId}:${sinal}`;
      label = c.label;
      esperado = c.valorEsperado;
      proposta = propostaDoCadastro({ kind: c.kind, row_id: c.rowId, label: c.label }, customRowIds);
    } else if (r.vencedora.fonte === "historico" && doHistorico.situacao === "casou") {
      // ⭐ O banco escreveu. O rótulo do cartão é o que ELE escreveu, não um
      //    nome que eu inventei — e é isso que faz a proposta conferível.
      label = p.historico;
      chave = `historico:${doHistorico.rowId}:${sinal}`;
      proposta = propostaPorRowId(doHistorico.rowId, p.historico, customRowIds);
    } else if (r.vencedora.fonte === "contraparte" && daContraparte.situacao === "casou") {
      const c = daContraparte.contraparte;
      label = c.apelido ?? c.nome;
      chave = `contraparte:${c.documento}:${sinal}`;
      proposta = propostaPorRowId(c.rowId, label, customRowIds);
      offset = c.competenciaOffsetMeses;
    } else {
      continue;
    }

    const existente = porChave.get(chave);
    if (existente) {
      existente.linhas.push(p);
      existente.soma += p.resta;
      // ⚠️ Um degrau mudo numa linha vale para o cartão inteiro: se a fonte
      //    calou para uma, a decisão do lote inteiro merece a segunda leitura.
      if (!existente.confirmavelEmLote || !r.confirmavelEmLote) existente.confirmavelEmLote = false;
      if (r.forca === "pista") existente.forca = "pista";
      for (const d of r.degrausMudos) if (!existente.degrausMudos.includes(d)) existente.degrausMudos.push(d);
      continue;
    }

    porChave.set(chave, {
      chave,
      fonte: r.vencedora.fonte,
      label,
      porque: r.vencedora.porque ?? "",
      proposta,
      linhas: [p],
      soma: p.resta,
      entrou,
      forca: r.forca,
      confirmavelEmLote: r.confirmavelEmLote,
      degrausMudos: [...r.degrausMudos],
      outras: r.outras
        .filter((o) => o.porque)
        .map((o) => ({ fonte: o.fonte, porque: o.porque as string })),
      competenciaOffsetMeses: offset,
      valorEsperadoNoMes: esperado,
    });
  }

  /**
   * 🔴 O TÍTULO É O QUE O BANCO ESCREVEU, não a minha conclusão.
   *
   * O Gustavo pediu isso olhando um cartão que dizia «CDC Life Fitness» e
   * escondia o «PREST. EMPREST/FINANC. C/ GARANTIA» no rodapé: «não deveria
   * ser o nome [do banco] e embaixo: está no cadastro do Finance como…?».
   * Eu acrescentei a prova e deixei a conclusão no título — consertei pela
   * metade.
   *
   * ⭐ Liderar com a conclusão é o defeito de identificação inteiro: a fonte
   * `cadastro` casa por VALOR e não olha com quem foi, então o título dizia
   * uma coisa que a fonte não sabe. O fato vem primeiro; o que o M4 acha
   * disso vem na linha de baixo, onde já estava.
   *
   * ⚠️ Só quando TODAS as linhas do cartão têm o mesmo texto. Com textos
   *    diferentes o título viraria o de uma delas valendo por todas — que é
   *    o defeito que a chave do cartão já corrige noutro lugar.
   *
   * 🔴 E SÓ QUANDO O BANCO IDENTIFICA ALGUÉM — isto é: quando há COMPLEMENTO.
   *    Duas voltas até chegar aqui, as duas vendo a tela renderizada:
   *
   *    1ª · título = histórico. Virou «PIX ENVIADO», que não identifica
   *         ninguém — pior que a conclusão que ele substituía.
   *    2ª · título = histórico + complemento. Ótimo para «PIX ENVIADO ·
   *         lepada», e ainda «PIX ENVIADO» pelado quando não há complemento.
   *
   * ⭐ Quem identifica é o COMPLEMENTO: é ali que o banco põe a contraparte.
   *    Sem ele o histórico só conta o meio, e aí a conclusão do cadastro é a
   *    melhor coisa que a tela tem para chamar aquele cartão.
   */
  for (const c of porChave.values()) {
    if (c.fonte !== "cadastro") continue;
    if (!c.linhas.every((l) => (l.complemento ?? "").trim() !== "")) continue;
    const textos = new Set(
      c.linhas.map((l) => (l.historico ?? "").trim() + " · " + (l.complemento ?? "").trim()),
    );
    if (textos.size === 1) c.label = [...textos][0];
  }

  const cartoes = [...porChave.values()].sort(
    (a, b) => b.soma - a.soma || a.label.localeCompare(b.label, "pt-BR"),
  );
  return { cartoes, ambiguas, parcialmenteClassificados };
}

/** Quanto o conjunto de cartões cobre da fila — para a tela poder dizer «21 de 130». */
export function cobertura(s: Sugestoes): { linhas: number; valor: number } {
  let linhas = 0;
  let valor = 0;
  for (const c of s.cartoes) {
    if (!c.proposta.pode) continue;
    linhas += c.linhas.length;
    valor += c.soma;
  }
  return { linhas, valor };
}
