import { createServerFn } from "@tanstack/react-start";
import { erroFaixas } from "./horario";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { REDES_SOCIAIS, cnpjValido, idDaMarca, normalizarRede, type DadosUnidades, type MarcaFicha, type RedeSocial, type UnidadeFicha } from "@/lib/m4/unidades";

/**
 * Configurações › Unidades e Marcas. Só quem administra o M4 lê e escreve: as
 * tabelas da 0188 têm RLS só-admin, e a escrita vai pela chave do servidor
 * depois de conferir `has_role admin`. Nada se apaga: contrato e sistema novos
 * são linhas novas (histórico); conta sai com `ativa = false`.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

/** Conferência por cliente (acessoCliente.server: o dono do registro, não o admin global). */
const acesso = () => import("@/lib/m4/acessoCliente.server");

const num = (v: Qualquer) => (v == null ? null : Number(v));

export const listarUnidades = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DadosUnidades> => {
    // Só os clientes que a pessoa administra: as unidades e marcas deles, e o que pende das unidades deles.
    const meus = await (await acesso()).exigirAlgumCliente(context.supabase);
    const sb = await admin();
    const uni = await sb.from("m4_unidades").select("*").in("empresa_id", meus).order("nome");
    if (uni.error) throw new Error("Não consegui ler as unidades: " + uni.error.message);
    // Lista vazia em `.in()` não filtra bem no PostgREST: sem unidade, um id que não existe.
    const uids: string[] = (uni.data ?? []).map((u: Qualquer) => u.id);
    const porUnidade = uids.length ? uids : ["00000000-0000-0000-0000-000000000000"];
    const [emp, con, sis, cta, agr, mar, ent, bco, bct, cag, cpl, hv, red] = await Promise.all([
      sb.from("m4_empresas").select("id, nome, tipo").in("id", meus),
      sb.from("m4_unidade_contratos").select("*").in("unidade_id", porUnidade),
      sb.from("m4_unidade_sistemas").select("*").in("unidade_id", porUnidade),
      sb.from("m4_unidade_contas").select("*").eq("ativa", true).in("unidade_id", porUnidade),
      sb.from("m4_unidade_agregadores").select("*").in("unidade_id", porUnidade),
      // A marca mudou de lugar (0262): o contrato cliente × marca é m4_franquias; a ficha comum, m4_marca_fichas.
      // Royalties e fundo de m4_franquias estão aposentados: moram no contrato de cada academia (m4_unidade_contratos).
      sb.from("m4_franquias").select("empresa_id, marca_id, relacao").in("empresa_id", meus),
      sb.from("entidades_juridicas").select("id, razao_social, cnpj"),
      sb.from("banco_conexoes").select("id, entidade_id, banco, certificado_valido_ate, ultima_sync_em, ativa").eq("ativa", true),
      sb.from("banco_contas").select("conexao_id, agencia, numero, apelido").eq("ativa", true),
      sb.from("m4_agregadores").select("key, nome, site, logo").order("ordem"),
      sb.from("m4_agregador_planos").select("agregador, nome").order("ordem"),
      sb.from("m4_unidade_horario_versoes").select("id, unidade_id, desde, criado_em, situacao").in("unidade_id", porUnidade),
      sb.from("m4_unidade_redes").select("unidade_id, rede, usuario").in("unidade_id", porUnidade),
    ]);
    const vids: string[] = (hv.data ?? []).map((v: Qualquer) => v.id);
    const hf = await sb.from("m4_unidade_horarios").select("versao_id, dia, abre, fecha").in("versao_id", vids.length ? vids : ["00000000-0000-0000-0000-000000000000"]);
    const falha = [emp, con, sis, cta, agr, mar, ent, bco, bct, cag, cpl, hv, hf, red].find((r) => r.error);
    if (falha) throw new Error("Não consegui ler as unidades: " + falha.error.message);
    // As fichas de marca que a pessoa vê: as das franquias dos clientes dela, as das unidades deles e — para quem
    // administra a plataforma — as que ainda não têm franquia nenhuma (marca recém-criada, à espera da 1ª academia).
    const franquias = (mar.data ?? []) as Qualquer[];
    const daPlataforma = meus.includes("m4");
    const idsFicha = [...new Set([...franquias.map((f) => f.marca_id as string), ...(uni.data ?? []).map((u: Qualquer) => u.marca_id as string | null)].filter((x): x is string => !!x))];
    const [fic, todasFq] = await Promise.all([
      daPlataforma
        ? sb.from("m4_marca_fichas").select("*").order("nome")
        : sb.from("m4_marca_fichas").select("*").in("id", idsFicha.length ? idsFicha : ["__nenhuma_marca__"]).order("nome"),
      daPlataforma ? sb.from("m4_franquias").select("marca_id") : Promise.resolve({ data: [], error: null }),
    ]);
    if (fic.error || todasFq.error) throw new Error("Não consegui ler as marcas: " + (fic.error ?? todasFq.error).message);
    const comFranquia = new Set(((todasFq.data ?? []) as Qualquer[]).map((f) => f.marca_id as string));
    const fichas = ((fic.data ?? []) as Qualquer[]).filter((f) => idsFicha.includes(f.id) || (daPlataforma && !comFranquia.has(f.id)));
    const nomeEmp = (id: string) => (emp.data ?? []).find((e: Qualquer) => e.id === id)?.nome ?? id;

    const unidades: UnidadeFicha[] = (uni.data ?? []).map((u: Qualquer) => ({
      id: u.id,
      empresaId: u.empresa_id,
      empresaNome: nomeEmp(u.empresa_id),
      marcaId: u.marca_id ?? null,
      entidade: (() => {
        const e = (ent.data ?? []).find((x: Qualquer) => x.id === u.entidade_id);
        if (!e) return null;
        return {
          razaoSocial: e.razao_social,
          cnpj: e.cnpj,
          conexoes: (bco.data ?? [])
            .filter((b: Qualquer) => b.entidade_id === e.id)
            .map((b: Qualquer) => ({
              banco: b.banco,
              certificadoValidoAte: b.certificado_valido_ate,
              ultimaSync: b.ultima_sync_em,
              contas: (bct.data ?? []).filter((x: Qualquer) => x.conexao_id === b.id).map((x: Qualquer) => ({ agencia: x.agencia, numero: x.numero, apelido: x.apelido })),
            })),
        };
      })(),
      nome: u.nome,
      slug: u.slug,
      modelo: u.modelo,
      situacao: u.situacao,
      inauguradaEm: u.inaugurada_em,
      cnpj: u.cnpj,
      razaoSocial: u.razao_social,
      nomeFantasia: u.nome_fantasia,
      inscricaoEstadual: u.inscricao_estadual,
      inscricaoMunicipal: u.inscricao_municipal,
      regimeTributario: u.regime_tributario,
      certificadoValidade: u.certificado_validade,
      cep: u.cep,
      logradouro: u.logradouro,
      numero: u.numero,
      complemento: u.complemento,
      bairro: u.bairro,
      cidade: u.cidade,
      uf: u.uf,
      horario: u.horario,
      modulos: u.modulos ?? [],
      contratos: (con.data ?? [])
        .filter((c: Qualquer) => c.unidade_id === u.id)
        .map((c: Qualquer) => ({
          id: c.id,
          inicio: c.inicio,
          ate: c.ate,
          royaltiesTipo: c.royalties_tipo,
          royaltiesValor: num(c.royalties_valor),
          royaltiesDia: c.royalties_dia,
          fundoTipo: c.fundo_tipo,
          fundoValor: num(c.fundo_valor),
          fundoDia: c.fundo_dia,
          reajusteIndice: c.reajuste_indice,
          reajusteMes: c.reajuste_mes,
          criadoEm: c.criado_em,
        })),
      sistemas: (sis.data ?? [])
        .filter((s: Qualquer) => s.unidade_id === u.id)
        .map((s: Qualquer) => ({ id: s.id, sistema: s.sistema, desde: s.desde, filial: s.filial, criadoEm: s.criado_em })),
      contas: (cta.data ?? [])
        .filter((c: Qualquer) => c.unidade_id === u.id)
        .map((c: Qualquer) => ({ id: c.id, bancoCodigo: c.banco_codigo, agencia: c.agencia, conta: c.conta, pixTipo: c.pix_tipo, pix: c.pix, uso: c.uso, ativa: c.ativa })),
      agregadores: (agr.data ?? [])
        .filter((a: Qualquer) => a.unidade_id === u.id)
        .map((a: Qualquer) => ({ agregador: a.agregador, ativo: a.ativo, plano: a.plano, codigo: a.codigo, valorCheckin: num(a.valor_checkin), tetoCheckins: a.teto_checkins, primeiraVisitaGratis: a.primeira_visita_gratis ?? null })),
      horarios: (hv.data ?? [])
        .filter((v: Qualquer) => v.unidade_id === u.id)
        .map((v: Qualquer) => ({
          id: v.id,
          desde: v.desde,
          criadoEm: v.criado_em,
          situacao: v.situacao ?? "aprovada",
          faixas: (hf.data ?? [])
            .filter((f: Qualquer) => f.versao_id === v.id)
            .map((f: Qualquer) => ({ dia: f.dia, abre: String(f.abre).slice(0, 5), fecha: String(f.fecha).slice(0, 5) })),
        })),
      redes: Object.fromEntries(
        (red.data ?? []).filter((r: Qualquer) => r.unidade_id === u.id && r.usuario).map((r: Qualquer) => [r.rede, r.usuario]),
      ),
    }));

    // Um item por franquia (cliente × marca) e um por ficha que nenhum cliente meu franqueia ainda (empresaId null).
    const itemDaMarca = (m: Qualquer, q: Qualquer | null): MarcaFicha => ({
      empresaId: q?.empresa_id ?? null,
      marcaId: m.id,
      nome: m.nome,
      cor: m.cor,
      relacao: q?.relacao ?? null,
      razaoSocial: m.razao_social,
      cnpj: m.cnpj,
      site: m.site,
      contato: m.contato,
      sedeCep: m.sede_cep ?? null,
      sedeLogradouro: m.sede_logradouro ?? null,
      sedeNumero: m.sede_numero ?? null,
      sedeComplemento: m.sede_complemento ?? null,
      sedeBairro: m.sede_bairro ?? null,
      sedeCidade: m.sede_cidade ?? null,
      sedeUf: m.sede_uf ?? null,
      matrizRazaoSocial: m.matriz_razao_social ?? null,
      matrizCnpj: m.matriz_cnpj ?? null,
      contatoNome: m.contato_nome ?? null,
      contatoEmail: m.contato_email ?? null,
      contatoTelefone: m.contato_telefone ?? null,
      padraoAConferir: m.padrao_a_conferir,
      slogan: m.slogan,
      simbolo: m.simbolo ?? null,
      manual: m.manual ?? null,
      temManualPdf: !!m.manual_arquivo,
      unidades: unidades.filter((u) => u.marcaId === m.id && (!q || u.empresaId === q.empresa_id)).length,
    });
    const marcas: MarcaFicha[] = [];
    for (const m of fichas) {
      const qs = franquias.filter((q) => q.marca_id === m.id);
      if (qs.length) for (const q of qs) marcas.push(itemDaMarca(m, q));
      else marcas.push(itemDaMarca(m, null));
    }
    const agregadores = (cag.data ?? []).map((a: Qualquer) => ({
      key: a.key,
      nome: a.nome,
      site: a.site,
      logo: a.logo,
      planos: (cpl.data ?? []).filter((p: Qualquer) => p.agregador === a.key).map((p: Qualquer) => p.nome as string),
    }));
    return { unidades, marcas, agregadores };
  });

