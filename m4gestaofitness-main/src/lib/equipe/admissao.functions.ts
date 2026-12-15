import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CargoAdmissao, EstiloUnidade, Exigido, MarcaCracha, OpcoesAdmissao, UnidadeAdmissao } from "@/lib/equipe/admissao";
import type { FormaPagamento } from "@/lib/equipe/cargos";

/**
 * M4 Equipe › Nova admissão. Quem pode: o gerente da unidade ou quem administra o cliente (D-56) — o banco decide
 * (`m4_unidades_que_admito` / `m4_pode_admitir`, migration 0267). A gravação é `m4_admitir`, chamada COM a sessão
 * da pessoa (auth.uid() no banco), numa transação só.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

export const opcoesAdmissao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ empresaId: z.string().max(80).nullish() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<OpcoesAdmissao> => {
    const r = await (context.supabase as Qualquer).rpc("m4_unidades_que_admito");
    if (r.error) throw new Error("Não consegui conferir em quais unidades você pode admitir: " + r.error.message);
    const ids = ((r.data ?? []) as unknown[]).map(String);
    const vazio: OpcoesAdmissao = { clientes: [], empresaId: null, unidades: [], cargos: [], exigidos: [] };
    if (!ids.length) return vazio;
    const sb = await admin();
    const un = await sb.from("m4_unidades").select("id, nome, empresa_id, entidade_id, razao_social, ordem, marca_id").in("id", ids).order("ordem");
    if (un.error) throw new Error("Não consegui ler as unidades: " + un.error.message);
    const todas = (un.data ?? []) as Qualquer[];
    const empresas = [...new Set(todas.map((u) => u.empresa_id as string))];
    const emp = await sb.from("m4_empresas").select("id, nome").in("id", empresas).order("nome");
    if (emp.error) throw new Error("Não consegui ler os clientes: " + emp.error.message);
    const clientes = ((emp.data ?? []) as Qualquer[]).map((e) => ({ id: e.id as string, nome: e.nome as string }));
    const empresaId =
      (data.empresaId && clientes.some((c) => c.id === data.empresaId) ? data.empresaId : null) ??
      clientes.find((c) => c.id !== "m4")?.id ??
      clientes[0]?.id ??
      null;
    if (!empresaId) return vazio;

    const [cg, ex] = await Promise.all([
      sb.from("m4_cargos_trabalho").select("id, empresa_id, nome, salario_referencia, forma_pagamento, exige_cref").eq("empresa_id", empresaId).eq("ativo", true).order("nome"),
      sb.from("m4_documentos_exigidos").select("tipo, tipos_vinculo, so_se_cargo_exige_cref, empresa_id").eq("obrigatorio", true).or(`empresa_id.is.null,empresa_id.eq.${empresaId}`),
    ]);
    if (cg.error) throw new Error("Não consegui ler os cargos: " + cg.error.message);
    if (ex.error) throw new Error("Não consegui ler os documentos exigidos: " + ex.error.message);

    const doCliente = todas.filter((u) => u.empresa_id === empresaId);
    const marcaIds = [...new Set(doCliente.map((u) => u.marca_id as string | null).filter((x): x is string => !!x))];
    const marcas = new Map<string, MarcaCracha>();
    if (marcaIds.length) {
      const mf = await sb.from("m4_marca_fichas").select("id, nome, cor, logo_escuro, fonte, estilo_unidade").in("id", marcaIds);
      if (mf.error) throw new Error("Não consegui ler as marcas: " + mf.error.message);
      for (const m of (mf.data ?? []) as Qualquer[]) {
        marcas.set(m.id, { nome: m.nome, cor: m.cor ?? null, logoEscuro: m.logo_escuro ?? null, fonte: m.fonte ?? null, estiloUnidade: (m.estilo_unidade ?? "tarja") as EstiloUnidade });
      }
    }
    // O nome da empresa contratante mora no cadastro único de empresas (entidades_juridicas), não na unidade.
    const entIds = [...new Set(doCliente.map((u) => u.entidade_id as string | null).filter((x): x is string => !!x))];
    const razao = new Map<string, string>();
    if (entIds.length) {
      const en = await sb.from("entidades_juridicas").select("id, razao_social, nome").in("id", entIds);
      if (en.error) throw new Error("Não consegui ler as empresas das unidades: " + en.error.message);
      for (const e of (en.data ?? []) as Qualquer[]) razao.set(e.id, (e.razao_social ?? e.nome ?? "") as string);
    }
    const unidades: UnidadeAdmissao[] = doCliente.map((u) => ({
      id: u.id,
      nome: u.nome,
      empresaId: u.empresa_id,
      contratante: u.entidade_id ? (razao.get(u.entidade_id) || u.razao_social || "Empresa da unidade") : null,
      marca: u.marca_id ? (marcas.get(u.marca_id) ?? null) : null,
    }));
    const cargos: CargoAdmissao[] = ((cg.data ?? []) as Qualquer[]).map((c) => ({
      id: c.id,
      empresaId: c.empresa_id,
      nome: c.nome,
      salarioReferencia: c.salario_referencia === null ? null : Number(c.salario_referencia),
      formaPagamento: c.forma_pagamento as FormaPagamento,
      exigeCref: c.exige_cref === true,
    }));
    const exigidos: Exigido[] = ((ex.data ?? []) as Qualquer[]).map((e) => ({
      tipo: e.tipo,
      tiposVinculo: e.tipos_vinculo,
      soSeCargoExigeCref: e.so_se_cargo_exige_cref === true,
    }));
    return { clientes, empresaId, unidades, cargos, exigidos };
  });

const Data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const Doc = z.object({
  tipo: z.enum(["aso_admissional", "cref"]),
  numero: z.string().max(40).nullable(),
  uf: z.string().max(2).nullable(),
  categoria: z.string().max(10).nullable(),
  data_documento: Data,
  resultado: z.enum(["apto", "inapto"]).nullable(),
  medico: z.string().max(120).nullable(),
  validade: Data,
});
const Pacote = z.object({
  unidade_id: z.string().uuid(),
  cargo_trabalho_id: z.string().uuid(),
  tipo_vinculo: z.enum(["clt", "pj", "mei", "estagio", "jovem_aprendiz", "autonomo", "terceirizado"]),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  experiencia_ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  matricula: z.string().regex(/^[1-9]\d{0,8}$/).nullable(),
  origem: z.enum(["admissao", "cadastro_existente"]),
  cpf: z.string().regex(/^\d{11}$/),
  nome: z.string().min(3).max(160),
  nascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  raca_cor: z.enum(["branca", "preta", "parda", "amarela", "indigena", "nao_informado"]).nullable(),
  celular: z.string().max(20).nullable(),
  email: z.string().max(160).nullable(),
  rg_numero: z.string().max(30).nullable(),
  rg_orgao: z.string().max(30).nullable(),
  rg_uf: z.string().max(2).nullable(),
  pis: z.string().max(11).nullable(),
  salario: z.number().positive().nullable(),
  valor_hora: z.number().positive().nullable(),
  escala: z.enum(["5x2", "6x1", "12x36", "outra", "sem_jornada_fixa"]).nullable(),
  carga_semanal_min: z.number().int().min(0).max(4400).nullable(),
  intervalo_min: z.number().int().min(0).max(240).nullable(),
  vale_transporte: z.boolean(),
  vt_valor_mes: z.number().nonnegative().nullable(),
  rg_emissao: Data,
  ctps_digital: z.boolean(),
  ctps_numero: z.string().max(20).nullable(),
  ctps_serie: z.string().max(10).nullable(),
  cep: z.string().regex(/^\d{8}$/).nullable(),
  logradouro: z.string().max(160).nullable(),
  numero: z.string().max(20).nullable(),
  complemento: z.string().max(80).nullable(),
  bairro: z.string().max(80).nullable(),
  cidade: z.string().max(80).nullable(),
  uf: z.string().max(2).nullable(),
  conta_bancaria: z
    .object({
      banco_entidade_id: z.string().uuid().nullable(),
      agencia: z.string().max(10).nullable(),
      agencia_digito: z.string().max(2).nullable(),
      conta: z.string().max(20).nullable(),
      conta_digito: z.string().max(2).nullable(),
      tipo_conta: z.enum(["corrente", "poupanca", "salario", "pagamento"]).nullable(),
    })
    .nullable(),
  chaves_pix: z
    .array(z.object({ pix_tipo: z.enum(["cpf", "cnpj", "email", "celular", "aleatoria"]).nullable(), pix_chave: z.string().min(1).max(140) }))
    .max(5),
  documentos: z.array(Doc).max(4),
});

export type ResultadoAdmissao = { vinculoId: string; matricula: number | null; situacao: string; faltam: string[]; avisos: string[]; pessoaNova: boolean };

export const admitir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Pacote.parse(d))
  .handler(async ({ data, context }): Promise<ResultadoAdmissao> => {
    const r = await (context.supabase as Qualquer).rpc("m4_admitir", { _d: data });
    if (r.error) throw new Error(r.error.message);
    const x = (r.data ?? {}) as Qualquer;
    return { vinculoId: x.vinculo_id, matricula: x.matricula ?? null, situacao: x.situacao, faltam: x.faltam ?? [], avisos: x.avisos ?? [], pessoaNova: x.pessoa_nova === true };
  });
