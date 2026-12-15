import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sistemaAtual } from "@/lib/m4/unidades";
import { marcasDosPaineis, type MeusPaineis, type Painel } from "@/lib/m4/paineis";

/**
 * Os painéis que a pessoa pode abrir no hub (seletor de unidade, 09/12/2026 — proposta A
 * estilo 2 + lista «marcas × unidades», símbolo solto). Quem administra um cliente vê as unidades dele
 * (m4_meus_clientes_admin); os demais, as unidades onde têm atuação (`m4_atuacoes` + `m4_atuacao_unidades`,
 * «todas» = todas da empresa). O painel «M4» aparece para quem administra ou atua na M4. Os grupos do seletor
 * são as MARCAS (m4_marca_fichas, 0262); o endereço é /<marca>/<unidade>. Lido com a chave do servidor,
 * recortado aqui.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const listarMeusPaineis = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MeusPaineis> => {
    // Quem vê qual unidade: quem administra o cliente dono (rpc m4_meus_clientes_admin — não o «admin» global,
    // que antes abria os painéis de TODOS os clientes), ou quem atua nela.
    const meus = await (await import("@/lib/m4/acessoCliente.server")).meusClientesAdmin(context.supabase);
    const sb = await admin();
    const [emp, uni, fic, fqs, sis, atu, aun, zel] = await Promise.all([
      sb.from("m4_empresas").select("id, nome").eq("id", "m4").maybeSingle(),
      sb.from("m4_unidades").select("id, empresa_id, marca_id, nome, slug, modelo, situacao, legal_unit_id").order("nome"),
      sb.from("m4_marca_fichas").select("id, nome, simbolo"),
      sb.from("m4_franquias").select("empresa_id, marca_id, relacao"),
      sb.from("m4_unidade_sistemas").select("id, unidade_id, sistema, desde, filial, criado_em, ficha:entidades_juridicas!sistema_entidade_id(logo)"),
      sb.from("m4_atuacoes").select("id, empresa_id, todas_unidades").eq("user_id", context.userId),
      sb.from("m4_atuacao_unidades").select("atuacao_id, unidade_id"),
      sb.from("care_units").select("id, code"),
    ]);
    const falha = [emp, uni, fic, fqs, sis, atu, aun, zel].find((r) => r.error);
    if (falha) throw new Error("Não consegui ler os painéis: " + falha.error.message);

    const minhas = new Set((atu.data ?? []).map((a: Qualquer) => a.id));
    const empresasTodas = new Set((atu.data ?? []).filter((a: Qualquer) => a.todas_unidades).map((a: Qualquer) => a.empresa_id));
    const unidadesMinhas = new Set((aun.data ?? []).filter((r: Qualquer) => minhas.has(r.atuacao_id)).map((r: Qualquer) => r.unidade_id));
    const atuaNaM4 = (atu.data ?? []).some((a: Qualquer) => a.empresa_id === "m4");
    const pode = (u: Qualquer) => meus.includes(u.empresa_id) || empresasTodas.has(u.empresa_id) || unidadesMinhas.has(u.id);

    const paineis: Painel[] = [];
    if (meus.includes("m4") || atuaNaM4) {
      paineis.push({ chave: "m4", empresaId: "m4", marcaId: "m4", unidadeId: null, nome: "M4 interno", detalhe: "Gestão interna" });
    }
    for (const u of uni.data ?? []) {
      if (u.empresa_id === "m4" || u.situacao === "encerrada" || !u.slug || !pode(u)) continue;
      const s = sistemaAtual(
        (sis.data ?? []).filter((x: Qualquer) => x.unidade_id === u.id).map((x: Qualquer) => ({ id: x.id, sistema: x.sistema, desde: x.desde, filial: x.filial, criadoEm: x.criado_em })),
      );
      const marcaId: string = u.marca_id ?? u.empresa_id;
      paineis.push({
        chave: `${marcaId}/${u.slug}`,
        empresaId: u.empresa_id,
        marcaId,
        unidadeId: u.id,
        nome: u.nome,
        detalhe: u.modelo === "franquia" ? "Franquia" : u.modelo === "marca_propria" ? "Marca própria" : null,
        sistema: s?.sistema ?? null,
        logoSistema: s ? ((sis.data ?? []).find((x: Qualquer) => x.id === s.id)?.ficha?.logo ?? null) : null,
        codigo: u.legal_unit_id ?? null,
        zeloId: u.legal_unit_id ? ((zel.data ?? []).find((z: Qualquer) => String(z.code ?? "").toLowerCase() === u.legal_unit_id)?.id ?? null) : null,
      });
    }
    const marcas = marcasDosPaineis(paineis, fic.data ?? [], fqs.data ?? [], emp.data?.nome ?? "M4");
    return { marcas, paineis };
  });
