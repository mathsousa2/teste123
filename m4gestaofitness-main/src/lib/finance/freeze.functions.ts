import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  amortizacoesSemReimportacao,
  contratosComSaldoDivergente,
  mensagemSaldoDivergente,
  contratosComCronogramaAtrasado,
  mensagemCronogramaAtrasado,
  juntarAvisos,
  mesAnoBr,
  dataBr,
  FRASES_DO_FORCE,
  semFrasesAutomaticas,
  type ContratoAtrasado,
  type ContratoDivergente,
} from "@/lib/finance/fechamentoCronograma";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";
import {
  snapshotDaLinha, type ExtratoDaPrevia, type PreviaDoFechamento, type Snapshot, type SnapshotColunas,
} from "@/lib/finance/fechamento/snapshot";

/**
 * O FECHAMENTO DO MÊS — a trava de edição, o retrato da dívida e, desde a leva 4 (15/09/2026), o
 * SNAPSHOT dos números que o portal do investidor lê (`fechamento/snapshot.ts`).
 *
 * ⚠️ O que SAIU nesta leva, e por quê (decisão 2026-09-15_1626): o override do resultado
 * (`resultado_valor`/`resultado_manual` por unidade, `setInvestorResult`/`clearInvestorOverrides`/
 * `listInvestorResults` por investidor) e o congelamento (`setFreezeUnidade`, `setFreezeInvestidor`,
 * os `*Range`, `getFreezes*`, `getMyFreeze*`) nasceram de confundir resultado com DISTRIBUÍDO. As
 * colunas ficam no banco (§4: não se apaga dado); o código que as lia e gravava saiu. O «distribuído»
 * e a «retenção da distribuição» voltam noutra forma (registro 1621).
 */

const monthsArray = z.array(z.number().int().min(0).max(11));

/**
 * Quais meses estão FECHADOS — usado pela Projeção para montar a base da média.
 * Chaves no formato "ano-mes" (mês 0-indexed). `unitId` nulo = consolidado.
 */
export const listMesesFechados = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1).nullable(),
      anos: z.array(z.number().int()),
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<string[]> => {
    const { fetchMesesFechados } = await import("./mesesFechados.server");
    return fetchMesesFechados(context.supabase, data.unitId, data.anos);
  });


export const listUnitInvestors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().min(1) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("user_units")
      .select("user_id, participation_pct, cota_espelha_de")
      .eq("unit_id", data.unitId);
    if (error) throw new Error(error.message);
    const userIds = (rows ?? []).map((r) => r.user_id as string);
    if (userIds.length === 0) return [];
    const { data: profs, error: pErr } = await context.supabase
      .from("profiles")
      .select("id, display_name, email")
      .in("id", userIds);
    if (pErr) throw new Error(pErr.message);
    const map = new Map((profs ?? []).map((p) => [p.id as string, p]));
    const out = (rows ?? []).map((r) => {
      const p = map.get(r.user_id as string);
      return {
        userId: r.user_id as string,
        displayName: p?.display_name ?? "",
        email: p?.email ?? "",
        participationPct: Number(r.participation_pct ?? 0),
        // Cota espelhada: continua na LISTA, mas não conta na SOMA.
        cotaEspelhaDe: (r as { cota_espelha_de?: string | null }).cota_espelha_de ?? null,
      };
    });
    out.sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));
    return out;
  });

const monthCloseInput = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
});

/**
 * As onze colunas da 0060 — a mesma lista de `fechamento/snapshot.ts`. Literal (não template) de
 * propósito: é o literal que faz o `select` do supabase-js tipar a linha; com `string` a linha vira
 * qualquer coisa e `snapshotDaLinha` deixaria de ser conferida pelo compilador.
 */
const SNAPSHOT_COLS =
  "receita_bruta, receita_liquida, despesa_total, resultado, recebimentos, pagamentos, caixa_gerado, saldo_fechamento, reserva, distribuivel, snapshot_em" as const;

/**
 * Os meses de um ano com o estado do fechamento e o snapshot — o que o PORTAL lê. A linha é da
 * UNIDADE (`user_id is null`); a RLS de `resultado_congelado` deixa quem tem acesso financeiro à
 * unidade ler, então o investidor lê o próprio número sem tocar em tabela de banco. O preview do
 * admin (`?as=<userId>`) usa a mesma fn — a linha não é do investidor.
 *
 * `snapshot: null` com `fechado: true` = mês fechado ANTES do registro do caixa: a DRE continua
 * saindo das entries (o portal já as lê), o caixa é «não medido» e o distribuível é «—».
 */
