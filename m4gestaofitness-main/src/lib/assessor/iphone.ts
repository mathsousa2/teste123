// Os conectores da Apple: Calendário, Contatos e Lembretes do iPhone (decisão de 06/12/2026).
//
// 🔴 O M4 NUNCA fala com o iCloud — nem CalDAV, nem senha de app. Quem lê é o app
// do Matheus IV, no próprio aparelho, com a permissão do iOS, e repassa à porta
// (/api/public/assessor-app) SÓ o necessário:
//   - Contatos: nome, telefones e e-mails. Nunca foto, endereço, aniversário ou notas.
//   - Calendário: de 7 dias atrás a 60 dias à frente, só dos calendários que a pessoa
//     escolheu: título, início, fim, dia inteiro, local e o nome do calendário. Sem notas
//     nem participantes.
//   - Lembretes: as listas e os lembretes EM ABERTO: título, data, lista. Sem notas.
// O espelho no banco é trocado inteiro a cada sincronização e apagado ao desconectar.
//
// Escrever no iPhone: a IA só PROPÕE (`iphone_evento`, `iphone_lembrete`); depois do
// «sim», a escrita entra numa fila e quem grava é o app, com o expo-calendar. Sem o app
// aberto, nada é gravado — e as respostas dizem isso.
//
// Puro: sem banco. O banco está em `iphone.server.ts`.

import { casarNome, partes } from "./nomes";
import { descreverIntervalo, diaCurto, horaFalada, instanteDeLocal, localDeInstante } from "./tempo";
import type { PropostaIphoneEvento, PropostaIphoneLembrete } from "./tipos";

export type ConectorIphone = "calendario" | "contatos" | "lembretes";
export const CONECTORES_IPHONE: readonly ConectorIphone[] = ["calendario", "contatos", "lembretes"];

export const NOME_CONECTOR: Record<ConectorIphone, string> = {
  calendario: "Calendário do iPhone",
  contatos: "Contatos do iPhone",
  lembretes: "Lembretes do iPhone",
};

export type EventoIphone = {
  idAparelho: string;
  calendario: string | null;
  titulo: string;
  /** ISO 8601 (instante). */
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  local: string | null;
};

export type ContatoIphone = { idAparelho: string; nome: string; telefones: string[]; emails: string[] };

export type LembreteIphone = {
  idAparelho: string;
  lista: string | null;
  titulo: string;
  /** ISO 8601, ou `null` = sem data. */
  venceEm: string | null;
  diaInteiro: boolean;
};

export type CalendarioEscolhido = { id: string; nome: string };

export type ConexaoIphone = {
  sincronizadoEm: string;
  total: number;
  /** Calendário: os que a pessoa escolheu. Lembretes: as listas. Contatos: vazio. */
  calendarios: CalendarioEscolhido[];
};

export type ConexoesIphone = Partial<Record<ConectorIphone, ConexaoIphone>>;

/** O que as ferramentas leem — o espelho DESTA pessoa. */
export interface PortaIphone {
  conexoes(): Promise<ConexoesIphone>;
  eventos(inicio: Date, fim: Date): Promise<EventoIphone[]>;
  contatos(): Promise<ContatoIphone[]>;
  lembretes(): Promise<LembreteIphone[]>;
}

/** Uma escrita aprovada com «sim», esperando o app gravar. Datas em ISO. */
export type DadosEscrita =
  | { tipo: "evento"; titulo: string; inicio: string; fim: string; local: string | null }
  | { tipo: "lembrete"; titulo: string; quando: string | null; lista: string | null };

export type EscritaApp = DadosEscrita & { id: string; criadaEm: string };

// ── Limites ─────────────────────────────────────────────────────────────

export const LIMITE_ITENS: Record<ConectorIphone, number> = { calendario: 2000, contatos: 5000, lembretes: 2000 };
/** Entre duas sincronizações do mesmo conector (o app espera mais; isto é o freio do servidor). */
export const INTERVALO_MINIMO_MS = 60_000;
export const JANELA_ANTES_DIAS = 7;
export const JANELA_DEPOIS_DIAS = 60;
const DIA_MS = 86_400_000;
const MAX_TELEFONES = 6;
const MAX_EMAILS = 6;
const MAX_CALENDARIOS = 60;

