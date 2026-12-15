import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHash, randomInt } from "crypto";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Feature flag: envio de código OTP por WhatsApp.
// Requer template de categoria Autenticação na Meta, que exige verificação
// da empresa (CNPJ). Voltar para true quando a empresa estiver verificada e
// o template m4_codigo_verificacao aprovado.
export const PHONE_CODE_VERIFICATION_ENABLED = false;

function hashCode(userId: string, code: string): string {
  return createHash("sha256").update(`${userId}:${code}`).digest("hex");
}

const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const RATE_LIMIT_24H = 5;
const CODE_TTL_MINUTES = 10;

// WhatsApp template used to deliver the verification code (Meta Cloud API).
// Change these to swap templates without touching the flow.
const TPL_VERIFICACAO = "m4_codigo_verificacao";
const TPL_LANG = "pt_BR";

type SendResult =
  | { ok: true; already_verified: boolean }
  | { ok: false; kind: "user_error" | "provider_error"; message: string };

export const sendPhoneVerificationCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SendResult> => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;

    // Read own phone
    const profRes = await admin
      .from("profiles")
      .select("phone, phone_verified_at")
      .eq("id", userId)
      .maybeSingle();
    if (profRes.error) {
      console.error("[phone-verify] profile read failed", profRes.error);
      return { ok: false, kind: "provider_error", message: "Não conseguimos enviar o código agora." };
    }
    const phone: string | null = profRes.data?.phone ?? null;
    if (!phone) {
      return { ok: false, kind: "user_error", message: "Cadastre um telefone antes de verificar." };
    }
    if (profRes.data?.phone_verified_at) {
      return { ok: true, already_verified: true };
    }

    // Cooldown + rate limit
    const recentRes = await admin
      .from("care_phone_verifications")
      .select("id, created_at")
      .eq("user_id", userId)
      .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString())
      .order("created_at", { ascending: false });
    if (recentRes.error) {
      console.error("[phone-verify] recent read failed", recentRes.error);
      return { ok: false, kind: "provider_error", message: "Não conseguimos enviar o código agora." };
    }
    const recent = (recentRes.data ?? []) as Array<{ id: string; created_at: string }>;
    if (recent.length >= RATE_LIMIT_24H) {
      return { ok: false, kind: "user_error", message: "Limite de envios atingido. Tente novamente mais tarde." };
    }
    if (recent[0]) {
      const ageSec = Math.floor((Date.now() - new Date(recent[0].created_at).getTime()) / 1000);
      if (ageSec < COOLDOWN_SECONDS) {
        const wait = COOLDOWN_SECONDS - ageSec;
        return { ok: false, kind: "user_error", message: `Aguarde ${wait}s para pedir outro código.` };
      }
    }

    // Generate code
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const code_hash = hashCode(userId, code);
    const expires_at = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();

    // Wipe prior codes for this user, insert fresh
    const delRes = await admin.from("care_phone_verifications").delete().eq("user_id", userId);
    if (delRes.error) {
      console.error("[phone-verify] delete failed", delRes.error);
      return { ok: false, kind: "provider_error", message: "Não conseguimos enviar o código agora." };
    }
    const insRes = await admin.from("care_phone_verifications").insert({
      user_id: userId, phone, code_hash, expires_at, attempts: 0,
    });
    if (insRes.error) {
      console.error("[phone-verify] insert failed", insRes.error);
      return { ok: false, kind: "provider_error", message: "Não conseguimos enviar o código agora." };
    }

    // Send via WhatsApp Cloud API using an approved template (never expose credentials).
    // Free-form text only works within the 24h window; verification always initiates
    // contact, so a template is mandatory.
    const { sendWhatsAppAuthTemplate } = await import("@/lib/messaging/whatsapp.server");
    const sent = await sendWhatsAppAuthTemplate(phone, TPL_VERIFICACAO, TPL_LANG, code);
    if (!sent.ok) {
      // roll back so cooldown doesn't lock user
      await admin.from("care_phone_verifications").delete().eq("user_id", userId);
      console.error("[phone-verify] whatsapp send failed", sent.error);
      return { ok: false, kind: "provider_error", message: "Não conseguimos enviar o código agora." };
    }
    return { ok: true, already_verified: false };
  });

export const confirmPhoneVerificationCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ code: z.string().trim().regex(/^\d{6}$/, "Código deve ter 6 dígitos") }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;

    const rowRes = await admin
      .from("care_phone_verifications")
      .select("id, code_hash, expires_at, attempts, phone")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (rowRes.error) throw new Error(rowRes.error.message);
    const row = rowRes.data as
      | { id: string; code_hash: string; expires_at: string; attempts: number; phone: string }
      | null;
    if (!row) throw new Error("Nenhum código pendente. Peça um novo código.");

    if (new Date(row.expires_at).getTime() < Date.now()) {
      await admin.from("care_phone_verifications").delete().eq("id", row.id);
      throw new Error("Código expirado. Peça um novo código.");
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      await admin.from("care_phone_verifications").delete().eq("id", row.id);
      throw new Error("Tentativas excedidas. Peça um novo código.");
    }

    await admin
      .from("care_phone_verifications")
      .update({ attempts: row.attempts + 1 })
      .eq("id", row.id);

    const expected = hashCode(userId, data.code);
    if (expected !== row.code_hash) {
      throw new Error("Código incorreto.");
    }

    // Confirm: set phone_verified_at and cleanup
    const now = new Date().toISOString();
    // Ensure phone hasn't changed under our feet (trigger already resets phone_verified_at on phone change).
    const upd = await admin
      .from("profiles")
      .update({ phone_verified_at: now })
      .eq("id", userId)
      .eq("phone", row.phone);
    if (upd.error) throw new Error(upd.error.message);
    await admin.from("care_phone_verifications").delete().eq("user_id", userId);
    return { ok: true as const, verified_at: now };
  });
