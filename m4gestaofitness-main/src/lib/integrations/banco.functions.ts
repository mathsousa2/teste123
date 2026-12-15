// Saúde da integração bancária (Santander). Só metadado de execução:
// NUNCA consultar banco_transacoes nem o campo `bruto` — o extrato contém
// nome completo e CPF de funcionários (a folha passa por essa conta).
// As colunas *_secret_id de banco_conexoes apontam para o Vault e também
// ficam de fora de todo select deste arquivo.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  nivelCertificado,
  nivelSincronizacao,
  piorNivel,
  type NivelSemaforo,
} from "./banco";

/**
 * Guardas da integração bancária — POR CLIENTE (multi-cliente, fase 1): cada função confere quem
 * administra o cliente DONO da conta/conexão/unidade/lote tocado (`acessoCliente.server`), não o
 * papel global `admin`. Erro da consulta de permissão nunca vale como permissão.
 *
 * 🔴 NÃO leia `user_roles` esperando UMA linha (08/09/2026: quem tem `admin` + `diretor` fazia o
 * `.maybeSingle()` devolver `null` e a conciliação parou). As rpcs de permissão respondem por papel.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

/** Chave do servidor, só para LER o dono do registro antes de agir (colunas novas ainda fora dos tipos). */
async function servidor(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/**
 * Quem administra o cliente dono da CONEXÃO (`banco_conexoes.empresa_id`). Conexão sem cliente gravado
 * fica com quem administra o M4 — sem dono identificado, nunca se libera.
 */
async function exigirAdminDaConexao(
  supabase: SupabaseClient<Database>,
  userId: string,
  conexaoId: string,
): Promise<void> {
  const { data, error } = await (await servidor())
    .from("banco_conexoes")
    .select("empresa_id")
    .eq("id", conexaoId)
    .maybeSingle();
  if (error) throw new Error("Não consegui ler a conexão bancária: " + error.message);
  if (!data) throw new Error("Conexão bancária não encontrada.");
  const a = await acesso();
  if (data.empresa_id) await a.exigirAdminDoCliente(supabase, userId, data.empresa_id as string);
  else await a.exigirAdminM4(supabase, userId);
}

/**
 * Quem administra o cliente dono da CONTA: pela unidade da conta (`banco_contas.m4_unidade_id`) e, sem
 * unidade gravada, pelo cliente da conexão. Uma guarda só para toda função que recebe `contaId`.
 */
async function exigirAdminDaConta(
  supabase: SupabaseClient<Database>,
  userId: string,
  contaId: string,
): Promise<void> {
  const { data, error } = await (await servidor())
    .from("banco_contas")
    .select("m4_unidade_id, conexao_id")
    .eq("id", contaId)
    .maybeSingle();
  if (error) throw new Error("Não consegui ler a conta bancária: " + error.message);
  if (!data) throw new Error("Conta bancária não encontrada.");
  if (data.m4_unidade_id) {
    await (await acesso()).exigirAdminDaUnidade(supabase, userId, data.m4_unidade_id as string);
  } else {
    await exigirAdminDaConexao(supabase, userId, data.conexao_id as string);
  }
}

/**
 * Um lote de conciliação já gravado: quem o toca tem de administrar a unidade de CADA linha dele
 * (`banco_conciliacoes.unit_id`, código do Contas). Devolve se o lote tem linhas.
 */
async function exigirAdminDoLote(
  supabase: SupabaseClient<Database>,
  userId: string,
  loteId: string,
): Promise<boolean> {
  const { data, error } = await (await servidor())
    .from("banco_conciliacoes")
    .select("unit_id")
    .eq("lote_id", loteId);
  if (error) throw new Error("Não consegui ler o lote: " + error.message);
  const codigos = [...new Set(((data ?? []) as { unit_id: string }[]).map((r) => r.unit_id))];
  const a = await acesso();
  for (const c of codigos) await a.exigirAdminDoCodigoUnidade(supabase, userId, c);
  return codigos.length > 0;
}

/** Conexões dos clientes que a pessoa administra (recusa quem não administra cliente nenhum). */
async function conexoesPermitidas(supabase: SupabaseClient<Database>): Promise<string[]> {
  const meus = await (await acesso()).exigirAlgumCliente(supabase);
  const { data, error } = await (await servidor())
    .from("banco_conexoes")
    .select("id")
    .in("empresa_id", meus);
  if (error) throw new Error("Não consegui ler as conexões bancárias: " + error.message);
  return ((data ?? []) as { id: string }[]).map((c) => c.id);
}

export interface BancoContaInfo {
  id: string;
  agencia: string;
  numero: string;
  apelido: string | null;
  unitId: string | null;
  unitNome: string | null;
  ativa: boolean;
}

export interface BancoExecucaoInfo {
  id: string;
  conexaoId: string;
  contaId: string | null;
  inicio: string;
  fim: string | null;
  janelaDe: string | null;
  janelaAte: string | null;
  paginasLidas: number;
  linhasNovas: number;
  linhasRepetidas: number;
  status: string;
  erro: string | null;
}

export interface BancoConexaoSaude {
  id: string;
  banco: string;
  ambiente: string;
  ultimaSyncEm: string | null;
  certificadoValidoAte: string | null;
  entidade: { razaoSocial: string; cnpj: string; apelido: string | null } | null;
  contas: BancoContaInfo[];
  ultimaExecucao: BancoExecucaoInfo | null;
}

export interface BancoSaudeResponse {
  conexoes: BancoConexaoSaude[];
  execucoes: BancoExecucaoInfo[];
}

export interface BancoAlertaResponse {
  /** Pior semáforo entre todas as conexões ativas. */
  pior: NivelSemaforo;
  /** true quando alguma conexão está em âmbar ou vermelho. */
  alerta: boolean;
}

export const getBancoSaude = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BancoSaudeResponse> => {
    const { NENHUM_UUID } = await acesso();
    const permitidas = await conexoesPermitidas(context.supabase);

    const { data: conexoes, error: cErr } = await context.supabase
      .from("banco_conexoes")
      .select("id, banco, ambiente, ativa, ultima_sync_em, certificado_valido_ate, entidade_id")
      .eq("ativa", true)
      .in("id", permitidas.length ? permitidas : [NENHUM_UUID])
      .order("criada_em");
    if (cErr) throw new Error(cErr.message);
    const lista = conexoes ?? [];
    if (lista.length === 0) return { conexoes: [], execucoes: [] };

    const conexaoIds = lista.map((c) => c.id);
    const entidadeIds = [...new Set(lista.map((c) => c.entidade_id))];

    const [entidadesRes, contasRes, execsRes] = await Promise.all([
      context.supabase
        .from("entidades_juridicas")
        .select("id, razao_social, cnpj, apelido, nome")
        .in("id", entidadeIds),
      context.supabase
        .from("banco_contas")
        .select("id, conexao_id, agencia, numero, apelido, unit_id, ativa")
        .in("conexao_id", conexaoIds)
        .order("apelido"),
      context.supabase
        .from("banco_sync_execucoes")
        .select(
          "id, conexao_id, conta_id, inicio, fim, janela_de, janela_ate, paginas_lidas, linhas_novas, linhas_repetidas, status, erro",
        )
        .in("conexao_id", conexaoIds)
        .order("inicio", { ascending: false })
        .limit(20),
    ]);
    if (entidadesRes.error) throw new Error(entidadesRes.error.message);
    if (contasRes.error) throw new Error(contasRes.error.message);
    if (execsRes.error) throw new Error(execsRes.error.message);

    const unitIds = [...new Set((contasRes.data ?? []).map((c) => c.unit_id).filter((u): u is string => !!u))];
    const unitsRes = unitIds.length
      ? await context.supabase.from("units").select("id, name").in("id", unitIds)
      : { data: [] as { id: string; name: string }[], error: null };
    if (unitsRes.error) throw new Error(unitsRes.error.message);

    const entidadePorId = new Map((entidadesRes.data ?? []).map((e) => [e.id, e]));
    const unitNomePorId = new Map((unitsRes.data ?? []).map((u) => [u.id, u.name]));

    const execucoes: BancoExecucaoInfo[] = (execsRes.data ?? []).map((e) => ({
      id: e.id,
      conexaoId: e.conexao_id,
      contaId: e.conta_id,
      inicio: e.inicio,
      fim: e.fim,
      janelaDe: e.janela_de,
      janelaAte: e.janela_ate,
      paginasLidas: e.paginas_lidas,
      linhasNovas: e.linhas_novas,
      linhasRepetidas: e.linhas_repetidas,
      status: e.status,
      erro: e.erro,
    }));

    const conexoesOut: BancoConexaoSaude[] = lista.map((c) => {
      const ent = entidadePorId.get(c.entidade_id);
      return {
        id: c.id,
        banco: c.banco,
        ambiente: c.ambiente,
        ultimaSyncEm: c.ultima_sync_em,
        certificadoValidoAte: c.certificado_valido_ate,
        entidade: ent
          ? { razaoSocial: ent.razao_social ?? ent.nome, cnpj: ent.cnpj ?? "", apelido: ent.apelido }
          : null,
        contas: (contasRes.data ?? [])
          .filter((ct) => ct.conexao_id === c.id)
          .map((ct) => ({
            id: ct.id,
            agencia: ct.agencia,
            numero: ct.numero,
            apelido: ct.apelido,
            unitId: ct.unit_id,
            unitNome: ct.unit_id ? (unitNomePorId.get(ct.unit_id) ?? null) : null,
            ativa: ct.ativa,
          })),
        ultimaExecucao: execucoes.find((e) => e.conexaoId === c.id) ?? null,
      };
    });

    return { conexoes: conexoesOut, execucoes };
  });