export interface MesFechadoComSnapshot {
  /** 0 a 11. */
  month: number;
  fechado: boolean;
  /** `null` = aberto, ou fechado antes do registro do caixa. */
  snapshot: Snapshot | null;
  /** Quando o snapshot foi gravado (ISO) — o hint «gravado no fechamento em DD/MM». */
  snapshotEm: string | null;
}

export const getMesesFechadosComSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      unitId: z.string().min(1),
      year: z.number().int(),
      months: monthsArray,
    }).parse(i),
  )
  .handler(async ({ data, context }): Promise<MesFechadoComSnapshot[]> => {
    if (data.months.length === 0) return [];
    const { data: rows, error } = await context.supabase
      .from("resultado_congelado")
      .select(`mes, fechado, ${SNAPSHOT_COLS}` as const)
      .eq("unit_id", data.unitId)
      .eq("ano", data.year)
      .in("mes", data.months)
      .is("user_id", null);
    if (error) throw new Error(error.message);
    return data.months.map((m) => {
      const r = (rows ?? []).find((x) => x.mes === m);
      const fechado = Boolean(r?.fechado);
      return {
        month: m,
        fechado,
        snapshot: fechado ? snapshotDaLinha(r) : null,
        snapshotEm: fechado ? (r?.snapshot_em ?? null) : null,
      };
    });
  });

export const getMonthClose = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => monthCloseInput.parse(i))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("resultado_congelado")
      .select(`fechado, observacao, ${SNAPSHOT_COLS}` as const)
      .eq("unit_id", data.unitId)
      .eq("ano", data.year)
      .eq("mes", data.month)
      .is("user_id", null)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    return {
      fechado: Boolean(row.fechado),
      observacao: row.observacao ?? null,
      /** `null` = mês fechado antes do registro do caixa (ou aberto). */
      snapshot: snapshotDaLinha(row),
      snapshotEm: row.snapshot_em ?? null,
    };
  });

/**
 * A PRÉVIA do fechamento (leva 4b) — o que `setMonthClose` vai gravar, sem gravar. O diálogo
 * «Fechar mês» do Resumo a mostra ANTES de o admin confirmar: os números do snapshot, o alcance do
 * extrato e os avisos das travas (d), (e) e (f) — a MESMA função (`previaDoFechamento`) e as MESMAS
 * réguas (`travaDoExtrato`, `travaDoEvo`, `travaDoLancamentoEvo`) do fechamento; o «Fechar mesmo assim»
 * continua vindo do erro de `setMonthClose`.
 * Mês já fechado com snapshot não precisa dela: o número não muda, e o diálogo mostra o gravado.
 *
 * 🔴 Só admin: as leituras de banco (`banco_contas`, `banco_transacoes`) têm SELECT só para admin,
 * e para outro papel a RLS devolveria ZERO contas — «não tem» no lugar de «não posso ver» (§3).
 * Fechar o mês já é de admin (a RLS de `resultado_congelado` filtra o update), então a prévia é
 * de quem pode fechar.
 */
export interface PreviaParaOResumo {
  snapshot: Snapshot;
  extrato: ExtratoDaPrevia;
  /** Os avisos que barrariam o fechamento sem `force`. Vazio = fecha direto. */
  avisos: string[];
}

export const getPreviaDoFechamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => monthCloseInput.parse(i))
  .handler(async ({ data, context }): Promise<PreviaParaOResumo> => {
    // Quem administra o cliente DONO da unidade (não o admin global da plataforma).
    const { exigirAdminDoCodigoUnidade } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminDoCodigoUnidade(context.supabase, context.userId, data.unitId);
    const { previaDoFechamento } = await import("./fechamento/snapshot.server");
    const p = await previaDoFechamento(context.supabase, data.unitId, data.year, data.month);
    // Na ordem em que `setMonthClose` as junta: (d) extrato, (e) EVO, (f) Lançamentos.
    const avisos = [p.trava.extrato.aviso, p.trava.evo.aviso, p.trava.lancamento.aviso]
      .filter((a): a is string => a !== null);
    return { snapshot: p.snapshot, extrato: p.extrato, avisos };
  });

const setMonthCloseInput = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
  observacao: z.string().nullable(),
  force: z.boolean().optional(),
});

