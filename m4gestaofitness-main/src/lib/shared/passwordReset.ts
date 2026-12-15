// Redefinição de senha compartilhada entre os módulos M4.
//
// A tela NÃO escolhe mais o caminho de retorno: ela diz de qual módulo é o
// pedido (`moduleKey`) e a ficha do módulo (`MODULES[...].resetPath`) decide
// para onde o link volta e com qual remetente/identidade o e-mail sai.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MODULES, type ModuleKey } from "@/lib/modules/registry";

const CHAVES = ["finance", "care", "human", "legal", "supply"] as const;

async function montarHtml(moduleKey: ModuleKey, actionLink: string): Promise<string> {
  const { buildModuleEmailShell } = await import("@/lib/shared/inviteEmail");
  const mail = MODULES[moduleKey].mail!;
  const bodyHtml = `
        <p style="margin:0 0 20px 0;font-size:15px;line-height:1.55;color:${mail.text};">
          Você pediu para redefinir sua senha no <strong style="color:${mail.strong};font-weight:600;">${mail.moduleName}</strong>. Clique abaixo para escolher uma nova.
        </p>`;
  return buildModuleEmailShell(mail, {
    title: `Redefinir senha — ${mail.moduleName}`,
    heading: "Redefinir sua senha",
    bodyHtml,
    buttonLabel: "Redefinir senha",
    actionLink,
    disclaimer: "Se você não pediu isso, ignore este e-mail com segurança.",
  });
}

export const sendPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      email: z.string().trim().email().max(255),
      moduleKey: z.enum(CHAVES),
    }).parse(input)
  )
  .handler(async ({ data }) => {
    const moduleKey = data.moduleKey as ModuleKey;
    const ficha = MODULES[moduleKey];
    if (!ficha.mail || !ficha.resetPath) {
      throw new Error(`O módulo ${ficha.name} ainda não envia e-mail de redefinição de senha.`);
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const origin = process.env.SITE_URL || process.env.PUBLIC_SITE_URL || "https://m4gestaofitness.com.br";
    const redirectTo = `${origin.replace(/\/+$/, "")}${ficha.resetPath}`;

    const gen = await (supabaseAdmin as any).auth.admin.generateLink({
      type: "recovery",
      email: data.email,
      options: { redirectTo },
    });
    if (gen.error) {
      const msg = String(gen.error.message || "").toLowerCase();
      const code = String((gen.error as any).code || "").toLowerCase();
      const status = Number((gen.error as any).status || 0);
      const isUserNotFound =
        code.includes("user_not_found") ||
        msg.includes("user not found") ||
        msg.includes("no user") ||
        msg.includes("not found") ||
        status === 404;
      if (isUserNotFound) {
        // Anti-enumeração: não revela que o e-mail não existe.
        console.error("[sendPasswordReset] generateLink user-not-found:", gen.error.message);
        return { ok: true as const };
      }
      // Erro de infra/configuração — propaga pra UI mostrar falha real.
      console.error("[sendPasswordReset] generateLink infra error:", gen.error);
      throw new Error(`Falha ao gerar link de recuperação: ${gen.error.message || "erro desconhecido"}`);
    }
    const actionLink: string | null = gen.data?.properties?.action_link ?? null;
    if (!actionLink) {
      console.error("[sendPasswordReset] generateLink sem action_link");
      throw new Error("Falha ao gerar link de recuperação (link vazio).");
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error("[sendPasswordReset] RESEND_API_KEY ausente");
      throw new Error("RESEND_API_KEY não configurada.");
    }

    const html = await montarHtml(moduleKey, actionLink);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: ficha.mail.from,
        to: [data.email],
        subject: `Redefinir sua senha — ${ficha.mail.moduleName}`,
        html,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(`[sendPasswordReset] Resend não-2xx (${res.status}): ${text}`);
      throw new Error(`Resend falhou (${res.status}): ${text}`);
    }
    return { ok: true as const };
  });