export const getBancoAlerta = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BancoAlertaResponse> => {
    const { NENHUM_UUID } = await acesso();
    const permitidas = await conexoesPermitidas(context.supabase);

    const { data: conexoes, error } = await context.supabase
      .from("banco_conexoes")
      .select("ultima_sync_em, certificado_valido_ate")
      .eq("ativa", true)
      .in("id", permitidas.length ? permitidas : [NENHUM_UUID]);
    if (error) throw new Error(error.message);

    const agora = new Date();
    const pior = piorNivel(
      (conexoes ?? []).flatMap((c) => [
        nivelSincronizacao(c.ultima_sync_em, agora),
        nivelCertificado(c.certificado_valido_ate, agora),
      ]),
    );
    return { pior, alerta: pior === "ambar" || pior === "vermelho" };
  });

export const salvarCertificadoValidade = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        conexaoId: z.string().uuid(),
        validoAte: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
          .nullable(),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    await exigirAdminDaConexao(context.supabase, context.userId, data.conexaoId);

    const { error } = await context.supabase
      .from("banco_conexoes")
      .update({ certificado_valido_ate: data.validoAte })
      .eq("id", data.conexaoId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ===== "Puxar extrato": pedidos manuais de leitura =====
// A leitura do extrato é feita pelo worker externo; aqui só criamos o pedido
// em banco_sync_pedidos e lemos o estado da fila. As validações de janela
// (invertida, futura, > 62 dias, repetição < 10 min, fila cheia) ficam em
// banco_pedido_criar, cujos erros em PT-BR sobem sem tradução.

export interface BancoMesCarregado {
  mes: string;
  linhas: number;
  primeira: string;
  ultima: string;
}

export const getBancoMesesCarregados = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ contaId: z.string().uuid() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<BancoMesCarregado[]> => {
    await exigirAdminDaConta(context.supabase, context.userId, data.contaId);

    const { data: rows, error } = await context.supabase.rpc("banco_meses_carregados", {
      _conta_id: data.contaId,
    });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export interface BancoPedidoInfo {
  id: string;
  janelaDe: string;
  janelaAte: string;
  status: string;
  pedidoEm: string;
  /** Carimbos do worker: null enquanto o pedido está na fila; fim fecha na leitura. */
  inicio: string | null;
  fim: string | null;
  erro: string | null;
  /** Vêm da execução ligada ao pedido; null enquanto não houver execucao_id. */
  linhasNovas: number | null;
  linhasRepetidas: number | null;
}

export const getBancoPedidos = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ contaId: z.string().uuid() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<BancoPedidoInfo[]> => {
    await exigirAdminDaConta(context.supabase, context.userId, data.contaId);

    const corte = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data: pedidos, error } = await context.supabase
      .from("banco_sync_pedidos")
      .select("id, janela_de, janela_ate, status, pedido_em, inicio, fim, erro, execucao_id")
      .eq("conta_id", data.contaId)
      .gte("pedido_em", corte)
      .order("pedido_em", { ascending: false });
    if (error) throw new Error(error.message);
    const lista = pedidos ?? [];

    const execIds = [...new Set(lista.map((p) => p.execucao_id).filter((x): x is string => !!x))];
    const execRes = execIds.length
      ? await context.supabase
          .from("banco_sync_execucoes")
          .select("id, linhas_novas, linhas_repetidas")
          .in("id", execIds)
      : { data: [], error: null };
    if (execRes.error) throw new Error(execRes.error.message);
    const execPorId = new Map((execRes.data ?? []).map((e) => [e.id, e]));

    return lista.map((p) => {
      const exec = p.execucao_id ? execPorId.get(p.execucao_id) : undefined;
      return {
        id: p.id,
        janelaDe: p.janela_de,
        janelaAte: p.janela_ate,
        status: p.status,
        pedidoEm: p.pedido_em,
        inicio: p.inicio,
        fim: p.fim,
        erro: p.erro,
        linhasNovas: exec?.linhas_novas ?? null,
        linhasRepetidas: exec?.linhas_repetidas ?? null,
      };
    });
  });

