// As portas reais do núcleo: Supabase (service_role), Google, Claude e Meta.
//
// Consulta que falha LANÇA — nunca vira lista vazia (CLAUDE.md §3): «não achei
// o número na lista» e «não consegui ler a lista» são respostas diferentes.
//
// Variável: META_WA_ASSESSOR_PHONE_NUMBER_ID (config) — o número do assessor.
// O token é o mesmo do Care (META_WA_TOKEN): os dois números estão na mesma conta.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  downloadWhatsAppMedia,
  getWhatsAppDisplayNumber,
  sendWhatsAppButtons,
  sendWhatsAppTemplate,
  sendWhatsAppTemplateQuickReplies,
  sendWhatsAppTemplateUrlButtons,
  sendWhatsAppCtaUrl,
  sendWhatsAppList,
  sendWhatsAppLocation,
  sendWhatsAppReaction,
  sendWhatsAppText,
  type SendResult,
} from "@/lib/messaging/whatsapp.server";
import { prepararAudio } from "./audio";
import { enviarRelatorioGastosWhats, portasGastos, resumosDoMes, telefonesComGastos } from "./despesas.server";
import { enfileirarEscritaIphone, portaIphone } from "./iphone.server";
import { conversar } from "./claude.server";
import { transcrever } from "./transcricao.server";
import { createHash, randomBytes } from "crypto";
import { agendaDaConta, clientePronto, notasProntas, revogarConta, textoDaNota, urlDeConsentimento } from "./google.server";
import { servicosGoogle } from "./google-apis.server";
import {
  clienteDoEmail,
  conectoresLigados,
  escoposDoPedido,
  stateComConector,
  type PedidoGoogle,
  type ClienteGoogle,
  type ConectorGoogle,
} from "./google-conectores";
import type { PortaGoogle } from "./ferramentas-google";
import { CAMINHO_RETORNO_GOOGLE } from "./origem";
import { variantesTelefone } from "./meta";
import { DOMINIO_GOOGLE, TEMPLATE_CONVITE, TEMPLATE_CONVITE_APRESENTACAO, TEMPLATE_CONVITE_UTIL, TEMPLATE_RECADO, TEMPLATE_RECADO_UTIL } from "./constantes";
import { criarCacheAprovados, escolherModelo } from "./modelos";
import { ErroAgenda, JANELA_WHATSAPP_MS, type DepsAssessor, type Envio, type ExtraDoAviso } from "./nucleo";
import { textoDoRecado, umaLinha, type DepsRotinas } from "./rotinas";
import { permissoesDe, type ChavePermissao, type ModoPermissao, type PermissoesGravadas } from "./permissoes";
import { COLUNAS_PREFERENCIAS, preferenciasDe } from "./preferencias";
import { pedidoDaCobranca } from "./tarefas";
import { instanteDeLocal, localDeInstante } from "./tempo";
import type { ListaWhats } from "./chamadas";
import { codigoDe, payloadsDoConvite, viaDoAvisoAoExterno, type Convite, type Externo } from "./externos";
import type { AgendaDaPessoa, CompromissoAssessor, ConfigAssessor, Pendencia, PessoaM4, Preferencias, Proposta, RecadoAgendado, Tarefa } from "./tipos";

const LIMITE_WHATSAPP = 4000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const db = () => supabaseAdmin as any;

export function numeroDoAssessor(): string | null {
  return process.env.META_WA_ASSESSOR_PHONE_NUMBER_ID?.trim() || null;
}

function exigir<T>(r: { data: T; error: { message: string } | null }, onde: string): T {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return r.data;
}

function paraEnvio(r: SendResult): Envio {
  if (r.ok) return { ok: true, wamid: r.body?.messages?.[0]?.id ?? null };
  const e = (r.body as any)?.error;
  return { ok: false, erro: `${r.error}${e?.message ? `: ${String(e.message).slice(0, 200)}` : ""}` };
}

async function enviarTexto(para: string, texto: string, citar?: string): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppText(para, texto.slice(0, LIMITE_WHATSAPP), { phoneNumberId, replyTo: citar }));
}

async function reagirAssessor(para: string, wamid: string, emoji: string): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppReaction(para, wamid, emoji, { phoneNumberId }));
}

async function registrarSaida(telefone: string, texto: string, envio: Envio): Promise<void> {
  exigir(
    await db().from("assessor_mensagens").insert({
      wamid: envio.wamid ?? null,
      telefone,
      direcao: "saida",
      tipo: "texto",
      texto,
      estado: envio.ok ? "enviada" : "falhou",
      erro: envio.erro ?? null,
    }),
    "registrar saída",
  );
}

function compromissoDe(l: any): CompromissoAssessor {
  return {
    id: l.id,
    googleEventId: l.google_event_id,
    calendarId: l.calendar_id,
    titulo: l.titulo,
    inicio: new Date(l.inicio),
    fim: new Date(l.fim),
    local: l.local ?? null,
    criadoPorTelefone: l.criado_por_telefone,
    lembretesMinutos: l.lembretes_minutos ?? null,
    criadoEm: new Date(l.criado_em),
    contaTelefone: l.conta_telefone ?? null,
    convidados: Array.isArray(l.convidados) ? l.convidados : null,
    rotaTelefones: Array.isArray(l.rota_telefones) ? l.rota_telefones : null,
  };
}

const COLUNAS_COMPROMISSO =
  "id, google_event_id, calendar_id, titulo, inicio, fim, local, criado_por_telefone, lembretes_minutos, criado_em, conta_telefone, convidados, rota_telefones";

async function lerConfig(): Promise<ConfigAssessor> {
  const l = exigir(
    await db()
      .from("assessor_config")
      .select("calendar_id, calendar_nome, lembrete_padrao_minutos, google_secret_id")
      .eq("id", true)
      .single(),
    "ler configuração",
  ) as any;
  return {
    calendarId: l.calendar_id,
    calendarNome: l.calendar_nome ?? null,
    lembretePadraoMinutos: l.lembrete_padrao_minutos,
    googleConectado: l.google_secret_id != null,
  };
}

async function lerPreferencias(telefone: string): Promise<Preferencias> {
  const l = exigir(
    await db().from("assessor_preferencias").select(COLUNAS_PREFERENCIAS).eq("telefone", telefone).maybeSingle(),
    "ler preferências",
  );
  return preferenciasDe(l);
}

const COLUNAS_TAREFA = "id, telefone, texto, data, hora, recorrencia, aguarda_telefone, aguarda_nome, modo, aguarda_prazo, criada_em, notas, reuniao_evento_id, reuniao_titulo, reuniao_inicio";

function tarefaDe(l: any): Tarefa {
  return {
    id: l.id,
    telefone: l.telefone,
    texto: l.texto,
    data: l.data ?? null,
    hora: l.hora ? String(l.hora).slice(0, 5) : null,
    recorrencia: l.recorrencia ?? null,
    aguarda: l.aguarda_telefone ? { telefone: l.aguarda_telefone, nome: l.aguarda_nome ?? "" } : null,
    modo: l.modo ?? null,
    aguardaPrazo: Boolean(l.aguarda_prazo),
    criadaEm: l.criada_em ? new Date(l.criada_em) : null,
    notas: l.notas ?? null,
    reuniao: l.reuniao_evento_id
      ? { eventoId: l.reuniao_evento_id, titulo: l.reuniao_titulo ?? "", inicio: l.reuniao_inicio ? localDeInstante(new Date(l.reuniao_inicio)) : "" }
      : null,
  };
}

const COLUNAS_RECADO = "id, de_telefone, para, texto, proxima_em, recorrencia";

function recadoDe(l: any): RecadoAgendado {
  return {
    id: l.id,
    deTelefone: l.de_telefone,
    para: l.para ?? [],
    texto: l.texto,
    proximaEm: new Date(l.proxima_em),
    recorrencia: l.recorrencia ?? null,
  };
}

/**
 * Quem pode RECEBER recado: os números ativos do Matheus IV e as pessoas APROVADAS e
 * não arquivadas do M4 com telefone no cadastro (`profiles.phone`). Um telefone
 * aparece uma vez só (com e sem o nono dígito contam como o mesmo); o nome da
 * lista do Matheus IV ganha, porque foi o dono quem o escreveu. Receber não é falar:
 * o webhook continua respondendo só à lista do Matheus IV.
 */
async function contatosParaRecado(): Promise<{ telefone: string; nome: string }[]> {
  const [nums, perfis] = await Promise.all([
    db().from("assessor_numeros").select("telefone, nome").eq("ativo", true).order("nome"),
    db()
      .from("profiles")
      .select("display_name, phone")
      .eq("status", "approved")
      .is("archived_at", null)
      .not("phone", "is", null)
      .order("display_name"),
  ]);
  const lista = (exigir(nums, "listar números") as any[]).map((n) => ({ telefone: n.telefone, nome: n.nome }));
  const vistos = new Set(lista.flatMap((c) => variantesTelefone(c.telefone)));
  for (const p of exigir(perfis, "listar perfis com telefone") as any[]) {
    const telefone = String(p.phone ?? "").replace(/\D+/g, "");
    const nome = String(p.display_name ?? "").trim();
    if (!/^[0-9]{10,15}$/.test(telefone) || !nome) continue;
    const variantes = variantesTelefone(telefone);
    if (variantes.some((v) => vistos.has(v))) continue;
    variantes.forEach((v) => vistos.add(v));
    lista.push({ telefone, nome });
  }
  return lista;
}

