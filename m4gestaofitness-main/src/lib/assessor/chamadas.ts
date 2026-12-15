// As chamadas do Matheus IV (decisões do Gustavo, 05/12/2026).
//
// Tudo o que o Matheus IV manda sozinho (lembrete, resumo, pendência) segue UM
// esqueleto: título em negrito · o essencial · seções com rótulo em negrito ·
// a frase de ação em itálico. Dentro da janela de 24 h vai a versão COMPLETA.
// Fora dela só cabe template, e o template é uma CHAMADA: mostra o essencial
// (horário e nome) e lista o que está guardado — «o link da reunião», «1
// pendência atrasada há 3 dias» —, dizendo O QUE EXISTE, nunca O QUE É. O
// botão («Ver detalhes», «Ver agenda») abre a janela e devolve a completa.
//
// Regras: atraso e risco primeiro; no máximo 3 linhas (a 3ª vira «e mais N
// itens»); sem nada guardado, a chamada sai sem lista e sem botão de ver.
// Puro: as rotinas e o núcleo usam as mesmas regras.
//
// 06/12: a Meta pôs os modelos de chamada como Marketing. A chamada carrega
// também `utilidade` — cada fato numa variável — para os modelos `_v2`
// (`corpoUtilidade`); `templateDaChamada` escolhe o `_v2` só se aprovado.

import { TEMPLATES_CHAMADA, TEMPLATES_CHAMADA_UTIL, TEMPLATES_RESUMO_VAZIO_UTIL } from "./constantes";
import { atrasada, ateSexta, diasEntre, diasParada, ficouPara, linhaDePendencia } from "./tarefas";
import { diaCurto, horaFalada, somarDias } from "./tempo";
import type { EventoAgenda, Tarefa } from "./tipos";

export type TipoChamada = "lembrete" | "resumo" | "pendencia";

export type Chamada = {
  tipo: TipoChamada;
  /** O título da chamada, sem o rótulo: «em 30 min», «hoje · segunda, 07/12». */
  titulo: string;
  /** O que aparece: «15h–16h Reunião com contador», «Primeiro: 9h Reunião de equipe». */
  essencial: string;
  /** O que está guardado, já em ordem (risco primeiro) e com no máximo 3 linhas. */
  guardados: string[];
  /** A versão inteira, no esqueleto padrão: a que vai dentro da janela e a que o botão devolve. */
  completa: string;
  /** Pendência: o id (botões «Feito» e «Lembrar em 1 h»). */
  tarefaId?: string;
  /** Dentro da janela, sem botões de resposta: um botão que abre um link («Entrar na reunião»). */
  acao?: { rotulo: string; url: string };
  /** Reunião presencial: o endereço, que segue como pino de mapa logo depois. */
  endereco?: string | null;
  /**
   * Os campos dos modelos de Utilidade (`_v2`, 06/12): `fixos` são as variáveis
   * antes da lista (lembrete: título, hora, quanto falta · resumo: dia,
   * quantos, hora e título do primeiro — ou só o dia, se `vazio` · pendência:
   * hora, tarefa); `guardados`, a lista (já limitada a 3). Ausente = esta
   * chamada só tem a forma antiga. `tipo` (08/12): a família de modelos de
   * Utilidade, quando não é a da chamada — o aviso das 9h é um resumo dentro
   * da janela, mas fora dela vai no «Tarefa agendada» (`m4_pendencia_v2…`).
   */
  utilidade?: { fixos: string[]; guardados: string[]; vazio?: boolean; tipo?: TipoChamada };
};

/** Os links de «como chegar» a um endereço: rota no Google Maps e no Waze (sem coordenada; o app procura). */
export function comoChegar(endereco: string): { google: string; waze: string } {
  const q = alvoDaRota(endereco);
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    waze: `https://waze.com/ul?q=${q}&navigate=yes`,
  };
}

/**
 * O pedaço da rota que vai no link (07/12, o link de «Como chegar» ocupava a tela):
 * do lugar achado no Google («VetGo Centro Veterinário … — R. Cantagalo, 619 - …»)
 * só o endereço, depois do « — »; e a vírgula sem codificar (vale numa URL).
 */
export function alvoDaRota(endereco: string): string {
  const s = endereco.trim();
  const i = s.lastIndexOf(" — ");
  const alvo = i > 0 && /\d/.test(s.slice(i + 3)) ? s.slice(i + 3) : s;
  return encodeURIComponent(alvo.trim()).replace(/%2C/g, ",");
}

/**
 * O lugar para ler (08/12, o «Local» ocupava a tela): do nome que o Google dá ao
 * lugar, só até o primeiro « - » (depois vêm os serviços), e o endereço sem o
 * CEP. A rota continua com o endereço inteiro (`alvoDaRota`).
 */
export function localCurto(local: string): string {
  const s = local.replace(/\s+/g, " ").trim();
  const semCep = (x: string) => x.replace(/,?\s*\d{5}-?\d{3}\s*$/, "").trim();
  const i = s.lastIndexOf(" — ");
  if (i <= 0) return semCep(s);
  const nome = s.slice(0, i).split(" - ")[0].trim();
  return `${nome} — ${semCep(s.slice(i + 3))}`;
}

/** «Ana», «Ana e João», «Ana, João e Carla», «Ana, João e mais 2». */
export function listaNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  if (nomes.length <= 3) return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  return `${nomes.slice(0, 2).join(", ")} e mais ${nomes.length - 2}`;
}

export const MAX_GUARDADOS = 3;

