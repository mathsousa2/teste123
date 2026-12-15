import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { RACAS_COR, TIPOS_PIX, TIPOS_CONTA } from "@/lib/equipe/admissao";

/**
 * M4 Equipe › Ficha do colaborador (D-88). Lê depois de conferir `m4_pode_ver_vinculo`; completa pelo
 * `m4_completar_cadastro` com a sessão da pessoa (o banco confere quem pode). A raça/cor só aparece para quem
 * administra o cliente (D-84); para os outros, só se está registrada ou não. Anexos abrem por link de 10 minutos.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
const BALDE = "equipe-pessoas";
async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}
const um = (r: { data: Qualquer; error: Qualquer }, o: string) => {
  if (r.error) throw new Error(`Não consegui ler ${o}: ${r.error.message}`);
  return r.data;
};
async function podeVer(sb: Qualquer, uid: string, vinculoId: string) {
  const r = await sb.rpc("m4_pode_ver_vinculo", { _uid: uid, _vinculo: vinculoId });
  if (r.error) throw new Error("Não consegui conferir sua permissão: " + r.error.message);
  if (r.data !== true) throw new Error("Esta ficha é de quem administra o cliente ou a unidade.");
}

export type PessoaFicha = {
  nascimento: string; celular: string; email: string; escolaridade: string;
  rg_numero: string; rg_orgao: string; rg_uf: string; rg_emissao: string; pis: string;
  ctps_digital: boolean; ctps_numero: string; ctps_serie: string;
  cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string;
  emergencia_nome: string; emergencia_parentesco: string; emergencia_telefone: string;
};
export const CAMPOS_PESSOA: (keyof PessoaFicha)[] = [
  "nascimento", "celular", "email", "escolaridade", "rg_numero", "rg_orgao", "rg_uf", "rg_emissao", "pis",
  "ctps_digital", "ctps_numero", "ctps_serie", "cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf",
  "emergencia_nome", "emergencia_parentesco", "emergencia_telefone",
];

export type DocFicha = { tipo: string; numero: string | null; uf: string | null; categoria: string | null; dataDocumento: string | null; resultado: string | null; medico: string | null; validade: string | null };
export type ContaFicha = { id: string; banco: string | null; agencia: string | null; conta: string | null; tipoConta: string | null; pixTipo: string | null; pixChave: string | null; principal: boolean };
/** Contrato de trabalho no Acordo e a comparação campo a campo com a ficha (0303/0305 — a mesma regra que abre os apontamentos). */
export type LinhaConferencia = {
  campo: string; rotulo: string; modo: "digitos" | "numero" | "data" | "texto";
  lido: string | null; esperado: string | null;
  estado: "confere" | "diverge" | "nao_lido" | "nao_encontrado" | "sem_ficha" | "sem_comparacao";
  origem: string | null; pagina: number | null;
};
export type ContratoTrabalho = {
  id: string; status: string; abertoEm: string; documentos: number; lidoEm: string | null; leitura: string | null;
  linhas: LinhaConferencia[];
};

export type Colaborador = {
  vinculoId: string; nome: string; cpf: string | null; matricula: number | null; cargo: string | null; unidade: string | null;
  tipoVinculo: string | null; situacao: string | null; desde: string | null; origem: string;
  pessoa: PessoaFicha; racaCor: string | null; racaCorRegistrada: boolean; veSensivel: boolean;
  aso: DocFicha | null; cref: DocFicha | null; exigeCref: boolean;
  contas: ContaFicha[]; anexos: { tipo: string; caminho: string }[]; fotoUrl: string | null;
  faltam: string[]; podeEditar: boolean;
  esocial: { status: string; recibo: string | null; enviadoEm: string | null };
  /** Contrato de trabalho no Acordo, ligado ao vínculo (0303). null = este tipo de vínculo não abre contrato. */
  contrato: ContratoTrabalho | null;
  /** Histórico de salário e de jornada (0305): nada se sobrescreve; a primeira linha é a da admissão. */
  remuneracoes: { id: string; desde: string; salario: number | null; valorHora: number | null; motivo: string | null; observacao: string | null }[];
  jornadas: { id: string; desde: string; cargaSemanalMin: number | null; escala: string | null; intervaloMin: number | null }[];
  login: { tem: boolean; acesso: string | null; acessoNome: string | null; convite: { enviadoEm: string; expiraEm: string } | null };
};

