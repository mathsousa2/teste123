// Google Agenda do assessor — OAuth e a API do Calendar por `fetch`, sem SDK.
//
// O refresh token vive no Vault e só é lido pela RPC `assessor_google_token`
// (só `service_role`). O access token fica em memória até perto de vencer.
//
// Variáveis: GOOGLE_OAUTH_CLIENT_ID (config) e GOOGLE_OAUTH_CLIENT_SECRET (segredo)
// = o cliente INTERNO (contas da M4). Desde 06/12, o cliente PÚBLICO (qualquer
// outra conta, sem escopos restritos): GOOGLE_OAUTH_PUBLICO_CLIENT_ID e
// GOOGLE_OAUTH_PUBLICO_CLIENT_SECRET. Qual vale para uma conta: `clienteDoEmail`.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ErroAgenda, type AgendaGoogle } from "./nucleo";
import {
  descreverDiaInteiro,
  descreverIntervalo,
  FUSO,
  localDeInstante,
  paraGoogle,
} from "./tempo";
import type { NotaPronta } from "./notas";
import type { EventoAgenda } from "./tipos";
import { clienteDoEmail, type ClienteGoogle } from "./google-conectores";

/**
 * Eventos (ler e escrever), a lista de agendas (para escolher onde gravar) e,
 * para as anotações do Gemini (08/10): os metadados das reuniões do Meet e os
 * arquivos que o PRÓPRIO MEET criou no Drive — `drive.meet.readonly` não
 * alcança mais nada do Drive. As duas últimas são opcionais: sem elas, só não
 * há aviso de anotação.
 */
export const ESCOPOS = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/meetings.space.readonly",
  "https://www.googleapis.com/auth/drive.meet.readonly",
] as const;

const ESCOPO_EVENTOS = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3";

function credenciais(cliente: ClienteGoogle = "interno"): { clientId: string; clientSecret: string } {
  const pre = cliente === "publico" ? "GOOGLE_OAUTH_PUBLICO_" : "GOOGLE_OAUTH_";
  const clientId = process.env[`${pre}CLIENT_ID`]?.trim();
  const clientSecret = process.env[`${pre}CLIENT_SECRET`]?.trim();
  if (!clientId || !clientSecret) throw new Error(`${pre}CLIENT_ID / ${pre}CLIENT_SECRET ausentes`);
  return { clientId, clientSecret };
}

/** O cliente está configurado (as duas variáveis na Vercel)? O público pode faltar: aí o app diz «em breve». */
export function clientePronto(cliente: ClienteGoogle): boolean {
  try {
    credenciais(cliente);
    return true;
  } catch {
    return false;
  }
}

/**
 * `dominio`: para a conexão de uma pessoa pelo WhatsApp, o Google só mostra
 * contas daquele Workspace (`hd`) — e o retorno confere de novo.
 */