const texto = z.string().trim().max(200).nullable().transform((v) => (v ? v : null));
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().or(z.literal("").transform(() => null));
const digitos = (n: number) => z.string().nullable().transform((v) => (v ? v.replace(/\D/g, "") : null)).refine((v) => v == null || v.length === n, `Precisa ter ${n} dígitos.`);

const CAMPOS = z.object({
  id: z.string().uuid(),
  nome: z.string().trim().min(2).max(80),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Endereço: só letras minúsculas, números e hífen.").nullable(),
  modelo: z.enum(["franquia", "marca_propria"]).nullable(),
  situacao: z.enum(["em_implantacao", "ativa", "encerrada"]),
  inauguradaEm: data,
  cnpj: digitos(14).refine((v) => v == null || cnpjValido(v), "CNPJ inválido."),
  razaoSocial: texto,
  nomeFantasia: texto,
  inscricaoEstadual: texto,
  inscricaoMunicipal: texto,
  regimeTributario: texto,
  certificadoValidade: data,
  cep: digitos(8),
  logradouro: texto,
  numero: texto,
  complemento: texto,
  bairro: texto,
  cidade: texto,
  uf: z.string().nullable().transform((v) => (v ? v.toUpperCase() : null)).refine((v) => v == null || /^[A-Z]{2}$/.test(v), "UF com 2 letras."),
  horario: texto,
  modulos: z.array(z.string()).max(10),
});