/**
 * Para onde mandar um recado, e se a janela de 24 h está aberta. `null` = não
 * é mais contato (número desativado, perfil arquivado ou sem telefone).
 */
async function destinoDe(telefone: string): Promise<{ para: string; janelaAberta: boolean; nome: string | null } | null> {
  const variantes = variantesTelefone(telefone);
  const doTheo = exigir(
    await db().from("assessor_numeros").select("wa_id, nome").in("telefone", variantes).eq("ativo", true).limit(1),
    "ler número",
  ) as any[];
  let nome: string | null = doTheo[0]?.nome ?? null;
  if (doTheo.length === 0) {
    const contatos = await contatosParaRecado();
    const c = contatos.find((x) => variantesTelefone(x.telefone).some((v) => variantes.includes(v)));
    if (!c) return null;
    nome = c.nome;
  }
  const ultima = exigir(
    await db()
      .from("assessor_mensagens")
      .select("criado_em")
      .in("telefone", variantes)
      .eq("direcao", "entrada")
      .order("criado_em", { ascending: false })
      .limit(1),
    "ler última mensagem",
  ) as any[];
  const janelaAberta = ultima.length > 0 && Date.now() - new Date(ultima[0].criado_em).getTime() < JANELA_WHATSAPP_MS;
  return { para: doTheo[0]?.wa_id ?? telefone, janelaAberta, nome };
}

async function enviarTemplateAssessor(para: string, nome: string, params: string[]): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppTemplate(para, nome, "pt_BR", params, { phoneNumberId }));
}

/**
 * Os modelos aprovados na Meta, em cache por instância (30 min; 5 min se a
 * Meta falhou): a transição para os de Utilidade (`_v2`, 06/12) escolhe novo
 * × antigo daqui, nunca com uma consulta por envio. Sem WABA ou token, nenhum
 * aprovado — vão os antigos, como antes.
 */
const cacheAprovados = criarCacheAprovados({
  async carregar() {
    const { data, error } = await db().from("assessor_config").select("waba_id").eq("id", true).maybeSingle();
    if (error) throw new Error(`waba: ${error.message}`);
    const waba = data?.waba_id as string | null | undefined;
    if (!waba || !process.env.META_WA_TOKEN) return [];
    const { listarModelosNaMeta } = await import("./modelos.server");
    const naMeta = await listarModelosNaMeta(waba);
    return [...naMeta.values()].filter((m) => m.status.toUpperCase() === "APPROVED").map((m) => m.nome);
  },
});

export function modelosAprovados(): Promise<ReadonlySet<string>> {
  return cacheAprovados.aprovados();
}

/**
 * Manda pelo `_v2` se aprovado; senão — ou se o envio pelo `_v2` falhar —
 * pelo antigo. Os dois têm as MESMAS variáveis (recado, convite).
 */
async function comTransicao(novo: string, antigo: string, enviar: (nome: string) => Promise<Envio>): Promise<Envio> {
  const aprovados = await modelosAprovados().catch(() => null);
  const nome = escolherModelo(novo, antigo, aprovados);
  const envio = await enviar(nome);
  if (envio.ok || nome === antigo) return envio;
  console.warn("[assessor] modelo de Utilidade falhou; vai o antigo", { modelo: nome, erro: envio.erro });
  return enviar(antigo);
}

/**
 * O convite por modelo (08/12): no 1º contato com o número, o de apresentação,
 * se aprovado; se não (ou se falhar), o `m4_convite_v2` → o antigo, como antes.
 */
async function conviteEmModelo(primeiroContato: boolean, enviar: (nome: string) => Promise<Envio>): Promise<Envio> {
  if (primeiroContato) {
    const aprovados = await modelosAprovados().catch(() => null);
    if (aprovados?.has(TEMPLATE_CONVITE_APRESENTACAO)) {
      const envio = await enviar(TEMPLATE_CONVITE_APRESENTACAO);
      if (envio.ok) return envio;
      console.warn("[assessor] convite com apresentação falhou; vai o de sempre", { erro: envio.erro });
    }
  }
  return comTransicao(TEMPLATE_CONVITE_UTIL, TEMPLATE_CONVITE, enviar);
}

/** O recado INTERNO fora da janela: `m4_recado_v2` (Utilidade) se aprovado, senão `m4_recado`. */
function enviarRecadoInterno(para: string, deNome: string, texto: string): Promise<Envio> {
  return comTransicao(TEMPLATE_RECADO_UTIL, TEMPLATE_RECADO, (nome) => enviarTemplateAssessor(para, nome, [deNome, umaLinha(texto)]));
}

async function enviarTemplateUrlAssessor(para: string, nome: string, params: string[], sufixos: string[]): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppTemplateUrlButtons(para, nome, "pt_BR", params, sufixos, { phoneNumberId }));
}

/** Modelo de rota com a transição (07/12): o `_v2` se aprovado na Meta, senão a `reserva` (o antigo, com os params dele). */
function enviarRotaComTransicao(para: string, nome: string, params: string[], sufixos: string[], reserva?: { nome: string; params: string[] }): Promise<Envio> {
  if (!reserva) return enviarTemplateUrlAssessor(para, nome, params, sufixos);
  return comTransicao(nome, reserva.nome, (n) =>
    n === nome ? enviarTemplateUrlAssessor(para, nome, params, sufixos) : enviarTemplateUrlAssessor(para, reserva.nome, reserva.params, sufixos),
  );
}

async function enviarBotoesAssessor(para: string, corpo: string, botoes: { id: string; titulo: string }[], citar?: string): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppButtons(para, corpo, botoes.map((b) => ({ id: b.id, title: b.titulo })), { phoneNumberId, replyTo: citar }));
}

async function enviarTemplateBotoesAssessor(para: string, nome: string, params: string[], payloads: string[]): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppTemplateQuickReplies(para, nome, "pt_BR", params, payloads, { phoneNumberId }));
}

async function enviarLinkAssessor(para: string, corpo: string, rotulo: string, url: string): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  return paraEnvio(await sendWhatsAppCtaUrl(para, corpo, rotulo, url, { phoneNumberId }));
}

type LugarGoogle = { nome: string; endereco: string; lat: number; lng: number };

/** Texto → lugares pelo Google Places (a chave de servidor do Estudo de ponto). `[]` se não achou ou falhou. */
async function buscarNoGoogle(texto: string, max: number): Promise<LugarGoogle[]> {
  const chave = process.env.GOOGLE_PLACES_SERVER_KEY;
  if (!chave) return [];
  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": chave,
        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location",
      },
      body: JSON.stringify({ textQuery: texto, languageCode: "pt-BR", regionCode: "BR", maxResultCount: max }),
    });
    if (!res.ok) {
      console.error("[assessor] Google Places", res.status);
      return [];
    }
    const lista = (((await res.json()) as any)?.places ?? []) as any[];
    return lista
      .filter((p) => p?.location && p?.formattedAddress)
      .map((p) => ({
        nome: String(p.displayName?.text ?? p.formattedAddress),
        endereco: String(p.formattedAddress).replace(/, Brasil$/, ""),
        lat: p.location.latitude,
        lng: p.location.longitude,
      }));
  } catch (e) {
    console.error("[assessor] Google Places", String(e));
    return [];
  }
}

async function localizar(endereco: string): Promise<{ lat: number; lng: number; endereco: string } | null> {
  const coord = /^(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)$/.exec(endereco.trim());
  if (coord) return { lat: Number(coord[1]), lng: Number(coord[2]), endereco: "Localização enviada" };
  const [p] = await buscarNoGoogle(endereco, 1);
  return p ? { lat: p.lat, lng: p.lng, endereco: p.endereco } : null;
}

async function enviarLocalAssessor(para: string, endereco: string, nome: string): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  const l = await localizar(endereco);
  if (!l) return { ok: false, erro: "endereço não encontrado no mapa" };
  return paraEnvio(await sendWhatsAppLocation(para, { latitude: l.lat, longitude: l.lng, name: nome.slice(0, 100), address: l.endereco }, { phoneNumberId }));
}

async function enviarListaAssessor(para: string, corpo: string, lista: ListaWhats, citar?: string): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  const secoes = lista.secoes.map((s) => ({
    title: s.titulo,
    rows: s.linhas.map((l) => ({ id: l.id, title: l.titulo, description: l.descricao })),
  }));
  return paraEnvio(await sendWhatsAppList(para, corpo, lista.botao, secoes, { phoneNumberId, replyTo: citar }));
}

/**
 * `conta`: o telefone de quem conectou a própria agenda, `null` = só os da
 * agenda do M4, ausente = de todas as contas (as rotinas avisam todo mundo).
 */