export const setMonthClose = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => setMonthCloseInput.parse(i))
  .handler(async ({ data, context }) => {
    // Seis travas, mesmo mecanismo de aviso + force (só admin), juntadas numa mensagem só:
    //  (a) amortização extraordinária no mês sem REIMPORTAÇÃO do cronograma;
    //  (b) mês comum com o cronograma do banco mais velho que o mês fechado;
    //  (c) saldo devedor que não fecha com a soma das parcelas em aberto;
    //  (d) extrato do mês incompleto ou ausente — o caixa gravado ficaria parcial ou «não medido»
    //      (leva 4b; a régua é `travaDoExtrato`, a mesma que o diálogo do Resumo mostra antes do
    //      clique). Só no caminho que grava o snapshot: mês já fechado com snapshot não recalcula;
    //  (e) EVO do mês sem corrida completa por competência, corrida parcial, ou corrida terminada
    //      antes do fim do mês — Vendas e inadimplência seriam gravadas com o que está em Lançamentos
    //      (leva 2d; a régua é `travaDoEvo`, medida em `previaDoFechamento` — mesmo caminho da (d));
    //  (f) corrida inteira, mas Lançamentos não recebeu o «Substituir» (linha em branco, de uma
    //      importação anterior, digitada à mão antes da corrida, marcada «não tem» ou sem origem) — ou
    //      alguém digitou por cima depois da corrida (leva 2e; a régua é `travaDoLancamentoEvo`, só
    //      quando a (e) passou).
    // Fechar é de quem administra o cliente DONO da unidade (a RLS de `resultado_congelado` continua
    // valendo por baixo). Conferido ANTES de qualquer leitura ou escrita.
    const { exigirAdminDoCodigoUnidade } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminDoCodigoUnidade(context.supabase, context.userId, data.unitId);
    let observacao = data.observacao;
    const mm = String(data.month + 1).padStart(2, "0");
    const lastDay = new Date(Date.UTC(data.year, data.month + 1, 0)).getUTCDate();
    const { data: contratos, error: cErr } = await context.supabase
      .from("financiamentos")
      .select("id, label, nro_contrato, status, saldo_devedor, saldo_devedor_em, cronograma_importado_em, titular, titular_cnpj, banco, taxa_am")
      .eq("unit_id", data.unitId);
    if (cErr) throw new Error(cErr.message);
    // Reaproveitado pelo retrato da dívida, depois das travas: soma de
    // `saldo_atual` das parcelas em aberto, por contrato.
    const somaAberta = new Map<string, number>();
    let msgAmort: string | null = null;
    let msgCron: string | null = null;
    let msgSaldo: string | null = null;
    let nomes = "";
    let atrasados: ContratoAtrasado[] = [];
    let divergentes: ContratoDivergente[] = [];
    if ((contratos ?? []).length) {
      const ids = (contratos ?? []).map((c) => c.id);
      const { data: amorts, error: aErr } = await context.supabase
        .from("financiamento_amortizacoes")
        .select("financiamento_id, data_pagamento, created_at")
        .in("financiamento_id", ids)
        .gte("data_pagamento", `${data.year}-${mm}-01`)
        .lte("data_pagamento", `${data.year}-${mm}-${String(lastDay).padStart(2, "0")}`);
      if (aErr) throw new Error(aErr.message);

      // (a) baseline correto: a data de IMPORTAÇÃO, nunca `saldo_devedor_em` —
      // o RPC de amortização reescreve `saldo_devedor_em` com a data do pagamento.
      const nomesArr = amortizacoesSemReimportacao(
        contratos ?? [],
        (amorts ?? []).map((a) => ({
          financiamento_id: a.financiamento_id,
          data_pagamento: String(a.data_pagamento),
          created_at: String(a.created_at),
        })),
      );
      nomes = nomesArr.join(", ");
      msgAmort = nomesArr.length
        ? `Houve amortização extraordinária em ${nomes} neste mês e o cronograma ainda não foi reimportado do banco. Puxe o Documento Descritivo do Crédito atualizado antes de fechar o mês.`
        : null;

      // Parcelas em aberto: base da trava (b) e do invariante (c).
      const { data: parcelas, error: pErr } = await context.supabase
        .from("financiamento_parcelas")
        .select("financiamento_id, saldo_atual, vencimento")
        .in("financiamento_id", ids)
        .eq("status", "a_pagar")
        .limit(20000);
      if (pErr) throw new Error(pErr.message);

      // (b) com a baixa por vencimento em vigor, só segura o fechamento o
      // contrato que tem, no mês fechado, parcela `a_pagar` que a presunção
      // de leitura NÃO cobre na data de hoje (America/Sao_Paulo).
      atrasados = contratosComCronogramaAtrasado(
        contratos ?? [],
        (parcelas ?? []).map((p) => ({
          financiamento_id: p.financiamento_id,
          status: "a_pagar",
          vencimento: String(p.vencimento),
        })),
        data.year,
        data.month,
        hojeSaoPaulo(),
      );
      msgCron = mensagemCronogramaAtrasado(atrasados, data.year, data.month);

      // (c) mesmo invariante do Orion (conferirDivida), aqui com o valor da diferença.
      for (const p of parcelas ?? []) {
        somaAberta.set(p.financiamento_id, (somaAberta.get(p.financiamento_id) ?? 0) + (Number(p.saldo_atual) || 0));
      }
      const saldos = new Map<string, number | null>(
        (contratos ?? []).map((c) => [c.id, c.saldo_devedor === null ? null : Number(c.saldo_devedor)]),
      );
      divergentes = contratosComSaldoDivergente(contratos ?? [], somaAberta, saldos);
      msgSaldo = mensagemSaldoDivergente(divergentes);
    }

    // Retrato da dívida: uma foto por contrato, gravada DEPOIS da linha de
    // `resultado_congelado`. Se falhar, o fechamento falha junto — mês fechado
    // sem retrato é justamente o bug que isto evita.
    const gravarRetrato = async () => {
      const { gravarRetratoDivida } = await import("./retratoDivida.server");
      await gravarRetratoDivida(context.supabase, {
        unitId: data.unitId,
        year: data.year,
        month: data.month,
        userId: context.userId,
        contratos: contratos ?? [],
        somaAberta,
      });
    };

    const { data: existing, error: selErr } = await context.supabase
      .from("resultado_congelado")
      .select("id, fechado, snapshot_em")
      .eq("unit_id", data.unitId)
      .eq("ano", data.year)
      .eq("mes", data.month)
      .is("user_id", null)
      .maybeSingle();
    if (selErr) throw new Error(selErr.message);

    // O SNAPSHOT (leva 4): os números que o portal do investidor lê — DRE (`calcMonth`) e DFC
    // (`dfcDoMes` sobre o extrato classificado, as mesmas leituras da aba Caixa). Calculado ANTES
    // de escrever e gravado NA MESMA linha, no mesmo `update`/`insert` que põe `fechado = true`:
    // se o cálculo falhar, o mês não fecha; não existe mês fechado sem snapshot a partir daqui.
    // Caixa que não pôde ser medido (sem conta, sem extrato) vai como `null` — «não medido».
    //
    // 🔴 Mês JÁ fechado COM snapshot («Editar fechamento» no Resumo): só a observação muda. O número
    // que o investidor viu não muda depois do fechamento (decisão 2026-09-15_1626) — cadastros, extras
    // e a classificação do extrato não travam com o mês, então recalcular aqui trocaria «Seu
    // distribuível» por efeito colateral de corrigir um texto. Regravar é reabrir e fechar de novo,
    // como a tela declara. Mês fechado SEM snapshot (junho/2026, fechado antes do registro do caixa)
    // ganha o snapshot por este mesmo caminho.
    const mantemSnapshot = Boolean(existing?.fechado && existing?.snapshot_em);
    let previa: PreviaDoFechamento | null = null;
    let colunas: Partial<SnapshotColunas> = {};
    if (!mantemSnapshot) {
      const { previaDoFechamento, colunasDoSnapshot } = await import("./fechamento/snapshot.server");
      previa = await previaDoFechamento(context.supabase, data.unitId, data.year, data.month);
      colunas = colunasDoSnapshot(previa.snapshot, new Date().toISOString());
    }
    const snapshot: Snapshot | null = previa?.snapshot ?? null;

    // A barreira: as seis juntas, para o admin ver tudo de uma vez (e forçar uma vez só). A (d), a
    // (e) e a (f) só existem quando há prévia — o caminho que grava o snapshot. Com `force`, cada trava
    // que disparou deixa a sua frase na observação, como sempre foi.
    const msgExtrato = previa?.trava.extrato.aviso ?? null;
    const msgEvo = previa?.trava.evo.aviso ?? null;
    const msgLancamento = previa?.trava.lancamento.aviso ?? null;
    const msg = juntarAvisos(msgAmort, msgCron, msgSaldo, msgExtrato, msgEvo, msgLancamento);
    if (msg) {
      if (!data.force) throw new Error(msg);
      // `force` é de quem administra o cliente dono da unidade — conferido no início do handler.
      observacao = [
        observacao,
        msgAmort ? FRASES_DO_FORCE.amortizacao(nomes) : null,
        msgCron ? FRASES_DO_FORCE.cronograma(mesAnoBr(data.year, data.month), atrasados.map((c) => `${c.nome}: ${dataBr(c.em)}`).join(", ")) : null,
        msgSaldo ? FRASES_DO_FORCE.saldo(divergentes.map((d) => d.nome).join(", ")) : null,
        previa?.trava.extrato.observacao ?? null,
        previa?.trava.evo.observacao ?? null,
        previa?.trava.lancamento.observacao ?? null,
      ].filter(Boolean).join(" — ");
    }

    // ⚠️ A RLS de UPDATE (`has_role(admin)`) FILTRA a linha em vez de recusar: para quem não é admin
    // o `update` volta sem erro e sem linha. Sem o `select`, a fn diria «ok» com nada gravado.
    const soAdmin = "Só administradores fecham ou reabrem o mês — nada foi gravado.";

    if (existing) {
      const { data: updated, error } = await context.supabase
        .from("resultado_congelado")
        .update({
          fechado: true,
          observacao,
          updated_at: new Date().toISOString(),
          ...colunas,
        })
        .eq("id", existing.id)
        .select("id");
      if (error) throw new Error(error.message);
      if (!updated?.length) throw new Error(soAdmin);
      await gravarRetrato();
      return { ok: true as const, id: existing.id, snapshot, snapshotMantido: mantemSnapshot };
    }
    const { data: ins, error } = await context.supabase
      .from("resultado_congelado")
      .insert({
        unit_id: data.unitId,
        ano: data.year,
        mes: data.month,
        user_id: null,
        // `ativo` tem default TRUE no banco e era o «congelado» do portal antigo; o código não o lê
        // mais, mas uma linha nova não deve nascer marcada como coisa que já não existe.
        ativo: false,
        fechado: true,
        observacao,
        created_by: context.userId,
        ...colunas,
      })
      .select("id")
      .single();
    // (o INSERT, ao contrário do UPDATE, é recusado pela RLS com erro — `error` chega)
    if (error) throw new Error(error.message);
    await gravarRetrato();
    return { ok: true as const, id: ins.id, snapshot, snapshotMantido: false };
  });

