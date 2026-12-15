// Reuniões com pessoas de FORA do M4 — só o dono (decisão de 08/10, «A e B
// juntos»). Puro: o código do convite, o link, os botões e os textos, na voz
// do meio-termo.
//
// Desde 05/12 (decisão do Gustavo), depois do «sim» do dono o Matheus IV ESCREVE
// PRIMEIRO à pessoa: o template de convite (TEMPLATE_CONVITE), com os botões
// Confirmo / Não posso / Não receber mais — ou, se ela escreveu nas últimas
// 24 h, a mesma mensagem com botões comuns. Risco aceito: convite que a pessoa
// não esperava pode ser denunciado e baixar a qualidade do número. Por isso
// «Não receber mais» é respeitado sempre, e quem pediu só volta pelo link.
// Desde 06/12 o modelo de Utilidade (`m4_convite_v2`) não tem esse botão (é
// sinal de Marketing): responder «parar», «sair», «não quero mais»… por texto
// faz o mesmo (`pedeParaParar`). O antigo e os botões na janela seguem com ele.
// O link wa.me com código continua: é o caminho de quem bloqueou e o reserva
// quando o envio direto falha (template ainda não aprovado, por exemplo).
// O que a pessoa de fora escreve nunca vai para a IA: só os botões são
// entendidos; texto livre é repassado ao dono.

import { primeiroNome } from "./voz";
import { alvoDaRota, comoChegar, localCurto } from "./chamadas";
import {
  TEMPLATE_COMO_CHEGAR,
  TEMPLATE_CONVITE_UTIL,
  TEMPLATE_CONVITE_APRESENTACAO,
  TEMPLATE_HORA_DE_SAIR,
  TEMPLATE_HORA_DE_SAIR_COMPROMISSO,
  TEMPLATE_HORA_DE_SAIR_COMPROMISSO_V2,
  TEMPLATE_HORA_DE_SAIR_V2,
  TEMPLATE_COMO_CHEGAR_V2,
  TEMPLATE_LEMBRETE_CONVIDADO_V2,
  TEMPLATE_LEMBRETE_CONVIDADO,
  TEMPLATE_LEMBRETE_CONVIDADO_ONLINE,
  TEMPLATE_LEMBRETE_VISITA,
  TEMPLATE_REUNIAO_REMARCADA,
} from "./constantes";
import type { Deslocamento } from "./tipos";

export type EstadoConvite = "aguardando_contato" | "enviado" | "confirmado" | "recusado" | "cancelado";

/** Um contato de fora do M4 (`assessor_externos`). */
export type Externo = {
  id: string;
  telefone: string;
  nome: string;
  criadoPor: string;
  waId: string | null;
  apresentadoEm: Date | null;
  /** «Não receber mais» vale para o TELEFONE: está igual em todas as linhas dele. */
  bloqueadoEm: Date | null;
  email?: string | null;
  /** «Esquece o contato do X»: sai das buscas; a linha fica. */
  esquecidoEm?: Date | null;
  /** Juntado a um cadastro do M4 ('perfil:<uuid>' ou 'numero:<telefone>'): sai das buscas de fora. */
  vinculadoA?: string | null;
  /** Os cadastros do M4 que o dono disse que NÃO são esta pessoa. */
  naoE?: string[];
};

/** Na agenda de contatos de fora: nem esquecido, nem juntado ao M4. */
export function contatoAtivo(e: Externo): boolean {
  return !e.esquecidoEm && !e.vinculadoA;
}

/** Um convite pelo WhatsApp (`assessor_convites`). */
export type Convite = {
  id: string;
  codigo: string;
  externoId: string;
  compromissoId: string;
  criadoPor: string;
  estado: EstadoConvite;
  linkEnviadoEm: Date | null;
  cobradoEm: Date | null;
  criadoEm: Date;
  /** Quem vai até quem (07/12); `null` = convite de antes, ou online: a rota vai ao convidado, como era. */
  deslocamento?: Deslocamento | null;
  /** «Pergunte a ele»: o convidado manda o endereço depois do «Confirmo». */
  aguardaEndereco?: boolean;
};