/** Até 3 linhas; mais que isso, a 3ª vira «e mais N itens». */
export function limitarGuardados(itens: string[]): string[] {
  if (itens.length <= MAX_GUARDADOS) return itens;
  const resto = itens.length - (MAX_GUARDADOS - 1);
  return [...itens.slice(0, MAX_GUARDADOS - 1), `e mais ${resto} itens`];
}

const ROTULO: Record<TipoChamada, string> = {
  lembrete: "Lembrete",
  resumo: "Sua agenda de",
  pendencia: "Pendência",
};
const FRASE_CHAMADA: Record<TipoChamada, string> = {
  lembrete: "Veja antes de entrar.",
  resumo: "Toque para ver tudo.",
  pendencia: "Já fez? Toque abaixo.",
};
const FRASE_SIMPLES: Record<TipoChamada, string> = {
  lembrete: "Precisa remarcar? É só responder esta mensagem.",
  resumo: "Quer mudar algo? É só responder esta mensagem.",
  pendencia: "Já fez? Toque abaixo.",
};
/** A frase de ação da versão completa. */
const FRASE_COMPLETA: Record<TipoChamada, string> = {
  lembrete: "Precisa remarcar? É só me dizer.",
  resumo: "Quer mudar algo? É só me dizer.",
  pendencia: "Já fez? Toque abaixo.",
};

function titulo(tipo: TipoChamada, t: string): string {
  return tipo === "resumo" ? `${ROTULO[tipo]} ${t}` : `${ROTULO[tipo]} · ${t}`;
}

