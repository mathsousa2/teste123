import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { decidirSincronia, propostasDoAcordo, type CampoDoAcordo, type OrigemGravada } from "@/lib/m4/imovelDoAcordo";
import { COLUNA_DO_CAMPO as COLUNA, formatarSqlIptu, nomeDoImovel, nomeDoRegime, nomeDoStatus, situacaoDoStatus, type ImovelFicha, type OrigemCampo } from "@/lib/m4/imoveis";
import type { ImovelOcupacao } from "@/lib/finance/ocupacao";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

/**
 * Imóveis da unidade (0207, ficha 0211). Cadastro só por quem administra o M4 (Configurações › Unidades);
 * o Contas lê a lista para escolher o imóvel de uma locação ou de um IPTU. Nada se apaga: imóvel que sai fica
 * `encerrado`. O endereço do imóvel PRINCIPAL mora em `m4_unidades` (site, apontamentos e Estudo de ponto leem de
 * lá) e é gravado por aqui.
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
const END = ["cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf"] as const;

function origensDe(o: Qualquer): Record<string, OrigemCampo> {
  const r: Record<string, OrigemCampo> = {};
  for (const [k, v] of Object.entries((o ?? {}) as Record<string, Qualquer>)) {
    if (v && (v.fonte === "lido" || v.fonte === "conferido" || v.fonte === "digitado"))
      r[k] = { fonte: v.fonte, contratoId: v.contrato_id ?? undefined, documento: v.documento ?? undefined };
  }
  return r;
}

function paraFicha(i: Qualquer, unidade: Qualquer, extras: Qualquer[], contratos: Qualquer[], pedidos: Qualquer[]): ImovelFicha {
  const fonte = i.mesmo_endereco_da_unidade ? (unidade ?? {}) : i;
  return {
    id: i.id,
    unidadeId: i.unidade_id,
    nome: i.nome,
    uso: i.uso,
    complementoNome: i.complemento_nome,
    principal: i.mesmo_endereco_da_unidade,
    regime: i.regime,
    status: i.status,
    proprietario: i.proprietario,
    matricula: i.matricula,
    cartorio: i.cartorio,
    iptuSql: i.iptu_sql,
    areaTerrenoM2: num(i.area_terreno_m2),
    areaConstruidaM2: num(i.area_construida_m2),
    areaUtilM2: num(i.area_util_m2),
    vagas: num(i.vagas),
    cep: fonte.cep ?? null,
    logradouro: fonte.logradouro ?? null,
    numero: fonte.numero ?? null,
    complemento: fonte.complemento ?? null,
    bairro: fonte.bairro ?? null,
    cidade: fonte.cidade ?? null,
    uf: fonte.uf ?? null,
    situacao: i.situacao,
    origens: origensDe(i.origens),
    contas: extras
      .filter((e) => e.imovel_id === i.id)
      .map((e) => ({ id: e.id, kind: e.kind, ano: Number((e.meta as Qualquer)?.ano ?? e.start_year) }))
      .sort((a, b) => b.ano - a.ano),
    acordo: contratos.filter((c) => c.imovel_id === i.id).map((c) => c.subcategoria as string),
    pedidos: pedidos.filter((p) => p.imovel_id === i.id).map((p) => ({ subcategoria: p.subcategoria, pedidoEm: p.pedido_em })),
  };
}

const ROTULO_COLUNA: Record<string, string> = {
  proprietario: "Proprietário",
  matricula: "Matrícula",
  cartorio: "Cartório",
  iptu_sql: "Inscrição do IPTU",
  area_construida_m2: "Área construída",
  area_terreno_m2: "Área do terreno",
  numero: "Número do endereço",
  bairro: "Bairro",
  cep: "CEP",
};
const NUMERICAS = new Set(["area_construida_m2", "area_terreno_m2"]);

/**
 * Decisão A (Gustavo 10/12): o que o Acordo leu dos documentos ligados ao imóvel preenche SÓ o vazio, com o selo
 * «lido, a conferir» (ou «conferido»); o mesmo valor ganha o selo; valor diferente abre apontamento (aba
 * Apontamentos do Acordo), nunca troca o que está na ficha. Roda ao abrir os imóveis da unidade.
 */
