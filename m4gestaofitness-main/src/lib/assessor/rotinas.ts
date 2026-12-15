// Os avisos que o Matheus IV manda por conta própria, a cada 5 min pelo cron:
// lembretes de compromisso (pela regra de cada pessoa, ou pelo lembrete
// escolhido), pendências (na hora marcada, ou às 9h para quem não recebe o
// resumo do dia), recados agendados para outras pessoas, e os resumos do dia,
// da noite e da semana — com a agenda E as pendências.
//
// Cada aviso tem uma CHAVE única em `assessor_avisos`, reivindicada antes do
// envio: duas execuções do cron nunca mandam o mesmo aviso, e remarcar muda a
// chave do lembrete (o início entra nela), então o horário novo ganha aviso novo.
//
// Lembrete, resumo e pendência seguem o esqueleto de `chamadas.ts` (05/12):
// dentro da janela de 24 h vai a versão COMPLETA; fora dela, o template é uma
// CHAMADA — o essencial + o que está guardado —, e o botão «Ver…» devolve a
// completa, guardada em `assessor_avisos.completo`.

import { regraDaPessoa } from "./ferramentas";
import { JANELA_WHATSAPP_MS, VALIDADE_PROPOSTA_MS, type Envio, type ExtraDoAviso } from "./nucleo";
import { candidatosNoM4, perguntaDaConciliacao, propostaDeConciliar, resumoDaConciliacao } from "./contatos";
import { TEMPLATE_LEMBRETE, TEMPLATE_NOTAS, TEMPLATE_RECADO, TEMPLATE_RECADO_UTIL, TEMPLATES_CHAMADA_UTIL } from "./constantes";
import { ANTECEDENCIA_SAIDA_MIN, rotaPara } from "./deslocamento";
import { mesAnterior, nomeMes, reais, textoRelatorioGastos, type ResumoGastos } from "./despesas";
import {
  botoesDaCompleta,
  chamadaLembrete,
  chamadaPendencia,
  chamadaPendenciasDoDia,
  chamadaResumoDia,
  chamadaResumoSemana,
  payloadDoBotao,
  templateAntigo,
  templateDaChamada,
  type Chamada,
  type ItemAgenda,
  corpoUtilidade,
  localCurto,
  preencher,
} from "./chamadas";
import { mensagemDaNota, passosEmLinha, proximosPassos, tituloDaNota, type NotaPronta } from "./notas";
import {
  A_CONFIRMAR,
  avisoDeRespostaPorEmail,
  avisoSemResposta,
  ANTECEDENCIA_ONLINE_MS,
  antecedenciaDoAviso,
  lembreteDoConvidado,
  avisoSemEndereco,
  horaDeSair,
  horaDeSairDoCompromisso,
  reuniaoEmFrase,
  textoCurtoDoAviso,
  textoDoLinkDaReuniao,
  type Convite,
  type Externo,
} from "./externos";
import { atrasada, ficouPara, pendenciasDaSemana, pendenciasDoDia } from "./tarefas";
import { variantesTelefone } from "./meta";
import { primeiroNome } from "./voz";
import {
  descreverIntervalo,
  descreverMinutos,
  diaCurto,
  diaDaSemanaIso,
  horaFalada,
  instanteDeLocal,
  localDeInstante,
  proximaOcorrencia,
  somarDias,
} from "./tempo";
import type {
  AgendaDaPessoa,
  CompromissoAssessor,
  ConfigAssessor,
  EventoAgenda,
  Pendencia,
  PessoaM4,
  Preferencias,
  Proposta,
  RecadoAgendado,
  Remetente,
  Tarefa,
} from "./tipos";
import { podeContatosDeFora, recebeAvisosDoSistema } from "./tipos";
import { escolherModelo, retratoDosModelos, type EstadoNaMeta } from "./modelos";
import { avisosDeRenovacao, type ConvencaoResumo } from "@/lib/folha/convencaoRenovacao";

export type { RecadoAgendado } from "./tipos";

export type TipoAviso =
  | "lembrete"
  | "resumo_dia"
  | "resumo_noite"
  | "resumo_semana"
  | "tarefa"
  | "recado"
  | "notas"
  | "convite"
  | "externo"
  | "conciliacao"
  | "gastos_mes";
export type ResultadoAviso = "enviado" | "falhou" | "numero_inativo";

/** O recado como o destinatário lê, em texto livre: «Olá, Eric! Gustavo pediu para avisar: …». */
export function textoDoRecado(deNome: string, texto: string, paraNome?: string | null): string {
  const ola = paraNome ? `Olá, ${primeiroNome(paraNome)}! ` : "";
  return `${ola}${deNome} pediu para avisar: ${texto}`;
}

/** Variável de template não aceita quebra de linha, tab nem 4+ espaços seguidos. */
export function umaLinha(texto: string): string {
  return texto.replace(/\s*\n\s*/g, " · ").replace(/\s{2,}/g, " ").trim();
}

export type PessoaRotina = Remetente & {
  /** Para onde mandar: o `wa_id` da última mensagem, ou o telefone cadastrado. */
  para: string;
  preferencias: Preferencias;
  /** A última mensagem que a pessoa mandou — decide texto livre ou template. */
  ultimaEntrada: Date | null;
  /**
   * Com qual agenda esta pessoa trabalha: a própria (se conectou) ou a do M4.
   * `null` = nenhuma conectada — sem lembrete de agenda nem resumo.
   */
  agenda: AgendaDaPessoa | null;
};