export const salvarUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CAMPOS.parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.id);
    const sb = await admin();
    // Academia com imóvel principal (0211): o endereço é gravado pela ficha do imóvel, não por aqui — senão um
    // formulário aberto antes da troca devolveria o endereço velho.
    const pri = await sb.from("m4_unidade_imoveis").select("id", { count: "exact", head: true }).eq("unidade_id", d.id).eq("mesmo_endereco_da_unidade", true).eq("situacao", "ativo");
    if (pri.error) throw new Error("Não consegui conferir o imóvel principal: " + pri.error.message);
    const endereco = (pri.count ?? 0) > 0 ? {} : { cep: d.cep, logradouro: d.logradouro, numero: d.numero, complemento: d.complemento, bairro: d.bairro, cidade: d.cidade, uf: d.uf };
    const { error } = await sb
      .from("m4_unidades")
      .update({
        nome: d.nome,
        slug: d.slug,
        modelo: d.modelo,
        situacao: d.situacao,
        inaugurada_em: d.inauguradaEm,
        cnpj: d.cnpj,
        razao_social: d.razaoSocial,
        nome_fantasia: d.nomeFantasia,
        inscricao_estadual: d.inscricaoEstadual,
        inscricao_municipal: d.inscricaoMunicipal,
        regime_tributario: d.regimeTributario,
        certificado_validade: d.certificadoValidade,
        ...endereco,
        horario: d.horario,
        modulos: d.modulos,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", d.id);
    if (error) throw new Error(error.code === "23505" ? "Já existe outra unidade com esse endereço." : error.message);
    return { ok: true as const };
  });

