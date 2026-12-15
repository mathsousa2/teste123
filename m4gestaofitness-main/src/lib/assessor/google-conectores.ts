// Os conectores do Google no Matheus IV (06/12): cada um pede SÓ os escopos
// dele, na hora em que a pessoa liga — autorização incremental
// (`include_granted_scopes=true`): o token novo cobre o que já tinha sido dado.
//
// DOIS logins (decisão do Gustavo, 06/12 — sem pagar a avaliação CASA agora):
//   · INTERNO — o cliente OAuth atual (projeto da M4, tipo «Interno»): só contas
//     @m4gestaofitness.com.br, com todos os escopos, inclusive os restritos
//     (gmail.readonly, drive.readonly). App interno não passa por verificação.
//   · PÚBLICO — um cliente num projeto separado, tipo «Externo»: qualquer outra
//     conta, SEM escopos restritos (gmail.send no lugar de gmail.readonly,
//     drive.file no lugar de drive.readonly).
// Qual cliente vale para uma conta sai do DOMÍNIO do e-mail dela — por isso
// não há coluna nova: conta da M4 = interno; o resto = público.
//
// Uma conta Google por pessoa (`assessor_google_contas`). Desligar é da conta
// inteira: o Google não revoga um escopo só.
//
// Puro — usado pelo retorno do OAuth, pela porta do app e pelas ferramentas.

import { DOMINIO_GOOGLE } from "./constantes";

export const CONECTORES_GOOGLE = [
  "agenda",
  "contatos",
  "tarefas",
  "gmail",
  "drive",
  "planilhas",
] as const;
export type ConectorGoogle = (typeof CONECTORES_GOOGLE)[number];

export type ClienteGoogle = "interno" | "publico";

const G = "https://www.googleapis.com/auth/";

export const ESCOPO = {
  eventos: `${G}calendar.events`,
  contatos: `${G}contacts.readonly`,
  tarefas: `${G}tasks`,
  gmailLer: `${G}gmail.readonly`,
  gmailEnviar: `${G}gmail.send`,
  driveTodos: `${G}drive.readonly`,
  driveEscolhidos: `${G}drive.file`,
  planilhasLer: `${G}spreadsheets.readonly`,
  planilhasEditar: `${G}spreadsheets`,
} as const;

const AGENDA = [
  ESCOPO.eventos,
  `${G}calendar.calendarlist.readonly`,
  `${G}meetings.space.readonly`,
  `${G}drive.meet.readonly`,
];

/**
 * Agenda no login PÚBLICO: sem `drive.meet.readonly`, que o Google classifica
 * como RESTRITO (conferido no Console, 06/12) e por si só exigiria a CASA.
 * Conta de fora só não recebe o aviso das anotações do Gemini.
 */
const AGENDA_PUBLICO = AGENDA.filter((e) => !e.endsWith("/drive.meet.readonly"));

/** Escopos que o Google classifica como RESTRITOS — nunca no login público. */
export const ESCOPOS_RESTRITOS = [
  ESCOPO.gmailLer,
  ESCOPO.driveTodos,
  `${G}drive.meet.readonly`,
] as const;

/**
 * Classificação do Google (fontes no log de 06/12):
 *   gmail.readonly, drive.readonly = RESTRITO (verificação + CASA anual) → só no interno;
 *   gmail.send, spreadsheets = SENSÍVEL (verificação); drive.file = não sensível;
 *   contacts.readonly e tasks: a página do Google não diz — o Console mostra.
 * O primeiro escopo de cada lista é o ESSENCIAL: sem ele no retorno, nada se guarda.
 */
export const ESCOPOS: Record<ClienteGoogle, Record<ConectorGoogle, readonly string[]>> = {
  interno: {
    agenda: AGENDA,
    contatos: [ESCOPO.contatos],
    tarefas: [ESCOPO.tarefas],
    gmail: [ESCOPO.gmailLer, ESCOPO.gmailEnviar],
    drive: [ESCOPO.driveTodos],
    planilhas: [ESCOPO.planilhasEditar],
  },
  publico: {
    agenda: AGENDA_PUBLICO,
    contatos: [ESCOPO.contatos],
    tarefas: [ESCOPO.tarefas],
    gmail: [ESCOPO.gmailEnviar],
    drive: [ESCOPO.driveEscolhidos],
    planilhas: [ESCOPO.planilhasEditar],
  },
};

/** Um conector, ou os seis de uma vez («conectar tudo do google», «Conectar todos» — 08/12). */
export type PedidoGoogle = ConectorGoogle | "todos";

export function ehPedidoGoogle(v: unknown): v is PedidoGoogle {
  return v === "todos" || ehConectorGoogle(v);
}

/** «todos»: nada é essencial — a pessoa pode desmarcar o que quiser na tela do Google; guarda-se o que veio. */
export function escopoEssencial(c: PedidoGoogle, cliente: ClienteGoogle): string {
  return c === "todos" ? "openid" : ESCOPOS[cliente][c][0];
}

export function escoposDoPedido(c: PedidoGoogle, cliente: ClienteGoogle): string[] {
  const lista = c === "todos" ? CONECTORES_GOOGLE.flatMap((x) => ESCOPOS[cliente][x]) : ESCOPOS[cliente][c];
  return [...new Set(["openid", "email", ...lista])];
}

export function ehConectorGoogle(v: unknown): v is ConectorGoogle {
  return typeof v === "string" && (CONECTORES_GOOGLE as readonly string[]).includes(v);
}

export function ehClienteGoogle(v: unknown): v is ClienteGoogle {
  return v === "interno" || v === "publico";
}