/** O que vai no título do evento até a pessoa confirmar. */
export const A_CONFIRMAR = "[a confirmar] ";

// Sem 0/O e 1/I, que se confundem lendo.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Um código de 6 caracteres para o link do convite. `bytes`: 6 bytes aleatórios. */
export function codigoDe(bytes: Uint8Array): string {
  return Array.from(bytes.slice(0, 6), (b) => ALFABETO[b % ALFABETO.length]).join("");
}

/** A mensagem que já vem escrita no WhatsApp da pessoa quando ela toca no link. */
export function mensagemDoLink(codigo: string): string {
  return `Olá! Quero confirmar a reunião (código ${codigo}).`;
}

/** O código do convite dentro da mensagem que a pessoa mandou, se houver. */
export function extrairCodigo(texto: string | null): string | null {
  if (!texto) return null;
  const m = /c[óo]digo\s+([A-Z0-9]{6})\b/i.exec(texto);
  return m ? m[1].toUpperCase() : null;
}

/** O link que o dono manda à pessoa: abre o WhatsApp do Matheus IV com a mensagem pronta. */
export function linkDeConvite(numeroDoTheo: string, codigo: string): string {
  return `https://wa.me/${numeroDoTheo.replace(/\D+/g, "")}?text=${encodeURIComponent(mensagemDoLink(codigo))}`;
}

/**
 * O telefone como guardamos: só dígitos, com o 55 do Brasil. «(11) 99999-8888»
 * e «11999998888» viram «5511999998888»; número de fora do Brasil só com «+».
 * `null` = não dá para usar.
 */
export function telefoneDeContato(bruto: string): string | null {
  const internacional = bruto.trim().startsWith("+");
  const d = bruto.replace(/\D+/g, "");
  if (!internacional && (d.length === 10 || d.length === 11)) return `55${d}`;
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  if (internacional && d.length >= 10 && d.length <= 15) return d;
  return null;
}

export type AcaoDoBotao = "sim" | "nao" | "parar";

export function idDoBotao(conviteId: string, acao: AcaoDoBotao): string {
  return `conv:${conviteId}:${acao}`;
}

export function lerBotao(id: string | null): { conviteId: string; acao: AcaoDoBotao } | null {
  const m = /^conv:([0-9a-f-]{36}):(sim|nao|parar)$/.exec(id ?? "");
  return m ? { conviteId: m[1], acao: m[2] as AcaoDoBotao } : null;
}

/** Os botões do convite (título: no máximo 20 caracteres, regra da Meta). */
export function botoesDoConvite(conviteId: string): { id: string; titulo: string }[] {
  return [
    { id: idDoBotao(conviteId, "sim"), titulo: "Confirmo" },
    { id: idDoBotao(conviteId, "nao"), titulo: "Não posso" },
    { id: idDoBotao(conviteId, "parar"), titulo: "Não receber mais" },
  ];
}

/**
 * Os payloads dos botões do TEMPLATE de convite, na ordem do modelo: o
 * `m4_convite_v2` (Utilidade, 06/12) tem só «Confirmo» e «Não posso» — o
 * «Não receber mais» saiu do modelo (sinal de Marketing) e virou texto livre
 * («parar», ver `pedeParaParar`); o antigo tem os três.
 */
export function payloadsDoConvite(nomeDoModelo: string, botoes: { id: string; titulo: string }[]): string[] {
  const valem = nomeDoModelo === TEMPLATE_CONVITE_UTIL || nomeDoModelo === TEMPLATE_CONVITE_APRESENTACAO ? botoes.filter((b) => lerBotao(b.id)?.acao !== "parar") : botoes;
  return valem.map((b) => b.id);
}

