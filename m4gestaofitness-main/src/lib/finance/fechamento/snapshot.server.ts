// O SNAPSHOT do fechamento — o cálculo, no servidor, com as mesmas leituras da aba Caixa.
//
// Invariante, a mesma do retrato da dívida: o snapshot existe se e somente se o
// mês está fechado. Quem GRAVA é `setMonthClose` (freeze.functions.ts), no mesmo
// `update`/`insert` que põe `fechado = true` — `colunasDoSnapshot`; quem LIMPA é
// `reopenMonth`, no mesmo `update` que abre — `SNAPSHOT_VAZIO`. Não há escrita
// aqui de propósito: gravar em duas escritas deixaria, entre elas, um mês fechado
// sem snapshot — exatamente o estado que o portal teria de explicar como «não medido».
// Se o cálculo falhar, o fechamento falha junto. E um mês já fechado COM snapshot não
// recalcula ao «Editar fechamento»: o número publicado só muda reabrindo e fechando de novo.
//
// ⭐ A PRÉVIA É O FECHAMENTO (leva 4b, 15/09/2026). `previaDoFechamento` é UMA função com dois
// consumidores: o diálogo «Fechar mês» do Resumo a chama para mostrar o que vai ser gravado
// (`getPreviaDoFechamento`, sem gravar) e `setMonthClose` a chama para gravar. O admin vê no
// diálogo exatamente o que o banco recebe — não uma cópia da conta (§2: cópia diverge).
//
// 🔴 A trava (d), decidida nesta leva (era pendência da leva 4): `caixaMedido` exige só «há conta e
// há linha no mês», então extrato importado até parte do mês virava caixa «medido» e PARCIAL, e
// extrato nenhum virava «não medido» em silêncio. A régua `travaDoExtrato` (fechamentoCronograma.ts)
// mede o alcance do extrato (`extratoAte`, a mesma da aba Caixa) e avisa — aviso + `force` só para
// admin, na forma de a/b/c. Com `force`, o caixa parcial É gravado e a observação registra até onde
// o extrato ia; sem conta bancária (`contas = 0`) não há aviso: é «não tem», e o caixa grava `null`.
//
// 🔴 A trava (e), leva 2d (16/09/2026): o fechamento grava Vendas e Inadimplência do que está em
// `monthly_entries`, e em setembro/2026 isso era o dump de 16/09 — parcial. A régua `travaDoEvo` exige
// corrida COMPLETA de `competenceDate` terminada depois das 00:00 SP do dia 1 do mês seguinte; a corrida
// é a mesma que `lerCaixaDoMes` já lê para o «a receber» (`corridaDoMes`, que desde a leva 2e traz
// também a corrida PARCIAL — estado «parcial», com a data em que começou). Unidade sem chave do EVO
// (`evo_credentials.secret_id`) é «não tem», como `contas = 0`: não avisa.
//
// 🔴 A trava (f), leva 2e: a (e) mede a importação; a (f) mede se Lançamentos a RECEBEU — as linhas
// `vendas` e `inadimplencia` de `monthly_entries` (origem do EVO, `updated_at` na corrida ou depois),
// lidas pela mesma `lerCaixaDoMes`. Só compara quando a (e) deu «ok»: sem corrida inteira não há régua,
// e a (e) já avisou — por isso recebe `corridaCompletaEm = null` nos outros estados.
import type { Sb } from "../extras.server";
import { calcMonth } from "../schema";
import { dfcDoMes, extratoAte } from "../caixa/dfc";
import { lerRetratoDoMes } from "../retratoDoMes.server";
import { lerCaixaDoMes } from "../caixa.server";
import {
  travaDoEvo, travaDoExtrato, travaDoLancamentoEvo, type MedidasDoEvo, type MedidasDoLancamentoEvo,
} from "../fechamentoCronograma";
import { snapshotDoMes, type ExtratoDaPrevia, type PreviaDoFechamento } from "./snapshot";

