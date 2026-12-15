// O e-mail que avisa alguém de que ganhou acesso a um módulo. Puro: sem rede,
// sem banco — para poder ter teste.
//
// 🔴 NÃO é convite, e a diferença não é de texto: o convite pede uma ação (criar
// acesso, aceitar) e este aqui não pede nada, porque a pessoa já entra no M4.
// Mandar convite a quem já está dentro é fazer alguém clicar num link para
// chegar onde já chegou.
//
// A moldura é a MESMA dos convites — `buildModuleEmailShell`, cujo comentário já
// previa isto: «usada pelo convite e por outros avisos». O que muda é o tema, e
// o tema é escolhido por e-mail: aqui, o do M4, porque quem concedeu foi o M4 e
// não o módulo.

import { buildModuleEmailShell, escapeHtml } from "@/lib/shared/inviteEmail";
import { MAIL_M4, type ModuleMailTheme } from "@/lib/modules/registry";

export interface AvisoDeAcessoData {
  /** Quem recebe. */
  nome: string;
  /** Quem concedeu — numa mensagem sobre permissão, a origem é o que permite estranhar. */
  concedidoPor: string;
  /** «M4 Care», já com o prefixo. */
  moduloNome: string;
  /** Papel em português, do mapa do módulo — nunca o nome do enum. */
  papelLabel: string;
  /** «Aricanduva e Penha». Vazio quando o acesso vale para a rede inteira. */
  unidadesLabel?: string;
  /** Para onde o botão leva. */
  linkDoModulo: string;
}

export interface AvisoDeAcessoPronto {
  subject: string;
  html: string;
  text: string;
}

/** «Aricanduva, Penha» → «Aricanduva e Penha». Lista curta lê melhor com «e». */
export function listarUnidades(unidades: readonly string[]): string {
  const u = unidades.map((x) => x.trim()).filter(Boolean);
  if (u.length === 0) return "";
  if (u.length === 1) return u[0];
  return `${u.slice(0, -1).join(", ")} e ${u[u.length - 1]}`;
}

/**
 * Monta o aviso. `tema` é injetável para o teste — em produção é sempre o do M4.
 */
export function montarAvisoDeAcesso(
  d: AvisoDeAcessoData,
  tema: ModuleMailTheme = MAIL_M4,
): AvisoDeAcessoPronto {
  const forte = (t: string) =>
    `<strong style="color:${tema.strong};font-weight:600;">${escapeHtml(t)}</strong>`;

  const escopo = d.unidadesLabel
    ? ` das unidades ${forte(d.unidadesLabel)}`
    : "";

  const bodyHtml = `
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:${tema.text};">
        ${forte(d.concedidoPor)} deu a você acesso ao ${forte(d.moduloNome)} como ${forte(d.papelLabel)}${escopo}.
      </p>
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.65;color:${tema.text};">
        Já está valendo — ${forte("você não precisa aceitar nada")}. Entre com o mesmo
        e-mail e senha que já usa no M4.
      </p>`;

  const html = buildModuleEmailShell(tema, {
    title: `Seu acesso ao ${d.moduloNome}`,
    heading: `Olá, ${escapeHtml(d.nome)}.`,
    bodyHtml,
    buttonLabel: `Abrir o ${d.moduloNome}`,
    actionLink: d.linkDoModulo,
    // ⚠️ O convite diz «se não esperava, pode ignorar com segurança». Aqui não
    // serve: ignorar um convite é inofensivo; ignorar um acesso que você não
    // pediu, não é.
    disclaimer: "Se você não reconhece este acesso, fale com quem administra as unidades.",
  });

  const text = [
    `Olá, ${d.nome}.`,
    "",
    `${d.concedidoPor} deu a você acesso ao ${d.moduloNome} como ${d.papelLabel}` +
      (d.unidadesLabel ? ` das unidades ${d.unidadesLabel}.` : "."),
    "Já está valendo — você não precisa aceitar nada. Entre com o mesmo e-mail e senha que já usa no M4.",
    "",
    `Abrir o ${d.moduloNome}: ${d.linkDoModulo}`,
    "",
    "Se você não reconhece este acesso, fale com quem administra as unidades.",
    tema.footerText,
  ].join("\n");

  return { subject: `Você agora entra no ${d.moduloNome}`, html, text };
}