/** O cliente de uma conta, pelo domínio do e-mail: só a M4 é interna. */
export function clienteDoEmail(email: string | null | undefined): ClienteGoogle {
  const dominio = String(email ?? "")
    .trim()
    .toLowerCase()
    .split("@")[1];
  return dominio === DOMINIO_GOOGLE ? "interno" : "publico";
}

/** O que a conta consegue fazer, pelos escopos gravados (e o conector, para a tela). */
export type CapacidadesGoogle = Record<ConectorGoogle, boolean> & {
  gmailLer: boolean;
  gmailEnviar: boolean;
  driveTodos: boolean;
  driveEscolhidos: boolean;
  planilhasLer: boolean;
  planilhasEditar: boolean;
};

export function conectoresLigados(
  escopos: readonly string[] | null | undefined,
): CapacidadesGoogle {
  const tem = new Set(escopos ?? []);
  const c = {
    gmailLer: tem.has(ESCOPO.gmailLer),
    gmailEnviar: tem.has(ESCOPO.gmailEnviar),
    driveTodos: tem.has(ESCOPO.driveTodos),
    driveEscolhidos: tem.has(ESCOPO.driveEscolhidos),
    planilhasLer: tem.has(ESCOPO.planilhasLer) || tem.has(ESCOPO.planilhasEditar),
    planilhasEditar: tem.has(ESCOPO.planilhasEditar),
  };
  return {
    ...c,
    agenda: tem.has(ESCOPO.eventos),
    contatos: tem.has(ESCOPO.contatos),
    tarefas: tem.has(ESCOPO.tarefas),
    gmail: c.gmailLer || c.gmailEnviar,
    // drive.file sozinho não lê nada que a pessoa já tenha: conta como ligado, com o aviso na tela.
    drive: c.driveTodos || c.driveEscolhidos,
    planilhas: c.planilhasLer,
  };
}

// ── O state do OAuth ─────────────────────────────────────────────────────────
//
// O state continua aleatório, de uso único e guardado só por HASH; o conector e
// o cliente vão na frente («gmail.publico.<aleatório>») — o hash cobre tudo,
// então trocar o prefixo invalida o state. Sem prefixo = o «conectar minha
// agenda» antigo (WhatsApp), que segue no interno.

// «.wa» depois do cliente (08/12): o link saiu pelo WhatsApp — ao ligar, o
// Matheus IV confirma por lá.
const RE_STATE = /^([a-z_]+)\.(interno|publico)\.(?:(wa)\.)?([A-Za-z0-9_-]{32,})$/;

export function stateComConector(
  c: PedidoGoogle,
  cliente: ClienteGoogle,
  aleatorio: string,
  peloWhatsapp = false,
): string {
  return `${c}.${cliente}.${peloWhatsapp ? "wa." : ""}${aleatorio}`;
}

export function conectorDoState(
  state: string,
): { conector: PedidoGoogle; cliente: ClienteGoogle; peloWhatsapp?: true } | null {
  const m = RE_STATE.exec(state);
  return m && ehPedidoGoogle(m[1]) && ehClienteGoogle(m[2])
    ? { conector: m[1], cliente: m[2], ...(m[3] ? { peloWhatsapp: true as const } : {}) }
    : null;
}

export const NOME_DO_PEDIDO: Record<PedidoGoogle, string> = {
  todos: "Google",
  agenda: "Google Agenda",
  contatos: "Contatos do Google",
  tarefas: "Google Tarefas",
  gmail: "Gmail",
  drive: "Google Drive",
  planilhas: "Planilhas Google",
};

export const NOME_DO_CONECTOR: Record<ConectorGoogle, string> = {
  agenda: "Google Agenda",
  contatos: "Contatos do Google",
  tarefas: "Google Tarefas",
  gmail: "Gmail",
  drive: "Google Drive",
  planilhas: "Planilhas Google",
};

/** O que cada conector faz — a mesma frase no WhatsApp («meus conectores») e no site (08/12). */
export const O_QUE_FAZ: Record<ConectorGoogle, Record<ClienteGoogle, string>> = {
  agenda: { interno: "marcar, consultar, lembretes, resumos", publico: "marcar, consultar, lembretes, resumos" },
  gmail: { interno: "ler e escrever e-mails", publico: "escrever e-mails (conta de fora da M4: o Google não deixa ler)" },
  contatos: { interno: "achar e-mail e telefone pelo nome", publico: "achar e-mail e telefone pelo nome" },
  tarefas: { interno: "suas listas do Google Tarefas", publico: "suas listas do Google Tarefas" },
  drive: { interno: "achar e ler arquivos", publico: "ler os arquivos que você escolher" },
  planilhas: { interno: "ler e escrever em planilhas", publico: "ler e escrever em planilhas" },
};

/** Os nomes curtos, na ordem da lista: «Agenda, Contatos e Gmail». */
const CURTO: Record<ConectorGoogle, string> = {
  agenda: "Agenda",
  gmail: "Gmail",
  contatos: "Contatos",
  tarefas: "Tarefas",
  drive: "Drive",
  planilhas: "Planilhas",
};
export const ORDEM_DOS_CONECTORES: readonly ConectorGoogle[] = ["agenda", "gmail", "contatos", "tarefas", "drive", "planilhas"];

export function nomesCurtos(lista: readonly ConectorGoogle[]): string {
  const n = ORDEM_DOS_CONECTORES.filter((c) => lista.includes(c)).map((c) => CURTO[c]);
  return n.length <= 1 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}`;
}

/** O que mudou entre antes e depois de uma conexão: os conectores que ficaram ligados. */
export function ligadosDe(escopos: readonly string[] | null | undefined): ConectorGoogle[] {
  const l = conectoresLigados(escopos);
  return ORDEM_DOS_CONECTORES.filter((c) => l[c]);
}