/** Variável de template: uma linha só, curta. */
function campo(texto: string, max = 200): string {
  const t = texto
    .replace(/\s*\n\s*/g, " · ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** A chamada como a pessoa a lê (é o que fica no histórico da conversa). */
export function textoDaChamada(c: Chamada): string {
  const partes = [`*${titulo(c.tipo, c.titulo)}*`, c.essencial];
  if (c.guardados.length)
    partes.push(`*Guardei para você:*\n${c.guardados.map((g) => `▸ ${g}`).join("\n")}`);
  partes.push(`_${c.guardados.length ? FRASE_CHAMADA[c.tipo] : FRASE_SIMPLES[c.tipo]}_`);
  return partes.join("\n\n");
}

/**
 * O corpo do template da chamada, como se cadastra na Meta: o MESMO texto que
 * `textoDaChamada` monta, com {{1}} = título, {{2}} = essencial e {{3}}… = as
 * linhas guardadas (`n` = quantas; 0 = a simples). Um teste confere os dois.
 */
export function corpoDoModelo(tipo: TipoChamada, n: number): string {
  const partes = [`*${titulo(tipo, "{{1}}")}*`, "{{2}}"];
  if (n > 0) partes.push(`*Guardei para você:*\n${Array.from({ length: n }, (_, i) => `▸ {{${i + 3}}}`).join("\n")}`);
  partes.push(`_${n > 0 ? FRASE_CHAMADA[tipo] : FRASE_SIMPLES[tipo]}_`);
  return partes.join("\n\n");
}

/** Os textos dos botões de resposta rápida do template, na ordem (a mesma de `templateDaChamada`). */
export function botoesDoModelo(tipo: TipoChamada, n: number): string[] {
  if (tipo === "pendencia") return n > 0 ? ["Feito", "Ver detalhes", "Lembrar em 1 h"] : ["Feito", "Lembrar em 1 h"];
  if (n === 0) return [];
  return [tipo === "lembrete" ? "Ver detalhes" : "Ver agenda"];
}

// ── Os modelos de Utilidade (`_v2`, decisão de 06/12) ──────────────────────

const CABECA_UTIL: Record<TipoChamada, (vazio: boolean) => string> = {
  lembrete: () => "*Lembrete de compromisso*\n\nSeu compromisso *{{1}}* começa às {{2}} ({{3}}).",
  resumo: (vazio) =>
    vazio ? "*Agenda de {{1}}*\n\nNenhum compromisso na sua agenda." : "*Agenda de {{1}}*\n\nCompromissos agendados: {{2}}\nPrimeiro: {{3}}, {{4}}",
  pendencia: () => "*Tarefa agendada · {{1}}*\n\nVocê pediu para ser lembrado de: {{2}}.",
};
const ROTULO_LISTA_UTIL: Record<TipoChamada, string> = {
  lembrete: "Sobre este compromisso:",
  resumo: "Pendências da sua conta:",
  pendencia: "Na sua conta:",
};
const FRASE_UTIL: Record<TipoChamada, (vazio: boolean) => string> = {
  lembrete: () => "Para remarcar ou cancelar, responda esta mensagem.",
  resumo: (vazio) =>
    vazio ? "_Você recebe este resumo no horário que configurou na sua conta._" : "Para alterar algum compromisso, responda esta mensagem.",
  pendencia: () => "Marque como feita, adie ou cancele pelos botões abaixo.",
};

/** Quantas variáveis vêm antes da lista em cada modelo de Utilidade. */
export function fixosUtilidade(tipo: TipoChamada, vazio = false): number {
  if (tipo === "resumo") return vazio ? 1 : 4;
  return tipo === "lembrete" ? 3 : 2;
}

/** O corpo do modelo de Utilidade, como se cadastra na Meta (`n` = itens da lista; `vazio` = resumo sem compromisso). */
export function corpoUtilidade(tipo: TipoChamada, n: number, vazio = false): string {
  const k = fixosUtilidade(tipo, vazio);
  const partes = [CABECA_UTIL[tipo](vazio)];
  if (n > 0) partes.push(`*${ROTULO_LISTA_UTIL[tipo]}*\n${Array.from({ length: n }, (_, i) => `▸ {{${i + k + 1}}}`).join("\n")}`);
  partes.push(FRASE_UTIL[tipo](vazio));
  return partes.join("\n\n");
}

/**
 * Os botões do modelo de Utilidade, na ordem. Pendência: «Feito», «Lembrar em
 * 1 h», «Cancelar» e, com lista, «Ver detalhes» por último — a Meta aceita
 * até 10 respostas rápidas por modelo; passando de 3, o WhatsApp mostra 2 e
 * recolhe o resto em «Ver todas as opções».
 */
export function botoesUtilidade(tipo: TipoChamada, n: number): string[] {
  if (tipo === "pendencia") return n > 0 ? ["Feito", "Lembrar em 1 h", "Cancelar", "Ver detalhes"] : ["Feito", "Lembrar em 1 h", "Cancelar"];
  if (n === 0) return [];
  return [tipo === "lembrete" ? "Ver detalhes" : "Ver agenda"];
}

/** O nome do modelo de Utilidade para `n` itens (já limitado ao que existe). */
export function nomeUtilidade(tipo: TipoChamada, n: number, vazio = false): string {
  const t = tipo === "resumo" && vazio ? TEMPLATES_RESUMO_VAZIO_UTIL : TEMPLATES_CHAMADA_UTIL[tipo];
  return n === 0 ? t.simples : t.lista[n - 1];
}

/** Os modelos {{n}} preenchidos com os parâmetros — o texto que a pessoa lê. */
export function preencher(corpo: string, params: string[]): string {
  return corpo.replace(/\{\{(\d+)\}\}/g, (x, i) => params[Number(i) - 1] ?? x);
}

export type BotaoChamada = "ver" | "feito" | "1h" | "cancelar";

/**
 * O template que leva a chamada fora da janela: a versão com o número certo de
 * linhas guardadas (o sistema escolhe), ou a simples, sem lista. Os botões vêm
 * na ordem em que estão no template aprovado.
 */
export type TemplateDaChamada = {
  nome: string;
  params: string[];
  botoes: BotaoChamada[];
  /** O texto que a pessoa lê (vai para o histórico da conversa). */
  texto: string;
};

/**
 * O template que leva a chamada fora da janela. `aprovados` = os modelos
 * aprovados na Meta agora (o cache de `modelos.ts`): se o de Utilidade (`_v2`)
 * certo está lá, vai ele; senão, o antigo (aprovado como Marketing). Sem
 * `aprovados`, sempre o antigo.
 */
export function templateDaChamada(c: Chamada, aprovados?: ReadonlySet<string> | null): TemplateDaChamada {
  const u = templateUtilidade(c);
  if (u && aprovados?.has(u.nome)) return u;
  return templateAntigo(c);
}

/** A chamada no modelo de Utilidade (`_v2`), ou `null` se ela não tem essa forma. */
export function templateUtilidade(c: Chamada): TemplateDaChamada | null {
  const u = c.utilidade;
  if (!u) return null;
  const tipo = u.tipo ?? c.tipo;
  const vazio = tipo === "resumo" && !!u.vazio;
  const t = vazio ? TEMPLATES_RESUMO_VAZIO_UTIL : TEMPLATES_CHAMADA_UTIL[tipo];
  // Dia sem compromisso (08/12): a Meta pôs os `_vazio_2/_3` como Marketing; as pendências vão numa linha, no `_vazio_1`.
  const guardados = vazio && u.guardados.length > 1 ? [u.guardados.join(" · ")] : u.guardados;
  const n = Math.min(guardados.length, t.lista.length);
  const params = [...u.fixos.map((f) => campo(f, 120)), ...guardados.slice(0, n).map((g) => campo(g, vazio ? 300 : 120))];
  const pendencia = tipo === "pendencia";
  const botoes: BotaoChamada[] = pendencia ? (n > 0 ? ["feito", "1h", "cancelar", "ver"] : ["feito", "1h", "cancelar"]) : n > 0 ? ["ver"] : [];
  return { nome: nomeUtilidade(tipo, n, vazio), params, botoes, texto: preencher(corpoUtilidade(tipo, n, vazio), params) };
}

/** A chamada no modelo antigo (o de 05/12, aprovado como Marketing). */
export function templateAntigo(c: Chamada): TemplateDaChamada {
  const t = TEMPLATES_CHAMADA[c.tipo];
  const n = Math.min(c.guardados.length, t.lista.length);
  const params = [
    campo(c.titulo, 80),
    campo(c.essencial),
    ...c.guardados.slice(0, n).map((g) => campo(g, 120)),
  ];
  const pendencia = c.tipo === "pendencia";
  const texto = preencher(corpoDoModelo(c.tipo, n), params);
  if (n === 0) return { nome: t.simples, params, botoes: pendencia ? ["feito", "1h"] : [], texto };
  return { nome: t.lista[n - 1], params, botoes: pendencia ? ["feito", "ver", "1h"] : ["ver"], texto };
}

/** Os botões da versão completa (dentro da janela, ou depois do «Ver detalhes»). */
export function botoesDaCompleta(
  c: Pick<Chamada, "tipo" | "tarefaId">,
): { id: string; titulo: string }[] {
  if (c.tipo !== "pendencia" || !c.tarefaId) return [];
  return [
    { id: `pf:${c.tarefaId}`, titulo: "Feito" },
    { id: `p1h:${c.tarefaId}`, titulo: "Lembrar em 1 h" },
    { id: `pc:${c.tarefaId}`, titulo: "Cancelar" },
  ];
}

/** O payload de cada botão do template. */
export function payloadDoBotao(
  b: BotaoChamada,
  c: Pick<Chamada, "tarefaId">,
  avisoId: string | null,
): string {
  if (b === "ver") return `ver:${avisoId ?? ""}`;
  const prefixo = b === "feito" ? "pf" : b === "cancelar" ? "pc" : "p1h";
  return `${prefixo}:${c.tarefaId ?? ""}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const RE_ROTINA = new RegExp(
  `^(?:(ver|pf|p1h|pc):(${UUID})|prazo:(hoje|amanha|semana|sem|outra):(${UUID}))$`,
  "i",
);

export type OpcaoPrazo = "hoje" | "amanha" | "semana" | "sem" | "outra";
export type BotaoRotina =
  | { acao: "ver"; avisoId: string }
  | { acao: "feito" | "1h" | "cancelar"; tarefaId: string }
  | { acao: "prazo"; opcao: OpcaoPrazo; tarefaId: string };

/** O botão (ou a linha da lista) tocado numa chamada ou no «Para quando?». */
export function lerBotaoRotina(id: string | null | undefined): BotaoRotina | null {
  const m = RE_ROTINA.exec(id ?? "");
  if (!m) return null;
  if (m[1]) {
    const k = m[1].toLowerCase();
    return k === "ver"
      ? { acao: "ver", avisoId: m[2] }
      : { acao: k === "pf" ? "feito" : k === "pc" ? "cancelar" : "1h", tarefaId: m[2] };
  }
  return { acao: "prazo", opcao: m[3].toLowerCase() as OpcaoPrazo, tarefaId: m[4] };
}

// ── «Para quando?» ─────────────────────────────────────────────────────────

export type ListaWhats = {
  botao: string;
  secoes: { titulo: string; linhas: { id: string; titulo: string; descricao?: string }[] }[];
};

export const CORPO_PRAZO =
  "*Para quando?*\n_Escolha abaixo ou mande uma mensagem ou áudio com a data._";
export const PERGUNTA_OUTRA_DATA =
  "*Qual a data?*\n_Pode escrever ou mandar um áudio, por exemplo: «até dia 20» ou «15 de janeiro»._";

/** A lista do «Para quando?» (títulos até 24 caracteres; descrição até 72). */
export function listaDoPrazo(tarefaId: string, hoje: string): ListaWhats {
  return {
    botao: "Escolher prazo",
    secoes: [
      {
        titulo: "Prazo",
        linhas: [
          { id: `prazo:hoje:${tarefaId}`, titulo: "Hoje" },
          { id: `prazo:amanha:${tarefaId}`, titulo: "Amanhã" },
          {
            id: `prazo:semana:${tarefaId}`,
            titulo: "Esta semana",
            descricao: `até ${diaCurto(ateSexta(hoje))}`,
          },
          { id: `prazo:sem:${tarefaId}`, titulo: "Sem prazo" },
          {
            id: `prazo:outra:${tarefaId}`,
            titulo: "Outra data",
            descricao: "por mensagem ou áudio",
          },
        ],
      },
    ],
  };
}

/** A data de cada opção (`undefined` = «Outra data»: perguntar). */
export function dataDaOpcao(opcao: OpcaoPrazo, hoje: string): string | null | undefined {
  if (opcao === "hoje") return hoje;
  if (opcao === "amanha") return somarDias(hoje, 1);
  if (opcao === "semana") return ateSexta(hoje);
  if (opcao === "sem") return null;
  return undefined;
}

// ── Peças comuns ───────────────────────────────────────────────────────────

/** Um compromisso como a chamada e a completa usam. */
export type ItemAgenda = {
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  titulo: string;
  local: string | null;
  link?: string | null;
  /** Quem ainda não respondeu ao convite (nome ou e-mail). */
  semResposta?: string[];
  /** Ocupa horário (falso = «livre» no Google, não conta em conflito). */
  ocupa?: boolean;
};

function plural(n: number, um: string, varios: string): string {
  return n === 1 ? um : varios;
}

function faixa(i: Pick<ItemAgenda, "inicio" | "fim" | "diaInteiro">): string {
  return i.diaInteiro
    ? "dia inteiro"
    : `${horaFalada(i.inicio.slice(11, 16))}–${horaFalada(i.fim.slice(11, 16))}`;
}

function linkCurto(link: string): string {
  return link.replace(/^https?:\/\//, "");
}

/** Os pares de compromissos que se sobrepõem (com hora e que ocupam). */
export function conflitos(itens: ItemAgenda[]): [ItemAgenda, ItemAgenda][] {
  const comHora = itens
    .filter((i) => !i.diaInteiro && i.ocupa !== false)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const pares: [ItemAgenda, ItemAgenda][] = [];
  for (let a = 0; a < comHora.length; a++) {
    for (let b = a + 1; b < comHora.length && comHora[b].inicio < comHora[a].fim; b++)
      pares.push([comHora[a], comHora[b]]);
  }
  return pares;
}

/** Intervalo menor que isto entre dois presenciais em locais diferentes = horário apertado. */
export const MINUTOS_APERTADO = 30;

function minutosEntre(fim: string, inicio: string): number {
  const m = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16)) / 60_000;
  return m(inicio) - m(fim);
}

function mesmoLocal(a: string, b: string): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return n(a) === n(b);
}

/**
 * Os pares de compromissos seguidos, sem sobreposição, em que o segundo começa
 * menos de `MINUTOS_APERTADO` min depois do fim do primeiro, os dois
 * presenciais (com local e sem link) e em locais diferentes. Sem dado de
 * trânsito: só o intervalo curto entre lugares diferentes (decisão de 05/12).
 */
export function apertados(itens: ItemAgenda[]): { a: ItemAgenda; b: ItemAgenda; minutos: number }[] {
  const presenciais = itens
    .filter((i) => !i.diaInteiro && i.ocupa !== false)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const out: { a: ItemAgenda; b: ItemAgenda; minutos: number }[] = [];
  for (let k = 0; k + 1 < presenciais.length; k++) {
    const a = presenciais[k];
    const b = presenciais[k + 1];
    if (a.inicio.slice(0, 10) !== b.inicio.slice(0, 10)) continue;
    const gap = minutosEntre(a.fim, b.inicio);
    if (gap < 0 || gap >= MINUTOS_APERTADO) continue;
    if (!a.local || !b.local || a.link || b.link || mesmoLocal(a.local, b.local)) continue;
    out.push({ a, b, minutos: gap });
  }
  return out;
}

function noDia(data: string): string {
  const d = diaDaSemana(data);
  return `${["sábado", "domingo"].includes(d) ? "no" : "na"} ${d}`;
}

function diaDaSemana(data: string): string {
  return diaCurto(data).split(",")[0];
}

/** As linhas de risco das pendências (atrasadas, as que ficaram, as paradas), já na ordem. */
function riscoDasPendencias(pend: Tarefa[], hoje: string, comParadas: boolean): string[] {
  const out: string[] = [];
  const atrasadas = pend.filter((t) => atrasada(t, hoje));
  if (atrasadas.length === 1) {
    const d = diasEntre(atrasadas[0].data!, hoje);
    out.push(`1 pendência atrasada há ${d} ${plural(d, "dia", "dias")}`);
  } else if (atrasadas.length > 1) out.push(`${atrasadas.length} pendências atrasadas`);
  const ficaram = pend.filter((t) => ficouPara(t, hoje));
  if (ficaram.length === 1) {
    const d = ficaram[0].data!;
    out.push(`1 pendência que ficou de ${d === somarDias(hoje, -1) ? "ontem" : diaCurto(d)}`);
  } else if (ficaram.length > 1)
    out.push(`${ficaram.length} pendências que ficaram de outros dias`);
  if (comParadas) {
    const paradas = pend.filter((t) => diasParada(t, hoje) != null);
    if (paradas.length === 1)
      out.push(`1 pendência parada há ${Math.floor(diasParada(paradas[0], hoje)! / 7)} semanas`);
    else if (paradas.length > 1)
      out.push(`${paradas.length} pendências paradas há mais de 2 semanas`);
  }
  return out;
}

/** Risco primeiro: atrasadas, as que ficaram, as paradas; depois por dia e hora. */
function ordenarPendencias(pend: Tarefa[], hoje: string): Tarefa[] {
  const peso = (t: Tarefa) =>
    atrasada(t, hoje) ? 0 : ficouPara(t, hoje) ? 1 : diasParada(t, hoje) != null ? 2 : 3;
  return [...pend].sort(
    (a, b) =>
      peso(a) - peso(b) ||
      (a.data ?? "9999").localeCompare(b.data ?? "9999") ||
      (a.hora ?? "99").localeCompare(b.hora ?? "99"),
  );
}

function blocoPendencias(
  pend: Tarefa[],
  hoje: string,
  rotulo = "Pendências",
  comDia = false,
): string | null {
  if (!pend.length) return null;
  const max = 8;
  const linhas = ordenarPendencias(pend, hoje)
    .slice(0, max)
    .map((t) => {
      const dia =
        comDia && t.data && !atrasada(t, hoje) && !ficouPara(t, hoje)
          ? `${diaDaSemana(t.data)} · `
          : "";
      return `• ${dia}${linhaDePendencia(t, hoje)}`;
    });
  const resto = pend.length - linhas.length;
  return `*${rotulo}*\n${linhas.join("\n")}${resto > 0 ? `\n… e mais ${resto}` : ""}`;
}

function blocoAtencao(itens: ItemAgenda[], comDia: boolean): string | null {
  const linhas: string[] = [];
  for (const [a, b] of conflitos(itens)) {
    const dia = comDia ? `${diaDaSemana(a.inicio)}, ` : "";
    linhas.push(
      `• Conflito ${dia}${horaFalada(b.inicio.slice(11, 16))}: ${a.titulo} e ${b.titulo}`,
    );
  }
  for (const { a, b, minutos } of apertados(itens)) {
    const dia = comDia ? `${diaDaSemana(a.inicio)}, ` : "";
    linhas.push(
      `• Apertado ${dia}${horaFalada(a.fim.slice(11, 16))}→${horaFalada(b.inicio.slice(11, 16))}: ${minutos} min entre ${a.titulo} e ${b.titulo}, em outro local`,
    );
  }
  for (const i of itens) {
    if (i.semResposta?.length)
      linhas.push(`• Sem resposta: ${i.semResposta.join(", ")} (${i.titulo})`);
  }
  return linhas.length ? `*Atenção*\n${linhas.join("\n")}` : null;
}

function linhaDoItem(i: ItemAgenda): string {
  const extra = i.link ? ` · ${linkCurto(i.link)}` : i.local ? ` · ${i.local}` : "";
  return `*${faixa(i)}* ${i.titulo}${extra}`;
}

function juntar(partes: (string | null | undefined)[]): string {
  return partes.filter(Boolean).join("\n\n");
}

// ── Lembrete de compromisso ────────────────────────────────────────────────

export function chamadaLembrete(o: {
  /** «em 30 min», «amanhã», «segunda, 12/10». */
  quando: string;
  /** «15h–16h» (mesmo dia) ou o intervalo por extenso. */
  faixa: string;
  /** A hora do início, falada («15h», «14h30») — sem ela, não há a forma de Utilidade. */
  hora?: string;
  titulo: string;
  evento: EventoAgenda | null;
  /** As pendências abertas ligadas a esta reunião. */
  pendencias?: Tarefa[];
}): Chamada {
  const e = o.evento;
  const pendR = o.pendencias ?? [];
  const respostas = e?.respostas ?? [];
  const nome = (r: { nome: string | null; email: string }) => r.nome || r.email;
  const recusaram = respostas.filter((r) => r.status === "declined");
  const semResposta = respostas.filter(
    (r) => r.status === "needsAction" || r.status === "tentative",
  );
  const convidados = e?.convidados ?? 0;

  const guardados: string[] = [];
  if (pendR.length)
    guardados.push(plural(pendR.length, "1 pendência para esta reunião", `${pendR.length} pendências para esta reunião`));
  if (recusaram.length)
    guardados.push(
      plural(recusaram.length, "1 convidado recusou", `${recusaram.length} convidados recusaram`),
    );
  if (semResposta.length) {
    guardados.push(
      plural(
        semResposta.length,
        "1 convidado ainda não confirmou",
        `${semResposta.length} convidados ainda não confirmaram`,
      ),
    );
  }
  if (e?.link) guardados.push("o link da reunião");
  if (e?.local) guardados.push("o endereço");
  if (convidados > 0)
    guardados.push(
      `quem vai participar (${convidados} ${plural(convidados, "pessoa", "pessoas")})`,
    );

  // No modelo de Utilidade (08/12), «Sobre este compromisso» leva o próprio dado, não onde ele está guardado.
  const dados: string[] = [];
  if (pendR.length) dados.push(pendR.length === 1 ? `Pendência: ${pendR[0].texto}` : `${pendR.length} pendências para esta reunião`);
  if (recusaram.length) dados.push(`${listaNomes(recusaram.map(nome))} ${recusaram.length === 1 ? "recusou" : "recusaram"}`);
  if (semResposta.length) dados.push(`${listaNomes(semResposta.map(nome))} ainda não ${semResposta.length === 1 ? "confirmou" : "confirmaram"}`);
  if (e?.link) dados.push(`Link: ${linkCurto(e.link)}`);
  if (e?.local) dados.push(`Local: ${localCurto(e.local)}`);
  if (respostas.length) dados.push(`Com: ${listaNomes(respostas.map(nome))}`);
  else if (convidados > 0) dados.push(`Com: ${convidados} ${plural(convidados, "convidado", "convidados")}`);

  const essencial = `${o.faixa} ${o.titulo}`;
  const linhas = [`*${o.faixa}* ${o.titulo}`];
  if (recusaram.length) linhas.push(`*Recusou:* ${recusaram.map(nome).join(", ")}`);
  if (semResposta.length) linhas.push(`*Sem resposta:* ${semResposta.map(nome).join(", ")}`);
  if (e?.link) linhas.push(`*Link:* ${linkCurto(e.link)}`);
  // A rota não vai escrita aqui (07/12): o pino segue logo depois (tocar abre no Maps ou no Waze),
  // e o «Hora de sair», 1h30 antes, leva os botões do Maps e do Waze.
  if (e?.local) linhas.push(`*Local:* ${localCurto(e.local)}`);
  if (respostas.length) linhas.push(`*Com:* ${respostas.map(nome).join(", ")}`);
  else if (convidados > 0)
    linhas.push(`*Com:* ${convidados} ${plural(convidados, "convidado", "convidados")}`);

  return {
    tipo: "lembrete",
    titulo: o.quando,
    essencial,
    guardados: limitarGuardados(guardados),
    utilidade: o.hora ? { fixos: [o.titulo, o.hora, o.quando], guardados: limitarGuardados(dados) } : undefined,
    acao: e?.link ? { rotulo: "Entrar na reunião", url: e.link } : undefined,
    endereco: e?.local && !e.link ? e.local : null,
    completa: juntar([
      `*Lembrete · ${o.quando}*`,
      linhas.join("\n"),
      pendR.length
        ? `*Para esta reunião*\n${pendR.map((t) => `• ${t.texto}${t.notas ? ` — ${t.notas}` : ""}`).join("\n")}`
        : null,
      `_${FRASE_COMPLETA.lembrete}_`,
    ]),
  };
}

// ── Resumo do dia (ou da noite, sobre amanhã) ──────────────────────────────

export function chamadaResumoDia(o: {
  qual: "hoje" | "amanhã";
  /** O dia coberto, "AAAA-MM-DD". */
  dia: string;
  hoje: string;
  itens: ItemAgenda[];
  /** As pendências que o resumo mostra (as do dia e, no de hoje, as atrasadas e as que ficaram). */
  pend: Tarefa[];
}): Chamada {
  const { qual, dia, hoje, itens, pend } = o;
  const ordem = [...itens].sort(
    (a, b) => Number(b.diaInteiro) - Number(a.diaInteiro) || a.inicio.localeCompare(b.inicio),
  );
  const comHora = ordem.filter((i) => !i.diaInteiro);
  const primeiro = comHora[0] ?? ordem[0] ?? null;

  let essencial: string;
  if (!primeiro) essencial = `Nenhum compromisso ${qual}.`;
  else if (ordem.length === 1) essencial = `${faixa(primeiro)} ${primeiro.titulo}`;
  else
    essencial = primeiro.diaInteiro
      ? `${primeiro.titulo} (dia inteiro)`
      : `Primeiro: ${horaFalada(primeiro.inicio.slice(11, 16))} ${primeiro.titulo}`;

  const guardados = riscoDasPendencias(pend, hoje, false);
  const k = conflitos(itens).length;
  if (k) guardados.push(plural(k, "1 conflito de horário", `${k} conflitos de horário`));
  const ap = apertados(itens).length;
  if (ap) guardados.push(plural(ap, "1 horário apertado", `${ap} horários apertados`));
  const sem = itens.reduce((n, i) => n + (i.semResposta?.length ?? 0), 0);
  if (sem)
    guardados.push(
      plural(
        sem,
        "1 convidado que ainda não confirmou",
        `${sem} convidados que ainda não confirmaram`,
      ),
    );
  const resto = primeiro && ordem.length > 1 ? ordem.filter((i) => i !== primeiro) : [];
  // Na forma de Utilidade, «mais N compromissos» sai: o total já está na linha «Compromissos agendados».
  const semResto = [...guardados];
  if (resto.length) {
    const c = resto.filter((i) => i.link).length;
    const comLink =
      c === 0
        ? ""
        : resto.length === 1
          ? ", com link"
          : c === resto.length
            ? ", todos com link"
            : `, ${c} deles com link`;
    guardados.push(
      `mais ${resto.length} ${plural(resto.length, "compromisso", "compromissos")}${comLink}`,
    );
  }
  const doDia = pend.filter((t) => !atrasada(t, hoje) && !ficouPara(t, hoje));
  if (doDia.length) {
    const h = doDia.filter((t) => t.hora).length;
    const hora =
      h === 0 ? "" : doDia.length === 1 ? ", com hora marcada" : `, ${h} com hora marcada`;
    const linha = `${doDia.length} ${plural(doDia.length, "pendência", "pendências")} para ${qual}${hora}`;
    guardados.push(linha);
    semResto.push(linha);
  }

  const agenda = ordem.length ? ordem.map(linhaDoItem).join("\n") : `Nenhum compromisso ${qual}.`;
  return {
    tipo: "resumo",
    titulo: `${qual} · ${diaCurto(dia)}`,
    essencial,
    guardados: limitarGuardados(guardados),
    utilidade: primeiro
      ? {
          fixos: [diaCurto(dia), String(ordem.length), primeiro.diaInteiro ? "dia inteiro" : horaFalada(primeiro.inicio.slice(11, 16)), primeiro.titulo],
          guardados: limitarGuardados(semResto),
        }
      : { fixos: [diaCurto(dia)], guardados: limitarGuardados(semResto), vazio: true },
    completa: juntar([
      `*Agenda de ${qual} · ${diaCurto(dia)}*`,
      agenda,
      blocoAtencao(itens, false),
      blocoPendencias(pend, hoje),
      `_${FRASE_COMPLETA.resumo}_`,
    ]),
  };
}

// ── Resumo da semana ───────────────────────────────────────────────────────

export function chamadaResumoSemana(o: {
  segunda: string;
  itens: ItemAgenda[];
  pend: Tarefa[];
}): Chamada {
  const { segunda, itens, pend } = o;
  const hoje = segunda;
  const domingo = somarDias(segunda, 6);
  const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const ordem = [...itens].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const primeiro = ordem.find((i) => !i.diaInteiro) ?? ordem[0] ?? null;

  const essencial = primeiro
    ? `Primeiro: ${diaDaSemana(primeiro.inicio)}, ${primeiro.diaInteiro ? "dia inteiro" : horaFalada(primeiro.inicio.slice(11, 16))} ${primeiro.titulo}`
    : "Nenhum compromisso na semana.";

  const guardados: string[] = [];
  const pares = conflitos(itens);
  if (pares.length) {
    const dias = new Set(pares.map(([a]) => a.inicio.slice(0, 10)));
    const naqueleDia =
      dias.size === 1
        ? ` ${["no", "na"][diaDaSemana(pares[0][0].inicio).endsWith("o") ? 0 : 1]} ${diaDaSemana(pares[0][0].inicio)}`
        : "";
    guardados.push(
      `${plural(pares.length, "1 conflito de horário", `${pares.length} conflitos de horário`)}${naqueleDia}`,
    );
  }
  const aps = apertados(itens);
  if (aps.length) {
    const dias = new Set(aps.map((x) => x.a.inicio.slice(0, 10)));
    const naqueleDia = dias.size === 1 ? ` ${noDia(aps[0].a.inicio)}` : "";
    guardados.push(`${plural(aps.length, "1 horário apertado", `${aps.length} horários apertados`)}${naqueleDia}`);
  }
  const sem = itens.reduce((n, i) => n + (i.semResposta?.length ?? 0), 0);
  if (sem)
    guardados.push(
      plural(
        sem,
        "1 convidado que ainda não confirmou",
        `${sem} convidados que ainda não confirmaram`,
      ),
    );
  guardados.push(...riscoDasPendencias(pend, hoje, true));
  const semResto = [...guardados];
  const resto = primeiro ? ordem.length - 1 : 0;
  if (resto > 0)
    guardados.push(`mais ${resto} ${plural(resto, "compromisso", "compromissos")} na semana`);
  const normais = pend.filter(
    (t) => !atrasada(t, hoje) && !ficouPara(t, hoje) && diasParada(t, hoje) == null,
  );
  if (normais.length) {
    const linha = `${normais.length} ${plural(normais.length, "pendência", "pendências")} na semana`;
    guardados.push(linha);
    semResto.push(linha);
  }

  const blocos: string[] = [];
  for (let d = 0; d < 7; d++) {
    const dia = somarDias(segunda, d);
    const doDia = ordem.filter((i) => i.inicio.slice(0, 10) === dia);
    if (doDia.length)
      blocos.push(
        `*${diaCurto(dia)}*\n${doDia.map((i) => `• ${linhaDoItem(i).replace(/\*/g, "")}`).join("\n")}`,
      );
  }
  return {
    tipo: "resumo",
    titulo: `${ddmm(segunda)} a ${ddmm(domingo)}`,
    essencial,
    guardados: limitarGuardados(guardados),
    utilidade: primeiro
      ? {
          fixos: [
            `${ddmm(segunda)} a ${ddmm(domingo)}`,
            String(ordem.length),
            `${diaDaSemana(primeiro.inicio)}, ${primeiro.diaInteiro ? "dia inteiro" : horaFalada(primeiro.inicio.slice(11, 16))}`,
            primeiro.titulo,
          ],
          guardados: limitarGuardados(semResto),
        }
      : { fixos: [`${ddmm(segunda)} a ${ddmm(domingo)}`], guardados: limitarGuardados(semResto), vazio: true },
    completa: juntar([
      `*Agenda da semana · ${ddmm(segunda)} a ${ddmm(domingo)}*`,
      blocos.length ? blocos.join("\n\n") : "Nenhum compromisso na semana.",
      blocoAtencao(itens, true),
      blocoPendencias(pend, hoje, "Pendências", true),
      `_${FRASE_COMPLETA.resumo}_`,
    ]),
  };
}

// ── Pendências ─────────────────────────────────────────────────────────────

/** O aviso na hora de uma pendência com hora marcada. `outras` = as outras de hoje (com atrasadas e as que ficaram). */
export function chamadaPendencia(o: { tarefa: Tarefa; outras: Tarefa[]; hoje: string }): Chamada {
  const { tarefa: t, outras, hoje } = o;
  const guardados: string[] = [];
  if (t.notas) guardados.push("o que você anotou junto");
  if (t.reuniao) guardados.push("a reunião a que ela pertence");
  guardados.push(...riscoDasPendencias(outras, hoje, false));
  const doDia = outras.filter((x) => !atrasada(x, hoje) && !ficouPara(x, hoje));
  if (doDia.length)
    guardados.push(
      `mais ${doDia.length} ${plural(doDia.length, "pendência", "pendências")} para hoje`,
    );
  const quando = `agora, ${horaFalada(t.hora ?? "00:00")}`;
  return {
    tipo: "pendencia",
    titulo: quando,
    essencial: t.texto,
    guardados: limitarGuardados(guardados),
    tarefaId: t.id,
    // «…lembrado de: ligar para o banco.» — sem a pontuação do fim, que o modelo já tem.
    utilidade: {
      fixos: [horaFalada(t.hora ?? "00:00"), t.texto.trim().replace(/[.!?…]+$/, "")],
      guardados: limitarGuardados(guardados),
    },
    completa: juntar([
      `*Pendência · ${quando}*`,
      [
        t.texto,
        t.notas ? `*Anotado:* ${t.notas}` : null,
        t.reuniao ? `*Para a reunião:* ${t.reuniao.titulo}, ${diaCurto(t.reuniao.inicio.slice(0, 10))} às ${horaFalada(t.reuniao.inicio.slice(11, 16))}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
      blocoPendencias(outras, hoje, "Também para hoje"),
      `_${FRASE_COMPLETA.pendencia}_`,
    ]),
  };
}

