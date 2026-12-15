import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rotuloPapelFinance } from "./roles";

const periodo = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
});

/** Prévia do fechamento: números do DRE + situação de cada sócio. */
export const previewFechamentoEmail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => periodo.parse(i))
  .handler(async ({ data, context }) => {
    const { computeFechamento, listarDestinatarios, contratosPendentesReimport } =
      await import("./email/fechamento.server");
    const resumo = await computeFechamento(context.supabase, data.unitId, data.year, data.month);
    const destinatarios = await listarDestinatarios(
      context.supabase, data.unitId, data.year, data.month, resumo.resultado,
    );
    const pendentes = await contratosPendentesReimport(context.supabase, data.unitId, data.year, data.month);
    const { loadResumoDivida } = await import("./financiamentos.server");
    const divida = await loadResumoDivida(context.supabase, data.unitId, data.year, data.month);
    return { resumo, destinatarios, contratosPendentes: pendentes, divida };
  });

/** Envia o fechamento do mês aos sócios selecionados (ou teste para mim). */
export const enviarFechamentoEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    periodo.extend({
      userIds: z.array(z.string().uuid()).default([]),
      teste: z.boolean().default(false),
      reenviar: z.boolean().default(false),
      /** PDFs gerados no navegador, um por destinatário (chave = userId, ou "teste"). */
      anexos: z.array(z.object({
        userId: z.string().min(1),
        filename: z.string().min(1),
        contentBase64: z.string().min(1),
      })).default([]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // Quem administra o cliente DONO da unidade (não o admin global da plataforma).
    const { exigirAdminDoCodigoUnidade } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminDoCodigoUnidade(context.supabase, context.userId, data.unitId);

    const { computeFechamento, listarDestinatarios } = await import("./email/fechamento.server");
    const { buildFechamentoEmail } = await import("./email/templates");
    const { sendFinanceEmail, siteOrigin } = await import("./email/send.server");

    const resumo = await computeFechamento(context.supabase, data.unitId, data.year, data.month);
    const link = `${siteOrigin()}/contas/resumo?unit=${encodeURIComponent(data.unitId)}`;

    if (data.teste) {
      const { data: me } = await context.supabase
        .from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle();
      if (!me?.email) throw new Error("Seu perfil não tem e-mail cadastrado.");
      const mail = buildFechamentoEmail({
        nome: me.display_name || "você",
        unidade: resumo.unitName, mesLabel: resumo.mesLabel,
        faturamento: resumo.faturamento, despesa: resumo.despesa,
        resultado: resumo.resultado, margem: resumo.margem,
        participacaoPct: 100, participacaoValor: resumo.resultado,
        link, teste: true,
      });
      const anexoTeste = data.anexos.find((a) => a.userId === "teste" || a.userId === context.userId);
      const r = await sendFinanceEmail({
        tipo: "fechamento", to: me.email, subject: `[teste] ${mail.subject}`, html: mail.html, text: mail.text,
        userId: context.userId, unitId: data.unitId, ano: data.year, mes: data.month,
        enviadoPor: context.userId, teste: true,
        anexo: anexoTeste ? { filename: anexoTeste.filename, contentBase64: anexoTeste.contentBase64 } : null,
      });
      return { enviados: r.ok ? 1 : 0, pulados: 0, falhas: r.ok ? [] : [{ email: r.email, erro: r.erro }] };
    }

    const destinatarios = await listarDestinatarios(
      context.supabase, data.unitId, data.year, data.month, resumo.resultado,
    );
    const alvo = destinatarios.filter(
      (d) => d.apto && (data.userIds.length === 0 || data.userIds.includes(d.userId)),
    );

    let enviados = 0;
    let pulados = 0;
    const falhas: Array<{ email: string; erro?: string }> = [];
    for (const d of alvo) {
      if (d.jaEnviado && !data.reenviar) { pulados += 1; continue; }
      const mail = buildFechamentoEmail({
        nome: d.nome, unidade: resumo.unitName, mesLabel: resumo.mesLabel,
        faturamento: resumo.faturamento, despesa: resumo.despesa,
        resultado: resumo.resultado, margem: resumo.margem,
        participacaoPct: d.participacaoPct, participacaoValor: d.participacaoValor,
        link,
      });
      const anexo = data.anexos.find((a) => a.userId === d.userId);
      const r = await sendFinanceEmail({
        tipo: "fechamento", to: d.email, subject: mail.subject, html: mail.html, text: mail.text,
        userId: d.userId, unitId: data.unitId, ano: data.year, mes: data.month,
        enviadoPor: context.userId,
        anexo: anexo ? { filename: anexo.filename, contentBase64: anexo.contentBase64 } : null,
      });
      if (r.ok) enviados += 1; else falhas.push({ email: r.email, erro: r.erro });
    }
    return { enviados, pulados, falhas };
  });

/** Alerta operacional: amortização extraordinária sem reimportação do cronograma. */
export const enviarAlertaOperacional = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => periodo.extend({ teste: z.boolean().default(false) }).parse(i))
  .handler(async ({ data, context }) => {
    // Quem administra o cliente DONO da unidade (não o admin global da plataforma).
    const { exigirAdminDoCodigoUnidade } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminDoCodigoUnidade(context.supabase, context.userId, data.unitId);

    const { computeFechamento, contratosPendentesReimport } = await import("./email/fechamento.server");
    const { buildAlertaEmail } = await import("./email/templates");
    const { sendFinanceEmail, siteOrigin, jaEnviado } = await import("./email/send.server");

    const resumo = await computeFechamento(context.supabase, data.unitId, data.year, data.month);
    const contratos = await contratosPendentesReimport(context.supabase, data.unitId, data.year, data.month);
    if (contratos.length === 0 && !data.teste) return { enviados: 0, pulados: 0, motivo: "nada pendente" };

    const link = `${siteOrigin()}/contas/financiamentos`;

    const { data: me } = await context.supabase
      .from("profiles").select("id, display_name, email").eq("id", context.userId).maybeSingle();

    let alvos: Array<{ id: string; nome: string; email: string }> = [];
    if (data.teste) {
      if (!me?.email) throw new Error("Seu perfil não tem e-mail cadastrado.");
      alvos = [{ id: context.userId, nome: me.display_name || "você", email: me.email }];
    } else {
      const { data: admins } = await context.supabase
        .from("user_roles").select("user_id").eq("role", "admin");
      const ids = (admins ?? []).map((r) => r.user_id as string);
      const { data: profs } = ids.length
        ? await context.supabase
            .from("profiles").select("id, display_name, email, status").in("id", ids)
        : { data: [] as Record<string, unknown>[] };
      alvos = ((profs ?? []) as unknown as Record<string, unknown>[])
        .filter((p) => p.email && p.status === "approved")
        .map((p) => ({ id: p.id as string, nome: (p.display_name as string) || "", email: p.email as string }));
    }

    let enviados = 0;
    let pulados = 0;
    for (const a of alvos) {
      if (!data.teste && await jaEnviado({
        tipo: "alerta", to: a.email, unitId: data.unitId, ano: data.year, mes: data.month,
      })) { pulados += 1; continue; }
      const mail = buildAlertaEmail({
        nome: a.nome || "você", unidade: resumo.unitName, mesLabel: resumo.mesLabel,
        contratos, link, teste: data.teste,
      });
      const r = await sendFinanceEmail({
        tipo: "alerta", to: a.email,
        subject: data.teste ? `[teste] ${mail.subject}` : mail.subject,
        html: mail.html, text: mail.text, userId: a.id, unitId: data.unitId, ano: data.year, mes: data.month,
        enviadoPor: context.userId, teste: data.teste,
      });
      if (r.ok) enviados += 1;
    }
    return { enviados, pulados, motivo: null as string | null };
  });