export interface DepsRotinas {
  agora(): Date;
  config(): Promise<ConfigAssessor>;
  /** Os números ATIVOS, com preferências. */
  pessoas(): Promise<PessoaRotina[]>;
  /** Compromissos não cancelados do assessor que começam no intervalo. */
  compromissos(de: Date, ate: Date): Promise<CompromissoAssessor[]>;
  /** Os eventos de uma agenda: `conta` = o telefone de quem conectou a própria, ou `null` = a do M4. */
  eventos(conta: string | null, calendarId: string, de: Date, ate: Date): Promise<EventoAgenda[]>;
  /** Lembrete escolhido para eventos criados direto no Google: id → minutos (`null` = regra). */
  lembretesGoogle(calendarId: string): Promise<Map<string, number[] | null>>;
  /** `false` = esse aviso já foi (ou outra execução chegou antes). */
  reivindicar(telefone: string, tipo: TipoAviso, chave: string): Promise<boolean>;
  concluir(telefone: string, tipo: TipoAviso, chave: string, resultado: ResultadoAviso, erro?: string): Promise<void>;
  enviarTexto(para: string, texto: string): Promise<Envio>;
  enviarTemplate(para: string, nome: string, params: string[]): Promise<Envio>;
  /** Modelo com botões de link (o «Hora de sair», 07/12). Opcional: sem ele, vai o lembrete antigo. */
  enviarTemplateComLinks?(para: string, nome: string, params: string[], sufixos: string[], reserva?: { nome: string; params: string[] }): Promise<Envio>;
  /** Template com respostas rápidas: `payloads[i]` vai no botão i, na ordem do template aprovado. */
  enviarTemplateBotoes(para: string, nome: string, params: string[], payloads: string[]): Promise<Envio>;
  /** Mensagem com até 3 botões (só dentro da janela). */
  enviarBotoes(para: string, corpo: string, botoes: { id: string; titulo: string }[]): Promise<Envio>;
  /** Texto com um botão que abre um link (só dentro da janela). */
  enviarLink(para: string, corpo: string, rotulo: string, url: string): Promise<Envio>;
  /** O pino do mapa de um endereço (só dentro da janela); sem achar o lugar, não manda nada. */
  enviarLocal(para: string, endereco: string, nome: string): Promise<Envio>;
  /**
   * Guarda a versão completa do aviso já reivindicado (o «Ver…» da chamada a
   * devolve). Devolve o id do aviso, ou `null` se não conseguiu.
   */
  guardarCompleta(telefone: string, tipo: TipoAviso, chave: string, completo: string): Promise<string | null>;
  registrarSaida(telefone: string, texto: string, envio: Envio): Promise<void>;
  /** Todas as pendências abertas, de todas as pessoas. */
  tarefasAbertas(): Promise<Tarefa[]>;
  /** A recorrente cujo dia passou anda para a próxima ocorrência. */
  moverTarefa(id: string, data: string): Promise<void>;
  /** Recados agendados cuja hora chegou. */
  recadosDevidos(agora: Date): Promise<RecadoAgendado[]>;
  /**
   * Para onde mandar o recado a este telefone, e se a janela de 24 h está
   * aberta — vale para quem não fala com o Matheus IV (o cadastro do M4). `null` =
   * não é mais contato.
   */
  destinoRecado(telefone: string): Promise<{ para: string; janelaAberta: boolean; nome: string | null } | null>;
  /**
   * As anotações do Gemini já geradas das reuniões que terminaram desde
   * `desde`. `null` = a conta não deu a permissão (ou a API do Meet não está
   * ligada): não há aviso de anotação, e isso não é erro.
   */
  notasProntas(conta: string | null, desde: Date): Promise<NotaPronta[] | null>;
  /** O nome e o texto do documento das anotações. */
  textoDaNota(conta: string | null, documento: string): Promise<{ nome: string; texto: string }>;
  /** O evento do Google de um compromisso do assessor (na conta em que foi criado), ou `null`. */
  eventoDoCompromisso(c: CompromissoAssessor): Promise<EventoAgenda | null>;
  /** Os compromissos com convidados por e-mail que começam no intervalo (A). */
  compromissosComConvidados(de: Date, ate: Date): Promise<CompromissoAssessor[]>;
  /** Os convites pelo WhatsApp ainda abertos cuja reunião começa no intervalo (B). */
  convitesAbertos(de: Date, ate: Date): Promise<{ convite: Convite; externo: Externo; compromisso: CompromissoAssessor }[]>;
  marcarConvite(id: string, campos: { linkEnviadoEm?: Date; cobradoEm?: Date }): Promise<void>;
  /** Para quem é de fora: texto livre na janela de 24 h; fora dela, o template de recado. */
  enviarAoExterno(e: Externo, deNome: string, texto: string, livre?: string, extra?: ExtraDoAviso): Promise<Envio>;
  /** Depois de sair: a próxima vez (recorrente), ou `null` = concluído. */
  avancarRecado(id: string, proximaEm: Date | null): Promise<void>;
  /** Os contatos de fora de TODAS as pessoas que ainda estão na lista (nem esquecidos, nem juntados ao M4). */
  externosAtivos(): Promise<Externo[]>;
  /**
   * Os modelos da lista oficial como estão na Meta (estado + categoria).
   * Opcional: sem WABA/token, ou nos testes, a vigia não roda. `null` = sem WABA.
   */
  modelosNaMeta?(): Promise<EstadoNaMeta[] | null>;
  /**
   * Os modelos APROVADOS na Meta agora, de um cache (nunca uma consulta por
   * envio): decide se a chamada sai pelo `_v2` (Utilidade) ou pelo antigo.
   * Ausente (testes antigos) = sempre o antigo.
   */
  modelosAprovados?(): Promise<ReadonlySet<string>>;
  /** O cadastro do M4: os perfis aprovados e a lista do Matheus IV. */
  pessoasDoM4(): Promise<PessoaM4[]>;
  pendenciaAguardando(telefone: string, agora: Date): Promise<Pendencia | null>;
  registrarProposta(telefone: string, proposta: Proposta, resumo: string, expiraEm: Date): Promise<void>;
  descartarProposta(telefone: string): Promise<boolean>;
  /** O relatório de gastos do dia 1 (ausente = sem gastos neste ambiente). */
  gastos?: DepsGastosRotina;
  /** As convenções coletivas da plataforma, para o aviso de renovação ao dono (ausente = não avisa). */
  convencoes?(): Promise<ConvencaoResumo[]>;
}

export interface DepsGastosRotina {
  /** Quem tem gasto anotado no mês. */
  telefones(mes: string): Promise<string[]>;
  /** O resumo do mês e o do anterior (`null` = sem gasto lá), para a comparação. */
  resumos(telefone: string, mes: string): Promise<{ atual: ResumoGastos; anterior: ResumoGastos | null }>;
  /** Planilha + gráfico pelo WhatsApp (só dentro da janela de 24 h); registra as saídas. */
  enviarRelatorio(p: PessoaRotina, mes: string): Promise<Envio>;
}

type Conta = { enviado: number; falhou: number };

export type ContagemRotinas = {
  lembretes: Conta;
  tarefas: Conta;
  recados: Conta;
  resumos: Conta;
  notas: Conta;
  /** B: o link 30 min antes e o «ainda não confirmou»; A: a resposta do convidado por e-mail. */
  externos: Conta;
  respostas: Conta;
  /** A pergunta «posso juntar?», quando um contato de fora tem o telefone ou o e-mail de alguém do M4. */
  conciliacoes: Conta;
  /** O aviso ao dono quando a Meta muda o estado ou a categoria de algum modelo. */
  modelos: Conta;
  /** O relatório de gastos do mês anterior, no dia 1. */
  gastos: Conta;
  /** Convenção coletiva vencendo ou na data-base: um aviso ao dono por convenção e por motivo. */
  convencoes: Conta;
};

const HORIZONTE_LEMBRETE_MS = 7 * 24 * 3_600_000 + 60 * 60_000;
/** O resumo sai na primeira execução depois do horário; até 1 h depois ainda sai (cron fora do ar). */
const JANELA_RESUMO_MIN = 60;

function janelaAberta(p: PessoaRotina, agora: Date): boolean {
  return p.ultimaEntrada != null && agora.getTime() - p.ultimaEntrada.getTime() < JANELA_WHATSAPP_MS;
}

async function mandar(
  deps: DepsRotinas,
  p: PessoaRotina,
  agora: Date,
  texto: string,
  template: { nome: string; params: string[] },
): Promise<Envio> {
  const envio = janelaAberta(p, agora)
    ? await deps.enviarTexto(p.para, texto)
    : await deps.enviarTemplate(p.para, template.nome, template.params);
  await deps.registrarSaida(p.telefone, texto, envio);
  return envio;
}

/**
 * Aviso sobre um compromisso (08/12: saía no `m4_lembrete_compromisso`, que a
 * Meta pôs como Marketing). Fora da janela vai o «Lembrete de compromisso»
 * (`m4_lembrete_v2_1`, Utilidade) com o aviso em «Sobre este compromisso» e
 * «Ver detalhes» devolvendo o texto inteiro. Sem ele aprovado, sem onde guardar
 * o texto, ou se falhar: o antigo, como antes. Na janela, o texto, como antes.
 */
/** Título, hora e dia de um compromisso, para o «Lembrete de compromisso». */
function sobre(c: { titulo: string; inicio: Date }): { titulo: string; hora: string; quando: string } {
  const local = localDeInstante(c.inicio);
  return { titulo: c.titulo, hora: horaFalada(local.slice(11, 16)), quando: diaCurto(local.slice(0, 10)) };
}

async function mandarSobreCompromisso(
  deps: DepsRotinas,
  p: PessoaRotina,
  agora: Date,
  texto: string,
  aviso: { tipo: TipoAviso; chave: string },
  u: { titulo: string; hora: string; quando: string; item: string },
  antigo: { nome: string; params: string[] },
): Promise<Envio> {
  if (!janelaAberta(p, agora)) {
    const nome = TEMPLATES_CHAMADA_UTIL.lembrete.lista[0];
    const aprovados = deps.modelosAprovados ? await deps.modelosAprovados().catch(() => null) : null;
    const avisoId = aprovados?.has(nome) ? await deps.guardarCompleta(p.telefone, aviso.tipo, aviso.chave, texto).catch(() => null) : null;
    if (avisoId) {
      const titulo = u.titulo.startsWith(A_CONFIRMAR) ? u.titulo.slice(A_CONFIRMAR.length) : u.titulo;
      const params = [titulo, u.hora, u.quando, u.item].map((x) => umaLinha(x).slice(0, 200));
      const envio = await deps.enviarTemplateBotoes(p.para, nome, params, [`ver:${avisoId}`]);
      if (envio.ok) {
        await deps.registrarSaida(p.telefone, preencher(corpoUtilidade("lembrete", 1), params), envio);
        return envio;
      }
      console.warn("[assessor] modelo de Utilidade falhou; vai o antigo", { modelo: nome, erro: envio.erro });
    }
  }
  return mandar(deps, p, agora, texto, antigo);
}

/**
 * A rota com os dois botões (Maps e Waze), 07/12: o modelo vai SEMPRE, dentro ou
 * fora das 24 h (numa mensagem comum só cabe um botão de link). Sem o modelo
 * (ainda não aprovado): na janela, o texto com o link curto e o pino; fora, o
 * lembrete de sempre, com o lugar.
 */