export const puxarExtrato = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        contaId: z.string().uuid(),
        de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
        ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<{ pedidoId: string }> => {
    await exigirAdminDaConta(context.supabase, context.userId, data.contaId);

    const { data: pedidoId, error } = await context.supabase.rpc("banco_pedido_criar", {
      _conta_id: data.contaId,
      _de: data.de,
      _ate: data.ate,
    });
    // A mensagem já vem em PT-BR da função e deve chegar à tela como está.
    if (error) throw new Error(error.message);
    return { pedidoId: pedidoId as string };
  });

// ===== Conciliação bancária =====
// Classificação dos lançamentos do extrato em linhas do DRE, extras, EVO ou
// fora do DRE. Regras duras (valor exato, sinal, limite por lançamento) vivem
// nas RPCs; aqui só o transporte, o gate de admin e a resolução de conta.

/** Uma linha de `banco_contrapartes` como a tela e o motor a consomem. */
export interface BancoContraparteInfo {
  documento: string;
  nome: string;
  apelido: string | null;
  tipo: string;
  rowId: string | null;
  competenciaOffsetMeses: number;
}

export interface BancoPendente {
  id: string;
  dataLancamento: string;
  creditoDebito: string;
  valor: number;
  historico: string;
  complemento: string;
  documento: string;
  alocado: number;
  resta: number;
}

