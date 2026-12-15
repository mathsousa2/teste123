/**
 * Templates dos três e-mails do M4 Contas. Puros: recebem dados prontos e
 * devolvem { subject, html }. Nenhum cálculo acontece aqui — os números vêm do
 * motor do DRE (`calcMonth`).
 */
import { buildFinanceEmailShell, escapeHtml, brl, rowsTable, CONTAS_TINTA } from "./shell";
import { buildInviteEmail } from "@/lib/shared/inviteEmail";
import { MODULES } from "@/lib/modules/registry";

const MAIL = MODULES.finance.mail!;

export type FinanceEmailTipo = "convite" | "convite_reenvio" | "fechamento" | "alerta";

export interface BuiltEmail {
  subject: string;
  html: string;
  /** Versão em texto puro (multipart), obrigatória em todos os e-mails. */
  text: string;
}

const ASSINATURA = "\n\n—\nM4 Contas — Gestão financeira das suas unidades\nE-mail automático. Não responda a esta mensagem.";

function txt(...linhas: string[]): string {
  return linhas.filter(Boolean).join("\n") + ASSINATURA;
}

/**
 * a) Convite de acesso ao M4 Contas.
 * A composição é a do construtor COMPARTILHADO (`@/lib/shared/inviteEmail`);
 * a identidade (cor do Contas, remetente, marca) vem da ficha do módulo.
 */
export function buildConviteEmail(opts: {
  nome: string;
  convidadoPor: string;
  unidades: string;
  /** Papel concedido, já em português. */
  roleLabel: string;
  actionLink: string;
}): BuiltEmail {
  const built = buildInviteEmail(MODULES.finance.mail!, {
    inviteeName: opts.nome,
    inviterName: opts.convidadoPor,
    roleLabel: opts.roleLabel,
    scopeLabel: opts.unidades,
    scopeAll: !opts.unidades,
    actionLink: opts.actionLink,
  });
  return { subject: built.subject, html: built.html, text: built.text };
}


/** b) Fechamento do mês, com a participação do sócio. */
export function buildFechamentoEmail(opts: {
  nome: string;
  unidade: string;
  mesLabel: string;
  faturamento: number;
  despesa: number;
  resultado: number;
  margem: number;
  participacaoPct: number;
  participacaoValor: number;
  link: string;
  teste?: boolean;
}): BuiltEmail {
  const bodyHtml = `
    <p style="margin:0 0 4px 0;font-size:14px;line-height:1.6;color:${MAIL.text};">
      Fechamento de <strong>${escapeHtml(opts.unidade)}</strong> — <strong>${escapeHtml(opts.mesLabel)}</strong>.
    </p>
    ${opts.teste ? `<p style="margin:0 0 10px 0;font-size:11px;color:${CONTAS_TINTA};">Este é um envio de teste.</p>` : ""}
    ${rowsTable([
      { label: "Faturamento", value: brl(opts.faturamento) },
      { label: "Despesa total", value: brl(opts.despesa) },
      { label: "Resultado líquido", value: brl(opts.resultado), strong: true, accent: opts.resultado < 0 },
      { label: "Margem", value: `${opts.margem.toFixed(1)}%` },
      {
        label: `Sua participação (${opts.participacaoPct.toFixed(2).replace(/\.00$/, "")}%)`,
        value: brl(opts.participacaoValor),
        strong: true,
      },
    ])}
    <p style="margin:0 0 16px 0;font-size:11px;line-height:1.6;color:${MAIL.muted};">
      A despesa total não inclui amortização extraordinária.
    </p>`;
  return {
    subject: `Fechamento ${opts.mesLabel} — ${opts.unidade}`,
    html: buildFinanceEmailShell({
      title: `Fechamento ${opts.mesLabel} — ${opts.unidade}`,
      heading: `Olá, ${escapeHtml(opts.nome)}.`,
      bodyHtml,
      buttonLabel: "Ver no M4 Contas",
      actionLink: opts.link,
      disclaimer: "Para não receber o fechamento por e-mail, desligue a preferência em Conta.",
    }),
    text: txt(
      `Olá, ${opts.nome}.`,
      "",
      `Fechamento de ${opts.unidade} — ${opts.mesLabel}.`,
      opts.teste ? "(envio de teste)" : "",
      "",
      `Faturamento......: ${brl(opts.faturamento)}`,
      `Despesa total....: ${brl(opts.despesa)}`,
      `Resultado líquido: ${brl(opts.resultado)}`,
      `Margem...........: ${opts.margem.toFixed(1)}%`,
      `Sua participação (${opts.participacaoPct.toFixed(2).replace(/\.00$/, "")}%): ${brl(opts.participacaoValor)}`,
      "",
      "A despesa total não inclui amortização extraordinária.",
      `Ver no portal: ${opts.link}`,
      "",
      "Para não receber o fechamento por e-mail, desligue a preferência em Conta.",
    ),
  };
}

/** c) Alerta operacional (amortização extraordinária sem reimportação). */
export function buildAlertaEmail(opts: {
  nome: string;
  unidade: string;
  mesLabel: string;
  contratos: string[];
  link: string;
  teste?: boolean;
}): BuiltEmail {
  const lista = opts.contratos.length
    ? `<ul style="margin:0 0 18px 18px;padding:0;font-size:13px;line-height:1.7;color:${MAIL.text};">${opts.contratos
        .map((c) => `<li>${escapeHtml(c)}</li>`)
        .join("")}</ul>`
    : "";
  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:${MAIL.text};">
      Houve amortização extraordinária em <strong>${escapeHtml(opts.unidade)}</strong> em
      <strong>${escapeHtml(opts.mesLabel)}</strong> e o cronograma ainda não foi reimportado do banco.
    </p>
    ${opts.teste ? `<p style="margin:0 0 10px 0;font-size:11px;color:${CONTAS_TINTA};">Este é um envio de teste.</p>` : ""}
    ${lista}
    <p style="margin:0 0 18px 0;font-size:12px;line-height:1.6;color:${MAIL.muted};">
      Puxe o Documento Descritivo do Crédito atualizado e importe o PDF antes de fechar o mês —
      sem isso, juros e saldo devedor ficam desatualizados no DRE.
    </p>`;
  return {
    subject: `Ação necessária: cronograma desatualizado — ${opts.unidade}`,
    html: buildFinanceEmailShell({
      title: "Alerta operacional — M4 Contas",
      heading: `Olá, ${escapeHtml(opts.nome)}.`,
      bodyHtml,
      buttonLabel: "Abrir financiamentos",
      actionLink: opts.link,
    }),
    text: txt(
      `Olá, ${opts.nome}.`,
      "",
      `Houve amortização extraordinária em ${opts.unidade} em ${opts.mesLabel} e o cronograma ainda não foi reimportado do banco.`,
      opts.teste ? "(envio de teste)" : "",
      "",
      ...opts.contratos.map((c) => `- ${c}`),
      "",
      "Puxe o Documento Descritivo do Crédito atualizado e importe o PDF antes de fechar o mês.",
      `Abrir financiamentos: ${opts.link}`,
    ),
  };
}