const tipoValor = z.enum(["fixo", "percentual"]).nullable();
const valor = z.number().min(0).max(10_000_000).nullable();
const dia = z.number().int().min(1).max(31).nullable();

/** Contrato novo (renovar = linha nova; o anterior fica no histórico). */
export const novoContrato = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        inicio: data,
        ate: data,
        royaltiesTipo: tipoValor,
        royaltiesValor: valor,
        royaltiesDia: dia,
        fundoTipo: tipoValor,
        fundoValor: valor,
        fundoDia: dia,
        reajusteIndice: texto,
        reajusteMes: z.number().int().min(1).max(12).nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const { error } = await (await admin()).from("m4_unidade_contratos").insert({
      unidade_id: d.unidadeId,
      inicio: d.inicio,
      ate: d.ate,
      royalties_tipo: d.royaltiesTipo,
      royalties_valor: d.royaltiesValor,
      royalties_dia: d.royaltiesDia,
      fundo_tipo: d.fundoTipo,
      fundo_valor: d.fundoValor,
      fundo_dia: d.fundoDia,
      reajuste_indice: d.reajusteIndice,
      reajuste_mes: d.reajusteMes,
      criado_por: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Troca de sistema: vale a partir de «desde», só nesta unidade. */
export const novoSistema = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ unidadeId: z.string().uuid(), sistema: z.string().trim().min(2).max(40), desde: data, filial: texto }).parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const { error } = await (await admin())
      .from("m4_unidade_sistemas")
      .insert({ unidade_id: d.unidadeId, sistema: d.sistema, desde: d.desde, filial: d.filial, criado_por: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Conta bancária: nova (sem id) ou ajuste; «tirar» só desativa. */
/** Contas da unidade: as cadastradas aqui (ativas) + as conexões do M4 Contas da empresa da unidade. */
async function contasDaUnidade(sb: Qualquer, unidadeId: string): Promise<number> {
  const [cta, uni] = await Promise.all([
    sb.from("m4_unidade_contas").select("id", { count: "exact", head: true }).eq("unidade_id", unidadeId).eq("ativa", true),
    sb.from("m4_unidades").select("entidade_id").eq("id", unidadeId).maybeSingle(),
  ]);
  if (cta.error || uni.error) throw new Error("Não consegui contar as contas da unidade: " + (cta.error ?? uni.error).message);
  let conexoes = 0;
  if (uni.data?.entidade_id) {
    const c = await sb.from("banco_conexoes").select("id", { count: "exact", head: true }).eq("entidade_id", uni.data.entidade_id).eq("ativa", true);
    if (c.error) throw new Error("Não consegui contar as contas do M4 Contas: " + c.error.message);
    conexoes = c.count ?? 0;
  }
  return (cta.count ?? 0) + conexoes;
}

export const salvarConta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        unidadeId: z.string().uuid(),
        bancoCodigo: z.string().regex(/^\d{3}$/).nullable(),
        agencia: texto,
        conta: texto,
        pixTipo: z.enum(["cnpj", "email", "celular", "aleatoria"]).nullable(),
        pix: texto,
        uso: texto,
        ativa: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const linha = { unidade_id: d.unidadeId, banco_codigo: d.bancoCodigo, agencia: d.agencia, conta: d.conta, pix_tipo: d.pixTipo, pix: d.pix, uso: d.uso, ativa: d.ativa };
    const sb = await admin();
    // Regra (Gustavo 10/12): a unidade nunca fica sem conta — trocar ou tirar uma só depois de adicionar outra.
    if (d.id) {
      const total = await contasDaUnidade(sb, d.unidadeId);
      if (total <= 1) throw new Error("Esta é a única conta da unidade. Adicione outra antes de trocar ou tirar esta.");
    }
    const { error } = d.id ? await sb.from("m4_unidade_contas").update(linha).eq("id", d.id).eq("unidade_id", d.unidadeId) : await sb.from("m4_unidade_contas").insert(linha);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Horário novo = versão nova (nada é apagado): vale a partir de `desde`; as escalas passadas usam a anterior. */
export const salvarHorario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        faixas: z.array(z.object({ dia: z.number().int().min(0).max(6), abre: z.string(), fecha: z.string() })).max(50),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const erro = erroFaixas(d.faixas);
    if (erro) throw new Error(erro);
    const sb = await admin();
    const { data: v, error } = await sb.from("m4_unidade_horario_versoes").insert({
        unidade_id: d.unidadeId,
        desde: d.desde,
        criado_por: context.userId,
        // quem administra a M4 aprova ao salvar; a proposta do gerente nasce «pendente» (0238)
        situacao: "aprovada",
        decidida_por: context.userId,
        decidida_em: new Date().toISOString(),
      }).select("id").single();
    if (error) throw new Error(error.message);
    if (d.faixas.length) {
      const r = await sb.from("m4_unidade_horarios").insert(d.faixas.map((f) => ({ versao_id: v.id, dia: f.dia, abre: f.abre, fecha: f.fecha })));
      if (r.error) throw new Error("A versão foi criada, mas as faixas não gravaram: " + r.error.message);
    }
    return { ok: true as const };
  });