export const getBancoPendentes = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({
        contaId: z.string().uuid(),
        de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<BancoPendente[]> => {
    const { supabase, userId } = context;
    await exigirAdminDaConta(supabase, userId, data.contaId);
    const { data: rows, error } = await supabase.rpc("banco_pendentes", {
      _conta_id: data.contaId,
      _de: data.de,
      _ate: data.ate,
    });
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      id: r.id as string,
      dataLancamento: r.data_lancamento as string,
      creditoDebito: r.credito_debito as string,
      valor: Number(r.valor),
      historico: (r.historico as string) ?? "",
      complemento: (r.complemento as string) ?? "",
      documento: (r.documento as string) ?? "",
      alocado: Number(r.alocado),
      resta: Number(r.resta),
    }));
  });

/**
 * Contagem de pendentes para o número na aba do menu. Resolve a conta pelo
 * mesmo critério das telas: a conta ativa da unidade atual; sem unidade
 * específica (ALL), a primeira ativa.
 */
export const getBancoPendentesContagem = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ unitId: z.string().nullable() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<{ pendentes: number }> => {
    const { supabase, userId } = context;
    const a = await acesso();
    // Só as contas das unidades dos clientes que a pessoa administra.
    const { ids: unidadesPermitidas } = await a.unidadesDosClientes(await a.exigirAlgumCliente(supabase));
    const { data: contas, error: cErr } = await supabase
      .from("banco_contas")
      .select("id, unit_id")
      .eq("ativa", true)
      // `m4_unidade_id` ainda não está nos tipos gerados.
      .in("m4_unidade_id" as "id", unidadesPermitidas.length ? unidadesPermitidas : [a.NENHUM_UUID])
      .order("apelido");
    if (cErr) throw new Error(cErr.message);
    const lista = contas ?? [];
    if (lista.length === 0) return { pendentes: 0 };
    const conta = (data.unitId ? lista.find((c) => c.unit_id === data.unitId) : null) ?? lista[0];
    const { data: n, error } = await supabase.rpc("banco_pendentes_contagem", {
      _conta_id: conta.id,
    });
    if (error) throw new Error(error.message);
    return { pendentes: Number(n ?? 0) };
  });