/** Convite de acesso ao M4 Finance (usa o fluxo de link do Supabase). */
export const enviarConviteFinance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    // Convite ao M4 Finance é cadastro de pessoa (profiles/user_roles/user_units, sem cliente dono):
    // continua de quem administra a plataforma M4.
    const { exigirAdminM4 } = await import("@/lib/m4/acessoCliente.server");
    await exigirAdminM4(context.supabase, context.userId);

    const { data: alvo } = await context.supabase
      .from("profiles").select("id, display_name, email").eq("id", data.userId).maybeSingle();
    if (!alvo?.email) throw new Error("Este usuário não tem e-mail cadastrado.");

    const { data: unidades } = await context.supabase
      .from("user_units").select("unit_id").eq("user_id", data.userId);
    const ids = (unidades ?? []).map((u) => u.unit_id as string);
    const { data: us } = ids.length
      ? await context.supabase.from("units").select("id, name").in("id", ids)
      : { data: [] as Array<{ id: string; name: string }> };
    const nomes = (us ?? []).map((u) => u.name).join(", ");

    const { data: eu } = await context.supabase
      .from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle();

    const { data: papeis } = await context.supabase
      .from("user_roles").select("role").eq("user_id", data.userId);
    const lista = (papeis ?? []).map((r) => String(r.role));
    const papel =
      lista.find((r) => r === "admin") ?? lista.find((r) => r === "manager") ??
      lista.find((r) => r === "socio_investidor") ?? lista.find((r) => r === "viewer") ?? null;

    const { buildConviteEmail } = await import("./email/templates");
    const { sendFinanceEmail, siteOrigin } = await import("./email/send.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const redirectTo = `${siteOrigin()}/contas/convite`;
    let actionLink: string | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gen = await (supabaseAdmin as any).auth.admin.generateLink({
      type: "magiclink", email: alvo.email, options: { redirectTo },
    });
    // Link NOSSO com o hashed_token — a URL crua do Supabase nunca sai daqui.
    const { montarLinkConvite } = await import("@/lib/auth/conviteToken");
    const th = gen?.data?.properties?.hashed_token as string | undefined;
    actionLink = th ? montarLinkConvite(siteOrigin(), th, "magiclink") : null;
    if (!actionLink) actionLink = redirectTo;

    const mail = buildConviteEmail({
      nome: alvo.display_name || alvo.email.split("@")[0],
      convidadoPor: eu?.display_name || "A equipe M4",
      unidades: nomes,
      roleLabel: rotuloPapelFinance(papel),
      actionLink,
    });
    const r = await sendFinanceEmail({
      tipo: "convite", to: alvo.email, subject: mail.subject, html: mail.html, text: mail.text,
      userId: alvo.id, enviadoPor: context.userId,
      replyTo: eu?.email ?? null,
    });
    if (!r.ok) throw new Error(r.erro || "Falha ao enviar o convite.");
    return { ok: true, email: r.email };
  });

/** Preferência do próprio usuário: receber (ou não) o fechamento por e-mail. */
export const setMinhaPreferenciaEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ receber: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .from("profiles").update({ finance_email_mensal: data.receber } as any)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getMinhaPreferenciaEmail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("profiles").select("finance_email_mensal").eq("id", context.userId).maybeSingle();
    const row = (data ?? {}) as Record<string, unknown>;
    return { receber: (row.finance_email_mensal as boolean | undefined) ?? true };
  });