const sem = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A mensagem inteira é só o pedido («parar», «sair», «pare»…). */
const PARAR_SO = new Set([
  // «cancelar» fica de fora: pode ser a reunião, não as mensagens.
  "parar", "pare", "sair", "stop", "descadastrar",
  "nao quero mais", "nao quero", "nao receber mais", "nao quero receber", "nao quero mais receber",
  "nao me mande mais", "nao mande mais", "parar de receber", "remover", "me remova", "me tire da lista",
]);
/** Começos que só podem ser o pedido de parar («pare de me mandar mensagem», «não quero mais receber isso»). */
const PARAR_INICIO = /^(pare|parar|parem) de (me )?(mandar|enviar|escrever)|^nao quero (mais )?receber|^nao (me )?(mande|envie|escreva) mais|^nao receber mais/;

/**
 * Quem é de fora pediu, por TEXTO, para não receber mais (o botão «Não
 * receber mais» saiu do modelo de convite em 06/12). Só a mensagem que é o
 * pedido: «Não posso, vou sair mais cedo» não para nada.
 */
export function pedeParaParar(texto: string | null | undefined): boolean {
  if (!texto) return false;
  const t = sem(texto);
  if (!t) return false;
  return PARAR_SO.has(t) || PARAR_INICIO.test(t);
}

/**
 * Onde é a reunião, na frase do convite. `donoVai`: a reunião é no lugar do
 * convidado (07/12) — o convite diz que o dono vai até ele, com ou sem o endereço.
 */
function onde(online: boolean, local: string | null, nomeDono: string, donoVai?: boolean): string {
  if (online) return ", online";
  if (donoVai) {
    const vai = `${primeiroNome(nomeDono)} vai até você`;
    return local ? `, em ${local} (${vai})` : `, presencial (${vai})`;
  }
  return local ? `, em ${local}` : "";
}

type DadosDoConvite = { nomeExterno: string; nomeDono: string; quando: string; online: boolean; local: string | null; donoVai?: boolean };

/** As variáveis do template de convite: {{1}} nome da pessoa, {{2}} quem convida, {{3}} quando e onde. */
export function paramsDoConvite(o: DadosDoConvite): string[] {
  return [primeiroNome(o.nomeExterno), o.nomeDono, `${o.quando}${onde(o.online, o.local, o.nomeDono, o.donoVai)}`.replace(/\s+/g, " ")];
}

/**
 * O convite que a pessoa lê depois de tocar no link — com a apresentação, só
 * no primeiro contato. `quando`: «quinta, 08/10, das 10h às 11h».
 */
export function textoDoConvite(o: DadosDoConvite & { primeiroContato: boolean }): string {
  const ola = `Olá, ${primeiroNome(o.nomeExterno)}!`;
  const apresentacao = o.primeiroContato ? ` Prazer, eu sou o Matheus IV e cuido da agenda de ${o.nomeDono}, da M4 Gestão Fitness.` : "";
  return (
    `${ola}${apresentacao}\n\n` +
    `${primeiroNome(o.nomeDono)} gostaria de confirmar uma reunião com você para ${o.quando}${onde(o.online, o.local, o.nomeDono, o.donoVai)}. Você confirma?`
  );
}

/** A resposta a quem é de fora, depois do botão. */
export function respostaAoExterno(acao: AcaoDoBotao, nomeExterno: string, nomeDono: string, online: boolean): string {
  const ext = primeiroNome(nomeExterno);
  const dono = primeiroNome(nomeDono);
  if (acao === "sim") return `Obrigado, ${ext}! Vou avisar ${dono}.${online ? " Mando o link da reunião meia hora antes." : ""}`;
  if (acao === "nao") return `Entendido, ${ext}. Vou avisar ${dono}.`;
  return "Certo, não vou mais enviar mensagens para este número.";
}

/** Depois do «Confirmo», quando o dono pediu (07/12): o endereço de quem recebe a reunião. */
export function pedidoDeEndereco(nomeExterno: string, nomeDono: string): string {
  return `${primeiroNome(nomeExterno)}, para ${primeiroNome(nomeDono)} chegar até você: me manda a localização pelo 📎 (Localização), ou escreve o endereço.`;
}