const itemConciliacao = z.object({
  transacaoId: z.string().uuid(),
  destino: z.enum(["linha", "extra", "evo", "fora"]),
  /** Linha do DRE (schema ou custom_rows) para linha/evo; grupo do SCHEMA para extra; null para fora. */
  rowId: z.string().nullable(),
  /** Nome digitado (só em "extra"). */
  label: z.string().nullable(),
  /** Valor exato, positivo; ≤ o restante do lançamento (o SQL valida). */
  valor: z.number().positive(),
  substituiFixa: z.boolean(),
});

/**
 * Classifica um lote de lançamentos numa chamada SÓ — de 1 ou de 100 itens,
 * o caminho é o mesmo. A RPC banco_conciliar_lote grava tudo numa transação
 * única: se um item falha (o caso comum é a trava de valor), NADA é gravado
 * e a mensagem diz qual item foi ("item 7 de 14 (lançamento 3f2a…) falhou:
 * … — nada foi gravado"). O laço anterior de uma RPC por item deixava o
 * lote pela metade: os primeiros entravam sem desfazer e o operador
 * classificava de novo, dobrando o valor no DRE.
 * competenciaMes é 0-indexed (a RPC também).
 */
export const conciliarBancoLote = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        loteId: z.string().uuid(),
        competenciaAno: z.number().int(),
        competenciaMes: z.number().int().min(0).max(11),
        notas: z.string().max(500).nullable().optional(),
        itens: z.array(itemConciliacao).min(1),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<{ loteId: string; gravados: number }> => {
    const { supabase, userId } = context;
    // Cada lançamento do lote é de uma conta; quem classifica tem de administrar o cliente de TODAS.
    // E um lote já existente (mesmo `loteId`) tem de ser de unidade que a pessoa administra.
    const transacaoIds = [...new Set(data.itens.map((i) => i.transacaoId))];
    const sb = await servidor();
    const { data: trs, error: tErr } = await sb
      .from("banco_transacoes")
      .select("id, conta_id")
      .in("id", transacaoIds);
    if (tErr) throw new Error("Não consegui ler os lançamentos: " + tErr.message);
    if ((trs ?? []).length !== transacaoIds.length) throw new Error("Lançamento do extrato não encontrado.");
    const contaIds = [...new Set(((trs ?? []) as { conta_id: string }[]).map((t) => t.conta_id))];
    for (const contaId of contaIds) await exigirAdminDaConta(supabase, userId, contaId);
    await exigirAdminDoLote(supabase, userId, data.loteId);

    // Mesmos campos que antes iam item a item para banco_conciliar; a
    // competência do lote e as notas entram em cada objeto.
    const itens = data.itens.map((item) => ({
      transacao_id: item.transacaoId,
      destino: item.destino,
      row_id: item.rowId,
      label: item.label,
      valor: item.valor,
      substitui_fixa: item.substituiFixa,
      competencia_ano: data.competenciaAno,
      competencia_mes: data.competenciaMes,
      notas: data.notas ?? null,
    }));
    // banco_conciliar_lote ainda não está nos tipos gerados; a assinatura é
    // (_itens jsonb, _lote_id uuid) → linha única { lote_id, gravados }.
    const rpc = supabase.rpc.bind(supabase) as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
    const { data: row, error } = await rpc("banco_conciliar_lote", {
      _itens: itens,
      _lote_id: data.loteId,
    });
    // Mensagem da RPC como veio — ela já é escrita para o usuário.
    if (error) throw new Error(error.message);
    const r = (Array.isArray(row) ? row[0] : row) as { lote_id?: string; gravados?: number } | null;
    if (!r?.lote_id || r.gravados == null) {
      throw new Error("A gravação não respondeu — confira a lista antes de tentar de novo.");
    }
    // O lote_id devolvido é o que vale para o Desfazer (banco_desfazer_lote).
    return { loteId: r.lote_id, gravados: Number(r.gravados) };
  });

