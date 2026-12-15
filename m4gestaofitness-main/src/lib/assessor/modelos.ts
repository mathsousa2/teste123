// Os modelos de mensagem (templates) do Matheus IV na Meta — a lista oficial.
//
// Fora da janela de 24 h só sai template aprovado. Esta lista é a ÚNICA fonte
// do que se cadastra: o painel (Modelos na Meta) manda para aprovação o que
// falta e mostra o estado de cada um. Os das chamadas vêm de `chamadas.ts`
// (o mesmo texto que a rotina monta); recado, anotações e convite têm o corpo
// aqui. Puro: o servidor e os testes usam a mesma lista.

import {
  botoesDoModelo,
  botoesUtilidade,
  corpoDoModelo,
  corpoUtilidade,
  fixosUtilidade,
  type TipoChamada,
} from "./chamadas";
import {
  TEMPLATE_CONVITE,
  TEMPLATE_CONVITE_UTIL,
  TEMPLATE_CONVITE_APRESENTACAO,
  TEMPLATE_LEMBRETE_CONVIDADO,
  TEMPLATE_HORA_DE_SAIR,
  TEMPLATE_COMO_CHEGAR,
  TEMPLATE_HORA_DE_SAIR_COMPROMISSO,
  TEMPLATE_REUNIAO_REMARCADA,
  TEMPLATE_HORA_DE_SAIR_COMPROMISSO_V2,
  TEMPLATE_HORA_DE_SAIR_V2,
  TEMPLATE_COMO_CHEGAR_V2,
  TEMPLATE_LEMBRETE_CONVIDADO_V2,
  TEMPLATE_LEMBRETE_CONVIDADO_ONLINE,
  TEMPLATE_LEMBRETE_VISITA,
  TEMPLATE_NOTAS,
  TEMPLATE_RECADO,
  TEMPLATE_RECADO_UTIL,
  TEMPLATES_CHAMADA,
  TEMPLATES_CHAMADA_UTIL,
  TEMPLATES_RESUMO_VAZIO_UTIL,
} from "./constantes";
import {
  CORPO_LEMBRETE_CONVIDADO,
  CORPO_HORA_DE_SAIR,
  CORPO_COMO_CHEGAR,
  CORPO_HORA_DE_SAIR_COMPROMISSO,
  CORPO_REUNIAO_REMARCADA,
  CORPO_HORA_DE_SAIR_COMPROMISSO_V2,
  CORPO_HORA_DE_SAIR_V2,
  CORPO_COMO_CHEGAR_V2,
  CORPO_LEMBRETE_CONVIDADO_V2,
  CORPO_LEMBRETE_CONVIDADO_ONLINE,
  CORPO_LEMBRETE_VISITA,
  URL_BASE_GOOGLE_MAPS,
  URL_BASE_MEET,
  URL_BASE_WAZE,
} from "./externos";

/** 08/12 — o convite do 1º contato. A data e o local na frase (linha só com variável é sinal de Marketing). */
export const CORPO_CONVITE_APRESENTACAO =
  "*Confirmação de reunião*\n\nOlá, {{1}}! Prazer, eu sou o Matheus IV e cuido da agenda de {{2}}, da M4 Gestão Fitness.\n\nA reunião de vocês ficou marcada para {{3}}.\n\nVocê confirma? É só tocar num dos botões abaixo. Lembretes e qualquer mudança chegam por aqui.";

export type ModeloMeta = {
  nome: string;
  /** Para que serve, em uma linha (o painel mostra). */
  descricao: string;
  /** O corpo com {{1}}, {{2}}… e a marcação do WhatsApp (*negrito*, _itálico_). */
  corpo: string;
  /** Respostas rápidas, na ordem. */
  botoes: string[];
  /**
   * Botões que abrem um link (tipo URL da Meta), na ordem — no lugar das
   * respostas rápidas. `base` é fixa; o sufixo variável ({{1}}) vem no envio.
   * `exemplo` é o sufixo de exemplo (a Meta pede a URL inteira de exemplo).
   */
  links?: { texto: string; base: string; exemplo: string }[];
  /** Um exemplo por variável — a Meta exige para analisar. */
  exemplos: string[];
  /** No `_v2`: o modelo antigo que ele substitui na transição para Utilidade (06/12). */
  substitui?: string;
  /** No antigo: o `_v2` que o substitui (o painel mostra «substituído por …»). */
  substituidoPor?: string;
  /** No antigo: onde ele AINDA é usado depois da troca (o painel mostra). */
  aindaUsadoEm?: string;
};