/** A resposta a quem mandou o endereço, e o aviso ao dono. */
export function enderecoRecebido(nomeExterno: string, nomeDono: string): string {
  return `Recebi, ${primeiroNome(nomeExterno)}! Vou avisar ${primeiroNome(nomeDono)}.`;
}
export function avisoDeEndereco(nomeDono: string, nomeExterno: string, reuniao: string, local: string): string {
  return `${primeiroNome(nomeDono)}, ${nomeExterno} mandou o endereço para ${reuniao}: ${local}. Ficou na agenda; a rota sai 1h30 antes.`;
}
/** Ao dono, na véspera, se o endereço não veio. */
export function avisoSemEndereco(nomeDono: string, nomeExterno: string, reuniao: string): string {
  return `${primeiroNome(nomeDono)}, ${nomeExterno} ainda não mandou o endereço para ${reuniao}. Quer me mandar você?`;
}

/**
 * O endereço que o convidado mandou, se a mensagem é um: a localização pelo 📎,
 * ou um texto com cara de endereço (tem número e não é curto demais). «Ok,
 * obrigado» não vira endereço: vai ao dono, como qualquer texto.
 */
export function enderecoDaMensagem(texto: string | null | undefined, localizacao: string | null): string | null {
  if (localizacao) return localizacao.slice(0, 300);
  const t = (texto ?? "").replace(/\s+/g, " ").trim();
  if (t.length < 8 || t.length > 300 || !/\d/.test(t)) return null;
  return t;
}

/** O aviso ao dono, depois do botão. `reuniao`: «*Reunião com João Silva*, quinta, 08/10, das 10h às 11h». */
export function avisoAoDono(acao: AcaoDoBotao, nomeDono: string, nomeExterno: string, reuniao: string): string {
  const dono = primeiroNome(nomeDono);
  if (acao === "sim") return `${dono}, ${nomeExterno} confirmou presença em ${reuniao}.`;
  if (acao === "nao") {
    return `${dono}, ${nomeExterno} não pode em ${reuniao}. A reunião continua na sua agenda como a confirmar; quer remarcar ou cancelar?`;
  }
  return `${dono}, ${nomeExterno} pediu para não receber mais mensagens do Matheus IV. O convite para ${reuniao} ficou sem resposta.`;
}

/**
 * Quanto antes do início sai o aviso a quem é de fora (decisão do Gustavo,
 * 06/12): presencial 1h30 FIXO (tempo de deslocamento; não é escolha de
 * ninguém), online 30 min. Presencial = tem local e não tem link (com link,
 * vale o link, como sempre foi).
 */
export const ANTECEDENCIA_PRESENCIAL_MIN = 90;
export const ANTECEDENCIA_PRESENCIAL_MS = ANTECEDENCIA_PRESENCIAL_MIN * 60_000;
export const ANTECEDENCIA_ONLINE_MS = 30 * 60_000;

/** O convidado que RECEBE a reunião (o dono vai até ele): 1 h, sem rota (07/12). */
export const ANTECEDENCIA_VISITA_MS = 60 * 60_000;

export function antecedenciaDoAviso(link: string | null, local: string | null, deslocamento?: Deslocamento | null): number {
  if (link || !local?.trim()) return ANTECEDENCIA_ONLINE_MS;
  return deslocamento === "dono_vai" ? ANTECEDENCIA_VISITA_MS : ANTECEDENCIA_PRESENCIAL_MS;
}

/**
 * O aviso antes da reunião, em texto livre (dentro da janela de 24 h, ou
 * quando não há modelo). `hora`: o início, falado («10h», «14h30») — a hora,
 * e não «em 30 minutos», para continuar certa se o aviso atrasar.
 */