async function mandarRota(
  deps: DepsRotinas,
  p: PessoaRotina,
  agora: Date,
  m: { nome: string; params: string[]; sufixos: string[]; texto: string; textoComLinks?: string; reserva?: { nome: string; params: string[] } },
  c: { titulo: string; local: string | null },
  hora: string,
  aviso: { tipo: TipoAviso; chave: string },
): Promise<Envio> {
  const local = c.local ?? "";
  let envio: Envio = deps.enviarTemplateComLinks
    ? await deps.enviarTemplateComLinks(p.para, m.nome, m.params, m.sufixos, m.reserva).catch((): Envio => ({ ok: false, erro: "modelo falhou" }))
    : { ok: false, erro: "sem modelo com links" };
  if (envio.ok) {
    await deps.registrarSaida(p.telefone, m.texto, envio);
    return envio;
  }
  if (janelaAberta(p, agora)) {
    const texto = m.textoComLinks ?? m.texto;
    envio = await deps.enviarTexto(p.para, texto);
    await deps.registrarSaida(p.telefone, texto, envio);
    if (envio.ok && local) {
      const pino = await deps.enviarLocal(p.para, local, c.titulo).catch(() => null);
      if (pino?.ok) await deps.registrarSaida(p.telefone, `📍 ${local}`, pino);
    }
    return envio;
  }
  return mandarSobreCompromisso(deps, p, agora, m.textoComLinks ?? m.texto, aviso, { titulo: c.titulo, hora, quando: "hoje", item: `Local: ${localCurto(local)}` }, {
    nome: TEMPLATE_LEMBRETE,
    params: [`hora de sair, às ${hora}`, umaLinha(`${c.titulo}, ${local}`)],
  });
}

/**
 * Manda um aviso no esqueleto das chamadas: na janela, a completa (com os
 * botões dela); fora, o template da chamada. A completa fica guardada no aviso
 * (`tipo` + `chave`, já reivindicado) para o botão «Ver…»; sem onde guardar,
 * sai a chamada simples — nunca um botão que não leva a nada.
 */
async function mandarChamada(
  deps: DepsRotinas,
  p: PessoaRotina,
  agora: Date,
  tipo: TipoAviso,
  chave: string,
  c: Chamada,
  ola?: string,
): Promise<Envio> {
  if (janelaAberta(p, agora)) {
    const texto = ola ? `${ola}\n${c.completa}` : c.completa;
    const botoes = botoesDaCompleta(c);
    const comLink = !botoes.length && c.acao && texto.length <= 1024;
    let envio = botoes.length
      ? await deps.enviarBotoes(p.para, texto, botoes)
      : comLink
        ? await deps.enviarLink(p.para, texto, c.acao!.rotulo, c.acao!.url)
        : await deps.enviarTexto(p.para, texto);
    if ((botoes.length || comLink) && !envio.ok) envio = await deps.enviarTexto(p.para, texto);
    await deps.registrarSaida(p.telefone, texto, envio);
    // Presencial: o pino logo depois — tocar abre no Maps, Google Maps ou Waze. Falhar não muda o aviso.
    if (envio.ok && c.endereco) {
      const pino = await deps.enviarLocal(p.para, c.endereco, c.essencial).catch(() => null);
      if (pino?.ok) await deps.registrarSaida(p.telefone, `📍 ${c.endereco}`, pino);
    }
    return envio;
  }
  // Utilidade (`_v2`) se já aprovado na Meta; senão o antigo. Falha ao ler o cache = o antigo.
  const aprovados = deps.modelosAprovados ? await deps.modelosAprovados().catch(() => null) : null;
  let enviada = c;
  let t = templateDaChamada(c, aprovados);
  let avisoId: string | null = null;
  if (t.botoes.includes("ver")) {
    avisoId = await deps.guardarCompleta(p.telefone, tipo, chave, c.completa).catch(() => null);
    if (!avisoId) {
      enviada = { ...c, guardados: [], utilidade: c.utilidade && { ...c.utilidade, guardados: [] } };
      t = templateDaChamada(enviada, aprovados);
    }
  }
  const enviarT = (x: typeof t) => {
    const payloads = x.botoes.map((b) => payloadDoBotao(b, c, avisoId));
    return payloads.length
      ? deps.enviarTemplateBotoes(p.para, x.nome, x.params, payloads)
      : deps.enviarTemplate(p.para, x.nome, x.params);
  };
  let envio = await enviarT(t);
  // O `_v2` aprovado e o envio falhou (pausado depois do cache, por exemplo): vai o antigo, que segue aprovado.
  let antigo = templateAntigo(enviada);
  if (!envio.ok && t.nome !== antigo.nome) {
    console.warn("[assessor] modelo de Utilidade falhou; vai o antigo", { modelo: t.nome, erro: envio.erro });
    // O antigo pode ter lista onde o `_v2` não tinha (o «mais N compromissos» do resumo): o «Ver…» precisa da completa guardada.
    if (antigo.botoes.includes("ver") && !avisoId) {
      avisoId = await deps.guardarCompleta(p.telefone, tipo, chave, c.completa).catch(() => null);
      if (!avisoId) antigo = templateAntigo({ ...enviada, guardados: [] });
    }
    t = antigo;
    envio = await enviarT(t);
  }
  await deps.registrarSaida(p.telefone, t.texto, envio);
  return envio;
}

/**
 * O recado agendado (interno) fora da janela: `m4_recado_v2` (Utilidade) se
 * aprovado na Meta, senão — ou se ele falhar — o `m4_recado`. Mesmas variáveis.
 */
async function enviarRecadoInterno(deps: DepsRotinas, para: string, deNome: string, texto: string): Promise<Envio> {
  const aprovados = deps.modelosAprovados ? await deps.modelosAprovados().catch(() => null) : null;
  const params = [deNome, umaLinha(texto)];
  const nome = escolherModelo(TEMPLATE_RECADO_UTIL, TEMPLATE_RECADO, aprovados);
  const envio = await deps.enviarTemplate(para, nome, params);
  if (envio.ok || nome === TEMPLATE_RECADO) return envio;
  console.warn("[assessor] modelo de Utilidade falhou; vai o antigo", { modelo: nome, erro: envio.erro });
  return deps.enviarTemplate(para, TEMPLATE_RECADO, params);
}

/** "em 58 min", "em 2 h", "em 1 dia". */
export function descreverFalta(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m >= 1440) return `em ${descreverMinutos(Math.round(m / 1440) * 1440)}`;
  if (m >= 120) return `em ${descreverMinutos(Math.round(m / 60) * 60)}`;
  return `em ${m} min`;
}

// ── Lembretes ──────────────────────────────────────────────────────────────

type Alvo = {
  pessoa: PessoaRotina;
  calendarId: string;
  eventoId: string;
  titulo: string;
  inicio: Date;
  fim: Date;
  minutos: number[];
  criadoEm: Date | null;
  /** O evento do Google (link, local, convidados), quando já se tem. */
  evento?: EventoAgenda | null;
  /** O compromisso do assessor: o evento se busca só na hora de avisar. */
  compromisso?: CompromissoAssessor;
};

/**
 * Qual aviso sai agora, se algum: entre as antecedências cujo momento já
 * chegou, a MENOR (a mais perto do início). Lembrete cujo momento é anterior à
 * criação do compromisso não sai — quem marcou às 14:50 a reunião das 15:00
 * não precisa do aviso de «1 h antes». Compromisso que já começou não tem aviso.
 */
export function avisoDevido(alvo: Pick<Alvo, "inicio" | "minutos" | "criadoEm">, agora: Date): number | null {
  if (alvo.inicio.getTime() <= agora.getTime()) return null;
  const devidos = alvo.minutos.filter((m) => {
    const momento = alvo.inicio.getTime() - m * 60_000;
    return momento <= agora.getTime() && (alvo.criadoEm == null || momento >= alvo.criadoEm.getTime() - 60_000);
  });
  return devidos.length ? Math.min(...devidos) : null;
}

/** «em 30 min» (hoje), «amanhã», «segunda, 12/10». */
export function quandoDoLembrete(a: Pick<Alvo, "inicio">, agora: Date): string {
  const ini = localDeInstante(a.inicio).slice(0, 10);
  const hoje = localDeInstante(agora).slice(0, 10);
  if (ini === hoje) return descreverFalta(a.inicio.getTime() - agora.getTime());
  return ini === somarDias(hoje, 1) ? "amanhã" : diaCurto(ini);
}

/** «15h–16h» no mesmo dia; o intervalo por extenso quando atravessa a noite. */
export function faixaDoLembrete(a: Pick<Alvo, "inicio" | "fim">): string {
  const ini = localDeInstante(a.inicio);
  const fim = localDeInstante(a.fim);
  return ini.slice(0, 10) === fim.slice(0, 10)
    ? `${horaFalada(ini.slice(11))}–${horaFalada(fim.slice(11))}`
    : descreverIntervalo(ini, fim);
}

