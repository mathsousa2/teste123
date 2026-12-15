/**
 * Acesso por cliente (multi-cliente, fase 1). Cliente = `m4_empresas.id` (coluna `empresa_id` em todo lugar; a
 * plataforma é 'm4'). As funções de Configurações leem e escrevem com a chave do servidor (sem RLS), então a
 * conferência tem de ser feita aqui, sempre contra o cliente DONO do registro tocado:
 *
 * - `exigirAdminDoCliente` → rpc `m4_admin_cliente(_uid, _empresa)` (Diretor do cliente, ou admin da plataforma
 *   autorizado nele). Erro de consulta nunca vale como permissão.
 * - `meusClientesAdmin` / `exigirAlgumCliente` → rpc `m4_meus_clientes_admin()` (clientes que a pessoa administra),
 *   para listas que juntam vários clientes.
 * - `exigirAdminM4` → `has_role admin` (catálogos comuns a todos os clientes e criação de cliente).
 *
 * Importe por `await import("@/lib/m4/acessoCliente.server")` dentro do handler (padrão dos `.server` neste repo).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function servidor(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Quem administra ESTE cliente (o dono do registro). Sem cliente identificado, recusa. */
export async function exigirAdminDoCliente(supabase: Qualquer, uid: string, empresaId: string | null | undefined): Promise<void> {
  if (!empresaId) throw new Error("Isto é de quem administra este cliente.");
  const { data, error } = await supabase.rpc("m4_admin_cliente", { _uid: uid, _empresa: empresaId });
  if (error) throw new Error("Não consegui conferir sua permissão neste cliente: " + error.message);
  if (data !== true) throw new Error("Isto é de quem administra este cliente.");
}

/** O cliente dono da unidade (lido com a chave do servidor). */
export async function empresaDaUnidade(unidadeId: string): Promise<string> {
  const { data, error } = await (await servidor()).from("m4_unidades").select("empresa_id").eq("id", unidadeId).maybeSingle();
  if (error) throw new Error("Não consegui ler a unidade: " + error.message);
  if (!data) throw new Error("Unidade não encontrada.");
  return data.empresa_id as string;
}

/** Atalho: quem administra o cliente dono desta unidade. */
export async function exigirAdminDaUnidade(supabase: Qualquer, uid: string, unidadeId: string): Promise<void> {
  await exigirAdminDoCliente(supabase, uid, await empresaDaUnidade(unidadeId));
}

/** Os clientes que a pessoa logada administra (pode ser lista vazia). */
export async function meusClientesAdmin(supabase: Qualquer): Promise<string[]> {
  const { data, error } = await supabase.rpc("m4_meus_clientes_admin");
  if (error) throw new Error("Não consegui conferir os clientes que você administra: " + error.message);
  return ((data ?? []) as unknown[]).map(String);
}

/** Como `meusClientesAdmin`, mas recusa quem não administra cliente nenhum. */
export async function exigirAlgumCliente(supabase: Qualquer): Promise<string[]> {
  const ids = await meusClientesAdmin(supabase);
  if (!ids.length) throw new Error("Isto é de quem administra o M4 ou um cliente.");
  return ids;
}

/** Só quem administra a plataforma M4 (catálogos comuns a todos os clientes, criar cliente). */
export async function exigirAdminM4(supabase: Qualquer, uid: string): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
  if (error) throw new Error("Não consegui conferir sua permissão: " + error.message);
  if (data !== true) throw new Error("Isto é de quem administra o M4.");
}

/**
 * O cliente dono da unidade pelo código legado do Contas (`unit_id` texto, ex. 'rdp' = `m4_unidades.legal_unit_id`),
 * lido com a chave do servidor.
 */
export async function empresaDoCodigoUnidade(unitCode: string): Promise<string> {
  if (!unitCode) throw new Error("Unidade não encontrada.");
  const { data, error } = await (await servidor())
    .from("m4_unidades")
    .select("empresa_id")
    .eq("legal_unit_id", unitCode)
    .maybeSingle();
  if (error) throw new Error("Não consegui ler a unidade: " + error.message);
  if (!data) throw new Error("Unidade não encontrada.");
  return data.empresa_id as string;
}

/** Atalho: quem administra o cliente dono desta unidade (pelo código legado do Contas). */
export async function exigirAdminDoCodigoUnidade(supabase: Qualquer, uid: string, unitCode: string): Promise<void> {
  await exigirAdminDoCliente(supabase, uid, await empresaDoCodigoUnidade(unitCode));
}

/** Valor que nunca casa, para `.in()` com lista vazia (o PostgREST não filtra bem lista vazia). */
export const NENHUM_UUID = "00000000-0000-0000-0000-000000000000";
export const NENHUM_CODIGO = "__nenhuma_unidade__";

/** As unidades (uuid e código legado do Contas) dos clientes dados, lidas com a chave do servidor. */
export async function unidadesDosClientes(
  empresaIds: string[],
): Promise<{ ids: string[]; codigos: string[] }> {
  if (!empresaIds.length) return { ids: [], codigos: [] };
  const { data, error } = await (await servidor())
    .from("m4_unidades")
    .select("id, legal_unit_id")
    .in("empresa_id", empresaIds);
  if (error) throw new Error("Não consegui ler as unidades: " + error.message);
  const linhas = (data ?? []) as { id: string; legal_unit_id: string | null }[];
  return {
    ids: linhas.map((l) => l.id),
    codigos: linhas.map((l) => l.legal_unit_id).filter((c): c is string => !!c),
  };
}

/**
 * Zelo (papéis antigos `care_user_roles`): quem é admin da plataforma ou «gerente geral» só mexe em membro do
 * MESMO cliente. As unidades do membro têm de ser todas de clientes da pessoa (rpc `m4_mesmo_cliente_care`); membro
 * sem unidade vale se compartilha cliente (atuação) com quem a pessoa administra, ou se a pessoa administra a
 * plataforma. Erro de consulta nunca vale como permissão.
 */
export async function exigirMembroDoMeuCliente(supabase: Qualquer, uid: string, alvo: string): Promise<void> {
  const sb = await servidor();
  const { data: papeis, error } = await sb.from("care_user_roles").select("unit_id").eq("user_id", alvo);
  if (error) throw new Error("Não consegui ler os papéis do membro: " + error.message);
  const unidades = Array.from(new Set(((papeis ?? []) as Array<{ unit_id: string | null }>).map((r) => r.unit_id).filter(Boolean))) as string[];
  if (unidades.length) {
    for (const u of unidades) {
      const r = await supabase.rpc("m4_mesmo_cliente_care", { _uid: uid, _care_unit: u });
      if (r.error) throw new Error("Não consegui conferir o cliente do membro: " + r.error.message);
      if (r.data !== true) throw new Error("Este membro é de outro cliente.");
    }
    return;
  }
  const meus = await meusClientesAdmin(supabase);
  if (meus.includes("m4")) return;
  const { data: atu, error: e2 } = await sb.from("m4_atuacoes").select("empresa_id").eq("user_id", alvo);
  if (e2) throw new Error("Não consegui ler o cliente do membro: " + e2.message);
  if (!((atu ?? []) as Array<{ empresa_id: string }>).some((a) => meus.includes(a.empresa_id))) {
    throw new Error("Este membro é de outro cliente.");
  }
}