async function listarCompromissosEntre(inicio: Date, fim: Date, conta?: string | null): Promise<CompromissoAssessor[]> {
  let q = db()
    .from("assessor_compromissos")
    .select(COLUNAS_COMPROMISSO)
    .is("cancelado_em", null)
    .gte("inicio", inicio.toISOString())
    .lt("inicio", fim.toISOString());
  if (conta === null) q = q.is("conta_telefone", null);
  else if (conta !== undefined) q = q.eq("conta_telefone", conta);
  const linhas = exigir(await q.order("inicio").limit(500), "listar compromissos") as any[];
  return linhas.map(compromissoDe);
}

/**
 * Desliga a agenda PRÓPRIA de uma pessoa — pelo comando dela no WhatsApp, ou
 * pelo botão do admin no painel. Revoga no Google ANTES de marcar (depois de
 * marcada, o token não é mais lido). Nada se apaga. `false` = não havia.
 */
export async function desconectarAgendaPropria(telefone: string): Promise<boolean> {
  // A conta inteira: o Google não revoga um escopo só (os outros conectores saem junto).
  if (!(await linhaGoogleDe(telefone))) return false;
  await revogarConta(telefone).catch((e) => console.error("[assessor] revogar no Google falhou", String(e)));
  exigir(
    await db()
      .from("assessor_google_contas")
      .update({ desconectado_em: new Date().toISOString(), atualizado_em: new Date().toISOString() })
      .eq("telefone", telefone),
    "desconectar a agenda",
  );
  return true;
}

// ── Quem é de fora do M4 ─────────────────────────────────────────────────

const COLUNAS_EXTERNO =
  "id, telefone, nome, criado_por, wa_id, apresentado_em, bloqueado_em, email, esquecido_em, vinculado_a, nao_e";
const COLUNAS_CONVITE = "id, codigo, externo_id, compromisso_id, criado_por, estado, link_enviado_em, cobrado_em, criado_em, deslocamento, aguarda_endereco";
const CONVITE_ABERTO = ["aguardando_contato", "enviado", "confirmado"];

function externoDe(l: any): Externo {
  return {
    id: l.id,
    telefone: l.telefone,
    nome: l.nome,
    criadoPor: l.criado_por,
    waId: l.wa_id ?? null,
    apresentadoEm: l.apresentado_em ? new Date(l.apresentado_em) : null,
    bloqueadoEm: l.bloqueado_em ? new Date(l.bloqueado_em) : null,
    email: l.email ?? null,
    esquecidoEm: l.esquecido_em ? new Date(l.esquecido_em) : null,
    vinculadoA: l.vinculado_a ?? null,
    naoE: Array.isArray(l.nao_e) ? l.nao_e : [],
  };
}

// ── As propostas que esperam «sim» (o atendimento e a rotina usam as mesmas) ──

async function pendenciaAguardando(telefone: string, agora: Date): Promise<Pendencia | null> {
  const linhas = exigir(
    await db()
      .from("assessor_pendencias")
      .select("id, telefone, dados, resumo, expira_em")
      .eq("telefone", telefone)
      .eq("estado", "aguardando")
      .limit(1),
    "ler proposta",
  ) as any[];
  const l = linhas[0];
  if (!l) return null;
  if (new Date(l.expira_em).getTime() <= agora.getTime()) {
    exigir(
      await db()
        .from("assessor_pendencias")
        .update({ estado: "expirada", resolvida_em: agora.toISOString() })
        .eq("id", l.id)
        .eq("estado", "aguardando"),
      "expirar proposta",
    );
    return null;
  }
  return {
    id: l.id,
    telefone: l.telefone,
    proposta: l.dados as Proposta,
    resumo: l.resumo,
    expiraEm: new Date(l.expira_em),
  } satisfies Pendencia;
}

async function registrarProposta(telefone: string, proposta: Proposta, resumo: string, expiraEm: Date): Promise<void> {
  exigir(
    await db()
      .from("assessor_pendencias")
      .update({ estado: "substituida", resolvida_em: new Date().toISOString() })
      .eq("telefone", telefone)
      .eq("estado", "aguardando"),
    "substituir proposta",
  );
  exigir(
    await db().from("assessor_pendencias").insert({
      telefone,
      acao: proposta.acao,
      dados: proposta,
      resumo,
      expira_em: expiraEm.toISOString(),
    }),
    "gravar proposta",
  );
}

/**
 * As permissões gravadas desta pessoa. Falha de leitura vira `null` (não
 * lista vazia): o núcleo usa o padrão, que sempre pede «sim».
 */
async function lerPermissoes(telefone: string): Promise<PermissoesGravadas | null> {
  const { data, error } = await db().from("assessor_permissoes").select("chave, modo").eq("telefone", telefone);
  if (error) {
    console.error("[assessor] ler permissões", { erro: error.message });
    return null;
  }
  return permissoesDe(data as { chave: unknown; modo: unknown }[]);
}

async function salvarPermissao(telefone: string, chave: ChavePermissao, modo: ModoPermissao): Promise<void> {
  exigir(
    await db()
      .from("assessor_permissoes")
      .upsert(
        { telefone, chave, modo, atualizado_em: new Date().toISOString(), atualizado_por: telefone },
        { onConflict: "telefone,chave" },
      ),
    "gravar permissão",
  );
}

async function descartarProposta(telefone: string): Promise<boolean> {
  const linhas = exigir(
    await db()
      .from("assessor_pendencias")
      .update({ estado: "descartada", resolvida_em: new Date().toISOString() })
      .eq("telefone", telefone)
      .eq("estado", "aguardando")
      .select("id"),
    "descartar proposta",
  ) as any[];
  return linhas.length > 0;
}

/**
 * O cadastro do M4, para conferir contra os contatos de fora: os perfis
 * APROVADOS e não arquivados (telefone e e-mail do cadastro) e a lista do Matheus IV
 * (quem não tem perfil com aquele telefone). Um telefone aparece uma vez só.
 */
async function pessoasDoM4(): Promise<PessoaM4[]> {
  const [perfis, nums] = await Promise.all([
    db().from("profiles").select("id, display_name, phone, email").eq("status", "approved").is("archived_at", null),
    db().from("assessor_numeros").select("telefone, nome").eq("ativo", true),
  ]);
  const lista: PessoaM4[] = [];
  const vistos = new Set<string>();
  for (const p of exigir(perfis, "listar perfis do M4") as any[]) {
    const nome = String(p.display_name ?? "").trim();
    if (!nome) continue;
    const digitos = String(p.phone ?? "").replace(/\D+/g, "");
    const telefone = /^[0-9]{10,15}$/.test(digitos) ? digitos : null;
    const email = String(p.email ?? "").trim().toLowerCase() || null;
    if (telefone) variantesTelefone(telefone).forEach((v) => vistos.add(v));
    lista.push({ chave: `perfil:${p.id}`, nome, telefone, email: email?.includes("@") ? email : null });
  }
  for (const n of exigir(nums, "listar números") as any[]) {
    if (variantesTelefone(n.telefone).some((v) => vistos.has(v))) continue;
    variantesTelefone(n.telefone).forEach((v) => vistos.add(v));
    lista.push({ chave: `numero:${n.telefone}`, nome: n.nome, telefone: n.telefone, email: null });
  }
  return lista;
}

/** O que é do TELEFONE vale em todas as linhas dele (de todos os donos): o `wa_id` e o «não receber mais». */
async function atualizarPorTelefone(telefone: string, campos: { waId?: string; bloqueadoEm?: Date | null }): Promise<void> {
  const linha: Record<string, unknown> = { atualizado_em: new Date().toISOString() };
  if (campos.waId !== undefined) linha.wa_id = campos.waId;
  if (campos.bloqueadoEm !== undefined) linha.bloqueado_em = campos.bloqueadoEm ? campos.bloqueadoEm.toISOString() : null;
  exigir(
    await db().from("assessor_externos").update(linha).in("telefone", variantesTelefone(telefone)),
    "atualizar o telefone de quem é de fora",
  );
}

function conviteDe(l: any): Convite {
  return {
    id: l.id,
    codigo: l.codigo,
    externoId: l.externo_id,
    compromissoId: l.compromisso_id,
    criadoPor: l.criado_por,
    estado: l.estado,
    linkEnviadoEm: l.link_enviado_em ? new Date(l.link_enviado_em) : null,
    cobradoEm: l.cobrado_em ? new Date(l.cobrado_em) : null,
    criadoEm: new Date(l.criado_em),
    deslocamento: l.deslocamento ?? null,
    aguardaEndereco: Boolean(l.aguarda_endereco),
  };
}

async function externoPorId(id: string): Promise<Externo | null> {
  if (!UUID_RE.test(id)) return null;
  const l = exigir(await db().from("assessor_externos").select(COLUNAS_EXTERNO).eq("id", id).maybeSingle(), "ler contato de fora");
  return l ? externoDe(l) : null;
}

let numeroDoTheoCache: string | null = null;

/**
 * Para quem é de fora: texto livre se a pessoa escreveu ao Matheus IV nas últimas
 * 24 h; fora disso, o template de recado («{{1}} pediu para avisar: {{2}}»).
 * Vai para o `wa_id` que ela usou, se houver (o nono dígito).
 */
