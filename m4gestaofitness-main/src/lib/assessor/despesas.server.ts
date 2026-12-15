// Os gastos pessoais no banco (`assessor_despesas`) e o relatório no balde
// privado `assessor-relatorios`. Só o service_role; TODA consulta filtra pelo
// telefone de quem está falando — é isso que faz cada pessoa ver só os seus.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendWhatsAppDocument, sendWhatsAppImage, type SendResult } from "@/lib/messaging/whatsapp.server";
import {
  caminhoRelatorio,
  categoriaValida,
  limitesDoMes,
  mesAnterior,
  nomeArquivoRelatorio,
  porSemana,
  nomeMes,
  reais,
  resumoDoMes,
  aVencerCentavos,
  type Despesa,
  type EntradaDespesa,
  type ResumoGastos,
} from "./despesas";
import type { PortasGastos } from "./ferramentas-gastos";
import { graficoGastosPng, logoPlanilhaPng } from "./grafico-gastos.server";
import type { Envio } from "./nucleo";
import { planilhaGastos } from "./relatorio-gastos";
import { somarDias } from "./tempo";

const db = () => supabaseAdmin as any;
export const BALDE_RELATORIOS = "assessor-relatorios";
const COLUNAS = "id, telefone, valor_centavos, descricao, categoria, data, forma, criada_em, marca, parcela_grupo, parcela_num, parcela_total";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** O link assinado vale 1 h: o bastante para a Meta baixar e para a pessoa abrir no app. */
const VALIDADE_LINK_S = 3600;

function exigir<T>(r: { data: T; error: { message: string } | null }, onde: string): T {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return r.data;
}

function despesaDe(l: any): Despesa {
  return {
    id: l.id,
    telefone: l.telefone,
    valorCentavos: Number(l.valor_centavos),
    descricao: l.descricao,
    categoria: categoriaValida(l.categoria) ?? "Outros",
    data: String(l.data).slice(0, 10),
    forma: l.forma ?? null,
    criadaEm: l.criada_em,
    marca: l.marca ?? null,
    parcela: l.parcela_grupo ? { grupo: l.parcela_grupo, num: Number(l.parcela_num), total: Number(l.parcela_total) } : null,
  };
}

/** A linha do banco para uma entrada (à vista ou uma parcela). */
function linhaDe(telefone: string, e: EntradaDespesa) {
  return {
    telefone,
    valor_centavos: e.valorCentavos,
    descricao: e.descricao,
    categoria: e.categoria,
    data: e.data,
    forma: e.forma,
    frase: e.frase,
    marca: e.marca ?? null,
    parcela_grupo: e.parcela?.grupo ?? null,
    parcela_num: e.parcela?.num ?? null,
    parcela_total: e.parcela?.total ?? null,
  };
}

/** As parcelas ATIVAS dos grupos pedidos (de qualquer mês), desta pessoa. */
export async function listarGrupos(telefone: string, grupos: string[]): Promise<Despesa[]> {
  const ids = [...new Set(grupos)].filter((g) => UUID_RE.test(g));
  if (!ids.length) return [];
  const linhas = exigir(
    await db()
      .from("assessor_despesas")
      .select(COLUNAS)
      .eq("telefone", telefone)
      .eq("estado", "ativa")
      .in("parcela_grupo", ids)
      .order("parcela_num", { ascending: true })
      .limit(2000),
    "listar parcelas",
  ) as any[];
  return linhas.map(despesaDe);
}

/** Os gastos ATIVOS de uma pessoa no intervalo, do mais novo para o mais velho. */
export async function listarDespesas(telefone: string, de: string, ate: string): Promise<Despesa[]> {
  const linhas = exigir(
    await db()
      .from("assessor_despesas")
      .select(COLUNAS)
      .eq("telefone", telefone)
      .eq("estado", "ativa")
      .gte("data", de)
      .lte("data", ate)
      .order("data", { ascending: false })
      .order("criada_em", { ascending: false })
      .limit(2000),
    "listar gastos",
  ) as any[];
  return linhas.map(despesaDe);
}

