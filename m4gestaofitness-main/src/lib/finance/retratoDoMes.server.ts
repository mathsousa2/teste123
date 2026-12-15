import { lerCadastro } from "./reconhecimento/fonteCadastro";
import { lerContraparte, type Contraparte } from "./reconhecimento/fonteContraparte";
import { lerHistorico } from "./reconhecimento/fonteHistorico";
import { arbitrar, type FonteId, type Leitura } from "./reconhecimento/ordem";
import { baldeDaLinha } from "./reconhecimento/balde";
import { retratoDoMes, type LinhaDoMes, type RetratoDoMes } from "./retratoDoMes";
import { janelaMes } from "@/lib/integrations/banco";
import { loadExtras, type Sb } from "./extras.server";

/**
 * O MÊS INTEIRO, LIDO E CONTADO — a leitura que as duas telas E O FECHAMENTO consomem.
 *
 * ⭐ Extraída de `getRetratoDoMes` (leva 4, 15/09/2026) para o fechamento poder gravar o snapshot
 * do caixa com a MESMA cadeia — a server fn em `retratoDoMes.functions.ts` só chama daqui. Uma
 * cadeia, dois consumidores (§2 do CLAUDE.md: cópia diverge).
 *
 * 🔴 ELA LÊ TODAS AS LINHAS, não só as pendentes. `getBancoPendentes` devolve o
 * que falta classificar, que é a fila de trabalho; aqui a pergunta é outra —
 * «o que aconteceu no mês» —, e um mês só fecha com tudo dentro.
 *
 * ⭐ A cadeia é sempre a mesma, e cada elo já tem dono e teste:
 *
 *     banco_transacoes  →  as duas fontes  →  arbitrar()  →  baldeDaLinha()
 *                                                              ↓
 *                                                        retratoDoMes()
 *
 * Nenhuma classificação nova nasce aqui. Se um número sair errado, ele saiu de
 * um desses elos, e cada um se explica sozinho.
 *
 * ⚠️ §3 do CLAUDE.md em cada consulta: `error` lido e levantado. Consulta que
 * falha NÃO vira lista vazia — lista vazia diria «o mês não teve movimento»,
 * que é uma afirmação, e pode ser falsa.
 */
/**
 * Uma linha do extrato como a ponte a mostra ao abrir.
 *
 * 🔴 A PONTE PRECISA DELAS, e é isso que separa um número de um número
 * CONFERÍVEL. O Gustavo apontou: «e a descrição dos valores abaixo / ao
 * clicar?» — a tela que ele aprovou tinha cada valor abrindo para mostrar de
 * onde vem, e a minha mostrava o número e mais nada.
 *
 * ⚠️ São ~400 linhas por mês, com histórico e complemento. O peso é aceitável
 * e a alternativa — uma segunda consulta ao clicar — deixaria a abertura
 * lenta justamente no momento em que a pessoa está conferindo.
 */
export interface LinhaDoExtrato {
  data: string;
  historico: string;
  complemento: string;
  valor: number;
  entrou: boolean;
  balde: LinhaDoMes["balde"];
  /** ⭐ Quem explicou esta linha, quando alguém explicou. */
  fonte: FonteId | null;
  /**
   * O destino que venceu a arbitragem — linha do SCHEMA, id de grupo (despesa extra) ou custom
   * row. É ele que dá a NATUREZA de caixa na aba «Caixa» (`groupOf`, leva 3 de 15/09/2026).
   * `null` = sem destino: a linha entra no saldo em natureza nenhuma, e a tela diz.
   */
  rowId: string | null;
  /** Os juros desta parcela, os mesmos de `LinhaDoMes.juros` — uma vez por cadastro no mês. */
  juros?: number;
}

export interface RetratoDoMesResposta {
  retrato: RetratoDoMes;
  /** Quantas linhas o mês tem, para a tela poder dizer «384 lançamentos». */
  lancamentos: number;
  /** Quantas o motor conseguiu explicar — o resto caiu em «operação» por omissão. */
  reconhecidas: number;
  /** ⚠️ Nulo quando a conta não está ligada a unidade: «não tem», não «zero». */
  contas: number;
  /** As linhas, para a ponte poder abrir. */
  linhas: LinhaDoExtrato[];
}

