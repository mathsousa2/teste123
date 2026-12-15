// Os modelos do Matheus IV na Meta, pela API oficial (Graph): listar o estado
// e mandar para aprovação. Usa o META_WA_TOKEN do servidor — o token nunca
// sai daqui nem aparece no painel. Precisa da permissão
// `whatsapp_business_management` (token de usuário do sistema).

import { MODELOS_META, paraApiMeta, type ModeloMeta } from "./modelos";

const GRAPH = "https://graph.facebook.com/v21.0";

export type ModeloNaMeta = { nome: string; status: string; motivo: string | null; categoria: string | null };

function token(): string {
  const t = process.env.META_WA_TOKEN;
  if (!t) throw new Error("META_WA_TOKEN ausente na Vercel.");
  return t;
}

/** A mensagem de erro da Graph, em uma linha (sem o token, que nunca vem na resposta). */
async function erroDaGraph(res: Response): Promise<string> {
  const j: any = await res.json().catch(() => null);
  const e = j?.error;
  const msg = e?.error_user_msg || e?.message || `HTTP ${res.status}`;
  if (e?.code === 200 || e?.code === 10) return `sem permissão para gerenciar modelos (${msg}). O token precisa de whatsapp_business_management.`;
  if (e?.code === 190) return `token inválido ou vencido (${msg}).`;
  return String(msg);
}

/** Os modelos da conta (WABA), pelo nome. `pt_BR` primeiro, se houver mais de um idioma. */
export async function listarModelosNaMeta(wabaId: string): Promise<Map<string, ModeloNaMeta>> {
  const out = new Map<string, ModeloNaMeta>();
  let url: string | null =
    `${GRAPH}/${encodeURIComponent(wabaId)}/message_templates?fields=name,status,category,language,rejected_reason&limit=200`;
  for (let pagina = 0; url && pagina < 10; pagina++) {
    const res: Response = await fetch(url, { headers: { Authorization: `Bearer ${token()}` } });
    if (!res.ok) throw new Error(await erroDaGraph(res));
    const j: any = await res.json();
    for (const t of Array.isArray(j?.data) ? j.data : []) {
      const nome = String(t?.name ?? "");
      if (!nome || (out.has(nome) && t?.language !== "pt_BR")) continue;
      const motivo = t?.rejected_reason && t.rejected_reason !== "NONE" ? String(t.rejected_reason) : null;
      out.set(nome, { nome, status: String(t?.status ?? ""), motivo, categoria: t?.category ? String(t.category) : null });
    }
    url = j?.paging?.next ?? null;
  }
  return out;
}

/** Manda um modelo para aprovação. */
export async function criarModeloNaMeta(wabaId: string, m: ModeloMeta): Promise<{ ok: true; status: string } | { ok: false; erro: string }> {
  const res = await fetch(`${GRAPH}/${encodeURIComponent(wabaId)}/message_templates`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify(paraApiMeta(m)),
  });
  if (!res.ok) return { ok: false, erro: await erroDaGraph(res) };
  const j: any = await res.json().catch(() => null);
  return { ok: true, status: String(j?.status ?? "PENDING") };
}

/** Manda para aprovação os da lista oficial que ainda não existem na conta. */
export async function enviarModelosQueFaltam(wabaId: string): Promise<{ nome: string; ok: boolean; detalhe: string }[]> {
  const existentes = await listarModelosNaMeta(wabaId);
  const out: { nome: string; ok: boolean; detalhe: string }[] = [];
  for (const m of MODELOS_META) {
    if (existentes.has(m.nome)) continue;
    const r = await criarModeloNaMeta(wabaId, m);
    out.push({ nome: m.nome, ok: r.ok, detalhe: r.ok ? r.status : r.erro });
  }
  return out;
}

/** Quebra-gelos e comandos no número do Matheus IV (substitui os que houver). */
export async function aplicarAtalhos(): Promise<void> {
  const { corpoDosAtalhos } = await import("./atalhos");
  const numero = process.env.META_WA_ASSESSOR_PHONE_NUMBER_ID;
  if (!numero) throw new Error("META_WA_ASSESSOR_PHONE_NUMBER_ID ausente na Vercel.");
  const res = await fetch(`${GRAPH}/${encodeURIComponent(numero)}/conversational_automation`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify(corpoDosAtalhos()),
  });
  if (!res.ok) throw new Error(await erroDaGraph(res));
}

/** Os atalhos como estão na Meta agora. */
export async function lerAtalhos(): Promise<{ prompts: string[]; commands: string[] }> {
  const numero = process.env.META_WA_ASSESSOR_PHONE_NUMBER_ID;
  if (!numero) throw new Error("META_WA_ASSESSOR_PHONE_NUMBER_ID ausente na Vercel.");
  const res = await fetch(`${GRAPH}/${encodeURIComponent(numero)}?fields=conversational_automation`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!res.ok) throw new Error(await erroDaGraph(res));
  const j: any = await res.json();
  const c = j?.conversational_automation ?? {};
  return {
    prompts: Array.isArray(c.prompts) ? c.prompts.map(String) : [],
    commands: Array.isArray(c.commands) ? c.commands.map((x: any) => String(x?.command_name ?? "")) : [],
  };
}