/** O diretor decide a versão proposta (0238). Aprovada passa a valer a partir do `desde` dela. */
export const decidirHorario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ unidadeId: z.string().uuid(), versaoId: z.string().uuid(), aprovar: z.boolean(), motivo: texto }).parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const { data, error } = await (await admin())
      .from("m4_unidade_horario_versoes")
      .update({ situacao: d.aprovar ? "aprovada" : "recusada", decidida_por: context.userId, decidida_em: new Date().toISOString(), motivo: d.motivo })
      .eq("id", d.versaoId)
      .eq("unidade_id", d.unidadeId)
      .eq("situacao", "pendente")
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Essa proposta de horário já foi decidida ou não existe.");
    return { ok: true as const };
  });

export const salvarAgregador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        agregador: z.string().regex(/^[a-z0-9]+$/), // chave estrangeira para m4_agregadores (0196)
        ativo: z.boolean(),
        plano: texto,
        codigo: texto,
        valorCheckin: z.number().min(0).max(10_000).nullable(),
        tetoCheckins: z.number().int().min(0).max(1_000_000).nullable(),
        primeiraVisitaGratis: z.boolean().nullable().default(null),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const { error } = await (await admin()).from("m4_unidade_agregadores").upsert({
      unidade_id: d.unidadeId,
      agregador: d.agregador,
      ativo: d.ativo,
      plano: d.plano,
      codigo: d.codigo,
      valor_checkin: d.valorCheckin,
      teto_checkins: d.tetoCheckins,
      primeira_visita_gratis: d.primeiraVisitaGratis,
      atualizado_em: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/**
 * Redes sociais da unidade (0307). Grava todas de uma vez: rede vazia fica com `usuario` nulo (a linha não se
 * apaga). O site público e o crachá leem daqui — mudou aqui, muda lá.
 */
export const salvarRedes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        unidadeId: z.string().uuid(),
        redes: z.record(z.enum(REDES_SOCIAIS.map((r) => r.k) as [RedeSocial, ...RedeSocial[]]), z.string().max(300).nullable()),
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const agora = new Date().toISOString();
    const linhas = (Object.entries(d.redes) as [RedeSocial, string | null][]).map(([rede, v]) => ({
      unidade_id: d.unidadeId,
      rede,
      usuario: normalizarRede(rede, v),
      atualizado_em: agora,
    }));
    if (!linhas.length) return { ok: true as const };
    const { error } = await (await admin()).from("m4_unidade_redes").upsert(linhas);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/**
 * O que o SITE PÚBLICO lê da ficha (sem login): as redes de cada unidade ativa, pelo endereço no M4 (slug).
 * Só o que já é público por natureza (o @ da unidade). Falha → null, e o site fica com o que tem fixo
 * («não sei» ≠ «não tem», §3).
 */
export const redesPublicasDasUnidades = createServerFn({ method: "GET" }).handler(
  async (): Promise<Record<string, Partial<Record<RedeSocial, string>>> | null> => {
    try {
      const sb = await admin();
      const uni = await sb.from("m4_unidades").select("id, slug").eq("situacao", "ativa").not("slug", "is", null);
      if (uni.error) return null;
      const ids: string[] = (uni.data ?? []).map((u: Qualquer) => u.id);
      if (!ids.length) return {};
      const red = await sb.from("m4_unidade_redes").select("unidade_id, rede, usuario").in("unidade_id", ids);
      if (red.error) return null;
      const out: Record<string, Partial<Record<RedeSocial, string>>> = {};
      for (const u of uni.data as Qualquer[]) out[u.slug] = {};
      for (const r of red.data as Qualquer[]) {
        const slug = (uni.data as Qualquer[]).find((u) => u.id === r.unidade_id)?.slug;
        if (slug && r.usuario) out[slug][r.rede as RedeSocial] = r.usuario;
      }
      return out;
    } catch {
      return null;
    }
  },
);

/**
 * A ficha da marca e a franquia (0262). Ficha comum (cor, CNPJ, sede, manual…) só a plataforma edita (D-36);
 * a relação é da franquia — quem administra o cliente. Royalties e fundo de m4_franquias estão aposentados: moram no
 * contrato de cada academia (m4_unidade_contratos) e não se leem nem se gravam mais aqui. Enquanto marca e cliente forem a mesma
 * chave (o caso legado, Gaviões), grava em m4_marcas: o site no `main` ainda lê de lá, e o gatilho espelha.
 */
export const salvarMarca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        empresaId: z.string().min(1).max(40).nullable(),
        marcaId: z.string().regex(/^[a-z0-9_]+$/).max(40),
        cor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable(),
        relacao: z.enum(["franqueadora", "propria"]).nullable(),
        razaoSocial: texto,
        cnpj: digitos(14).refine((v) => v == null || cnpjValido(v), "CNPJ inválido."),
        site: texto,
        sedeCep: digitos(8),
        sedeLogradouro: texto,
        sedeNumero: texto,
        sedeComplemento: texto,
        sedeBairro: texto,
        sedeCidade: texto,
        sedeUf: z.string().trim().toUpperCase().nullable().transform((v) => (v ? v : null)).refine((v) => v == null || /^[A-Z]{2}$/.test(v), "UF com 2 letras."),
        matrizRazaoSocial: texto,
        matrizCnpj: digitos(14).refine((v) => v == null || cnpjValido(v), "CNPJ da matriz inválido."),
        contatoNome: texto,
        contatoEmail: z.string().trim().max(200).nullable().transform((v) => (v ? v : null)).refine((v) => v == null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido."),
        contatoTelefone: texto,
        padraoAConferir: z.boolean(),
        slogan: texto,
      })
      .parse(d),
  )
  .handler(async ({ data: d, context }) => {
    const a = await acesso();
    // Quem administra a plataforma edita a ficha comum (D-36); quem só administra o cliente grava só a RELAÇÃO da
    // franquia dele. As conferências antes de gravar qualquer coisa: nada fica pela metade por falta de permissão.
    const { data: ehAdmin, error: eAdm } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (eAdm) throw new Error("Não consegui conferir sua permissão: " + eAdm.message);
    const daPlataforma = ehAdmin === true;
    if (d.empresaId) await a.exigirAdminDoCliente(context.supabase, context.userId, d.empresaId);
    else if (!daPlataforma) throw new Error("Isto é de quem administra o M4.");
    if (d.empresaId && !d.relacao) throw new Error("Diga se a marca é de franqueadora ou própria.");
    const agora = new Date().toISOString();
    const sb = await admin();
    const legado = !!d.empresaId && d.marcaId === d.empresaId;

    if (!daPlataforma) {
      // Só a relação. Royalties e fundo NÃO se gravam em m4_franquias (moram no contrato de cada academia).
      if (legado) {
        // O site no `main` ainda lê m4_marcas; o gatilho m4_marcas_espelhar copia para a franquia.
        const r0 = await sb.from("m4_marcas").update({ relacao: d.relacao, atualizado_em: agora }).eq("empresa_id", d.empresaId);
        if (r0.error) throw new Error(r0.error.message);
      }
      const r = await sb
        .from("m4_franquias")
        .upsert({ empresa_id: d.empresaId, marca_id: d.marcaId, relacao: d.relacao, atualizado_em: agora }, { onConflict: "empresa_id,marca_id" });
      if (r.error) throw new Error(r.error.message);
      return { ok: true as const };
    }

    const ficha = {
      cor: d.cor,
      razao_social: d.razaoSocial,
      cnpj: d.cnpj,
      site: d.site,
      // `contato` (texto livre antigo) não é mais escrito: fica como estava (0202).
      sede_cep: d.sedeCep,
      sede_logradouro: d.sedeLogradouro,
      sede_numero: d.sedeNumero,
      sede_complemento: d.sedeComplemento,
      sede_bairro: d.sedeBairro,
      sede_cidade: d.sedeCidade,
      sede_uf: d.sedeUf,
      matriz_razao_social: d.matrizRazaoSocial,
      matriz_cnpj: d.matrizCnpj,
      contato_nome: d.contatoNome,
      contato_email: d.contatoEmail,
      contato_telefone: d.contatoTelefone,
      padrao_a_conferir: d.padraoAConferir,
      slogan: d.slogan,
      atualizado_em: agora,
    };
    if (legado) {
      // Caso legado: m4_marcas (o gatilho m4_marcas_espelhar copia para a ficha e a franquia). Sem royalties/fundo:
      // as colunas antigas ficam como estão.
      const { error } = await sb.from("m4_marcas").upsert({ empresa_id: d.empresaId, ...ficha, relacao: d.relacao });
      if (error) throw new Error(error.message);
      return { ok: true as const };
    }
    const r1 = await sb.from("m4_marca_fichas").update(ficha).eq("id", d.marcaId).select("id").maybeSingle();
    if (r1.error) throw new Error(r1.error.message);
    if (!r1.data) throw new Error("Marca não encontrada.");
    if (d.empresaId) {
      const r2 = await sb
        .from("m4_franquias")
        .upsert({ empresa_id: d.empresaId, marca_id: d.marcaId, relacao: d.relacao, atualizado_em: agora }, { onConflict: "empresa_id,marca_id" });
      if (r2.error) throw new Error(r2.error.message);
    }
    return { ok: true as const };
  });

