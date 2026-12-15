// Os conectores do Google pelo WhatsApp (08/12, mockup 4UkAjP9hr8VacUvv3UnEXi):
// «conectar meu gmail», «conectar tudo do google», «meus conectores»,
// «desconectar o google». Comandos fixos, sem passar pela IA — como o
// «conectar minha agenda», que continua no caminho dele (`comandoDeAgenda`).
// Puro: o núcleo chama, o retorno do OAuth usa o texto do «Pronto».

import { DOMINIO_GOOGLE } from "./constantes";
import {
  clienteDoEmail,
  nomesCurtos,
  O_QUE_FAZ,
  ORDEM_DOS_CONECTORES,
  type ClienteGoogle,
  type ConectorGoogle,
  type PedidoGoogle,
} from "./google-conectores";

export type ComandoGoogle =
  | { tipo: "conectar"; pedido: PedidoGoogle }
  | { tipo: "lista" }
  | { tipo: "desconectar" };

function limpo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

const VERBO = "(?:quero |por favor )?(?:conectar|conecta|conecte|ligar|liga|ligue|vincular|vincula)";
const ALVO: [RegExp, ConectorGoogle][] = [
  [/^(?:gmail|e-?mails?|email do google)$/, "gmail"],
  [/^contatos?(?: do google)?$/, "contatos"],
  [/^tarefas?(?: do google)?$/, "tarefas"],
  [/^(?:google )?drive$/, "drive"],
  [/^planilhas?(?: do google| google)?$/, "planilhas"],
];

export function comandoDeConector(texto: string): ComandoGoogle | null {
  const t = limpo(texto);
  if (/^(?:meus |os |quais )?conectores(?: do google)?(?: ligados| estao ligados)?$/.test(t)) return { tipo: "lista" };
  if (/^(?:desconectar|desconecta|desconecte|desligar|desliga|desligue) (?:o |meu |a minha conta |minha conta |a conta )?google$/.test(t)) {
    return { tipo: "desconectar" };
  }
  if (/^(?:desconectar|desligar) (?:os |meus )?conectores(?: do google)?$/.test(t)) return { tipo: "desconectar" };
  const m = new RegExp(`^${VERBO} (.+)$`).exec(t);
  if (!m) return null;
  const resto = m[1];
  if (/^(?:tudo|todos|todos os conectores)(?: do google)?$/.test(resto)) return { tipo: "conectar", pedido: "todos" };
  const alvo = resto.replace(/^(?:o |a |os |as )?(?:meu |minha |meus |minhas )?/, "");
  for (const [re, c] of ALVO) if (re.test(alvo)) return { tipo: "conectar", pedido: c };
  return null;
}

/** Como se fala de cada um na frase: «o *Gmail*», «as *Planilhas Google*». */
const COM_ARTIGO: Record<ConectorGoogle, string> = {
  agenda: "a *Google Agenda*",
  gmail: "o *Gmail*",
  contatos: "os *Contatos do Google*",
  tarefas: "o *Google Tarefas*",
  drive: "o *Google Drive*",
  planilhas: "as *Planilhas Google*",
};

/** «Com ele eu …» — o que passa a fazer. */
const FAZ: Record<ConectorGoogle, Record<ClienteGoogle, string>> = {
  agenda: { interno: "marco, consulto e lembro os seus compromissos", publico: "marco, consulto e lembro os seus compromissos" },
  gmail: {
    interno: "procuro e leio e-mails para você e escrevo e-mails, que só saem depois do seu «sim»",
    publico: "escrevo e-mails, que só saem depois do seu «sim» (em conta de fora da M4, o Google não deixa eu ler)",
  },
  contatos: {
    interno: "acho o e-mail e o telefone de alguém pelo nome, ao marcar ou mandar recado",
    publico: "acho o e-mail e o telefone de alguém pelo nome, ao marcar ou mandar recado",
  },
  tarefas: { interno: "vejo e crio itens nas suas listas do Google Tarefas", publico: "vejo e crio itens nas suas listas do Google Tarefas" },
  drive: { interno: "acho arquivos e leio o conteúdo deles", publico: "leio os arquivos que você escolher" },
  planilhas: { interno: "leio planilhas e escrevo nelas, com o seu «sim»", publico: "leio planilhas e escrevo nelas, com o seu «sim»" },
};

const ELE: Record<ConectorGoogle, string> = { agenda: "ela", gmail: "ele", contatos: "eles", tarefas: "ele", drive: "ele", planilhas: "elas" };

const VALIDADE = "_O link vale por 10 minutos e só funciona uma vez._";