export function urlDeConsentimento(
  redirectUri: string,
  state: string,
  dominio?: string,
  opcoes: { escopos?: readonly string[]; loginHint?: string | null; cliente?: ClienteGoogle } = {},
): string {
  const { clientId } = credenciais(opcoes.cliente);
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    // Conector do app: só os escopos dele (incremental). Sem: a agenda de sempre.
    scope: (opcoes.escopos ?? ESCOPOS).join(" "),
    // offline + consent: o Google só devolve refresh token assim.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
    ...(dominio ? { hd: dominio } : {}),
    // Já há conta ligada: o Google já abre nela (outra conta é recusada no retorno).
    ...(opcoes.loginHint ? { login_hint: opcoes.loginHint } : {}),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function trocarCodigo(
  code: string,
  redirectUri: string,
  /** O escopo sem o qual não adianta guardar (o consentimento granular deixa desmarcar). */
  essencial: string = ESCOPO_EVENTOS,
  cliente: ClienteGoogle = "interno",
): Promise<{ refreshToken: string; email: string | null; escopos: string[] }> {
  const { clientId, clientSecret } = credenciais(cliente);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const corpo: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`troca do código recusada: ${corpo?.error ?? res.status}`);
  // O consentimento granular deixa desmarcar — sem o essencial, não adianta guardar.
  const escopos = String(corpo.scope ?? "").split(" ").filter(Boolean);
  if (!escopos.includes(essencial)) throw new ErroEscopoNegado(essencial);
  if (!corpo.refresh_token) throw new Error("o Google não devolveu refresh token");

  let email: string | null = null;
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${corpo.access_token}` },
  });
  if (info.ok) email = ((await info.json()) as any)?.email ?? null;
  return { refreshToken: corpo.refresh_token, email, escopos };
}

/** A pessoa desmarcou, na tela do Google, a permissão de que o conector precisa. */
export class ErroEscopoNegado extends Error {
  constructor(readonly escopo: string) {
    super(`a permissão ${escopo} não foi concedida`);
  }
}

/**
 * `conta`: o telefone de quem conectou a PRÓPRIA agenda, ou `null` = a agenda
 * compartilhada do M4 (a conexão do painel). Cada conta tem o seu token.
 */
export type ContaGoogle = string | null;

const caches = new Map<string, { token: string; venceEm: number }>();

/** O e-mail da conta ligada de uma pessoa (diz qual cliente OAuth vale). */
async function emailDaConta(telefone: string): Promise<string | null> {
  const { data } = await (supabaseAdmin as any)
    .from("assessor_google_contas")
    .select("email")
    .eq("telefone", telefone)
    .is("desconectado_em", null)
    .maybeSingle();
  return data?.email ?? null;
}
const chaveDe = (conta: ContaGoogle) => conta ?? "m4";

async function accessToken(conta: ContaGoogle): Promise<string> {
  const cache = caches.get(chaveDe(conta));
  if (cache && cache.venceEm - 60_000 > Date.now()) return cache.token;
  const { data: refresh, error } = conta
    ? await (supabaseAdmin as any).rpc("assessor_google_token_pessoa", { _telefone: conta })
    : await (supabaseAdmin as any).rpc("assessor_google_token");
  if (error) throw new Error(`leitura do token falhou: ${error.message}`);
  if (!refresh) throw new ErroAgenda("agenda do Google não conectada", 401, true);

  // O refresh token só vale no cliente que o emitiu: a conta da M4 no interno, as outras no público.
  const { clientId, clientSecret } = credenciais(conta ? clienteDoEmail(await emailDaConta(conta)) : "interno");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  const corpo: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    // invalid_grant: revogado, expirado (app em modo «teste» expira em 7 dias) ou senha trocada.
    throw new ErroAgenda(`refresh recusado: ${corpo?.error ?? res.status}`, res.status, corpo?.error === "invalid_grant");
  }
  const novo = { token: String(corpo.access_token), venceEm: Date.now() + Number(corpo.expires_in ?? 3600) * 1000 };
  caches.set(chaveDe(conta), novo);
  return novo.token;
}

async function chamar(conta: ContaGoogle, metodo: string, caminho: string, corpo?: unknown, tentativa = 0): Promise<any> {
  const token = await accessToken(conta);
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (res.status === 401 && tentativa === 0) {
    caches.delete(chaveDe(conta));
    return chamar(conta, metodo, caminho, corpo, 1);
  }
  if (res.status === 204) return null;
  const json: any = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = json?.error?.message ?? `HTTP ${res.status}`;
    throw new ErroAgenda(`Google Agenda: ${String(msg).slice(0, 200)}`, res.status);
  }
  return json;
}

const cal = (calendarId: string) => `/calendars/${encodeURIComponent(calendarId)}`;

/** GET numa API do Google fora da agenda (Meet, Drive), com o mesmo token. `texto` = a resposta é texto, não JSON. */
function buscarGoogle(conta: ContaGoogle, url: string, texto = false): Promise<any> {
  return pedirGoogle(conta, "GET", url, undefined, texto);
}

/**
 * Qualquer API do Google com o token da conta (Gmail, Drive, Planilhas,
 * Tarefas, Contatos). 401 = token velho, tenta uma vez com um novo; 403 de
 * escopo = o conector não foi ligado (`ErroAgenda` com status 403).
 */
export async function pedirGoogle(
  conta: ContaGoogle,
  metodo: string,
  url: string,
  corpo?: unknown,
  texto = false,
  tentativa = 0,
): Promise<any> {
  const token = await accessToken(conta);
  const res = await fetch(url, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (res.status === 401 && tentativa === 0) {
    caches.delete(chaveDe(conta));
    return pedirGoogle(conta, metodo, url, corpo, texto, 1);
  }
  if (res.status === 204) return null;
  if (!res.ok) {
    const json: any = await res.json().catch(() => null);
    throw new ErroAgenda(`Google: ${String(json?.error?.message ?? `HTTP ${res.status}`).slice(0, 200)}`, res.status);
  }
  return texto ? res.text() : res.json();
}

/**
 * As anotações do Gemini já geradas das reuniões que terminaram desde `desde`.
 * Só metadados: o texto vem depois, por `textoDaNota`, e só para as que ainda
 * não foram avisadas.
 */
export async function notasProntas(conta: ContaGoogle, desde: Date): Promise<NotaPronta[]> {
  const q = new URLSearchParams({ filter: `end_time>="${desde.toISOString()}"`, pageSize: "25" });
  const reunioes = await buscarGoogle(conta, `https://meet.googleapis.com/v2/conferenceRecords?${q}`);
  const prontas: NotaPronta[] = [];
  for (const r of (reunioes?.conferenceRecords ?? []) as any[]) {
    const notas = await buscarGoogle(conta, `https://meet.googleapis.com/v2/${r.name}/smartNotes?pageSize=10`);
    for (const n of (notas?.smartNotes ?? []) as any[]) {
      const doc = n?.docsDestination?.document;
      if (n?.state !== "FILE_GENERATED" || !doc) continue;
      prontas.push({ id: String(n.name), documento: String(doc), link: String(n.docsDestination.exportUri ?? `https://docs.google.com/document/d/${doc}/view`) });
    }
  }
  return prontas;
}