export function textoDoLinkDaReuniao(
  nomeExterno: string,
  nomeDono: string,
  hora: string,
  link: string | null,
  local: string | null,
  deslocamento?: Deslocamento | null,
): string {
  const lugar = link ? ` Link: ${link}` : local ? ` Local: ${local}.` : "";
  if (!link && local && deslocamento === "dono_vai") {
    // Ele recebe a reunião: sem rota.
    return `${primeiroNome(nomeExterno)}, ${primeiroNome(nomeDono)} vai até você hoje às ${hora} para a reunião.${lugar}`;
  }
  const frase = `${primeiroNome(nomeExterno)}, a reunião com ${primeiroNome(nomeDono)} é hoje às ${hora}.${lugar}`;
  if (link || !local) return frase;
  const r = comoChegar(local);
  return `${frase}\n\n*Como chegar:*\nGoogle Maps: ${r.google}\nWaze: ${r.waze}`;
}

/** A versão curta (vai como {{2}} do recado, quando não há modelo próprio). */
export function textoCurtoDoAviso(hora: string, link: string | null, local: string | null): string {
  return `a reunião é hoje às ${hora}.${link ? ` Link: ${link}` : local ? ` Local: ${local}.` : ""}`;
}

// ── O aviso por modelo da Meta (fora da janela de 24 h) ─────────────────────
//
// Botão de URL em modelo da Meta: base FIXA (com o domínio) + no máximo UMA
// variável, no FIM. Por isso o Waze leva o `navigate=yes` antes do `q=` (no
// `comoChegar` ele vem depois — os dois abrem igual) e o Meet só aceita link
// meet.google.com (o código da sala é o sufixo). O sufixo vai CODIFICADO
// (`encodeURIComponent`): a Meta cola o texto no fim da URL como veio, e
// espaço, vírgula, acento ou «/» crus quebram o link.

export const URL_BASE_GOOGLE_MAPS = "https://www.google.com/maps/dir/?api=1&destination=";
export const URL_BASE_WAZE = "https://waze.com/ul?navigate=yes&q=";
export const URL_BASE_MEET = "https://meet.google.com/";

/**
 * Os corpos cadastrados na Meta. Os dois dizem a HORA («é hoje às 10h»), não
 * «em 30 minutos»: o presencial sai 1h30 antes e o online 30 min antes, e a
 * rotina pode atrasar alguns minutos — a hora fica certa sempre, e os dois
 * leem igual. Terminam em texto fixo: a Meta recusa corpo que termina com variável.
 */
export const CORPO_LEMBRETE_CONVIDADO =
  "*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n*Local:* {{4}}\n\n_Toque abaixo para abrir o caminho._";
/** O convidado que recebe a reunião (07/12): sem botões, sem rota. */
export const CORPO_LEMBRETE_VISITA =
  "*Lembrete de reunião*\n\n{{1}}, {{2}} vai até você hoje às {{3}} para a reunião.\n\n*Local:* {{4}}\n\n_Se algo mudou, responda esta mensagem._";
/** Ao dono que vai até a reunião (07/12): «Hora de sair», com Maps e Waze. */
export const CORPO_HORA_DE_SAIR =
  "*Hora de sair*\n\nSua reunião com {{1}} é às {{2}}.\n\n*Local:* {{3}}\n\n_Toque abaixo para abrir o caminho._";
export const CORPO_LEMBRETE_CONVIDADO_ONLINE =
  "*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n_É online: toque abaixo para entrar._";