async function sincronizarComAcordo(sb: Qualquer, unidadeId: string): Promise<void> {
  const [imo, uni] = await Promise.all([
    sb.from("m4_unidade_imoveis").select("*").eq("unidade_id", unidadeId).eq("situacao", "ativo"),
    sb.from("m4_unidades").select("cep, logradouro, numero, complemento, bairro, cidade, uf").eq("id", unidadeId).single(),
  ]);
  if (imo.error) throw new Error("Não consegui ler os imóveis: " + imo.error.message);
  if (uni.error) throw new Error("Não consegui ler o endereço da unidade: " + uni.error.message);
  const ids = (imo.data ?? []).map((i: Qualquer) => i.id);
  if (!ids.length) return;
  const con = await sb.from("legal_contratos").select("id, perfil, imovel_id").in("imovel_id", ids).neq("status", "arquivado");
  if (con.error) throw new Error("Não consegui ler os documentos do Acordo: " + con.error.message);
  const contratos = (con.data ?? []).filter((c: Qualquer) => c.perfil);
  if (!contratos.length) return;
  const cam = await sb
    .from("legal_campos")
    .select("contrato_id, campo, valor_texto, valor_confirmado, nao_encontrado, conferido_em")
    .in("contrato_id", contratos.map((c: Qualquer) => c.id));
  if (cam.error) throw new Error("Não consegui ler o que o Acordo leu: " + cam.error.message);
  const ap = await sb.from("m4_apontamentos").select("chave, estado, vale_ate, fontes").eq("unidade_id", unidadeId).like("chave", "imovel.%");
  if (ap.error) throw new Error("Não consegui ler os apontamentos: " + ap.error.message);
  const hoje = hojeSaoPaulo();

  for (const i of imo.data ?? []) {
    const meus = contratos.filter((c: Qualquer) => c.imovel_id === i.id);
    if (!meus.length) continue;
    const linhas = (cam.data ?? []).filter((f: Qualquer) => meus.some((c: Qualquer) => c.id === f.contrato_id) && !f.nao_encontrado);
    const exercicio = (cid: string) => {
      const e = linhas.find((f: Qualquer) => f.contrato_id === cid && f.campo === "exercicio");
      const n = Number(e?.valor_confirmado ?? e?.valor_texto);
      return Number.isFinite(n) && n > 1900 ? n : null;
    };
    const campos: CampoDoAcordo[] = linhas.map((f: Qualquer) => ({
      contratoId: f.contrato_id,
      perfil: meus.find((c: Qualquer) => c.id === f.contrato_id).perfil,
      campo: f.campo,
      valor: f.valor_confirmado ?? f.valor_texto,
      conferido: !!f.conferido_em,
      exercicio: exercicio(f.contrato_id),
    }));
    const principal = i.mesmo_endereco_da_unidade === true;
    const atual: Record<string, Qualquer> = {};
    for (const col of Object.values(COLUNA)) atual[col] = principal && (END as readonly string[]).includes(col) ? uni.data[col] : i[col];
    const origens: Record<string, OrigemGravada> = { ...(i.origens ?? {}) };
    const s = decidirSincronia(atual, origens, propostasDoAcordo(campos));

    const patchImovel: Record<string, Qualquer> = {};
    const patchUnidade: Record<string, Qualquer> = {};
    for (const [col, { valor, origem }] of Object.entries(s.preencher)) {
      if (principal && (END as readonly string[]).includes(col)) patchUnidade[col] = valor;
      else patchImovel[col] = valor;
      origens[col] = origem;
    }
    for (const [col, origem] of Object.entries(s.origem)) origens[col] = origem;
    if (Object.keys(s.preencher).length || Object.keys(s.origem).length) {
      const r = await sb.from("m4_unidade_imoveis").update({ ...patchImovel, origens, atualizado_em: new Date().toISOString() }).eq("id", i.id);
      if (r.error) throw new Error("Não consegui preencher o imóvel pelo Acordo: " + r.error.message);
      if (Object.keys(patchUnidade).length) {
        const u = await sb.from("m4_unidades").update({ ...patchUnidade, atualizado_em: new Date().toISOString() }).eq("id", unidadeId);
        if (u.error) throw new Error("Não consegui preencher o endereço da unidade pelo Acordo: " + u.error.message);
      }
    }

    for (const d of s.divergencias) {
      const chave = `imovel.${i.id}.${d.coluna}`;
      const doc = String(d.documento);
      // Já há um aberto, ou decidido «não corrigir» que ainda vale, para este mesmo par de valores: não repete.
      const ja = (ap.data ?? []).some(
        (a: Qualquer) =>
          a.chave === chave &&
          (a.estado === "aberto" || (a.estado === "nao_corrigido" && (!a.vale_ate || a.vale_ate >= hoje))) &&
          JSON.stringify(a.fontes ?? []).includes(JSON.stringify(doc).slice(1, -1)),
      );
      if (ja) continue;
      const fmt = (v: string | number) => (NUMERICAS.has(d.coluna) ? `${Number(v).toLocaleString("pt-BR")} m²` : d.coluna === "cep" ? String(v).replace(/^(\d{5})(\d{3})$/, "$1-$2") : String(v));
      const ins = await sb.from("m4_apontamentos").insert({
        unidade_id: unidadeId,
        assunto: `${ROTULO_COLUNA[d.coluna] ?? d.coluna} · ${i.nome}`,
        chave,
        modulos: ["acordo"],
        par: "documento × ficha do imóvel",
        fontes: [
          { nome: d.proposta.documento.charAt(0).toUpperCase() + d.proposta.documento.slice(1), origem: `M4 Acordo · ${d.proposta.fonte === "conferido" ? "conferido" : "lido, a conferir"}`, valor: fmt(d.documento) },
          { nome: "Ficha do imóvel", origem: "Configurações › Unidades › Imóveis", valor: fmt(d.ficha) },
        ],
        correcao: {
          tipo: "imovel_campo",
          imovel_id: i.id,
          coluna: d.coluna,
          valor: NUMERICAS.has(d.coluna) ? Number(d.documento) : doc,
          origem: { fonte: d.proposta.fonte, contrato_id: d.proposta.contratoId, documento: d.proposta.documento },
        },
        contrato_id: d.proposta.contratoId,
      });
      // 23505 = já existe um aberto com esta chave (outro valor): o aberto continua valendo.
      if (ins.error && ins.error.code !== "23505") throw new Error("Não consegui abrir o apontamento: " + ins.error.message);
    }
  }
}

