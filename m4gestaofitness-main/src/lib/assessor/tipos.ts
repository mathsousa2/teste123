// Tipos do assessor do WhatsApp. Datas «locais» são "AAAA-MM-DDTHH:mm" no fuso
// de São Paulo (ver `tempo.ts`); instantes são `Date`.

export type Papel = "dono" | "equipe";

export type Remetente = {
  /** Como está em `assessor_numeros` (com o nono dígito, se foi cadastrado assim). */
  telefone: string;
  nome: string;
  papel: Papel;
  /** Pode mandar recado e convite a outras pessoas (a chave do painel). O dono sempre pode. */
  podeAvisar?: boolean;
  /** Contatos e reuniões com quem é de FORA do M4 (a chave do painel). O dono sempre pode. */
  podeExternos?: boolean;
  /**
   * Recebe os avisos do SISTEMA (estado dos modelos na Meta e afins). Ausente = sim.
   * Dono com isto desligado = «Master»: tudo do dono, sem os avisos de operação (07/12).
   */
  avisosSistema?: boolean;
};

/** Quem recebe os avisos de operação do Matheus IV: o dono que não desligou («Master» não recebe). */
export function recebeAvisosDoSistema(r: Remetente): boolean {
  return r.papel === "dono" && r.avisosSistema !== false;
}

/** O dono sempre pode avisar os outros; os demais, se o painel liberou. */
export function podeAvisarOutros(r: Remetente): boolean {
  return r.papel === "dono" || r.podeAvisar === true;
}

/**
 * Guardar contatos de fora, juntá-los ao cadastro do M4 e marcar reunião com
 * eles: o dono sempre; os demais, se o painel liberou. Cada pessoa tem a SUA
 * agenda de contatos de fora (decisão de 08/10: tudo replicável por pessoa).
 */
export function podeContatosDeFora(r: Remetente): boolean {
  return r.papel === "dono" || r.podeExternos === true;
}

/**
 * Uma pessoa do cadastro do M4, para conferir contra os contatos de fora.
 * `chave`: 'perfil:<uuid>' (profiles) ou 'numero:<telefone>' (só na lista do Matheus IV).
 */
export type PessoaM4 = { chave: string; nome: string; telefone: string | null; email: string | null };

/**
 * Com qual agenda do Google esta pessoa trabalha: a PRÓPRIA (se conectou a
 * dela) ou a compartilhada do M4. `visaoCompleta`: vê os títulos e mexe em
 * tudo nela — sempre na própria; na compartilhada, só o dono.
 */
export type AgendaDaPessoa = {
  /** O telefone da conta própria, ou `null` = a agenda compartilhada do M4. */
  conta: string | null;
  calendarId: string;
  /** O que mostrar no contexto: o e-mail da conta própria, ou o nome da compartilhada. */
  nome: string;
  visaoCompleta: boolean;
};

/** Um evento da agenda do Google, já no relógio de São Paulo. */
export type EventoAgenda = {
  /** id do evento no Google. */
  id: string;
  /** Descrição pronta: "quinta, 08/10, das 15:00 às 16:00" ou "…, dia inteiro". */
  quando: string;
  /** Início local, para ordenar e conferir conflito. Dia inteiro: "AAAA-MM-DDT00:00". */
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  titulo: string | null;
  local: string | null;
  /** `transparency: transparent` no Google — aparece na agenda mas não ocupa. */
  livre: boolean;
  /** Quando o evento foi criado no Google — lembrete cujo momento é anterior a isto não sai. */
  criadoEm: Date | null;
  /** Link da videochamada (Google Meet) do evento, se houver. */
  link: string | null;
  /** Quantos convidados o evento tem (sem contar quem organiza). */
  convidados: number;
  /** A resposta de cada convidado ao convite do Google (sem quem organiza). */
  respostas?: { email: string; nome: string | null; status: "needsAction" | "accepted" | "declined" | "tentative" }[];
};