const EXEMPLOS_CHAMADA: Record<TipoChamada, { base: [string, string]; guardados: string[] }> = {
  lembrete: {
    base: ["em 30 min", "15h–16h Reunião com contador"],
    guardados: ["1 convidado ainda não confirmou", "o link da reunião", "quem vai participar (2 pessoas)"],
  },
  resumo: {
    base: ["hoje · segunda, 07/12", "Primeiro: 9h Reunião de equipe"],
    guardados: ["1 pendência atrasada há 3 dias", "1 convidado que ainda não confirmou", "e mais 2 itens"],
  },
  pendencia: {
    base: ["agora, 16h", "Ligar para o banco"],
    guardados: ["1 pendência atrasada há 3 dias", "mais 1 pendência para hoje"],
  },
};

const DESCRICAO: Record<TipoChamada, string> = {
  lembrete: "Lembrete de compromisso",
  resumo: "Resumo da agenda (dia, noite, semana, 9h)",
  pendencia: "Pendência na hora marcada",
};

function modelosDaChamada(tipo: TipoChamada): ModeloMeta[] {
  const t = TEMPLATES_CHAMADA[tipo];
  const ex = EXEMPLOS_CHAMADA[tipo];
  const um = (nome: string, n: number): ModeloMeta => ({
    nome,
    descricao: `${DESCRICAO[tipo]} · ${n === 0 ? "sem nada guardado" : `${n} ${n === 1 ? "item guardado" : "itens guardados"}`}`,
    corpo: corpoDoModelo(tipo, n),
    botoes: botoesDoModelo(tipo, n),
    exemplos: [...ex.base, ...ex.guardados.slice(0, n)],
  });
  return [um(t.simples, 0), ...t.lista.map((nome, i) => um(nome, i + 1))];
}

const EXEMPLOS_UTIL: Record<TipoChamada, { fixos: string[]; guardados: string[] }> = {
  lembrete: {
    fixos: ["Reunião com contador", "15h", "em 30 min"],
    guardados: ["1 convidado ainda não confirmou", "o link da reunião", "quem vai participar (2 pessoas)"],
  },
  resumo: {
    fixos: ["segunda, 07/12", "4", "9h", "Reunião de equipe"],
    guardados: ["1 pendência atrasada há 3 dias", "1 convidado que ainda não confirmou", "2 pendências para hoje"],
  },
  pendencia: {
    fixos: ["16h", "ligar para o banco"],
    guardados: ["o que você anotou junto", "mais 1 pendência para hoje"],
  },
};

/** Os modelos de Utilidade (`_v2`) de uma chamada; `vazio` = o resumo sem compromisso. */
function modelosUtilDaChamada(tipo: TipoChamada, vazio = false): ModeloMeta[] {
  const t = vazio ? TEMPLATES_RESUMO_VAZIO_UTIL : TEMPLATES_CHAMADA_UTIL[tipo];
  const antigos = TEMPLATES_CHAMADA[tipo];
  const ex = EXEMPLOS_UTIL[tipo];
  const um = (nome: string, n: number): ModeloMeta => ({
    nome,
    descricao: `${DESCRICAO[tipo]}${vazio ? " · sem compromisso" : ""} · Utilidade · ${n === 0 ? "sem item" : `${n} ${n === 1 ? "item" : "itens"}`}`,
    corpo: corpoUtilidade(tipo, n, vazio),
    botoes: botoesUtilidade(tipo, n),
    exemplos: [...ex.fixos.slice(0, fixosUtilidade(tipo, vazio)), ...ex.guardados.slice(0, n)],
    substitui: n === 0 ? antigos.simples : antigos.lista[Math.min(n, antigos.lista.length) - 1],
  });
  return [um(t.simples, 0), ...t.lista.map((nome, i) => um(nome, i + 1))];
}

const EXEMPLO_ENDERECO = "Av. Paulista, 1000 - Bela Vista, São Paulo";
const EXEMPLO_SUFIXO_ENDERECO = encodeURIComponent(EXEMPLO_ENDERECO);

