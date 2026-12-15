// As ferramentas que o modelo pode chamar.
//
// 🔴 Nenhuma ESCREVE na agenda. As de leitura leem; as `propor_*` só gravam uma
// proposta em `assessor_pendencias`. Quem executa é `nucleo.ts`, e só depois do
// «sim» da pessoa. O resumo que ela confirma é escrito AQUI, a partir dos dados
// validados — não pelo modelo —, para que o «sim» valha exatamente o que será feito.
//
// As de CONFIGURAÇÃO (resumos e lembretes) e as de PENDÊNCIA (a lista da própria
// pessoa) valem na hora, sem «sim» (decisões de 07/10): não mexem na agenda de
// ninguém. O RECADO para outras pessoas é `propor_recado` — só quem pode avisar pede, e só
// sai com «sim», como os compromissos.

import { primeiroNome } from "./voz";
import { executarFerramentaGastos, FERRAMENTAS_GASTOS, type PortasGastos } from "./ferramentas-gastos";
import {
  ehFerramentaGoogle,
  ehPropostaGoogle,
  executarFerramentaGoogle,
  FERRAMENTAS_GOOGLE,
  resumoGoogle,
  type PortasGoogleFerramentas,
} from "./ferramentas-google";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { contatoAtivo, telefoneDeContato, type Externo } from "./externos";
import {
  candidatosNoM4,
  emailDeContato,
  guardarContato,
  linhaDoContato,
  mesmoTelefone,
  propostaDeConciliar,
  resumoDaConciliacao,
  type Candidato,
} from "./contatos";
import { variantesTelefone } from "./meta";
import {
  acharContatosIphone,
  cabecalhoSincronizado,
  linhaContatoIphone,
  linhasEventos,
  linhasLembretes,
  resumoIphone,
  textoNaoConectado,
  type PortaIphone,
} from "./iphone";
import { textoAcaoDesligada } from "./permissoes";
import { decidirLugar, lugarEmAberto } from "./lugares";
import { deslocamentoDaIa, etapaEmAberto, fraseDoDeslocamento, mensagensDaReuniao, precisaDoLugar } from "./deslocamento";
import { decidirDestino, ehLugarPessoal, linkUber, nomeDoDestino, textoCorridaPronta, type Destino } from "./uber";
import { casarNome, partes } from "./nomes";
import {
  atrasada,
  dataValida,
  descreverQuando,
  juntarNotas,
  limparNota,
  prepararTarefa,
  proximaDepoisDeHoje,
} from "./tarefas";
import {
  descreverIntervalo,
  descreverLembretes,
  descreverRecorrencia,
  diaCurto,
  horaFalada,
  horaValida,
  instanteDeLocal,
  localDeInstante,
} from "./tempo";
import type {
  CombinadoAberto,
  CompromissoAssessor,
  ConfigAssessor,
  Deslocamento,
  EventoAgenda,
  LugarAchado,
  Preferencias,
  ItemRecado,
  PessoaM4,
  Proposta,
  PropostaReuniaoExterna,
  RecadoAgendado,
  Recorrencia,
  Remetente,
  ReuniaoDaTarefa,
  Tarefa,
} from "./tipos";