/** As portas das ferramentas, presas a UM telefone. */
export function portasGastos(telefone: string): PortasGastos {
  const buscarAtiva = async (id: string) => {
    if (!UUID_RE.test(id)) return null;
    const l = exigir(
      await db().from("assessor_despesas").select(COLUNAS).eq("id", id).eq("telefone", telefone).eq("estado", "ativa").maybeSingle(),
      "buscar gasto",
    );
    return l ? despesaDe(l) : null;
  };
  return {
    async anotar(e) {
      const l = exigir(
        await db()
          .from("assessor_despesas")
          .insert(linhaDe(telefone, e))
          .select(COLUNAS)
          .single(),
        "anotar gasto",
      );
      return despesaDe(l);
    },
    async anotarParcelas(es) {
      const linhas = exigir(
        await db().from("assessor_despesas").insert(es.map((e) => linhaDe(telefone, e))).select(COLUNAS),
        "anotar parcelas",
      ) as any[];
      return linhas.map(despesaDe).sort((a, b) => (a.parcela?.num ?? 0) - (b.parcela?.num ?? 0));
    },
    grupo: (g) => listarGrupos(telefone, [g]),
    listar: (de, ate) => listarDespesas(telefone, de, ate),
    async ultimo() {
      const l = exigir(
        await db()
          .from("assessor_despesas")
          .select(COLUNAS)
          .eq("telefone", telefone)
          .eq("estado", "ativa")
          .order("criada_em", { ascending: false })
          .limit(1)
          .maybeSingle(),
        "último gasto",
      );
      return l ? despesaDe(l) : null;
    },
    buscar: buscarAtiva,
    async atualizar(id, campos) {
      const linha: Record<string, unknown> = { atualizado_em: new Date().toISOString() };
      if (campos.valorCentavos != null) linha.valor_centavos = campos.valorCentavos;
      if (campos.descricao != null) linha.descricao = campos.descricao;
      if (campos.categoria != null) linha.categoria = campos.categoria;
      if (campos.data != null) linha.data = campos.data;
      if ("forma" in campos) linha.forma = campos.forma;
      if ("marca" in campos) linha.marca = campos.marca ?? null;
      exigir(await db().from("assessor_despesas").update(linha).eq("id", id).eq("telefone", telefone), "corrigir gasto");
    },
    async apagar(id) {
      const agora = new Date().toISOString();
      exigir(
        await db().from("assessor_despesas").update({ estado: "apagada", apagada_em: agora, atualizado_em: agora }).eq("id", id).eq("telefone", telefone),
        "tirar gasto",
      );
    },
  };
}

/** Os meses ("AAAA-MM") em que a pessoa tem gasto, do mais novo para o mais velho (até 24). */
export async function mesesComGastos(telefone: string): Promise<string[]> {
  const linhas = exigir(
    await db().from("assessor_despesas").select("data").eq("telefone", telefone).eq("estado", "ativa").order("data", { ascending: false }).limit(5000),
    "meses com gastos",
  ) as any[];
  return [...new Set(linhas.map((l) => String(l.data).slice(0, 7)))].slice(0, 24);
}

/** Quem tem gasto no mês — a lista do relatório do dia 1. */
export async function telefonesComGastos(mes: string): Promise<string[]> {
  const { de, ate } = limitesDoMes(mes);
  const linhas = exigir(
    await db().from("assessor_despesas").select("telefone").eq("estado", "ativa").gte("data", de).lte("data", ate).limit(20000),
    "quem tem gastos no mês",
  ) as any[];
  return [...new Set(linhas.map((l) => String(l.telefone)))];
}

export type RelatorioGerado = { resumo: ResumoGastos; anterior: ResumoGastos | null; xlsx: string; png: string; nomeArquivo: string };

export type ResumosDoMes = {
  atual: ResumoGastos;
  anterior: ResumoGastos | null;
  despesas: Despesa[];
  /** Parcelas de compras parceladas que vencem DEPOIS deste mês. */
  aVencerCentavos: number;
  /** As parcelas ativas (de qualquer mês) dos grupos que têm parcela neste mês — para «faltam 7 (R$ 840,00)». */
  grupos: Despesa[];
};

