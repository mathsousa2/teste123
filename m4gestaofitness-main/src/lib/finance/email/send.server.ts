/**
 * Envio (somente ENVIO) dos e-mails do M4 Finance via Resend — o mesmo provedor
 * que o M4 Care já usa. Server-only: usa RESEND_API_KEY e o cliente admin para
 * gravar o registro em `finance_emails`.
 */
import type { FinanceEmailTipo } from "./templates";
import { MODULES } from "@/lib/modules/registry";

/** O remetente vem da ficha do módulo — nunca escrito à mão. Ver registry.ts. */
export const FINANCE_FROM = MODULES.finance.mail!.from;

export function siteOrigin(): string {
  return process.env.SITE_URL || process.env.PUBLIC_SITE_URL || "https://m4gestaofitness.com.br";
}

export interface SendArgs {
  tipo: FinanceEmailTipo;
  to: string;
  subject: string;
  html: string;
  /** Versão em texto puro enviada junto do HTML. */
  text?: string;
  userId?: string | null;
  unitId?: string | null;
  ano?: number | null;
  mes?: number | null;
  enviadoPor?: string | null;
  /** Envios de teste não contam para a idempotência. */
  teste?: boolean;
  /** Resposta vai para uma pessoa (ex.: quem convidou), não para o vazio. */
  replyTo?: string | null;
  /** PDF anexo (base64 puro, sem data-url). */
  anexo?: { filename: string; contentBase64: string } | null;
}

export interface SendResult {
  ok: boolean;
  email: string;
  erro?: string;
}

/** Já foi enviado com sucesso este mesmo e-mail? (idempotência) */
export async function jaEnviado(args: {
  tipo: FinanceEmailTipo;
  to: string;
  unitId?: string | null;
  ano?: number | null;
  mes?: number | null;
}): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q = (supabaseAdmin as any)
    .from("finance_emails")
    .select("id")
    .eq("tipo", args.tipo)
    .eq("destinatario_email", args.to.toLowerCase())
    .eq("status", "enviado")
    .limit(1);
  if (args.unitId) q = q.eq("unit_id", args.unitId);
  if (args.ano != null) q = q.eq("ano", args.ano);
  if (args.mes != null) q = q.eq("mes", args.mes);
  const { data } = await q;
  return Array.isArray(data) && data.length > 0;
}

export async function sendFinanceEmail(args: SendArgs): Promise<SendResult> {
  const to = args.to.trim().toLowerCase();
  const apiKey = process.env.RESEND_API_KEY;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const log = async (status: string, resendId: string | null, erro: string | null) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabaseAdmin as any).from("finance_emails").insert({
      tipo: args.tipo,
      destinatario_email: to,
      user_id: args.userId ?? null,
      unit_id: args.unitId ?? null,
      ano: args.ano ?? null,
      mes: args.mes ?? null,
      assunto: args.subject,
      status,
      resend_id: resendId,
      erro,
      enviado_por: args.enviadoPor ?? null,
      anexo_nome: args.anexo?.filename ?? null,
    });
  };

  if (!apiKey) {
    await log("falhou", null, "RESEND_API_KEY não configurada.");
    return { ok: false, email: to, erro: "RESEND_API_KEY não configurada." };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FINANCE_FROM,
        to: [to],
        subject: args.subject,
        html: args.html,
        ...(args.text ? { text: args.text } : {}),
        ...(args.replyTo ? { reply_to: args.replyTo } : {}),
        ...(args.anexo ? { attachments: [{ filename: args.anexo.filename, content: args.anexo.contentBase64 }] } : {}),
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const erro = `Resend falhou (${res.status}): ${text}`.slice(0, 500);
      await log("falhou", null, erro);
      return { ok: false, email: to, erro };
    }
    const json = (await res.json().catch(() => ({}))) as { id?: string };
    await log(args.teste ? "teste" : "enviado", json?.id ?? null, null);
    return { ok: true, email: to };
  } catch (e) {
    const erro = String((e as Error)?.message ?? e).slice(0, 500);
    await log("falhou", null, erro);
    return { ok: false, email: to, erro };
  }
}
