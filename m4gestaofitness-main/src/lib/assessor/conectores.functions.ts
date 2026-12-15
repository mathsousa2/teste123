// «Meus conectores» no site (08/12, mockup XdKtjzFGYcFW7m4AeRH2e6): os mesmos
// conectores do Google que o app liga, para quem está liberado no Matheus IV —
// não só quem administra. Lê e grava no mesmo lugar que o app e o WhatsApp
// (`assessor_google_contas`), então o status é um só nos três.
//
// A pessoa sai do login do M4: perfil aprovado → celular do cadastro → lista
// do Matheus IV (`pessoaDoUsuario`, a mesma régua do app).

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { origemDaRequisicao } from "./origem";
import type { ClienteGoogle, ConectorGoogle } from "./google-conectores";

export type MeusConectores =
  | { liberado: false; motivo: string }
  | {
      liberado: true;
      conta: { email: string; tipo: ClienteGoogle; ligados: Record<ConectorGoogle, boolean>; driveSoEscolhidos: boolean } | null;
      /** O login que vale para ligar: o da conta ligada, ou o do e-mail do cadastro. */
      cliente: ClienteGoogle;
      /** Esse login está configurado na Vercel? */
      pronto: boolean;
      /** O número do Matheus IV no WhatsApp; null = não configurado ou a Meta não respondeu. */
      whatsapp?: string | null;
    };

async function numeroDoAssessor(): Promise<string | null> {
  const phoneNumberId = process.env.META_WA_ASSESSOR_PHONE_NUMBER_ID?.trim() || null;
  if (!phoneNumberId) return null;
  try {
    const { getWhatsAppDisplayNumber } = await import("@/lib/messaging/whatsapp.server");
    return await getWhatsAppDisplayNumber({ phoneNumberId });
  } catch {
    return null;
  }
}

async function pessoa(userId: string) {
  const { pessoaDoUsuario, ErroApp } = await import("./canal-app.server");
  try {
    return { ok: true as const, p: await pessoaDoUsuario(userId) };
  } catch (e) {
    if (e instanceof ErroApp) return { ok: false as const, motivo: e.message };
    throw e;
  }
}

export const getMeusConectores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MeusConectores> => {
    const r = await pessoa(context.userId);
    if (!r.ok) return { liberado: false, motivo: r.motivo };
    const { googleDaPessoa, clienteParaLigar } = await import("./deps.server");
    const { clientePronto } = await import("./google.server");
    const g = await googleDaPessoa(r.p.telefone);
    const cliente = await clienteParaLigar(r.p.telefone, null);
    return {
      liberado: true,
      conta: g
        ? {
            email: g.email ?? "",
            tipo: g.tipo,
            ligados: {
              agenda: g.ligados.agenda,
              gmail: g.ligados.gmail,
              contatos: g.ligados.contatos,
              tarefas: g.ligados.tarefas,
              drive: g.ligados.drive,
              planilhas: g.ligados.planilhas,
            },
            driveSoEscolhidos: g.ligados.driveEscolhidos && !g.ligados.driveTodos,
          }
        : null,
      cliente,
      pronto: clientePronto(cliente),
      whatsapp: await numeroDoAssessor(),
    };
  });

export const conectarMeuGoogle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ pedido: z.enum(["todos", "agenda", "gmail", "contatos", "tarefas", "drive", "planilhas"]) }).parse(d),
  )
  .handler(async ({ context, data }): Promise<{ url: string }> => {
    const r = await pessoa(context.userId);
    if (!r.ok) throw new Error(r.motivo);
    const { clienteParaLigar, linkDoConector } = await import("./deps.server");
    const { clientePronto } = await import("./google.server");
    const cliente = await clienteParaLigar(r.p.telefone, null);
    if (!clientePronto(cliente)) {
      throw new Error(
        cliente === "publico"
          ? "Conectar conta Google de fora da M4 chega em breve."
          : "A conexão com o Google ainda não foi configurada no M4. Avise quem administra.",
      );
    }
    return { url: await linkDoConector(r.p.telefone, data.pedido, cliente, origemDaRequisicao(getRequest())) };
  });

export const desconectarMeuGoogle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ desligou: boolean }> => {
    const r = await pessoa(context.userId);
    if (!r.ok) throw new Error(r.motivo);
    const { desconectarAgendaPropria } = await import("./deps.server");
    return { desligou: await desconectarAgendaPropria(r.p.telefone) };
  });
