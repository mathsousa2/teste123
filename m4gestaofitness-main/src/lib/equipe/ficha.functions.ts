import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { DadosFicha } from "@/lib/equipe/ficha";

/**
 * «Ficha para o contador» (D-86). Quem pode ver o vínculo (`m4_pode_ver_vinculo`) abre a ficha; a raça/cor só
 * entra para quem administra o cliente (dado sensível, D-84). A leitura é do servidor, depois da conferência.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}
const um = (r: { data: Qualquer; error: Qualquer }, o: string) => {
  if (r.error) throw new Error(`Não consegui ler ${o}: ${r.error.message}`);
  return r.data;
};

export const fichaParaContador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ vinculoId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<DadosFicha & { nome: string | null }> => {
    const sb = context.supabase as Qualquer;
    const pode = await sb.rpc("m4_pode_ver_vinculo", { _uid: context.userId, _vinculo: data.vinculoId });
    if (pode.error) throw new Error("Não consegui conferir sua permissão: " + pode.error.message);
    if (pode.data !== true) throw new Error("Esta ficha é de quem administra o cliente ou a unidade.");
    const db = await admin();
    const v = um(await db.from("m4_vinculos").select("*").eq("id", data.vinculoId).maybeSingle(), "o vínculo");
    if (!v) throw new Error("Vínculo não encontrado.");
    const [ent, emp, uni, cargo, pes, pessoa, rem, jor, ben, docs, contas, ehDiretor, ehContador] = await Promise.all([
      db.from("entidades_juridicas").select("nome, cpf").eq("id", v.parte_id).maybeSingle(),
      db.from("entidades_juridicas").select("razao_social, nome, cnpj").eq("id", v.contratante_entidade_id).maybeSingle(),
      db.from("m4_unidades").select("nome").eq("id", v.contratante_unidade_id).maybeSingle(),
      v.cargo_trabalho_id ? db.from("m4_cargos_trabalho").select("nome, cbo").eq("id", v.cargo_trabalho_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
      db.from("m4_pessoas").select("*").eq("parte_id", v.parte_id).maybeSingle(),
      db.from("m4_pessoa_sensiveis").select("raca_cor").eq("parte_id", v.parte_id).eq("empresa_id", v.empresa_id).maybeSingle(),
      db.from("m4_vinculo_remuneracoes").select("salario, valor_hora").eq("vinculo_id", v.id).order("desde", { ascending: false }).limit(1).maybeSingle(),
      db.from("m4_vinculo_jornadas").select("escala, carga_semanal_min, intervalo_min").eq("vinculo_id", v.id).order("desde", { ascending: false }).limit(1).maybeSingle(),
      db.from("m4_vinculo_beneficios").select("tipo").eq("vinculo_id", v.id).eq("tipo", "vale_transporte").is("ate", null),
      db.from("m4_pessoa_documentos").select("tipo, numero, uf, categoria, data_documento, resultado, medico, validade, arquivo").eq("vinculo_id", v.id).order("criado_em"),
      db.from("m4_pessoa_contas_bancarias").select("banco_entidade_id, agencia, agencia_digito, conta, conta_digito, tipo_conta, pix_tipo, pix_chave, principal")
        .eq("parte_id", v.parte_id).eq("empresa_id", v.empresa_id).eq("ativo", true).order("principal", { ascending: false }).order("criado_em"),
      sb.rpc("m4_admin_cliente", { _uid: context.userId, _empresa: v.empresa_id }),
      sb.rpc("m4_contador_do_cliente", { _uid: context.userId, _empresa: v.empresa_id }),
    ]);
    const p = um(pes, "a ficha da pessoa") ?? {};
    const listaContas = um(contas, "as contas") ?? [];
    const idsBanco = [...new Set(listaContas.map((c: Qualquer) => c.banco_entidade_id).filter(Boolean))];
    const bancos = idsBanco.length
      ? um(await db.from("entidades_juridicas").select("id, nome, m4_entidade_categorias(categoria, valores)").in("id", idsBanco), "os bancos") ?? []
      : [];
    const nomeBanco = (id: string | null) => {
      const b = bancos.find((x: Qualquer) => x.id === id);
      if (!b) return null;
      const compe = (b.m4_entidade_categorias ?? []).find((c: Qualquer) => c.categoria === "financeira")?.valores?.compe;
      return compe ? `${compe} · ${b.nome}` : b.nome;
    };
    const e = um(ent, "a pessoa") ?? {};
    const c = um(cargo, "o cargo");
    return {
      nome: e.nome ?? null,
      empresa: { razaoSocial: emp.data?.razao_social ?? emp.data?.nome ?? null, cnpj: emp.data?.cnpj ?? null, unidade: uni.data?.nome ?? null },
      vinculo: { matricula: v.matricula, tipo: v.tipo_vinculo, cargo: c?.nome ?? v.cargo, cbo: c?.cbo ?? null, desde: v.desde, experienciaAte: v.experiencia_ate, situacao: v.situacao },
      pessoa: {
        nome: e.nome ?? null, cpf: e.cpf ?? null, nascimento: p.nascimento ?? null, rgNumero: p.rg_numero ?? null, rgOrgao: p.rg_orgao ?? null, rgUf: p.rg_uf ?? null,
        rgEmissao: p.rg_emissao ?? null, pis: p.pis ?? null, ctpsDigital: p.ctps_digital ?? null, ctpsNumero: p.ctps_numero ?? null, ctpsSerie: p.ctps_serie ?? null,
        escolaridade: p.escolaridade ?? null, celular: p.celular ?? null, email: p.email ?? null, cep: p.cep ?? null, logradouro: p.logradouro ?? null,
        numero: p.numero ?? null, complemento: p.complemento ?? null, bairro: p.bairro ?? null, cidade: p.cidade ?? null, uf: p.uf ?? null,
      },
      racaCor: ehDiretor.data === true || ehContador.data === true ? (um(pessoa, "a raça/cor")?.raca_cor ?? null) : "sem_permissao",
      remuneracao: um(rem, "a remuneração") ? { salario: rem.data.salario, valorHora: rem.data.valor_hora } : null,
      jornada: um(jor, "a jornada") ? { escala: jor.data.escala, cargaSemanalMin: jor.data.carga_semanal_min, intervaloMin: jor.data.intervalo_min } : null,
      valeTransporte: (um(ben, "os benefícios") ?? []).length > 0,
      documentos: (um(docs, "os documentos") ?? []).map((d: Qualquer) => ({
        tipo: d.tipo, numero: d.numero, uf: d.uf, categoria: d.categoria, data: d.data_documento, resultado: d.resultado, medico: d.medico, validade: d.validade, temArquivo: !!d.arquivo,
      })),
      contas: listaContas.map((x: Qualquer) => ({
        banco: nomeBanco(x.banco_entidade_id), agencia: x.agencia, agenciaDigito: x.agencia_digito, conta: x.conta, contaDigito: x.conta_digito,
        tipoConta: x.tipo_conta, pixTipo: x.pix_tipo, pixChave: x.pix_chave, principal: x.principal,
      })),
    };
  });
