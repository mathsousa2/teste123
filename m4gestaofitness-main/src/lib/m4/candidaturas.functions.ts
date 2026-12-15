/**
 * «Trabalhe conosco» — candidaturas do site (11/11/2026).
 *
 * Público (sem login). Três passos, todos no servidor com o cliente admin:
 *  1. `listarUnidadesAbertas` — as academias de `public.units` (só as abertas
 *     estão nesse cadastro; obra não entra).
 *  2. `prepararEnvioCurriculo` — devolve uma URL assinada de upload para o
 *     balde PRIVADO `candidaturas`. O PDF vai direto do navegador para o
 *     Storage: assim um arquivo de 5 MB não passa pelo corpo da função (a
 *     Vercel corta em ~4,5 MB).
 *  3. `enviarCandidatura` — confere o arquivo (existe, ≤ 5 MB, começa com
 *     %PDF), limita por e-mail, grava em `m4_candidaturas` e manda dois
 *     e-mails: o aviso para contato@ (com o PDF) e a confirmação ao candidato.
 *
 * A tabela não tem policy nenhuma: só o service_role escreve (0094). O e-mail
 * é o aviso; o registro no banco é o que o M4 Human vai ler quando existir.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAIL_M4 } from "@/lib/modules/registry";
import { areasCoerentes, SEP } from "./areas";

const BALDE = "candidaturas";
const MAX_BYTES = 5 * 1024 * 1024;
const POR_EMAIL_24H = 3; // a mesma pessoa, no máximo 3 envios por dia
const GERAL_10MIN = 30; // freio de enxurrada
export const EMAIL_CONTATO = "contato@m4gestaofitness.com.br";

export { AREAS, type Porta } from "./areas";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const listarUnidadesAbertas = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ id: string; nome: string }[] | null> => {
    const db = await admin();
    const { data, error } = await db.from("units").select("id, name").order("sort_order");
    // «não sei» ≠ «não há» (CLAUDE.md §3): falha vira null, não lista vazia
    if (error) {
      console.error("[candidaturas] unidades", error);
      return null;
    }
    return (data ?? []).map((u: { id: string; name: string }) => ({ id: u.id, nome: u.name }));
  },
);

export const prepararEnvioCurriculo = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ ok: true; path: string; token: string } | { ok: false; erro: string }> => {
    const db = await admin();
    const path = `recebidos/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.pdf`;
    const { data, error } = await db.storage.from(BALDE).createSignedUploadUrl(path);
    if (error || !data?.token) {
      console.error("[candidaturas] upload assinado", error);
      return { ok: false, erro: "Não conseguimos preparar o envio do arquivo. Tente de novo." };
    }
    return { ok: true, path, token: data.token };
  },
);

const Entrada = z
  .object({
    porta: z.enum(["academia", "m4", "prestador"]),
    empresa: z.string().trim().max(160).optional().default(""),
    unidades: z.array(z.string().min(1).max(20)).max(20),
    areas: z.array(z.string().max(120)).max(30),
    areaOutros: z.string().trim().max(200).optional().default(""),
    nome: z.string().trim().min(2, "Informe seu nome.").max(160),
    email: z.string().trim().toLowerCase().email("E-mail inválido.").max(254),
    whatsapp: z.string().trim().max(40).optional().default(""),
    linkedin: z.string().trim().max(300).optional().default(""),
    mensagem: z.string().trim().max(2000).optional().default(""),
    // o PDF é obrigatório para academia/equipe M4; prestador pode mandar só site/Instagram
    curriculoPath: z
      .string()
      .regex(/^recebidos\/\d{4}-\d{2}\/[0-9a-f-]{36}\.pdf$/)
      .optional(),
    curriculoNome: z.string().trim().min(1).max(200).optional(),
    siteUrl: z.string().trim().max(300).optional().default(""),
    instagram: z.string().trim().max(100).optional().default(""),
    consentimento: z.literal(true, {
      errorMap: () => ({ message: "Autorize a guarda do currículo." }),
    }),
    // honeypot: campo invisível; gente não preenche, robô preenche
    site: z.string().max(0).optional().default(""),
  })
  .refine(
    (d) =>
      d.porta === "academia"
        ? d.unidades.length >= 1
        : d.porta === "m4"
          ? d.unidades.length === 0
          : true, // prestador: as unidades que atende, ou nenhuma
    {
      message: "Escolha pelo menos uma unidade.",
    },
  )
  .refine((d) => d.porta === "prestador" || !!d.curriculoPath, {
    message: "Anexe seu currículo em PDF.",
  })
  .refine((d) => !d.curriculoPath === !d.curriculoNome, { message: "Anexe o PDF de novo." });

export type EntradaCandidatura = z.input<typeof Entrada>;

function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

async function enviarEmail(args: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  anexo?: { filename: string; contentBase64: string };
}): Promise<string> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "falhou: RESEND_API_KEY ausente";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: MAIL_M4.from,
        to: [args.to],
        subject: args.subject,
        html: args.html,
        text: args.text,
        ...(args.replyTo ? { reply_to: args.replyTo } : {}),
        ...(args.anexo
          ? { attachments: [{ filename: args.anexo.filename, content: args.anexo.contentBase64 }] }
          : {}),
      }),
    });
    if (!res.ok) return `falhou: ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`;
    return "enviado";
  } catch (e) {
    return `falhou: ${String((e as Error)?.message ?? e).slice(0, 200)}`;
  }
}

export const enviarCandidatura = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Entrada.parse(input))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; erro: string }> => {
    const db = await admin();

    // honeypot preenchido = robô; responde «ok» sem gravar nada
    if (data.site) return { ok: true };

    // unidades e áreas só das listas válidas
    const unidadesRes = await db.from("units").select("id, name");
    if (unidadesRes.error)
      return { ok: false, erro: "Não conseguimos conferir as unidades. Tente de novo." };
    const nomeDe = new Map<string, string>(
      (unidadesRes.data ?? []).map((u: { id: string; name: string }) => [u.id, u.name]),
    );
    if (data.unidades.some((u) => !nomeDe.has(u))) return { ok: false, erro: "Unidade inválida." };
    if (!areasCoerentes(data.porta, data.areas)) return { ok: false, erro: "Área inválida." };

    // limites
    const desde24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const porEmail = await db
      .from("m4_candidaturas")
      .select("id", { count: "exact", head: true })
      .eq("email", data.email)
      .gte("criado_em", desde24h);
    if (porEmail.error)
      return { ok: false, erro: "Não conseguimos registrar agora. Tente de novo." };
    if ((porEmail.count ?? 0) >= POR_EMAIL_24H)
      return { ok: false, erro: "Recebemos seus envios de hoje. Tente de novo amanhã." };
    const desde10min = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const geral = await db
      .from("m4_candidaturas")
      .select("id", { count: "exact", head: true })
      .gte("criado_em", desde10min);
    if ((geral.count ?? 0) >= GERAL_10MIN)
      return { ok: false, erro: "Muitos envios agora. Tente de novo em alguns minutos." };

    // o arquivo (quando houver): existe, cabe, é PDF de verdade, e ainda não foi usado
    let buf: Buffer | null = null;
    if (data.curriculoPath) {
      const arq = await db.storage.from(BALDE).download(data.curriculoPath);
      if (arq.error || !arq.data)
        return { ok: false, erro: "O arquivo não chegou. Anexe o PDF de novo." };
      buf = Buffer.from(await (arq.data as Blob).arrayBuffer());
      if (buf.length === 0 || buf.length > MAX_BYTES)
        return { ok: false, erro: "O arquivo precisa ser um PDF de até 5 MB." };
      if (buf.subarray(0, 5).toString("latin1") !== "%PDF-")
        return { ok: false, erro: "O arquivo enviado não é um PDF." };
      const jaUsado = await db
        .from("m4_candidaturas")
        .select("id", { head: true, count: "exact" })
        .eq("curriculo_path", data.curriculoPath);
      if ((jaUsado.count ?? 0) > 0) return { ok: false, erro: "Este envio já foi registrado." };
    }
    const prestador = data.porta === "prestador";

    const ins = await db
      .from("m4_candidaturas")
      .insert({
        porta: data.porta,
        unidades: data.unidades,
        areas: data.areas,
        area_outros: data.areas.includes("Outros") ? data.areaOutros || null : null,
        nome: data.nome,
        email: data.email,
        whatsapp: data.whatsapp || null,
        empresa: prestador ? data.empresa || null : null,
        linkedin: data.linkedin || null,
        mensagem: data.mensagem || null,
        curriculo_path: data.curriculoPath ?? null,
        curriculo_nome: data.curriculoNome ? data.curriculoNome.slice(0, 200) : null,
        curriculo_bytes: buf ? buf.length : null,
        site: prestador ? data.siteUrl || null : null,
        instagram: prestador ? data.instagram || null : null,
        consentimento_em: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (ins.error) {
      console.error("[candidaturas] insert", ins.error);
      return { ok: false, erro: "Não conseguimos registrar agora. Tente de novo." };
    }

    // e-mails — falha de e-mail não desfaz a candidatura (ela já está guardada)
    const nomesUnidades = data.unidades.map((u) => nomeDe.get(u)).join(", ");
    const onde =
      data.porta === "academia"
        ? `Academia — ${nomesUnidades}`
        : data.porta === "m4"
          ? "Equipe M4"
          : `Prestador de serviço — ${nomesUnidades || "qualquer unidade"}`;
    // no e-mail, só as folhas (o caminho mais fundo de cada ramo), legíveis
    const folhas = data.areas.filter((a) => !data.areas.some((b) => b.startsWith(a + SEP)));
    const areas = [
      ...folhas.filter((a) => a !== "Outros"),
      ...(data.areas.includes("Outros") && data.areaOutros ? [`Outros: ${data.areaOutros}`] : []),
    ];
    const linhas: [string, string][] = [
      ["Onde", onde],
      ["Área", areas.join(", ") || "não informada"],
      ["Nome", data.nome],
      ...(data.porta === "prestador"
        ? ([["Empresa", data.empresa || "—"]] as [string, string][])
        : []),
      ["E-mail", data.email],
      ["WhatsApp", data.whatsapp || "—"],
      ["LinkedIn", data.linkedin || "—"],
      ...(prestador
        ? ([
            ["Site", data.siteUrl || "—"],
            ["Instagram", data.instagram || "—"],
            ["Portfólio", data.curriculoNome ? "em anexo" : "não enviado"],
          ] as [string, string][])
        : []),
      ["Mensagem", data.mensagem || "—"],
    ];
    const assuntoAviso = `Nova candidatura: ${areas[0] ?? "sem área"} · ${onde}`;
    const avisoHtml = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#0F2E3D">
<p><strong>Nova candidatura pelo site</strong> (Trabalhe conosco)</p>
<table cellpadding="6" style="border-collapse:collapse">${linhas
      .map(
        ([k, v]) =>
          `<tr><td style="color:#3c5560;vertical-align:top">${esc(k)}</td><td>${esc(v).replace(/\n/g, "<br>")}</td></tr>`,
      )
      .join("")}</table>
<p style="color:#3c5560">${buf ? "O PDF vai em anexo. " : ""}Responder este e-mail fala direto com a pessoa. Guardado no M4 até ${new Date(Date.now() + 365 * 24 * 3600 * 1000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} (consentimento LGPD).</p></div>`;
    const avisoTexto = `Nova candidatura pelo site\n\n${linhas.map(([k, v]) => `${k}: ${v}`).join("\n")}${buf ? "\n\nPDF em anexo." : ""}`;
    const aviso = await enviarEmail({
      to: EMAIL_CONTATO,
      subject: assuntoAviso.slice(0, 180),
      html: avisoHtml,
      text: avisoTexto,
      replyTo: data.email,
      ...(buf && data.curriculoNome
        ? {
            anexo: {
              filename:
                data.curriculoNome.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "arquivo.pdf",
              contentBase64: buf.toString("base64"),
            },
          }
        : {}),
    });
    const oQue = prestador ? "sua apresentação" : "seu currículo";
    const quando = prestador
      ? "quando surgir um serviço que combine"
      : "quando abrir uma vaga que combine";
    const primeiroNome = data.nome.split(/\s+/)[0];
    const confirmacao = await enviarEmail({
      to: data.email,
      subject: `Recebemos ${oQue} — M4 Gestão Fitness`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0F2E3D;max-width:520px">
<p>Olá, ${esc(primeiroNome)}!</p>
<p>Recebemos ${oQue} para <strong>${esc(onde)}</strong>. Fica guardado com a gente por até 12 meses, e entramos em contato ${quando}.</p>
<p>Para pedir a exclusão a qualquer momento, responda este e-mail ou escreva para ${EMAIL_CONTATO}.</p>
<p style="color:#3c5560">M4 Gestão Fitness — Gestão que aprende.</p></div>`,
      text: `Olá, ${primeiroNome}!\n\nRecebemos ${oQue} para ${onde}. Fica guardado por até 12 meses, e entramos em contato ${quando}.\n\nPara pedir a exclusão, responda este e-mail ou escreva para ${EMAIL_CONTATO}.\n\nM4 Gestão Fitness`,
      replyTo: EMAIL_CONTATO,
    });
    await db
      .from("m4_candidaturas")
      .update({ aviso_status: aviso, confirmacao_status: confirmacao })
      .eq("id", ins.data.id);

    return { ok: true };
  });