/** Tolerância para «agora»: quem pede às 14:02 uma reunião às 14:00 não é recusado. */
const TOLERANCIA_PASSADO_MS = 5 * 60_000;
const DURACAO_MAXIMA_MS = 24 * 3_600_000;
const CONSULTA_MAXIMA_MS = 31 * 24 * 3_600_000;
const LEMBRETE_MIN = 5;
const LEMBRETE_MAX = 10_080;
const LEMBRETES_MAX = 5;
const PREFIXO_GOOGLE = "google:";
const DIAS_NOME = ["", "segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

export interface PortasFerramentas extends PortasGoogleFerramentas {
  agora(): Date;
  config: ConfigAssessor;
  remetente: Remetente;
  preferencias: Preferencias;
  listarEventos(inicio: Date, fim: Date): Promise<EventoAgenda[]>;
  /** Um evento da agenda configurada pelo id do Google, ou `null` se não existe. */
  buscarEventoGoogle(id: string): Promise<EventoAgenda | null>;
  /** Compromissos não cancelados criados pelo assessor que começam no intervalo. */
  listarCompromissos(inicio: Date, fim: Date): Promise<CompromissoAssessor[]>;
  buscarCompromisso(id: string): Promise<CompromissoAssessor | null>;
  buscarCompromissoPorEvento(googleEventId: string): Promise<CompromissoAssessor | null>;
  /**
   * A reunião com alguém de fora deste compromisso (convite aberto), 07/12: quem é,
   * quem vai até quem e se já conversou com o Matheus IV. `null` = não há. Opcional.
   */
  reuniaoDeFora?(compromissoId: string): Promise<{
    externo: { id: string | null; nome: string; telefone: string };
    deslocamento: Deslocamento | null;
    aguardaEndereco: boolean;
    contatado: boolean;
  } | null>;
  /** Vê os títulos e mexe em tudo na agenda com que trabalha (a própria, ou a do M4 se for o dono). */
  visaoCompleta: boolean;
  /** Pode mandar recado e convite a outras pessoas (o dono, ou quem o painel liberou). */
  podeAvisar: boolean;
  /** Lugares no Google para um local dito (até 5). Ausente ou falhando: o local fica como foi dito. */
  buscarLugares?(texto: string): Promise<LugarAchado[]>;
  /** Destinos no Google COM coordenada (até 5), para a corrida do Uber. Ausente: o Uber fica indisponível. */
  buscarDestinos?(texto: string): Promise<Destino[]>;
  /** O espelho do iPhone DESTA pessoa (o app manda; o M4 nunca fala com o iCloud). Ausente = não conectado. */
  iphone?: PortaIphone;
  /** Grava a proposta como a única aguardando confirmação deste telefone. */
  registrarProposta(proposta: Proposta, resumo: string): Promise<void>;
  /**
   * O que as permissões desta pessoa dizem desta proposta (`permissoes.ts`):
   * `direto` (sai sem «sim»), `perguntar` ou `nunca` (não registra).
   */
  decisao(proposta: Proposta): "direto" | "perguntar" | "nunca";
  /** `true` se havia uma proposta aguardando. */
  descartarProposta(): Promise<boolean>;
  /** Grava só os campos informados e devolve as preferências como ficaram. */
  salvarPreferencias(parcial: Partial<Preferencias>): Promise<Preferencias>;
  alterarLembreteCompromisso(id: string, minutos: number[] | null): Promise<void>;
  alterarLembreteGoogle(googleEventId: string, minutos: number[] | null): Promise<void>;
  /**
   * Quem pode RECEBER recado: as pessoas aprovadas no M4 com telefone no
   * cadastro e os números ativos do Matheus IV. Receber não é falar: quem conversa
   * com o Matheus IV continua sendo só a lista dele.
   */
  contatos(): Promise<{ telefone: string; nome: string }[]>;
  /** Quem pode receber CONVITE do Google pelo nome: as pessoas aprovadas do M4, com o e-mail do cadastro. */
  pessoasComEmail(): Promise<{ nome: string; email: string }[]>;
  /** Contatos e reuniões com quem é de fora do M4 (o dono, ou quem o painel liberou). */
  podeExternos: boolean;
  /** TODOS os contatos de fora desta pessoa — inclusive os esquecidos e os juntados ao M4 (filtre com `contatoAtivo`). */
  externos(): Promise<Externo[]>;
  /** O cadastro do M4 (perfis aprovados e a lista do Matheus IV), para conferir contra os contatos de fora. */
  pessoasDoM4(): Promise<PessoaM4[]>;
  /** Grava na agenda de fora desta pessoa (ou atualiza nome e e-mail; um esquecido volta). */
  salvarExterno(e: { nome: string; telefone: string; email: string | null }): Promise<Externo>;
  /** Tira da lista de fora desta pessoa (a linha fica). */
  esquecerExterno(id: string): Promise<void>;
  /** As cobranças que esperam resposta de QUEM FALA. */
  combinadosAguardando(): Promise<CombinadoAberto[]>;
  /**
   * Responde a um pedido: `feito` fecha a cobrança; e, nos dois casos, avisa
   * SÓ quem pediu. `null` = não é um pedido que espera esta pessoa.
   */
  responderCombinado(id: string, feito: boolean, mensagem: string | null): Promise<{ avisou: boolean; deNome: string } | null>;
  anotarTarefa(t: Omit<Tarefa, "id" | "telefone">): Promise<Tarefa>;
  /** As pendências ABERTAS desta pessoa. */
  listarTarefas(): Promise<Tarefa[]>;
  /** Uma pendência DESTA pessoa pelo id, ou `null`. */
  buscarTarefa(id: string): Promise<Tarefa | null>;
  atualizarTarefa(
    id: string,
    campos: {
      data?: string | null;
      hora?: string | null;
      estado?: "feita" | "cancelada";
      modo?: "prazo" | "lembrar";
      aguardaPrazo?: boolean;
      notas?: string | null;
    },
  ): Promise<void>;
  /** Os recados agendados que ESTA pessoa pediu e ainda vão sair. */
  listarRecados(): Promise<RecadoAgendado[]>;
  /** Cancela um recado agendado DESTA pessoa; `false` se não achou. */
  cancelarRecado(id: string): Promise<boolean>;
  /** Os gastos pessoais DESTA pessoa (`ferramentas-gastos.ts`). Ausente = canal sem gastos. */
  gastos?: PortasGastos;
}

export type ResultadoFerramenta = {
  conteudo: string;
  erro: boolean;
  /** Presente quando a chamada registrou uma proposta. `direto`: a permissão dispensa o «sim». */
  proposta?: { proposta: Proposta; resumo: string; direto?: boolean };
  /** O lugar ficou em aberto: o sistema manda o «Qual destes?» em vez do «sim». */
  escolherLugar?: boolean;
  /** A pendência anotada sem data: o sistema manda o «Para quando?» com a lista (id da pendência). */
  perguntarPrazo?: string;
  /** A corrida do Uber pronta: o sistema manda este texto (com o link) do jeito que está. */
  corrida?: string;
  /** Gasto anotado, corrigido ou tirado: a frase exata que o sistema devolve («Anotei: R$ 20,00 · …»). */
  confirmacaoGasto?: string;
  /** Pediu o relatório de gastos: o mês ("AAAA-MM") que o sistema manda como planilha + gráfico. */
  relatorioGastos?: string;
};

const LOCAL_DESC =
  'Data e hora no relógio de São Paulo, no formato "AAAA-MM-DDTHH:mm" (ex.: "2026-10-08T15:00").';
const MINUTOS_DESC =
  "Lista de antecedências em minutos, de 5 a 10080 (7 dias), no máximo 5 — ex.: [1440, 60] = 1 dia e 1 hora antes.";

const DATA_DESC = 'Data no formato "AAAA-MM-DD", ou null.';
const RECORRENCIAS = ["diaria", "dias_uteis", "semanal", "mensal"] as const;
const recorrenciaOuNulo = (description: string) => ({
  anyOf: [{ type: "string", enum: [...RECORRENCIAS] }, { type: "null" }],
  description,
});

const objeto = (properties: Record<string, unknown>, required: string[]) =>
  ({ type: "object" as const, properties, required, additionalProperties: false });
const listaOuNulo = (description: string) => ({
  type: ["array", "null"],
  items: { type: "integer" },
  description,
});

/** O quando, a repetição e a cobrança de um recado — iguais no recado único e na lista. */
const CAMPOS_RECADO = {
  quando: { type: ["string", "null"], description: `null = assim que a pessoa confirmar. Ou ${LOCAL_DESC}` },
  recorrencia: recorrenciaOuNulo("Para recado que se repete, a partir de «quando» (obrigatório nesse caso). null se não se repete."),
  cobrar_em: {
    type: ["string", "null"],
    description:
      "Quando o recado pede algo com prazo («até sexta»): o dia do prazo, \"AAAA-MM-DD\" — nesse dia entra na lista do dono «conferir com Fulano», que fecha sozinha se a pessoa disser ao Matheus IV que fez. Sem prazo dito, null (a não ser que o dono peça para cobrar, com o dia). Não vale em recado que se repete.",
  },
};

export const FERRAMENTAS: Anthropic.Beta.BetaTool[] = [
  {
    name: "consultar_agenda",
    description:
      "Lê a agenda do Google entre dois horários (no máximo 31 dias). Use para responder «o que tenho amanhã?», «estou livre quinta à tarde?». Para quem vê a agenda inteira (a própria, ou o dono na do M4), cada evento vem com o título e um id «google:…» (serve para alterar_lembrete). Para os outros, os títulos vêm ocultos: só se sabe que o horário está ocupado.",
    input_schema: objeto(
      {
        inicio: { type: "string", description: LOCAL_DESC },
        fim: { type: "string", description: LOCAL_DESC },
      },
      ["inicio", "fim"],
    ),
  },
  {
    name: "listar_compromissos_do_assessor",
    description:
      "Lista os compromissos que o PRÓPRIO assessor criou entre dois horários, com o id e o lembrete de cada um. Só esses podem ser remarcados ou cancelados pelo WhatsApp. Para quem não vê a agenda inteira, lista só os que essa pessoa marcou.",
    input_schema: objeto(
      {
        inicio: { type: "string", description: LOCAL_DESC },
        fim: { type: "string", description: LOCAL_DESC },
      },
      ["inicio", "fim"],
    ),
  },
  {
    name: "propor_compromisso",
    description:
      "Propõe um compromisso novo. NÃO cria nada: registra a proposta, e o sistema mostra o resumo e pede «sim» à pessoa. Se a duração não foi dita, use 1 hora. Se faltar o dia ou a hora de início, pergunte antes de chamar. A ferramenta já confere conflitos.",
    strict: true,
    input_schema: objeto(
      {
        titulo: { type: "string", description: "Título curto, como apareceria na agenda." },
        inicio: { type: "string", description: LOCAL_DESC },
        fim: { type: "string", description: LOCAL_DESC },
        local: { type: ["string", "null"], description: "Endereço ou lugar; null se não foi dito." },
        descricao: { type: ["string", "null"], description: "Detalhes que a pessoa deu; null se nenhum." },
        lembretes_minutos: listaOuNulo(
          `Só se a pessoa pediu um lembrete específico para ESTE compromisso. ${MINUTOS_DESC} [] = sem lembrete; null = a regra da pessoa.`,
        ),
        videochamada: {
          type: "boolean",
          description:
            "true = cria o link do Google Meet. Use quando a pessoa pedir link, Meet ou reunião online. Com convidados, se ela não disse se é presencial ou online, pergunte antes de chamar. Senão, false.",
        },
        convidados: {
          type: "array",
          items: { type: "string" },
          description:
            "Quem recebe o convite do Google por e-mail: os nomes como a pessoa disse (o sistema acha o e-mail no cadastro do M4) ou e-mails escritos por ela. [] se ninguém. Só convida quem o painel liberou (o dono sempre).",
        },
      },
      ["titulo", "inicio", "fim", "local", "descricao", "lembretes_minutos", "videochamada", "convidados"],
    ),
  },
  {
    name: "propor_remarcacao",
    description:
      "Propõe mudar o horário de um compromisso criado pelo assessor (o id vem de listar_compromissos_do_assessor). NÃO muda nada: o sistema pede «sim» à pessoa. Se a nova duração não foi dita, mantenha a duração atual.",
    strict: true,
    input_schema: objeto(
      {
        compromisso_id: { type: "string", description: "O id exato devolvido por listar_compromissos_do_assessor." },
        novo_inicio: { type: "string", description: LOCAL_DESC },
        novo_fim: { type: "string", description: LOCAL_DESC },
        novo_local: {
          type: "string",
          description:
            "SÓ se o dono disse um lugar novo (ou respondeu «Qual lugar?» numa remarcação): o endereço ou lugar. \"\" (vazio) = não mudou ou não disse — numa reunião com alguém de fora o sistema pergunta «Continua assim?» com botões; não pergunte você.",
        },
      },
      ["compromisso_id", "novo_inicio", "novo_fim", "novo_local"],
    ),
  },
  {
    name: "propor_cancelamento",
    description:
      "Propõe cancelar um compromisso criado pelo assessor (o id vem de listar_compromissos_do_assessor). NÃO cancela nada: o sistema pede «sim» à pessoa.",
    strict: true,
    input_schema: objeto(
      { compromisso_id: { type: "string", description: "O id exato devolvido por listar_compromissos_do_assessor." } },
      ["compromisso_id"],
    ),
  },
  {
    name: "descartar_proposta",
    description:
      "Descarta a proposta que aguarda confirmação, quando a pessoa desistir dela (por exemplo «esquece aquela reunião»).",
    strict: true,
    input_schema: objeto({}, []),
  },
  {
    name: "ver_preferencias",
    description:
      "Mostra o que esta pessoa configurou no assessor: resumos automáticos (do dia, da noite, da semana) e seus dias, a regra de antecedência dos lembretes e, para quem vê a agenda inteira, se os lembretes valem também para o que foi criado direto no Google.",
    input_schema: objeto({}, []),
  },
  {
    name: "configurar_resumos",
    description:
      "Liga, muda ou desliga os resumos automáticos desta pessoa. Vale na hora, sem «sim». O resumo do dia traz os compromissos do dia; o da noite, os do dia seguinte; o da semana sai na segunda-feira com a semana inteira. Para dia, noite e semana: \"HH:MM\" liga ou muda o horário; \"desligar\" desliga; null deixa como está.",
    input_schema: objeto(
      {
        dia: { type: ["string", "null"], description: '"HH:MM", "desligar" ou null.' },
        noite: { type: ["string", "null"], description: '"HH:MM", "desligar" ou null.' },
        semana: { type: ["string", "null"], description: '"HH:MM" (na segunda-feira), "desligar" ou null.' },
        dias: listaOuNulo(
          "Dias da semana do resumo do dia e do da noite: 1 = segunda … 7 = domingo (ex.: [1,2,3,4,5] = dias úteis). null deixa como está.",
        ),
      },
      ["dia", "noite", "semana", "dias"],
    ),
  },
  {
    name: "configurar_lembretes",
    description:
      "Define a regra de lembrete desta pessoa, que vale para todo compromisso dela sem lembrete próprio. Vale na hora, sem «sim».",
    input_schema: objeto(
      {
        minutos: listaOuNulo(`${MINUTOS_DESC} [] = nenhum lembrete automático; null deixa como está.`),
        agenda_toda: {
          type: ["boolean", "null"],
          description:
            "Só para quem vê a agenda inteira: true faz a regra valer também para o que foi criado direto no Google Agenda, não só pelo assessor. null deixa como está.",
        },
        hora_de_sair: {
          type: "string",
          enum: ["", "ligar", "desligar"],
          description:
            "«Hora de sair» (1h30 antes, botões do Maps e do Waze) também nos eventos COM ENDEREÇO criados direto no Google Agenda ou no iPhone. Só para quem vê a agenda inteira. \"\" = deixa como está.",
        },
      },
      ["minutos", "agenda_toda", "hora_de_sair"],
    ),
  },
  {
    name: "alterar_lembrete",
    description:
      "Muda o lembrete de UM compromisso que já existe. Vale na hora, sem «sim».",
    input_schema: objeto(
      {
        id: {
          type: "string",
          description:
            "O id de listar_compromissos_do_assessor, ou o «google:…» que consultar_agenda mostra a quem vê a agenda inteira.",
        },
        minutos: listaOuNulo(`${MINUTOS_DESC} [] = sem lembrete neste compromisso; null = volta para a regra da pessoa.`),
      },
      ["id", "minutos"],
    ),
  },
  {
    name: "anotar_pendencia",
    description:
      "Anota uma pendência da PRÓPRIA pessoa — algo a fazer, não um compromisso que ocupa horário na agenda («resolver tal coisa», «falar com o João amanhã», «toda segunda conferir o caixa»). Vale na hora, sem «sim». Sem data = sem prazo (aparece no resumo da semana). Data sem hora = aparece no resumo daquele dia (ou num aviso às 9h, para quem não tem resumo). Com hora = lembrete naquela hora. Se a pessoa NÃO disse quando (nem dia, nem prazo, nem hora, nem que é sem prazo), mande data null e perguntar_prazo=true: o sistema pergunta «Para quando?» com as opções — não pergunte você.",
    input_schema: objeto(
      {
        texto: { type: "string", description: "A pendência, curta, como a pessoa diria («falar com o João sobre o contrato»)." },
        data: { type: ["string", "null"], description: DATA_DESC },
        hora: { type: ["string", "null"], description: '"HH:MM", ou null.' },
        recorrencia: recorrenciaOuNulo(
          "Para pendência que se repete: diaria, dias_uteis, semanal (o mesmo dia da semana da data) ou mensal (o mesmo dia do mês). null se não se repete.",
        ),
        modo: {
          type: "string",
          enum: ["prazo", "lembrar"],
          description:
            "prazo = a pessoa deu um limite («até sexta mandar a proposta», «tenho que entregar amanhã»): passou a data sem fazer, fica ATRASADA. lembrar = a pessoa quer ser lembrada num dia («me lembra amanhã de ligar para o João»): passou o dia sem fazer, ela vem para o dia seguinte como «ficou de ontem», sem atraso. Na dúvida, lembrar.",
        },
        perguntar_prazo: {
          type: "boolean",
          description:
            "true só quando a pessoa anotou UMA pendência e não disse quando. Numa lista de várias pendências, false (ficam sem prazo).",
        },
        notas: {
          type: ["string", "null"],
          description:
            "Detalhes que a pessoa deu junto e que ela vai precisar na hora — telefone, assunto, valor, nome («liga pro banco, 11 3333-4444, renegociar a parcela» → texto «ligar para o banco», notas «11 3333-4444 · renegociar a parcela»). null se não deu.",
        },
        reuniao_id: {
          type: ["string", "null"],
          description:
            "Quando a pendência é PARA uma reunião da agenda («levar o balancete na reunião com o contador»): o id do evento como consultar_agenda mostra (google:…). Consulte a agenda antes para achar a reunião. A pendência aparece no lembrete daquela reunião e, sem data, fica com o dia dela. null se não é de uma reunião.",
        },
      },
      ["texto", "data", "hora", "recorrencia", "modo", "perguntar_prazo", "notas", "reuniao_id"],
    ),
  },
  {
    name: "anotar_na_pendencia",
    description:
      "Acrescenta um detalhe a uma pendência que já existe («põe aí o telefone dele: 11 99999-0000», «anota que é sobre a parcela de março»). Vale na hora. O detalhe aparece no aviso da pendência.",
    input_schema: objeto(
      {
        id: { type: "string", description: "O id de listar_pendencias." },
        nota: { type: "string", description: "O detalhe, curto, como a pessoa disse." },
      },
      ["id", "nota"],
    ),
  },
  {
    name: "listar_pendencias",
    description: "Lista as pendências abertas desta pessoa, com o id de cada uma.",
    input_schema: objeto({}, []),
  },
  {
    name: "concluir_pendencia",
    description:
      "Marca uma pendência como feita («já falei com o João», «feito»). Vale na hora. Na recorrente, conclui a vez atual e ela volta na próxima.",
    strict: true,
    input_schema: objeto({ id: { type: "string", description: "O id de listar_pendencias." } }, ["id"]),
  },
  {
    name: "cancelar_pendencia",
    description: "Tira uma pendência da lista sem ter feito («esquece aquilo», «não preciso mais»). Na recorrente, para de repetir. Vale na hora.",
    strict: true,
    input_schema: objeto({ id: { type: "string", description: "O id de listar_pendencias." } }, ["id"]),
  },
  {
    name: "remarcar_pendencia",
    description: "Muda o dia e/ou a hora de uma pendência («deixa para sexta»). Vale na hora.",
    input_schema: objeto(
      {
        id: { type: "string", description: "O id de listar_pendencias." },
        data: { type: ["string", "null"], description: `${DATA_DESC} null = sem prazo.` },
        hora: { type: ["string", "null"], description: '"HH:MM", ou null = sem hora.' },
        // 08/12: a API passou a recusar `enum` com `type: ["string", "null"]` («Invalid schema»): o nulo vai no anyOf.
        modo: {
          anyOf: [{ type: "string", enum: ["prazo", "lembrar"] }, { type: "null" }],
          description: "prazo («até…») ou lembrar («me lembra…»), como em anotar_pendencia; null = mantém o que estava.",
        },
      },
      ["id", "data", "hora", "modo"],
    ),
  },
  {
    name: "propor_recado",
    description:
      "Propõe um recado para OUTRAS pessoas pelo WhatsApp («avise o Eric e a Leila que temos reunião às 15h»). Só quem o painel liberou (o dono sempre). NÃO manda nada: o sistema mostra quem recebe e o texto, e só envia depois do «sim». O sistema acha cada pessoa pelo nome no cadastro do M4 (perfis com telefone) e nos números do Matheus IV — use o nome como a pessoa disse; se houver duas com o mesmo nome, a ferramenta pede o sobrenome. Se ela pedir o link de uma reunião da agenda, pegue o link com consultar_agenda e ponha no texto.",
    strict: true,
    input_schema: objeto(
      {
        para: { type: "array", items: { type: "string" }, description: "Os nomes de quem recebe, como a pessoa disse (ex.: [\"Eric\", \"Leila\"])." },
        texto: {
          type: "string",
          description: "O recado como os destinatários vão ler, completo e claro, em português, com o link se houver. Sem «oi, aqui é o Matheus IV» — o sistema já diz de quem é.",
        },
        ...CAMPOS_RECADO,
      },
      ["para", "texto", "quando", "recorrencia", "cobrar_em"],
    ),
  },
  {
    name: "propor_recados",
    description:
      "Propõe VÁRIOS recados de uma vez, cada um para a sua pessoa, com um «sim» só — o que ficou combinado numa reunião («o Eric manda o orçamento até sexta, a Leila liga pro fornecedor amanhã»). Só quem o painel liberou (o dono sempre). NÃO manda nada antes do «sim». O que é da PRÓPRIA pessoa não vai aqui: anote com anotar_pendencia.",
    strict: true,
    input_schema: objeto(
      {
        recados: {
          type: "array",
          description: "Um item por recado (no máximo 10).",
          items: objeto(
            {
              para: { type: "array", items: { type: "string" }, description: "Os nomes de quem recebe ESTE recado, como a pessoa disse." },
              texto: { type: "string", description: "O recado como o destinatário vai ler: o que ele tem de fazer e até quando." },
              ...CAMPOS_RECADO,
            },
            ["para", "texto", "quando", "recorrencia", "cobrar_em"],
          ),
        },
      },
      ["recados"],
    ),
  },
  {
    name: "responder_combinado",
    description:
      "Para quem RECEBEU um pedido (o contexto lista os que esperam esta pessoa): feito=true quando ela diz que já fez — fecha a cobrança e avisa quem pediu; feito=false com a mensagem dela quando ela pede para avisar outra coisa (atraso, dúvida). Vale na hora e só vai para quem pediu.",
    input_schema: objeto(
      {
        id: { type: "string", description: "O id do pedido, do contexto." },
        feito: { type: "boolean", description: "true = a pessoa disse que fez." },
        mensagem: {
          type: ["string", "null"],
          description: "Com feito=false, o que a pessoa quer que quem pediu saiba, nas palavras dela. Com feito=true, um detalhe curto que ela deu, ou null.",
        },
      },
      ["id", "feito", "mensagem"],
    ),
  },
  {
    name: "propor_reuniao_externa",
    description:
      "Só quem o contexto diz que pode (contatos e reuniões com quem é de fora). Propõe uma reunião com uma pessoa de FORA do M4 (não está no cadastro nem nos números do Matheus IV), convidada pelo WhatsApp. NÃO manda nada antes do «sim»: depois dele, a reunião entra na agenda como «a confirmar» e o Matheus IV escreve à pessoa (apresentando-se) com os botões para confirmar; se não conseguir, o dono recebe um link para mandar. NÃO pergunte você se é online ou presencial, onde é, nem quem vai até quem: chame com o que o dono disse e null no que ele não disse — o sistema pergunta o que faltar, com botões (online/presencial → qual lugar → quem vai até quem) e só o que faltar. Para quem é do M4, use propor_compromisso (com convidados) — mas, se ela NÃO tem e-mail no cadastro, é aqui mesmo (o convite vai pelo WhatsApp); nunca propor_recado para marcar reunião. Para quem tem e-mail, prefira propor_compromisso com o e-mail em convidados (o Google manda o convite). O telefone vem do cartão de contato que o dono compartilhar (aparece como «Cartão de contato: …») ou digitado por ele.",
    strict: true,
    input_schema: objeto(
      {
        pessoa: { type: "string", description: "O nome da pessoa, como o dono disse ou como está no cartão de contato." },
        telefone: {
          type: ["string", "null"],
          description: "O telefone do cartão de contato, ou o que o dono digitou (com DDD). null se não foi dado — o sistema procura a pessoa na agenda de contatos de fora.",
        },
        titulo: { type: ["string", "null"], description: "Título curto; null = «Reunião com <nome>»." },
        inicio: { type: "string", description: LOCAL_DESC },
        fim: { type: "string", description: LOCAL_DESC },
        local: { type: ["string", "null"], description: "Endereço ou lugar dito pelo dono; null se online ou se ele não disse (o sistema pergunta). «No escritório dele» sem endereço = null, com deslocamento eu_vou." },
        descricao: { type: ["string", "null"], description: "Detalhes que o dono deu; null se nenhum." },
        videochamada: {
          type: ["boolean", "null"],
          description: "true = online (link do Google Meet); false = presencial (o dono disse um lugar, ou «presencial»); null = ele não disse — não presuma, o sistema pergunta.",
        },
        deslocamento: {
          anyOf: [{ type: "string", enum: ["eu_vou", "ele_vem", "nos_encontramos"] }, { type: "null" }],
          description:
            "Quem vai até quem, SÓ se o dono disse: eu_vou («vou até ele», «no escritório dele», «na loja dela»), ele_vem («aqui», «no meu escritório», «ele vem aqui»), nos_encontramos (café, restaurante, um terceiro lugar, «a gente se encontra lá»). null se online ou se não disse — o sistema pergunta com botões.",
        },
      },
      ["pessoa", "telefone", "titulo", "inicio", "fim", "local", "descricao", "videochamada", "deslocamento"],
    ),
  },
  {
    name: "listar_recados",
    description:
      "Lista os recados agendados que ESTA pessoa pediu e ainda vão sair (inclusive os que se repetem), com o id de cada um.",
    input_schema: objeto({}, []),
  },
  {
    name: "cancelar_recado",
    description:
      "Cancela um recado agendado («não precisa mais avisar a equipe toda segunda»). Vale na hora, sem «sim»: só deixa de enviar. Só os recados desta pessoa.",
    strict: true,
    input_schema: objeto({ id: { type: "string", description: "O id de listar_recados." } }, ["id"]),
  },
  {
    name: "listar_contatos",
    description:
      "Lista os contatos de FORA do M4 desta pessoa (os cartões que ela mandou e quem ela já convidou), com o id de cada um — e, quando houver, quem do M4 pode ser a mesma pessoa (mesmo telefone ou e-mail). Só quem o contexto diz que pode.",
    input_schema: objeto({}, []),
  },
  {
    name: "guardar_contato",
    description:
      "Guarda um contato de FORA do M4 que a pessoa DIGITOU (nome e telefone; o e-mail, se ela disse). Vale na hora, sem «sim»: é a agenda dela. O cartão de contato compartilhado o sistema já guarda sozinho — não chame para ele. Só quem o contexto diz que pode.",
    input_schema: objeto(
      {
        nome: { type: "string", description: "O nome da pessoa, como foi dito." },
        telefone: { type: "string", description: "O telefone com DDD (e DDI, se for de fora do Brasil)." },
        email: { type: ["string", "null"], description: "O e-mail, se foi dito; null se não." },
      },
      ["nome", "telefone", "email"],
    ),
  },
  {
    name: "esquecer_contato",
    description:
      "Tira um contato da lista de fora desta pessoa («esquece o contato do X»). Vale na hora, sem «sim». Nada se apaga: o histórico fica e os convites já feitos continuam valendo. Use o id de listar_contatos.",
    strict: true,
    input_schema: objeto({ id: { type: "string", description: "O id de listar_contatos." } }, ["id"]),
  },
  {
    name: "propor_conciliacao",
    description:
      "Propõe JUNTAR um contato de fora a um cadastro do M4, quando são a mesma pessoa (o mesmo telefone ou e-mail, ou a pessoa disse que são). NÃO junta nada: o sistema pede «sim». Juntando, vale o cadastro do M4 e o contato sai da lista de fora; os convites já feitos continuam valendo. Só o nome igual nunca basta — pergunte antes.",
    strict: true,
    input_schema: objeto(
      {
        id: { type: "string", description: "O id do contato de fora (de listar_contatos)." },
        pessoa: {
          type: ["string", "null"],
          description: "O nome da pessoa no M4, como foi dito. null = o sistema usa quem do M4 tem o mesmo telefone ou e-mail.",
        },
      },
      ["id", "pessoa"],
    ),
  },
  {
    name: "preparar_uber",
    description:
      "Deixa uma corrida do Uber PRONTA para a pessoa confirmar no app da Uber («chama um uber pra Av. Paulista 1000», «uber pro aeroporto de Congonhas»). NÃO pede o carro: o sistema acha o destino no Google e manda o link oficial da Uber com o destino preenchido; ela confere o preço e confirma lá. Se houver mais de um lugar parecido, a ferramenta devolve as opções: pergunte qual e chame de novo com o escolhido. «Casa», «trabalho» e afins sem endereço dito: pergunte o endereço antes.",
    input_schema: objeto(
      {
        destino: { type: "string", description: "O destino como foi dito (nome do lugar ou endereço, com bairro/cidade se a pessoa disse)." },
        origem: { type: ["string", "null"], description: "A partida, só se a pessoa disse («de casa», «do escritório da Paulista»); null = onde ela estiver (GPS do celular)." },
      },
      ["destino", "origem"],
    ),
  },
  // Os gastos pessoais (valem na hora, como as pendências).
  ...FERRAMENTAS_GASTOS,
  ...FERRAMENTAS_GOOGLE,
  // iPhone (06/12): sem `strict` — o limite de uniões das estritas já está no teto; o zod valida.
  {
    name: "consultar_calendario_iphone",
    description:
      "Lê o Calendário do iPhone desta pessoa («o que tenho no calendário do iPhone amanhã?»): os calendários que ela escolheu no app, de 7 dias atrás a 60 dias à frente, como o app mandou na última sincronização. É outra agenda, separada da do Google: use quando ela falar em iPhone, Calendário da Apple ou iCloud — ou quando a agenda do Google não tiver o que ela procura e o Calendário do iPhone estiver conectado.",
    input_schema: objeto(
      { inicio: { type: "string", description: LOCAL_DESC }, fim: { type: "string", description: LOCAL_DESC } },
      ["inicio", "fim"],
    ),
  },
  {
    name: "listar_lembretes_iphone",
    description: "Lista os lembretes EM ABERTO dos Lembretes do iPhone desta pessoa, por lista, como o app mandou na última sincronização.",
    input_schema: objeto({}, []),
  },
  {
    name: "buscar_contato",
    description:
      "Procura o telefone e o e-mail de alguém pelo nome («qual o telefone do Diego?») nos Contatos do iPhone desta pessoa e na lista de contatos de fora dela. Só lê; nunca manda nada a ninguém.",
    input_schema: objeto({ nome: { type: "string", description: "O nome como foi dito (com sobrenome, se veio)." } }, ["nome"]),
  },
  {
    name: "propor_evento_iphone",
    description:
      "Propõe gravar um evento no Calendário do iPhone desta pessoa — só quando ela pedir o iPhone/Calendário da Apple; o padrão para compromisso continua sendo propor_compromisso (Google). NÃO grava nada: o sistema pede «sim», e depois quem grava é o app do Matheus IV no iPhone, que precisa estar aberto. Nunca diga que já gravou.",
    input_schema: objeto(
      {
        titulo: { type: "string", description: "Título curto." },
        inicio: { type: "string", description: LOCAL_DESC },
        fim: { type: "string", description: `${LOCAL_DESC} Sem duração dita, 1 hora depois do início.` },
        local: { type: ["string", "null"], description: "O local como foi dito, ou null." },
      },
      ["titulo", "inicio", "fim", "local"],
    ),
  },
  {
    name: "propor_lembrete_iphone",
    description:
      "Propõe criar um lembrete nos Lembretes do iPhone desta pessoa («me lembra de comprar pão», quando os Lembretes do iPhone estão conectados e ela não pediu o lembrete pelo WhatsApp). NÃO grava nada: o sistema pede «sim», e depois quem grava é o app do Matheus IV no iPhone, que precisa estar aberto. Nunca diga que já gravou.",
    input_schema: objeto(
      {
        titulo: { type: "string", description: "O que lembrar, curto (ex.: «Comprar pão»)." },
        quando: { type: ["string", "null"], description: `Quando o iPhone avisa: ${LOCAL_DESC} null = sem data (não invente hora).` },
        lista: { type: ["string", "null"], description: "A lista dos Lembretes, se ela disse (ex.: «Mercado»); null = a padrão." },
      },
      ["titulo", "quando", "lista"],
    ),
  },
];

const zIntervalo = z.object({ inicio: z.string(), fim: z.string() });
const zUber = z.object({ destino: z.string(), origem: z.string().nullable() });

/** «Chama um uber pra…»: acha destino (e partida, se dita) e monta o link da Uber. Nunca pede o carro. */
async function prepararUber(destinoDito: string, origemDita: string | null, portas: PortasFerramentas): Promise<ResultadoFerramenta> {
  if (!portas.buscarDestinos) return erro("o Uber não está disponível agora (a busca de endereços está desligada). Diga isso à pessoa.");
  const dito = destinoDito.trim().slice(0, 200);
  if (!dito) return erro("falta o destino: pergunte para onde ela vai.");
  if (ehLugarPessoal(dito)) return erro(`«${dito}» não é um endereço que eu conheça. Pergunte o endereço (rua, número e bairro) e chame de novo.`);
  const lerLugar = async (texto: string) => decidirDestino(texto, await portas.buscarDestinos!(texto).catch(() => [] as Destino[]));
  const d = await lerLugar(dito);
  if (d.tipo === "nao_achei") return erro(`não achei «${dito}» no Google. Peça o endereço com número e bairro (ou o nome do lugar e a cidade).`);
  if (d.tipo === "escolher") {
    const linhas = d.opcoes.map((o, i) => `${i + 1}) ${nomeDoDestino(o)}`).join("\n");
    return { conteudo: `Mais de um lugar parecido com «${dito}»:\n${linhas}\nPergunte em uma frase qual destes (pode listar), e chame preparar_uber de novo com o nome e o endereço do escolhido.`, erro: false };
  }
  let origem: Destino | null = null;
  const origemTexto = origemDita?.trim().slice(0, 200) || null;
  if (origemTexto) {
    if (ehLugarPessoal(origemTexto)) return erro(`a partida «${origemTexto}» não é um endereço que eu conheça. Pergunte o endereço, ou deixe origem null (parte de onde ela estiver).`);
    const o = await lerLugar(origemTexto);
    if (o.tipo === "nao_achei") return erro(`não achei a partida «${origemTexto}». Peça o endereço, ou deixe origem null.`);
    if (o.tipo === "escolher") {
      const linhas = o.opcoes.map((x, i) => `${i + 1}) ${nomeDoDestino(x)}`).join("\n");
      return { conteudo: `Mais de um lugar parecido com a partida «${origemTexto}»:\n${linhas}\nPergunte qual e chame de novo.`, erro: false };
    }
    origem = o.destino;
  }
  const link = linkUber(d.destino, origem);
  return {
    conteudo: `Corrida pronta (NÃO pedida): o sistema já manda à pessoa o destino e o link oficial da Uber. Não repita o link nem o endereço e nunca diga que chamou o carro; no máximo uma frase curta, ou nada.`,
    erro: false,
    corrida: textoCorridaPronta(d.destino, origem, link),
  };
}
const zMinutos = z.array(z.number().int()).nullable();
const zCriar = z.object({
  titulo: z.string(),
  inicio: z.string(),
  fim: z.string(),
  local: z.string().nullable(),
  descricao: z.string().nullable(),
  lembretes_minutos: zMinutos,
  videochamada: z.boolean(),
  convidados: z.array(z.string()),
});
const zRemarcar = z.object({ compromisso_id: z.string(), novo_inicio: z.string(), novo_fim: z.string(), novo_local: z.string().nullable().optional() });
const zCancelar = z.object({ compromisso_id: z.string() });
const zResumos = z.object({
  dia: z.string().nullable(),
  noite: z.string().nullable(),
  semana: z.string().nullable(),
  dias: z.array(z.number().int()).nullable(),
});
const zLembretes = z.object({ minutos: zMinutos, agenda_toda: z.boolean().nullable(), hora_de_sair: z.enum(["", "ligar", "desligar"]).nullable().optional() });
const zAlterar = z.object({ id: z.string(), minutos: zMinutos });
const zRecorrencia = z.enum(RECORRENCIAS).nullable();
const zAnotar = z.object({
  texto: z.string(),
  data: z.string().nullable(),
  hora: z.string().nullable(),
  recorrencia: zRecorrencia,
  modo: z.enum(["prazo", "lembrar"]).nullable().optional(),
  perguntar_prazo: z.boolean().nullable().optional(),
  notas: z.string().nullable().optional(),
  reuniao_id: z.string().nullable().optional(),
});
const zId = z.object({ id: z.string() });
const zNota = z.object({ id: z.string(), nota: z.string() });
const zRemarcarTarefa = z.object({
  id: z.string(),
  data: z.string().nullable(),
  hora: z.string().nullable(),
  modo: z.enum(["prazo", "lembrar"]).nullable().optional(),
});
const zRecado = z.object({
  para: z.array(z.string()),
  texto: z.string(),
  quando: z.string().nullable(),
  recorrencia: zRecorrencia,
  cobrar_em: z.string().nullable(),
});
const zRecados = z.object({ recados: z.array(zRecado) });
const zResponder = z.object({ id: z.string(), feito: z.boolean(), mensagem: z.string().nullable() });
const SEM_CHAVE_EXTERNOS =
  "contatos e reuniões com quem é de fora do M4: esta pessoa ainda não tem a chave — quem administra o M4 libera no painel.";
const zGuardarContato = z.object({ nome: z.string(), telefone: z.string(), email: z.string().nullable() });
const zConciliar = z.object({ id: z.string(), pessoa: z.string().nullable() });
const zReuniaoExterna = z.object({
  pessoa: z.string(),
  telefone: z.string().nullable(),
  titulo: z.string().nullable(),
  inicio: z.string(),
  fim: z.string(),
  local: z.string().nullable(),
  descricao: z.string().nullable(),
  videochamada: z.boolean().nullable(),
  deslocamento: z.enum(["eu_vou", "ele_vem", "nos_encontramos"]).nullable().optional(),
});

type Intervalo = { ok: true; inicio: Date; fim: Date } | { ok: false; erro: string };

function lerIntervalo(inicioLocal: string, fimLocal: string): Intervalo {
  const inicio = instanteDeLocal(inicioLocal);
  const fim = instanteDeLocal(fimLocal);
  if (!inicio) return { ok: false, erro: `início inválido: "${inicioLocal}". ${LOCAL_DESC}` };
  if (!fim) return { ok: false, erro: `fim inválido: "${fimLocal}". ${LOCAL_DESC}` };
  if (fim.getTime() <= inicio.getTime()) return { ok: false, erro: "o fim precisa ser depois do início." };
  return { ok: true, inicio, fim };
}

function lerHorarioNovo(inicioLocal: string, fimLocal: string, agora: Date): Intervalo {
  const r = lerIntervalo(inicioLocal, fimLocal);
  if (!r.ok) return r;
  if (r.inicio.getTime() < agora.getTime() - TOLERANCIA_PASSADO_MS) {
    return { ok: false, erro: "esse horário já passou. Confirme o dia com a pessoa." };
  }
  if (r.fim.getTime() - r.inicio.getTime() > DURACAO_MAXIMA_MS) {
    return { ok: false, erro: "um compromisso pode durar no máximo 24 horas." };
  }
  return r;
}

/**
 * Valida uma lista de antecedências: `null` fica `null`; zeros saem (o modelo às
 * vezes manda [0] querendo dizer «nenhum»); repetidas saem; ordem decrescente.
 */
export function lerLembretes(lista: number[] | null): { ok: true; minutos: number[] | null } | { ok: false; erro: string } {
  if (lista == null) return { ok: true, minutos: null };
  const sem0 = [...new Set(lista.filter((m) => m !== 0))].sort((a, b) => b - a);
  if (sem0.some((m) => m < LEMBRETE_MIN || m > LEMBRETE_MAX)) {
    return { ok: false, erro: `cada lembrete precisa ficar entre ${LEMBRETE_MIN} e ${LEMBRETE_MAX} minutos (7 dias).` };
  }
  if (sem0.length > LEMBRETES_MAX) return { ok: false, erro: `no máximo ${LEMBRETES_MAX} lembretes por compromisso.` };
  return { ok: true, minutos: sem0 };
}

/** A regra que vale para a pessoa: a dela, ou o padrão da configuração. */
export function regraDaPessoa(prefs: Preferencias, cfg: ConfigAssessor): number[] {
  return prefs.lembretesMinutos ?? [cfg.lembretePadraoMinutos];
}

function limpar(texto: string | null, max: number): string | null {
  if (texto == null) return null;
  const t = texto.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

/**
 * Quem vê a agenda inteira (o dono na do M4, qualquer um na própria) mexe em
 * tudo que o assessor criou nela; os outros, só no que marcaram.
 */
function podeMexer(portas: Pick<PortasFerramentas, "visaoCompleta" | "remetente">, c: CompromissoAssessor): boolean {
  if (portas.visaoCompleta) return true;
  const meus = new Set(variantesTelefone(portas.remetente.telefone));
  return variantesTelefone(c.criadoPorTelefone).some((v) => meus.has(v));
}

function seSobrepoem(a: { inicio: string; fim: string }, b: { inicio: string; fim: string }) {
  return a.inicio < b.fim && b.inicio < a.fim;
}

async function conflitos(
  portas: PortasFerramentas,
  inicio: Date,
  fim: Date,
  /** O próprio evento que está sendo remarcado não conflita consigo mesmo. */
  ignorarEventoId?: string,
): Promise<string | null> {
  let eventos: EventoAgenda[];
  try {
    eventos = await portas.listarEventos(inicio, fim);
  } catch {
    return "Não consegui conferir conflitos na agenda agora.";
  }
  const alvo = { inicio: localDeInstante(inicio), fim: localDeInstante(fim) };
  const choques = eventos.filter(
    (e) => !e.livre && seSobrepoem(e, alvo) && e.id !== ignorarEventoId,
  );
  if (choques.length === 0) return null;
  const nomes = choques.map((e) =>
    portas.visaoCompleta && e.titulo ? `${e.titulo} (${e.quando})` : `um compromisso (${e.quando})`,
  );
  return `Atenção: nesse horário já há ${nomes.join("; ")}.`;
}

/** O resumo que a pessoa confirma. `regra` = a regra de lembrete dela, para o caso «sem lembrete próprio». */
/**
 * O resumo LITERAL da proposta — o que a pessoa confere antes do «sim». O
 * cabeçalho («Gustavo, confira antes de eu marcar:») e a pergunta vêm do
 * núcleo (`mensagemDeConfirmacao`); aqui, só o que vai ser feito, completo.
 */
export function resumoDaProposta(p: Proposta, aviso: string | null, regra: number[]): string {
  const linhas: string[] = [];
  if (p.acao === "criar") {
    linhas.push(`*${p.titulo}*`, descreverIntervalo(p.inicio, p.fim));
    if (p.local) linhas.push(`local: ${p.local}`);
    if (p.videochamada) linhas.push("com link do Google Meet");
    if (p.convidados?.length) {
      // O e-mail vai junto: é para ele que o Google manda o convite, e o «sim» é a hora de conferir.
      linhas.push(`convidados (recebem o convite por e-mail): ${p.convidados.map((c) => (c.nome === c.email ? c.email : `${c.nome} <${c.email}>`)).join(", ")}`);
    }
    const efetivos = p.lembretesMinutos ?? regra;
    linhas.push(efetivos.length === 0 ? "sem lembrete" : `lembrete ${descreverLembretes(efetivos)}`);
    if (p.quemVai && p.local && !p.videochamada) {
      // 07/12 — «Quem vai até lá?»: quem recebe o «Hora de sair».
      const nomes = (p.participantes ?? []).map((x) => `*${primeiroNome(x.nome)}*`);
      if (p.quemVai === "ninguem") linhas.push("Já estão lá: ninguém recebe rota.");
      else {
        linhas.push(p.quemVai === "todos" ? "Todos vão até lá." : "Só você vai até lá.");
        const quem = p.quemVai === "todos" ? juntarNomes([...nomes, "*você*"]) : "*Você*";
        linhas.push("", "*Mensagens:*", `▸ ${quem}, 1h30 antes: «Hora de sair», com Google Maps e Waze`);
      }
    }
  } else if (p.acao === "remarcar") {
    linhas.push(
      `*${p.titulo}*`,
      `de: ${descreverIntervalo(p.inicioAnterior, p.fimAnterior)}`,
      `para: ${descreverIntervalo(p.inicio, p.fim)}`,
    );
    if (p.externo) {
      const quem = primeiroNome(p.externo.nome);
      linhas.push(
        p.videochamada
          ? "com link do Google Meet"
          : p.local
            ? `local: ${p.local}`
            : p.pedirEndereco
              ? `local: o endereço de ${quem} (eu pergunto a ${quem})`
              : "presencial, sem local dito",
      );
      if (!p.videochamada && p.deslocamento) linhas.push(fraseDoDeslocamento(p.deslocamento, p.externo.nome));
      const pronto = !p.continuaEmAberto && (p.videochamada || p.deslocamento || !p.mudouLugar);
      if (pronto && p.externoContatado) {
        linhas.push("", "*Mensagens:*", ...mensagensDaReuniao({ ...p, externo: p.externo }, "horário novo, com Confirmo / Não posso"));
      } else if (pronto) {
        linhas.push(`${quem} ainda não abriu o convite: não recebe aviso da mudança.`);
      }
    }
  } else if (p.acao === "cancelar") {
    linhas.push(`*${p.titulo}*`, descreverIntervalo(p.inicio, p.fim));
    if (p.externo) {
      const quem = primeiroNome(p.externo.nome);
      linhas.push(
        "",
        "*Mensagens:*",
        `▸ *${quem}*, agora: o aviso de que a reunião foi cancelada`,
        "▸ Os lembretes da reunião não saem mais.",
      );
    }
  } else if (ehPropostaGoogle(p)) {
    linhas.push(resumoGoogle(p));
  } else if (p.acao === "conciliar") {
    linhas.push(resumoDaConciliacao(p));
  } else if (p.acao === "reuniao_externa") {
    linhas.push(`*${p.titulo}*`, descreverIntervalo(p.inicio, p.fim));
    const onde = p.videochamada
      ? "com link do Google Meet"
      : p.local
        ? `local: ${p.local}`
        : p.pedirEndereco
          ? `local: o endereço de ${primeiroNome(p.externo.nome)} (eu pergunto a ${primeiroNome(p.externo.nome)})`
          : "presencial, sem local dito";
    linhas.push(onde);
    if (!p.videochamada && p.deslocamento) linhas.push(fraseDoDeslocamento(p.deslocamento, p.externo.nome));
    linhas.push(
      p.externo.daEquipe
        ? `com ${p.externo.nome} (final ${p.externo.telefone.slice(-4)}), do M4 sem e-mail no cadastro — convite pelo WhatsApp`
        : `com ${p.externo.nome} (final ${p.externo.telefone.slice(-4)}), de fora do M4 — convite pelo WhatsApp`,
    );
    if (!p.externo.id && !p.externo.daEquipe) linhas.push("contato novo: no primeiro contato, o Matheus IV se apresenta como seu assistente");
    if (!p.modoEmAberto && (p.videochamada || p.deslocamento)) linhas.push("", "*Mensagens:*", ...mensagensDaReuniao(p));
    else linhas.push(`depois do «sim», eu mando o convite a ${primeiroNome(p.externo.nome)} pelo WhatsApp, com os botões para confirmar`);
  } else if (p.acao === "iphone_evento" || p.acao === "iphone_lembrete") {
    linhas.push(resumoIphone(p));
  } else if (p.acao === "recado") {
    linhas.push(`Para ${paraComFinal(p)}:`, `«${p.texto}»`, quandoSai(p));
    if (p.cobrarEm) linhas.push(cobranca(p));
  } else {
    linhas.push(`${p.itens.length} recados:`);
    p.itens.forEach((it, i) => {
      linhas.push("", `${i + 1}. Para ${paraComFinal(it)}:`, `«${it.texto}»`, quandoSai(it));
      if (it.cobrarEm) linhas.push(cobranca(it));
    });
  }
  if (aviso) linhas.push("", aviso);
  return linhas.join("\n");
}

// O final do telefone vai junto: o número do cadastro é declarado pela pessoa, e o «sim» é a hora de ver se é o certo.
const paraComFinal = (it: ItemRecado) => juntarNomes(it.para.map((d) => `${d.nome} (final ${d.telefone.slice(-4)})`));
const quandoSai = (it: ItemRecado) =>
  it.quando == null ? "Sai assim que você confirmar." : `Quando: ${descreverQuandoRecado(it.quando, it.recorrencia)}`;
const cobranca = (it: ItemRecado) =>
  `Cobrança: ${diaCurto(it.cobrarEm!)} entra na sua lista «conferir com ${juntarNomes(it.para.map((d) => d.nome))}».`;

/** "Eric", "Eric e Leila", "Eric, Leila e Ana". */
export function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** "quinta, 08/10, às 14:30" ou "toda segunda às 09:00 (a primeira: segunda, 12/10)". */
export function descreverQuandoRecado(quando: string, recorrencia: Recorrencia | null, qual = "a primeira"): string {
  const hora = horaFalada(quando.slice(11));
  if (recorrencia) return `${descreverRecorrencia(recorrencia, quando)} às ${hora} (${qual}: ${diaCurto(quando)})`;
  return `${diaCurto(quando)}, às ${hora}`;
}

const EMAIL_RE = /^[^\s@<>(),;:]+@[^\s@<>(),;:]+\.[a-z]{2,}$/i;

/**
 * Acha cada convidado: e-mail escrito vale como está; nome se procura nas
 * pessoas do M4 com e-mail, com a mesma regra do recado — dois que podem ser
 * = pede o sobrenome; nome inteiro igual = pede o e-mail.
 */
export function acharConvidados(
  nomes: string[],
  pessoas: { nome: string; email: string }[],
): { ok: true; convidados: { nome: string; email: string }[] } | { ok: false; erro: string } {
  const convidados: { nome: string; email: string }[] = [];
  for (const bruto of nomes) {
    const t = bruto.trim();
    if (!t) continue;
    let achado: { nome: string; email: string };
    if (t.includes("@")) {
      const email = t.toLowerCase();
      if (!EMAIL_RE.test(email)) return { ok: false, erro: `«${t}» não parece um e-mail. Confirme com a pessoa.` };
      achado = pessoas.find((p) => p.email.toLowerCase() === email) ?? { nome: email, email };
    } else {
      const candidatos = casarNome(partes(t), pessoas);
      if (candidatos.length === 0) {
        return {
          ok: false,
          erro: `não achei «${t}» com e-mail no cadastro do M4. Se é alguém do M4 sem e-mail, use propor_reuniao_externa com o nome (o convite vai pelo WhatsApp, com Confirmo/Não posso); senão, peça o e-mail.`,
        };
      }
      if (candidatos.length > 1) {
        const mesmoNome = new Set(candidatos.map((c) => partes(c.nome).join(" "))).size === 1;
        return {
          ok: false,
          erro: mesmoNome
            ? `há ${candidatos.length} cadastros com o mesmo nome, «${candidatos[0].nome}» (${juntarNomes(candidatos.map((c) => c.email))}). Pergunte qual e use o e-mail.`
            : `tenho ${candidatos.length} pessoas que podem ser «${t}»: ${juntarNomes(candidatos.map((c) => c.nome))}. Pergunte o sobrenome para confirmar — não escolha por conta própria.`,
        };
      }
      achado = candidatos[0];
    }
    if (!convidados.some((c) => c.email.toLowerCase() === achado.email.toLowerCase())) convidados.push(achado);
  }
  if (convidados.length > 50) return { ok: false, erro: "no máximo 50 convidados." };
  return { ok: true, convidados };
}

/**
 * Acha cada nome entre os contatos (cadastro do M4 + números do Matheus IV). Só o
 * primeiro nome e duas pessoas com ele = erro que pede o SOBRENOME — o modelo
 * pergunta, nunca escolhe. Nome inteiro igual ao cadastro resolve sozinho.
 */
export function acharDestinatarios(
  nomes: string[],
  contatos: { telefone: string; nome: string }[],
): { ok: true; para: { telefone: string; nome: string }[] } | { ok: false; erro: string } {
  const para: { telefone: string; nome: string }[] = [];
  for (const bruto of nomes) {
    const dito = partes(bruto);
    // «Eric Souza 0099»: o final do telefone desempata dois cadastros de nome igual.
    const final = /^\d{4}$/.test(dito[dito.length - 1] ?? "") ? dito.pop()! : null;
    if (dito.length === 0) continue;
    const candidatos = casarNome(dito, final ? contatos.filter((c) => c.telefone.endsWith(final)) : contatos);
    if (candidatos.length === 0) {
      return {
        ok: false,
        erro: `não achei «${bruto}» entre as pessoas do M4 com telefone no cadastro nem entre os números do Matheus IV. Confirme o nome com a pessoa; se estiver certo, falta o telefone no cadastro dela no M4.`,
      };
    }
    if (candidatos.length > 1) {
      const mesmoNome = new Set(candidatos.map((c) => partes(c.nome).join(" "))).size === 1;
      return {
        ok: false,
        erro: mesmoNome
          ? `há ${candidatos.length} cadastros com o mesmo nome, «${candidatos[0].nome}» (telefones com final ${juntarNomes(candidatos.map((c) => c.telefone.slice(-4)))}). Pergunte qual é pelo final do telefone e use o nome com o final, ex.: «${candidatos[0].nome} ${candidatos[0].telefone.slice(-4)}».`
          : `tenho ${candidatos.length} pessoas que podem ser «${bruto}»: ${juntarNomes(candidatos.map((c) => c.nome))}. Pergunte o sobrenome para confirmar — não escolha por conta própria.`,
      };
    }
    if (!para.some((p) => p.telefone === candidatos[0].telefone)) para.push(candidatos[0]);
  }
  if (para.length === 0) return { ok: false, erro: "diga para quem é o recado." };
  return { ok: true, para };
}

/**
 * Quem é a pessoa de fora: pelo telefone (do cartão ou digitado), ou pelo nome
 * na agenda de contatos de fora. Do M4 não é externo; dois que podem ser =
 * pede o sobrenome ou o cartão; nenhum = pede o cartão.
 */
async function acharExterno(
  pessoa: string,
  telefoneBruto: string | null,
  portas: PortasFerramentas,
): Promise<{ ok: true; externo: PropostaReuniaoExterna["externo"] } | { ok: false; erro: string }> {
  const nome = limpar(pessoa, 120);
  if (!nome) return { ok: false, erro: "diga com quem é a reunião." };
  const [todos, contatos, doCadastro] = await Promise.all([portas.externos(), portas.contatos(), portas.pessoasDoM4()]);
  const externos = todos.filter(contatoAtivo);
  const juntar = (e: Externo) => ` Se «${e.nome}», dos contatos de fora, for essa pessoa, propor_conciliacao junta os dois.`;
  // 08/12: alguém do M4 SEM e-mail no cadastro não recebe convite do Google — vai o convite pelo WhatsApp, como a quem é de fora.
  const semEmail = (c: { telefone: string; nome: string }) => {
    const p = doCadastro.find((x) => x.telefone && mesmoTelefone(x.telefone, c.telefone));
    // Só quem está no cadastro e SABIDAMENTE não tem e-mail; fora do cadastro = não sei, fica como era.
    return Boolean(p && !p.email);
  };
  const daEquipe = (c: { telefone: string; nome: string }) => {
    const ja = externos.find((e) => mesmoTelefone(e.telefone, c.telefone));
    return { ok: true as const, externo: { id: ja?.id ?? null, nome: c.nome, telefone: c.telefone, daEquipe: true } };
  };
  if (telefoneBruto && telefoneBruto.trim()) {
    const telefone = telefoneDeContato(telefoneBruto);
    if (!telefone) return { ok: false, erro: `«${telefoneBruto}» não parece um telefone. Peça o número com DDD, ou o cartão de contato.` };
    const interno = contatos.find((c) => mesmoTelefone(c.telefone, telefone));
    const ja = externos.find((e) => mesmoTelefone(e.telefone, telefone));
    if (interno) {
      if (semEmail(interno)) return daEquipe(interno);
      return { ok: false, erro: `esse número é de ${interno.nome}, do M4: use propor_compromisso (com convidados) ou propor_recado.${ja ? juntar(ja) : ""}` };
    }
    return { ok: true, externo: { id: ja?.id ?? null, nome: ja?.nome ?? nome, telefone: ja?.telefone ?? telefone } };
  }
  const candidatos = casarNome(partes(nome), externos);
  const doM4 = casarNome(partes(nome), contatos);
  if (candidatos.length > 1) {
    return {
      ok: false,
      erro: `há ${candidatos.length} contatos de fora que podem ser «${nome}»: ${juntarNomes(candidatos.map((c) => c.nome))}. Pergunte o sobrenome, ou peça o cartão de contato.`,
    };
  }
  if (candidatos.length === 1) {
    const e = candidatos[0];
    // Entrou no M4 depois de virar contato de fora: vale o cadastro.
    const interno = contatos.find((c) => mesmoTelefone(c.telefone, e.telefone));
    if (interno) {
      return { ok: false, erro: `«${e.nome}», dos contatos de fora, tem o telefone de ${interno.nome}, do M4: use propor_compromisso ou propor_recado.${juntar(e)}` };
    }
    // O mesmo nome dos dois lados: não se escolhe — pergunta-se.
    if (doM4.length) {
      return {
        ok: false,
        erro: `«${nome}» pode ser ${e.nome}, dos contatos de fora, ou ${juntarNomes(doM4.map((c) => c.nome))}, do M4. Pergunte qual; para quem é do M4, use propor_compromisso ou propor_recado.`,
      };
    }
    return { ok: true, externo: { id: e.id, nome: e.nome, telefone: e.telefone } };
  }
  if (doM4.length === 1 && semEmail(doM4[0])) return daEquipe(doM4[0]);
  if (doM4.length) {
    return {
      ok: false,
      erro: `«${nome}» pode ser ${juntarNomes(doM4.map((c) => c.nome))}, do M4. Se for essa pessoa, use propor_compromisso ou propor_recado; se for outra, de fora, peça o cartão de contato dela.`,
    };
  }
  return {
    ok: false,
    erro: `não conheço «${nome}» de fora do M4. Peça para compartilhar aqui o cartão de contato da pessoa (ou o número com DDD).`,
  };
}

/** Valida um recado (texto, quando, repetição, cobrança) e acha quem recebe. */
function prepararRecado(
  b: { para: string[]; texto: string; quando: string | null; recorrencia: Recorrencia | null; cobrar_em: string | null },
  agora: Date,
  contatos: { telefone: string; nome: string }[],
): { ok: true; item: ItemRecado } | { ok: false; erro: string } {
  const texto = limpar(b.texto, 1000);
  if (!texto) return { ok: false, erro: "o recado precisa de um texto." };
  if (b.para.length > 20) return { ok: false, erro: "no máximo 20 pessoas por recado." };
  if (b.recorrencia && !b.quando) return { ok: false, erro: "recado que se repete precisa de dia e hora para começar." };
  if (b.quando != null) {
    const q = instanteDeLocal(b.quando);
    if (!q) return { ok: false, erro: `quando inválido: "${b.quando}". ${LOCAL_DESC}` };
    if (q.getTime() < agora.getTime() - TOLERANCIA_PASSADO_MS) return { ok: false, erro: "esse horário já passou. Confirme com a pessoa." };
  }
  if (b.cobrar_em != null) {
    if (!dataValida(b.cobrar_em)) return { ok: false, erro: `cobrar_em inválido: "${b.cobrar_em}". Use "AAAA-MM-DD".` };
    if (b.cobrar_em < localDeInstante(agora).slice(0, 10)) return { ok: false, erro: "o prazo da cobrança já passou. Confirme o dia com a pessoa." };
    if (b.recorrencia) return { ok: false, erro: "cobrança só em recado que não se repete." };
  }
  const achados = acharDestinatarios(b.para, contatos);
  if (!achados.ok) return achados;
  return { ok: true, item: { para: achados.para, texto, quando: b.quando, recorrencia: b.recorrencia, cobrarEm: b.cobrar_em } };
}

function descreverDias(dias: number[]): string {
  const d = [...dias].sort();
  if (d.length === 7) return "todos os dias";
  if (d.join() === "1,2,3,4,5") return "de segunda a sexta";
  if (d.join() === "6,7") return "no fim de semana";
  return d.map((n) => DIAS_NOME[n]).join(", ");
}

/** As preferências em português, para a ferramenta devolver ao modelo. */
export function descreverPreferencias(p: Preferencias, cfg: ConfigAssessor, visaoCompleta: boolean): string {
  const linhas = [
    p.resumoDia ? `Resumo do dia: às ${p.resumoDia}, ${descreverDias(p.resumoDias)}.` : "Resumo do dia: desligado.",
    p.resumoNoite ? `Resumo da noite (o dia seguinte): às ${p.resumoNoite}, ${descreverDias(p.resumoDias)}.` : "Resumo da noite: desligado.",
    p.resumoSemana ? `Resumo da semana: segunda-feira às ${p.resumoSemana}.` : "Resumo da semana: desligado.",
    p.lembretesMinutos == null
      ? `Lembretes: o padrão do assessor (${descreverLembretes([cfg.lembretePadraoMinutos])}).`
      : `Lembretes: ${descreverLembretes(p.lembretesMinutos)}.`,
  ];
  if (visaoCompleta) {
    linhas.push(
      p.lembrarAgendaToda
        ? "Os lembretes valem também para o que foi criado direto no Google."
        : "Os lembretes valem só para o que foi marcado pelo assessor.",
      p.horaDeSairAgendaToda
        ? "«Hora de sair» também nos eventos com endereço criados direto no Google ou no iPhone."
        : "«Hora de sair» só nos compromissos marcados pelo assessor.",
    );
  }
  return linhas.join("\n");
}

function erro(conteudo: string): ResultadoFerramenta {
  return { conteudo: `Erro: ${conteudo}`, erro: true };
}

/** Presencial com local dito: confere no Google (decisão de 05/12). */
async function situarLocal(portas: PortasFerramentas, local: string | null, presencial: boolean): Promise<{ local: string | null; lugares?: LugarAchado[] }> {
  if (!local || !presencial || !portas.buscarLugares) return { local };
  const achados = await portas.buscarLugares(local).catch(() => [] as LugarAchado[]);
  return decidirLugar(local, achados);
}

async function registrar(portas: PortasFerramentas, proposta: Proposta, aviso: string | null): Promise<ResultadoFerramenta> {
  const decisao = portas.decisao(proposta);
  if (decisao === "nunca") return { conteudo: textoAcaoDesligada(proposta.acao), erro: false };
  // O aviso (conflitos) vai junto: o resumo é refeito a cada pergunta com botões (07/12).
  if (aviso && (proposta.acao === "criar" || proposta.acao === "remarcar" || proposta.acao === "cancelar")) proposta = { ...proposta, conflito: aviso };
  const resumo = resumoDaProposta(proposta, aviso, regraDaPessoa(portas.preferencias, portas.config));
  await portas.registrarProposta(proposta, resumo);
  const perguntaOLugar = (proposta.acao === "reuniao_externa" || proposta.acao === "remarcar") && proposta.aguardaLocal;
  if (perguntaOLugar || etapaEmAberto(proposta)) {
    // Fluxo de 07/12: o sistema pergunta o que falta, com botões. Nem «direto» passa.
    return {
      conteudo:
        "Proposta registrada, mas ainda falta uma resposta do dono (online ou presencial, se continua no mesmo lugar, o lugar, ou quem vai até quem / até lá): o sistema já vai perguntar, com botões, e depois mostra o resumo com o «sim». Não pergunte você, não repita os detalhes e não peça confirmação.",
      erro: false,
      proposta: { proposta, resumo },
      escolherLugar: true,
    };
  }
  if (lugarEmAberto(proposta)) {
    // Nem «direto» passa: primeiro a pessoa escolhe o lugar.
    return {
      conteudo:
        "Proposta registrada, mas o lugar tem mais de uma opção no Google: o sistema já vai mostrar a lista «Qual destes?» para a pessoa escolher, e depois o resumo com o «sim». Não liste os lugares, não repita os detalhes e não peça confirmação.",
      erro: false,
      proposta: { proposta, resumo },
      escolherLugar: true,
    };
  }
  if (decisao === "direto") {
    return {
      conteudo:
        "Proposta registrada. As permissões desta pessoa dispensam o «sim» para isto: o sistema faz agora e mostra o resultado — não peça confirmação nem repita os detalhes:\n\n" +
        resumo,
      erro: false,
      proposta: { proposta, resumo, direto: true },
    };
  }
  return {
    conteudo:
      "Proposta registrada. O sistema já vai mostrar este resumo à pessoa e pedir «sim» ou «não» — não repita os detalhes nem peça confirmação:\n\n" +
      resumo,
    erro: false,
    proposta: { proposta, resumo },
  };
}

/** "HH:MM" | "desligar" | null → o valor a gravar, `undefined` = não mexer. */
function lerHorario(v: string | null): { ok: true; valor: string | null | undefined } | { ok: false; erro: string } {
  if (v == null) return { ok: true, valor: undefined };
  const t = v.trim().toLowerCase();
  if (t === "desligar") return { ok: true, valor: null };
  if (!horaValida(t)) return { ok: false, erro: `horário inválido: "${v}". Use "HH:MM" (ex.: "07:00") ou "desligar".` };
  return { ok: true, valor: t };
}

export async function executarFerramenta(
  nome: string,
  entrada: unknown,
  portas: PortasFerramentas,
): Promise<ResultadoFerramenta> {
  const agora = portas.agora();
  // Duas perguntas diferentes, que até 08/10 eram uma só («é o dono?»):
  const completa = portas.visaoCompleta; // vê e mexe em tudo na agenda com que trabalha
  const avisa = portas.podeAvisar; // manda recado e convite a outras pessoas
  if (ehFerramentaGoogle(nome)) return executarFerramentaGoogle(nome, entrada, portas);

  const gasto = await executarFerramentaGastos(nome, entrada, portas.gastos, localDeInstante(agora).slice(0, 10));
  if (gasto) {
    return {
      conteudo: gasto.conteudo,
      erro: gasto.erro,
      ...(gasto.confirmacao ? { confirmacaoGasto: gasto.confirmacao } : {}),
      ...(gasto.relatorio ? { relatorioGastos: gasto.relatorio } : {}),
    };
  }

  if (nome === "consultar_agenda") {
    const p = zIntervalo.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const r = lerIntervalo(p.data.inicio, p.data.fim);
    if (!r.ok) return erro(r.erro);
    if (r.fim.getTime() - r.inicio.getTime() > CONSULTA_MAXIMA_MS) return erro("consulte no máximo 31 dias por vez.");
    const eventos = await portas.listarEventos(r.inicio, r.fim);
    const linhas = eventos.map((e) =>
      completa
        ? `- ${e.quando}: ${e.titulo ?? "(sem título)"}${e.local ? ` — ${e.local}` : ""}${e.link ? ` — link: ${e.link}` : ""}${e.livre ? " [marcado como livre]" : ""} (id ${PREFIXO_GOOGLE}${e.id})`
        : `- ${e.quando}: ${e.livre ? "livre" : "ocupado"}`,
    );
    return {
      conteudo: linhas.length ? `Agenda «${portas.config.calendarNome ?? portas.config.calendarId}»:\n${linhas.join("\n")}` : "Nenhum compromisso nesse intervalo.",
      erro: false,
    };
  }

  if (nome === "listar_compromissos_do_assessor") {
    const p = zIntervalo.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const r = lerIntervalo(p.data.inicio, p.data.fim);
    if (!r.ok) return erro(r.erro);
    const todos = await portas.listarCompromissos(r.inicio, r.fim);
    const visiveis = todos.filter((c) => podeMexer(portas, c));
    if (visiveis.length === 0) return { conteudo: "Nenhum compromisso criado pelo assessor nesse intervalo.", erro: false };
    const regra = regraDaPessoa(portas.preferencias, portas.config);
    const meus = new Set(variantesTelefone(portas.remetente.telefone));
    return {
      conteudo: visiveis
        .map((c) => {
          const meu = variantesTelefone(c.criadoPorTelefone).some((v) => meus.has(v));
          const lembrete =
            c.lembretesMinutos != null
              ? descreverLembretes(c.lembretesMinutos)
              : meu
                ? `a regra desta pessoa (${descreverLembretes(regra)})`
                : "a regra de quem marcou";
          return `- id ${c.id}: ${c.titulo} — ${descreverIntervalo(localDeInstante(c.inicio), localDeInstante(c.fim))} — lembrete: ${lembrete}`;
        })
        .join("\n"),
      erro: false,
    };
  }

  if (nome === "propor_compromisso") {
    const p = zCriar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const titulo = limpar(p.data.titulo, 200);
    if (!titulo) return erro("o compromisso precisa de um título.");
    const r = lerHorarioNovo(p.data.inicio, p.data.fim, agora);
    if (!r.ok) return erro(r.erro);
    const l = lerLembretes(p.data.lembretes_minutos);
    if (!l.ok) return erro(l.erro);
    let convidados: { nome: string; email: string }[] = [];
    if (p.data.convidados.some((c) => c.trim())) {
      if (!avisa) return erro("convite por e-mail a outras pessoas ainda não está liberado para você — quem administra o M4 libera no painel. Marque sem convidados.");
      const achados = acharConvidados(p.data.convidados, await portas.pessoasComEmail());
      if (!achados.ok) return erro(achados.erro);
      convidados = achados.convidados;
    }
    const lugar = await situarLocal(portas, limpar(p.data.local, 300), !p.data.videochamada);
    // 07/12 — com lugar e gente do M4 que usa o Matheus IV: «Quem vai até lá?» (quem recebe o «Hora de sair»).
    let participantes: { nome: string; telefone: string }[] = [];
    if (convidados.length && !p.data.videochamada && limpar(p.data.local, 300)) {
      const emails = new Set(convidados.map((c) => c.email.toLowerCase()));
      const meus = new Set(variantesTelefone(portas.remetente.telefone));
      participantes = (await portas.pessoasDoM4().catch(() => []))
        .filter((x) => x.telefone && x.email && emails.has(x.email.toLowerCase()) && !meus.has(x.telefone))
        .map((x) => ({ nome: x.nome, telefone: x.telefone! }));
    }
    const proposta: Proposta = {
      acao: "criar",
      ...(participantes.length ? { participantes, quemVaiEmAberto: true } : {}),
      titulo,
      inicio: p.data.inicio,
      fim: p.data.fim,
      local: lugar.local,
      ...(lugar.lugares ? { lugares: lugar.lugares } : {}),
      descricao: limpar(p.data.descricao, 1000),
      lembretesMinutos: l.minutos,
      videochamada: p.data.videochamada,
      convidados,
    };
    return registrar(portas, proposta, await conflitos(portas, r.inicio, r.fim));
  }

  if (nome === "propor_remarcacao" || nome === "propor_cancelamento") {
    const p = nome === "propor_remarcacao" ? zRemarcar.safeParse(entrada) : zCancelar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const c = await portas.buscarCompromisso(p.data.compromisso_id);
    if (!c) {
      return erro("não achei esse compromisso entre os criados pelo assessor. Use listar_compromissos_do_assessor para pegar o id certo; compromissos criados fora do assessor só se mudam no Google Agenda.");
    }
    if (!podeMexer(portas, c)) return erro("esse compromisso foi marcado por outra pessoa; só ela ou o dono da agenda podem mudá-lo.");
    const inicioAnterior = localDeInstante(c.inicio);
    const fimAnterior = localDeInstante(c.fim);
    // Quem foi convidado recebe a mudança por e-mail — e isso se diz ANTES do «sim».
    const noGoogle = await portas.buscarEventoGoogle(c.googleEventId);
    const avisoConvidados = noGoogle?.convidados
      ? `${noGoogle.convidados === 1 ? "O convidado recebe" : `Os ${noGoogle.convidados} convidados recebem`} a ${nome === "propor_cancelamento" ? "desmarcação" : "mudança"} por e-mail.`
      : null;

    // 07/12 — reunião com alguém de fora: o cancelamento mostra o aviso a ele; a remarcação pergunta «Continua assim?».
    const fora = portas.reuniaoDeFora ? await portas.reuniaoDeFora(c.id).catch(() => null) : null;

    if (nome === "propor_cancelamento") {
      return registrar(
        portas,
        {
          acao: "cancelar",
          compromissoId: c.id,
          titulo: c.titulo,
          inicio: inicioAnterior,
          fim: fimAnterior,
          ...(fora?.contatado ? { externo: { nome: fora.externo.nome } } : {}),
        },
        avisoConvidados,
      );
    }

    const d = (p.data as z.infer<typeof zRemarcar>);
    const r = lerHorarioNovo(d.novo_inicio, d.novo_fim, agora);
    if (!r.ok) return erro(r.erro);
    const aviso = [await conflitos(portas, r.inicio, r.fim, c.googleEventId), avisoConvidados].filter(Boolean).join("\n") || null;
    const base: Proposta = {
      acao: "remarcar",
      compromissoId: c.id,
      titulo: c.titulo,
      inicioAnterior,
      fimAnterior,
      inicio: d.novo_inicio,
      fim: d.novo_fim,
    };
    if (!fora) return registrar(portas, base, aviso);
    const online = !c.local && !fora.aguardaEndereco;
    const comFora = {
      ...base,
      externo: fora.externo,
      externoContatado: fora.contatado,
      videochamada: online,
      local: c.local,
      ...(fora.deslocamento && !online ? { deslocamento: fora.deslocamento } : {}),
      ...(fora.aguardaEndereco && !c.local ? { pedirEndereco: true } : {}),
    };
    const novoLocal = limpar(d.novo_local ?? null, 300);
    if (novoLocal) {
      // Disse o lugar novo: muda o lugar e pergunta quem vai até quem.
      const lugar = await situarLocal(portas, novoLocal, true);
      const { deslocamento: _d, pedirEndereco: _e, ...semQuem } = comFora;
      return registrar(
        portas,
        { ...semQuem, mudouLugar: true, videochamada: false, local: lugar.local, ...(lugar.lugares ? { lugares: lugar.lugares } : {}), conflito: aviso },
        aviso,
      );
    }
    // Presencial: «Continua assim?» (Mesmo lugar / Outro lugar / Virou online). Online segue online.
    return registrar(portas, { ...comFora, ...(online ? {} : { continuaEmAberto: true }), conflito: aviso }, aviso);
  }

  if (nome === "descartar_proposta") {
    const havia = await portas.descartarProposta();
    return { conteudo: havia ? "Proposta descartada." : "Não havia proposta aguardando.", erro: false };
  }

  if (nome === "ver_preferencias") {
    return { conteudo: descreverPreferencias(portas.preferencias, portas.config, completa), erro: false };
  }

  if (nome === "configurar_resumos") {
    const p = zResumos.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const parcial: Partial<Preferencias> = {};
    for (const [campo, chave] of [["dia", "resumoDia"], ["noite", "resumoNoite"], ["semana", "resumoSemana"]] as const) {
      const h = lerHorario(p.data[campo]);
      if (!h.ok) return erro(h.erro);
      if (h.valor !== undefined) parcial[chave] = h.valor;
    }
    if (p.data.dias != null) {
      const dias = [...new Set(p.data.dias)].sort();
      if (dias.length === 0 || dias.some((n) => n < 1 || n > 7)) return erro("dias vão de 1 (segunda) a 7 (domingo), pelo menos um.");
      parcial.resumoDias = dias;
    }
    if (Object.keys(parcial).length === 0) return erro("nada para mudar.");
    const ficou = await portas.salvarPreferencias(parcial);
    return {
      conteudo: `Configuração salva — já vale. Como ficou:\n${descreverPreferencias(ficou, portas.config, completa)}`,
      erro: false,
    };
  }

  if (nome === "configurar_lembretes") {
    const p = zLembretes.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const parcial: Partial<Preferencias> = {};
    if (p.data.minutos != null) {
      const l = lerLembretes(p.data.minutos);
      if (!l.ok) return erro(l.erro);
      parcial.lembretesMinutos = l.minutos;
    }
    if (p.data.agenda_toda != null) {
      if (!completa) return erro("só quem vê a agenda inteira (a própria, ou o dono na do M4) liga lembretes para o que foi criado direto no Google.");
      parcial.lembrarAgendaToda = p.data.agenda_toda;
    }
    if (p.data.hora_de_sair === "ligar" || p.data.hora_de_sair === "desligar") {
      if (!completa) return erro("só quem vê a agenda inteira (a própria, ou o dono na do M4) liga o «Hora de sair» para eventos criados direto no Google.");
      parcial.horaDeSairAgendaToda = p.data.hora_de_sair === "ligar";
    }
    if (Object.keys(parcial).length === 0) return erro("nada para mudar.");
    const ficou = await portas.salvarPreferencias(parcial);
    return {
      conteudo: `Configuração salva — já vale, também para os compromissos que já existem e não têm lembrete próprio. Como ficou:\n${descreverPreferencias(ficou, portas.config, completa)}`,
      erro: false,
    };
  }

  if (nome === "alterar_lembrete") {
    const p = zAlterar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const l = lerLembretes(p.data.minutos);
    if (!l.ok) return erro(l.erro);
    const regra = regraDaPessoa(portas.preferencias, portas.config);
    const comoFica = (m: number[] | null) =>
      m == null ? `volta para a regra da pessoa (${descreverLembretes(regra)})` : descreverLembretes(m);

    const id = p.data.id.trim();
    let c: CompromissoAssessor | null = null;
    if (id.startsWith(PREFIXO_GOOGLE)) {
      const eventoId = id.slice(PREFIXO_GOOGLE.length);
      // Evento que o próprio assessor criou: o lembrete mora no compromisso.
      c = await portas.buscarCompromissoPorEvento(eventoId);
      if (!c) {
        if (!completa) return erro("só quem vê a agenda inteira (a própria, ou o dono na do M4) muda o lembrete de um evento criado direto no Google.");
        const e = await portas.buscarEventoGoogle(eventoId);
        if (!e) return erro("não achei esse evento na agenda. Use consultar_agenda para pegar o id certo.");
        await portas.alterarLembreteGoogle(eventoId, l.minutos);
        const aviso = portas.preferencias.lembrarAgendaToda
          ? ""
          : " Atenção: os lembretes de eventos criados direto no Google estão desligados para esta pessoa — ligue com configurar_lembretes(agenda_toda: true) para este valer.";
        return { conteudo: `Lembrete salvo — ${e.titulo ?? "(sem título)"}, ${e.quando}: ${comoFica(l.minutos)}.${aviso}`, erro: false };
      }
    } else {
      c = await portas.buscarCompromisso(id);
      if (!c) return erro("não achei esse compromisso. Use listar_compromissos_do_assessor ou consultar_agenda para pegar o id certo.");
    }
    if (!podeMexer(portas, c)) return erro("esse compromisso foi marcado por outra pessoa; só ela ou o dono da agenda podem mudar o lembrete.");
    await portas.alterarLembreteCompromisso(c.id, l.minutos);
    return {
      conteudo: `Lembrete salvo — ${c.titulo}, ${descreverIntervalo(localDeInstante(c.inicio), localDeInstante(c.fim))}: ${comoFica(l.minutos)}.`,
      erro: false,
    };
  }

  const hoje = localDeInstante(agora).slice(0, 10);

  if (nome === "anotar_pendencia") {
    const p = zAnotar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    let reuniao: ReuniaoDaTarefa | null = null;
    if (p.data.reuniao_id) {
      const id = p.data.reuniao_id.replace(new RegExp(`^${PREFIXO_GOOGLE}`), "");
      const eventos = await portas.listarEventos(agora, new Date(agora.getTime() + CONSULTA_MAXIMA_MS));
      const e = eventos.find((x) => x.id === id && !x.diaInteiro);
      if (!e) return erro("não achei essa reunião nos próximos 31 dias. Consulte a agenda e use o id que ela mostra (google:…).");
      reuniao = { eventoId: e.id, titulo: e.titulo ?? "(sem título)", inicio: e.inicio };
    }
    // Da reunião, sem data dita: o dia dela, com prazo (é para levar pronto).
    const entradaT = reuniao && p.data.data == null && p.data.recorrencia == null
      ? { ...p.data, data: reuniao.inicio.slice(0, 10), hora: null, modo: "prazo" as const }
      : p.data;
    const r = prepararTarefa(entradaT, agora);
    if (!r.ok) return erro(r.erro);
    const perguntar = !reuniao && Boolean(p.data.perguntar_prazo) && r.tarefa.data == null && r.tarefa.recorrencia == null;
    const t = await portas.anotarTarefa({ ...r.tarefa, aguardaPrazo: perguntar, notas: limparNota(p.data.notas), reuniao });
    if (perguntar) {
      return {
        conteudo: `Anotado, ainda sem data — ${t.texto}. O SISTEMA manda logo abaixo a pergunta «Para quando?» com as opções. Responda só «Anotei: ${t.texto}.», sem perguntar a data.`,
        erro: false,
        perguntarPrazo: t.id,
      };
    }
    const pr = portas.preferencias;
    const semResumo = !pr.resumoDia;
    const dica =
      t.data != null && t.hora == null && semResumo
        ? " Como esta pessoa não tem resumo do dia, o aviso sai às 9h daquele dia — ofereça, numa frase, ligar o resumo do dia (agenda + pendências toda manhã)."
        : "";
    const daReuniao = reuniao ? ` Ligada à reunião «${reuniao.titulo}»: aparece no lembrete dela.` : "";
    return { conteudo: `Anotado — ${t.texto} (${descreverQuando(t, hoje)}).${daReuniao} Diga isso em uma frase.${dica}`, erro: false };
  }

  if (nome === "anotar_na_pendencia") {
    const p = zNota.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const t = await portas.buscarTarefa(p.data.id);
    if (!t) return erro("não achei essa pendência entre as desta pessoa. Use listar_pendencias para pegar o id.");
    const notas = juntarNotas(t.notas ?? null, p.data.nota);
    if (!notas) return erro("a anotação está vazia.");
    await portas.atualizarTarefa(t.id, { notas });
    return { conteudo: `Anotado na pendência «${t.texto}»: ${limparNota(p.data.nota)}. Diga isso em uma frase.`, erro: false };
  }

  if (nome === "listar_pendencias") {
    const ts = await portas.listarTarefas();
    if (ts.length === 0) return { conteudo: "Nenhuma pendência aberta.", erro: false };
    const ordenadas = [...ts].sort((a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999") || (a.hora ?? "99").localeCompare(b.hora ?? "99"));
    return {
      conteudo: ordenadas
        .map(
          (t) =>
            `- id ${t.id}: ${t.texto} — ${descreverQuando(t, hoje)}${atrasada(t, hoje) ? " [ATRASADA]" : ""}${t.reuniao ? ` — para a reunião «${t.reuniao.titulo}»` : ""}${t.notas ? ` — anotações: ${t.notas}` : ""}`,
        )
        .join("\n"),
      erro: false,
    };
  }

  if (nome === "concluir_pendencia" || nome === "cancelar_pendencia") {
    const p = zId.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const t = await portas.buscarTarefa(p.data.id);
    if (!t) return erro("não achei essa pendência entre as desta pessoa. Use listar_pendencias para pegar o id.");
    if (nome === "concluir_pendencia" && t.recorrencia) {
      const proxima = proximaDepoisDeHoje(t, hoje);
      await portas.atualizarTarefa(t.id, { data: proxima });
      return { conteudo: `Feito por hoje — ${t.texto}. Volta ${descreverQuando({ ...t, data: proxima }, hoje)}.`, erro: false };
    }
    await portas.atualizarTarefa(t.id, { estado: nome === "concluir_pendencia" ? "feita" : "cancelada" });
    return { conteudo: `${nome === "concluir_pendencia" ? "Feita" : "Tirada da lista"} — ${t.texto}.`, erro: false };
  }

  if (nome === "remarcar_pendencia") {
    const p = zRemarcarTarefa.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const t = await portas.buscarTarefa(p.data.id);
    if (!t) return erro("não achei essa pendência entre as desta pessoa. Use listar_pendencias para pegar o id.");
    const r = prepararTarefa({ texto: t.texto, data: p.data.data, hora: p.data.hora, recorrencia: t.recorrencia }, agora);
    if (!r.ok) return erro(r.erro);
    await portas.atualizarTarefa(t.id, {
      data: r.tarefa.data,
      hora: r.tarefa.hora,
      aguardaPrazo: false,
      ...(p.data.modo ? { modo: p.data.modo } : {}),
    });
    return { conteudo: `Remarcada — ${t.texto}: ${descreverQuando({ ...t, data: r.tarefa.data, hora: r.tarefa.hora }, hoje)}.`, erro: false };
  }

  // Listar e cancelar os PRÓPRIOS recados não pede a chave: quem perdeu a permissão ainda cancela o que agendou.
  if (nome === "listar_recados" || nome === "cancelar_recado") {
    if (nome === "listar_recados") {
      const rs = await portas.listarRecados();
      if (rs.length === 0) return { conteudo: "Nenhum recado agendado.", erro: false };
      const nomes = new Map((await portas.contatos()).map((n) => [n.telefone, n.nome]));
      return {
        conteudo: rs
          .map(
            (r) =>
              `- id ${r.id}: para ${juntarNomes(r.para.map((t) => nomes.get(t) ?? "um número desativado"))} — ${descreverQuandoRecado(localDeInstante(r.proximaEm), r.recorrencia, "a próxima")} — «${r.texto}»`,
          )
          .join("\n"),
        erro: false,
      };
    }
    const p = zId.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    if (!(await portas.cancelarRecado(p.data.id))) {
      return erro("não achei esse recado entre os agendados desta pessoa. Use listar_recados para pegar o id.");
    }
    return { conteudo: "Recado cancelado — não sai mais. Diga isso em uma frase.", erro: false };
  }

  if (nome === "propor_recado" || nome === "propor_recados") {
    if (!avisa) return erro("recados para outras pessoas ainda não estão liberados para você — quem administra o M4 libera no painel.");
    const p = nome === "propor_recado" ? zRecado.safeParse(entrada) : zRecados.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const brutos = nome === "propor_recado" ? [p.data as z.infer<typeof zRecado>] : (p.data as z.infer<typeof zRecados>).recados;
    if (brutos.length === 0) return erro("nenhum recado na lista.");
    if (brutos.length > 10) return erro("no máximo 10 recados de uma vez.");
    const contatos = await portas.contatos();
    const itens: ItemRecado[] = [];
    for (const [i, b] of brutos.entries()) {
      const r = prepararRecado(b, agora, contatos);
      if (!r.ok) return erro(brutos.length > 1 ? `recado ${i + 1}: ${r.erro}` : r.erro);
      itens.push(r.item);
    }
    const proposta: Proposta = nome === "propor_recado" ? { acao: "recado", ...itens[0] } : { acao: "recados", itens };
    return registrar(portas, proposta, null);
  }

  if (nome === "propor_reuniao_externa") {
    if (!portas.podeExternos) return erro(SEM_CHAVE_EXTERNOS);
    const p = zReuniaoExterna.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const r = lerHorarioNovo(p.data.inicio, p.data.fim, agora);
    if (!r.ok) return erro(r.erro);
    const achado = await acharExterno(p.data.pessoa, p.data.telefone, portas);
    if (!achado.ok) return erro(achado.erro);
    // Fluxo de 07/12: o que o dono não disse vira pergunta com botões (online/presencial → lugar → quem vai até quem).
    // Lugar dito = presencial, mesmo que a IA não tenha marcado.
    const localDito = limpar(p.data.local, 300);
    const online = p.data.videochamada === true;
    const modoEmAberto = p.data.videochamada === null && !localDito && !p.data.deslocamento;
    const deslocamento = online ? undefined : deslocamentoDaIa(p.data.deslocamento);
    const lugar = await situarLocal(portas, online ? null : localDito, !online);
    const base: PropostaReuniaoExterna = {
      acao: "reuniao_externa",
      titulo: limpar(p.data.titulo, 200) ?? `Reunião com ${achado.externo.nome}`,
      inicio: p.data.inicio,
      fim: p.data.fim,
      local: online ? null : lugar.local,
      ...(lugar.lugares ? { lugares: lugar.lugares } : {}),
      descricao: limpar(p.data.descricao, 1000),
      videochamada: online,
      externo: achado.externo,
      ...(modoEmAberto ? { modoEmAberto: true } : {}),
      ...(deslocamento ? { deslocamento } : {}),
    };
    const proposta: PropostaReuniaoExterna =
      !online && !modoEmAberto && precisaDoLugar(base) ? { ...base, aguardaLocal: true } : base;
    const aviso = await conflitos(portas, r.inicio, r.fim);
    return registrar(portas, { ...proposta, conflito: aviso }, aviso);
  }

  if (nome === "preparar_uber") {
    const p = zUber.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    return prepararUber(p.data.destino, p.data.origem, portas);
  }

  if (nome === "listar_contatos" || nome === "guardar_contato" || nome === "esquecer_contato" || nome === "propor_conciliacao") {
    if (!portas.podeExternos) return erro(SEM_CHAVE_EXTERNOS);
    if (nome === "listar_contatos") {
      const [todos, pessoas] = await Promise.all([portas.externos(), portas.pessoasDoM4()]);
      const ativos = todos.filter(contatoAtivo);
      if (ativos.length === 0) return { conteudo: "Nenhum contato de fora guardado.", erro: false };
      return { conteudo: ativos.map((e) => linhaDoContato(e, candidatosNoM4(e, pessoas))).join("\n"), erro: false };
    }
    if (nome === "guardar_contato") {
      const p = zGuardarContato.safeParse(entrada);
      if (!p.success) return erro("entrada inválida.");
      const telefone = telefoneDeContato(p.data.telefone);
      if (!telefone) return erro(`«${p.data.telefone}» não parece um telefone. Peça o número com DDD, ou o cartão de contato.`);
      const email = p.data.email?.trim() ? emailDeContato(p.data.email) : null;
      if (p.data.email?.trim() && !email) return erro(`«${p.data.email}» não parece um e-mail.`);
      const r = await guardarContato({ nome: limpar(p.data.nome, 120) ?? "", telefone, email }, portas);
      return { conteudo: `${r.nota} Diga isso em uma frase.`, erro: !r.externo };
    }
    const p = nome === "esquecer_contato" ? zId.safeParse(entrada) : zConciliar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const e = (await portas.externos()).find((x) => x.id === p.data.id && contatoAtivo(x));
    if (!e) return erro("não achei esse contato na lista de fora desta pessoa. Use listar_contatos para pegar o id.");
    if (nome === "esquecer_contato") {
      await portas.esquecerExterno(e.id);
      return { conteudo: `Pronto: ${e.nome} saiu da lista de contatos de fora. Os convites já feitos continuam valendo. Diga isso em uma frase.`, erro: false };
    }
    const pessoas = await portas.pessoasDoM4();
    const candidatos = candidatosNoM4(e, pessoas);
    const dito = limpar((p.data as z.infer<typeof zConciliar>).pessoa, 120);
    let alvo: Candidato | { pessoa: PessoaM4; motivo: "dito" };
    if (dito) {
      const porNome = casarNome(partes(dito), pessoas);
      if (porNome.length === 0) return erro(`não achei «${dito}» no cadastro do M4.`);
      if (porNome.length > 1) {
        return erro(`há ${porNome.length} pessoas no M4 que podem ser «${dito}»: ${juntarNomes(porNome.map((x) => x.nome))}. Pergunte o sobrenome.`);
      }
      alvo = candidatos.find((c) => c.pessoa.chave === porNome[0].chave) ?? { pessoa: porNome[0], motivo: "dito" };
    } else {
      if (candidatos.length === 0) {
        return erro(`ninguém no cadastro do M4 tem o telefone ou o e-mail de ${e.nome}. Se a pessoa disse quem é, chame de novo com o nome dela no M4.`);
      }
      if (candidatos.length > 1) return erro(`${e.nome} pode ser ${juntarNomes(candidatos.map((c) => c.pessoa.nome))}, do M4. Pergunte qual.`);
      alvo = candidatos[0];
    }
    return registrar(portas, propostaDeConciliar(e, alvo), null);
  }

  if (nome === "responder_combinado") {
    const p = zResponder.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const mensagem = limpar(p.data.mensagem, 500);
    if (!p.data.feito && !mensagem) return erro("sem «feito», diga a mensagem que a pessoa quer passar.");
    const r = await portas.responderCombinado(p.data.id, p.data.feito, mensagem);
    if (!r) return erro("esse pedido não está entre os que esperam esta pessoa. Use os ids do contexto.");
    const quem = r.deNome.split(" ")[0];
    if (!r.avisou) {
      return {
        conteudo: `${p.data.feito ? "Tirei da lista de cobranças, mas" : "Mas"} não consegui avisar ${quem} agora. Diga isso à pessoa.`,
        erro: false,
      };
    }
    return {
      conteudo: p.data.feito ? `Avisei ${quem} que está feito, e a cobrança saiu da lista. Diga isso em uma frase.` : `Recado passado para ${quem}. Diga isso em uma frase.`,
      erro: false,
    };
  }

  if (nome === "consultar_calendario_iphone" || nome === "listar_lembretes_iphone") {
    const conector = nome === "consultar_calendario_iphone" ? "calendario" : "lembretes";
    const conexao = portas.iphone ? (await portas.iphone.conexoes())[conector] : undefined;
    if (!portas.iphone || !conexao) return { conteudo: textoNaoConectado(conector), erro: false };
    const cabecalho = cabecalhoSincronizado(conector, conexao, agora);
    if (conector === "lembretes") {
      const lembretes = await portas.iphone.lembretes();
      return { conteudo: lembretes.length ? `${cabecalho}\n${linhasLembretes(lembretes).join("\n")}` : `${cabecalho}\nNenhum lembrete em aberto.`, erro: false };
    }
    const p = zIntervalo.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const r = lerIntervalo(p.data.inicio, p.data.fim);
    if (!r.ok) return erro(r.erro);
    if (r.fim.getTime() - r.inicio.getTime() > CONSULTA_MAXIMA_MS) return erro("consulte no máximo 31 dias por vez.");
    const eventos = await portas.iphone.eventos(r.inicio, r.fim);
    return { conteudo: eventos.length ? `${cabecalho}\n${linhasEventos(eventos).join("\n")}` : `${cabecalho}\nNenhum evento nesse intervalo.`, erro: false };
  }

  if (nome === "buscar_contato") {
    const p = z.object({ nome: z.string() }).safeParse(entrada);
    const dito = p.success ? limpar(p.data.nome, 120) : null;
    if (!dito) return erro("diga o nome de quem procurar.");
    const linhas: string[] = [];
    const conexao = portas.iphone ? (await portas.iphone.conexoes()).contatos : undefined;
    if (portas.iphone && conexao) {
      for (const c of acharContatosIphone(dito, await portas.iphone.contatos()).slice(0, 8)) linhas.push(linhaContatoIphone(c));
    }
    if (portas.podeExternos) {
      const ativos = (await portas.externos()).filter(contatoAtivo);
      for (const e of casarNome(partes(dito), ativos).slice(0, 5)) {
        linhas.push(`- ${e.nome}: tel. +${e.telefone}${e.email ? ` · e-mail ${e.email}` : ""} (contatos de fora)`);
      }
    }
    if (linhas.length === 0) {
      return {
        conteudo: conexao
          ? `Não achei ${dito} nos Contatos do iPhone${portas.podeExternos ? " nem nos contatos de fora" : ""}. Pergunte o sobrenome, ou peça o cartão de contato.`
          : `Não achei ${dito}${portas.podeExternos ? " nos contatos de fora" : ""}. ${textoNaoConectado("contatos")}`,
        erro: false,
      };
    }
    const nota = conexao ? `\n(${cabecalhoSincronizado("contatos", conexao, agora)})` : `\n(${textoNaoConectado("contatos")})`;
    return {
      conteudo: `${linhas.length > 1 ? "Mais de um contato serve; se a pessoa queria só um, pergunte qual." : "Achei:"}\n${linhas.join("\n")}${nota}`,
      erro: false,
    };
  }

  if (nome === "propor_evento_iphone") {
    const p = z.object({ titulo: z.string(), inicio: z.string(), fim: z.string(), local: z.string().nullable() }).safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    if (!portas.iphone || !(await portas.iphone.conexoes()).calendario) return { conteudo: textoNaoConectado("calendario"), erro: false };
    const titulo = limpar(p.data.titulo, 200);
    if (!titulo) return erro("o evento precisa de um título.");
    const r = lerHorarioNovo(p.data.inicio, p.data.fim, agora);
    if (!r.ok) return erro(r.erro);
    return registrar(portas, { acao: "iphone_evento", titulo, inicio: p.data.inicio, fim: p.data.fim, local: limpar(p.data.local, 300) }, null);
  }

  if (nome === "propor_lembrete_iphone") {
    const p = z.object({ titulo: z.string(), quando: z.string().nullable(), lista: z.string().nullable() }).safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    if (!portas.iphone || !(await portas.iphone.conexoes()).lembretes) return { conteudo: textoNaoConectado("lembretes"), erro: false };
    const titulo = limpar(p.data.titulo, 200);
    if (!titulo) return erro("o lembrete precisa dizer o que lembrar.");
    if (p.data.quando != null) {
      const q = instanteDeLocal(p.data.quando);
      if (!q) return erro(`data inválida: "${p.data.quando}". ${LOCAL_DESC}`);
      if (q.getTime() < agora.getTime() - TOLERANCIA_PASSADO_MS) return erro("essa hora já passou. Confirme o dia com a pessoa.");
    }
    return registrar(portas, { acao: "iphone_lembrete", titulo, quando: p.data.quando, lista: limpar(p.data.lista, 120) }, null);
  }

  return erro(`ferramenta desconhecida: ${nome}`);
}