const marcaIdSchema = z.string().regex(/^[a-z0-9_]+$/).max(40);

/** Envio do PDF do manual direto ao balde privado (o arquivo passa de 4,5 MB, não cabe numa função). */
export const prepararManualPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ marcaId: marcaIdSchema }).parse(d))
  .handler(async ({ data, context }) => {
    // O manual é da ficha comum da marca (D-36): só a plataforma.
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    const path = `${data.marcaId}/manual-${Date.now()}.pdf`;
    const { data: up, error } = await (await admin()).storage.from("marcas-manuais").createSignedUploadUrl(path);
    if (error || !up?.token) throw new Error(error?.message ?? "Não consegui preparar o envio.");
    return { path, token: up.token as string };
  });

export const registrarManualPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ marcaId: marcaIdSchema, path: z.string().regex(/^[a-z0-9_-]+\/manual-\d+\.pdf$/) }).parse(d))
  .handler(async ({ data, context }) => {
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    if (!data.path.startsWith(data.marcaId + "/")) throw new Error("Caminho de outra marca.");
    const sb = await admin();
    const agora = new Date().toISOString();
    // Legado: se a marca ainda tem linha em m4_marcas (marca = cliente), o site no `main` lê o manual de lá.
    const leg = await sb.from("m4_marcas").update({ manual_arquivo: data.path, atualizado_em: agora }).eq("empresa_id", data.marcaId);
    if (leg.error) throw new Error(leg.error.message);
    const r = await sb.from("m4_marca_fichas").update({ manual_arquivo: data.path, atualizado_em: agora }).eq("id", data.marcaId).select("id").maybeSingle();
    if (r.error) throw new Error(r.error.message);
    if (!r.data) throw new Error("Marca não encontrada.");
    return { ok: true as const };
  });

