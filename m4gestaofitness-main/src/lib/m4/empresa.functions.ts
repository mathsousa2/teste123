import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cnpjValido } from "@/lib/m4/unidades";

/**
 * Configurações › M4 Gestão Fitness › Empresa (0205, Gustavo 10/12/2026): «a M4 é empresa e não
 * unidade de academia». A ficha da M4 mora em `m4_empresas` (id 'm4'). Só quem administra o M4 lê e
 * escreve; a escrita vai pela chave do servidor depois de conferir `has_role admin`.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

export type EmpresaM4 = {
  nome: string;
  razaoSocial: string | null;
  nomeFantasia: string | null;
  cnpj: string | null;
  inscricaoEstadual: string | null;
  inscricaoMunicipal: string | null;
  regimeTributario: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  certificadoValidade: string | null;
};

/** O que ainda falta na ficha (o mesmo critério do selo «faltam» das unidades). */
export function faltandoEmpresa(e: EmpresaM4): string[] {
  const f: string[] = [];
  if (!e.razaoSocial || !e.cnpj) f.push("CNPJ e razão social");
  if (!e.logradouro || !e.cidade) f.push("endereço");
  if (!e.regimeTributario) f.push("regime tributário");
  return f;
}

export const lerEmpresaM4 = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EmpresaM4> => {
    await (await acesso()).exigirAdminDoCliente(context.supabase, context.userId, "m4");
    const { data: e, error } = await (await admin()).from("m4_empresas").select("*").eq("id", "m4").single();
    if (error) throw new Error(error.message);
    return {
      nome: e.nome,
      razaoSocial: e.razao_social,
      nomeFantasia: e.nome_fantasia,
      cnpj: e.cnpj,
      inscricaoEstadual: e.inscricao_estadual,
      inscricaoMunicipal: e.inscricao_municipal,
      regimeTributario: e.regime_tributario,
      cep: e.cep,
      logradouro: e.logradouro,
      numero: e.numero,
      complemento: e.complemento,
      bairro: e.bairro,
      cidade: e.cidade,
      uf: e.uf,
      certificadoValidade: e.certificado_validade,
    };
  });

const texto = z.string().trim().max(200).nullable().transform((v) => (v ? v : null));
const digitos = (n: number) =>
  z.string().nullable().transform((v) => (v ? v.replace(/\D/g, "") : null)).refine((v) => v == null || v.length === n, `Precisa ter ${n} dígitos.`);

export const salvarEmpresaM4 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        razaoSocial: texto,
        nomeFantasia: texto,
        cnpj: digitos(14).refine((v) => v == null || cnpjValido(v), "CNPJ inválido."),
        inscricaoEstadual: texto,
        inscricaoMunicipal: texto,
        regimeTributario: z.enum(["Simples Nacional", "Lucro Presumido", "Lucro Real"]).nullable(),
        cep: digitos(8),
        logradouro: texto,
        numero: texto,
        complemento: texto,
        bairro: texto,
        cidade: texto,
        uf: z.string().trim().toUpperCase().nullable().transform((v) => (v ? v : null)).refine((v) => v == null || /^[A-Z]{2}$/.test(v), "UF com 2 letras."),
        certificadoValidade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDoCliente(context.supabase, context.userId, "m4");
    const { error } = await (await admin())
      .from("m4_empresas")
      .update({
        razao_social: d.razaoSocial,
        nome_fantasia: d.nomeFantasia,
        cnpj: d.cnpj,
        inscricao_estadual: d.inscricaoEstadual,
        inscricao_municipal: d.inscricaoMunicipal,
        regime_tributario: d.regimeTributario,
        cep: d.cep,
        logradouro: d.logradouro,
        numero: d.numero,
        complemento: d.complemento,
        bairro: d.bairro,
        cidade: d.cidade,
        uf: d.uf,
        certificado_validade: d.certificadoValidade,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", "m4");
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