/** Desfaz um lote inteiro de classificações. Devolve quantas linhas saíram. */
export const desfazerLoteBanco = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ loteId: z.string().uuid() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<{ removidos: number }> => {
    const { supabase, userId } = context;
    const temLinhas = await exigirAdminDoLote(supabase, userId, data.loteId);
    if (!temLinhas) return { removidos: 0 };
    const { data: n, error } = await supabase.rpc("banco_desfazer_lote", { _lote_id: data.loteId });
    if (error) throw new Error(error.message);
    return { removidos: Number(n ?? 0) };
  });

export interface BancoConciliadoLinha {
  rowId: string;
  label: string | null;
  valor: number;
  lancamentos: number;
  substitui: boolean;
}

/** Totais classificados por linha do DRE no mês (mes 0-indexed na RPC). */
export const getBancoConciliadoPorLinha = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({ unitId: z.string().min(1), ano: z.number().int(), mes: z.number().int().min(0).max(11) })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<BancoConciliadoLinha[]> => {
    const { supabase, userId } = context;
    await (await acesso()).exigirAdminDoCodigoUnidade(supabase, userId, data.unitId);
    const { data: rows, error } = await supabase.rpc("banco_conciliado_por_linha", {
      _unit_id: data.unitId,
      _ano: data.ano,
      _mes: data.mes,
    });
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      rowId: r.row_id as string,
      label: (r.label as string) ?? null,
      valor: Number(r.valor),
      lancamentos: Number(r.lancamentos),
      substitui: Boolean(r.substitui),
    }));
  });

export interface BancoConciliadoDetalhe {
  conciliacaoId: string;
  loteId: string;
  transacaoId: string;
  dataLancamento: string;
  historico: string;
  complemento: string;
  valor: number;
  label: string | null;
  destino: string;
}

/** Lançamentos que formam uma linha do resumo (mes 0-indexed na RPC). */
export const getBancoConciliadoDetalhe = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({
        unitId: z.string().min(1),
        ano: z.number().int(),
        mes: z.number().int().min(0).max(11),
        rowId: z.string(),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<BancoConciliadoDetalhe[]> => {
    const { supabase, userId } = context;
    await (await acesso()).exigirAdminDoCodigoUnidade(supabase, userId, data.unitId);
    const { data: rows, error } = await supabase.rpc("banco_conciliado_detalhe", {
      _unit_id: data.unitId,
      _ano: data.ano,
      _mes: data.mes,
      _row_id: data.rowId,
    });
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      conciliacaoId: r.conciliacao_id as string,
      loteId: r.lote_id as string,
      transacaoId: r.transacao_id as string,
      dataLancamento: r.data_lancamento as string,
      historico: (r.historico as string) ?? "",
      complemento: (r.complemento as string) ?? "",
      valor: Number(r.valor),
      label: (r.label as string) ?? null,
      destino: r.destino as string,
    }));
  });

/**
 * As contrapartes cadastradas — quem é quem no extrato.
 *
 * 🔴 §3: lê o `error` e levanta. Consulta que falha vira «não sei» na tela,
 * nunca lista vazia — e aqui a diferença importa: lista vazia diria «nenhuma
 * linha bate com contraparte nenhuma», que é uma afirmação, e pode ser falsa.
 *
 * ⚠️ Sem recorte por unidade de propósito: `banco_contrapartes` descreve QUEM
 * é o documento, não de quem ele é cliente. O mesmo CNPJ do Wellhub paga as
 * três academias.
 */
export const listBancoContrapartes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BancoContraparteInfo[]> => {
    const { supabase, userId } = context;
    // Contraparte sem cliente (`empresa_id` nulo) é cadastro comum — o mesmo CNPJ do Wellhub paga todos;
    // a de um cliente só aparece para quem o administra.
    const meus = await (await acesso()).exigirAlgumCliente(supabase);
    const { data, error } = await supabase
      .from("banco_contrapartes")
      .select("documento, nome, apelido, tipo, row_id, competencia_offset_meses")
      .or(`empresa_id.is.null,empresa_id.in.(${meus.map((m) => `"${m.replace(/"/g, "")}"`).join(",")})`)
      .order("nome");
    if (error) throw new Error(error.message);
    return (data ?? []).map((c) => ({
      documento: c.documento,
      nome: c.nome,
      apelido: c.apelido,
      tipo: c.tipo,
      rowId: c.row_id,
      competenciaOffsetMeses: c.competencia_offset_meses,
    }));
  });