/** Um compromisso que o próprio assessor criou (linha de `assessor_compromissos`). */
export type CompromissoAssessor = {
  id: string;
  googleEventId: string;
  calendarId: string;
  titulo: string;
  inicio: Date;
  fim: Date;
  local: string | null;
  criadoPorTelefone: string;
  /** `null` = a regra da pessoa; `[]` = nenhum lembrete. */
  lembretesMinutos: number[] | null;
  criadoEm: Date;
  /** De qual conta: o telefone de quem conectou a própria agenda, ou `null`/ausente = a compartilhada do M4. */
  contaTelefone?: string | null;
  /** Os convidados por e-mail (para avisar quem marcou quando eles respondem). */
  convidados?: { nome: string; email: string }[] | null;
  /**
   * Quem recebe o «Hora de sair» (0173, 07/12): `null`/ausente = só quem marcou;
   * `[]` = ninguém («Já estamos lá»); lista = estes telefones («Todos vamos»).
   */
  rotaTelefones?: string[] | null;
};

/** Um lugar achado no Google para o local dito (nome + endereço completo). */
export type LugarAchado = { nome: string; endereco: string };

/**
 * O lugar ainda em aberto numa proposta presencial (decisão de 05/12):
 * `lugares` = as opções do «Qual destes?»; `aguardaLocal` = a pessoa tocou
 * em «Outro lugar…» e vai mandar a localização ou o endereço. Sem «sim» enquanto isso.
 */
export type LugarEmAberto = { lugares?: LugarAchado[]; aguardaLocal?: boolean };

export type PropostaCriar = LugarEmAberto & {
  acao: "criar";
  titulo: string;
  inicio: string;
  fim: string;
  local: string | null;
  descricao: string | null;
  /** `null` = a regra da pessoa; `[]` = nenhum lembrete. */
  lembretesMinutos: number[] | null;
  /** Cria o link do Google Meet no evento. (Ausente nas propostas de antes de 08/10 = não.) */
  videochamada?: boolean;
  /** Quem recebe o convite do Google por e-mail — só o dono convida. (Ausente = ninguém.) */
  convidados?: { nome: string; email: string }[];
  /**
   * 07/12 — com lugar e gente do M4: «Quem vai até lá?» (Todos vamos / Só eu vou / Já estamos lá).
   * `participantes` = quem do M4 usa o Matheus IV (recebe o «Hora de sair» com «Todos vamos»).
   */
  quemVaiEmAberto?: boolean;
  quemVai?: QuemVai;
  participantes?: { nome: string; telefone: string }[];
  conflito?: string | null;
};

export type QuemVai = "todos" | "so_eu" | "ninguem";

export type PropostaRemarcar = {
  acao: "remarcar";
  compromissoId: string;
  titulo: string;
  inicioAnterior: string;
  fimAnterior: string;
  inicio: string;
  fim: string;
  /**
   * 07/12 — reunião com alguém de fora: a situação dela (lugar, quem vai) e as
   * perguntas antes do «sim»: «Continua assim?» (Mesmo lugar / Outro lugar /
   * Virou online) e, se mudou, «Qual lugar?» e «Quem vai até quem?». No «sim», o
   * convidado reconfirma o horário novo com Confirmo / Não posso.
   * `externoContatado` = já conversou com o Matheus IV (só esse recebe mensagem).
   */
  externo?: { id: string | null; nome: string; telefone: string };
  externoContatado?: boolean;
  continuaEmAberto?: boolean;
  mudouLugar?: boolean;
  videochamada?: boolean;
  local?: string | null;
  deslocamento?: Deslocamento;
  pedirEndereco?: boolean;
  lugares?: LugarAchado[];
  aguardaLocal?: boolean;
  conflito?: string | null;
};

export type PropostaCancelar = {
  acao: "cancelar";
  compromissoId: string;
  titulo: string;
  inicio: string;
  fim: string;
  /** 07/12 — reunião com alguém de fora que já falou com o Matheus IV: ele é avisado, salvo «Sim, sem avisar». */
  externo?: { nome: string };
  avisar?: boolean;
  conflito?: string | null;
};

export type Recorrencia = "diaria" | "dias_uteis" | "semanal" | "mensal";