/** O código da sala de um link do Meet («abc-defg-hij»), ou `null` se não for Meet. */
export function codigoDoMeet(link: string): string | null {
  const m = /^https:\/\/meet\.google\.com\/([a-z0-9-]{3,64})(?:[/?#].*)?$/i.exec(link.trim());
  return m ? m[1].toLowerCase() : null;
}

/**
 * O aviso como modelo: nome, variáveis do corpo, sufixos dos botões de URL
 * (um por botão, na ordem) e o texto como a pessoa lê (para o registro).
 * `null` = não há modelo que sirva (link que não é Meet, ou nem link nem
 * local): segue o caminho de antes.
 */
/** `reserva`: o modelo antigo (mesmos params), enquanto o `_v2` não for aprovado na Meta (07/12). */
export type LembreteConvidado = { nome: string; params: string[]; sufixos: string[]; texto: string; reserva?: { nome: string; params: string[] } };
/** 07/12 — igual ao antigo; só o fecho e os botões, como os outros modelos de rota (regras de Utilidade). */
export const CORPO_LEMBRETE_CONVIDADO_V2 =
  "*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n*Local:* {{4}}\n\nUse os botões abaixo para ver o trajeto até o local.";

export function lembreteDoConvidado(
  nomeExterno: string,
  nomeDono: string,
  hora: string,
  link: string | null,
  local: string | null,
  deslocamento?: Deslocamento | null,
): LembreteConvidado | null {
  const linha = (s: string) => s.replace(/\s+/g, " ").trim();
  const ext = linha(primeiroNome(nomeExterno));
  const dono = linha(primeiroNome(nomeDono));
  if (link) {
    const codigo = codigoDoMeet(link);
    if (!codigo) return null;
    const params = [ext, dono, hora];
    return { nome: TEMPLATE_LEMBRETE_CONVIDADO_ONLINE, params, sufixos: [codigo], texto: preencher(CORPO_LEMBRETE_CONVIDADO_ONLINE, params) };
  }
  const endereco = local ? linha(local) : "";
  if (!endereco) return null;
  const lugar = localCurto(endereco);
  if (deslocamento === "dono_vai") {
    const params = [ext, dono, hora, lugar];
    return { nome: TEMPLATE_LEMBRETE_VISITA, params, sufixos: [], texto: preencher(CORPO_LEMBRETE_VISITA, params) };
  }
  const q = encodeURIComponent(endereco);
  const params = [ext, dono, hora, lugar];
  return {
    nome: TEMPLATE_LEMBRETE_CONVIDADO_V2,
    params,
    sufixos: [q, q],
    texto: preencher(CORPO_LEMBRETE_CONVIDADO_V2, params),
    reserva: { nome: TEMPLATE_LEMBRETE_CONVIDADO, params },
  };
}

/**
 * Como sai o aviso a quem é de fora — o mesmo padrão dos outros avisos:
 * dentro da janela de 24 h, texto livre (com o botão de link, se houver);
 * fora dela, o modelo próprio, se houver um que sirva; senão o recado.
 * Se o modelo próprio falhar (ainda não aprovado na Meta, por exemplo), o
 * servidor cai no recado — é assim que «não aprovado» vira alternativa sem
 * consultar a Meta a cada envio.
 */
export type ViaDoAviso = "texto" | "link" | "modelo" | "recado";

export function viaDoAvisoAoExterno(o: {
  janelaAberta: boolean;
  temModelo: boolean;
  temAcao: boolean;
  tamanhoDoCorpo: number;
  /** O modelo traz a rota com os dois botões (Maps e Waze): vai também dentro da janela (07/12). */
  modeloComRota?: boolean;
}): ViaDoAviso {
  if (!o.janelaAberta) return o.temModelo ? "modelo" : "recado";
  if (o.temModelo && o.modeloComRota) return "modelo";
  return o.temAcao && o.tamanhoDoCorpo <= 1024 ? "link" : "texto";
}

/** Ao dono, um dia antes, quando a pessoa ainda não confirmou. */
export function avisoSemResposta(nomeDono: string, nomeExterno: string, reuniao: string, nuncaTocouNoLink: boolean): string {
  const dica = nuncaTocouNoLink ? " O link do convite ainda não foi usado; vale reenviar." : "";
  return `${primeiroNome(nomeDono)}, ${nomeExterno} ainda não confirmou ${reuniao}.${dica}`;
}

/** O que a pessoa de fora escreveu, repassado ao dono — e a resposta a ela. */
export function repasseAoDono(nomeDono: string, nomeExterno: string, texto: string | null): string {
  const o = texto ? `: «${texto.trim().slice(0, 500)}»` : " uma mensagem que não é texto (áudio, imagem ou outro tipo)";
  return `${primeiroNome(nomeDono)}, ${nomeExterno} mandou${o}`;
}

export function recebidoPeloExterno(nomeExterno: string, nomeDono: string): string {
  return `Recebi, ${primeiroNome(nomeExterno)}. Vou repassar a ${primeiroNome(nomeDono)}.`;
}

export const TEXTO_CONVITE_DE_OUTRO_NUMERO =
  "Este convite foi enviado para outro número. Se houve engano, peça um novo link a quem convidou você.";
export const TEXTO_CONVITE_NAO_ENCONTRADO =
  "Não encontrei esse convite. Se houve engano, peça um novo link a quem convidou você.";
export const TEXTO_REUNIAO_CANCELADA = "Essa reunião foi cancelada.";
export const TEXTO_REUNIAO_PASSOU = "O horário dessa reunião já passou.";

/** A pessoa de fora, quando o dono remarca ou cancela. `quando`: «quinta, 08/10, das 10h às 11h». */
/** 07/12 — o horário novo, para o convidado reconfirmar (Confirmo / Não posso). Params iguais aos do convite. */
export const CORPO_REUNIAO_REMARCADA = "*Reunião remarcada*\n\n{{1}}, {{2}} precisou mudar a reunião para {{3}}.\n\nVocê confirma o novo horário?";
export function textoDaRemarcada(o: DadosDoConvite): { corpo: string; params: string[] } {
  const params = paramsDoConvite(o);
  return { corpo: preencher(CORPO_REUNIAO_REMARCADA, params), params };
}

export function avisoDeMudancaAoExterno(acao: "remarcar" | "cancelar", nomeExterno: string, nomeDono: string, quando: string): string {
  const ext = primeiroNome(nomeExterno);
  const dono = primeiroNome(nomeDono);
  return acao === "cancelar"
    ? `${ext}, ${dono} precisou cancelar a reunião de ${quando}.`
    : `${ext}, ${dono} remarcou a reunião para ${quando}.`;
}

/** A: a resposta do convidado por e-mail (Google), avisada a quem marcou. */
export function avisoDeRespostaPorEmail(
  nomeDono: string,
  convidado: string,
  status: "accepted" | "declined" | "tentative",
  reuniao: string,
): string {
  const dono = primeiroNome(nomeDono);
  if (status === "accepted") return `${dono}, ${convidado} confirmou presença em ${reuniao}.`;
  if (status === "declined") return `${dono}, ${convidado} recusou o convite para ${reuniao}.`;
  return `${dono}, ${convidado} respondeu «talvez» ao convite para ${reuniao}.`;
}

/** «*Reunião com João Silva*, quinta, 08/10, das 10h às 11h» — sem o «[a confirmar]». */
export function reuniaoEmFrase(titulo: string, quando: string): string {
  return `*${titulo.startsWith(A_CONFIRMAR) ? titulo.slice(A_CONFIRMAR.length) : titulo}*, ${quando}`;
}

/**
 * A rota com os dois botões (Maps e Waze), 07/12: numa mensagem comum o WhatsApp
 * aceita um só botão de link, então os dois só cabem num modelo aprovado — que sai
 * dentro ou fora das 24 h. `textoComLinks` é a reserva (modelo ainda não aprovado):
 * o link curto, só com o endereço.
 */
/** `reserva`: o modelo antigo (e os params dele), enquanto o `_v2` não for aprovado na Meta. */
export type RotaEmModelo = {
  nome: string;
  params: string[];
  sufixos: string[];
  texto: string;
  textoComLinks: string;
  endereco: string;
  reserva?: { nome: string; params: string[] };
};

/** O fecho dos modelos de rota: no texto com os links escritos, ele sai. */
const FECHO_ROTA = "Use os botões abaixo para ver o trajeto até o local.";

const preencher = (corpo: string, params: string[]) => params.reduce((c, p, i) => c.replace(`{{${i + 1}}}`, p), corpo);

function rotaEmModelo(nome: string, corpo: string, params: string[], local: string, reserva?: { nome: string; params: string[] }): RotaEmModelo {
  const endereco = local.replace(/\s+/g, " ").trim();
  const q = alvoDaRota(endereco);
  const r = comoChegar(endereco);
  const texto = preencher(corpo, params);
  const semFecho = texto.replace(/\n\n_Toque abaixo para abrir o caminho\._$/, "").replace(`\n\n${FECHO_ROTA}`, "");
  return { nome, params, sufixos: [q, q], texto, textoComLinks: `${semFecho}\n\nGoogle Maps: ${r.google}\nWaze: ${r.waze}`, endereco, ...(reserva ? { reserva } : {}) };
}

export const CORPO_COMO_CHEGAR = "*Como chegar*\n\n{{1}}, {{2}}.\n\n*Local:* {{3}}\n\n_Toque abaixo para abrir o caminho._";
export const CORPO_HORA_DE_SAIR_COMPROMISSO = "*Hora de sair*\n\n{{1}} é às {{2}}.\n\n*Local:* {{3}}\n\n_Toque abaixo para abrir o caminho._";

// 07/12 — os `_v2`, pelas regras de Utilidade: título que descreve, «seu/sua» + o que é, mais texto fixo que variável.
export const CORPO_COMO_CHEGAR_V2 = `*Compromisso marcado*\n\n{{1}}, seu compromisso *{{2}}* ficou marcado para {{3}}.\n\n*Local:* {{4}}\n\n${FECHO_ROTA}`;
export const CORPO_HORA_DE_SAIR_COMPROMISSO_V2 = `*Lembrete de compromisso*\n\n{{1}}, seu compromisso *{{2}}* é hoje às {{3}}.\n\n*Local:* {{4}}\n\n${FECHO_ROTA}`;
export const CORPO_HORA_DE_SAIR_V2 = `*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}, e você vai até o local.\n\n*Local:* {{4}}\n\n${FECHO_ROTA}`;

const umEspaco = (s: string) => s.replace(/\s+/g, " ").trim();

/** Logo depois do «Pronto, marquei» com lugar. `quando` = «terça, 08/12, às 11h». `nome` = quem recebe. */
export function comoChegarDoMarcado(nome: string, titulo: string, quando: string, local: string): RotaEmModelo {
  const endereco = umEspaco(local);
  const lugar = localCurto(endereco);
  const t = umEspaco(titulo);
  return rotaEmModelo(TEMPLATE_COMO_CHEGAR_V2, CORPO_COMO_CHEGAR_V2, [primeiroNome(nome), t, quando, lugar], endereco, {
    nome: TEMPLATE_COMO_CHEGAR,
    params: [t, quando, lugar],
  });
}

/** «Hora de sair» de um compromisso com lugar (marcado pelo Matheus IV, ou evento do Google com a opção ligada). */
export function horaDeSairDoCompromisso(nome: string, titulo: string, hora: string, local: string): RotaEmModelo {
  const endereco = umEspaco(local);
  const lugar = localCurto(endereco);
  const t = umEspaco(titulo);
  return rotaEmModelo(TEMPLATE_HORA_DE_SAIR_COMPROMISSO_V2, CORPO_HORA_DE_SAIR_COMPROMISSO_V2, [primeiroNome(nome), t, hora, lugar], endereco, {
    nome: TEMPLATE_HORA_DE_SAIR_COMPROMISSO,
    params: [t, hora, lugar],
  });
}

/** O «Hora de sair» ao dono (07/12): o modelo com Maps e Waze, e o texto livre (dentro da janela). */
/** Ao dono que vai até a reunião com alguém de fora, 1h30 antes. */
export function horaDeSair(nomeDono: string, nomeExterno: string, hora: string, local: string): RotaEmModelo {
  const endereco = umEspaco(local);
  const lugar = localCurto(endereco);
  const ext = umEspaco(nomeExterno);
  return rotaEmModelo(TEMPLATE_HORA_DE_SAIR_V2, CORPO_HORA_DE_SAIR_V2, [primeiroNome(nomeDono), ext, hora, lugar], endereco, {
    nome: TEMPLATE_HORA_DE_SAIR,
    params: [ext, hora, lugar],
  });
}