export const reopenMonth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => monthCloseInput.parse(i))
  .handler(async ({ data, context }) => {
    // Reabrir é de quem administra o cliente DONO da unidade (a RLS continua valendo por baixo).
    const { exigirAdminDoCodigoUnidade } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminDoCodigoUnidade(context.supabase, context.userId, data.unitId);
    const { data: existing, error: selErr } = await context.supabase
      .from("resultado_congelado")
      .select("id, observacao")
      .eq("unit_id", data.unitId)
      .eq("ano", data.year)
      .eq("mes", data.month)
      .is("user_id", null)
      .maybeSingle();
    if (selErr) throw new Error(selErr.message);
    if (existing) {
      // Invariante: snapshot existe sse o mês está fechado — reabrir limpa as onze colunas (→ null),
      // no mesmo `update` que abre o mês. E as frases automáticas do «Fechar mesmo assim» («Fechado
      // com o extrato até … — caixa parcial.») descreviam AQUELE fechamento: saem; o texto do admin fica.
      const { SNAPSHOT_VAZIO } = await import("./fechamento/snapshot.server");
      const { data: updated, error } = await context.supabase
        .from("resultado_congelado")
        .update({
          fechado: false,
          observacao: semFrasesAutomaticas(existing.observacao),
          updated_at: new Date().toISOString(),
          ...SNAPSHOT_VAZIO,
        })
        .eq("id", existing.id)
        .select("id");
      if (error) throw new Error(error.message);
      // A RLS de UPDATE filtra sem erro para quem não é admin (ver `setMonthClose`): sem esta
      // conferência, o retrato seria apagado com o mês ainda fechado e a tela diria «reaberto».
      if (!updated?.length) throw new Error("Só administradores fecham ou reabrem o mês — nada foi gravado.");
    }
    // Invariante: retrato existe se e somente se o mês está fechado.
    const { apagarRetratoDivida } = await import("./retratoDivida.server");
    await apagarRetratoDivida(context.supabase, data.unitId, data.year, data.month);
    return { ok: true as const };
  });