export { colunasDoSnapshot, SNAPSHOT_VAZIO } from "./snapshot";

/**
 * Calcula o que o fechamento grava: DRE = `calcMonth` sobre as entries combinadas como Lançamentos
 * lê (`lerCaixaDoMes` já as monta); DFC = `dfcDoMes` sobre o extrato classificado por
 * `lerRetratoDoMes` — as MESMAS duas leituras e a mesma aritmética da aba Caixa. Lê UMA vez: as
 * medidas do extrato saem das mesmas linhas, não de uma segunda consulta.
 *
 * ⚠️ Quando a DFC não pode ser calculada — sem conta bancária ativa (`contas = 0`) ou sem extrato no
 *    mês (`lancamentos = 0`, que é «não importado», não «não houve movimento») — a DRE vai e o caixa
 *    fica `null`. O portal diz «caixa não medido neste mês»; o distribuível fica «—».
 */
export async function previaDoFechamento(
  supabase: Sb,
  unitId: string,
  year: number,
  /** 0-indexed, igual a `resultado_congelado.mes`. */
  month: number,
): Promise<PreviaDoFechamento> {
  const [retrato, caixa, cred] = await Promise.all([
    lerRetratoDoMes(supabase, unitId, year, month),
    lerCaixaDoMes(supabase, unitId, year, month),
    // A chave do EVO: `secret_id` preenchido é «tem chave» — a mesma leitura de `getEvoStatus`
    // (`has_key`). `error` lido: consulta que falha levanta, não vira «não tem» (§3).
    supabase.from("evo_credentials").select("secret_id").eq("unit_id", unitId).maybeSingle(),
  ]);
  if (cred.error) throw new Error(cred.error.message);
  const summary = calcMonth(caixa.entries, month, caixa.customRows);
  const caixaMedido = retrato.contas > 0 && retrato.lancamentos > 0;
  const dfc = caixaMedido
    ? dfcDoMes({
        linhas: retrato.linhas,
        customRows: caixa.customRows,
        entries: caixa.entries,
        month,
        salarios: caixa.salarios,
        aReceber: caixa.aReceber,
      })
    : null;
  const snapshot = snapshotDoMes({ summary, dfc, ponta: caixaMedido ? caixa.pontas.fechamento : null });
  const extrato: ExtratoDaPrevia = {
    contas: retrato.contas,
    lancamentos: retrato.lancamentos,
    extratoAte: extratoAte(retrato.linhas),
    // sem DFC não há linha nenhuma (contas = 0 ou lancamentos = 0): zero sem destino é «não há», não «não sei»
    semDestino: dfc ? dfc.semDestino.n : 0,
  };
  const evo: MedidasDoEvo = {
    temChave: Boolean(cred.data?.secret_id),
    // `null` = nenhuma corrida completa por competência (nunca, ou só por recebimento). A parcial vem
    // ao lado, com a data em que começou — a trava distingue os dois (§3).
    corridaCompletaEm: caixa.corridaDoMes.completaEm,
    corridaParcialIniciadaEm: caixa.corridaDoMes.parcialIniciadaEm,
  };
  const travaEvo = travaDoEvo(evo, year, month);
  const lancamento: MedidasDoLancamentoEvo = {
    // A (f) só compara quando a (e) passou; nos outros estados a (e) já avisa, e comparar com uma corrida
    // parcial ou anterior ao fim do mês diria «recebeu» de um número que ainda vai mudar.
    corridaCompletaEm: travaEvo.estado === "ok" ? evo.corridaCompletaEm : null,
    linhas: caixa.linhasDoEvo,
  };
  return {
    snapshot,
    extrato,
    evo,
    lancamento,
    trava: {
      extrato: travaDoExtrato(extrato, year, month),
      evo: travaEvo,
      lancamento: travaDoLancamentoEvo(lancamento, year, month),
    },
  };
}
