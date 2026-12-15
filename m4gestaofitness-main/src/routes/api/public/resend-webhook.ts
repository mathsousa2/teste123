/**
 * Webhook do Resend — situação REAL de entrega dos e-mails do M4 Finance.
 *
 * "status = enviado" só quer dizer que o Resend respondeu 200. Quem diz se
 * chegou é este endpoint: ele casa o evento pelo `resend_id` já gravado e
 * escreve em `status_entrega` (sem tocar em `status`, para não perder a
 * distinção entre "nós mandamos" e "chegou").
 *
 * Rota pública: a assinatura Svix é obrigatória. Sem segredo configurado,
 * recusa tudo — nunca aceita sem verificar.
 */
import { createFileRoute } from "@tanstack/react-router";

const TOLERANCIA_S = 5 * 60;

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Verificação Svix: HMAC-SHA256 de `${id}.${timestamp}.${body}`. */
async function assinaturaValida(
  secret: string,
  id: string,
  timestamp: string,
  signatureHeader: string,
  body: string,
): Promise<boolean> {
  const raw = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  let keyBytes: Uint8Array;
  try {
    keyBytes = base64ToBytes(raw);
  } catch {
    keyBytes = new TextEncoder().encode(raw);
  }
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes as unknown as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  const esperado = bytesToBase64(new Uint8Array(mac));
  // O header traz uma ou mais assinaturas: "v1,<base64> v1,<base64>"
  return signatureHeader
    .split(" ")
    .map((p) => p.split(",")[1] ?? "")
    .some((s) => s.length > 0 && timingSafeEqual(s, esperado));
}

const EVENTOS = new Set([
  "email.sent",
  "email.delivered",
  "email.delivery_delayed",
  "email.bounced",
  "email.complained",
]);

export const Route = createFileRoute("/api/public/resend-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["RESEND_WEBHOOK_SECRET"];
        if (!secret) {
          console.error("[resend-webhook] recusado: RESEND_WEBHOOK_SECRET não configurada");
          return new Response("webhook secret not configured", { status: 503 });
        }

        const id = request.headers.get("svix-id");
        const timestamp = request.headers.get("svix-timestamp");
        const signature = request.headers.get("svix-signature");
        if (!id || !timestamp || !signature) {
          return new Response("missing signature headers", { status: 401 });
        }
        const ts = Number(timestamp);
        if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > TOLERANCIA_S) {
          return new Response("stale timestamp", { status: 401 });
        }

        const body = await request.text();
        if (!(await assinaturaValida(secret, id, timestamp, signature, body))) {
          console.error("[resend-webhook] assinatura inválida");
          return new Response("invalid signature", { status: 401 });
        }

        let evento: { type?: string; created_at?: string; data?: Record<string, unknown> };
        try {
          evento = JSON.parse(body);
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        const tipo = String(evento.type ?? "");
        if (!EVENTOS.has(tipo)) return new Response("ignored", { status: 200 });

        const dados = (evento.data ?? {}) as Record<string, unknown>;
        const resendId = typeof dados["email_id"] === "string"
          ? (dados["email_id"] as string)
          : typeof dados["id"] === "string" ? (dados["id"] as string) : null;
        if (!resendId) return new Response("no email id", { status: 200 });

        const estado = tipo.replace("email.", ""); // sent | delivered | bounced | ...
        const bounce = dados["bounce"] as { message?: string; reason?: string } | undefined;
        const motivo = tipo === "email.bounced"
          ? String(bounce?.message ?? bounce?.reason ?? "O provedor do destinatário recusou a mensagem.").slice(0, 500)
          : tipo === "email.complained"
            ? "O destinatário marcou como spam."
            : null;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const patch = {
          status_entrega: estado,
          entrega_em: evento.created_at ?? new Date().toISOString(),
          entrega_motivo: motivo,
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error } = await (supabaseAdmin as any)
          .from("finance_emails")
          .update(patch)
          .eq("resend_id", resendId);
        if (error) {
          console.error("[resend-webhook] falha ao gravar evento:", error.message);
          return new Response("db error", { status: 500 });
        }
        // O mesmo evento pode ser de um convite do M4 Care.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const conv = await (supabaseAdmin as any)
          .from("care_invites")
          .update(patch)
          .eq("resend_id", resendId);
        if (conv.error) {
          console.error("[resend-webhook] falha ao gravar evento do convite:", conv.error.message);
          return new Response("db error", { status: 500 });
        }
        return new Response("ok", { status: 200 });

      },
    },
  },
});