/** Abrir o PDF: a plataforma, ou quem administra um cliente com franquia ou academia nesta marca. */
export const abrirManualPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ marcaId: marcaIdSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: ehAdmin, error: ea } = await (context.supabase as Qualquer).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (ea) throw new Error("Não consegui conferir sua permissão: " + ea.message);
    if (ehAdmin !== true) {
      const meus = await (await acesso()).meusClientesAdmin(context.supabase);
      const alvo = meus.length ? meus : ["__nenhum_cliente__"];
      const [fq, un] = await Promise.all([
        db.from("m4_franquias").select("empresa_id", { count: "exact", head: true }).eq("marca_id", data.marcaId).in("empresa_id", alvo),
        db.from("m4_unidades").select("id", { count: "exact", head: true }).eq("marca_id", data.marcaId).in("empresa_id", alvo),
      ]);
      if (fq.error || un.error) throw new Error("Não consegui conferir sua permissão: " + (fq.error ?? un.error).message);
      if (!(fq.count ?? 0) && !(un.count ?? 0)) throw new Error("Isto é de quem administra esta marca.");
    }
    const { data: m, error } = await db.from("m4_marca_fichas").select("manual_arquivo").eq("id", data.marcaId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!m?.manual_arquivo) throw new Error("Esta marca ainda não tem o PDF do manual.");
    const { data: url, error: e2 } = await db.storage.from("marcas-manuais").createSignedUrl(m.manual_arquivo, 600);
    if (e2 || !url?.signedUrl) throw new Error(e2?.message ?? "Não consegui abrir o PDF.");
    return { url: url.signedUrl as string };
  });

