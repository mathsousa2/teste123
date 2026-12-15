/**
 * Construtor COMPARTILHADO do e-mail de convite dos módulos M4.
 * A estrutura (quem convidou, o que a pessoa vai encontrar, o que precisa
 * fazer, o botão) é a mesma para todo mundo; o que muda por módulo — marca,
 * cor, nome, remetente — vem da ficha em `src/lib/modules/registry.ts`.
 *
 * Puro: sem rede, sem banco, sem process.env.
 */
import type { ModuleMailTheme } from "@/lib/modules/registry";

export function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export interface InviteEmailData {
  /** Nome de quem recebe. */
  inviteeName: string;
  /** Nome de quem convidou. */
  inviterName: string;
  /** Papel concedido, já em português. */
  roleLabel: string;
  /** Unidades visíveis, já formatadas ("Aricanduva, Penha"). */
  scopeLabel: string;
  /** Acesso a todas as unidades — omite o trecho de escopo. */
  scopeAll?: boolean;
  /** Link de aceite (magic link que cai na tela de convite do módulo). */
  actionLink: string;
  /** Assunto customizado; por padrão sai do tema. */
  subject?: string;
}

function bg(color: string, img?: string | null): string {
  return img ? `${color} url('${img}') repeat` : color;
}

/** Trecho de escopo: opcional, porque nem todo módulo fala em "unidade". */
function scopeFragment(theme: ModuleMailTheme, d: InviteEmailData): string {
  if (d.scopeAll || !d.scopeLabel) return "";
  const strong = (t: string) =>
    `<strong style="color:${theme.strong};font-weight:600;">${escapeHtml(t)}</strong>`;
  if (theme.scopeWording === "unidade") {
    return d.roleLabel.toLowerCase().includes("unidade")
      ? ` — ${strong(d.scopeLabel)}`
      : ` da unidade ${strong(d.scopeLabel)}`;
  }
  return ` — ${strong(d.scopeLabel)}`;
}

export interface BuiltInviteEmail {
  subject: string;
  html: string;
  text: string;
}

/** Moldura do e-mail do módulo — usada pelo convite e por outros avisos. */
export function buildModuleEmailShell(
  theme: ModuleMailTheme,
  o: { title: string; heading: string; bodyHtml: string; buttonLabel: string; actionLink: string; disclaimer: string },
): string {
  return `<!doctype html>
<html lang="pt-BR"${theme.dark ? ` style="color-scheme:dark;supported-color-schemes:dark;"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">${theme.dark ? `
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">` : ""}
<title>${escapeHtml(o.title)}</title>
<style>${theme.dark ? ":root{color-scheme:dark;supported-color-schemes:dark;}" : ""}body{margin:0;padding:0;}a{text-decoration:none;}</style>
</head>
<body style="margin:0;padding:0;background:${bg(theme.pageBg, theme.pageBgImg)};font-family:${theme.font};color:${theme.heading};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(o.title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg(theme.pageBg, theme.pageBgImg)};padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="${theme.width}" cellpadding="0" cellspacing="0" border="0" style="max-width:${theme.width}px;width:100%;background:${bg(theme.panelBg, theme.panelBgImg)};border:1px solid ${theme.border};border-radius:14px;overflow:hidden;">
      <tr><td style="background:${bg(theme.headerBg, theme.headerBgImg)};padding:20px 24px;border-bottom:1px solid ${theme.headerBorder};">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="vertical-align:middle;padding-right:14px;">
              <img src="${theme.logoUrl}" width="44" height="44" alt="${escapeHtml(theme.moduleName)}" style="display:block;width:44px;height:44px;border-radius:11px;border:0;outline:none;text-decoration:none;">
            </td>
            <td style="vertical-align:middle;">
              <div style="font-size:17px;font-weight:600;line-height:1.2;">
                <span style="color:${theme.nameColor};">M4 </span><span style="color:${theme.accent};">${escapeHtml(theme.short)}</span>
              </div>
              <div style="font-size:11px;color:${theme.muted};letter-spacing:0.4px;margin-top:2px;">${escapeHtml(theme.subtitle)}</div>
            </td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="background:${bg(theme.panelBg, theme.panelBgImg)};padding:24px;">
        <h1 style="margin:0 0 14px 0;font-size:21px;line-height:1.3;color:${theme.heading};font-weight:600;">${o.heading}</h1>
        ${o.bodyHtml}
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px 0;">
          <tr><td style="background:${theme.accent};border-radius:10px;">
            <a href="${escapeHtml(o.actionLink)}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;color:${theme.accentText};text-decoration:none;font-family:inherit;">${escapeHtml(o.buttonLabel)}</a>
          </td></tr>
        </table>
        <p style="margin:0 0 16px 0;font-size:12px;line-height:1.5;color:${theme.muted};word-break:break-all;">
          Se o botão não funcionar, copie e cole este link no navegador:<br><span style="color:${theme.linkColor};">${escapeHtml(o.actionLink)}</span>
        </p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:${theme.muted};">
          ${escapeHtml(o.disclaimer)}
        </p>
      </td></tr>
      <tr><td style="background:${bg(theme.footerBg, theme.footerBgImg)};border-top:1px solid ${theme.headerBorder};padding:14px 24px;">
        <p style="margin:0;font-size:11px;line-height:1.5;color:${theme.footerColor};">${escapeHtml(theme.footerText)}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

export function buildInviteEmail(theme: ModuleMailTheme, d: InviteEmailData): BuiltInviteEmail {
  const frag = scopeFragment(theme, d);
  const title = `Convite ${theme.moduleName}`;
  const heading = `Olá, ${escapeHtml(d.inviteeName)}.`;
  const disclaimer = "Se você não esperava este convite, pode ignorar este e-mail com segurança.";
  const buttonLabel = "Criar meu acesso";

  const bodyHtml = `
        <p style="margin:0 0 14px 0;font-size:15px;line-height:1.55;color:${theme.text};">
          ${escapeHtml(d.inviterName)} convidou você para o <strong style="color:${theme.strong};font-weight:600;">${escapeHtml(theme.moduleName)}</strong> como <strong style="color:${theme.strong};font-weight:600;">${escapeHtml(d.roleLabel)}</strong>${frag}.
        </p>
        <p style="margin:0 0 20px 0;font-size:13px;line-height:1.55;color:${theme.muted};">
          ${escapeHtml(theme.explain)}
        </p>`;

  const html = buildModuleEmailShell(theme, {
    title, heading, bodyHtml, buttonLabel, actionLink: d.actionLink, disclaimer,
  });

  const escopo = d.scopeAll || !d.scopeLabel ? "" : ` — ${d.scopeLabel}`;
  const text = [
    `Olá, ${d.inviteeName}.`,
    "",
    `${d.inviterName} convidou você para o ${theme.moduleName} como ${d.roleLabel}${escopo}.`,
    theme.explain,
    "",
    `${buttonLabel}: ${d.actionLink}`,
    "",
    disclaimer,
    "",
    "—",
    theme.footerText,
  ].join("\n");

  const subject =
    d.subject ??
    (d.scopeAll || !d.scopeLabel
      ? theme.subjectPrefix
      : `${theme.subjectPrefix} — ${d.scopeLabel}`);

  return { subject, html, text };
}