async function enviarAoExterno(e: Externo, deNome: string, texto: string, livre?: string, extra?: ExtraDoAviso): Promise<Envio> {
  const ultima = exigir(
    await db()
      .from("assessor_mensagens")
      .select("criado_em")
      .in("telefone", variantesTelefone(e.telefone))
      .eq("direcao", "entrada")
      .order("criado_em", { ascending: false })
      .limit(1),
    "ler a última mensagem de quem é de fora",
  ) as any[];
  const janelaAberta = ultima.length > 0 && Date.now() - new Date(ultima[0].criado_em).getTime() < JANELA_WHATSAPP_MS;
  const para = e.waId ?? e.telefone;
  const corpo = livre ?? textoDoRecado(deNome, texto, e.nome);
  const via = viaDoAvisoAoExterno({
    janelaAberta,
    temModelo: !!extra?.modelo,
    temAcao: !!extra?.acao,
    tamanhoDoCorpo: corpo.length,
    modeloComRota: (extra?.modelo?.sufixos.length ?? 0) >= 2,
  });
  let envio: Envio;
  let registrado = corpo;
  let foiModelo = false;
  if (via === "modelo") {
    // O modelo próprio (aviso antes da reunião). Falhou — ainda não aprovado, por exemplo — cai no recado.
    const m = extra!.modelo!;
    envio = await enviarRotaComTransicao(para, m.nome, m.params.map(umaLinha), m.sufixos, m.reserva && { nome: m.reserva.nome, params: m.reserva.params.map(umaLinha) });
    if (envio.ok) {
      registrado = m.texto;
      foiModelo = true;
    } else if (janelaAberta) {
      // Na janela, sem o modelo (ainda não aprovado): o texto livre, com o link curto — e o pino depois.
      envio = await enviarTexto(para, corpo);
    } else {
      console.warn("[assessor] modelo do aviso a quem é de fora falhou; vai o recado", { modelo: m.nome, erro: envio.erro });
      envio = await enviarTemplateAssessor(para, TEMPLATE_RECADO, [deNome, umaLinha(texto)]);
    }
  } else if (via === "recado") envio = await enviarTemplateAssessor(para, TEMPLATE_RECADO, [deNome, umaLinha(texto)]);
  else if (via === "link") {
    envio = await enviarLinkAssessor(para, corpo, extra!.acao!.rotulo, extra!.acao!.url);
    if (!envio.ok) envio = await enviarTexto(para, corpo);
  } else envio = await enviarTexto(para, corpo);
  await registrarSaida(e.telefone, registrado, envio);
  if (janelaAberta && envio.ok && !foiModelo && extra?.endereco) {
    const pino = await enviarLocalAssessor(para, extra.endereco, extra.nomeDoLocal ?? extra.endereco).catch(() => null);
    if (pino?.ok) await registrarSaida(e.telefone, `📍 ${extra.endereco}`, pino);
  }
  return envio;
}

/**
 * O convite de reunião a quem é de fora, escrito pelo Matheus IV: na janela de
 * 24 h, `corpo` com botões comuns; fora dela, o template de convite com os ids
 * dos botões como payload (o webhook lê igual). Vai para o `wa_id`, se houver.
 */
async function convidarExterno(
  e: Externo,
  corpo: string,
  params: string[],
  botoes: { id: string; titulo: string }[],
  modelo?: string,
): Promise<Envio> {
  const phoneNumberId = numeroDoAssessor();
  if (!phoneNumberId) return { ok: false, erro: "META_WA_ASSESSOR_PHONE_NUMBER_ID ausente" };
  const ultima = exigir(
    await db()
      .from("assessor_mensagens")
      .select("criado_em")
      .in("telefone", variantesTelefone(e.telefone))
      .eq("direcao", "entrada")
      .order("criado_em", { ascending: false })
      .limit(1),
    "ler a última mensagem de quem é de fora",
  ) as any[];
  const janelaAberta = ultima.length > 0 && Date.now() - new Date(ultima[0].criado_em).getTime() < JANELA_WHATSAPP_MS;
  const para = e.waId ?? e.telefone;
  const envio = janelaAberta
    ? paraEnvio(await sendWhatsAppButtons(para, corpo, botoes.map((b) => ({ id: b.id, title: b.titulo })), { phoneNumberId }))
    : modelo
      ? // Modelo próprio (a remarcação, 07/12): os payloads são os ids dos botões, na ordem.
        paraEnvio(await sendWhatsAppTemplateQuickReplies(para, modelo, "pt_BR", params.map(umaLinha), botoes.map((b) => b.id), { phoneNumberId }))
      : await conviteEmModelo(!e.apresentadoEm, async (nome) =>
          // O `_v2` e o de apresentação têm 2 botões (sem «Não receber mais»); o antigo, 3 — os payloads seguem a ordem do modelo.
          paraEnvio(
            await sendWhatsAppTemplateQuickReplies(para, nome, "pt_BR", params.map(umaLinha), payloadsDoConvite(nome, botoes), { phoneNumberId }),
          ),
        );
  await registrarSaida(e.telefone, corpo, envio);
  return envio;
}

/** A conta Google ligada desta pessoa (qualquer conector), ou `null`. */
async function linhaGoogleDe(telefone: string): Promise<{ email: string; calendar_id: string; escopos: string[] } | null> {
  return exigir(
    await db()
      .from("assessor_google_contas")
      .select("email, calendar_id, escopos")
      .eq("telefone", telefone)
      .is("desconectado_em", null)
      .maybeSingle(),
    "ler a conta Google",
  ) as any;
}

/**
 * A agenda PRÓPRIA de uma pessoa, se conectada. Desde 06/12 a conta pode ter
 * só outros conectores (Contatos, Gmail…): sem o escopo da agenda, ela segue
 * na agenda do M4.
 */
export async function contaGoogleDe(telefone: string): Promise<{ email: string; calendarId: string } | null> {
  const l = await linhaGoogleDe(telefone);
  if (!l || !conectoresLigados(l.escopos).agenda) return null;
  return { email: l.email, calendarId: l.calendar_id };
}

/** A conta Google desta pessoa, o que está ligado e as APIs (as ferramentas dos conectores). */
export async function googleDaPessoa(telefone: string): Promise<(PortaGoogle & { tipo: ClienteGoogle }) | null> {
  const l = await linhaGoogleDe(telefone);
  if (!l) return null;
  return { email: l.email, tipo: clienteDoEmail(l.email), ligados: conectoresLigados(l.escopos), servicos: servicosGoogle(telefone) };
}

/** O e-mail do cadastro do M4 desta pessoa (perfil aprovado com o mesmo telefone), ou `null`. */
export async function emailDoCadastro(telefone: string): Promise<string | null> {
  const linhas = exigir(
    await db()
      .from("profiles")
      .select("phone, email")
      .eq("status", "approved")
      .is("archived_at", null)
      .not("phone", "is", null)
      .not("email", "is", null),
    "ler o e-mail do cadastro",
  ) as any[];
  const meus = new Set(variantesTelefone(telefone));
  const achado = linhas.find((l) => variantesTelefone(String(l.phone ?? "").replace(/\D+/g, "")).some((v) => meus.has(v)));
  return achado?.email ? String(achado.email).trim().toLowerCase() : null;
}

/**
 * Qual login usar para ligar um conector: o da conta já ligada (o refresh
 * token só vale no cliente que o emitiu); sem conta, o que a pessoa escolheu
 * no app; sem escolha, o domínio do e-mail do cadastro dela.
 */
export async function clienteParaLigar(telefone: string, pedido: ClienteGoogle | null): Promise<ClienteGoogle> {
  const atual = await linhaGoogleDe(telefone);
  if (atual) return clienteDoEmail(atual.email);
  if (pedido) return pedido;
  return clienteDoEmail(await emailDoCadastro(telefone).catch(() => null));
}

/**
 * O link para ligar UM conector, pelo app: só os escopos dele no cliente
 * escolhido, state de uso único (10 min, por hash) com conector e cliente na
 * frente. Interno: o Google só mostra contas da M4 (`hd`). Já havendo conta
 * ligada, o Google abre nela (`login_hint`).
 */
export async function linkDoConector(
  telefone: string,
  conector: PedidoGoogle,
  cliente: ClienteGoogle,
  origem: string,
  peloWhatsapp = false,
): Promise<string> {
  const state = stateComConector(conector, cliente, randomBytes(32).toString("base64url"), peloWhatsapp);
  exigir(
    await db().from("assessor_oauth_estados").insert({
      estado_hash: createHash("sha256").update(state).digest("hex"),
      telefone,
      expira_em: new Date(Date.now() + 10 * 60_000).toISOString(),
    }),
    "criar o link do conector",
  );
  const atual = await linhaGoogleDe(telefone);
  return urlDeConsentimento(`${origem}${CAMINHO_RETORNO_GOOGLE}`, state, cliente === "interno" ? DOMINIO_GOOGLE : undefined, {
    escopos: escoposDoPedido(conector, cliente),
    loginHint: atual?.email ?? null,
    cliente,
  });
}