export async function lerRetratoDoMes(
  supabase: Sb,
  unitId: string,
  ano: number,
  /** 0 a 11. */
  mes: number,
): Promise<RetratoDoMesResposta> {
  const janela = janelaMes(ano, mes);

  const { data: contas, error: cErr } = await supabase
    .from("banco_contas")
    .select("id")
    .eq("unit_id", unitId)
    .eq("ativa", true);
  if (cErr) throw new Error(cErr.message);
  const ids = (contas ?? []).map((c) => c.id);
  if (ids.length === 0) {
    return {
      retrato: retratoDoMes([]), lancamentos: 0, reconhecidas: 0, contas: 0, linhas: [],
    };
  }

  // ⚠️ `substituida_por` marca a linha que foi TROCADA por outra (reimportação
  //    que corrigiu um lançamento). Contá-la somaria o mesmo dinheiro duas
  //    vezes. Medido em 09/09/2026: zero linhas hoje — o filtro é para o dia
  //    em que deixar de ser zero, que é quando ninguém estaria olhando.
  const { data: linhas, error: tErr } = await supabase
    .from("banco_transacoes")
    .select("valor, credito_debito, historico, complemento, data_lancamento")
    .in("conta_id", ids)
    .is("substituida_por", null)
    .gte("data_lancamento", janela.de)
    .lte("data_lancamento", janela.ate)
    // ⚠️ ORDEM ESTÁVEL, e não é preciosismo: sem `order by` o Postgres não
    //    garante a ordem entre dois carregamentos da MESMA tela, e a soma
    //    de ponto flutuante muda de resíduo. Sondado com as 384 linhas de
    //    agosto em três ordens: −17464.339999999618, −17464.340000000346 e
    //    −17464.339999999967. Hoje o arredondamento esconde; o resíduo
    //    cresce com o número de linhas.
    .order("data_lancamento")
    .order("id");
  if (tErr) throw new Error(tErr.message);

  const extras = await loadExtras(supabase, unitId, ano);

  const { data: cps, error: pErr } = await supabase
    .from("banco_contrapartes")
    .select("documento, nome, apelido, tipo, row_id, competencia_offset_meses");
  if (pErr) throw new Error(pErr.message);
  const contrapartes: Contraparte[] = (cps ?? []).map((c) => ({
    documento: c.documento, nome: c.nome, apelido: c.apelido, tipo: c.tipo,
    rowId: c.row_id, competenciaOffsetMeses: c.competencia_offset_meses,
  }));

  let reconhecidas = 0;
  const detalhe: LinhaDoExtrato[] = [];
  /**
   * 🔴 OS JUROS DE UM CADASTRO CONTAM UMA VEZ NO MÊS, e o defeito que isto
   * conserta apareceu em dado real.
   *
   * Dezembro/2025, Rio das Pedras: a parcela CDC Movement de R$ 13.831,16
   * (juros R$ 6.806,40) casa com DOIS débitos, 02/12 e 29/12, ambos do mesmo
   * valor. O casamento é por VALOR, então os dois deram «casou», os dois
   * viraram balde financiamento e os dois receberam os mesmos juros —
   * R$ 13.612,80 de juros a partir de UMA parcela.
   *
   * ⚠️ E `juros + amortizacao === parcelaCheia` continuava fechando perfeito,
   *    então nenhum arame tocava. O erro só aparece comparando com o
   *    cronograma: o débito de 02/12 é a parcela de NOVEMBRO, cujos juros são
   *    outros (R$ 7.133,94). Identidade que fecha não é conta certa.
   *
   * ⭐ Uma parcela paga juros uma vez. Qual das duas linhas carrega o número
   * não muda total nenhum — o que muda é contar duas.
   */
  const jurosJaContados = new Set<string>();
  const doMes: LinhaDoMes[] = (linhas ?? []).map((t) => {
    const entrou = t.credito_debito !== "DEBITO";
    const valor = Math.abs(Number(t.valor));
    const historico = t.historico ?? "";
    const complemento = t.complemento ?? "";

    const doCadastro = lerCadastro({ valor, entrou }, extras, ano, mes);
    const daContraparte = lerContraparte({ complemento, historico }, contrapartes);
    const doHistorico = lerHistorico({ historico, entrou });

    const leituras: Leitura[] = [
      {
        fonte: "cadastro",
        situacao: doCadastro.situacao === "abaixo-do-piso" ? "nada" : doCadastro.situacao,
        rowId: doCadastro.situacao === "casou" ? doCadastro.candidato.rowId : null,
      },
      {
        fonte: "contraparte",
        situacao: daContraparte.situacao === "casou" ? "casou"
          : daContraparte.situacao === "varios" ? "varios" : "nada",
        forca: daContraparte.situacao === "casou" ? daContraparte.forca : undefined,
        rowId: daContraparte.situacao === "casou" ? daContraparte.contraparte.rowId : null,
      },
      {
        fonte: "historico",
        situacao: doHistorico.situacao === "casou" ? "casou" : "nada",
        rowId: doHistorico.situacao === "casou" ? doHistorico.rowId : null,
      },
    ];
    const r = arbitrar(leituras);
    if (r.vencedora) reconhecidas++;

    // 🔴 O `tipo` da contraparte vale mesmo quando ela PERDE a arbitragem —
    //    é o que faz a linha da «lepada» ser financiamento e não grupo, sem
    //    perder a informação de que a lepada está ali.
    const tipoContraparte = daContraparte.situacao === "casou"
      ? daContraparte.contraparte.tipo : null;

    const { balde } = baldeDaLinha({
      historico, complemento,
      rowId: r.vencedora?.rowId ?? null,
      tipoContraparte,
    });

    // Só o cadastro sabe os juros — vêm do `meta` da parcela sintética,
    // e cada cadastro entrega os seus UMA vez no mês (ver acima).
    const juros = (() => {
      if (doCadastro.situacao !== "casou") return undefined;
      const c = doCadastro.candidato;
      if (c.juros === undefined) return undefined;
      if (jurosJaContados.has(c.extraId)) return undefined;
      jurosJaContados.add(c.extraId);
      return c.juros;
    })();

    detalhe.push({
      data: t.data_lancamento as string,
      historico, complemento, valor, entrou, balde,
      fonte: r.vencedora?.fonte ?? null,
      rowId: r.vencedora?.rowId ?? null,
      juros,
    });

    return {
      valor, entrou, balde,
      agregador: tipoContraparte === "agregador",
      juros,
    };
  });

  return {
    retrato: retratoDoMes(doMes),
    lancamentos: doMes.length,
    reconhecidas,
    contas: ids.length,
    linhas: detalhe,
  };
}