/**
 * «Gustavo, em 30 min: *Reunião com contador*, das 15h às 16h.» — no mesmo dia;
 * «Gustavo, amanhã: …» e «Gustavo, segunda, 12/10: …» quando é mais longe.
 * (A frase antiga, de antes das chamadas; fica para quem ainda a cita.)
 */
export function textoDoLembrete(a: Pick<Alvo, "pessoa" | "titulo" | "inicio" | "fim">, agora: Date): string {
  const ini = localDeInstante(a.inicio);
  const fim = localDeInstante(a.fim);
  const hoje = localDeInstante(agora).slice(0, 10);
  const horas = ini.slice(0, 10) === fim.slice(0, 10)
    ? `das ${horaFalada(ini.slice(11))} às ${horaFalada(fim.slice(11))}`
    : descreverIntervalo(ini, fim);
  const quando =
    ini.slice(0, 10) === hoje
      ? descreverFalta(a.inicio.getTime() - agora.getTime())
      : ini.slice(0, 10) === somarDias(hoje, 1)
        ? "amanhã"
        : diaCurto(ini);
  return `${primeiroNome(a.pessoa.nome)}, ${quando}: *${a.titulo}*, ${horas}.`;
}

async function lembretes(deps: DepsRotinas, agora: Date, cfg: ConfigAssessor, pessoas: PessoaRotina[], todas: Tarefa[] = []) {
  const conta = { enviado: 0, falhou: 0 };
  const porTelefone = new Map(pessoas.map((p) => [p.telefone, p]));
  const ate = new Date(agora.getTime() + HORIZONTE_LEMBRETE_MS);
  const alvos: Alvo[] = [];

  // 1) O que o assessor marcou: o aviso vai para quem marcou.
  const compromissos = await deps.compromissos(new Date(agora.getTime() - 60 * 60_000), ate);
  const doAssessor = new Set(compromissos.map((c) => c.googleEventId));
  for (const c of compromissos) {
    const p = porTelefone.get(c.criadoPorTelefone);
    if (!p) continue; // número desativado: sem aviso
    alvos.push({
      pessoa: p,
      calendarId: c.calendarId,
      eventoId: c.googleEventId,
      titulo: c.titulo,
      inicio: c.inicio,
      fim: c.fim,
      minutos: c.lembretesMinutos ?? regraDaPessoa(p.preferencias, cfg),
      criadoEm: c.criadoEm,
      compromisso: c,
    });
  }

  // 2) O resto da agenda de cada um que a vê inteira e pediu — o dono na do M4, cada
  //    pessoa na própria (eventos de dia inteiro não têm hora para avisar).
  // «Hora de sair» nos eventos com endereço (0174) também lê a agenda: mesmo laço, alvo à parte.
  const querem = pessoas.filter((p) => p.agenda?.visaoCompleta && (p.preferencias.lembrarAgendaToda || p.preferencias.horaDeSairAgendaToda));
  const saidasDaAgenda: { pessoa: PessoaRotina; calendarId: string; evento: EventoAgenda; inicio: Date }[] = [];
  for (const [, grupo] of porAgenda(querem)) {
    const ag = grupo[0].agenda!;
    let eventos: EventoAgenda[] = [];
    let escolhidos = new Map<string, number[] | null>();
    try {
      [eventos, escolhidos] = await Promise.all([
        deps.eventos(ag.conta, ag.calendarId, agora, ate),
        deps.lembretesGoogle(ag.calendarId),
      ]);
    } catch (e) {
      // Sem esta agenda do Google, os lembretes do que o assessor marcou continuam saindo.
      console.error("[assessor] rotina sem uma agenda do Google", String(e));
    }
    for (const e of eventos) {
      if (e.diaInteiro || doAssessor.has(e.id)) continue;
      const inicio = instanteDeLocal(e.inicio);
      const fim = instanteDeLocal(e.fim);
      if (!inicio || !fim) continue;
      const falta = inicio.getTime() - agora.getTime();
      if (e.local?.trim() && !e.link && falta > 0 && falta <= ANTECEDENCIA_SAIDA_MIN * 60_000) {
        for (const p of grupo) if (p.preferencias.horaDeSairAgendaToda) saidasDaAgenda.push({ pessoa: p, calendarId: ag.calendarId, evento: e, inicio });
      }
      for (const p of grupo) {
        if (!p.preferencias.lembrarAgendaToda) continue;
        alvos.push({
          pessoa: p,
          calendarId: ag.calendarId,
          eventoId: e.id,
          titulo: e.titulo ?? "(sem título)",
          inicio,
          fim,
          minutos: escolhidos.get(e.id) ?? regraDaPessoa(p.preferencias, cfg),
          criadoEm: e.criadoEm,
          evento: e,
        });
      }
    }
  }

  for (const a of alvos) {
    const m = avisoDevido(a, agora);
    if (m == null) continue;
    const chave = `${a.calendarId}|${a.eventoId}|${a.inicio.toISOString()}|${m}`;
    if (!(await deps.reivindicar(a.pessoa.telefone, "lembrete", chave))) continue;
    let evento = a.evento ?? null;
    if (!evento && a.compromisso) {
      // Sem o evento (Google fora do ar), o lembrete sai mesmo assim — só sem o que estaria guardado.
      evento = await deps.eventoDoCompromisso(a.compromisso).catch(() => null);
    }
    const meus = new Set(variantesTelefone(a.pessoa.telefone));
    const pendencias = todas.filter((t) => meus.has(t.telefone) && t.reuniao?.eventoId === a.eventoId);
    const c = chamadaLembrete({
      quando: quandoDoLembrete(a, agora),
      faixa: faixaDoLembrete(a),
      hora: horaFalada(localDeInstante(a.inicio).slice(11, 16)),
      titulo: a.titulo,
      evento,
      pendencias,
    });
    const envio = await mandarChamada(deps, a.pessoa, agora, "lembrete", chave, c);
    await deps.concluir(a.pessoa.telefone, "lembrete", chave, envio.ok ? "enviado" : "falhou", envio.erro);
    conta[envio.ok ? "enviado" : "falhou"]++;
  }

  // 2b) «Hora de sair» nos eventos com endereço criados direto no Google/iPhone (0174, quem ligou).
  for (const s of saidasDaAgenda) {
    const chave = `saida|${s.calendarId}|${s.evento.id}|${s.inicio.toISOString()}`;
    if (!(await deps.reivindicar(s.pessoa.telefone, "lembrete", chave))) continue;
    const titulo = s.evento.titulo ?? "Seu compromisso";
    const local = s.evento.local!.trim();
    const hora = horaFalada(localDeInstante(s.inicio).slice(11, 16));
    const envio = await mandarRota(deps, s.pessoa, agora, horaDeSairDoCompromisso(s.pessoa.nome, titulo, hora, local), { titulo, local }, hora, { tipo: "lembrete", chave });
    await deps.concluir(s.pessoa.telefone, "lembrete", chave, envio.ok ? "enviado" : "falhou", envio.erro);
    conta[envio.ok ? "enviado" : "falhou"]++;
  }

  // 3) «Hora de sair» (07/12): compromisso que o Matheus IV marcou, com lugar, 1h30 antes, a quem marcou.
  //    Reunião com alguém de fora fica com as regras dela (quem vai até quem, em `externos`); online, nada.
  const comConvite = new Set(
    (await deps.convitesAbertos(agora, new Date(agora.getTime() + 2 * ANTECEDENCIA_SAIDA_MIN * 60_000)).catch(() => [])).map((x) => x.compromisso.id),
  );
  // «Quem vai até lá?» (0173): `rotaTelefones` diz quem recebe; sem a pergunta, só quem marcou.
  const porVariante = new Map<string, PessoaRotina>();
  for (const p of pessoas) for (const v of variantesTelefone(p.telefone)) porVariante.set(v, p);
  for (const c of compromissos) {
    const falta = c.inicio.getTime() - agora.getTime();
    if (!c.local || comConvite.has(c.id) || falta <= 0 || falta > ANTECEDENCIA_SAIDA_MIN * 60_000) continue;
    const destinos = new Set((c.rotaTelefones ?? [c.criadoPorTelefone]).map((t) => porVariante.get(t)).filter((p): p is PessoaRotina => !!p));
    let ev: EventoAgenda | null | undefined;
    for (const p of destinos) {
      const chave = `saida|${c.calendarId}|${c.googleEventId}|${c.inicio.toISOString()}`;
      if (!(await deps.reivindicar(p.telefone, "lembrete", chave))) continue;
      // Com link de videochamada é online: o lugar é só referência.
      if (ev === undefined) ev = await deps.eventoDoCompromisso(c).catch(() => null);
      if (ev?.link) {
        await deps.concluir(p.telefone, "lembrete", chave, "enviado", "online: sem hora de sair");
        continue;
      }
      const hora = horaFalada(localDeInstante(c.inicio).slice(11, 16));
      const h = horaDeSairDoCompromisso(p.nome, c.titulo, hora, c.local);
      const envio = await mandarRota(deps, p, agora, h, c, hora, { tipo: "lembrete", chave });
      await deps.concluir(p.telefone, "lembrete", chave, envio.ok ? "enviado" : "falhou", envio.erro);
      conta[envio.ok ? "enviado" : "falhou"]++;
    }
  }
  return conta;
}