export const listarImoveis = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unidadeId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<ImovelFicha[]> => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, data.unidadeId);
    const sb = await admin();
    await sincronizarComAcordo(sb, data.unidadeId);
    const [imo, uni] = await Promise.all([
      sb.from("m4_unidade_imoveis").select("*").eq("unidade_id", data.unidadeId).order("situacao").order("mesmo_endereco_da_unidade", { ascending: false }).order("nome"),
      sb.from("m4_unidades").select("cep, logradouro, numero, complemento, bairro, cidade, uf").eq("id", data.unidadeId).maybeSingle(),
    ]);
    if (imo.error) throw new Error("Não consegui ler os imóveis: " + imo.error.message);
    if (uni.error) throw new Error("Não consegui ler o endereço da unidade: " + uni.error.message);
    const ids = (imo.data ?? []).map((i: Qualquer) => i.id);
    if (!ids.length) return [];
    const [ext, con, ped] = await Promise.all([
      sb.from("extras").select("id, kind, start_year, meta, imovel_id").in("imovel_id", ids),
      sb.from("legal_contratos").select("id, subcategoria, imovel_id").in("imovel_id", ids).neq("status", "arquivado"),
      sb.from("m4_solicitacoes_acordo").select("imovel_id, subcategoria, pedido_em").in("imovel_id", ids).eq("estado", "aberta"),
    ]);
    const erro = ext.error ?? con.error ?? ped.error;
    if (erro) throw new Error("Não consegui ler o que está ligado aos imóveis: " + erro.message);
    return (imo.data ?? []).map((i: Qualquer) => paraFicha(i, uni.data, ext.data ?? [], con.data ?? [], ped.data ?? []));
  });

const texto = z
  .string()
  .nullable()
  .transform((v) => (v == null || v.trim() === "" ? null : v.trim()));
const area = z.number().positive("Área tem de ser maior que zero.").nullable();