export const lerColaborador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ vinculoId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Colaborador> => {
    const sb = context.supabase as Qualquer;
    await podeVer(sb, context.userId, data.vinculoId);
    const db = await admin();
    const v = um(await db.from("m4_vinculos").select("*").eq("id", data.vinculoId).maybeSingle(), "o vínculo");
    if (!v) throw new Error("Vínculo não encontrado.");
    const [ent, uni, cargo, pes, sens, docs, contas, pend, pode, ehAdm, ehCont, conv] = await Promise.all([
      db.from("entidades_juridicas").select("nome, cpf").eq("id", v.parte_id).maybeSingle(),
      db.from("m4_unidades").select("nome").eq("id", v.contratante_unidade_id).maybeSingle(),
      v.cargo_trabalho_id ? db.from("m4_cargos_trabalho").select("nome, exige_cref, acesso").eq("id", v.cargo_trabalho_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
      db.from("m4_pessoas").select("*").eq("parte_id", v.parte_id).maybeSingle(),
      db.from("m4_pessoa_sensiveis").select("raca_cor").eq("parte_id", v.parte_id).eq("empresa_id", v.empresa_id).maybeSingle(),
      db.from("m4_pessoa_documentos").select("tipo, numero, uf, categoria, data_documento, resultado, medico, validade, arquivo, criado_em")
        .eq("parte_id", v.parte_id).eq("empresa_id", v.empresa_id).order("criado_em", { ascending: false }),
      db.from("m4_pessoa_contas_bancarias").select("id, banco_entidade_id, agencia, agencia_digito, conta, conta_digito, tipo_conta, pix_tipo, pix_chave, principal")
        .eq("parte_id", v.parte_id).eq("empresa_id", v.empresa_id).eq("ativo", true).order("principal", { ascending: false }).order("criado_em"),
      db.rpc("m4_pendencias_do_vinculo", { _vinculo: v.id }),
      sb.rpc("m4_pode_anexar", { _vinculo: v.id }),
      sb.rpc("m4_admin_cliente", { _uid: context.userId, _empresa: v.empresa_id }),
      sb.rpc("m4_contador_do_cliente", { _uid: context.userId, _empresa: v.empresa_id }),
      db.from("m4_cadastros").select("criado_em, expira_em").eq("vinculo_id", v.id).eq("status", "convite_enviado").maybeSingle(),
    ]);
    const p = um(pes, "a ficha da pessoa") ?? {};
    const c = um(cargo, "o cargo");
    const listaDocs = (um(docs, "os documentos") ?? []) as Qualquer[];
    const ultimo = (t: string): DocFicha | null => {
      const d = listaDocs.find((x) => x.tipo === t);
      return d ? { tipo: t, numero: d.numero, uf: d.uf, categoria: d.categoria, dataDocumento: d.data_documento, resultado: d.resultado, medico: d.medico, validade: d.validade } : null;
    };
    const listaContas = (um(contas, "as contas") ?? []) as Qualquer[];
    const idsBanco = [...new Set(listaContas.map((x) => x.banco_entidade_id).filter(Boolean))];
    const bancos = idsBanco.length ? (um(await db.from("entidades_juridicas").select("id, nome").in("id", idsBanco), "os bancos") ?? []) : [];
    const veSensivel = um(ehAdm, "a permissão") === true || um(ehCont, "a permissão") === true;
    const s = um(sens, "a raça/cor");
    const pessoa = Object.fromEntries(CAMPOS_PESSOA.map((k) => [k, k === "ctps_digital" ? p[k] === true : p[k] == null ? "" : String(p[k])])) as PessoaFicha;
    const anexos = listaDocs.filter((d) => d.arquivo).map((d) => ({ tipo: d.tipo as string, caminho: d.arquivo as string }));
    let fotoUrl: string | null = null;
    if (p.foto_path) {
      const u = await db.storage.from(BALDE).createSignedUrl(p.foto_path, 600);
      fotoUrl = u.data?.signedUrl ?? null;
    }
    let acessoNome: string | null = null;
    if (c?.acesso) acessoNome = (await db.from("m4_cargos").select("nome").eq("key", c.acesso).maybeSingle()).data?.nome ?? c.acesso;
    const cv = um(conv, "o convite");
    const e = um(ent, "a pessoa") ?? {};
    const ct = await db.from("legal_contratos").select("id, status, created_at, extracao_status, extracao_fim").eq("vinculo_id", v.id).neq("status", "arquivado").maybeSingle();
    if (ct.error) throw new Error(`Não consegui ler o contrato no Acordo: ${ct.error.message}`);
    let contrato: ContratoTrabalho | null = null;
    if (ct.data) {
      const [nDocs, comp] = await Promise.all([
        db.from("legal_documentos").select("id", { count: "exact", head: true }).eq("contrato_id", ct.data.id),
        db.rpc("m4_comparar_contrato_trabalho", { _contrato: ct.data.id }),
      ]);
      if (nDocs.error) throw new Error(`Não consegui contar os documentos do contrato: ${nDocs.error.message}`);
      contrato = {
        id: ct.data.id, status: ct.data.status, abertoEm: ct.data.created_at, documentos: nDocs.count ?? 0,
        lidoEm: ct.data.extracao_status === "ok" ? ct.data.extracao_fim : null, leitura: ct.data.extracao_status ?? null,
        linhas: ((um(comp, "a conferência do contrato") ?? []) as LinhaConferencia[]),
      };
    }
    const [rem, jor] = await Promise.all([
      db.from("m4_vinculo_remuneracoes").select("id, desde, salario, valor_hora, motivo, observacao").eq("vinculo_id", v.id).order("desde").order("criado_em"),
      db.from("m4_vinculo_jornadas").select("id, desde, carga_semanal_min, escala, intervalo_min").eq("vinculo_id", v.id).order("desde").order("criado_em"),
    ]);
    const remuneracoes = ((um(rem, "o histórico de salário") ?? []) as Qualquer[]).map((r) => ({
      id: r.id, desde: r.desde, salario: r.salario == null ? null : Number(r.salario), valorHora: r.valor_hora == null ? null : Number(r.valor_hora),
      motivo: r.motivo ?? null, observacao: r.observacao ?? null,
    }));
    const jornadas = ((um(jor, "o histórico de jornada") ?? []) as Qualquer[]).map((j) => ({
      id: j.id, desde: j.desde, cargaSemanalMin: j.carga_semanal_min ?? null, escala: j.escala ?? null, intervaloMin: j.intervalo_min ?? null,
    }));
    return {
      vinculoId: v.id, nome: e.nome ?? "—", cpf: e.cpf ?? null, matricula: v.matricula, cargo: c?.nome ?? null,
      unidade: um(uni, "a unidade")?.nome ?? null, tipoVinculo: v.tipo_vinculo, situacao: v.situacao, desde: v.desde, origem: v.origem,
      pessoa, racaCor: veSensivel ? (s?.raca_cor ?? null) : null, racaCorRegistrada: !!s, veSensivel,
      aso: ultimo("aso_admissional"), cref: ultimo("cref"), exigeCref: c?.exige_cref === true,
      contas: listaContas.map((x) => ({
        id: x.id, banco: bancos.find((b: Qualquer) => b.id === x.banco_entidade_id)?.nome ?? null,
        agencia: x.agencia ? `${x.agencia}${x.agencia_digito ? "-" + x.agencia_digito : ""}` : null,
        conta: x.conta ? `${x.conta}${x.conta_digito ? "-" + x.conta_digito : ""}` : null,
        tipoConta: x.tipo_conta, pixTipo: x.pix_tipo, pixChave: x.pix_chave, principal: x.principal === true,
      })),
      anexos, fotoUrl, faltam: (um(pend, "o que falta") ?? []) as string[], podeEditar: um(pode, "a permissão") === true,
      contrato,
      remuneracoes,
      jornadas,
      esocial: { status: v.esocial_status ?? "pendente", recibo: v.esocial_recibo ?? null, enviadoEm: v.esocial_enviado_em ?? null },
      login: { tem: !!v.user_id, acesso: c?.acesso ?? null, acessoNome, convite: cv ? { enviadoEm: cv.criado_em, expiraEm: cv.expira_em } : null },
    };
  });