/** O nome e o texto do documento das anotações (Drive, exportado como texto simples). */
export async function textoDaNota(conta: ContaGoogle, documento: string): Promise<{ nome: string; texto: string }> {
  const id = encodeURIComponent(documento);
  const meta = await buscarGoogle(conta, `https://www.googleapis.com/drive/v3/files/${id}?fields=name`);
  const texto = await buscarGoogle(conta, `https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=text%2Fplain`, true);
  return { nome: String(meta?.name ?? ""), texto: String(texto ?? "") };
}

function paraEvento(item: any): EventoAgenda | null {
  if (!item || item.status === "cancelled") return null;
  const base = {
    id: String(item.id),
    titulo: item.summary ? String(item.summary) : null,
    local: item.location ? String(item.location) : null,
    livre: item.transparency === "transparent",
    criadoEm: item.created ? new Date(item.created) : null,
    link: linkDe(item),
    convidados: convidadosDe(item).length,
    respostas: convidadosDe(item).map((a) => ({
      email: String(a.email ?? "").toLowerCase(),
      nome: a.displayName ? String(a.displayName) : null,
      status: ["accepted", "declined", "tentative"].includes(a.responseStatus) ? a.responseStatus : "needsAction",
    })),
  };
  if (item.start?.date && item.end?.date) {
    return {
      ...base,
      diaInteiro: true,
      inicio: `${item.start.date}T00:00`,
      fim: `${item.end.date}T00:00`,
      quando: descreverDiaInteiro(item.start.date, item.end.date),
    };
  }
  if (!item.start?.dateTime || !item.end?.dateTime) return null;
  const inicio = localDeInstante(new Date(item.start.dateTime));
  const fim = localDeInstante(new Date(item.end.dateTime));
  return { ...base, diaInteiro: false, inicio, fim, quando: descreverIntervalo(inicio, fim) };
}

/** Os convidados de verdade: sem quem organiza, sem a própria conta e sem sala. */
function convidadosDe(item: any): any[] {
  return ((item?.attendees ?? []) as any[]).filter((a) => a && !a.organizer && !a.self && !a.resource);
}

/** O Meet do evento: `hangoutLink`, ou a entrada de vídeo da conferência. */
function linkDe(item: any): string | null {
  return (
    item?.hangoutLink ??
    item?.conferenceData?.entryPoints?.find((p: any) => p?.entryPointType === "video")?.uri ??
    null
  );
}