/** Um recado para outras pessoas — só o dono pede, e só sai com «sim». */
export type ItemRecado = {
  para: { telefone: string; nome: string }[];
  texto: string;
  /** Local "AAAA-MM-DDTHH:mm", ou `null` = sai na hora do «sim». */
  quando: string | null;
  recorrencia: Recorrencia | null;
  /**
   * "AAAA-MM-DD": nesse dia entra na lista do dono «conferir com Fulano» (uma
   * por pessoa), que fecha sozinha se a pessoa disser ao Matheus IV que fez. `null`
   * ou ausente = sem cobrança.
   */
  cobrarEm?: string | null;
};

export type PropostaRecado = { acao: "recado" } & ItemRecado;

/** Vários recados de uma vez — o combinado de uma reunião, um por pessoa — com um «sim» só. */
export type PropostaRecados = { acao: "recados"; itens: ItemRecado[] };

/**
 * Reunião com uma pessoa de FORA do M4 — só o dono. Depois do «sim», entra na
 * agenda como «a confirmar» e o dono recebe o link para mandar à pessoa.
 */
export type PropostaReuniaoExterna = LugarEmAberto & {
  acao: "reuniao_externa";
  titulo: string;
  inicio: string;
  fim: string;
  local: string | null;
  descricao: string | null;
  videochamada: boolean;
  /** `id` = já está na agenda de contatos de fora; `null` = contato novo (o Matheus IV se apresenta). */
  externo: { id: string | null; nome: string; telefone: string; daEquipe?: boolean };
  /**
   * Fluxo de 07/12 — cada etapa em aberto vira uma pergunta com botões antes do «sim»:
   * `modoEmAberto` = o dono não disse se é online ou presencial;
   * `deslocamento` ausente (presencial) = falta «Quem vai até quem?»;
   * `pedirEndereco` = «no escritório dele» sem endereço, e o dono escolheu «Pergunta a ele».
   * Propostas de antes não têm nada disso e seguem como eram (rota ao convidado).
   */
  modoEmAberto?: boolean;
  deslocamento?: Deslocamento;
  pedirEndereco?: boolean;
  /** Os conflitos de agenda achados na proposta: o resumo é refeito a cada etapa e os leva junto. */
  conflito?: string | null;
};

/** Quem vai até quem numa reunião presencial com alguém de fora: a rota vai só para quem se desloca. */
export type Deslocamento = "dono_vai" | "convidado_vem" | "encontro";

/**
 * Juntar um contato de fora a um cadastro do M4: daí em diante vale o do M4.
 * `motivo`: o que bateu — ou que a pessoa disse que são a mesma.
 */
export type PropostaConciliar = {
  acao: "conciliar";
  externo: { id: string; nome: string; telefone: string };
  pessoa: { chave: string; nome: string };
  motivo: "telefone" | "email" | "telefone_e_email" | "dito";
  mesmoNome: boolean;
};

/** Um e-mail pelo Gmail da própria pessoa (06/12). `responderA`: na mesma conversa do e-mail original. */
export type PropostaEmail = {
  acao: "email";
  para: string[];
  cc: string[];
  assunto: string;
  corpo: string;
  responderA: { threadId: string; messageId: string | null } | null;
};

/** Uma tarefa no Google Tarefas da própria pessoa (lista padrão). */
export type PropostaTarefaGoogle = { acao: "tarefa_google"; titulo: string; data: string | null; notas: string | null };

/** Escrever numa Planilha Google: acrescentar linhas ou substituir um intervalo. */
export type PropostaPlanilha = {
  acao: "planilha";
  planilhaId: string;
  titulo: string;
  intervalo: string;
  linhas: string[][];
  modo: "acrescentar" | "substituir";
};

/**
 * Gravar no Calendário do iPhone (decisão de 06/12): depois do «sim», a escrita vai
 * para a fila e quem grava é o app do Matheus IV no aparelho. Horas no relógio de SP.
 */
export type PropostaIphoneEvento = {
  acao: "iphone_evento";
  titulo: string;
  inicio: string;
  fim: string;
  local: string | null;
};

/** Gravar nos Lembretes do iPhone. `quando` local "AAAA-MM-DDTHH:mm" ou `null` = sem data; `lista` `null` = a padrão. */
export type PropostaIphoneLembrete = {
  acao: "iphone_lembrete";
  titulo: string;
  quando: string | null;
  lista: string | null;
};