/** O aviso das 9h, para quem não recebe o resumo do dia: as pendências de hoje, as atrasadas e as que ficaram. */
export function chamadaPendenciasDoDia(o: { pend: Tarefa[]; hoje: string }): Chamada {
  const { pend, hoje } = o;
  const doDia = ordenarPendencias(
    pend.filter((t) => !atrasada(t, hoje) && !ficouPara(t, hoje)),
    hoje,
  );
  const guardados = riscoDasPendencias(pend, hoje, false);
  let essencial: string;
  if (doDia.length === 0) essencial = "Nenhuma pendência nova para hoje.";
  else if (doDia.length === 1 && guardados.length === 0)
    essencial = linhaDePendencia(doDia[0], hoje);
  else {
    essencial = `Primeira: ${linhaDePendencia(doDia[0], hoje)}`;
    if (doDia.length > 1)
      guardados.push(
        `mais ${doDia.length - 1} ${plural(doDia.length - 1, "pendência", "pendências")} para hoje`,
      );
  }
  // Fora da janela (08/12): o «Tarefa agendada» (Utilidade), com a primeira e os botões dela; as outras na lista.
  const ordem = ordenarPendencias(pend, hoje);
  const resto = ordem.slice(1);
  const lista =
    resto.length <= 2
      ? resto.map((t) => linhaDePendencia(t, hoje))
      : [linhaDePendencia(resto[0], hoje), `e mais ${resto.length - 1} ${plural(resto.length - 1, "pendência", "pendências")}`];
  return {
    tipo: "resumo",
    titulo: `hoje · ${diaCurto(hoje)}`,
    essencial,
    guardados: limitarGuardados(guardados),
    tarefaId: ordem[0]?.id,
    utilidade: ordem[0] ? { tipo: "pendencia", fixos: ["hoje", linhaDePendencia(ordem[0], hoje)], guardados: lista } : undefined,
    completa: juntar([
      `*Pendências de hoje · ${diaCurto(hoje)}*`,
      blocoPendencias(pend, hoje, "Pendências"),
      `_Já fez alguma? É só me dizer._`,
    ]),
  };
}