/** Os modelos de Utilidade (`_v2`, decisão de 06/12): cada um diz qual antigo substitui. */
export const MODELOS_UTILIDADE: ModeloMeta[] = [
  ...modelosUtilDaChamada("lembrete"),
  ...modelosUtilDaChamada("resumo"),
  ...modelosUtilDaChamada("resumo", true),
  ...modelosUtilDaChamada("pendencia"),
  {
    nome: TEMPLATE_RECADO_UTIL,
    descricao: "Recado interno a outra pessoa do M4 · Utilidade",
    corpo: "*Recado interno · M4 Gestão Fitness*\n\n{{1}} deixou um recado de trabalho para você:\n\n{{2}}\n\nPara responder, responda esta mensagem.",
    botoes: [],
    exemplos: ["Gustavo", "mande o relatório de manutenção da semana."],
    substitui: TEMPLATE_RECADO,
  },
  {
    nome: TEMPLATE_CONVITE_UTIL,
    descricao: "Confirmação de reunião a quem é de fora · Utilidade",
    corpo: "*Confirmação de reunião*\n\n{{1}}, {{2}} (M4 Gestão Fitness) agendou uma reunião com você:\n{{3}}\n\nConfirme sua presença pelos botões abaixo.",
    botoes: ["Confirmo", "Não posso"],
    exemplos: ["Gabriella", "Gustavo", "quinta, 10/12, das 10h às 11h, online"],
    substitui: TEMPLATE_CONVITE,
  },
  {
    nome: TEMPLATE_CONVITE_APRESENTACAO,
    descricao: "Confirmação de reunião a quem é de fora, no 1º contato (com a apresentação do Matheus IV) · Utilidade",
    corpo: CORPO_CONVITE_APRESENTACAO,
    botoes: ["Confirmo", "Não posso"],
    exemplos: ["Gabriella", "Gustavo Medeiros", "quinta, 10/12, das 10h às 11h, em Padaria Rosa de Ouro — Av. Rio das Pedras, 387"],
  },
  // 07/12 — reescritos pelas regras de Utilidade (M4/referencia/meta-whatsapp-categorias-de-modelo.md).
  {
    nome: TEMPLATE_HORA_DE_SAIR_COMPROMISSO_V2,
    descricao: "Lembrete de compromisso, 1h30 antes · com lugar (rota no Maps e no Waze) · Utilidade",
    corpo: CORPO_HORA_DE_SAIR_COMPROMISSO_V2,
    botoes: [],
    links: [
      { texto: "Ver rota no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Ver rota no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Gustavo", "Consulta no veterinário", "11h", EXEMPLO_ENDERECO],
    substitui: TEMPLATE_HORA_DE_SAIR_COMPROMISSO,
  },
  {
    nome: TEMPLATE_HORA_DE_SAIR_V2,
    descricao: "Lembrete de reunião, 1h30 antes · ao dono que vai até o convidado (rota no Maps e no Waze) · Utilidade",
    corpo: CORPO_HORA_DE_SAIR_V2,
    botoes: [],
    links: [
      { texto: "Ver rota no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Ver rota no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Gustavo", "João Prado", "10h", EXEMPLO_ENDERECO],
    substitui: TEMPLATE_HORA_DE_SAIR,
  },
  {
    nome: TEMPLATE_COMO_CHEGAR_V2,
    descricao: "Compromisso marcado · logo depois de marcar com lugar (rota no Maps e no Waze) · Utilidade",
    corpo: CORPO_COMO_CHEGAR_V2,
    botoes: [],
    links: [
      { texto: "Ver rota no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Ver rota no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Gustavo", "Consulta no veterinário", "terça, 08/12, às 11h", EXEMPLO_ENDERECO],
    substitui: TEMPLATE_COMO_CHEGAR,
  },
  {
    nome: TEMPLATE_LEMBRETE_CONVIDADO_V2,
    descricao: "Lembrete de reunião a quem é de fora, 1h30 antes · presencial (rota no Maps e no Waze) · Utilidade",
    corpo: CORPO_LEMBRETE_CONVIDADO_V2,
    botoes: [],
    links: [
      { texto: "Ver rota no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Ver rota no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Gabriella", "Gustavo", "10h", EXEMPLO_ENDERECO],
    substitui: TEMPLATE_LEMBRETE_CONVIDADO,
  },
];

/** Onde cada antigo ainda é usado depois da troca (o resto do que ele fazia foi para o `_v2`). */
const AINDA_USADO: Record<string, string> = {
  // 08/12: os avisos sobre um compromisso foram para o `m4_lembrete_v2_1`, e o aviso das 9h para o `m4_pendencia_v2…`.
  [TEMPLATES_CHAMADA.lembrete.simples]: "aviso «modelos na Meta mudaram» e relatório de despesas",
  [TEMPLATE_RECADO]: "recados a quem é de fora e avisos de quem é de fora ao dono",
};

/** O antigo → o `_v2` que o substitui (o primeiro, se mais de um). */
export const SUBSTITUTO_DE: Record<string, string> = Object.fromEntries(
  [...MODELOS_UTILIDADE].reverse().map((m) => [m.substitui!, m.nome]),
);

function comSubstituto(m: ModeloMeta): ModeloMeta {
  const novo = SUBSTITUTO_DE[m.nome];
  if (!novo) return m;
  return { ...m, substituidoPor: novo, ...(AINDA_USADO[m.nome] ? { aindaUsadoEm: AINDA_USADO[m.nome] } : {}) };
}

/**
 * Qual modelo usar na transição: o novo (`_v2`) se está APROVADO na Meta; senão
 * o antigo, que segue aprovado como Marketing. `aprovados` vem do cache.
 */
export function escolherModelo(novo: string, antigo: string, aprovados: ReadonlySet<string> | null | undefined): string {
  return aprovados?.has(novo) ? novo : antigo;
}

/**
 * O cache dos modelos aprovados na Meta, para escolher novo × antigo SEM
 * consultar a Meta a cada envio. `carregar` lista os aprovados (a consulta
 * da Graph); vale `validadeMs` (30 min) se deu certo e `validadeFalhaMs`
 * (5 min) se falhou — na falha, conjunto vazio, ou seja, o antigo, que nunca
 * deixa de sair. `alimentar` aproveita uma consulta feita por outro motivo (a
 * vigia dos modelos). Puro: o relógio vem de fora.
 */
export function criarCacheAprovados(o: {
  carregar: () => Promise<Iterable<string>>;
  agora?: () => number;
  validadeMs?: number;
  validadeFalhaMs?: number;
}) {
  const agora = o.agora ?? (() => Date.now());
  const validade = o.validadeMs ?? 30 * 60_000;
  const validadeFalha = o.validadeFalhaMs ?? 5 * 60_000;
  let guardado: { ate: number; aprovados: ReadonlySet<string> } | null = null;
  let emCurso: Promise<ReadonlySet<string>> | null = null;
  return {
    async aprovados(): Promise<ReadonlySet<string>> {
      if (guardado && agora() < guardado.ate) return guardado.aprovados;
      if (emCurso) return emCurso;
      emCurso = (async () => {
        try {
          const lista = new Set(await o.carregar());
          guardado = { ate: agora() + validade, aprovados: lista };
        } catch (e) {
          console.warn("[assessor] modelos aprovados: a Meta não respondeu; vão os antigos", String(e));
          guardado = { ate: agora() + validadeFalha, aprovados: new Set() };
        }
        emCurso = null;
        return guardado.aprovados;
      })();
      return emCurso;
    },
    alimentar(aprovados: Iterable<string>) {
      guardado = { ate: agora() + validade, aprovados: new Set(aprovados) };
    },
  };
}

const MODELOS_ANTIGOS: ModeloMeta[] = [
  ...modelosDaChamada("lembrete"),
  ...modelosDaChamada("resumo"),
  ...modelosDaChamada("pendencia"),
  {
    nome: TEMPLATE_RECADO,
    descricao: "Recado a outra pessoa",
    corpo: "*Recado de {{1}}*\n\n{{2}}\n\n_Mensagem enviada pelo Matheus IV, assessor da M4 Gestão Fitness._",
    botoes: [],
    exemplos: ["Gustavo", "mande o relatório de manutenção da semana."],
  },
  {
    nome: TEMPLATE_NOTAS,
    descricao: "Anotações do Gemini (próximos passos)",
    corpo: "*Anotações da reunião · {{1}}*\n\n*Próximos passos:* {{2}}\n\n_Responda esta mensagem para eu anotar os seus e avisar os outros._",
    botoes: [],
    exemplos: ["Planejamento mensal", "Você: enviar o orçamento das esteiras; Eric: revisar o contrato"],
  },
  {
    nome: TEMPLATE_CONVITE,
    descricao: "Convite de reunião a quem é de fora",
    corpo: "*Convite de reunião*\n\nOlá, {{1}}! {{2}} convidou você para uma reunião: {{3}}.\n\n_Toque abaixo para responder._",
    botoes: ["Confirmo", "Não posso", "Não receber mais"],
    exemplos: ["Gabriella", "Gustavo", "domingo, 06/12, das 10h às 11h, online"],
  },
  {
    nome: TEMPLATE_LEMBRETE_CONVIDADO,
    descricao: "Aviso a quem é de fora, 1h30 antes · presencial (rota no Maps e no Waze)",
    corpo: CORPO_LEMBRETE_CONVIDADO,
    botoes: [],
    links: [
      { texto: "Abrir no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Abrir no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Gabriella", "Gustavo", "10h", EXEMPLO_ENDERECO],
  },
  {
    nome: TEMPLATE_LEMBRETE_CONVIDADO_ONLINE,
    descricao: "Aviso a quem é de fora, 30 min antes · online (entrar no Meet)",
    corpo: CORPO_LEMBRETE_CONVIDADO_ONLINE,
    botoes: [],
    links: [{ texto: "Entrar na reunião", base: URL_BASE_MEET, exemplo: "abc-defg-hij" }],
    exemplos: ["Gabriella", "Gustavo", "10h"],
  },
  {
    nome: TEMPLATE_LEMBRETE_VISITA,
    descricao: "Aviso a quem é de fora, 1 h antes · reunião no lugar dele (sem rota)",
    corpo: CORPO_LEMBRETE_VISITA,
    botoes: [],
    exemplos: ["João", "Gustavo", "10h", EXEMPLO_ENDERECO],
  },
  {
    nome: TEMPLATE_HORA_DE_SAIR,
    descricao: "Hora de sair, 1h30 antes · ao dono que vai até a reunião (rota no Maps e no Waze)",
    corpo: CORPO_HORA_DE_SAIR,
    botoes: [],
    links: [
      { texto: "Abrir no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Abrir no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["João Prado", "10h", EXEMPLO_ENDERECO],
  },
  {
    nome: TEMPLATE_COMO_CHEGAR,
    descricao: "Como chegar · ao marcar um compromisso com lugar (rota no Maps e no Waze)",
    corpo: CORPO_COMO_CHEGAR,
    botoes: [],
    links: [
      { texto: "Abrir no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Abrir no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Consulta no veterinário", "terça, 08/12, às 11h", EXEMPLO_ENDERECO],
  },
  {
    nome: TEMPLATE_HORA_DE_SAIR_COMPROMISSO,
    descricao: "Hora de sair, 1h30 antes · compromisso só seu, com lugar (rota no Maps e no Waze)",
    corpo: CORPO_HORA_DE_SAIR_COMPROMISSO,
    botoes: [],
    links: [
      { texto: "Abrir no Google Maps", base: URL_BASE_GOOGLE_MAPS, exemplo: EXEMPLO_SUFIXO_ENDERECO },
      { texto: "Abrir no Waze", base: URL_BASE_WAZE, exemplo: EXEMPLO_SUFIXO_ENDERECO },
    ],
    exemplos: ["Consulta no veterinário", "11h", EXEMPLO_ENDERECO],
  },
  {
    nome: TEMPLATE_REUNIAO_REMARCADA,
    descricao: "Reunião remarcada · a quem é de fora reconfirmar o horário novo",
    corpo: CORPO_REUNIAO_REMARCADA,
    botoes: ["Confirmo", "Não posso"],
    exemplos: ["João", "Gustavo", "sexta, 11/12, das 15h às 16h, presencial (Gustavo vai até você)"],
  },
];

/** A lista oficial: os antigos (os substituídos marcados) e, depois, os de Utilidade. */
export const MODELOS_META: ModeloMeta[] = [...MODELOS_ANTIGOS.map(comSubstituto), ...MODELOS_UTILIDADE];

/** O corpo do pedido à API da Meta (`POST /{waba}/message_templates`). */
export function paraApiMeta(m: ModeloMeta): Record<string, unknown> {
  const components: Record<string, unknown>[] = [
    { type: "BODY", text: m.corpo, example: { body_text: [m.exemplos] } },
  ];
  if (m.links?.length) {
    components.push({
      type: "BUTTONS",
      buttons: m.links.map((l) => ({ type: "URL", text: l.texto, url: `${l.base}{{1}}`, example: [`${l.base}${l.exemplo}`] })),
    });
  } else if (m.botoes.length) {
    components.push({ type: "BUTTONS", buttons: m.botoes.map((text) => ({ type: "QUICK_REPLY", text })) });
  }
  return { name: m.nome, language: "pt_BR", category: "UTILITY", components };
}

export type EstadoModelo = "aprovado" | "em_analise" | "recusado" | "pausado" | "desativado" | "nao_cadastrado" | "outro";

/** O estado da Meta em português (`status` do template). */
export function estadoDoModelo(status: string | null | undefined): EstadoModelo {
  switch ((status ?? "").toUpperCase()) {
    case "APPROVED":
      return "aprovado";
    case "PENDING":
    case "IN_APPEAL":
      return "em_analise";
    case "REJECTED":
      return "recusado";
    case "PAUSED":
      return "pausado";
    case "DISABLED":
      return "desativado";
    case "":
      return "nao_cadastrado";
    default:
      return "outro";
  }
}

export const ROTULO_ESTADO: Record<EstadoModelo, string> = {
  aprovado: "Aprovado",
  em_analise: "Em análise",
  recusado: "Recusado",
  pausado: "Pausado",
  desativado: "Desativado",
  nao_cadastrado: "Não cadastrado",
  outro: "Outro",
};

/** A categoria da Meta em português. Utilidade é a esperada: Marketing custa ~9× mais por envio. */
export function rotuloCategoria(categoria: string | null | undefined): string | null {
  switch ((categoria ?? "").toUpperCase()) {
    case "UTILITY":
      return "Utilidade";
    case "MARKETING":
      return "Marketing";
    case "AUTHENTICATION":
      return "Autenticação";
    case "":
      return null;
    default:
      return categoria ?? null;
  }
}

export function eMarketing(categoria: string | null | undefined): boolean {
  return (categoria ?? "").toUpperCase() === "MARKETING";
}

export type EstadoNaMeta = { nome: string; status: string | null; categoria: string | null };

/**
 * O retrato dos modelos da lista oficial na Meta, para o aviso ao dono:
 * a `assinatura` muda só quando o estado ou a categoria de algum muda (é a
 * chave do aviso — o mesmo retrato nunca é avisado duas vezes).
 */
export function retratoDosModelos(lista: EstadoNaMeta[]): { assinatura: string; texto: string } {
  const linhas = [...lista].sort((a, b) => a.nome.localeCompare(b.nome));
  const base = linhas.map((m) => `${m.nome}:${estadoDoModelo(m.status)}:${(m.categoria ?? "").toUpperCase()}`).join("|");
  let h = 5381;
  for (let i = 0; i < base.length; i++) h = ((h * 33) ^ base.charCodeAt(i)) >>> 0;
  const assinatura = `${linhas.length}-${h.toString(36)}`;

  const ok: string[] = [];
  const marketing: string[] = [];
  const analise: string[] = [];
  const parados: string[] = [];
  const faltam: string[] = [];
  for (const m of linhas) {
    const e = estadoDoModelo(m.status);
    if (eMarketing(m.categoria)) marketing.push(`${m.nome}${e === "aprovado" ? "" : ` (${ROTULO_ESTADO[e].toLowerCase()})`}`);
    else if (e === "aprovado") ok.push(m.nome);
    else if (e === "em_analise") analise.push(m.nome);
    else if (e === "nao_cadastrado") faltam.push(m.nome);
    else parados.push(`${m.nome} (${ROTULO_ESTADO[e].toLowerCase()})`);
  }
  const partes = ["*Modelos do Matheus IV na Meta* — houve mudança:"];
  partes.push(`✅ Aprovados como Utilidade: ${ok.length} de ${linhas.length}`);
  if (marketing.length) partes.push(`⚠️ Como Marketing (envio ~9× mais caro): ${marketing.join(", ")}`);
  if (analise.length) partes.push(`⏳ Em análise: ${analise.join(", ")}`);
  if (parados.length) partes.push(`❌ ${parados.join(", ")}`);
  if (faltam.length) partes.push(`Não cadastrados: ${faltam.join(", ")}`);
  partes.push("_Detalhes no painel do Matheus IV, em «Modelos de mensagem na Meta»._");
  return { assinatura, texto: partes.join("\n") };
}