export type Proposta =
  | PropostaEmail
  | PropostaTarefaGoogle
  | PropostaPlanilha
  | PropostaCriar
  | PropostaIphoneEvento
  | PropostaIphoneLembrete
  | PropostaRemarcar
  | PropostaCancelar
  | PropostaRecado
  | PropostaRecados
  | PropostaReuniaoExterna
  | PropostaConciliar;

/** Uma cobrança que espera resposta de quem fala: o que o dono pediu e quando. */
export type CombinadoAberto = {
  id: string;
  /** O pedido, como foi no recado. */
  pedido: string;
  /** Até quando (a data da cobrança). */
  data: string | null;
  deTelefone: string;
  deNome: string;
};

/** Um recado agendado (`assessor_recados`), até sair — o recorrente anda sozinho. */
export type RecadoAgendado = {
  id: string;
  deTelefone: string;
  /** Os telefones de quem recebe. */
  para: string[];
  texto: string;
  proximaEm: Date;
  recorrencia: Recorrencia | null;
};

/** Uma pendência da própria pessoa (`assessor_tarefas`). Anotada direto, sem «sim». */
export type Tarefa = {
  id: string;
  telefone: string;
  texto: string;
  /** "AAAA-MM-DD"; `null` = sem data. Na recorrente, é a próxima ocorrência. */
  data: string | null;
  /** "HH:MM"; `null` = sem hora (entra no resumo do dia, ou no aviso das 9h). */
  hora: string | null;
  recorrencia: Recorrencia | null;
  /** Cobrança: a pendência espera a resposta desta pessoa (que pode fechá-la dizendo que fez). */
  aguarda?: { telefone: string; nome: string } | null;
  /**
   * «prazo» (passou a data = atrasada) ou «lembrar» (passou a data = «ficou de
   * ontem», nunca atrasada). Ausente/`null` = prazo, como antes de 05/12.
   */
  modo?: ModoTarefa | null;
  /** Anotada sem data: o Matheus IV perguntou «Para quando?» e espera a resposta. */
  aguardaPrazo?: boolean;
  /** Quando foi anotada — a sem prazo parada há 2 semanas volta ao resumo da semana. */
  criadaEm?: Date | null;
  /** O que a pessoa anotou junto (telefone, assunto, detalhes) — Etapa 2, 05/12. */
  notas?: string | null;
  /** A reunião a que a pendência pertence: aparece no lembrete dela. */
  reuniao?: ReuniaoDaTarefa | null;
};

export type ReuniaoDaTarefa = {
  /** id do evento no Google (sem prefixo). */
  eventoId: string;
  titulo: string;
  /** Início local, "AAAA-MM-DDTHH:MM". */
  inicio: string;
};

export type ModoTarefa = "prazo" | "lembrar";

export type Pendencia = {
  id: string;
  telefone: string;
  proposta: Proposta;
  resumo: string;
  expiraEm: Date;
};

export type ConfigAssessor = {
  calendarId: string;
  calendarNome: string | null;
  lembretePadraoMinutos: number;
  googleConectado: boolean;
};

/** O que cada pessoa configura no próprio assessor (`assessor_preferencias`). */
export type Preferencias = {
  /** Antecedências padrão, em minutos. `null` = o padrão da configuração; `[]` = nenhum lembrete. */
  lembretesMinutos: number[] | null;
  /** Só vale para o dono: lembrar também o que foi criado direto no Google. */
  lembrarAgendaToda: boolean;
  /** «Hora de sair» também nos eventos com endereço criados direto no Google/iPhone (0174, 07/12). */
  horaDeSairAgendaToda: boolean;
  /** "HH:MM" ou `null` (desligado). */
  resumoDia: string | null;
  resumoNoite: string | null;
  /** Sai na segunda-feira. */
  resumoSemana: string | null;
  /** Dias do resumo do dia e da noite: 1 = segunda … 7 = domingo. */
  resumoDias: number[];
};

export const PREFERENCIAS_PADRAO: Preferencias = {
  lembretesMinutos: null,
  lembrarAgendaToda: false,
  horaDeSairAgendaToda: false,
  resumoDia: null,
  resumoNoite: null,
  resumoSemana: null,
  resumoDias: [1, 2, 3, 4, 5, 6, 7],
};