export function podeSincronizar(ultima: string | null | undefined, agora: Date): boolean {
  if (!ultima) return true;
  const t = Date.parse(ultima);
  return !Number.isFinite(t) || agora.getTime() - t >= INTERVALO_MINIMO_MS;
}

// ── Leitura do que o app manda (nada além dos campos permitidos passa) ──

function texto(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

function instante(v: unknown): string | null {
  if (typeof v !== "string" && !(v instanceof Date)) return null;
  const t = new Date(v as string).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

export function limparTelefone(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const mais = v.trim().startsWith("+");
  const digitos = v.replace(/\D/g, "");
  if (digitos.length < 6 || digitos.length > 18) return null;
  return (mais ? "+" : "") + digitos;
}

export function limparEmail(v: unknown): string | null {
  const t = texto(v, 200)?.toLowerCase() ?? null;
  return t && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? t : null;
}

function unicos<T>(l: (T | null)[], max: number): T[] {
  return [...new Set(l.filter((x): x is T => x != null))].slice(0, max);
}

type Leitura<T> = { ok: true; itens: T[]; descartados: number } | { ok: false; erro: string };

/** Só nome, telefones e e-mails — o resto que vier (foto, endereço, notas) é ignorado. */
export function lerContatos(bruto: unknown): Leitura<ContatoIphone> {
  if (!Array.isArray(bruto)) return { ok: false, erro: "itens precisa ser uma lista." };
  if (bruto.length > LIMITE_ITENS.contatos) return { ok: false, erro: `no máximo ${LIMITE_ITENS.contatos} contatos.` };
  const itens: ContatoIphone[] = [];
  for (const b of bruto as any[]) {
    const id = texto(b?.idAparelho, 200);
    const telefones = unicos<string>(Array.isArray(b?.telefones) ? b.telefones.map(limparTelefone) : [], MAX_TELEFONES);
    const emails = unicos<string>(Array.isArray(b?.emails) ? b.emails.map(limparEmail) : [], MAX_EMAILS);
    const nome = texto(b?.nome, 200);
    if (!id || !nome || (telefones.length === 0 && emails.length === 0)) continue;
    itens.push({ idAparelho: id, nome, telefones, emails });
  }
  return { ok: true, itens, descartados: bruto.length - itens.length };
}

/** Só a janela de −7 a +60 dias (com um dia de folga para o fuso). */
export function lerEventos(bruto: unknown, agora: Date): Leitura<EventoIphone> {
  if (!Array.isArray(bruto)) return { ok: false, erro: "itens precisa ser uma lista." };
  if (bruto.length > LIMITE_ITENS.calendario) return { ok: false, erro: `no máximo ${LIMITE_ITENS.calendario} eventos.` };
  const de = agora.getTime() - (JANELA_ANTES_DIAS + 1) * DIA_MS;
  const ate = agora.getTime() + (JANELA_DEPOIS_DIAS + 1) * DIA_MS;
  const itens: EventoIphone[] = [];
  for (const b of bruto as any[]) {
    const id = texto(b?.idAparelho, 300);
    const inicio = instante(b?.inicio);
    const fim = instante(b?.fim) ?? inicio;
    if (!id || !inicio || !fim) continue;
    if (Date.parse(fim) < de || Date.parse(inicio) > ate || Date.parse(fim) < Date.parse(inicio)) continue;
    itens.push({
      idAparelho: id,
      calendario: texto(b?.calendario, 120),
      titulo: texto(b?.titulo, 300) ?? "(sem título)",
      inicio,
      fim,
      diaInteiro: b?.diaInteiro === true,
      local: texto(b?.local, 300),
    });
  }
  return { ok: true, itens, descartados: bruto.length - itens.length };
}

/** Só os em aberto: o que vier marcado como concluído fica de fora. */
export function lerLembretes(bruto: unknown): Leitura<LembreteIphone> {
  if (!Array.isArray(bruto)) return { ok: false, erro: "itens precisa ser uma lista." };
  if (bruto.length > LIMITE_ITENS.lembretes) return { ok: false, erro: `no máximo ${LIMITE_ITENS.lembretes} lembretes.` };
  const itens: LembreteIphone[] = [];
  for (const b of bruto as any[]) {
    const id = texto(b?.idAparelho, 300);
    const titulo = texto(b?.titulo, 300);
    if (!id || !titulo || b?.concluido === true) continue;
    itens.push({ idAparelho: id, lista: texto(b?.lista, 120), titulo, venceEm: instante(b?.venceEm), diaInteiro: b?.diaInteiro === true });
  }
  return { ok: true, itens, descartados: bruto.length - itens.length };
}

export function lerCalendarios(bruto: unknown): CalendarioEscolhido[] {
  if (!Array.isArray(bruto)) return [];
  const vistos = new Set<string>();
  const lista: CalendarioEscolhido[] = [];
  for (const b of bruto as any[]) {
    const id = texto(b?.id, 200);
    const nome = texto(b?.nome, 120);
    if (!id || !nome || vistos.has(id)) continue;
    vistos.add(id);
    lista.push({ id, nome });
    if (lista.length >= MAX_CALENDARIOS) break;
  }
  return lista;
}

export function ehConector(v: unknown): v is ConectorIphone {
  return typeof v === "string" && (CONECTORES_IPHONE as readonly string[]).includes(v);
}

// ── Para as pessoas e para a IA ──────────────────────────────────────────

/** «agora há pouco», «há 12 min», «há 3 h», «há 2 dias». */
export function descreverSincronizado(em: string | null | undefined, agora: Date): string {
  if (!em) return "nunca";
  const min = Math.max(0, Math.floor((agora.getTime() - Date.parse(em)) / 60_000));
  if (min < 1) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "há 1 dia" : `há ${d} dias`;
}

export function textoNaoConectado(c: ConectorIphone): string {
  const onde = c === "calendario" ? "Calendário" : c === "contatos" ? "Contatos" : "Lembretes";
  return `O ${NOME_CONECTOR[c]} não está conectado. Para conectar: no app do Matheus IV no iPhone, Configurações → Conectores → ${onde}. Pelo WhatsApp ou pelo site não dá para conectar.`;
}

const AVISO_ATRASO =
  "(O iPhone manda os dados quando o app do Matheus IV abre; o que mudou depois disso ainda não aparece aqui.)";

export function cabecalhoSincronizado(c: ConectorIphone, conexao: ConexaoIphone, agora: Date): string {
  return `${NOME_CONECTOR[c]} — sincronizado ${descreverSincronizado(conexao.sincronizadoEm, agora)}. ${AVISO_ATRASO}`;
}

function quandoEvento(e: EventoIphone): string {
  const i = localDeInstante(new Date(e.inicio));
  const f = localDeInstante(new Date(e.fim));
  if (e.diaInteiro) return `${diaCurto(i.slice(0, 10))}, o dia todo`;
  return descreverIntervalo(i, f);
}

export function linhasEventos(eventos: EventoIphone[]): string[] {
  return [...eventos]
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((e) => `- ${quandoEvento(e)}: ${e.titulo}${e.local ? ` — ${e.local}` : ""}${e.calendario ? ` [${e.calendario}]` : ""}`);
}

function quandoLembrete(l: LembreteIphone): string {
  if (!l.venceEm) return "sem data";
  const local = localDeInstante(new Date(l.venceEm));
  return l.diaInteiro ? diaCurto(local.slice(0, 10)) : `${diaCurto(local.slice(0, 10))} às ${horaFalada(local.slice(11, 16))}`;
}

export function linhasLembretes(lembretes: LembreteIphone[]): string[] {
  const porLista = new Map<string, LembreteIphone[]>();
  for (const l of lembretes) {
    const k = l.lista ?? "Lembretes";
    porLista.set(k, [...(porLista.get(k) ?? []), l]);
  }
  const linhas: string[] = [];
  for (const [lista, itens] of porLista) {
    linhas.push(`Lista «${lista}»:`);
    itens
      .sort((a, b) => (a.venceEm ?? "9").localeCompare(b.venceEm ?? "9"))
      .forEach((l) => linhas.push(`- ${l.titulo} (${quandoLembrete(l)})`));
  }
  return linhas;
}

/** Os contatos do iPhone com aquele nome (a mesma régua do cadastro do M4). */
export function acharContatosIphone(nome: string, contatos: ContatoIphone[]): ContatoIphone[] {
  const dito = partes(nome);
  if (dito.length === 0) return [];
  return casarNome(dito, contatos);
}

export function linhaContatoIphone(c: ContatoIphone): string {
  const tel = c.telefones.length ? `tel. ${c.telefones.join(", ")}` : "";
  const mail = c.emails.length ? `e-mail ${c.emails.join(", ")}` : "";
  return `- ${c.nome}: ${[tel, mail].filter(Boolean).join(" · ")} (Contatos do iPhone)`;
}

// ── Propostas de escrita ─────────────────────────────────────────────────

const RODAPE_APP = "Quem grava é o app do Matheus IV no seu iPhone: precisa estar aberto (se não estiver, grava quando você abrir).";

export function resumoIphone(p: PropostaIphoneEvento | PropostaIphoneLembrete): string {
  const linhas: string[] = [];
  if (p.acao === "iphone_evento") {
    linhas.push(`*${p.titulo}*`, descreverIntervalo(p.inicio, p.fim));
    if (p.local) linhas.push(`local: ${p.local}`);
    linhas.push("no Calendário do seu iPhone (calendário padrão)");
  } else {
    linhas.push(`*${p.titulo}*`);
    linhas.push(p.quando ? `lembrar ${diaCurto(p.quando.slice(0, 10))} às ${horaFalada(p.quando.slice(11, 16))}` : "sem data");
    linhas.push(`nos Lembretes do seu iPhone${p.lista ? `, lista «${p.lista}»` : " (lista padrão)"}`);
  }
  linhas.push(RODAPE_APP);
  return linhas.join("\n");
}

/** O que o app recebe para gravar: as horas de São Paulo viram instantes. */
export function escritaDaProposta(p: PropostaIphoneEvento | PropostaIphoneLembrete): DadosEscrita {
  if (p.acao === "iphone_evento") {
    return {
      tipo: "evento",
      titulo: p.titulo,
      inicio: instanteDeLocal(p.inicio)!.toISOString(),
      fim: instanteDeLocal(p.fim)!.toISOString(),
      local: p.local,
    };
  }
  return { tipo: "lembrete", titulo: p.titulo, quando: p.quando ? instanteDeLocal(p.quando)!.toISOString() : null, lista: p.lista };
}

/** A resposta ao «sim»: honesta sobre quem grava e quando. */
export function textoDepoisDoSim(p: PropostaIphoneEvento | PropostaIphoneLembrete): string {
  const onde = p.acao === "iphone_evento" ? "no Calendário do seu iPhone" : "nos Lembretes do seu iPhone";
  return (
    `Combinado: *${p.titulo}* vai ${onde}. Quem grava é o app do Matheus IV: com ele aberto no iPhone, grava em seguida; ` +
    "se não estiver aberto, grava na próxima vez que você abrir. Sem o app aberto não consigo gravar no iPhone."
  );
}

/** Dados de escrita lidos do banco (jsonb) — só o formato conhecido passa. */
export function lerDadosEscrita(v: unknown): DadosEscrita | null {
  const d = v as any;
  if (d?.tipo === "evento" && typeof d.titulo === "string" && instante(d.inicio) && instante(d.fim)) {
    return { tipo: "evento", titulo: d.titulo, inicio: d.inicio, fim: d.fim, local: typeof d.local === "string" ? d.local : null };
  }
  if (d?.tipo === "lembrete" && typeof d.titulo === "string") {
    return { tipo: "lembrete", titulo: d.titulo, quando: instante(d.quando), lista: typeof d.lista === "string" ? d.lista : null };
  }
  return null;
}