const CAMPOS = z.object({
  id: z.string().uuid().nullable(),
  unidadeId: z.string().uuid(),
  uso: z.enum(["academia", "estacionamento", "deposito", "outro"], { message: "Escolha a categoria do imóvel." }),
  complementoNome: texto.refine((v) => v == null || v.length <= 60, "Complemento do nome: até 60 letras."),
  principal: z.boolean(),
  regime: z.enum(["aluguel", "bts", "proprio", "comodato", "sublocacao"]).nullable(),
  status: z.enum(["em_estudo", "negociacao", "obra", "operando", "encerrado"]).nullable(),
  proprietario: texto,
  matricula: texto,
  cartorio: texto,
  iptuSql: texto,
  areaTerrenoM2: area,
  areaConstruidaM2: area,
  areaUtilM2: area,
  vagas: z.number().int("Vagas é um número inteiro.").min(0).nullable(),
  cep: z.string().nullable().transform((v) => (v ? v.replace(/\D/g, "") || null : null)).refine((v) => v == null || v.length === 8, "CEP tem 8 dígitos."),
  logradouro: texto,
  numero: texto,
  complemento: texto,
  bairro: texto,
  cidade: texto,
  uf: z.string().nullable().transform((v) => (v ? v.trim().toUpperCase() || null : null)).refine((v) => v == null || /^[A-Z]{2}$/.test(v), "UF tem 2 letras."),
  situacao: z.enum(["ativo", "encerrado"]),
});

export const salvarImovel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CAMPOS.parse(d))
  .handler(async ({ data: d, context }) => {
    await (await acesso()).exigirAdminDaUnidade(context.supabase, context.userId, d.unidadeId);
    const sb = await admin();
    const nome = nomeDoImovel(d.uso, d.complementoNome);
    const situacao = situacaoDoStatus(d.status, d.situacao);
    const principal = d.principal && situacao === "ativo";

    // Valor anterior, para tirar o selo «lido/conferido» de campo que alguém mudou à mão.
    let antes: Qualquer = null;
    let enderecoAntes: Qualquer = null;
    if (d.id) {
      const a = await sb.from("m4_unidade_imoveis").select("*").eq("id", d.id).eq("unidade_id", d.unidadeId).maybeSingle();
      if (a.error) throw new Error("Não consegui ler o imóvel: " + a.error.message);
      if (!a.data) throw new Error("Imóvel não encontrado nesta unidade.");
      antes = a.data;
    }
    if (principal || antes?.mesmo_endereco_da_unidade) {
      const u = await sb.from("m4_unidades").select("cep, logradouro, numero, complemento, bairro, cidade, uf").eq("id", d.unidadeId).single();
      if (u.error) throw new Error("Não consegui ler o endereço da unidade: " + u.error.message);
      enderecoAntes = u.data;
    }
    const valorAntes = (campo: string) => {
      const col = COLUNA[campo];
      if ((END as readonly string[]).includes(col) && antes?.mesmo_endereco_da_unidade) return enderecoAntes?.[col] ?? null;
      return antes?.[col] ?? null;
    };
    const origens: Record<string, Qualquer> = { ...(antes?.origens ?? {}) };
    for (const campo of Object.keys(COLUNA)) {
      const novo = (d as Qualquer)[campo];
      const velho = valorAntes(campo);
      if (String(novo ?? "") !== String(velho ?? "")) delete origens[COLUNA[campo]];
    }

    const end = { cep: d.cep, logradouro: d.logradouro, numero: d.numero, complemento: d.complemento, bairro: d.bairro, cidade: d.cidade, uf: d.uf };
    const linha = {
      unidade_id: d.unidadeId,
      nome,
      uso: d.uso,
      complemento_nome: d.complementoNome,
      // Virar principal é feito DEPOIS de gravar (o índice aceita um só): se a gravação falhar, o principal antigo fica.
      mesmo_endereco_da_unidade: principal && antes?.mesmo_endereco_da_unidade === true,
      regime: d.regime,
      status: d.status,
      proprietario: d.proprietario,
      matricula: d.matricula,
      cartorio: d.cartorio,
      iptu_sql: d.iptuSql ? formatarSqlIptu(d.iptuSql) : null,
      area_terreno_m2: d.areaTerrenoM2,
      area_construida_m2: d.areaConstruidaM2,
      area_util_m2: d.areaUtilM2,
      vagas: d.vagas,
      // O principal guarda o endereço na unidade; os outros, aqui.
      ...(principal ? { cep: null, logradouro: null, numero: null, complemento: null, bairro: null, cidade: null, uf: null } : end),
      situacao,
      origens,
    };

    let id = d.id;
    if (!id) {
      const { data: novo, error } = await sb.from("m4_unidade_imoveis").insert({ ...linha, criado_por: context.userId }).select("id").single();
      if (error) throw new Error(error.code === "23505" ? "Esta unidade já tem um imóvel com essa categoria e esse complemento. Use o complemento do nome para distinguir." : error.message);
      id = novo.id as string;
    } else {
      const { error } = await sb.from("m4_unidade_imoveis").update({ ...linha, atualizado_em: new Date().toISOString() }).eq("id", id).eq("unidade_id", d.unidadeId);
      if (error) throw new Error(error.code === "23505" ? "Esta unidade já tem um imóvel com essa categoria e esse complemento. Use o complemento do nome para distinguir." : error.message);
    }

    if (principal && antes?.mesmo_endereco_da_unidade !== true) {
      // Um principal por unidade: o outro deixa de ser (o endereço da unidade passa a ser deste).
      const tira = await sb.from("m4_unidade_imoveis").update({ mesmo_endereco_da_unidade: false, atualizado_em: new Date().toISOString() }).eq("unidade_id", d.unidadeId).eq("mesmo_endereco_da_unidade", true).neq("id", id);
      if (tira.error) throw new Error("Imóvel salvo, mas não consegui trocar o principal: " + tira.error.message);
      const poe = await sb.from("m4_unidade_imoveis").update({ mesmo_endereco_da_unidade: true }).eq("id", id);
      if (poe.error) throw new Error("Imóvel salvo, mas não consegui torná-lo o principal: " + poe.error.message);
    }
    if (principal) {
      const r = await sb.from("m4_unidades").update({ ...end, atualizado_em: new Date().toISOString() }).eq("id", d.unidadeId);
      if (r.error) throw new Error("Imóvel salvo, mas não consegui gravar o endereço da unidade: " + r.error.message);
    }

    // Reflete no Contas: o nome do imóvel é o rótulo das locações e IPTUs ligados a ele.
    const ligados = await sb.from("extras").select("id, kind, label, meta").eq("imovel_id", id);
    if (ligados.error) throw new Error("Imóvel salvo, mas não consegui atualizar o Contas: " + ligados.error.message);
    for (const e of ligados.data ?? []) {
      if (e.label === nome) continue;
      const meta = e.kind === "iptu" ? { ...(e.meta ?? {}), identificacao: nome } : e.meta;
      const r = await sb.from("extras").update({ label: nome, meta, updated_by: context.userId }).eq("id", e.id);
      if (r.error) throw new Error("Imóvel salvo, mas não consegui atualizar o Contas: " + r.error.message);
    }
    return { ok: true as const, id };
  });

