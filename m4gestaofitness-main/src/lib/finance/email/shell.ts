/**
 * Identidade visual dos e-mails do M4 Contas.
 * Rebranding interno (08/12/2026): a moldura clara da M4 (os mesmos neutros
 * de `mailClaro` no registry — petróleo domina, off-white sustenta), Manrope
 * com fallback de sistema (cliente de e-mail não carrega webfont de forma
 * confiável) e o destaque na cor do Contas, lida da ficha do módulo.
 * Puro: sem acesso a rede, banco ou process.env.
 */
import { MODULES } from "@/lib/modules/registry";

const MAIL = MODULES.finance.mail!;
const CORES = MODULES.finance.cores;

/** Cor do Contas para fundo de botão/faixa (texto branco passa 4,5:1). */
export const CONTAS_ACENTO = CORES.acento;
/** Cor do Contas para TEXTO no branco (a tinta, tom escuro da paleta). */
export const CONTAS_TINTA = CORES.tinta;
/** Vermelho SEMÂNTICO (prejuízo), o mesmo `--negative` do tema claro. */
export const NEGATIVO = "#B42318";
const FONT = MAIL.font;

export function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function brl(n: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n || 0);
}

export interface FinanceRow {
  label: string;
  value: string;
  strong?: boolean;
  /** Valor negativo (prejuízo): sai no vermelho semântico, não na cor do módulo. */
  accent?: boolean;
}

export function rowsTable(rows: FinanceRow[]): string {
  const body = rows.map((r) => `
    <tr>
      <td style="padding:9px 0;border-bottom:1px solid ${MAIL.headerBorder};font-size:12px;color:${MAIL.muted};letter-spacing:.2px;">${escapeHtml(r.label)}</td>
      <td align="right" style="padding:9px 0;border-bottom:1px solid ${MAIL.headerBorder};font-family:${FONT};font-variant-numeric:tabular-nums;font-size:${r.strong ? "16px" : "14px"};font-weight:${r.strong ? 700 : 500};color:${r.accent ? NEGATIVO : MAIL.strong};">${escapeHtml(r.value)}</td>
    </tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 20px 0;">${body}</table>`;
}

export function buildFinanceEmailShell(opts: {
  title: string;
  heading: string;
  bodyHtml: string;
  buttonLabel?: string;
  actionLink?: string;
  disclaimer?: string;
}): string {
  const { title, heading, bodyHtml, buttonLabel, actionLink, disclaimer } = opts;
  const button = buttonLabel && actionLink
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 18px 0;">
         <tr><td style="background:${MAIL.accent};border-radius:10px;">
           <a href="${escapeHtml(actionLink)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:14px;font-weight:600;color:${MAIL.accentText};text-decoration:none;">${escapeHtml(buttonLabel)}</a>
         </td></tr>
       </table>
       <p style="margin:0 0 16px 0;font-size:11px;line-height:1.5;color:${MAIL.muted};word-break:break-all;">
         Se o botão não funcionar, copie e cole este link no navegador:<br><span style="color:${MAIL.linkColor};">${escapeHtml(actionLink)}</span>
       </p>`
    : "";
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>body{margin:0;padding:0;}a{text-decoration:none;}</style>
</head>
<body style="margin:0;padding:0;background:${MAIL.pageBg};font-family:${FONT};color:${MAIL.text};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${MAIL.pageBg};padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;width:100%;background:${MAIL.panelBg};border:1px solid ${MAIL.border};border-radius:14px;overflow:hidden;">
      <tr><td style="background:${MAIL.headerBg};border-bottom:1px solid ${MAIL.headerBorder};border-top:4px solid ${MAIL.accent};padding:18px 24px;">
        <div style="font-family:${FONT};font-size:17px;font-weight:700;line-height:1.2;color:${MAIL.nameColor};">M4 <span style="color:${CONTAS_TINTA};">Contas</span></div>
        <div style="font-family:${FONT};font-size:11px;color:${MAIL.muted};letter-spacing:.6px;margin-top:3px;">Gestão financeira</div>
      </td></tr>
      <tr><td style="padding:24px;">
        <h1 style="margin:0 0 14px 0;font-family:${FONT};font-size:19px;line-height:1.35;color:${MAIL.heading};font-weight:700;">${heading}</h1>
        ${bodyHtml}
        ${button}
        ${disclaimer ? `<p style="margin:0;font-size:11px;line-height:1.55;color:${MAIL.muted};">${escapeHtml(disclaimer)}</p>` : ""}
      </td></tr>
      <tr><td style="background:${MAIL.footerBg};border-top:1px solid ${MAIL.headerBorder};padding:14px 24px;">
        <p style="margin:0;font-family:${FONT};font-size:10px;line-height:1.6;color:${MAIL.footerColor};">M4 Contas — Gestão financeira das suas unidades<br>E-mail automático. Não responda a esta mensagem.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}