/**
 * «Nova marca» (Configurações › Empresas e marcas). Desde a 0262 a marca é só a ficha comum (m4_marca_fichas):
 * não cria cliente. O cliente entra quando a primeira academia da marca é aberta (adminCreateUnit cria a
 * franquia, com a relação). A ficha (CNPJ, sede…) se completa abrindo a marca.
 */
export const criarMarca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ nome: z.string().trim().min(2, "Nome da marca com 2 letras ou mais.").max(60) }).parse(d))
  .handler(async ({ data: d, context }) => {
    // A ficha comum da marca é da plataforma (D-36).
    await (await acesso()).exigirAdminM4(context.supabase, context.userId);
    const id = idDaMarca(d.nome);
    if (id.length < 2) throw new Error("Use letras ou números no nome da marca.");
    const sb = await admin();
    // O endereço /<id>/ não pode colidir nem com outra marca nem com um cliente (o legado usa o id do cliente).
    const [fi, em] = await Promise.all([
      sb.from("m4_marca_fichas").select("id, nome").eq("id", id).maybeSingle(),
      sb.from("m4_empresas").select("id, nome").eq("id", id).maybeSingle(),
    ]);
    if (fi.error || em.error) throw new Error((fi.error ?? em.error).message);
    const ja = fi.data ?? em.data;
    if (ja) throw new Error(`Já existe «${ja.nome}» com o endereço /${id}.`);
    const { error } = await sb.from("m4_marca_fichas").insert({ id, nome: d.nome, padrao_a_conferir: true });
    if (error) throw new Error(error.code === "23505" ? `Já existe uma marca com o endereço /${id}.` : error.message);
    return { id };
  });