export interface ImovelParaContas {
  id: string;
  nome: string;
  uso: string;
}

/**
 * Para o Contas: os imóveis ativos da unidade (pelo id de `units`, ex. «rdp»). Lê quem tem acesso à
 * unidade no Contas (`can_access_unit`), não só admin — quem cadastra aluguel precisa escolher o imóvel.
 */
export const imoveisParaContas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unitId: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }): Promise<ImovelParaContas[]> => {
    const pode = await context.supabase.rpc("can_access_unit", { _user_id: context.userId, _unit_id: data.unitId });
    if (pode.error) throw new Error("Não consegui conferir seu acesso à unidade: " + pode.error.message);
    if (pode.data !== true) throw new Error("Sem acesso a esta unidade.");
    const sb = await admin();
    const uni = await sb.from("m4_unidades").select("id").eq("legal_unit_id", data.unitId).maybeSingle();
    if (uni.error) throw new Error("Não consegui achar a unidade: " + uni.error.message);
    if (!uni.data) return [];
    const imo = await sb.from("m4_unidade_imoveis").select("id, nome, uso").eq("unidade_id", uni.data.id).eq("situacao", "ativo").order("nome");
    if (imo.error) throw new Error("Não consegui ler os imóveis: " + imo.error.message);
    return imo.data ?? [];
  });

/**
 * M4 Contas › Despesas de Ocupação (passo 6): os imóveis da unidade com o que o cartão precisa da ficha —
 * regime, status, endereço, área construída e o que o Acordo tem ligado. Mesmo acesso do imoveisParaContas.
 */