/** `origem`: a origem pública da requisição — o link de «conectar minha agenda» volta para ela. */
export function criarDepsAssessor(origem: string): DepsAssessor {
  return {
    agora: () => new Date(),

    async buscarRemetente(de) {
      const linhas = exigir(
        await db()
          .from("assessor_numeros")
          .select("telefone, nome, papel, pode_avisar, pode_externos")
          .in("telefone", variantesTelefone(de))
          .eq("ativo", true)
          .limit(1),
        "buscar remetente",
      ) as any[];
      const l = linhas[0];
      return l
        ? { telefone: l.telefone, nome: l.nome, papel: l.papel, podeAvisar: l.pode_avisar === true, podeExternos: l.pode_externos === true }
        : null;
    },

    async registrarEntrada(m, telefone, estado, guardarTexto) {
      const { error } = await db().from("assessor_mensagens").insert({
        wamid: m.wamid,
        telefone,
        direcao: "entrada",
        tipo: m.tipo,
        texto: guardarTexto ? m.texto : null,
        estado,
      });
      if (error?.code === "23505") return false; // reentrega da Meta
      if (error) throw new Error(`registrar entrada: ${error.message}`);
      if (estado === "recebida") {
        exigir(
          await db().from("assessor_numeros").update({ wa_id: m.de }).eq("telefone", telefone),
          "guardar wa_id",
        );
      }
      return true;
    },

    async marcarEntrada(wamid, estado, erro) {
      exigir(
        await db().from("assessor_mensagens").update({ estado, erro: erro ?? null }).eq("wamid", wamid),
        "marcar entrada",
      );
    },

    config: lerConfig,

    async contarEntradas24h(telefone, agora) {
      const { count, error } = await db()
        .from("assessor_mensagens")
        .select("id", { count: "exact", head: true })
        .eq("telefone", telefone)
        .eq("direcao", "entrada")
        .gte("criado_em", new Date(agora.getTime() - 24 * 3_600_000).toISOString());
      if (error) throw new Error(`contar mensagens: ${error.message}`);
      return count ?? 0;
    },

    async mensagemCitada(telefone, wamid) {
      const { data, error } = await db()
        .from("assessor_mensagens")
        .select("texto")
        .eq("telefone", telefone)
        .eq("wamid", wamid)
        .not("texto", "is", null)
        .limit(1)
        .maybeSingle();
      if (error) {
        console.error("[assessor] ler a mensagem citada", error.message);
        return null;
      }
      return (data as { texto: string } | null)?.texto ?? null;
    },
    async historico(telefone, desde, limite, ignorarWamid) {
      const linhas = exigir(
        await db()
          .from("assessor_mensagens")
          .select("wamid, direcao, texto, estado")
          .eq("telefone", telefone)
          .gte("criado_em", desde.toISOString())
          .not("texto", "is", null)
          .order("criado_em", { ascending: false })
          .limit(limite + 1),
        "ler histórico",
      ) as any[];
      return linhas
        .filter((l) => l.wamid !== ignorarWamid)
        // Resposta que não chegou à pessoa não faz parte da conversa.
        .filter((l) => l.direcao === "entrada" || l.estado === "enviada")
        .slice(0, limite)
        .reverse()
        .map((l) => ({ direcao: l.direcao, texto: l.texto }));
    },

    pendenciaAguardando,

    async moverPendencia(id, de, para, erro) {
      const linhas = exigir(
        await db()
          .from("assessor_pendencias")
          .update({ estado: para, resolvida_em: new Date().toISOString(), ...(erro ? { erro } : {}) })
          .eq("id", id)
          .eq("estado", de)
          .select("id"),
        "mover proposta",
      ) as any[];
      return linhas.length > 0;
    },

    registrarProposta,

    descartarProposta,

    permissoes: lerPermissoes,

    salvarPermissao,

    listarCompromissos: (inicio, fim, conta) => listarCompromissosEntre(inicio, fim, conta),

    async buscarCompromisso(id) {
      if (!UUID_RE.test(id)) return null;
      const l = exigir(
        await db()
          .from("assessor_compromissos")
          .select(COLUNAS_COMPROMISSO)
          .eq("id", id)
          .is("cancelado_em", null)
          .maybeSingle(),
        "buscar compromisso",
      );
      return l ? compromissoDe(l) : null;
    },

    async buscarCompromissoPorEvento(googleEventId) {
      const linhas = exigir(
        await db()
          .from("assessor_compromissos")
          .select(COLUNAS_COMPROMISSO)
          .eq("google_event_id", googleEventId)
          .is("cancelado_em", null)
          .limit(1),
        "buscar compromisso pelo evento",
      ) as any[];
      return linhas[0] ? compromissoDe(linhas[0]) : null;
    },

    preferencias: lerPreferencias,

    async salvarPreferencias(telefone, parcial) {
      const linha: Record<string, unknown> = { telefone, atualizado_em: new Date().toISOString() };
      if ("lembretesMinutos" in parcial) linha.lembretes_minutos = parcial.lembretesMinutos;
      if ("lembrarAgendaToda" in parcial) linha.lembrar_agenda_toda = parcial.lembrarAgendaToda;
      if ("horaDeSairAgendaToda" in parcial) linha.hora_de_sair_agenda_toda = parcial.horaDeSairAgendaToda;
      if ("resumoDia" in parcial) linha.resumo_dia = parcial.resumoDia;
      if ("resumoNoite" in parcial) linha.resumo_noite = parcial.resumoNoite;
      if ("resumoSemana" in parcial) linha.resumo_semana = parcial.resumoSemana;
      if ("resumoDias" in parcial) linha.resumo_dias = parcial.resumoDias;
      const l = exigir(
        await db()
          .from("assessor_preferencias")
          .upsert(linha, { onConflict: "telefone" })
          .select(COLUNAS_PREFERENCIAS)
          .single(),
        "salvar preferências",
      );
      return preferenciasDe(l);
    },

    async alterarLembreteCompromisso(id, minutos) {
      exigir(
        await db()
          .from("assessor_compromissos")
          .update({ lembretes_minutos: minutos, atualizado_em: new Date().toISOString() })
          .eq("id", id),
        "alterar lembrete",
      );
    },

    async alterarLembreteGoogle(calendarId, googleEventId, minutos, telefone) {
      exigir(
        await db().from("assessor_lembretes_google").upsert(
          {
            calendar_id: calendarId,
            google_event_id: googleEventId,
            lembretes_minutos: minutos,
            definido_por_telefone: telefone,
            atualizado_em: new Date().toISOString(),
          },
          { onConflict: "calendar_id,google_event_id" },
        ),
        "alterar lembrete do evento",
      );
    },

    async gravarCompromisso(c) {
      exigir(
        await db().from("assessor_compromissos").insert({
          google_event_id: c.googleEventId,
          calendar_id: c.calendarId,
          titulo: c.titulo,
          inicio: c.inicio.toISOString(),
          fim: c.fim.toISOString(),
          local: c.local,
          criado_por_telefone: c.criadoPorTelefone,
          lembretes_minutos: c.lembretesMinutos,
          conta_telefone: c.contaTelefone ?? null,
          convidados: c.convidados ?? null,
          rota_telefones: c.rotaTelefones ?? null,
        }),
        "gravar compromisso",
      );
    },

    async trocarLocalDoCompromisso(id, local) {
      exigir(
        await db().from("assessor_compromissos").update({ local, atualizado_em: new Date().toISOString() }).eq("id", id),
        "trocar o local do compromisso",
      );
    },

    async remarcarCompromisso(id, inicio, fim) {
      exigir(
        await db()
          .from("assessor_compromissos")
          .update({
            inicio: inicio.toISOString(),
            fim: fim.toISOString(),
            atualizado_em: new Date().toISOString(),
          })
          .eq("id", id),
        "remarcar compromisso",
      );
    },

    async cancelarCompromisso(id, quando) {
      exigir(
        await db()
          .from("assessor_compromissos")
          .update({ cancelado_em: quando.toISOString(), atualizado_em: new Date().toISOString() })
          .eq("id", id),
        "cancelar compromisso",
      );
    },

    agendaDa: agendaDaConta,

    contaGoogle: contaGoogleDe,
    googleDaPessoa,

    async conectarAgenda(telefone) {
      // O mesmo desenho da conexão do painel: só o HASH do state, uma vez, por 10 min — aqui, de uma pessoa.
      const state = randomBytes(32).toString("base64url");
      exigir(
        await db().from("assessor_oauth_estados").insert({
          estado_hash: createHash("sha256").update(state).digest("hex"),
          telefone,
          expira_em: new Date(Date.now() + 10 * 60_000).toISOString(),
        }),
        "criar o link de conexão",
      );
      return urlDeConsentimento(`${origem}${CAMINHO_RETORNO_GOOGLE}`, state, DOMINIO_GOOGLE);
    },

    desconectarAgenda: desconectarAgendaPropria,

    async linkDoGoogle(telefone, pedido) {
      const cliente = await clienteParaLigar(telefone, null);
      if (!clientePronto(cliente)) {
        return {
          indisponivel:
            cliente === "publico"
              ? `Conectar conta Google de fora da M4 chega em breve. Por enquanto, só a sua conta @${DOMINIO_GOOGLE}.`
              : "A conexão com o Google ainda não foi configurada no M4. Avise quem administra.",
        };
      }
      return { url: await linkDoConector(telefone, pedido, cliente, origem, true), cliente };
    },
    conversar,

    async transcreverAudio(midia) {
      // Nunca lança: o que der errado vira um motivo que a pessoa entende.
      try {
        const baixado = await downloadWhatsAppMedia(midia.id);
        if (!baixado.ok) {
          return baixado.error === "media_too_large"
            ? { ok: false, motivo: "longo" }
            : { ok: false, motivo: "falha", detalhe: `download: ${baixado.error}` };
        }
        const audio = await prepararAudio(baixado.bytes, midia.mimeType ?? baixado.mimeType);
        if (!audio.ok) return { ok: false, motivo: audio.motivo, detalhe: audio.detalhe };
        return { ok: true, texto: await transcrever(audio) };
      } catch (e) {
        return { ok: false, motivo: "falha", detalhe: e instanceof Error ? e.message : String(e) };
      }
    },

    async guardarTranscricao(wamid, texto) {
      exigir(
        await db().from("assessor_mensagens").update({ texto }).eq("wamid", wamid),
        "guardar transcrição",
      );
    },

    contatos: contatosParaRecado,

    async buscarExternos(de) {
      // De TODOS os donos: a mesma pessoa pode estar na agenda de mais de uma pessoa do M4.
      const [porTelefone, porWaId] = await Promise.all([
        db().from("assessor_externos").select(COLUNAS_EXTERNO).in("telefone", variantesTelefone(de)).limit(50),
        db().from("assessor_externos").select(COLUNAS_EXTERNO).eq("wa_id", de).limit(50),
      ]);
      const linhas = [
        ...(exigir(porTelefone, "buscar contato de fora") as any[]),
        ...(exigir(porWaId, "buscar contato de fora pelo wa_id") as any[]),
      ];
      return [...new Map(linhas.map((l) => [l.id, externoDe(l)])).values()];
    },

    buscarExternoPorId: externoPorId,

    async externos(criadoPor) {
      const linhas = exigir(
        await db().from("assessor_externos").select(COLUNAS_EXTERNO).eq("criado_por", criadoPor).order("nome").limit(500),
        "listar contatos de fora",
      ) as any[];
      return linhas.map(externoDe);
    },

    async salvarExterno(e) {
      // O que é do telefone vem das outras linhas dele: o `wa_id` e o «não receber mais».
      const outras = exigir(
        await db().from("assessor_externos").select("wa_id, bloqueado_em").in("telefone", variantesTelefone(e.telefone)),
        "ler o telefone de quem é de fora",
      ) as any[];
      const linha: Record<string, unknown> = {
        telefone: e.telefone,
        nome: e.nome,
        criado_por: e.criadoPor,
        // Guardar de novo traz de volta um contato esquecido.
        esquecido_em: null,
        atualizado_em: new Date().toISOString(),
      };
      if (e.email !== undefined) linha.email = e.email;
      const waId = outras.find((o) => o.wa_id)?.wa_id;
      if (waId) linha.wa_id = waId;
      const bloqueado = outras.find((o) => o.bloqueado_em)?.bloqueado_em;
      if (bloqueado) linha.bloqueado_em = bloqueado;
      const l = exigir(
        await db()
          .from("assessor_externos")
          // Único por DONO e telefone (0069): cada pessoa tem a sua agenda de contatos de fora.
          .upsert(linha, { onConflict: "criado_por,telefone" })
          .select(COLUNAS_EXTERNO)
          .single(),
        "gravar contato de fora",
      );
      return externoDe(l);
    },

    async atualizarExterno(id, campos) {
      exigir(
        await db()
          .from("assessor_externos")
          .update({ apresentado_em: campos.apresentadoEm.toISOString(), atualizado_em: new Date().toISOString() })
          .eq("id", id),
        "atualizar contato de fora",
      );
    },

    atualizarPorTelefone,

    async esquecerExterno(id) {
      const agora = new Date().toISOString();
      exigir(await db().from("assessor_externos").update({ esquecido_em: agora, atualizado_em: agora }).eq("id", id), "esquecer contato de fora");
    },

    async vincularExterno(id, chave) {
      const agora = new Date().toISOString();
      exigir(
        await db().from("assessor_externos").update({ vinculado_a: chave, vinculado_em: agora, atualizado_em: agora }).eq("id", id),
        "juntar contato de fora ao M4",
      );
    },

    async recusarConciliacao(id, chave) {
      const l = exigir(await db().from("assessor_externos").select("nao_e").eq("id", id).maybeSingle(), "ler contato de fora") as any;
      if (!l) return;
      const naoE: string[] = Array.isArray(l.nao_e) ? l.nao_e : [];
      if (naoE.includes(chave)) return;
      exigir(
        await db()
          .from("assessor_externos")
          .update({ nao_e: [...naoE, chave], atualizado_em: new Date().toISOString() })
          .eq("id", id),
        "anotar que não é a mesma pessoa",
      );
    },

    async ultimoConviteCom(externoIds) {
      if (externoIds.length === 0) return null;
      const linhas = exigir(
        await db()
          .from("assessor_convites")
          .select(COLUNAS_CONVITE)
          .in("externo_id", externoIds)
          .order("criado_em", { ascending: false })
          .limit(1),
        "ler o último convite",
      ) as any[];
      return linhas[0] ? conviteDe(linhas[0]) : null;
    },

    pessoasDoM4,

    async criarConvite(c) {
      // O código é único no banco; numa colisão (rara), tenta outro.
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        const { data, error } = await db()
          .from("assessor_convites")
          .insert({
            codigo: codigoDe(randomBytes(6)),
            externo_id: c.externoId,
            compromisso_id: c.compromissoId,
            criado_por: c.criadoPor,
            deslocamento: c.deslocamento ?? null,
            aguarda_endereco: Boolean(c.aguardaEndereco),
          })
          .select(COLUNAS_CONVITE)
          .single();
        if (!error) return conviteDe(data);
        if (error.code !== "23505") throw new Error(`criar convite: ${error.message}`);
      }
      throw new Error("criar convite: o código colidiu três vezes");
    },

    async buscarConvite(id) {
      if (!UUID_RE.test(id)) return null;
      const l = exigir(await db().from("assessor_convites").select(COLUNAS_CONVITE).eq("id", id).maybeSingle(), "ler convite");
      return l ? conviteDe(l) : null;
    },

    async buscarConvitePorCodigo(codigo) {
      const l = exigir(await db().from("assessor_convites").select(COLUNAS_CONVITE).eq("codigo", codigo).maybeSingle(), "ler convite pelo código");
      return l ? conviteDe(l) : null;
    },

    async convitesDoCompromisso(compromissoId) {
      const linhas = exigir(
        await db().from("assessor_convites").select(COLUNAS_CONVITE).eq("compromisso_id", compromissoId).in("estado", CONVITE_ABERTO),
        "listar convites do compromisso",
      ) as any[];
      return linhas.map(conviteDe);
    },

    async gravarEnderecoDoConvite(conv, compromissoId, local) {
      exigir(
        await db().from("assessor_compromissos").update({ local, atualizado_em: new Date().toISOString() }).eq("id", compromissoId),
        "gravar o endereço do convidado",
      );
      exigir(
        await db().from("assessor_convites").update({ aguarda_endereco: false, atualizado_em: new Date().toISOString() }).eq("id", conv.id),
        "convite: endereço recebido",
      );
    },

    async atualizarConvite(id, campos) {
      const linha: Record<string, unknown> = { estado: campos.estado, atualizado_em: new Date().toISOString() };
      if (campos.deslocamento !== undefined) linha.deslocamento = campos.deslocamento;
      if (campos.aguardaEndereco !== undefined) linha.aguarda_endereco = campos.aguardaEndereco;
      if (campos.zerarAvisos) {
        linha.link_enviado_em = null;
        linha.cobrado_em = null;
      }
      exigir(await db().from("assessor_convites").update(linha).eq("id", id), "atualizar convite");
    },

    async numeroDoTheo() {
      if (numeroDoTheoCache) return numeroDoTheoCache;
      const phoneNumberId = numeroDoAssessor();
      if (!phoneNumberId) return null;
      numeroDoTheoCache = await getWhatsAppDisplayNumber({ phoneNumberId });
      return numeroDoTheoCache;
    },

    enviarBotoes: enviarBotoesAssessor,

    enviarLista: enviarListaAssessor,

    async buscarAviso(id) {
      const { data, error } = await db().from("assessor_avisos").select("telefone, tipo, chave, completo").eq("id", id).maybeSingle();
      if (error) throw new Error(`buscar aviso: ${error.message}`);
      return data ? { telefone: data.telefone, tipo: data.tipo, chave: data.chave, completo: data.completo ?? null } : null;
    },

    enviarAoExterno,

    convidarExterno,

    async combinadosAguardando(telefone) {
      const linhas = exigir(
        await db()
          .from("assessor_tarefas")
          .select(COLUNAS_TAREFA)
          .in("aguarda_telefone", variantesTelefone(telefone))
          .eq("estado", "aberta")
          .order("data", { ascending: true, nullsFirst: false })
          .limit(20),
        "listar pedidos que esperam resposta",
      ) as any[];
      if (linhas.length === 0) return [];
      // Quem pediu é sempre um dono da lista do Matheus IV (só o dono manda recado).
      const donos = exigir(
        await db().from("assessor_numeros").select("telefone, nome").in("telefone", [...new Set(linhas.map((l) => l.telefone))]),
        "ler quem pediu",
      ) as any[];
      const nomeDe = new Map(donos.map((d) => [d.telefone, d.nome]));
      return linhas.map((l) => {
        const t = tarefaDe(l);
        return {
          id: t.id,
          pedido: pedidoDaCobranca(t),
          data: t.data,
          deTelefone: t.telefone,
          deNome: nomeDe.get(t.telefone) ?? "quem pediu",
        };
      });
    },

    async pessoasComEmail() {
      // As mesmas pessoas que recebem recado pelo cadastro: aprovadas e não arquivadas.
      const linhas = exigir(
        await db()
          .from("profiles")
          .select("display_name, email")
          .eq("status", "approved")
          .is("archived_at", null)
          .not("email", "is", null)
          .order("display_name"),
        "listar perfis com e-mail",
      ) as any[];
      return linhas
        .map((l) => ({ nome: String(l.display_name ?? "").trim(), email: String(l.email ?? "").trim().toLowerCase() }))
        .filter((p) => p.nome && p.email.includes("@"));
    },

    gastos: portasGastos,
    enviarRelatorioGastos: (para, telefone, nome, mes) =>
      enviarRelatorioGastosWhats(para, telefone, nome, mes, numeroDoAssessor(), (texto, envio) => registrarSaida(telefone, texto, envio)),

    async anotarTarefa(telefone, t) {
      const l = exigir(
        await db()
          .from("assessor_tarefas")
          .insert({
            telefone,
            texto: t.texto,
            data: t.data,
            hora: t.hora,
            recorrencia: t.recorrencia,
            aguarda_telefone: t.aguarda?.telefone ?? null,
            aguarda_nome: t.aguarda?.nome ?? null,
            modo: t.modo ?? "prazo",
            aguarda_prazo: t.aguardaPrazo ?? false,
            notas: t.notas ?? null,
            reuniao_evento_id: t.reuniao?.eventoId ?? null,
            reuniao_titulo: t.reuniao?.titulo ?? null,
            reuniao_inicio: t.reuniao ? (instanteDeLocal(t.reuniao.inicio)?.toISOString() ?? null) : null,
          })
          .select(COLUNAS_TAREFA)
          .single(),
        "anotar pendência",
      );
      return tarefaDe(l);
    },

    async listarTarefas(telefone) {
      const linhas = exigir(
        await db()
          .from("assessor_tarefas")
          .select(COLUNAS_TAREFA)
          .eq("telefone", telefone)
          .eq("estado", "aberta")
          .order("data", { ascending: true, nullsFirst: false })
          .limit(200),
        "listar pendências",
      ) as any[];
      return linhas.map(tarefaDe);
    },

    async buscarTarefa(id) {
      if (!UUID_RE.test(id)) return null;
      const l = exigir(
        await db().from("assessor_tarefas").select(COLUNAS_TAREFA).eq("id", id).eq("estado", "aberta").maybeSingle(),
        "buscar pendência",
      );
      return l ? tarefaDe(l) : null;
    },

    async atualizarTarefa(id, campos) {
      const agora = new Date().toISOString();
      const linha: Record<string, unknown> = { atualizado_em: agora };
      if ("data" in campos) linha.data = campos.data;
      if ("hora" in campos) linha.hora = campos.hora;
      if ("modo" in campos) linha.modo = campos.modo;
      if ("aguardaPrazo" in campos) linha.aguarda_prazo = campos.aguardaPrazo;
      if ("notas" in campos) linha.notas = campos.notas;
      if (campos.estado) {
        linha.estado = campos.estado;
        linha.resolvida_em = agora;
      }
      exigir(await db().from("assessor_tarefas").update(linha).eq("id", id), "atualizar pendência");
    },

    async enviarRecado(para, deNome, texto, livre, deFora) {
      const d = await destinoDe(para.telefone);
      if (!d) return { ok: false, erro: "número desativado" };
      const corpo = livre ?? textoDoRecado(deNome, texto, para.nome || d.nome);
      // «Recado interno» só entre pessoas do M4: o aviso que vem de quem é de fora segue no `m4_recado`.
      const envio = d.janelaAberta
        ? await enviarTexto(d.para, corpo)
        : deFora
          ? await enviarTemplateAssessor(d.para, TEMPLATE_RECADO, [deNome, umaLinha(texto)])
          : await enviarRecadoInterno(d.para, deNome, texto);
      await registrarSaida(para.telefone, corpo, envio);
      return envio;
    },

    async agendarRecado(r) {
      exigir(
        await db().from("assessor_recados").insert({
          de_telefone: r.de,
          para: r.para,
          texto: r.texto,
          proxima_em: r.proximaEm.toISOString(),
          recorrencia: r.recorrencia,
        }),
        "agendar recado",
      );
    },

    async listarRecados(deTelefone) {
      const linhas = exigir(
        await db()
          .from("assessor_recados")
          .select(COLUNAS_RECADO)
          .eq("de_telefone", deTelefone)
          .eq("estado", "agendado")
          .order("proxima_em")
          .limit(50),
        "listar recados agendados",
      ) as any[];
      return linhas.map(recadoDe);
    },

    async cancelarRecado(id, deTelefone) {
      if (!UUID_RE.test(id)) return false;
      const linhas = exigir(
        await db()
          .from("assessor_recados")
          .update({ estado: "cancelado", atualizado_em: new Date().toISOString() })
          .eq("id", id)
          .eq("de_telefone", deTelefone)
          .eq("estado", "agendado")
          .select("id"),
        "cancelar recado",
      ) as any[];
      return linhas.length > 0;
    },

    enviar: enviarTexto,
    registrarSaida,
    reagir: reagirAssessor,
    buscarLugares: async (texto) => (await buscarNoGoogle(texto, 5)).map(({ nome, endereco }) => ({ nome, endereco })),
    // A corrida do Uber precisa da coordenada (o link da Uber leva latitude/longitude).
    buscarDestinos: (texto) => buscarNoGoogle(texto, 5),
    iphone: (telefone) => portaIphone(telefone),
    enfileirarEscritaIphone: (telefone, pendenciaId, dados) => enfileirarEscritaIphone(telefone, pendenciaId, dados),
    enviarLocal: enviarLocalAssessor,
    enviarTemplateComLinks: enviarRotaComTransicao,

    async temEntradaMaisNova(telefone, wamid) {
      const linhas = exigir(
        await db()
          .from("assessor_mensagens")
          .select("wamid")
          .in("telefone", variantesTelefone(telefone))
          .eq("direcao", "entrada")
          .order("criado_em", { ascending: false })
          .limit(1),
        "ler última entrada",
      ) as any[];
      return linhas.length > 0 && linhas[0].wamid !== wamid;
    },
  };
}