/** A agenda do Google de uma conta (a compartilhada do M4, ou a de uma pessoa). */
export function agendaDaConta(conta: ContaGoogle): AgendaGoogle {
  return {
  async listarEventos(calendarId, inicio, fim) {
    const q = new URLSearchParams({
      timeMin: inicio.toISOString(),
      timeMax: fim.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      timeZone: FUSO,
    });
    const json = await chamar(conta, "GET", `${cal(calendarId)}/events?${q}`);
    return ((json?.items ?? []) as any[]).map(paraEvento).filter((e): e is EventoAgenda => e != null);
  },

  async criarEvento(calendarId, e) {
    // conferenceDataVersion=1: sem ele o Google ignora o pedido de Meet.
    // sendUpdates: o convite por e-mail só sai quando há convidado.
    const q = new URLSearchParams({ conferenceDataVersion: "1", sendUpdates: e.convidados.length ? "all" : "none" });
    const json = await chamar(conta, "POST", `${cal(calendarId)}/events?${q}`, {
      summary: e.titulo,
      location: e.local ?? undefined,
      description: e.descricao,
      start: paraGoogle(e.inicio),
      end: paraGoogle(e.fim),
      // Os avisos do próprio Google nos mesmos minutos dos lembretes do WhatsApp.
      reminders: {
        useDefault: false,
        overrides: e.lembretesMinutos.map((minutes) => ({ method: "popup", minutes })),
      },
      attendees: e.convidados.length ? e.convidados.map((email) => ({ email })) : undefined,
      conferenceData: e.videochamada
        ? { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } }
        : undefined,
    });
    return {
      id: String(json.id),
      inicio: new Date(json.start.dateTime),
      fim: new Date(json.end.dateTime),
      link: linkDe(json),
    };
  },

  async buscarEvento(calendarId, eventId) {
    try {
      const json = await chamar(conta, "GET", `${cal(calendarId)}/events/${encodeURIComponent(eventId)}?timeZone=${encodeURIComponent(FUSO)}`);
      return paraEvento(json);
    } catch (e) {
      if (e instanceof ErroAgenda && (e.status === 404 || e.status === 410)) return null;
      throw e;
    }
  },

  async moverEvento(calendarId, eventId, inicio, fim) {
    // sendUpdates=all: quem foi convidado recebe a mudança (sem convidado, o Google não manda nada).
    const json = await chamar(conta, "PATCH", `${cal(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=all`, {
      start: paraGoogle(inicio),
      end: paraGoogle(fim),
    });
    return { inicio: new Date(json.start.dateTime), fim: new Date(json.end.dateTime) };
  },

  async renomearEvento(calendarId, eventId, titulo) {
    // Sem sendUpdates: trocar o título (tirar o «[a confirmar]») não avisa ninguém.
    await chamar(conta, "PATCH", `${cal(calendarId)}/events/${encodeURIComponent(eventId)}`, { summary: titulo });
  },

  async trocarLocalEvento(calendarId, eventId, local) {
    // Sem sendUpdates: o endereço que o próprio convidado mandou não precisa de aviso.
    await chamar(conta, "PATCH", `${cal(calendarId)}/events/${encodeURIComponent(eventId)}`, { location: local });
  },

  async virarOnline(calendarId, eventId) {
    // Remarcação que «virou online» (07/12): o Meet no evento e o lugar sai. conferenceDataVersion=1 ou o Google ignora.
    const json = await chamar(conta, "PATCH", `${cal(calendarId)}/events/${encodeURIComponent(eventId)}?conferenceDataVersion=1`, {
      location: "",
      conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } },
    });
    return linkDe(json);
  },

  async cancelarEvento(calendarId, eventId) {
    // DELETE no Google manda o evento para a lixeira da agenda (recuperável por 30 dias).
    await chamar(conta, "DELETE", `${cal(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=all`);
  },
  };
}

/** A agenda compartilhada do M4 (a conexão do painel). */
export const agendaGoogle = agendaDaConta(null);

export type AgendaDisponivel = { id: string; nome: string; primaria: boolean };

/** As agendas em que a conta conectada pode escrever. */
export async function listarAgendas(): Promise<AgendaDisponivel[]> {
  const json = await chamar(null, "GET", "/users/me/calendarList?minAccessRole=writer&maxResults=250");
  return ((json?.items ?? []) as any[]).map((a) => ({
    id: String(a.id),
    nome: String(a.summaryOverride ?? a.summary ?? a.id),
    primaria: a.primary === true,
  }));
}

/**
 * Desliga a conta de uma pessoa no Google (revoga o refresh token). Melhor
 * esforço: se o Google não responder, a conta já está marcada como
 * desconectada aqui e o token não é mais lido.
 */
export async function revogarConta(conta: string): Promise<boolean> {
  const { data: refresh } = await (supabaseAdmin as any).rpc("assessor_google_token_pessoa", { _telefone: conta });
  caches.delete(chaveDe(conta));
  if (!refresh) return false;
  return revogarToken(String(refresh));
}

/** Revoga um token no Google (o refresh token de uma conexão que não vai ser guardada, ou que saiu). */
export async function revogarToken(token: string): Promise<boolean> {
  const res = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
  }).catch(() => null);
  return !!res?.ok;
}
