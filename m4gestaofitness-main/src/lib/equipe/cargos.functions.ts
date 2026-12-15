import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { erroDoCargo, lerValor, type CargoTrabalho, type DadosCargos, type FormaPagamento } from "@/lib/equipe/cargos";

/**
 * M4 Equipe › Cargos (D-55). Ler e escrever: quem administra o cliente (D-34; o Diretor). O gerente usa os cargos
 * na admissão, mas não os cria. Leitura e escrita com a chave do servidor DEPOIS da conferência, sempre contra o
 * cliente dono do cargo (o RLS da 0266 protege quem lê direto pelo navegador).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}
const acesso = () => import("@/lib/m4/acessoCliente.server");

export const listarCargos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ empresaId: z.string().max(80).nullish() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<DadosCargos> => {
    const meus = await (await acesso()).meusClientesAdmin(context.supabase);
    const sb = await admin();
    const [emp, perfis] = await Promise.all([
      meus.length ? sb.from("m4_empresas").select("id, nome").in("id", meus).order("nome") : { data: [], error: null },
      sb.from("m4_cargos").select("key, nome, ordem").order("ordem"),
    ]);
    if (emp.error) throw new Error("Não consegui ler os clientes: " + emp.error.message);
    if (perfis.error) throw new Error("Não consegui ler os acessos do M4: " + perfis.error.message);
    const clientes = ((emp.data ?? []) as Qualquer[]).map((e) => ({ id: e.id as string, nome: e.nome as string }));
    const acessos = ((perfis.data ?? []) as Qualquer[]).map((p) => ({ key: p.key as string, nome: p.nome as string }));
    // O cliente pedido, se a pessoa o administra; senão o primeiro que não seja a plataforma.
    const empresaId =
      (data.empresaId && clientes.some((c) => c.id === data.empresaId) ? data.empresaId : null) ??
      clientes.find((c) => c.id !== "m4")?.id ??
      clientes[0]?.id ??
      null;
    if (!empresaId) return { clientes, empresaId: null, cargos: [], acessos };

    const [cg, vin] = await Promise.all([
      sb.from("m4_cargos_trabalho").select("id, empresa_id, nome, cbo, salario_referencia, forma_pagamento, acesso, exige_cref, ativo").eq("empresa_id", empresaId).order("nome"),
      sb.from("m4_vinculos").select("cargo_trabalho_id").eq("empresa_id", empresaId).neq("situacao", "desligado").not("cargo_trabalho_id", "is", null),
    ]);
    if (cg.error) throw new Error("Não consegui ler os cargos: " + cg.error.message);
    if (vin.error) throw new Error("Não consegui contar as pessoas de cada cargo: " + vin.error.message);
    const conta = new Map<string, number>();
    for (const v of (vin.data ?? []) as Qualquer[]) conta.set(v.cargo_trabalho_id, (conta.get(v.cargo_trabalho_id) ?? 0) + 1);
    const ordem = new Map(acessos.map((a, i) => [a.key, i]));
    const cargos: CargoTrabalho[] = ((cg.data ?? []) as Qualquer[]).map((c) => ({
      id: c.id,
      empresaId: c.empresa_id,
      nome: c.nome,
      cbo: c.cbo,
      salarioReferencia: c.salario_referencia === null ? null : Number(c.salario_referencia),
      formaPagamento: c.forma_pagamento as FormaPagamento,
      acesso: c.acesso,
      exigeCref: c.exige_cref === true,
      ativo: c.ativo === true,
      pessoas: conta.get(c.id) ?? 0,
    }));
    cargos.sort((x, y) => (ordem.get(x.acesso ?? "") ?? 99) - (ordem.get(y.acesso ?? "") ?? 99));
    return { clientes, empresaId, cargos, acessos };
  });

const Entrada = z.object({
  id: z.string().uuid(),
  empresaId: z.string().min(1).max(80),
  nome: z.string().max(120),
  cbo: z.string().max(20),
  salario: z.string().max(30),
  formaPagamento: z.enum(["mensal", "hora_aula", "nota"]),
  acesso: z.string().max(60),
  exigeCref: z.boolean(),
});

export const salvarCargo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Entrada.parse(d))
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const erro = erroDoCargo(data);
    if (erro) throw new Error(erro);
    const a = await acesso();
    const sb = await admin();
    // Só se edita a ficha de RH de um cargo que já existe (D-68: o cargo nasce do perfil de acesso, em
    // Configurações). O cliente que vale é o DONO do cargo gravado, nunca o que veio do navegador; nome e acesso
    // não se mexem aqui (vêm do perfil).
    const atual = await sb.from("m4_cargos_trabalho").select("empresa_id").eq("id", data.id).maybeSingle();
    if (atual.error) throw new Error("Não consegui ler o cargo: " + atual.error.message);
    if (!atual.data) throw new Error("Cargo não encontrado.");
    await a.exigirAdminDoCliente(context.supabase, context.userId, atual.data.empresa_id);
    const linha = {
      cbo: data.cbo.replace(/\D/g, "") || null,
      salario_referencia: lerValor(data.salario),
      forma_pagamento: data.formaPagamento,
      exige_cref: data.exigeCref,
    };
    const r = await sb.from("m4_cargos_trabalho").update(linha).eq("id", data.id).select("id").single();
    if (r.error) throw new Error("Não consegui salvar o cargo: " + r.error.message);
    return { id: r.data.id as string };
  });

/** Desativar não apaga: o cargo some das escolhas novas e continua nos vínculos que já o usam. */
export const ativarCargo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const sb = await admin();
    const atual = await sb.from("m4_cargos_trabalho").select("empresa_id").eq("id", data.id).maybeSingle();
    if (atual.error) throw new Error("Não consegui ler o cargo: " + atual.error.message);
    if (!atual.data) throw new Error("Cargo não encontrado.");
    await (await acesso()).exigirAdminDoCliente(context.supabase, context.userId, atual.data.empresa_id);
    const r = await sb.from("m4_cargos_trabalho").update({ ativo: data.ativo }).eq("id", data.id);
    if (r.error) throw new Error("Não consegui mudar o cargo: " + r.error.message);
    return { ok: true };
  });