export const ocupacaoDosImoveis = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unitId: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }): Promise<ImovelOcupacao[]> => {
    const pode = await context.supabase.rpc("can_access_unit", { _user_id: context.userId, _unit_id: data.unitId });
    if (pode.error) throw new Error("Não consegui conferir seu acesso à unidade: " + pode.error.message);
    if (pode.data !== true) throw new Error("Sem acesso a esta unidade.");
    const sb = await admin();
    const uni = await sb.from("m4_unidades").select("id, cep, logradouro, numero, complemento, bairro, cidade, uf").eq("legal_unit_id", data.unitId).maybeSingle();
    if (uni.error) throw new Error("Não consegui achar a unidade: " + uni.error.message);
    if (!uni.data) return [];
    const imo = await sb
      .from("m4_unidade_imoveis")
      .select("*")
      .eq("unidade_id", uni.data.id)
      .eq("situacao", "ativo")
      .order("mesmo_endereco_da_unidade", { ascending: false })
      .order("nome");
    if (imo.error) throw new Error("Não consegui ler os imóveis: " + imo.error.message);
    const ids = (imo.data ?? []).map((i: Qualquer) => i.id);
    if (!ids.length) return [];
    const con = await sb.from("legal_contratos").select("subcategoria, imovel_id").in("imovel_id", ids).neq("status", "arquivado");
    if (con.error) throw new Error("Não consegui ler os documentos do Acordo: " + con.error.message);
    return (imo.data ?? []).map((i: Qualquer) => {
      const principal = i.mesmo_endereco_da_unidade === true;
      const f = principal ? uni.data : i;
      const end = [[f.logradouro, f.numero].filter(Boolean).join(", "), f.bairro].filter(Boolean).join(" · ");
      return {
        id: i.id,
        nome: i.nome,
        principal,
        regime: i.regime ? nomeDoRegime(i.regime) : null,
        status: i.status ? nomeDoStatus(i.status) : null,
        endereco: end || null,
        areaConstruidaM2: i.area_construida_m2 == null ? null : Number(i.area_construida_m2),
        acordo: (con.data ?? []).filter((c: Qualquer) => c.imovel_id === i.id).map((c: Qualquer) => c.subcategoria as string),
      };
    });
  });

/** Um imóvel da unidade como o M4 Acordo o mostra na Locação (desenho de 14/12). */
export interface ImovelDoAcordo {
  id: string;
  /** «Academia», «Estacionamento · Galpão»… (`nomeDoImovel`). */
  nome: string;
  /** O uso do cadastro (academia, estacionamento…) — o painel de envio tira o tipo dele. */
  uso: string;
  /** Rua e número; `null` = o cadastro não tem endereço (não sei ≠ não há). */
  endereco: string | null;
  /** O imóvel que tem o endereço da unidade (o principal). */
  principal: boolean;
}

/**
 * M4 Acordo › Locação: os imóveis ATIVOS da unidade, para a lista ficar uma linha por imóvel — inclusive o
 * que ainda não tem contrato. Acesso pelo crachá do Acordo (`legal_pode_unidade`), não pelo do Contas.
 */
export const imoveisDoAcordo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ unitId: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }): Promise<ImovelDoAcordo[]> => {
    const pode = await context.supabase.rpc("legal_pode_unidade", { _uid: context.userId, _unit: data.unitId });
    if (pode.error) throw new Error("Não consegui conferir seu acesso à unidade: " + pode.error.message);
    if (pode.data !== true) throw new Error("Sem acesso a esta unidade no M4 Acordo.");
    const sb = await admin();
    const uni = await sb.from("m4_unidades").select("id, logradouro, numero").eq("legal_unit_id", data.unitId).maybeSingle();
    if (uni.error) throw new Error("Não consegui achar a unidade: " + uni.error.message);
    if (!uni.data) return [];
    const imo = await sb
      .from("m4_unidade_imoveis")
      .select("id, uso, complemento_nome, mesmo_endereco_da_unidade, logradouro, numero")
      .eq("unidade_id", uni.data.id)
      .eq("situacao", "ativo")
      .order("mesmo_endereco_da_unidade", { ascending: false })
      .order("nome");
    if (imo.error) throw new Error("Não consegui ler os imóveis: " + imo.error.message);
    const rua = (l: string | null | undefined, n: string | null | undefined) => (l ? (n ? `${l}, ${n}` : l) : null);
    return (imo.data ?? []).map((i: Qualquer) => ({
      id: i.id,
      nome: nomeDoImovel(i.uso, i.complemento_nome),
      uso: i.uso,
      endereco: i.mesmo_endereco_da_unidade ? rua(uni.data!.logradouro, uni.data!.numero) : rua(i.logradouro, i.numero),
      principal: !!i.mesmo_endereco_da_unidade,
    }));
  });