/** As pessoas agrupadas pela agenda que usam (a do M4, ou a própria de cada uma): uma consulta ao Google por agenda. */
function porAgenda(pessoas: PessoaRotina[]): Map<string, PessoaRotina[]> {
  const grupos = new Map<string, PessoaRotina[]>();
  for (const p of pessoas) {
    if (!p.agenda) continue;
    const chave = `${p.agenda.conta ?? "m4"}|${p.agenda.calendarId}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), p]);
  }
  return grupos;
}

// ── Resumos ────────────────────────────────────────────────────────────────

type Item = ItemAgenda;

function minutosDoDia(hhmm: string): number {
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
}

function saudacao(horaLocal: string): string {
  const h = Number(horaLocal.slice(0, 2));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

/** Quem ainda não respondeu ao convite do Google (nome, ou o e-mail). */
function semResposta(e: EventoAgenda): string[] {
  return (e.respostas ?? []).filter((r) => r.status === "needsAction" || r.status === "tentative").map((r) => r.nome || r.email);
}

/**
 * O resumo pode chegar a qualquer um: quem vê a agenda inteira (a própria, ou
 * o dono na do M4) recebe a agenda; os outros, só o que marcaram na do M4.
 */
async function itensDe(
  deps: DepsRotinas,
  _cfg: ConfigAssessor,
  p: PessoaRotina,
  deData: string,
  ateData: string,
): Promise<Item[]> {
  const de = instanteDeLocal(`${deData}T00:00`)!;
  const ate = instanteDeLocal(`${ateData}T00:00`)!;
  if (p.agenda?.visaoCompleta) {
    const evs = await deps.eventos(p.agenda.conta, p.agenda.calendarId, de, ate);
    return evs.map((e) => ({
      inicio: e.inicio,
      fim: e.fim,
      diaInteiro: e.diaInteiro,
      titulo: e.titulo ?? "(sem título)",
      local: e.local,
      link: e.link,
      semResposta: semResposta(e),
      ocupa: !e.livre,
    }));
  }
  const cs = await deps.compromissos(de, ate);
  return cs
    .filter((c) => c.criadoPorTelefone === p.telefone && !c.contaTelefone)
    .map((c) => ({
      inicio: localDeInstante(c.inicio),
      fim: localDeInstante(c.fim),
      diaInteiro: false,
      titulo: c.titulo,
      local: c.local,
    }));
}

/**
 * Monta e manda UM resumo — a agenda E as pendências da pessoa (decisão de
 * 07/10), no esqueleto das chamadas (05/12). `ola` = "Bom dia, Gustavo!".
 */
async function enviarResumo(
  deps: DepsRotinas,
  cfg: ConfigAssessor,
  p: PessoaRotina,
  agora: Date,
  tipo: TipoAviso,
  hoje: string,
  ola: string,
  tarefas: Tarefa[],
): Promise<Envio> {
  if (tipo === "resumo_semana") {
    const itens = await itensDe(deps, cfg, p, hoje, somarDias(hoje, 7));
    // As da semana e as sem prazo, mais as atrasadas e as que ficaram (risco primeiro).
    const pend = [...tarefas.filter((t) => atrasada(t, hoje) || ficouPara(t, hoje)), ...pendenciasDaSemana(tarefas, hoje)];
    return mandarChamada(deps, p, agora, tipo, hoje, chamadaResumoSemana({ segunda: hoje, itens, pend }), ola);
  }
  const alvo = tipo === "resumo_dia" ? hoje : somarDias(hoje, 1);
  const qual = tipo === "resumo_dia" ? "hoje" : "amanhã";
  const itens = await itensDe(deps, cfg, p, alvo, somarDias(alvo, 1));
  const pend = pendenciasDoDia(tarefas, alvo, hoje);
  return mandarChamada(deps, p, agora, tipo, hoje, chamadaResumoDia({ qual, dia: alvo, hoje, itens, pend }), ola);
}

async function resumos(deps: DepsRotinas, agora: Date, cfg: ConfigAssessor, pessoas: PessoaRotina[], tarefas: Tarefa[]) {
  const conta = { enviado: 0, falhou: 0 };
  const local = localDeInstante(agora);
  const hoje = local.slice(0, 10);
  const amanha = somarDias(hoje, 1);
  const horaAgora = minutosDoDia(local.slice(11));

  for (const p of pessoas) {
    if (!p.agenda) continue; // sem agenda nenhuma conectada, não há o que resumir
    const pr = p.preferencias;
    const pedidos: { tipo: TipoAviso; hora: string | null; vale: boolean }[] = [
      { tipo: "resumo_dia", hora: pr.resumoDia, vale: pr.resumoDias.includes(diaDaSemanaIso(hoje)) },
      // o resumo da noite é sobre AMANHÃ: os dias escolhidos são os dias cobertos
      { tipo: "resumo_noite", hora: pr.resumoNoite, vale: pr.resumoDias.includes(diaDaSemanaIso(amanha)) },
      { tipo: "resumo_semana", hora: pr.resumoSemana, vale: diaDaSemanaIso(hoje) === 1 },
    ];
    for (const { tipo, hora, vale } of pedidos) {
      if (!hora || !vale) continue;
      const desde = horaAgora - minutosDoDia(hora);
      if (desde < 0 || desde >= JANELA_RESUMO_MIN) continue;
      if (!(await deps.reivindicar(p.telefone, tipo, hoje))) continue;
      try {
        const ola = `${saudacao(local.slice(11))}, ${p.nome.split(" ")[0]}!`;
        const minhas = tarefas.filter((t) => t.telefone === p.telefone);
        const envio = await enviarResumo(deps, cfg, p, agora, tipo, hoje, ola, minhas);
        await deps.concluir(p.telefone, tipo, hoje, envio.ok ? "enviado" : "falhou", envio.erro);
        conta[envio.ok ? "enviado" : "falhou"]++;
      } catch (e) {
        // Reivindicado e não enviado: fica «falhou» com o motivo, nunca «não sei».
        await deps.concluir(p.telefone, tipo, hoje, "falhou", e instanceof Error ? e.message : String(e));
        conta.falhou++;
      }
    }
  }
  return conta;
}

// ── Pendências ─────────────────────────────────────────────────────────────

/** A pessoa recebe o resumo do dia HOJE? Se não, as pendências sem hora vão no aviso das 9h. */
function temResumoDoDiaHoje(p: PessoaRotina, hoje: string, _cfg: ConfigAssessor): boolean {
  return p.agenda != null && p.preferencias.resumoDia != null && p.preferencias.resumoDias.includes(diaDaSemanaIso(hoje));
}

/** 9:00 a 9:59: o aviso das pendências para quem não recebe o resumo do dia. */
const AVISO_9H = { de: 9 * 60, ate: 10 * 60 };

async function tarefas(deps: DepsRotinas, agora: Date, cfg: ConfigAssessor, pessoas: PessoaRotina[], todas: Tarefa[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  const local = localDeInstante(agora);
  const hoje = local.slice(0, 10);
  const horaAgora = minutosDoDia(local.slice(11));
  const porTelefone = new Map(pessoas.map((p) => [p.telefone, p]));

  // 1) Recorrente cujo dia passou anda — recorrente não «atrasa», repete.
  for (const t of todas) {
    if (!t.recorrencia || !t.data || t.data >= hoje) continue;
    const nova = proximaOcorrencia(t.data, t.recorrencia, hoje);
    await deps.moverTarefa(t.id, nova);
    t.data = nova;
  }

  // 2) Com hora: o aviso na hora (até 1 h depois, se o cron esteve fora).
  for (const t of todas) {
    if (t.data !== hoje || !t.hora) continue;
    const desde = horaAgora - minutosDoDia(t.hora);
    if (desde < 0 || desde >= JANELA_RESUMO_MIN) continue;
    const p = porTelefone.get(t.telefone);
    if (!p) continue;
    const chave = `${t.id}|${hoje}T${t.hora}`;
    if (!(await deps.reivindicar(p.telefone, "tarefa", chave))) continue;
    const outras = pendenciasDoDia(
      todas.filter((x) => x.telefone === t.telefone && x.id !== t.id),
      hoje,
      hoje,
    );
    const envio = await mandarChamada(deps, p, agora, "tarefa", chave, chamadaPendencia({ tarefa: t, outras, hoje }));
    await deps.concluir(p.telefone, "tarefa", chave, envio.ok ? "enviado" : "falhou", envio.erro);
    conta[envio.ok ? "enviado" : "falhou"]++;
  }

  // 3) Às 9h, para quem NÃO recebe o resumo do dia hoje: as sem hora de hoje e as atrasadas, numa mensagem só.
  if (horaAgora >= AVISO_9H.de && horaAgora < AVISO_9H.ate) {
    for (const p of pessoas) {
      if (temResumoDoDiaHoje(p, hoje, cfg)) continue;
      const pend = pendenciasDoDia(
        todas.filter((t) => t.telefone === p.telefone && (!t.hora || atrasada(t, hoje) || ficouPara(t, hoje))),
        hoje,
        hoje,
      );
      if (pend.length === 0) continue;
      const chave = `9h|${hoje}`;
      if (!(await deps.reivindicar(p.telefone, "tarefa", chave))) continue;
      const envio = await mandarChamada(deps, p, agora, "tarefa", chave, chamadaPendenciasDoDia({ pend, hoje }), `Bom dia, ${primeiroNome(p.nome)}!`);
      await deps.concluir(p.telefone, "tarefa", chave, envio.ok ? "enviado" : "falhou", envio.erro);
      conta[envio.ok ? "enviado" : "falhou"]++;
    }
  }
  return conta;
}

// ── Recados agendados ──────────────────────────────────────────────────────

async function recados(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  const porTelefone = new Map(pessoas.map((p) => [p.telefone, p]));
  for (const r of await deps.recadosDevidos(agora)) {
    const de = porTelefone.get(r.deTelefone);
    const deNome = de ? de.nome.split(" ")[0] : "M4 Gestão Fitness";
    const chave = `${r.id}|${r.proximaEm.toISOString()}`;
    // Recado costuma falar de uma hora («a reunião é às 15h»): passada 1 h, não sai mais — fica a falha dita.
    const atrasado = agora.getTime() - r.proximaEm.getTime() >= JANELA_RESUMO_MIN * 60_000;
    for (const tel of r.para) {
      if (!(await deps.reivindicar(tel, "recado", chave))) continue;
      if (atrasado) {
        await deps.concluir(tel, "recado", chave, "falhou", "passou mais de 1 h da hora marcada; não foi enviado");
        conta.falhou++;
        continue;
      }
      const d = await deps.destinoRecado(tel);
      if (!d) {
        // Saiu dos contatos depois de agendado: não recebe, e fica dito.
        await deps.concluir(tel, "recado", chave, "numero_inativo");
        conta.falhou++;
        continue;
      }
      const texto = textoDoRecado(deNome, r.texto, d.nome);
      const envio = d.janelaAberta
        ? await deps.enviarTexto(d.para, texto)
        : await enviarRecadoInterno(deps, d.para, deNome, r.texto);
      await deps.registrarSaida(tel, texto, envio);
      await deps.concluir(tel, "recado", chave, envio.ok ? "enviado" : "falhou", envio.erro);
      conta[envio.ok ? "enviado" : "falhou"]++;
    }
    let proxima: Date | null = null;
    if (r.recorrencia) {
      const l = localDeInstante(r.proximaEm);
      const dia = l.slice(0, 10);
      proxima = instanteDeLocal(`${proximaOcorrencia(dia, r.recorrencia, somarDias(dia, 1))}T${l.slice(11)}`);
    }
    await deps.avancarRecado(r.id, proxima);
  }
  return conta;
}

// ── Anotações do Gemini ────────────────────────────────────────────────────

/** Reuniões que terminaram nas últimas 6 h: o Gemini leva alguns minutos para gerar o arquivo. */
const JANELA_NOTAS_MS = 6 * 3_600_000;

/**
 * Cada anotação pronta vai UMA vez a cada dono (a agenda e o Drive são da conta
 * dele): os próximos passos e a pergunta. O «sim» dele vai para o modelo, que
 * anota os dele e propõe os recados — com o «sim» próprio dos recados.
 */
async function notas(deps: DepsRotinas, agora: Date, _cfg: ConfigAssessor, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  // As anotações moram no Drive de cada CONTA: as da do M4 vão ao dono; as da própria, à pessoa.
  const leitores = pessoas.filter((p) => p.agenda?.visaoCompleta);
  for (const [, grupo] of porAgenda(leitores)) {
    const contaGoogle = grupo[0].agenda!.conta;
    let prontas: NotaPronta[] | null;
    try {
      prontas = await deps.notasProntas(contaGoogle, new Date(agora.getTime() - JANELA_NOTAS_MS));
    } catch (e) {
      console.error("[assessor] anotações do Gemini: a consulta falhou", { erro: String(e) });
      continue;
    }
    await avisarNotas(deps, agora, contaGoogle, grupo, prontas ?? [], conta);
  }
  return conta;
}

async function avisarNotas(
  deps: DepsRotinas,
  agora: Date,
  contaGoogle: string | null,
  donos: PessoaRotina[],
  prontas: NotaPronta[],
  conta: Conta,
) {
  for (const n of prontas) {
    let lida: { titulo: string; passos: string[] | null } | null = null;
    for (const p of donos) {
      if (!(await deps.reivindicar(p.telefone, "notas", n.id))) continue;
      try {
        if (!lida) {
          const d = await deps.textoDaNota(contaGoogle, n.documento);
          lida = { titulo: tituloDaNota(d.nome), passos: proximosPassos(d.texto) };
        }
        const envio = await mandar(deps, p, agora, mensagemDaNota(lida.titulo, lida.passos, n.link, p.nome), {
          nome: TEMPLATE_NOTAS,
          params: [lida.titulo, passosEmLinha(lida.passos)],
        });
        await deps.concluir(p.telefone, "notas", n.id, envio.ok ? "enviado" : "falhou", envio.erro);
        conta[envio.ok ? "enviado" : "falhou"]++;
      } catch (e) {
        await deps.concluir(p.telefone, "notas", n.id, "falhou", String(e).slice(0, 300));
        conta.falhou++;
      }
    }
  }
}

// ── Reuniões com quem é de fora ─────────────────────────────────────────────

const UM_DIA_MS = 24 * 3_600_000;
/** Reunião marcada para daqui a pouco: o dono ainda nem mandou o link — não se cobra antes disso. */
const ESPERA_PARA_COBRAR_MS = 2 * 3_600_000;

/**
 * B — para cada convite aberto pelo WhatsApp:
 *  · confirmado e faltando até 1h30 (presencial) ou 30 min (online): o aviso
 *    com o local ou o link vai para a pessoa;
 *  · sem resposta e faltando até 1 dia: o dono é avisado, uma vez — mas só
 *    2 h depois do convite (marcou hoje para hoje: deixa a pessoa responder).
 */
async function externos(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  const porTelefone = new Map(pessoas.map((p) => [p.telefone, p]));
  for (const { convite, externo, compromisso } of await deps.convitesAbertos(agora, new Date(agora.getTime() + UM_DIA_MS))) {
    const falta = compromisso.inicio.getTime() - agora.getTime();
    const dono = porTelefone.get(convite.criadoPor);
    const nomeDono = dono?.nome ?? "quem convidou você";
    const quandoTexto = descreverIntervalo(localDeInstante(compromisso.inicio), localDeInstante(compromisso.fim));
    // 07/12 — a rota vai a quem se desloca: o dono que vai até a reunião recebe o «Hora de sair», 1h30 antes.
    if (dono && compromisso.local && rotaPara(convite.deslocamento).dono && falta > 0 && falta <= ANTECEDENCIA_SAIDA_MIN * 60_000) {
      const chave = `saida|${convite.id}|${compromisso.inicio.toISOString()}`;
      if (await deps.reivindicar(dono.telefone, "externo", chave)) {
        const hora = horaFalada(localDeInstante(compromisso.inicio).slice(11));
        const h = horaDeSair(dono.nome, externo.nome, hora, compromisso.local);
        const envio = await mandarRota(deps, dono, agora, h, compromisso, hora, { tipo: "externo", chave });
        await deps.concluir(dono.telefone, "externo", chave, envio.ok ? "enviado" : "falhou", envio.erro);
        conta[envio.ok ? "enviado" : "falhou"]++;
      }
    }
    // «Pergunte a ele» e o endereço não veio: o dono fica sabendo na véspera (uma vez), 2 h depois do convite.
    if (
      dono &&
      convite.aguardaEndereco &&
      !compromisso.local &&
      falta > 0 &&
      agora.getTime() - convite.criadoEm.getTime() >= ESPERA_PARA_COBRAR_MS
    ) {
      const chave = `sem-endereco|${convite.id}`;
      if (await deps.reivindicar(dono.telefone, "externo", chave)) {
        const reuniao = reuniaoEmFrase(compromisso.titulo, quandoTexto);
        const envio = await mandarSobreCompromisso(
          deps,
          dono,
          agora,
          avisoSemEndereco(dono.nome, externo.nome, reuniao),
          { tipo: "externo", chave },
          { ...sobre(compromisso), item: `${externo.nome} ainda não mandou o endereço. Se quiser, responda com ele.` },
          { nome: TEMPLATE_LEMBRETE, params: [`${externo.nome} ainda não mandou o endereço`, umaLinha(`${compromisso.titulo}, ${quandoTexto}`)] },
        );
        await deps.concluir(dono.telefone, "externo", chave, envio.ok ? "enviado" : "falhou", envio.erro);
        conta[envio.ok ? "enviado" : "falhou"]++;
      }
    }
    // Presencial (tem local) avisa 1h30 antes; online, 30 min. Quem confirmou já dentro desse prazo
    // (reunião marcada em cima da hora) recebe na próxima rodada, até o início — nunca depois.
    if (
      convite.estado === "confirmado" &&
      !convite.linkEnviadoEm &&
      falta > 0 &&
      falta <= antecedenciaDoAviso(null, compromisso.local, convite.deslocamento)
    ) {
      if (externo.bloqueadoEm) continue;
      // O endereço ainda não veio: não há o que avisar (o dono já foi avisado na véspera).
      if (convite.aguardaEndereco && !compromisso.local) continue;
      let link: string | null = null;
      try {
        link = (await deps.eventoDoCompromisso(compromisso))?.link ?? null;
      } catch (e) {
        console.error("[assessor] link da reunião: o Google não respondeu", String(e));
      }
      // Tem local E link: vale o link (online), então espera os 30 min.
      if (link && falta > ANTECEDENCIA_ONLINE_MS) continue;
      const chave = `link|${convite.id}|${compromisso.inicio.toISOString()}`;
      if (!(await deps.reivindicar(externo.telefone, "externo", chave))) continue;
      const hora = horaFalada(localDeInstante(compromisso.inicio).slice(11));
      const livre = textoDoLinkDaReuniao(externo.nome, nomeDono, hora, link, compromisso.local, convite.deslocamento);
      const curto = textoCurtoDoAviso(hora, link, compromisso.local);
      const modelo = lembreteDoConvidado(externo.nome, nomeDono, hora, link, compromisso.local, convite.deslocamento);
      // Dentro da janela: botão «Entrar na reunião» (online) ou o pino do mapa (presencial), como para a equipe.
      // Fora: o modelo m4_lembrete_convidado(_online), se servir; senão o recado.
      // Quem recebe a reunião no próprio lugar (o dono vai até ele) não recebe pino nem rota.
      const extra: ExtraDoAviso = link
        ? { acao: { rotulo: "Entrar na reunião", url: link } }
        : compromisso.local && rotaPara(convite.deslocamento).convidado
          ? { endereco: compromisso.local, nomeDoLocal: compromisso.titulo }
          : {};
      if (modelo) extra.modelo = modelo;
      const envio = await deps.enviarAoExterno(externo, primeiroNome(nomeDono), curto, livre, extra);
      await deps.concluir(externo.telefone, "externo", chave, envio.ok ? "enviado" : "falhou", envio.erro);
      if (envio.ok) await deps.marcarConvite(convite.id, { linkEnviadoEm: agora });
      conta[envio.ok ? "enviado" : "falhou"]++;
    } else if (
      (convite.estado === "aguardando_contato" || convite.estado === "enviado") &&
      !convite.cobradoEm &&
      falta > 0 &&
      agora.getTime() - convite.criadoEm.getTime() >= ESPERA_PARA_COBRAR_MS &&
      dono
    ) {
      const chave = `sem-resposta|${convite.id}`;
      if (!(await deps.reivindicar(dono.telefone, "externo", chave))) continue;
      const reuniao = reuniaoEmFrase(compromisso.titulo, quandoTexto);
      const envio = await mandarSobreCompromisso(
        deps,
        dono,
        agora,
        avisoSemResposta(dono.nome, externo.nome, reuniao, convite.estado === "aguardando_contato"),
        { tipo: "externo", chave },
        { ...sobre(compromisso), item: `${externo.nome} ainda não confirmou presença.` },
        { nome: TEMPLATE_LEMBRETE, params: [`${externo.nome} ainda não confirmou`, umaLinha(`${compromisso.titulo}, ${quandoTexto}`)] },
      );
      await deps.concluir(dono.telefone, "externo", chave, envio.ok ? "enviado" : "falhou", envio.erro);
      if (envio.ok) await deps.marcarConvite(convite.id, { cobradoEm: agora });
      conta[envio.ok ? "enviado" : "falhou"]++;
    }
  }
  return conta;
}

/**
 * A — o convidado por e-mail respondeu ao convite do Google (aceitou, recusou,
 * «talvez»): quem marcou é avisado, uma vez por resposta.
 */
async function respostas(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  const porTelefone = new Map(pessoas.map((p) => [p.telefone, p]));
  for (const c of await deps.compromissosComConvidados(agora, new Date(agora.getTime() + 30 * UM_DIA_MS))) {
    const quem = porTelefone.get(c.criadoPorTelefone);
    if (!quem) continue;
    let ev: EventoAgenda | null = null;
    try {
      ev = await deps.eventoDoCompromisso(c);
    } catch (e) {
      console.error("[assessor] respostas do convite: o Google não respondeu", String(e));
      continue;
    }
    for (const resp of ev?.respostas ?? []) {
      if (resp.status === "needsAction") continue;
      const chave = `${c.googleEventId}|${resp.email}|${resp.status}`;
      if (!(await deps.reivindicar(quem.telefone, "convite", chave))) continue;
      const nome = c.convidados?.find((x) => x.email.toLowerCase() === resp.email)?.nome ?? resp.nome ?? resp.email;
      const quandoTexto = descreverIntervalo(localDeInstante(c.inicio), localDeInstante(c.fim));
      const verbo = resp.status === "accepted" ? "confirmou presença" : resp.status === "declined" ? "recusou o convite" : "respondeu talvez";
      const envio = await mandarSobreCompromisso(
        deps,
        quem,
        agora,
        avisoDeRespostaPorEmail(quem.nome, nome, resp.status, reuniaoEmFrase(c.titulo, quandoTexto)),
        { tipo: "convite", chave },
        { ...sobre(c), item:
            resp.status === "accepted"
              ? `${nome} confirmou presença pelo convite do e-mail.`
              : resp.status === "declined"
                ? `${nome} recusou o convite do e-mail.`
                : `${nome} respondeu «talvez» ao convite do e-mail.`,
        },
        { nome: TEMPLATE_LEMBRETE, params: [`${nome} ${verbo}`, umaLinha(`${c.titulo}, ${quandoTexto}`)] },
      );
      await deps.concluir(quem.telefone, "convite", chave, envio.ok ? "enviado" : "falhou", envio.erro);
      conta[envio.ok ? "enviado" : "falhou"]++;
    }
  }
  return conta;
}

// ── Contatos de fora que também estão no M4 ────────────────────────────────

/** Não interrompe conversa: a pergunta espera 10 min de silêncio. */
const SILENCIO_PARA_PERGUNTAR_MS = 10 * 60_000;

/**
 * Um contato de fora tem o mesmo telefone ou o mesmo e-mail de alguém do M4
 * (entrou no M4 depois, por exemplo): o Matheus IV pergunta ao dono do contato se
 * pode juntar — uma vez por par, com a trava do «sim». Só dentro da janela de
 * 24 h (nunca por template), das 8h às 20h, sem interromper conversa e sem
 * passar por cima de outra proposta. Uma pergunta por pessoa por vez.
 */
async function conciliacoes(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  const hora = Number(localDeInstante(agora).slice(11, 13));
  if (hora < 8 || hora >= 20) return conta;
  const quem = pessoas.filter(
    (p) =>
      podeContatosDeFora(p) &&
      janelaAberta(p, agora) &&
      p.ultimaEntrada != null &&
      agora.getTime() - p.ultimaEntrada.getTime() >= SILENCIO_PARA_PERGUNTAR_MS,
  );
  if (quem.length === 0) return conta;
  const externos = await deps.externosAtivos();
  if (externos.length === 0) return conta;
  const m4 = await deps.pessoasDoM4();
  for (const p of quem) {
    const par = externos
      .filter((e) => e.criadoPor === p.telefone)
      .flatMap((e) => candidatosNoM4(e, m4).map((c) => ({ e, c })))[0];
    if (!par) continue;
    // Outra proposta esperando o «sim» desta pessoa: não se passa por cima — fica para a próxima.
    if (await deps.pendenciaAguardando(p.telefone, agora)) continue;
    const chave = `${par.e.id}|${par.c.pessoa.chave}`;
    if (!(await deps.reivindicar(p.telefone, "conciliacao", chave))) continue;
    const proposta = propostaDeConciliar(par.e, par.c);
    const resumo = resumoDaConciliacao(proposta);
    await deps.registrarProposta(p.telefone, proposta, resumo, new Date(agora.getTime() + VALIDADE_PROPOSTA_MS));
    const texto = perguntaDaConciliacao(p.nome, resumo);
    const envio = await deps.enviarTexto(p.para, texto);
    await deps.registrarSaida(p.telefone, texto, envio);
    // Pergunta que não chegou não pode ficar esperando um «sim».
    if (!envio.ok) await deps.descartarProposta(p.telefone);
    await deps.concluir(p.telefone, "conciliacao", chave, envio.ok ? "enviado" : "falhou", envio.erro);
    conta[envio.ok ? "enviado" : "falhou"]++;
  }
  return conta;
}

/**
 * Vigia dos modelos na Meta: uma consulta por hora (na 1ª execução de cada
 * hora, das 8h às 21h). Quando o retrato muda — estado ou categoria de algum
 * modelo —, o dono recebe o resumo, uma vez por retrato.
 */
async function modelos(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  if (!deps.modelosNaMeta || agora.getUTCMinutes() >= 5) return conta;
  const hora = Number(localDeInstante(agora).slice(11, 13));
  if (hora < 8 || hora >= 22) return conta;
  const donos = pessoas.filter(recebeAvisosDoSistema);
  if (donos.length === 0) return conta;
  let lista: EstadoNaMeta[] | null;
  try {
    lista = await deps.modelosNaMeta();
  } catch (e) {
    console.error("[assessor] vigia dos modelos: a Meta não respondeu", String(e));
    return conta;
  }
  if (!lista || lista.length === 0) return conta;
  const { assinatura, texto } = retratoDosModelos(lista);
  const chave = `modelos|${assinatura}`;
  for (const dono of donos) {
    if (!(await deps.reivindicar(dono.telefone, "recado", chave))) continue;
    const envio = await mandar(deps, dono, agora, texto, {
      nome: TEMPLATE_LEMBRETE,
      params: ["Modelos de mensagem na Meta mudaram", "veja no painel do Matheus IV"],
    });
    await deps.concluir(dono.telefone, "recado", chave, envio.ok ? "enviado" : "falhou", envio.erro);
    conta[envio.ok ? "enviado" : "falhou"]++;
  }
  return conta;
}

/**
 * Convenções coletivas (14/12/2026, pedido do Gustavo): das 9h às 21h, quem recebe avisos do sistema ganha UM aviso
 * por convenção e por motivo (vence em ≤ 31 dias, venceu, ou data-base chegando) — a chave do `reivindicar` garante
 * que não repete. Fora da janela de 24 h vai o mesmo lembrete do vigia dos modelos (nenhum modelo novo na Meta).
 */
async function convencoesColetivas(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]) {
  const conta: Conta = { enviado: 0, falhou: 0 };
  if (!deps.convencoes) return conta;
  const local = localDeInstante(agora);
  const hora = Number(local.slice(11, 13));
  if (hora < 9 || hora >= 22) return conta;
  const donos = pessoas.filter(recebeAvisosDoSistema);
  if (donos.length === 0) return conta;
  let lista: ConvencaoResumo[];
  try {
    lista = await deps.convencoes();
  } catch (e) {
    console.error("[assessor] convenções: não consegui ler", String(e));
    return conta;
  }
  for (const a of avisosDeRenovacao(lista, local.slice(0, 10))) {
    for (const dono of donos) {
      if (!(await deps.reivindicar(dono.telefone, "recado", a.chave))) continue;
      const envio = await mandar(deps, dono, agora, `📄 ${a.texto}`, { nome: TEMPLATE_LEMBRETE, params: [a.titulo.slice(0, 120), "veja em Configurações › Convenções coletivas"] });
      await deps.concluir(dono.telefone, "recado", a.chave, envio.ok ? "enviado" : "falhou", envio.erro);
      conta[envio.ok ? "enviado" : "falhou"]++;
    }
  }
  return conta;
}

export async function executarRotinas(deps: DepsRotinas): Promise<ContagemRotinas> {
  const agora = deps.agora();
  const [cfg, pessoas, todas] = await Promise.all([deps.config(), deps.pessoas(), deps.tarefasAbertas()]);
  // Pendências primeiro: a recorrente anda ANTES de o resumo decidir o que mostrar.
  const contaTarefas = await tarefas(deps, agora, cfg, pessoas, todas);
  return {
    lembretes: await lembretes(deps, agora, cfg, pessoas, todas),
    tarefas: contaTarefas,
    recados: await recados(deps, agora, pessoas),
    resumos: await resumos(deps, agora, cfg, pessoas, todas),
    // Por último: depende de duas APIs a mais do Google, e falhar aqui não atrasa nada.
    notas: await notas(deps, agora, cfg, pessoas),
    externos: await externos(deps, agora, pessoas),
    respostas: await respostas(deps, agora, pessoas),
    conciliacoes: await conciliacoes(deps, agora, pessoas),
    modelos: await modelos(deps, agora, pessoas),
    gastos: await gastosDoMes(deps, agora, pessoas),
    convencoes: await convencoesColetivas(deps, agora, pessoas),
  };
}

// ── Gastos: o relatório do dia 1 ───────────────────────────────────────────

/** A partir das 8h do dia 1 (e até o fim do dia, se o cron esteve fora): o relatório do mês anterior. */
const HORA_RELATORIO_GASTOS = 8 * 60;

/**
 * Uma vez por pessoa e por mês (`gastos_mes` + "AAAA-MM", o reivindicar de
 * sempre): na janela de 24 h, o resumo + gráfico + planilha; fora dela, o
 * template de lembrete com o total e o convite a responder «relatório».
 * Só para quem anotou algum gasto no mês.
 */
async function gastosDoMes(deps: DepsRotinas, agora: Date, pessoas: PessoaRotina[]): Promise<Conta> {
  const conta: Conta = { enviado: 0, falhou: 0 };
  if (!deps.gastos) return conta;
  const local = localDeInstante(agora);
  if (local.slice(8, 10) !== "01" || minutosDoDia(local.slice(11)) < HORA_RELATORIO_GASTOS) return conta;
  const mes = mesAnterior(local.slice(0, 10));
  const com = new Set(await deps.gastos.telefones(mes));
  for (const p of pessoas) {
    if (!com.has(p.telefone)) continue;
    if (!(await deps.reivindicar(p.telefone, "gastos_mes", mes))) continue;
    try {
      const { atual: r, anterior } = await deps.gastos.resumos(p.telefone, mes);
      const dentro = janelaAberta(p, agora);
      const texto = textoRelatorioGastos(p.nome, r, anterior, dentro);
      const envio = await mandar(deps, p, agora, texto, {
        nome: TEMPLATE_LEMBRETE,
        params: [
          `Seu relatório de despesas de ${nomeMes(mes)}`,
          umaLinha(`${reais(r.totalCentavos)} em ${r.quantos} lançamentos. Responda «relatório» que eu mando o gráfico e a planilha.`),
        ],
      });
      if (envio.ok && dentro) {
        const rel = await deps.gastos.enviarRelatorio(p, mes).catch((e): Envio => ({ ok: false, erro: String(e) }));
        if (!rel.ok) console.error("[assessor] relatório de gastos", { mes, erro: rel.erro });
      }
      await deps.concluir(p.telefone, "gastos_mes", mes, envio.ok ? "enviado" : "falhou", envio.erro);
      conta[envio.ok ? "enviado" : "falhou"]++;
    } catch (e) {
      await deps.concluir(p.telefone, "gastos_mes", mes, "falhou", e instanceof Error ? e.message : String(e));
      conta.falhou++;
    }
  }
  return conta;
}