const texto = z.string().max(200);
const ENTRADA = z.object({
  vinculoId: z.string().uuid(),
  pessoa: z.record(z.string(), z.union([texto, z.boolean()])).optional(),
  racaCor: z.enum(RACAS_COR.map((r) => r.valor) as [string, ...string[]]).optional(),
  novaConta: z.object({
    banco_entidade_id: z.string().uuid(), agencia: texto, agencia_digito: texto, conta: texto, conta_digito: texto,
    tipo_conta: z.enum(TIPOS_CONTA.map((t) => t.valor) as [string, ...string[]]),
  }).optional(),
  novasChavesPix: z.array(z.object({ pix_tipo: z.enum(TIPOS_PIX.map((t) => t.valor) as [string, ...string[]]), pix_chave: texto })).max(5).optional(),
  desativarContas: z.array(z.string().uuid()).max(20).optional(),
  documentos: z.array(z.object({
    tipo: z.enum(["aso_admissional", "cref"]), numero: texto.optional(), uf: texto.optional(), categoria: texto.optional(),
    data_documento: texto.optional(), resultado: z.enum(["apto", "inapto"]).optional(), medico: texto.optional(), validade: texto.optional(),
  })).max(2).optional(),
});

export const salvarColaborador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ENTRADA.parse(d))
  .handler(async ({ data, context }) => {
    const p = data.pessoa ? Object.fromEntries(Object.entries(data.pessoa).filter(([k]) => (CAMPOS_PESSOA as string[]).includes(k))) : {};
    const r = await (context.supabase as Qualquer).rpc("m4_completar_cadastro", {
      _vinculo: data.vinculoId,
      _d: {
        pessoa: p, raca_cor: data.racaCor ?? null, nova_conta: data.novaConta ?? null,
        novas_chaves_pix: data.novasChavesPix ?? [], desativar_contas: data.desativarContas ?? [], documentos: data.documentos ?? [],
      },
    });
    if (r.error) throw new Error(r.error.message);
    return r.data as { faltam: string[]; situacao: string };
  });

export const abrirAnexo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ vinculoId: z.string().uuid(), caminho: z.string().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    await podeVer(context.supabase as Qualquer, context.userId, data.vinculoId);
    const db = await admin();
    const v = um(await db.from("m4_vinculos").select("empresa_id, parte_id").eq("id", data.vinculoId).maybeSingle(), "o vínculo");
    if (!v || !data.caminho.startsWith(`${v.empresa_id}/${v.parte_id}/`) || data.caminho.includes("..")) throw new Error("Este arquivo não é desta pessoa.");
    const u = await db.storage.from(BALDE).createSignedUrl(data.caminho, 600);
    if (u.error || !u.data?.signedUrl) throw new Error(u.error?.message ?? "Não consegui abrir o arquivo.");
    return { url: u.data.signedUrl as string };
  });