/** O resumo do mês e o do anterior (`null` se lá não houve gasto) — a comparação do relatório. */
export async function resumosDoMes(telefone: string, mes: string): Promise<ResumosDoMes> {
  const ant = mesAnterior(`${mes}-01`);
  const { ate } = limitesDoMes(mes);
  const [despesas, depois] = await Promise.all([
    listarDespesas(telefone, limitesDoMes(ant).de, ate),
    listarDespesas(telefone, somarDias(ate, 1), "2099-12-31"),
  ]);
  const anterior = resumoDoMes(despesas, ant);
  const doMes = despesas.filter((d) => d.data.startsWith(mes));
  const ids = doMes.flatMap((d) => (d.parcela ? [d.parcela.grupo] : []));
  return {
    atual: resumoDoMes(despesas, mes),
    anterior: anterior.quantos ? anterior : null,
    despesas: doMes,
    aVencerCentavos: aVencerCentavos(depois, ate),
    grupos: ids.length ? await listarGrupos(telefone, ids) : [],
  };
}

/**
 * Gera a planilha e o gráfico do mês, sobe para o balde (por cima do que havia
 * — o mês corrente muda) e devolve links assinados de 1 h. `null` = sem gasto no mês.
 */
export async function gerarRelatorioGastos(telefone: string, nome: string, mes: string): Promise<RelatorioGerado | null> {
  const { atual: resumo, anterior, despesas, aVencerCentavos: aVencer } = await resumosDoMes(telefone, mes);
  if (!despesas.length) return null;
  const geradoEm = new Date();
  const xlsx = await planilhaGastos({ despesas, mes, nome, anterior, geradoEm, logo: logoPlanilhaPng(), aVencerCentavos: aVencer });
  const png = graficoGastosPng({ resumo, anterior, semanas: porSemana(despesas, mes), nome, geradoEm, aVencerCentavos: aVencer });
  const nomeArquivo = nomeArquivoRelatorio(mes, "xlsx", nome);
  const balde = db().storage.from(BALDE_RELATORIOS);
  const subir = async (ext: "xlsx" | "png", bytes: Uint8Array, tipo: string) => {
    const caminho = caminhoRelatorio(telefone, mes, ext);
    exigir(await balde.upload(caminho, bytes, { contentType: tipo, upsert: true }), `subir ${ext}`);
    const assinado = exigir(
      await balde.createSignedUrl(caminho, VALIDADE_LINK_S, ext === "xlsx" ? { download: nomeArquivo } : undefined),
      `assinar ${ext}`,
    ) as { signedUrl: string };
    return assinado.signedUrl;
  };
  return {
    resumo,
    anterior,
    nomeArquivo,
    xlsx: await subir("xlsx", xlsx, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    png: await subir("png", png, "image/png"),
  };
}

function paraEnvio(r: SendResult): Envio {
  if (r.ok) return { ok: true, wamid: r.body?.messages?.[0]?.id ?? null };
  const e = (r.body as any)?.error;
  return { ok: false, erro: `${r.error}${e?.message ? `: ${String(e.message).slice(0, 200)}` : ""}` };
}

/**
 * Manda o relatório pelo WhatsApp: o gráfico (imagem, com o total na legenda)
 * e a planilha (documento). Só dentro da janela de 24 h. `registrar` grava cada saída.
 */
export async function enviarRelatorioGastosWhats(
  para: string,
  telefone: string,
  nome: string,
  mes: string,
  phoneNumberId: string | null,
  registrar: (texto: string, envio: Envio) => Promise<void>,
): Promise<Envio> {
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  const rel = await gerarRelatorioGastos(telefone, nome, mes);
  if (!rel) return { ok: false, erro: "sem gastos no mês" };
  const legenda = `Despesas de ${nomeMes(mes)}: ${reais(rel.resumo.totalCentavos)} em ${rel.resumo.quantos} lançamentos.`;
  const img = paraEnvio(await sendWhatsAppImage(para, { link: rel.png, caption: legenda }, { phoneNumberId }));
  await registrar(`📊 ${legenda}`, img);
  const doc = paraEnvio(
    await sendWhatsAppDocument(para, { link: rel.xlsx, filename: rel.nomeArquivo, caption: "Planilha com o resumo por categoria e os lançamentos." }, { phoneNumberId }),
  );
  await registrar(`📎 ${rel.nomeArquivo}`, doc);
  return doc.ok ? doc : img.ok ? { ok: false, erro: `planilha: ${doc.erro}` } : img;
}
