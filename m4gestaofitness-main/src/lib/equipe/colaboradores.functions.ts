import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { avisosDoVinculo, type Colaborador, type DadosColaboradores, type DocEntregue, type Situacao } from "@/lib/equipe/colaboradores";

/**
 * M4 Equipe › Colaboradores. Mesma regra do banco (`m4_pode_ver_vinculo`): quem administra o cliente vê todos os
 * vínculos dele; o gerente vê os da(s) unidade(s) dele. A conferência é feita aqui (clientes administrados +
 * `m4_unidades_que_admito`) e a leitura sai com a chave do servidor só dentro desse recorte.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

function hojeSP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export const listarColaboradores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ empresaId: z.string().max(80).nullish() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<DadosColaboradores> => {
    const sbu = context.supabase as Qualquer;
    const [meus, un] = await Promise.all([
      (await import("@/lib/m4/acessoCliente.server")).meusClientesAdmin(sbu),
      sbu.rpc("m4_unidades_que_admito"),
    ]);
    if (un.error) throw new Error("Não consegui conferir as suas unidades: " + un.error.message);
    const sb = await admin();
    const idsUn = ((un.data ?? []) as unknown[]).map(String);
    const unRows = idsUn.length
      ? await sb.from("m4_unidades").select("id, nome, empresa_id, ordem").in("id", idsUn).order("ordem")
      : { data: [], error: null };
    if (unRows.error) throw new Error("Não consegui ler as unidades: " + unRows.error.message);
    const minhasUn = (unRows.data ?? []) as Qualquer[];
    const empresas = [...new Set([...meus, ...minhasUn.map((u) => u.empresa_id as string)])];
    const vazio: DadosColaboradores = { clientes: [], empresaId: null, unidades: [], colaboradores: [], podeAdmitir: false };
    if (!empresas.length) return vazio;
    const emp = await sb.from("m4_empresas").select("id, nome").in("id", empresas).order("nome");
    if (emp.error) throw new Error("Não consegui ler os clientes: " + emp.error.message);
    const clientes = ((emp.data ?? []) as Qualquer[]).map((e) => ({ id: e.id as string, nome: e.nome as string }));
    const empresaId =
      (data.empresaId && clientes.some((c) => c.id === data.empresaId) ? data.empresaId : null) ??
      clientes.find((c) => c.id !== "m4")?.id ??
      clientes[0]?.id ??
      null;
    if (!empresaId) return vazio;

    const ehAdmin = meus.includes(empresaId);
    const unidadesDoCliente = minhasUn.filter((u) => u.empresa_id === empresaId).map((u) => ({ id: u.id as string, nome: u.nome as string }));
    let q = sb
      .from("m4_vinculos")
      .select("id, parte_id, user_id, matricula, situacao, tipo_vinculo, desde, cargo, cargo_trabalho_id, contratante_unidade_id, esocial_status")
      .eq("empresa_id", empresaId)
      .not("parte_id", "is", null);
    // Gerente: só as unidades dele (as mesmas que o banco deixa ver).
    if (!ehAdmin) q = q.in("contratante_unidade_id", unidadesDoCliente.map((u) => u.id).length ? unidadesDoCliente.map((u) => u.id) : ["00000000-0000-0000-0000-000000000000"]);
    const vin = await q;
    if (vin.error) throw new Error("Não consegui ler os colaboradores: " + vin.error.message);
    const vinculos = (vin.data ?? []) as Qualquer[];
    if (!vinculos.length) return { clientes, empresaId, unidades: unidadesDoCliente, colaboradores: [], podeAdmitir: unidadesDoCliente.length > 0 };

    const partes = [...new Set(vinculos.map((v) => v.parte_id as string))];
    const cargoIds = [...new Set(vinculos.map((v) => v.cargo_trabalho_id).filter(Boolean))] as string[];
    const unIds = [...new Set(vinculos.map((v) => v.contratante_unidade_id).filter(Boolean))] as string[];
    const [ents, docs, cgs, uns, pend, logins] = await Promise.all([
      sb.from("entidades_juridicas").select("id, nome").in("id", partes),
      sb.from("m4_pessoa_documentos").select("parte_id, vinculo_id, tipo, validade").in("parte_id", partes).or(`empresa_id.eq.${empresaId},empresa_id.is.null`),
      cargoIds.length ? sb.from("m4_cargos_trabalho").select("id, nome, exige_cref").in("id", cargoIds) : { data: [], error: null },
      unIds.length ? sb.from("m4_unidades").select("id, nome").in("id", unIds) : { data: [], error: null },
      sb.rpc("m4_pendencias_dos_vinculos", { _ids: vinculos.map((v) => v.id) }),
      sb.from("profiles").select("parte_id").in("parte_id", partes),
    ]);
    for (const r of [ents, docs, cgs, uns, pend, logins]) if (r.error) throw new Error("Não consegui ler os dados dos colaboradores: " + r.error.message);
    const nome = new Map(((ents.data ?? []) as Qualquer[]).map((e) => [e.id, e.nome as string]));
    const cargo = new Map(((cgs.data ?? []) as Qualquer[]).map((c) => [c.id, c]));
    const unidade = new Map(((uns.data ?? []) as Qualquer[]).map((u) => [u.id, u.nome as string]));
    const comLogin = new Set(((logins.data ?? []) as Qualquer[]).map((p) => p.parte_id as string));
    const faltamDe = new Map(((pend.data ?? []) as Qualquer[]).map((p) => [p.vinculo_id as string, (p.faltam ?? []) as string[]]));
    const docsDe = new Map<string, DocEntregue[]>();
    for (const d of (docs.data ?? []) as Qualquer[]) {
      // Documento da pessoa vale para os vínculos dela; o ligado a outro vínculo também (é a mesma pessoa).
      const l = docsDe.get(d.parte_id) ?? [];
      l.push({ tipo: d.tipo, validade: d.validade });
      docsDe.set(d.parte_id, l);
    }
    const hoje = hojeSP();
    const colaboradores: Colaborador[] = vinculos.map((v) => {
      const cg = v.cargo_trabalho_id ? cargo.get(v.cargo_trabalho_id) : null;
      const a = v.situacao === "desligado"
        ? { avisos: [], faltando: false, vencendo: false }
        : avisosDoVinculo(faltamDe.get(v.id) ?? [], docsDe.get(v.parte_id) ?? [], hoje);
      if (v.situacao !== "desligado" && v.esocial_status === "pendente") a.avisos.push("eSocial: envio pendente");
      return {
        vinculoId: v.id,
        nome: nome.get(v.parte_id) ?? "—",
        matricula: v.matricula,
        cargo: cg?.nome ?? v.cargo ?? null,
        unidade: v.contratante_unidade_id ? unidade.get(v.contratante_unidade_id) ?? null : null,
        unidadeId: v.contratante_unidade_id,
        tipoVinculo: v.tipo_vinculo,
        situacao: v.situacao as Situacao,
        desde: v.desde,
        temLogin: !!v.user_id || comLogin.has(v.parte_id),
        ...a,
      };
    });
    colaboradores.sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    return { clientes, empresaId, unidades: unidadesDoCliente, colaboradores, podeAdmitir: unidadesDoCliente.length > 0 };
  });