export function criarDepsRotinas(): DepsRotinas {
  return {
    agora: () => new Date(),
    config: lerConfig,
    modelosAprovados,

    async pessoas() {
      const numeros = exigir(
        await db().from("assessor_numeros").select("telefone, nome, papel, wa_id, pode_avisar, pode_externos, avisos_sistema").eq("ativo", true),
        "listar números",
      ) as any[];
      if (numeros.length === 0) return [];
      const telefones = numeros.map((n) => n.telefone);
      const [cfg, contas] = await Promise.all([
        lerConfig(),
        db().from("assessor_google_contas").select("telefone, email, calendar_id").in("telefone", telefones).is("desconectado_em", null),
      ]);
      const contaDe = new Map((exigir(contas, "listar agendas próprias") as any[]).map((g) => [g.telefone, g]));
      // A própria, se conectou; senão a do M4 (se conectada); senão nenhuma.
      const agendaDe = (n: any): AgendaDaPessoa | null => {
        const g = contaDe.get(n.telefone);
        if (g) return { conta: n.telefone, calendarId: g.calendar_id, nome: g.email, visaoCompleta: true };
        if (!cfg.googleConectado) return null;
        return { conta: null, calendarId: cfg.calendarId, nome: cfg.calendarNome ?? cfg.calendarId, visaoCompleta: n.papel === "dono" };
      };
      const prefs = exigir(
        await db().from("assessor_preferencias").select(COLUNAS_PREFERENCIAS).in("telefone", telefones),
        "listar preferências",
      ) as any[];
      const porTelefone = new Map(prefs.map((l) => [l.telefone, l]));
      return Promise.all(
        numeros.map(async (n) => {
          const ultima = exigir(
            await db()
              .from("assessor_mensagens")
              .select("criado_em")
              .eq("telefone", n.telefone)
              .eq("direcao", "entrada")
              .order("criado_em", { ascending: false })
              .limit(1),
            "ler última mensagem",
          ) as any[];
          return {
            telefone: n.telefone,
            nome: n.nome,
            papel: n.papel,
            podeAvisar: n.pode_avisar === true,
            podeExternos: n.pode_externos === true,
            avisosSistema: n.avisos_sistema !== false,
            agenda: agendaDe(n),
            para: n.wa_id ?? n.telefone,
            preferencias: preferenciasDe(porTelefone.get(n.telefone) ?? null),
            ultimaEntrada: ultima[0] ? new Date(ultima[0].criado_em) : null,
          };
        }),
      );
    },

    compromissos: listarCompromissosEntre,
    eventos: (conta, calendarId, de, ate) => agendaDaConta(conta).listarEventos(calendarId, de, ate),

    async lembretesGoogle(calendarId) {
      const linhas = exigir(
        await db()
          .from("assessor_lembretes_google")
          .select("google_event_id, lembretes_minutos")
          .eq("calendar_id", calendarId),
        "ler lembretes do Google",
      ) as any[];
      return new Map(linhas.map((l) => [l.google_event_id, l.lembretes_minutos ?? null]));
    },

    async reivindicar(telefone, tipo, chave) {
      const { error } = await db().from("assessor_avisos").insert({ telefone, tipo, chave });
      if (error?.code === "23505") return false; // já foi, ou outra execução chegou antes
      if (error) throw new Error(`reivindicar aviso: ${error.message}`);
      return true;
    },

    async concluir(telefone, tipo, chave, resultado, erro) {
      exigir(
        await db()
          .from("assessor_avisos")
          .update({ resultado, erro: erro ?? null })
          .eq("telefone", telefone)
          .eq("tipo", tipo)
          .eq("chave", chave),
        "concluir aviso",
      );
    },

    enviarTexto,

    enviarTemplate: enviarTemplateAssessor,
    enviarTemplateComLinks: enviarRotaComTransicao,

    enviarTemplateBotoes: enviarTemplateBotoesAssessor,

    enviarBotoes: enviarBotoesAssessor,

    enviarLink: enviarLinkAssessor,

    enviarLocal: enviarLocalAssessor,

    async guardarCompleta(telefone, tipo, chave, completo) {
      const { data, error } = await db()
        .from("assessor_avisos")
        .update({ completo })
        .eq("telefone", telefone)
        .eq("tipo", tipo)
        .eq("chave", chave)
        .select("id")
        .maybeSingle();
      if (error) {
        console.error("[assessor] guardar a versão completa do aviso", error.message);
        return null;
      }
      return data?.id ?? null;
    },

    destinoRecado: destinoDe,

    eventoDoCompromisso: (c) => agendaDaConta(c.contaTelefone ?? null).buscarEvento(c.calendarId, c.googleEventId),

    async compromissosComConvidados(de, ate) {
      const linhas = exigir(
        await db()
          .from("assessor_compromissos")
          .select(COLUNAS_COMPROMISSO)
          .is("cancelado_em", null)
          .not("convidados", "is", null)
          .gte("inicio", de.toISOString())
          .lt("inicio", ate.toISOString())
          .limit(200),
        "listar compromissos com convidados",
      ) as any[];
      return linhas.map(compromissoDe);
    },

    async convitesAbertos(de, ate) {
      const convites = (exigir(
        // O convite sem resposta de uma reunião que já passou continua «aberto»: os mais novos primeiro.
        await db().from("assessor_convites").select(COLUNAS_CONVITE).in("estado", CONVITE_ABERTO).order("criado_em", { ascending: false }).limit(500),
        "listar convites abertos",
      ) as any[]).map(conviteDe);
      if (convites.length === 0) return [];
      const [comps, exts] = await Promise.all([
        db()
          .from("assessor_compromissos")
          .select(COLUNAS_COMPROMISSO)
          .in("id", [...new Set(convites.map((c) => c.compromissoId))])
          .is("cancelado_em", null)
          .gte("inicio", de.toISOString())
          .lt("inicio", ate.toISOString()),
        db().from("assessor_externos").select(COLUNAS_EXTERNO).in("id", [...new Set(convites.map((c) => c.externoId))]),
      ]);
      const compPorId = new Map((exigir(comps, "ler compromissos dos convites") as any[]).map((l) => [l.id, compromissoDe(l)]));
      const extPorId = new Map((exigir(exts, "ler contatos dos convites") as any[]).map((l) => [l.id, externoDe(l)]));
      return convites
        .map((convite) => ({ convite, compromisso: compPorId.get(convite.compromissoId), externo: extPorId.get(convite.externoId) }))
        .filter((x): x is { convite: Convite; compromisso: CompromissoAssessor; externo: Externo } => !!x.compromisso && !!x.externo);
    },

    async marcarConvite(id, campos) {
      const linha: Record<string, unknown> = { atualizado_em: new Date().toISOString() };
      if (campos.linkEnviadoEm) linha.link_enviado_em = campos.linkEnviadoEm.toISOString();
      if (campos.cobradoEm) linha.cobrado_em = campos.cobradoEm.toISOString();
      exigir(await db().from("assessor_convites").update(linha).eq("id", id), "marcar convite");
    },

    enviarAoExterno,

    async convencoes() {
      const { data, error } = await db().from("m4_convencoes").select("id, uf, nome, sindicato_laboral, vigente_desde, vigente_ate, data_base_mes").is("empresa_id", null);
      if (error) throw new Error(`convenções: ${error.message}`);
      return ((data ?? []) as { id: string; uf: string | null; nome: string; sindicato_laboral: string | null; vigente_desde: string; vigente_ate: string | null; data_base_mes: number | null }[]).map((c) => ({
        id: c.id,
        uf: c.uf,
        nome: c.nome,
        sindicatoLaboral: c.sindicato_laboral,
        desde: c.vigente_desde,
        ate: c.vigente_ate,
        dataBaseMes: c.data_base_mes,
      }));
    },

    async modelosNaMeta() {
      const { data, error } = await db().from("assessor_config").select("waba_id").eq("id", true).maybeSingle();
      if (error) throw new Error(`waba: ${error.message}`);
      const waba = data?.waba_id as string | null | undefined;
      if (!waba || !process.env.META_WA_TOKEN) return null;
      const { MODELOS_META } = await import("./modelos");
      const { listarModelosNaMeta } = await import("./modelos.server");
      const naMeta = await listarModelosNaMeta(waba);
      // A mesma consulta renova o cache dos aprovados (novo × antigo).
      cacheAprovados.alimentar([...naMeta.values()].filter((m) => m.status.toUpperCase() === "APPROVED").map((m) => m.nome));
      return MODELOS_META.map((m) => {
        const x = naMeta.get(m.nome);
        return { nome: m.nome, status: x?.status ?? null, categoria: x?.categoria ?? null };
      });
    },

    async externosAtivos() {
      const linhas = exigir(
        await db().from("assessor_externos").select(COLUNAS_EXTERNO).is("esquecido_em", null).is("vinculado_a", null).limit(2000),
        "listar contatos de fora",
      ) as any[];
      return linhas.map(externoDe);
    },

    pessoasDoM4,
    pendenciaAguardando,
    registrarProposta,
    descartarProposta,

    async notasProntas(conta, desde) {
      try {
        return await notasProntas(conta, desde);
      } catch (e) {
        // 403: a conta não deu a permissão das anotações, ou a API do Meet não está ligada no projeto.
        if (e instanceof ErroAgenda && e.status === 403) return null;
        throw e;
      }
    },

    textoDaNota,

    registrarSaida,

    gastos: {
      telefones: telefonesComGastos,
      resumos: (telefone, mes) => resumosDoMes(telefone, mes),
      enviarRelatorio: (p, mes) =>
        enviarRelatorioGastosWhats(p.para, p.telefone, p.nome, mes, numeroDoAssessor(), (texto, envio) => registrarSaida(p.telefone, texto, envio)),
    },

    async tarefasAbertas() {
      const linhas = exigir(
        await db().from("assessor_tarefas").select(COLUNAS_TAREFA).eq("estado", "aberta").limit(5000),
        "listar pendências abertas",
      ) as any[];
      return linhas.map(tarefaDe);
    },

    async moverTarefa(id, data) {
      exigir(
        await db().from("assessor_tarefas").update({ data, atualizado_em: new Date().toISOString() }).eq("id", id),
        "mover pendência",
      );
    },

    async recadosDevidos(agora) {
      const linhas = exigir(
        await db()
          .from("assessor_recados")
          .select(COLUNAS_RECADO)
          .eq("estado", "agendado")
          .lte("proxima_em", agora.toISOString())
          .order("proxima_em")
          .limit(200),
        "listar recados",
      ) as any[];
      return linhas.map(recadoDe);
    },

    async avancarRecado(id, proximaEm) {
      const agora = new Date().toISOString();
      exigir(
        await db()
          .from("assessor_recados")
          .update(proximaEm ? { proxima_em: proximaEm.toISOString(), atualizado_em: agora } : { estado: "concluido", atualizado_em: agora })
          .eq("id", id)
          // cancelado no meio do envio continua cancelado
          .eq("estado", "agendado"),
        "avançar recado",
      );
    },
  };
}

/**
 * Convite de ACESSO ao M4 pelo WhatsApp (09/12): a pessoa ainda não falou com o
 * Matheus IV, então vai por modelo — o recado interno (`m4_recado_v2` → `m4_recado`),
 * já aprovado como Utilidade. Nada novo vai à Meta. Registra a saída como os demais.
 */
export async function enviarConviteDeAcessoPeloWhatsApp(celularE164: string, deNome: string, texto: string): Promise<Envio> {
  const envio = await enviarRecadoInterno(celularE164, deNome, texto);
  await registrarSaida(celularE164, texto, envio).catch((e) => console.warn("[m4] convite: não registrei a saída", e));
  return envio;
}