export function textoDoLinkGoogle(pedido: PedidoGoogle, cliente: ClienteGoogle, url: string): string {
  const conta = cliente === "interno" ? `a sua conta @${DOMINIO_GOOGLE}` : "a sua conta Google";
  if (pedido === "todos") {
    return (
      `Para conectar *tudo do Google de uma vez*, abra este link e entre com ${conta}:\n${url}\n\n` +
      `O Google vai pedir as permissões de: ${nomesCurtos(ORDEM_DOS_CONECTORES)}. Pode desmarcar o que não quiser na tela do Google.\n\n${VALIDADE}`
    );
  }
  const ele = ELE[pedido];
  return `Para conectar ${COM_ARTIGO[pedido]}, abra este link e entre com ${conta}:\n${url}\n\nCom ${ele} eu ${FAZ[pedido][cliente]}.\n\n${VALIDADE}`;
}

/** A concordância: «está conectado», «estão conectadas»… */
const CONECTADO: Record<ConectorGoogle, string> = {
  agenda: "está conectada",
  gmail: "está conectado",
  contatos: "estão conectados",
  tarefas: "está conectado",
  drive: "está conectado",
  planilhas: "estão conectadas",
};

function maiuscula(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function textoJaLigado(pedido: ConectorGoogle, email: string | null): string {
  return `${maiuscula(COM_ARTIGO[pedido])} já ${CONECTADO[pedido]}${email ? ` (${email})` : ""}. Para ver todos, mande _meus conectores_.`;
}

/** O comando que liga cada um — o da agenda é o de sempre. */
const COMANDO: Record<ConectorGoogle, string> = {
  agenda: "conectar minha agenda",
  gmail: "conectar meu gmail",
  contatos: "conectar meus contatos",
  tarefas: "conectar minhas tarefas",
  drive: "conectar meu drive",
  planilhas: "conectar minhas planilhas",
};

const ROTULO: Record<ConectorGoogle, string> = {
  agenda: "Agenda",
  gmail: "Gmail",
  contatos: "Contatos",
  tarefas: "Tarefas",
  drive: "Drive",
  planilhas: "Planilhas",
};

export function textoDosConectores(conta: { email: string | null; ligados: Record<ConectorGoogle, boolean> } | null): string {
  const tipo = clienteDoEmail(conta?.email);
  const linhas = ORDEM_DOS_CONECTORES.map((c) => `${conta?.ligados[c] ? "✓" : "✗"} ${ROTULO[c]}: ${O_QUE_FAZ[c][tipo]}`);
  const faltam = ORDEM_DOS_CONECTORES.filter((c) => !conta?.ligados[c]);
  const cab = conta ? `*Seus conectores do Google*${conta.email ? ` (${conta.email})` : ""}` : "*Seus conectores do Google*\nNenhuma conta Google conectada.";
  const partes = [cab, linhas.join("\n")];
  if (faltam.length) {
    const cmds = faltam.map((c) => `_${COMANDO[c]}_`);
    partes.push(`Para ligar, mande ${cmds.join(", ")}${faltam.length > 1 ? " ou _conectar tudo do google_" : ""}.`);
  }
  if (conta) partes.push("Para desligar, _desconectar o google_ (o Google desliga todos juntos).");
  partes.push("Também dá para ligar e desligar em Meu perfil › Meus conectores, no site do M4.");
  return partes.join("\n\n");
}

const EXEMPLO: Partial<Record<ConectorGoogle, string>> = {
  gmail: "quais e-mails do contador chegaram esta semana?",
  contatos: "qual o e-mail do Eric?",
  tarefas: "o que tem na minha lista de tarefas?",
  drive: "acha o contrato de locação no meu Drive",
  planilhas: "o que diz a planilha de metas?",
};

/** A confirmação no WhatsApp depois que a pessoa volta do Google. */
export function textoGoogleConectado(pedido: PedidoGoogle, ligados: readonly ConectorGoogle[]): string {
  if (pedido === "todos") return ligados.length ? `Pronto. Conectados: *${nomesCurtos(ligados)}*.` : "Pronto, mas nenhuma permissão ficou marcada na tela do Google.";
  const ex = EXEMPLO[pedido];
  return `Pronto, ${COM_ARTIGO[pedido]} ${CONECTADO[pedido]}.${ex ? ` Experimente: _${ex}_` : ""}`;
}

export const TEXTO_GOOGLE_DESLIGADO =
  "Pronto, desconectei a sua conta Google: os conectores do Google foram desligados. A partir de agora uso a agenda do M4.";
export const TEXTO_SEM_GOOGLE = "Você não tem conta Google conectada.";
