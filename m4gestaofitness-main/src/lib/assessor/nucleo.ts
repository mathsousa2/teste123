// O núcleo do assessor: o que fazer com cada mensagem. Os avisos automáticos
// (lembretes e resumos) moram em `rotinas.ts`.
//
// Não conhece Supabase, Google, Meta nem Anthropic — recebe tudo por `deps`,
// para que os testes provem a regra que importa:
//
//   🔴 a agenda só muda no ramo do «sim», a partir da proposta GRAVADA.
//      O modelo propõe; quem executa é este arquivo.

import {
  comandoDeConector,
  textoDoLinkGoogle,
  textoDosConectores,
  textoJaLigado,
  TEXTO_GOOGLE_DESLIGADO,
  TEXTO_SEM_GOOGLE,
  type ComandoGoogle,
} from "./comandos-google";
import type { ClienteGoogle, PedidoGoogle } from "./google-conectores";
import { NOMES_GASTOS, type PortasGastos } from "./ferramentas-gastos";
import { escritaDaProposta, textoDepoisDoSim, type DadosEscrita, type PortaIphone } from "./iphone";
import { fraseDoComando } from "./atalhos";
import { botoesDaProposta, LIMITE_CORPO_BOTOES, lerBotaoProposta, lerResposta } from "./confirmacao";
import { chaveDaAcao, decisaoDaProposta, type ChavePermissao, type ModoPermissao, type PermissoesGravadas } from "./permissoes";
import { DOMINIO_GOOGLE, TEMPLATE_REUNIAO_REMARCADA } from "./constantes";
import { THEO } from "./identidade";
import {
  descreverPreferencias,
  descreverQuandoRecado,
  executarFerramenta,
  juntarNomes,
  regraDaPessoa,
  resumoDaProposta,
  type PortasFerramentas,
  type ResultadoFerramenta,
} from "./ferramentas";
import {
  A_CONFIRMAR,
  avisoAoDono,
  avisoDeMudancaAoExterno,
  textoDaRemarcada,
  botoesDoConvite,
  extrairCodigo,
  lerBotao,
  pedeParaParar,
  pedidoDeEndereco,
  comoChegarDoMarcado,
  type RotaEmModelo,
  enderecoDaMensagem,
  enderecoRecebido,
  avisoDeEndereco,
  linkDeConvite,
  paramsDoConvite,
  recebidoPeloExterno,
  repasseAoDono,
  respostaAoExterno,
  reuniaoEmFrase,
  textoDoConvite,
  TEXTO_CONVITE_DE_OUTRO_NUMERO,
  TEXTO_CONVITE_NAO_ENCONTRADO,
  TEXTO_REUNIAO_CANCELADA,
  TEXTO_REUNIAO_PASSOU,
  type AcaoDoBotao,
  type Convite,
  type EstadoConvite,
  type Externo,
  type LembreteConvidado,
} from "./externos";
import type { Cartao, MensagemRecebida } from "./meta";
import { descreverQuando, proximaDepoisDeHoje, textoDaCobranca } from "./tarefas";
import {
  botoesDaCompleta,
  comoChegar,
  CORPO_PRAZO,
  dataDaOpcao,
  lerBotaoRotina,
  listaDoPrazo,
  PERGUNTA_OUTRA_DATA,
  type BotaoRotina,
  type ListaWhats,
} from "./chamadas";
import {
  CORPO_LUGAR,
  ESCOLHA_O_LUGAR,
  PERGUNTA_OUTRO_LUGAR,
  comLocal,
  lerBotaoLugar,
  listaDeLugares,
  localDaLocalizacao,
  localDoLugar,
  lugarEmAberto,
} from "./lugares";
import { paraWhatsApp, primeiroNome } from "./voz";
import { aplicarEtapa, etapaEmAberto, idDaEtapa, lerBotaoEtapa, perguntaDaEtapa, PERGUNTA_QUAL_LUGAR, RESPONDA_A_ETAPA } from "./deslocamento";
import type { Destino } from "./uber";
import { descreverAgora, descreverIntervalo, descreverLembretes, diaCurto, horaFalada, instanteDeLocal, localDeInstante, somarDias } from "./tempo";
import { podeAvisarOutros, podeContatosDeFora, type Deslocamento, type LugarAchado, type PessoaM4 } from "./tipos";
import { ehPropostaGoogle, type PortaGoogle, type PropostaGoogle } from "./ferramentas-google";
import { guardarContato, lerCartao, mesmoTelefone } from "./contatos";
import type {
  AgendaDaPessoa,
  CombinadoAberto,
  CompromissoAssessor,
  ConfigAssessor,
  ItemRecado,
  EventoAgenda,
  Pendencia,
  Preferencias,
  Proposta,
  RecadoAgendado,
  Recorrencia,
  Remetente,
  Tarefa,
} from "./tipos";

export const VALIDADE_PROPOSTA_MS = 60 * 60_000;
const JANELA_HISTORICO_MS = 12 * 3_600_000;
const LIMITE_HISTORICO = 20;
/** A janela de atendimento da Meta é de 24 h; a margem evita mandar texto livre no limite. */
export const JANELA_WHATSAPP_MS = 24 * 3_600_000 - 10 * 60_000;
/** Mensagens por número em 24 h. Acima disso o assessor para de chamar o modelo (custo). */
export const LIMITE_DIARIO = 200;

/** Os textos fixos do Matheus IV — na voz do meio-termo (08/10): cordial e profissional, sem gíria nem emoji. */
export const TEXTOS = {
  soTexto: "Por enquanto eu entendo texto e áudio. Pode escrever ou gravar o que precisa?",
  audioSilencio: "Não ouvi nada nesse áudio. Pode gravar de novo ou escrever?",
  audioFormato: "Não consegui abrir esse áudio. Pode gravar uma mensagem de voz pelo próprio WhatsApp ou escrever?",
  audioLongo: "Esse áudio passou de 10 minutos. Pode mandar um mais curto ou escrever?",
  audioFalha: "Não consegui transcrever o áudio agora. Pode escrever ou tentar de novo em alguns minutos?",
  semGoogle:
    `A agenda do Google ainda não está conectada. Para usar a sua, mande *conectar minha agenda*; a agenda do M4, quem administra conecta em ${THEO.caminhoNaTela}.`,
  googleDesconectado:
    `Perdi o acesso à agenda do Google. Se for a sua, mande *conectar minha agenda* de novo; se for a do M4, quem administra reconecta em ${THEO.caminhoNaTela}.`,
  agendaDesconectada: "Pronto, desconectei a sua agenda do Google. A partir de agora uso a agenda do M4.",
  semAgendaPropria: "Você não tem agenda própria conectada; já uso a agenda do M4.",
  falhaTecnica: "Tive um problema técnico e não consegui responder. Pode enviar de novo em alguns minutos?",
  recusa: "Não posso ajudar com esse pedido. Eu cuido da agenda, das pendências e dos recados.",
  naoEntendi: "Não entendi o pedido. Pode escrever de outro jeito?",
  descartada: "Certo, deixei como estava.",
  semSim: "_Fiz sem pedir «sim» porque está assim nas suas permissões._",
  sempreGravado: "_Daqui em diante marco compromisso sem convidados direto, sem pedir «sim». Para voltar a perguntar: M4 → Conta → Matheus IV → Permissões._",
  botaoVencido: "Esse botão é de uma proposta que já não está valendo; não fiz nada. Se ainda quiser, me peça de novo.",
  avisoVencido: "Não achei mais os detalhes desse aviso. Me pergunte o que precisa que eu procuro agora.",
  pendenciaFechada: "Essa pendência já não está aberta (feita ou tirada da lista); não mudei nada.",
  naoConcilia: "Certo: não são a mesma pessoa. Não pergunto de novo.",
  limite:
    "Você chegou ao limite de mensagens das últimas 24 horas. Volto a responder mais tarde; os lembretes e resumos continuam saindo.",
} as const;

/** O verbo de cada proposta: «confira antes de eu marcar», «Posso marcar?». */
function verboDa(p: Proposta): string {
  if (p.acao === "criar" || p.acao === "reuniao_externa") return "marcar";
  if (p.acao === "remarcar") return "remarcar";
  if (p.acao === "cancelar") return "cancelar";
  if (p.acao === "conciliar") return "juntar";
  if (p.acao === "tarefa_google") return "criar";
  if (p.acao === "planilha") return "escrever";
  if (p.acao === "iphone_evento" || p.acao === "iphone_lembrete") return "gravar no seu iPhone";
  return "mandar";
}

/**
 * A mensagem de confirmação: o cabeçalho (com o nome, se a IA não escreveu
 * nada antes), o resumo LITERAL da proposta e a pergunta que pede exatamente
 * «sim» ou «não». O resumo e a pergunta são a trava — não variam com o tom.
 */
/**
 * A frase da IA antes do resumo sai quando só repete o pedido de confirmação
 * (08/12: «O cancelamento… está aguardando o seu «sim».» antes de «Posso cancelar?»).
 */
export function fraseQueAcrescenta(texto: string): string {
  const t = texto.trim();
  return /\b(sim|confirm\w*|confira|aguard\w*)\b/i.test(t) ? "" : t;
}

export function mensagemDeConfirmacao(nome: string, textoDaIaBruto: string, proposta: Proposta, resumo: string): string {
  const textoDaIa = fraseQueAcrescenta(textoDaIaBruto);
  const verbo = verboDa(proposta);
  const cabecalho = textoDaIa ? `Confira antes de eu ${verbo}:` : `${primeiroNome(nome)}, confira antes de eu ${verbo}:`;
  const pergunta = proposta.acao === "reuniao_externa" ? `marcar e chamar ${primeiroNome(proposta.externo.nome)} para confirmar` : verbo;
  return [textoDaIa, cabecalho, resumo, `Posso ${pergunta}? Responda *sim* ou *não*.`].filter(Boolean).join("\n\n");
}

/** Dentro da janela de 24 h: um botão com link e/ou o pino do mapa junto do texto livre; fora, o modelo próprio. */
export type ExtraDoAviso = {
  acao?: { rotulo: string; url: string };
  endereco?: string;
  nomeDoLocal?: string;
  /** Fora da janela: o modelo próprio deste aviso (no lugar do recado), se houver um que sirva. */
  modelo?: LembreteConvidado;
};

export type Envio = { ok: boolean; wamid?: string | null; erro?: string };

export class ErroAgenda extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** O Google recusou o refresh token: a conexão precisa ser refeita. */
    readonly desconectado = false,
  ) {
    super(message);
  }
}

export interface AgendaGoogle {
  listarEventos(calendarId: string, inicio: Date, fim: Date): Promise<EventoAgenda[]>;
  /** Um evento pelo id, ou `null` se não existe (ou foi cancelado). */
  buscarEvento(calendarId: string, eventId: string): Promise<EventoAgenda | null>;
  /** `lembretesMinutos`: os avisos do próprio Google, iguais aos do WhatsApp; `[]` = nenhum. */
  /**
   * `videochamada` cria o link do Meet; `convidados` (e-mails) recebem o convite
   * do Google. Devolve o link, ou `null` se não pediu (ou o Google ainda não deu).
   */
  criarEvento(
    calendarId: string,
    e: {
      titulo: string;
      inicio: string;
      fim: string;
      local: string | null;
      descricao: string;
      lembretesMinutos: number[];
      videochamada: boolean;
      convidados: string[];
    },
  ): Promise<{ id: string; inicio: Date; fim: Date; link: string | null }>;
  /** Troca só o título (tirar o «[a confirmar]» quando a pessoa de fora confirma). */
  renomearEvento(calendarId: string, eventId: string, titulo: string): Promise<void>;
  /** Troca só o local (o endereço que o convidado mandou, 07/12). Opcional nos testes antigos. */
  trocarLocalEvento?(calendarId: string, eventId: string, local: string): Promise<void>;
  /** Põe o Meet no evento e tira o lugar (remarcação que «virou online», 07/12); devolve o link. */
  virarOnline?(calendarId: string, eventId: string): Promise<string | null>;
  /** Mover e cancelar avisam os convidados por e-mail (o Google faz). */
  moverEvento(calendarId: string, eventId: string, inicio: string, fim: string): Promise<{ inicio: Date; fim: Date }>;
  cancelarEvento(calendarId: string, eventId: string): Promise<void>;
}

export type TurnoHistorico = { papel: "user" | "assistant"; texto: string };

export type EntradaConversa = {
  historico: TurnoHistorico[];
  /** Mensagem de sistema do turno: agora, quem fala, proposta aguardando. */
  contexto: string;
  executar(nome: string, entrada: unknown): Promise<ResultadoFerramenta>;
  /** Quem fala — só para registrar o gasto da IA por pessoa. */
  telefone?: string;
};

export type RespostaConversa = { texto: string; recusou: boolean };

/** O áudio virou texto — ou o motivo de não ter virado. */
export type Transcricao =
  | { ok: true; texto: string }
  | { ok: false; motivo: "silencio" | "formato" | "longo" | "falha"; detalhe?: string };

const RESPOSTA_AUDIO: Record<Exclude<Transcricao, { ok: true }>["motivo"], string> = {
  silencio: TEXTOS.audioSilencio,
  formato: TEXTOS.audioFormato,
  longo: TEXTOS.audioLongo,
  falha: TEXTOS.audioFalha,
};

export interface DepsAssessor {
  agora(): Date;
  buscarRemetente(de: string): Promise<Remetente | null>;
  /** `false` quando o `wamid` já foi visto: reentrega da Meta, não processar de novo. */
  registrarEntrada(m: MensagemRecebida, telefone: string, estado: "recebida" | "ignorada", guardarTexto: boolean): Promise<boolean>;
  marcarEntrada(wamid: string, estado: "respondida" | "erro" | "ignorada", erro?: string): Promise<void>;
  /** Mensagens que este número mandou nas últimas 24 h (inclui a atual). */
  contarEntradas24h(telefone: string, agora: Date): Promise<number>;
  config(): Promise<ConfigAssessor>;
  /** Mensagens anteriores (sem a atual), da mais antiga para a mais nova. */
  historico(telefone: string, desde: Date, limite: number, ignorarWamid: string): Promise<{ direcao: "entrada" | "saida"; texto: string }[]>;
  /** O texto de uma mensagem desta conversa, pelo `wamid` (a que a pessoa citou ao responder). */
  mensagemCitada?(telefone: string, wamid: string): Promise<string | null>;
  /** A proposta aguardando, se houver e não tiver vencido (as vencidas viram 'expirada'). */
  pendenciaAguardando(telefone: string, agora: Date): Promise<Pendencia | null>;
  /** Troca o estado só se ele ainda for `de`. `false` = alguém chegou antes. */
  moverPendencia(id: string, de: "aguardando" | "confirmada", para: "confirmada" | "descartada" | "falhou", erro?: string): Promise<boolean>;
  registrarProposta(telefone: string, proposta: Proposta, resumo: string, expiraEm: Date): Promise<void>;
  descartarProposta(telefone: string): Promise<boolean>;
  /** As permissões gravadas desta pessoa (`assessor_permissoes`). `null` = não deu para ler — vale o padrão, que sempre pergunta. */
  permissoes(telefone: string): Promise<PermissoesGravadas | null>;
  /** Grava uma permissão pelo WhatsApp (o botão «Sim, sempre»). */
  salvarPermissao(telefone: string, chave: ChavePermissao, modo: ModoPermissao): Promise<void>;
  /** Os compromissos do assessor numa conta: a de uma pessoa, ou `null` = a do M4. */
  listarCompromissos(inicio: Date, fim: Date, conta: string | null): Promise<CompromissoAssessor[]>;
  buscarCompromisso(id: string): Promise<CompromissoAssessor | null>;
  buscarCompromissoPorEvento(googleEventId: string): Promise<CompromissoAssessor | null>;
  gravarCompromisso(c: Omit<CompromissoAssessor, "id" | "criadoEm">): Promise<void>;
  preferencias(telefone: string): Promise<Preferencias>;
  salvarPreferencias(telefone: string, parcial: Partial<Preferencias>): Promise<Preferencias>;
  alterarLembreteCompromisso(id: string, minutos: number[] | null): Promise<void>;
  alterarLembreteGoogle(calendarId: string, googleEventId: string, minutos: number[] | null, telefone: string): Promise<void>;
  /** Quem pode RECEBER recado: cadastro do M4 com telefone + números do Matheus IV. */
  contatos(): Promise<{ telefone: string; nome: string }[]>;
  /** Quem pode receber CONVITE do Google: as pessoas aprovadas do M4, com o e-mail do cadastro. */
  pessoasComEmail(): Promise<{ nome: string; email: string }[]>;
  /** As cobranças abertas que esperam resposta DESTE telefone (de qualquer dono). */
  combinadosAguardando(telefone: string): Promise<CombinadoAberto[]>;
  /**
   * As linhas de quem é de fora com este número (`from` da Meta, com ou sem o
   * nono dígito) — de TODOS os donos: a mesma pessoa pode estar na agenda de
   * contatos de mais de uma pessoa do M4.
   */
  buscarExternos(de: string): Promise<Externo[]>;
  buscarExternoPorId(id: string): Promise<Externo | null>;
  /** TODOS os contatos de fora DESTA pessoa — inclusive os esquecidos e os juntados ao M4. */
  externos(criadoPor: string): Promise<Externo[]>;
  /**
   * Grava na agenda de fora de `criadoPor` (único por dono e telefone), ou
   * atualiza o nome — e o e-mail, se veio. Um esquecido volta. Herda das outras
   * linhas do telefone o `wa_id` e o «não receber mais».
   */
  salvarExterno(e: { nome: string; telefone: string; email?: string | null; criadoPor: string }): Promise<Externo>;
  atualizarExterno(id: string, campos: { apresentadoEm: Date }): Promise<void>;
  /** O que é do TELEFONE vale em todas as linhas dele: o `wa_id` e o «não receber mais». */
  atualizarPorTelefone(telefone: string, campos: { waId?: string; bloqueadoEm?: Date | null }): Promise<void>;
  /** Tira da lista de fora (a linha fica). */
  esquecerExterno(id: string): Promise<void>;
  /** Junta ao cadastro do M4 (`chave`: 'perfil:<uuid>' ou 'numero:<telefone>'). */
  vincularExterno(id: string, chave: string): Promise<void>;
  /** O dono disse que NÃO são a mesma pessoa: não se pergunta de novo. */
  recusarConciliacao(id: string, chave: string): Promise<void>;
  /** O convite mais recente com qualquer destas linhas — a quem repassar o que a pessoa escreve. */
  ultimoConviteCom(externoIds: string[]): Promise<Convite | null>;
  /** O cadastro do M4: os perfis aprovados e a lista do Matheus IV. */
  pessoasDoM4(): Promise<PessoaM4[]>;
  criarConvite(c: {
    externoId: string;
    compromissoId: string;
    criadoPor: string;
    deslocamento?: Deslocamento | null;
    aguardaEndereco?: boolean;
  }): Promise<Convite>;
  /**
   * O convidado mandou o endereço que o dono pediu (07/12): vira o local do
   * compromisso (no banco) e o convite deixa de esperar. O evento do Google é
   * trocado à parte, pela agenda. Opcional: sem ele, o endereço só vai ao dono.
   */
  gravarEnderecoDoConvite?(conv: Convite, compromissoId: string, local: string): Promise<void>;
  buscarConvite(id: string): Promise<Convite | null>;
  buscarConvitePorCodigo(codigo: string): Promise<Convite | null>;
  convitesDoCompromisso(compromissoId: string): Promise<Convite[]>;
  /**
   * `deslocamento`/`aguardaEndereco` mudam na remarcação (07/12); `zerarAvisos` limpa o
   * «link enviado» e a cobrança, para o lembrete e a cobrança saírem de novo no horário novo.
   */
  atualizarConvite(
    id: string,
    campos: { estado: EstadoConvite; deslocamento?: Deslocamento | null; aguardaEndereco?: boolean; zerarAvisos?: boolean },
  ): Promise<void>;
  /** O número do Matheus IV como as pessoas o veem — para o link wa.me. `null` = não deu para saber. */
  numeroDoTheo(): Promise<string | null>;
  /** Mensagem com botões (só dentro da janela de 24 h, aberta por quem escreveu). */
  enviarBotoes(para: string, corpo: string, botoes: { id: string; titulo: string }[], citar?: string): Promise<Envio>;
  /** Mensagem com lista de opções (só dentro da janela) — o «Para quando?». */
  enviarLista(para: string, corpo: string, lista: ListaWhats, citar?: string): Promise<Envio>;
  /** Um aviso das rotinas (o «Ver…» de uma chamada): de quem é e a versão completa guardada. */
  buscarAviso(id: string): Promise<{ telefone: string; tipo: string; chave: string; completo: string | null } | null>;
  /**
   * O convite de reunião a quem é de fora, escrito pelo Matheus IV: `corpo` com
   * os `botoes` se a pessoa escreveu nas últimas 24 h; fora disso, o template
   * de convite com `params` e os ids dos botões como payload. Registra a saída.
   */
  /** `modelo`: fora da janela, este modelo (com os payloads dos botões, na ordem) no lugar do de convite. */
  convidarExterno(e: Externo, corpo: string, params: string[], botoes: { id: string; titulo: string }[], modelo?: string): Promise<Envio>;
  /** Para quem é de fora: texto livre na janela de 24 h; fora dela, o template de recado (`deNome`, `texto`). */
  enviarAoExterno(e: Externo, deNome: string, texto: string, livre?: string, extra?: ExtraDoAviso): Promise<Envio>;
  anotarTarefa(telefone: string, t: Omit<Tarefa, "id" | "telefone">): Promise<Tarefa>;
  /** Os gastos pessoais de UMA pessoa (ausente = canal sem gastos). */
  gastos?(telefone: string): PortasGastos;
  /**
   * Manda o relatório de gastos do mês (planilha + gráfico) a quem pediu, dentro
   * da janela de 24 h — a pessoa acabou de escrever. Registra as saídas.
   */
  enviarRelatorioGastos?(para: string, telefone: string, nome: string, mes: string): Promise<Envio>;
  listarTarefas(telefone: string): Promise<Tarefa[]>;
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
  /** Manda o recado agora: texto livre se a janela de 24 h do destinatário está aberta, senão o template. */
  /**
   * `livre`: o texto em texto livre, quando não é um recado comum (a resposta a
   * uma cobrança); sem ele, «Olá, Eric! Gustavo pediu para avisar: …». Fora da
   * janela de 24 h vai o template, com `deNome` e `texto`. `deFora`: o aviso
   * vem de quem é de FORA do M4 — fica no `m4_recado` (o `_v2` diz «recado
   * interno»).
   */
  enviarRecado(para: { telefone: string; nome: string }, deNome: string, texto: string, livre?: string, deFora?: boolean): Promise<Envio>;
  agendarRecado(r: { de: string; para: string[]; texto: string; proximaEm: Date; recorrencia: Recorrencia | null }): Promise<void>;
  listarRecados(deTelefone: string): Promise<RecadoAgendado[]>;
  /** Só o agendado DESTE remetente; `false` se não achou. Nada se apaga: vira `cancelado`. */
  cancelarRecado(id: string, deTelefone: string): Promise<boolean>;
  remarcarCompromisso(id: string, inicio: Date, fim: Date): Promise<void>;
  /** O lugar novo de uma reunião remarcada (07/12); `null` = virou online. Opcional nos testes antigos. */
  trocarLocalDoCompromisso?(id: string, local: string | null): Promise<void>;
  cancelarCompromisso(id: string, quando: Date): Promise<void>;
  /** A agenda do Google de uma conta: o telefone de quem conectou a própria, ou `null` = a do M4. */
  agendaDa(conta: string | null): AgendaGoogle;
  /** A agenda PRÓPRIA desta pessoa, se ela conectou (e não desconectou). */
  contaGoogle(telefone: string): Promise<{ email: string; calendarId: string } | null>;
  /**
   * A conta Google desta pessoa (qualquer conector ligado) e as APIs dela.
   * Opcional: sem ela, as ferramentas do Google dizem que o conector não está ligado.
   */
  googleDaPessoa?(telefone: string): Promise<PortaGoogle | null>;
  /** Cria o link de uso único (10 min) para a pessoa conectar a própria agenda. */
  conectarAgenda(telefone: string): Promise<string>;
  /** Desliga a agenda própria (e revoga no Google). `false` = não havia. */
  desconectarAgenda(telefone: string): Promise<boolean>;
  /**
   * O link de um conector do Google pedido pelo WhatsApp (08/12): o cliente é o
   * da conta já ligada, ou o do e-mail do cadastro. `indisponivel` = esse login não está configurado.
   */
  linkDoGoogle?(telefone: string, pedido: PedidoGoogle): Promise<{ url: string; cliente: ClienteGoogle } | { indisponivel: string }>;
  conversar(e: EntradaConversa): Promise<RespostaConversa>;
  /** Baixa o áudio da Meta e transcreve. O áudio não é guardado. */
  transcreverAudio(midia: { id: string; mimeType: string | null }): Promise<Transcricao>;
  /** Grava a transcrição como o texto da mensagem de entrada (vira histórico). */
  guardarTranscricao(wamid: string, texto: string): Promise<void>;
  /** `citar`: o wamid da mensagem que a resposta cita (resposta fora de ordem). */
  enviar(para: string, texto: string, citar?: string): Promise<Envio>;
  registrarSaida(telefone: string, texto: string, envio: Envio): Promise<void>;
  /** Lugares no Google para um local dito (até 5); opcional — sem ele, o local fica como foi dito. */
  buscarLugares?(texto: string): Promise<LugarAchado[]>;
  /** Destinos no Google com coordenada (até 5), para a corrida do Uber; opcional — sem ele, o Uber fica indisponível. */
  buscarDestinos?(texto: string): Promise<Destino[]>;
  /** O pino do mapa (só dentro da janela); opcional — o app não tem. */
  enviarLocal?(para: string, endereco: string, nome: string): Promise<Envio>;
  /** Modelo com botões de link (a rota com Maps e Waze, 07/12); opcional — sem ele, vai o link curto. */
  /** `reserva`: o modelo antigo e os params dele, se o `_v2` ainda não foi aprovado na Meta. */
  enviarTemplateComLinks?(para: string, nome: string, params: string[], sufixos: string[], reserva?: { nome: string; params: string[] }): Promise<Envio>;
  /** O espelho do iPhone desta pessoa (Calendário, Contatos, Lembretes); opcional — sem ele, «não conectado». */
  iphone?(telefone: string): PortaIphone;
  /** Põe na fila uma escrita aprovada com «sim»; quem grava é o app do Matheus IV no iPhone. */
  enfileirarEscritaIphone?(telefone: string, pendenciaId: string, dados: DadosEscrita): Promise<void>;
  /** Reage com um emoji à mensagem recebida (só dentro da janela). */
  reagir(para: string, wamid: string, emoji: string): Promise<Envio>;
  /** Chegou mensagem DESTA pessoa depois desta? (então a resposta cita a que responde). */
  temEntradaMaisNova(telefone: string, wamid: string): Promise<boolean>;
}

function quando(inicio: Date, fim: Date) {
  return descreverIntervalo(localDeInstante(inicio), localDeInstante(fim));
}

function contextoDoTurno(
  agora: Date,
  r: Remetente,
  cfg: ConfigAssessor,
  ag: AgendaDaPessoa,
  prefs: Preferencias,
  pend: Pendencia | null,
  combinados: CombinadoAberto[],
  cartao: string | null = null,
  esperandoData: Tarefa | null = null,
): string {
  const linhas = [
    `Agora: ${descreverAgora(agora)} (horário de São Paulo).`,
    `Quem está falando: ${r.nome} (papel: ${r.papel}).`,
    ag.conta
      ? `Agenda: a PRÓPRIA desta pessoa (${ag.nome}) — ela vê e mexe em tudo nela.`
      : `Agenda: «${ag.nome}», a do M4${ag.visaoCompleta ? "" : " — esta pessoa só vê ocupado/livre e mexe só no que ela marcou"}.`,
    `Pode mandar recados e convites a outras pessoas: ${podeAvisarOutros(r) ? "sim" : "não (quem administra o M4 libera no painel)"}.`,
    `Contatos e reuniões com quem é de fora do M4: ${podeContatosDeFora(r) ? "sim" : "não (quem administra o M4 libera no painel)"}.`,
    `Configuração desta pessoa:\n${descreverPreferencias(prefs, cfg, ag.visaoCompleta)}`,
  ];
  if (cartao) {
    linhas.push(
      `O SISTEMA já tratou o cartão de contato desta mensagem (a pessoa recebe esta frase antes da sua resposta): «${cartao}». Não chame guardar_contato para ele; se a pessoa quiser marcar com quem está no cartão, use o telefone dele.`,
    );
  }
  if (pend) {
    linhas.push(
      `Proposta aguardando confirmação desta pessoa:\n${pend.resumo}`,
      "Se ela pedir um ajuste, chame a ferramenta propor_* de novo — a nova proposta substitui esta. Se ela desistir, chame descartar_proposta.",
    );
  } else {
    linhas.push("Nenhuma proposta aguardando confirmação.");
  }
  if (esperandoData) {
    linhas.push(
      `Pendência esperando a data (o Matheus IV acabou de perguntar «Para quando?»): id ${esperandoData.id} — «${esperandoData.texto}». Se esta mensagem trouxer a data ou o prazo dela («até dia 20», «15 de janeiro», «sexta que vem»), chame remarcar_pendencia com esse id; «sem prazo» = data null. Se for outro assunto, siga o outro assunto.`,
    );
  }
  if (combinados.length) {
    linhas.push(
      "Pedidos que esperam resposta desta pessoa (se ela disser que fez, chame responder_combinado com feito=true; se pedir para avisar outra coisa a quem pediu — atraso, dúvida —, feito=false com a mensagem dela):",
      ...combinados.map(
        (c) => `- id ${c.id}: de ${c.deNome} — «${c.pedido}»${c.data ? ` (prazo: ${diaCurto(c.data)})` : ""}`,
      ),
    );
  }
  return linhas.join("\n");
}

/** O texto da pessoa com a mensagem que ela citou na frente (cortada em 600 caracteres). */
export function comCitacao(texto: string, citada: string | null): string {
  if (!citada?.trim()) return texto;
  const c = citada.replace(/\s+/g, " ").trim();
  return `[Respondendo à mensagem: «${c.length > 600 ? `${c.slice(0, 600)}…` : c}»]\n${texto}`;
}

function montarHistorico(
  anteriores: { direcao: "entrada" | "saida"; texto: string }[],
  atual: string,
): TurnoHistorico[] {
  const turnos: TurnoHistorico[] = [];
  for (const m of [...anteriores, { direcao: "entrada" as const, texto: atual }]) {
    const papel = m.direcao === "entrada" ? "user" : "assistant";
    if (turnos.length === 0 && papel === "assistant") continue; // a conversa começa pela pessoa
    const ultimo = turnos[turnos.length - 1];
    if (ultimo && ultimo.papel === papel) ultimo.texto += `\n${m.texto}`;
    else turnos.push({ papel, texto: m.texto });
  }
  return turnos;
}

/** Executa a proposta confirmada. Só é chamada no ramo do «sim». */
/**
 * Manda (ou agenda) UM recado e, se ele cobra, põe na lista de quem pediu
 * «conferir com Fulano» — uma por pessoa que recebeu (quem não recebeu não
 * tem o que cobrar). Devolve a frase do que aconteceu.
 */
async function executarItemRecado(
  item: ItemRecado,
  r: Remetente,
  deps: DepsAssessor,
): Promise<{ frase: string; saiu: boolean; erros: string[] }> {
  const nomes = item.para.map((d) => d.nome);
  let recebem = item.para;
  let frase: string;
  const erros: string[] = [];
  if (item.quando != null) {
    await deps.agendarRecado({
      de: r.telefone,
      para: item.para.map((d) => d.telefone),
      texto: item.texto,
      proximaEm: instanteDeLocal(item.quando)!,
      recorrencia: item.recorrencia,
    });
    frase = `Combinado: aviso ${juntarNomes(nomes)} ${item.recorrencia ? "" : "na "}${descreverQuandoRecado(item.quando, item.recorrencia)}.`;
  } else {
    const deNome = r.nome.split(" ")[0];
    const envios = await Promise.all(item.para.map((d) => deps.enviarRecado(d, deNome, item.texto)));
    recebem = item.para.filter((_, i) => envios[i].ok);
    const naoForam = item.para.filter((_, i) => !envios[i].ok).map((d) => d.nome);
    for (const e of envios) if (!e.ok && e.erro) erros.push(e.erro);
    if (recebem.length === 0) return { frase: `Não consegui avisar ${juntarNomes(nomes)}.`, saiu: false, erros };
    frase = naoForam.length
      ? `Recado enviado para ${juntarNomes(recebem.map((d) => d.nome))}. Não consegui avisar ${juntarNomes(naoForam)}.`
      : `Recado enviado para ${juntarNomes(recebem.map((d) => d.nome))}.`;
  }
  if (item.cobrarEm && recebem.length) {
    try {
      for (const d of recebem) {
        await deps.anotarTarefa(r.telefone, {
          texto: textoDaCobranca(d.nome, item.texto),
          data: item.cobrarEm,
          hora: null,
          recorrencia: null,
          aguarda: { telefone: d.telefone, nome: d.nome },
        });
      }
      frase += ` Cobrança anotada para ${diaCurto(item.cobrarEm)}: conferir com ${juntarNomes(recebem.map((d) => d.nome))}.`;
    } catch (e) {
      // O recado SAIU: dizer «falhou» faria a pessoa mandar de novo.
      console.error("[assessor] recado saiu, cobrança não foi anotada", { erro: String(e) });
      frase += " Mas não consegui anotar a cobrança — anote você, se quiser.";
    }
  }
  return { frase, saiu: true, erros };
}

/**
 * Remarcou ou cancelou: avisa quem é de fora e já conversou com o Matheus IV (convite
 * enviado ou confirmado). Quem nunca tocou no link não recebe nada — seria a
 * mensagem a frio; o convite dele só fica cancelado. Devolve « Avisei X.» ou «».
 */
async function avisarQuemEDeFora(
  compromissoId: string,
  acao: "remarcar" | "cancelar",
  quandoNovo: string,
  r: Remetente,
  deps: DepsAssessor,
  avisar = true,
): Promise<string> {
  const avisados: string[] = [];
  for (const conv of await deps.convitesDoCompromisso(compromissoId)) {
    const antes = conv.estado;
    if (acao === "cancelar") await deps.atualizarConvite(conv.id, { estado: "cancelado" });
    if (!avisar || (antes !== "enviado" && antes !== "confirmado")) continue;
    const ext = await deps.buscarExternoPorId(conv.externoId);
    if (!ext || ext.bloqueadoEm) continue;
    const livre = avisoDeMudancaAoExterno(acao, ext.nome, r.nome, quandoNovo);
    const curto = acao === "cancelar" ? `precisou cancelar a reunião de ${quandoNovo}.` : `remarcou a reunião para ${quandoNovo}.`;
    const envio = await deps.enviarAoExterno(ext, primeiroNome(r.nome), curto, livre);
    if (envio.ok) avisados.push(ext.nome);
  }
  return avisados.length ? ` Avisei ${juntarNomes(avisados)}.` : "";
}

/**
 * Remarcou uma reunião com alguém de fora (07/12): o lugar novo (ou o Meet), quem vai
 * até quem, e o horário novo para ele reconfirmar com Confirmo / Não posso — a agenda
 * volta a «a confirmar» até a resposta. Quem nunca falou com o Matheus IV não recebe
 * nada (seria mensagem a frio). Sem os botões (modelo não aprovado), vai o aviso de antes.
 */
async function remarcarComFora(
  p: Extract<Proposta, { acao: "remarcar" }>,
  c: CompromissoAssessor,
  mv: { inicio: Date; fim: Date },
  r: Remetente,
  deps: DepsAssessor,
): Promise<string> {
  const agenda = deps.agendaDa(c.contaTelefone ?? null);
  const online = Boolean(p.videochamada);
  const local = online ? null : (p.local ?? null);
  const notas: string[] = [];
  if (p.mudouLugar) {
    if (online) {
      const link = agenda.virarOnline ? await agenda.virarOnline(c.calendarId, c.googleEventId).catch(() => null) : null;
      if (!link) notas.push("O Google não devolveu o link do Meet agora; confira no evento, no Google Agenda.");
    } else if (local && agenda.trocarLocalEvento) {
      await agenda.trocarLocalEvento(c.calendarId, c.googleEventId, local).catch((e) => {
        console.error("[assessor] remarcação: o Google não trocou o local", { evento: c.googleEventId, erro: String(e) });
      });
    }
    if (deps.trocarLocalDoCompromisso) await deps.trocarLocalDoCompromisso(c.id, local);
  }
  const quandoNovo = quando(mv.inicio, mv.fim);
  const deslocamento = online ? null : (p.deslocamento ?? null);
  const aguardaEndereco = Boolean(!online && p.pedirEndereco && !local);
  let reconfirma = false;
  let avisado = false;
  for (const conv of await deps.convitesDoCompromisso(c.id)) {
    const contatado = conv.estado === "enviado" || conv.estado === "confirmado";
    await deps.atualizarConvite(conv.id, { estado: conv.estado, deslocamento, aguardaEndereco, zerarAvisos: true });
    if (!contatado) continue;
    const ext = await deps.buscarExternoPorId(conv.externoId);
    if (!ext || ext.bloqueadoEm) continue;
    const o = { nomeExterno: ext.nome, nomeDono: r.nome, quando: quandoNovo, online, local, donoVai: deslocamento === "dono_vai" };
    const t = textoDaRemarcada(o);
    const botoes = botoesDoConvite(conv.id).filter((b) => lerBotao(b.id)?.acao !== "parar");
    const envio = await deps.convidarExterno(ext, t.corpo, t.params, botoes, TEMPLATE_REUNIAO_REMARCADA);
    if (envio.ok) {
      await deps.atualizarConvite(conv.id, { estado: "enviado" });
      reconfirma = true;
      continue;
    }
    const livre = avisoDeMudancaAoExterno("remarcar", ext.nome, r.nome, quandoNovo);
    const aviso = await deps.enviarAoExterno(ext, primeiroNome(r.nome), `remarcou a reunião para ${quandoNovo}.`, livre);
    if (aviso.ok) avisado = true;
  }
  if (reconfirma) await agenda.renomearEvento(c.calendarId, c.googleEventId, `${A_CONFIRMAR}${c.titulo}`).catch(() => {});
  const quem = primeiroNome(p.externo!.nome);
  const linha = reconfirma
    ? `Mandei para ${quem} confirmar o horário novo.`
    : avisado
      ? `Avisei ${quem} do horário novo (sem os botões para confirmar).`
      : p.externoContatado
        ? `Não consegui avisar ${quem}; vale avisar você.`
        : `${quem} ainda não abriu o convite; não mandei nada.`;
  return [`Pronto, remarquei${reconfirma ? " como *a confirmar*" : ""}: *${c.titulo}*, agora ${quandoNovo}. ${linha}`, ...notas].join("\n");
}

async function executarProposta(
  pend: Pendencia,
  r: Remetente,
  cfg: ConfigAssessor,
  ag: AgendaDaPessoa,
  prefs: Preferencias,
  deps: DepsAssessor,
): Promise<string> {
  if (!(await deps.moverPendencia(pend.id, "aguardando", "confirmada"))) {
    return "Essa proposta já tinha sido resolvida; não fiz nada de novo.";
  }
  const p = pend.proposta;
  try {
    if (p.acao === "criar") {
      const assinatura = `Marcado pelo assessor do WhatsApp (M4) a pedido de ${r.nome}.`;
      // Na agenda com que a pessoa trabalha: a própria, ou a do M4.
      const ev = await deps.agendaDa(ag.conta).criarEvento(ag.calendarId, {
        titulo: p.titulo,
        inicio: p.inicio,
        fim: p.fim,
        local: p.local,
        descricao: p.descricao ? `${p.descricao}\n\n${assinatura}` : assinatura,
        lembretesMinutos: p.lembretesMinutos ?? regraDaPessoa(prefs, cfg),
        videochamada: p.videochamada ?? false,
        convidados: (p.convidados ?? []).map((c) => c.email),
      });
      const convidados = p.convidados ?? [];
      const extras = [
        // O Google pode demorar a gerar o Meet (ou não gerar): não se promete link que não veio.
        ev.link ? `Link: ${ev.link}` : p.videochamada ? "O Google não devolveu o link do Meet agora; confira no evento, no Google Agenda." : null,
        convidados.length ? `Convite enviado por e-mail para ${juntarNomes(convidados.map((c) => c.nome))}.` : null,
        // O «sim» daqui não confirma nada: sem proposta aguardando, vai para o modelo, que propõe o recado.
        convidados.length ? "Quer que eu avise também pelo WhatsApp?" : null,
      ].filter(Boolean);
      const lembretes = p.lembretesMinutos ?? regraDaPessoa(prefs, cfg);
      const aviso = lembretes.length ? ` Mando um lembrete ${descreverLembretes(lembretes)}.` : "";
      const marcado = `Pronto, marquei: *${p.titulo}*, ${quando(ev.inicio, ev.fim)}.${aviso}${extras.length ? `\n${extras.join("\n")}` : ""}`;
      try {
        await deps.gravarCompromisso({
          googleEventId: ev.id,
          calendarId: ag.calendarId,
          contaTelefone: ag.conta,
          titulo: p.titulo,
          inicio: ev.inicio,
          fim: ev.fim,
          local: p.local,
          criadoPorTelefone: r.telefone,
          // `null` fica `null`: o compromisso segue a regra da pessoa, mesmo se ela mudar depois.
          lembretesMinutos: p.lembretesMinutos,
          // Para avisar quem marcou quando eles responderem ao convite do Google.
          convidados: p.convidados?.length ? p.convidados : null,
          // «Quem vai até lá?» (07/12): quem recebe o «Hora de sair». Sem a pergunta, só quem marcou.
          rotaTelefones:
            p.quemVai === "ninguem"
              ? []
              : p.quemVai === "todos"
                ? [r.telefone, ...(p.participantes ?? []).map((x) => x.telefone)]
                : null,
        });
      } catch (e) {
        // O evento EXISTE no Google. Dizer «falhou» faria a pessoa pedir de novo
        // e duplicar o compromisso — então se diz o que é verdade.
        console.error("[assessor] evento criado, registro falhou", { evento: ev.id, erro: String(e) });
        return `${marcado}\nMas não consegui registrá-lo aqui: para remarcar ou cancelar este, use o Google Agenda.`;
      }
      return marcado;
    }

    if (p.acao === "reuniao_externa") {
      const assinatura = `Marcado pelo Matheus IV (M4) a pedido de ${r.nome}. Convite pelo WhatsApp a ${p.externo.nome}, aguardando confirmação.`;
      const ev = await deps.agendaDa(ag.conta).criarEvento(ag.calendarId, {
        titulo: `${A_CONFIRMAR}${p.titulo}`,
        inicio: p.inicio,
        fim: p.fim,
        local: p.local,
        descricao: p.descricao ? `${p.descricao}\n\n${assinatura}` : assinatura,
        lembretesMinutos: regraDaPessoa(prefs, cfg),
        videochamada: p.videochamada,
        convidados: [],
      });
      const marcado = `Pronto, marquei como *a confirmar*: *${p.titulo}*, ${quando(ev.inicio, ev.fim)}.`;
      // Daqui em diante o evento EXISTE no Google: falha não é «nada foi alterado».
      let registrado = false;
      try {
        await deps.gravarCompromisso({
          googleEventId: ev.id,
          calendarId: ag.calendarId,
          contaTelefone: ag.conta,
          titulo: p.titulo,
          inicio: ev.inicio,
          fim: ev.fim,
          local: p.local,
          criadoPorTelefone: r.telefone,
          lembretesMinutos: null,
        });
        const comp = await deps.buscarCompromissoPorEvento(ev.id);
        if (!comp) throw new Error("compromisso gravado e não encontrado");
        registrado = true;
        let ext = await deps.salvarExterno({ nome: p.externo.nome, telefone: p.externo.telefone, criadoPor: r.telefone });
        // 08/12: alguém da equipe (sem e-mail) já conhece o Matheus IV — o convite vai sem a apresentação.
        if (p.externo.daEquipe && !ext.apresentadoEm) {
          await deps.atualizarExterno(ext.id, { apresentadoEm: deps.agora() });
          ext = { ...ext, apresentadoEm: deps.agora() };
        }
        const conv = await deps.criarConvite({
          externoId: ext.id,
          compromissoId: comp.id,
          criadoPor: r.telefone,
          ...(p.videochamada ? {} : { deslocamento: p.deslocamento ?? null, aguardaEndereco: Boolean(p.pedirEndereco && !p.local) }),
        });
        const quem = primeiroNome(ext.nome);
        // Quem pediu «não receber mais» não recebe nada a frio: só volta pelo link, que é o aceite dela.
        let motivo = `${quem} pediu para não receber mensagens do Matheus IV, então não escrevi.`;
        if (!ext.bloqueadoEm) {
          const o = {
            nomeExterno: ext.nome,
            nomeDono: r.nome,
            quando: quando(ev.inicio, ev.fim),
            online: p.videochamada,
            local: p.local,
            donoVai: !p.videochamada && p.deslocamento === "dono_vai",
          };
          const corpo = textoDoConvite({ ...o, primeiroContato: !ext.apresentadoEm });
          const envio = await deps.convidarExterno(ext, corpo, paramsDoConvite(o), botoesDoConvite(conv.id));
          if (envio.ok) {
            await deps.atualizarConvite(conv.id, { estado: "enviado" });
            if (!ext.apresentadoEm) await deps.atualizarExterno(ext.id, { apresentadoEm: deps.agora() });
            return `${marcado}\nJá mandei o convite para ${quem} pelo WhatsApp, com os botões para confirmar. Te aviso quando responder.`;
          }
          console.error("[assessor] convite direto não saiu; vai o link", { convite: conv.id, erro: envio.erro });
          motivo = `Não consegui mandar o convite direto para ${quem} agora.`;
        }
        const numero = await deps.numeroDoTheo();
        const link = numero
          ? `Mande este link para ${quem}, do seu WhatsApp:\n${linkDeConvite(numero, conv.codigo)}`
          : `Não consegui montar o link agora. Peça a ${quem} para mandar ao Matheus IV a mensagem «código ${conv.codigo}».`;
        return `${marcado}\n${motivo}\n${link}\nQuando ${quem} tocar no link e enviar a mensagem, eu peço a confirmação. Te aviso quando responder.`;
      } catch (e) {
        console.error("[assessor] reunião externa: evento criado, convite falhou", { evento: ev.id, erro: String(e) });
        const mexer = registrado ? "" : " Para remarcar ou cancelar esta, use o Google Agenda.";
        return `${marcado}\nMas não consegui criar o convite, e sem ele não há link: avise a pessoa por conta própria.${mexer}`;
      }
    }

    if (ehPropostaGoogle(p)) return await executarGoogle(p, pend, r, deps);

    if (p.acao === "conciliar") {
      try {
        await deps.vincularExterno(p.externo.id, p.pessoa.chave);
      } catch (e) {
        await deps.moverPendencia(pend.id, "confirmada", "falhou", String(e).slice(0, 500));
        return "Não consegui juntar os dois agora; nada foi alterado. Pode tentar de novo em alguns minutos?";
      }
      return `Pronto, juntei: *${p.externo.nome}* agora é *${p.pessoa.nome}*, do M4. Daqui em diante uso o cadastro do M4.`;
    }

    if (p.acao === "recado" || p.acao === "recados") {
      const itens: ItemRecado[] = p.acao === "recado" ? [p] : p.itens;
      const feitos = [];
      for (const item of itens) feitos.push(await executarItemRecado(item, r, deps));
      if (!feitos.some((f) => f.saiu)) {
        await deps.moverPendencia(pend.id, "confirmada", "falhou", feitos.flatMap((f) => f.erros).join("; ").slice(0, 500));
        return itens.length === 1
          ? "Não consegui mandar o recado agora; ninguém recebeu. Pode tentar de novo em alguns minutos?"
          : "Não consegui mandar nenhum dos recados agora; ninguém recebeu. Pode tentar de novo em alguns minutos?";
      }
      return feitos.map((f) => f.frase).join("\n");
    }

    // iPhone: o servidor não grava no aparelho — a escrita entra na fila e o app grava.
    if (p.acao === "iphone_evento" || p.acao === "iphone_lembrete") {
      try {
        if (!deps.enfileirarEscritaIphone) throw new Error("fila do iPhone indisponível");
        await deps.enfileirarEscritaIphone(r.telefone, pend.id, escritaDaProposta(p));
      } catch (e) {
        await deps.moverPendencia(pend.id, "confirmada", "falhou", String(e).slice(0, 500));
        return "Não consegui guardar o pedido para o iPhone agora; nada foi gravado. Pode tentar de novo em alguns minutos?";
      }
      return textoDepoisDoSim(p);
    }

    const c = await deps.buscarCompromisso(p.compromissoId);
    if (!c) {
      await deps.moverPendencia(pend.id, "confirmada", "falhou", "compromisso não encontrado");
      return "Esse compromisso não está mais registrado aqui; nada foi alterado.";
    }

    if (p.acao === "remarcar") {
      // Na conta em que o compromisso foi criado — não na de quem pede.
      const mv = await deps.agendaDa(c.contaTelefone ?? null).moverEvento(c.calendarId, c.googleEventId, p.inicio, p.fim);
      await deps.remarcarCompromisso(c.id, mv.inicio, mv.fim);
      if (p.externo) return remarcarComFora(p, c, mv, r, deps);
      const avisados = await avisarQuemEDeFora(c.id, "remarcar", quando(mv.inicio, mv.fim), r, deps);
      return `Pronto, remarquei: *${c.titulo}*, agora ${quando(mv.inicio, mv.fim)}.${avisados}`;
    }

    try {
      await deps.agendaDa(c.contaTelefone ?? null).cancelarEvento(c.calendarId, c.googleEventId);
    } catch (e) {
      // Já apagado direto no Google: o objetivo da pessoa está cumprido.
      if (!(e instanceof ErroAgenda && (e.status === 404 || e.status === 410))) throw e;
    }
    await deps.cancelarCompromisso(c.id, deps.agora());
    const avisar = p.avisar !== false;
    const avisados = await avisarQuemEDeFora(c.id, "cancelar", quando(c.inicio, c.fim), r, deps, avisar);
    const semAviso = !avisar && p.externo ? ` Não avisei ${primeiroNome(p.externo.nome)}.` : "";
    return `Pronto, cancelei: *${c.titulo}*, que era ${quando(c.inicio, c.fim)}.${avisados}${semAviso}`;
  } catch (e) {
    const motivo = e instanceof Error ? e.message : String(e);
    await deps.moverPendencia(pend.id, "confirmada", "falhou", motivo.slice(0, 500));
    if (e instanceof ErroAgenda && e.desconectado) return TEXTOS.googleDesconectado;
    if (e instanceof ErroAgenda && (e.status === 404 || e.status === 410)) {
      return "Esse compromisso não está mais na agenda do Google; nada foi alterado.";
    }
    console.error("[assessor] execução falhou", { acao: p.acao, motivo });
    return "Não consegui fazer isso na agenda agora; nada foi alterado. Tente de novo em alguns minutos.";
  }
}

/**
 * O que foi confirmado num conector do Google, na conta da PRÓPRIA pessoa.
 * Falhou = nada saiu (o Google não faz metade de um envio): diz isso.
 */
async function executarGoogle(p: PropostaGoogle, pend: Pendencia, r: Remetente, deps: DepsAssessor): Promise<string> {
  const g = deps.googleDaPessoa ? await deps.googleDaPessoa(r.telefone) : null;
  const falhou = async (motivo: string, texto: string) => {
    await deps.moverPendencia(pend.id, "confirmada", "falhou", motivo.slice(0, 500));
    return texto;
  };
  const precisa = p.acao === "email" ? "gmailEnviar" : p.acao === "planilha" ? "planilhasEditar" : "tarefas";
  if (!g || !g.ligados[precisa]) {
    return falhou("conector desligado", "O conector do Google para isso não está mais ligado; nada foi feito. Dá para ligar em Configurações › Conectores.");
  }
  try {
    if (p.acao === "email") {
      await g.servicos.enviarEmail({ para: p.para, cc: p.cc, assunto: p.assunto, corpo: p.corpo, responderA: p.responderA });
      return `Pronto, mandei pelo seu Gmail: *${p.assunto}*, para ${p.para.join(", ")}. Fica na sua pasta Enviados.`;
    }
    if (p.acao === "tarefa_google") {
      await g.servicos.criarTarefa({ titulo: p.titulo, data: p.data, notas: p.notas });
      return `Pronto, criei no seu Google Tarefas: *${p.titulo}*.`;
    }
    const w = await g.servicos.escreverPlanilha({ planilhaId: p.planilhaId, intervalo: p.intervalo, linhas: p.linhas, modo: p.modo });
    return `Pronto, escrevi em *${p.titulo}* (${w.intervalo}).`;
  } catch (e) {
    const motivo = e instanceof Error ? e.message : String(e);
    console.error("[assessor] conector do Google falhou", { acao: p.acao, motivo });
    if (e instanceof ErroAgenda && e.desconectado) {
      return falhou(motivo, "A sua conta Google caiu (acesso expirado ou revogado); nada foi feito. Ligue de novo em Configurações › Conectores.");
    }
    return falhou(motivo, "Não consegui fazer isso no Google agora; nada foi feito. Tente de novo em alguns minutos.");
  }
}

/**
 * «conectar minha agenda» / «desconectar minha agenda» — comandos fixos, sem
 * passar pelo modelo: são o caminho para conectar, e funcionam mesmo sem
 * agenda nenhuma. O resto é conversa.
 */
export function comandoDeAgenda(texto: string): "conectar" | "desconectar" | null {
  const t = texto
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  const m = /^(?:quero |por favor )?(des)?(?:conectar|conecta|conecte|ligar|liga|vincular|vincula) (?:a )?minha agenda(?: do google)?$/.exec(t);
  if (!m) return null;
  return m[1] ? "desconectar" : "conectar";
}

export function textoDeConexao(url: string): string {
  return (
    `Para conectar a sua agenda do Google, abra este link e entre com a sua conta @${DOMINIO_GOOGLE}:\n${url}\n\n` +
    "O link vale por 10 minutos e só funciona uma vez. Depois é só voltar aqui: eu passo a usar a sua agenda — marcar, consultar, lembretes, resumos e as anotações do Gemini das suas reuniões."
  );
}

/** O que responder a uma mensagem de texto de alguém autorizado. */
/**
 * Os botões de uma proposta aguardando: Sim e Não, e «Sim, sempre» só onde a
 * permissão aceita «permitir» e ainda não está assim. O WhatsApp e o app usam os mesmos.
 */
export function botoesDaPendencia(p: Pendencia, permissoes: PermissoesGravadas | null): { id: string; titulo: string }[] {
  // 07/12 — cancelar uma reunião com alguém de fora: avisar ou não é escolha do dono, no próprio botão.
  if (p.proposta.acao === "cancelar" && p.proposta.externo) {
    const avisar = `Sim, e avisar ${primeiroNome(p.proposta.externo.nome)}`;
    return [
      { id: `prop:${p.id}:sim`, titulo: avisar.length <= 20 ? avisar : "Sim, e avisar" },
      { id: idDaEtapa(p.id, "semaviso"), titulo: "Sim, sem avisar" },
      { id: `prop:${p.id}:nao`, titulo: "Não" },
    ];
  }
  const comSempre =
    decisaoDaProposta(p.proposta, permissoes) === "perguntar" &&
    decisaoDaProposta(p.proposta, { [chaveDaAcao(p.proposta.acao)]: "permitir" }) === "direto";
  return botoesDaProposta(p.id, comSempre);
}

/** O que vai para a pessoa: o texto e, numa proposta, os botões. */
type Resposta =
  | string
  | {
      texto: string;
      botoes?: { id: string; titulo: string }[];
      lista?: ListaWhats;
      /** Reage com este emoji à mensagem da pessoa. */
      reacao?: string;
      /** Com a reação aceita, o texto não sai (fica só no histórico). */
      soReacao?: boolean;
      /** Depois do texto, o pino do mapa deste endereço. */
      pino?: { endereco: string; nome: string };
      /** Depois do texto, a rota com os botões do Maps e do Waze (modelo); sem o modelo, o link curto e o pino. */
      rota?: RotaEmModelo & { nomeDoLocal: string };
      /** Depois do texto, o relatório de gastos deste mês ("AAAA-MM"): planilha + gráfico. */
      relatorioGastos?: string;
    };

/** A reação de «feito» (decisão de 05/12): no lugar do texto de confirmação. */
export const REACAO_FEITO = "👍";
/** Até este tamanho, a confirmação da IA cabe na reação; acima, tem mais coisa e sai também. */
const MAX_TEXTO_SO_REACAO = 140;

/**
 * O botão de uma chamada das rotinas, ou a linha do «Para quando?». Não passa
 * pela IA: o id diz o que fazer, e só vale para o aviso ou a pendência DESTA
 * pessoa.
 */
async function responderBotaoRotina(b: BotaoRotina, r: Remetente, deps: DepsAssessor): Promise<Resposta> {
  const agora = deps.agora();
  const hoje = localDeInstante(agora).slice(0, 10);
  if (b.acao === "ver") {
    const a = await deps.buscarAviso(b.avisoId);
    if (!a || a.telefone !== r.telefone || !a.completo) return TEXTOS.avisoVencido;
    if (a.tipo === "tarefa") {
      const t = await deps.buscarTarefa(a.chave.split("|")[0]);
      if (t && t.telefone === r.telefone) return { texto: a.completo, botoes: botoesDaCompleta({ tipo: "pendencia", tarefaId: t.id }) };
    }
    return a.completo;
  }
  const t = await deps.buscarTarefa(b.tarefaId);
  if (!t || t.telefone !== r.telefone) return TEXTOS.pendenciaFechada;
  if (b.acao === "feito") {
    if (t.recorrencia) {
      const proxima = proximaDepoisDeHoje(t, hoje);
      await deps.atualizarTarefa(t.id, { data: proxima });
      return { texto: `*Feito por hoje:* ${t.texto}\n_Volta ${descreverQuando({ ...t, data: proxima }, hoje)}._`, reacao: REACAO_FEITO };
    }
    await deps.atualizarTarefa(t.id, { estado: "feita" });
    return { texto: `*Feito:* ${t.texto}\n_Tirei da sua lista._`, reacao: REACAO_FEITO, soReacao: true };
  }
  if (b.acao === "cancelar") {
    // Cancelar = estado 'cancelada' (a linha fica; nada se apaga). Sem «desfazer»: não há esse padrão no Matheus IV.
    await deps.atualizarTarefa(t.id, { estado: "cancelada" });
    return `*Cancelei:* ${t.texto}${t.recorrencia ? "\n_As próximas vezes também._" : ""}`;
  }
  if (b.acao !== "prazo") {
    // «Lembrar em 1 h»: daqui a 1 h, nos 5 min redondos seguintes (o cron passa a cada 5 min).
    const em = new Date(Math.ceil((agora.getTime() + 60 * 60_000) / 300_000) * 300_000);
    const local = localDeInstante(em);
    await deps.atualizarTarefa(t.id, { data: local.slice(0, 10), hora: local.slice(11, 16) });
    return `*Combinado.* Te lembro às ${horaFalada(local.slice(11, 16))}${local.slice(0, 10) === hoje ? "" : " de amanhã"}:\n${t.texto}`;
  }
  const data = dataDaOpcao(b.opcao, hoje);
  if (data === undefined) {
    await deps.atualizarTarefa(t.id, { aguardaPrazo: true });
    return PERGUNTA_OUTRA_DATA;
  }
  await deps.atualizarTarefa(t.id, { data, aguardaPrazo: false });
  return `${t.texto}\n${textoDoPrazo(data, hoje, t.modo === "lembrar")}`;
}

/** «*Prazo:* até sexta, 11/12.» · «*Te lembro:* amanhã.» · «*Sem prazo.* …». */
export function textoDoPrazo(data: string | null, hoje: string, lembrar: boolean): string {
  if (data == null) return "*Sem prazo.* _Aparece no resumo da semana._";
  const dia = data === hoje ? "hoje" : data === somarDias(hoje, 1) ? "amanhã" : diaCurto(data);
  return lembrar ? `*Te lembro:* ${dia}.` : `*Prazo:* ${data === hoje || data === somarDias(hoje, 1) ? dia : `até ${dia}`}.`;
}

/**
 * Marcado com local presencial: a rota (Google Maps e Waze) no texto e o pino
 * logo depois (decisão de 05/12). Só quando marcou de fato.
 */
function comRota(p: Proposta, feito: string, nome: string): Resposta {
  if ((p.acao !== "criar" && p.acao !== "reuniao_externa") || p.videochamada || !p.local) return feito;
  // A rota vai só a quem se desloca (07/12): se o convidado vem até o dono, o dono não precisa dela.
  if (p.acao === "reuniao_externa" && p.deslocamento === "convidado_vem") return feito;
  if (p.acao === "criar" && p.quemVai === "ninguem") return feito;
  const i = feito.indexOf("Pronto, marquei");
  if (i < 0) return feito;
  // 07/12: os dois botões (Maps e Waze) só cabem num modelo — vai logo depois do texto, sem link escrito nele.
  const quando = `${diaCurto(p.inicio)}, às ${horaFalada(p.inicio.slice(11, 16))}`;
  return { texto: feito, rota: { ...comoChegarDoMarcado(nome, p.titulo, quando, p.local), nomeDoLocal: p.titulo } };
}

/** O lugar escolhido (lista ou 📎): grava a proposta com ele e mostra o resumo com o «sim» — ou faz, se a permissão dispensa. */
async function fecharLugar(
  pend: Pendencia,
  local: string,
  r: Remetente,
  cfg: ConfigAssessor,
  ag: AgendaDaPessoa,
  prefs: Preferencias,
  permissoes: PermissoesGravadas | null,
  deps: DepsAssessor,
): Promise<Resposta> {
  const novo = comLocal(pend.proposta, pend.resumo, local);
  // Reunião com alguém de fora: o resumo é refeito (a lista de mensagens depende do lugar e de quem vai).
  const np = novo.proposta;
  const resumo =
    np.acao === "reuniao_externa" || np.acao === "remarcar" || (np.acao === "criar" && np.participantes?.length)
      ? resumoDaProposta(np, np.conflito ?? null, regraDaPessoa(prefs, cfg))
      : novo.resumo;
  await deps.registrarProposta(r.telefone, novo.proposta, resumo, pend.expiraEm);
  const gravada = await deps.pendenciaAguardando(r.telefone, deps.agora());
  if (!gravada) return TEXTOS.botaoVencido;
  return proximoPasso(gravada, "", r, cfg, ag, prefs, permissoes, deps);
}

/**
 * Depois de gravar a proposta: a próxima pergunta do fluxo da reunião com
 * alguém de fora (07/12: online/presencial → lugar → quem vai até quem), ou o
 * resumo com o «sim» — ou faz, se a permissão dispensa.
 */
async function proximoPasso(
  gravada: Pendencia,
  texto: string,
  r: Remetente,
  cfg: ConfigAssessor,
  ag: AgendaDaPessoa,
  prefs: Preferencias,
  permissoes: PermissoesGravadas | null,
  deps: DepsAssessor,
): Promise<Resposta> {
  const p = gravada.proposta;
  const junto = (...t: string[]) => t.filter(Boolean).join("\n\n");
  if (p.acao === "reuniao_externa" || p.acao === "remarcar") {
    if (p.lugares?.length) return { texto: junto(texto, CORPO_LUGAR(p.lugares.length)), lista: listaDeLugares(gravada.id, p.lugares) };
    if (p.aguardaLocal) return junto(texto, PERGUNTA_QUAL_LUGAR);
  }
  const etapa = etapaEmAberto(p);
  if (etapa) {
    const q = perguntaDaEtapa(etapa, gravada.id, p);
    return q.botoes.length ? { texto: junto(texto, q.texto), botoes: q.botoes } : junto(texto, q.texto);
  }
  if (decisaoDaProposta(p, permissoes) === "direto") {
    return comRota(p, junto(texto, await executarProposta(gravada, r, cfg, ag, prefs, deps), TEXTOS.semSim), r.nome);
  }
  const corpo = mensagemDeConfirmacao(r.nome, texto, p, gravada.resumo);
  if (corpo.length > LIMITE_CORPO_BOTOES) return corpo;
  return { texto: corpo, botoes: botoesDaPendencia(gravada, permissoes) };
}

/** «conectar meu gmail», «conectar tudo do google», «meus conectores», «desconectar o google» (08/12). */
async function responderComandoGoogle(c: ComandoGoogle, r: Remetente, deps: DepsAssessor): Promise<string> {
  if (c.tipo === "desconectar") return (await deps.desconectarAgenda(r.telefone)) ? TEXTO_GOOGLE_DESLIGADO : TEXTO_SEM_GOOGLE;
  const conta = deps.googleDaPessoa ? await deps.googleDaPessoa(r.telefone) : null;
  if (c.tipo === "lista") return textoDosConectores(conta);
  if (c.pedido !== "todos" && conta?.ligados[c.pedido]) return textoJaLigado(c.pedido, conta.email);
  const link = await deps.linkDoGoogle!(r.telefone, c.pedido);
  if ("indisponivel" in link) return link.indisponivel;
  return textoDoLinkGoogle(c.pedido, link.cliente, link.url);
}

async function responder(m: MensagemRecebida & { texto: string }, r: Remetente, deps: DepsAssessor): Promise<Resposta> {
  // Os botões das chamadas e o «Para quando?» não dependem da agenda nem da IA.
  const rotina = lerBotaoRotina(m.botaoId);
  if (rotina) return responderBotaoRotina(rotina, r, deps);
  // Os comandos da agenda própria valem mesmo sem agenda nenhuma conectada — são o jeito de conectar.
  const comando = comandoDeAgenda(m.texto);
  if (comando === "conectar") return textoDeConexao(await deps.conectarAgenda(r.telefone));
  if (comando === "desconectar") return (await deps.desconectarAgenda(r.telefone)) ? TEXTOS.agendaDesconectada : TEXTOS.semAgendaPropria;
  const doGoogle = deps.linkDoGoogle ? comandoDeConector(m.texto) : null;
  if (doGoogle) return responderComandoGoogle(doGoogle, r, deps);

  const [cfgM4, pessoal] = await Promise.all([deps.config(), deps.contaGoogle(r.telefone)]);
  if (!pessoal && !cfgM4.googleConectado) return TEXTOS.semGoogle;
  const ag: AgendaDaPessoa = pessoal
    ? { conta: r.telefone, calendarId: pessoal.calendarId, nome: pessoal.email, visaoCompleta: true }
    : { conta: null, calendarId: cfgM4.calendarId, nome: cfgM4.calendarNome ?? cfgM4.calendarId, visaoCompleta: r.papel === "dono" };
  // Daqui para baixo, «a agenda» é a desta pessoa.
  const cfg: ConfigAssessor = { ...cfgM4, calendarId: ag.calendarId, calendarNome: ag.nome, googleConectado: true };

  const agora = deps.agora();
  const [pend, prefs, combinados, permissoes, google] = await Promise.all([
    deps.pendenciaAguardando(r.telefone, agora),
    deps.preferencias(r.telefone),
    deps.combinadosAguardando(r.telefone),
    deps.permissoes(r.telefone),
    // Falha ao ler a conta Google não derruba a conversa: as ferramentas dizem que não está ligado.
    deps.googleDaPessoa
      ? deps.googleDaPessoa(r.telefone).catch((e) => {
          console.error("[assessor] ler conta Google", String(e));
          return null;
        })
      : Promise.resolve(null),
  ]);
  // Um botão de proposta vale pelo id, nunca pelo título: o «Sim» de um cartão antigo não confirma a proposta de agora.
  const botao = lerBotaoProposta(m.botaoId);
  if (botao && botao.pendenciaId !== pend?.id) return TEXTOS.botaoVencido;
  const resposta = botao ? (botao.botao === "nao" ? "nao" : "sim") : lerResposta(m.texto);

  // As perguntas da reunião com alguém de fora (07/12): online/presencial, quem vai até quem, o endereço.
  const toqueEtapa = lerBotaoEtapa(m.botaoId);
  if (toqueEtapa) {
    if (!pend || toqueEtapa.pendenciaId !== pend.id) return TEXTOS.botaoVencido;
    if (toqueEtapa.valor === "semaviso") {
      // «Sim, sem avisar» (cancelar com alguém de fora): o «sim» de sempre, sem a mensagem a ele.
      if (pend.proposta.acao !== "cancelar") return TEXTOS.botaoVencido;
      await deps.registrarProposta(r.telefone, { ...pend.proposta, avisar: false }, pend.resumo, pend.expiraEm);
      const gravada = await deps.pendenciaAguardando(r.telefone, deps.agora());
      if (!gravada) return TEXTOS.botaoVencido;
      return executarProposta(gravada, r, cfg, ag, prefs, deps);
    }
    const nova = aplicarEtapa(pend.proposta, toqueEtapa.valor);
    if (!nova) return TEXTOS.botaoVencido;
    await deps.registrarProposta(r.telefone, nova, resumoDaProposta(nova, ("conflito" in nova ? (nova.conflito ?? null) : null), regraDaPessoa(prefs, cfg)), pend.expiraEm);
    const gravada = await deps.pendenciaAguardando(r.telefone, deps.agora());
    if (!gravada) return TEXTOS.botaoVencido;
    return proximoPasso(gravada, "", r, cfg, ag, prefs, permissoes, deps);
  }

  // O «Qual destes?» e a localização pelo 📎 (decisão de 05/12): não passam pela IA.
  const toqueLugar = lerBotaoLugar(m.botaoId);
  if (toqueLugar) {
    if (!pend || toqueLugar.pendenciaId !== pend.id || !lugarEmAberto(pend.proposta)) return TEXTOS.botaoVencido;
    const p = pend.proposta as Proposta & { lugares?: LugarAchado[] };
    if (toqueLugar.opcao === "outro") {
      await deps.registrarProposta(r.telefone, { ...p, lugares: undefined, aguardaLocal: true } as Proposta, pend.resumo, pend.expiraEm);
      return PERGUNTA_OUTRO_LUGAR;
    }
    const escolhido = p.lugares?.[toqueLugar.opcao];
    if (!escolhido) return TEXTOS.botaoVencido;
    return fecharLugar(pend, localDoLugar(escolhido), r, cfg, ag, prefs, permissoes, deps);
  }
  if (m.localizacao && pend && lugarEmAberto(pend.proposta)) {
    return fecharLugar(pend, localDaLocalizacao(m.localizacao), r, cfg, ag, prefs, permissoes, deps);
  }
  if (pend && lugarEmAberto(pend.proposta) && resposta === "sim") return ESCOLHA_O_LUGAR;
  if (pend && etapaEmAberto(pend.proposta) && resposta === "sim") return RESPONDA_A_ETAPA;

  if (pend && botao?.botao === "sempre") {
    // Só onde a permissão sairia direto; o servidor confere de novo, e o resto do caminho é o «sim» de sempre.
    if (decisaoDaProposta(pend.proposta, { [chaveDaAcao(pend.proposta.acao)]: "permitir" }) === "direto") {
      await deps.salvarPermissao(r.telefone, chaveDaAcao(pend.proposta.acao), "permitir");
      const feito = await executarProposta(pend, r, cfg, ag, prefs, deps);
      return comRota(pend.proposta, `${feito}\n\n${TEXTOS.sempreGravado}`, r.nome);
    }
  }
  if (pend && resposta === "sim") return comRota(pend.proposta, await executarProposta(pend, r, cfg, ag, prefs, deps), r.nome);
  if (pend && resposta === "nao") {
    await deps.moverPendencia(pend.id, "aguardando", "descartada");
    // «Não» a juntar = não são a mesma pessoa: fica guardado, e não se pergunta de novo.
    if (pend.proposta.acao === "conciliar") {
      await deps.recusarConciliacao(pend.proposta.externo.id, pend.proposta.pessoa.chave);
      return TEXTOS.naoConcilia;
    }
    return TEXTOS.descartada;
  }
  // A pergunta de juntar vale só para a resposta seguinte: quem seguiu outro
  // assunto não confirma, sem querer, com um «sim» dado a outra pergunta.
  let aguardando = pend;
  if (pend?.proposta.acao === "conciliar") {
    await deps.moverPendencia(pend.id, "aguardando", "descartada");
    aguardando = null;
  }
  // O cartão de contato quem guarda é o SISTEMA, não a IA (decisão de 08/10).
  const cartao = m.cartoes?.length && podeContatosDeFora(r) ? await guardarCartoes(m.cartoes, r, deps) : null;

  const anteriores = await deps.historico(r.telefone, new Date(agora.getTime() - JANELA_HISTORICO_MS), LIMITE_HISTORICO, m.wamid);
  let ultimaProposta: { proposta: Proposta; resumo: string } | null = null;
  let perguntarPrazo: string | null = null;
  let corrida: string | null = null;
  let relatorioGastos: string | null = null;
  const confirmacoesGasto: string[] = [];
  let soGastos = true;
  let chamadas = 0;
  let concluidas = 0;
  // O Matheus IV acabou de perguntar a data de uma pendência: a resposta pode ser ela.
  const ultimaSaida = [...anteriores].reverse().find((x) => x.direcao === "saida")?.texto ?? "";
  const esperandoData = /Para quando\?|Qual a data\?/.test(ultimaSaida)
    ? ((await deps.listarTarefas(r.telefone)).find((t) => t.aguardaPrazo) ?? null)
    : null;

  const portas: PortasFerramentas = {
    agora: () => agora,
    config: cfg,
    remetente: r,
    preferencias: prefs,
    visaoCompleta: ag.visaoCompleta,
    podeAvisar: podeAvisarOutros(r),
    listarEventos: (i, f) => deps.agendaDa(ag.conta).listarEventos(ag.calendarId, i, f),
    buscarEventoGoogle: (id) => deps.agendaDa(ag.conta).buscarEvento(ag.calendarId, id),
    listarCompromissos: (i, f) => deps.listarCompromissos(i, f, ag.conta),
    buscarCompromisso: (id) => deps.buscarCompromisso(id),
    buscarCompromissoPorEvento: (id) => deps.buscarCompromissoPorEvento(id),
    reuniaoDeFora: async (compromissoId) => {
      const conv = (await deps.convitesDoCompromisso(compromissoId))[0];
      if (!conv) return null;
      const ext = await deps.buscarExternoPorId(conv.externoId);
      if (!ext) return null;
      return {
        externo: { id: ext.id, nome: ext.nome, telefone: ext.telefone },
        deslocamento: conv.deslocamento ?? null,
        aguardaEndereco: Boolean(conv.aguardaEndereco),
        contatado: (conv.estado === "enviado" || conv.estado === "confirmado") && !ext.bloqueadoEm,
      };
    },
    salvarPreferencias: async (parcial) => {
      const ficou = await deps.salvarPreferencias(r.telefone, parcial);
      portas.preferencias = ficou;
      return ficou;
    },
    alterarLembreteCompromisso: (id, minutos) => deps.alterarLembreteCompromisso(id, minutos),
    alterarLembreteGoogle: (id, minutos) => deps.alterarLembreteGoogle(ag.calendarId, id, minutos, r.telefone),
    contatos: () => deps.contatos(),
    podeExternos: podeContatosDeFora(r),
    externos: () => deps.externos(r.telefone),
    pessoasDoM4: () => deps.pessoasDoM4(),
    salvarExterno: (e) => deps.salvarExterno({ ...e, criadoPor: r.telefone }),
    esquecerExterno: (id) => deps.esquecerExterno(id),
    pessoasComEmail: () => deps.pessoasComEmail(),
    combinadosAguardando: async () => combinados,
    // A ÚNICA saída sem «sim»: a resposta a um pedido, e só para quem pediu.
    responderCombinado: async (id, feito, mensagem) => {
      const c = combinados.find((x) => x.id === id);
      if (!c) return null;
      if (feito) {
        await deps.atualizarTarefa(c.id, { estado: "feita" });
        // Fechado é fechado: a segunda chamada no mesmo turno não avisa de novo.
        combinados.splice(combinados.indexOf(c), 1);
      }
      const quem = primeiroNome(r.nome);
      const dono = primeiroNome(c.deNome);
      // Sem a pontuação do fim: «…até sexta». e não «…até sexta.».
      const pedido = c.pedido.replace(/[.!?…]+$/, "");
      // O template (fora da janela) leva «Recado de Eric: feito — …»; o texto livre, a frase inteira.
      const texto = feito
        ? `feito — «${pedido}»${mensagem ? `: ${mensagem}` : ""}. Tirei da sua lista de cobranças.`
        : `sobre «${pedido}»: ${mensagem}`;
      const livre = feito
        ? `${dono}, ${quem} avisou que já fez o que você pediu: «${pedido}»${mensagem ? ` (${mensagem})` : ""}. Tirei da sua lista de cobranças.`
        : `${dono}, ${quem} pediu para avisar, sobre «${pedido}»: ${mensagem}`;
      const envio = await deps.enviarRecado({ telefone: c.deTelefone, nome: c.deNome }, quem, texto, livre);
      return { avisou: envio.ok, deNome: c.deNome };
    },
    anotarTarefa: (t) => deps.anotarTarefa(r.telefone, t),
    listarTarefas: () => deps.listarTarefas(r.telefone),
    // Só as DESTA pessoa: pendência de outro número é como se não existisse.
    buscarTarefa: async (id) => {
      const t = await deps.buscarTarefa(id);
      return t && t.telefone === r.telefone ? t : null;
    },
    atualizarTarefa: (id, campos) => deps.atualizarTarefa(id, campos),
    listarRecados: () => deps.listarRecados(r.telefone),
    cancelarRecado: (id) => deps.cancelarRecado(id, r.telefone),
    ...(deps.gastos ? { gastos: deps.gastos(r.telefone) } : {}),
    registrarProposta: (proposta, resumo) =>
      deps.registrarProposta(r.telefone, proposta, resumo, new Date(agora.getTime() + VALIDADE_PROPOSTA_MS)),
    ...(deps.buscarLugares ? { buscarLugares: (t: string) => deps.buscarLugares!(t) } : {}),
    ...(deps.buscarDestinos ? { buscarDestinos: (t: string) => deps.buscarDestinos!(t) } : {}),
    ...(google ? { google } : {}),
    ...(deps.iphone ? { iphone: deps.iphone(r.telefone) } : {}),
    decisao: (proposta) => decisaoDaProposta(proposta, permissoes),
    descartarProposta: async () => {
      const havia = await deps.descartarProposta(r.telefone);
      ultimaProposta = null;
      return havia;
    },
  };

  // 08/12: respondeu citando uma mensagem — a IA sabe qual, mesmo que outras tenham chegado depois.
  const citada = m.respondeA && deps.mensagemCitada ? await deps.mensagemCitada(r.telefone, m.respondeA).catch(() => null) : null;
  const conversa = await deps.conversar({
    telefone: r.telefone,
    historico: montarHistorico(anteriores, comCitacao(m.texto, citada)),
    contexto: contextoDoTurno(agora, r, cfg, ag, prefs, aguardando, combinados, cartao, esperandoData),
    executar: async (nome, entrada) => {
      const res = await executarFerramenta(nome, entrada, portas);
      chamadas++;
      if (nome === "concluir_pendencia" && !res.erro) concluidas++;
      if (res.proposta) ultimaProposta = res.proposta;
      if (res.perguntarPrazo) perguntarPrazo = res.perguntarPrazo;
      if (res.corrida) corrida = res.corrida;
      if (!(NOMES_GASTOS as readonly string[]).includes(nome)) soGastos = false;
      if (res.confirmacaoGasto) confirmacoesGasto.push(res.confirmacaoGasto);
      if (res.relatorioGastos) relatorioGastos = res.relatorioGastos;
      return res;
    },
  });

  if (conversa.recusou) return cartao ? `${cartao}\n\n${TEXTOS.recusa}` : TEXTOS.recusa;
  // O que a IA escreve passa pelo conversor: markdown escorregado vira o formato do WhatsApp.
  // Turno só de gastos anotados/corrigidos/tirados: a resposta é a confirmação do SISTEMA, palavra por palavra.
  const daIa = soGastos && confirmacoesGasto.length && !relatorioGastos ? confirmacoesGasto.join("\n") : paraWhatsApp(conversa.texto);
  // O que o sistema fez com o cartão vem antes, com as palavras dele.
  const texto = cartao ? (daIa ? `${cartao}\n\n${daIa}` : cartao) : daIa;
  const proposta = ultimaProposta as { proposta: Proposta; resumo: string; direto?: boolean } | null;
  const pp = proposta?.proposta;
  if (pp && (((pp.acao === "reuniao_externa" || pp.acao === "remarcar") && lugarEmAberto(pp)) || etapaEmAberto(pp))) {
    const gravada = await deps.pendenciaAguardando(r.telefone, agora);
    if (gravada) return proximoPasso(gravada, texto, r, cfg, ag, prefs, permissoes, deps);
  }
  if (proposta && lugarEmAberto(proposta.proposta)) {
    const gravada = await deps.pendenciaAguardando(r.telefone, agora);
    const p = proposta.proposta as { lugares?: LugarAchado[] };
    if (gravada && p.lugares?.length) {
      return { texto: [texto, CORPO_LUGAR(p.lugares.length)].filter(Boolean).join("\n\n"), lista: listaDeLugares(gravada.id, p.lugares) };
    }
  }
  if (proposta?.direto) {
    // A permissão dispensa o «sim»: a mesma execução de sempre, sobre a pendência que acabou de ser gravada.
    const gravada = await deps.pendenciaAguardando(r.telefone, agora);
    if (gravada) {
      const feito = await executarProposta(gravada, r, cfg, ag, prefs, deps);
      return comRota(gravada.proposta, [texto, feito, TEXTOS.semSim].filter(Boolean).join("\n\n"), r.nome);
    }
  }
  if (proposta) {
    const corpo = mensagemDeConfirmacao(r.nome, texto, proposta.proposta, proposta.resumo);
    const gravada = await deps.pendenciaAguardando(r.telefone, agora);
    // Sem a pendência (não deveria) ou longa demais para a Meta: só o texto, que já pede «sim» ou «não».
    if (!gravada || corpo.length > LIMITE_CORPO_BOTOES) return corpo;
    return { texto: corpo, botoes: botoesDaPendencia(gravada, permissoes) };
  }
  if (perguntarPrazo) {
    // A pendência ficou anotada sem data: o «Para quando?» com a lista (decisão de 05/12).
    return { texto: [texto, CORPO_PRAZO].filter(Boolean).join("\n\n"), lista: listaDoPrazo(perguntarPrazo, localDeInstante(agora).slice(0, 10)) };
  }
  if (corrida || relatorioGastos) {
    // A corrida do Uber pronta (fase 1, 06/12): o texto do SISTEMA, com o link intacto — a IA não reescreve link.
    const comCorrida = corrida ? [texto, corrida].filter(Boolean).join("\n\n") : texto;
    if (relatorioGastos) return { texto: comCorrida || TEXTOS.naoEntendi, relatorioGastos };
    return comCorrida;
  }
  if (concluidas > 0 && texto) {
    // «Já liguei pro banco» → 👍 na mensagem. Só a reação quando o turno foi SÓ concluir e a resposta é curta.
    return { texto, reacao: REACAO_FEITO, soReacao: concluidas === chamadas && texto.length <= MAX_TEXTO_SO_REACAO };
  }
  return texto || TEXTOS.naoEntendi;
}

/**
 * O pedido da pessoa: o texto digitado, ou o áudio transcrito. A transcrição
 * segue EXATAMENTE o caminho do texto — inclusive o «sim» que confirma
 * (decisão de 07/10): a régua é a mesma `lerResposta`. Sem eco «Entendi o
 * áudio: …» (decisão de 05/12: redundante — a proposta já mostra o que foi
 * entendido, e nada muda sem «sim»). A transcrição fica no histórico.
 */
async function lerEntrada(
  m: MensagemRecebida,
  deps: DepsAssessor,
): Promise<{ texto: string } | { resposta: string; erro?: string }> {
  if (m.texto != null) return { texto: fraseDoComando(m.texto) };
  if (!m.midia) return { resposta: TEXTOS.soTexto };
  const t = await deps.transcreverAudio(m.midia);
  if (!t.ok) {
    return { resposta: RESPOSTA_AUDIO[t.motivo], erro: t.motivo === "falha" ? (t.detalhe ?? "transcrição falhou") : undefined };
  }
  if (!t.texto.trim()) return { resposta: TEXTOS.audioSilencio };
  await deps.guardarTranscricao(m.wamid, t.texto);
  return { texto: t.texto };
}

export async function processarMensagem(m: MensagemRecebida, deps: DepsAssessor): Promise<void> {
  const r = await deps.buscarRemetente(m.de);
  if (!r) return tratarDeFora(m, deps);
  // 08/12: alguém da equipe convidado pelo WhatsApp (sem e-mail) toca Confirmo/Não posso — o convite responde como a quem é de fora.
  if (lerBotao(m.botaoId ?? null)) return tratarDeFora(m, deps);
  const nova = await deps.registrarEntrada(m, r.telefone, "recebida", true);
  if (!nova) return;

  // Limite diário — antes de baixar áudio ou chamar o modelo. Avisa UMA vez.
  const nas24h = await deps.contarEntradas24h(r.telefone, deps.agora());
  if (nas24h > LIMITE_DIARIO) {
    if (nas24h === LIMITE_DIARIO + 1) {
      const envio = await deps.enviar(m.de, TEXTOS.limite);
      await deps.registrarSaida(r.telefone, TEXTOS.limite, envio);
    }
    await deps.marcarEntrada(m.wamid, "ignorada", "limite diário");
    return;
  }

  let texto: string;
  let botoes: { id: string; titulo: string }[] | null = null;
  let lista: ListaWhats | null = null;
  let reacao: string | null = null;
  let soReacao = false;
  let pino: { endereco: string; nome: string } | null = null;
  let rota: (RotaEmModelo & { nomeDoLocal: string }) | null = null;
  let relatorioGastos: string | null = null;
  let erro: string | undefined;
  try {
    const entrada = await lerEntrada(m, deps);
    if ("resposta" in entrada) {
      texto = entrada.resposta;
      erro = entrada.erro;
    } else {
      const resposta = await responder({ ...m, texto: entrada.texto }, r, deps);
      const corpo = typeof resposta === "string" ? resposta : resposta.texto;
      texto = corpo;
      if (typeof resposta !== "string") {
        reacao = resposta.reacao ?? null;
        soReacao = Boolean(resposta.soReacao);
        pino = resposta.pino ?? null;
        rota = resposta.rota ?? null;
        relatorioGastos = resposta.relatorioGastos ?? null;
      }
      if (typeof resposta !== "string" && texto.length <= LIMITE_CORPO_BOTOES) {
        botoes = resposta.botoes?.length ? resposta.botoes : null;
        lista = resposta.lista ?? null;
      }
    }
  } catch (e) {
    erro = e instanceof Error ? e.message : String(e);
    console.error("[assessor] falha ao responder", { wamid: m.wamid, erro });
    texto = e instanceof ErroAgenda && e.desconectado ? TEXTOS.googleDesconectado : TEXTOS.falhaTecnica;
  }

  if (reacao && !erro) {
    const r2 = await deps.reagir(m.de, m.wamid, reacao).catch((): Envio => ({ ok: false, erro: "reação falhou" }));
    if (r2.ok && soReacao) {
      // Só a reação: o texto fica no histórico, para a IA saber o que foi feito.
      await deps.registrarSaida(r.telefone, `${reacao} (reação) — ${texto}`, r2);
      await deps.marcarEntrada(m.wamid, "respondida");
      return;
    }
    if (r2.ok) await deps.registrarSaida(r.telefone, `${reacao} (reação)`, r2);
  }
  // Chegou outra mensagem dela enquanto esta era respondida: a resposta cita esta (decisão de 05/12).
  const citar = (await deps.temEntradaMaisNova(r.telefone, m.wamid).catch(() => false)) ? m.wamid : undefined;
  let envio = lista
    ? await deps.enviarLista(m.de, texto, lista, citar)
    : botoes
      ? await deps.enviarBotoes(m.de, texto, botoes, citar)
      : await deps.enviar(m.de, texto, citar);
  // Botão ou lista recusados pela Meta: o texto sozinho já pede a resposta.
  if ((botoes || lista) && !envio.ok) envio = await deps.enviar(m.de, texto, citar);
  await deps.registrarSaida(r.telefone, texto, envio);
  // Marcou presencial: o pino logo depois (falhar não muda nada — a rota já foi no texto).
  if (pino && envio.ok && deps.enviarLocal) {
    const p2 = await deps.enviarLocal(m.de, pino.endereco, pino.nome).catch(() => null);
    if (p2?.ok) await deps.registrarSaida(r.telefone, `📍 ${pino.endereco}`, p2);
  }
  // Marcou com lugar (07/12): a rota com os botões; sem o modelo (ainda não aprovado), o link curto e o pino.
  if (rota && envio.ok) {
    const viaModelo = deps.enviarTemplateComLinks
      ? await deps.enviarTemplateComLinks(m.de, rota.nome, rota.params, rota.sufixos, rota.reserva).catch((): Envio => ({ ok: false, erro: "modelo falhou" }))
      : null;
    if (viaModelo?.ok) await deps.registrarSaida(r.telefone, rota.texto, viaModelo);
    else {
      const e2 = await deps.enviar(m.de, rota.textoComLinks);
      await deps.registrarSaida(r.telefone, rota.textoComLinks, e2);
      if (e2.ok && deps.enviarLocal) {
        const p2 = await deps.enviarLocal(m.de, rota.endereco, rota.nomeDoLocal).catch(() => null);
        if (p2?.ok) await deps.registrarSaida(r.telefone, `📍 ${rota.endereco}`, p2);
      }
    }
  }
  // Pediu o relatório de gastos: a planilha e o gráfico logo depois do texto.
  if (relatorioGastos && envio.ok && deps.enviarRelatorioGastos) {
    const rel = await deps
      .enviarRelatorioGastos(m.de, r.telefone, r.nome, relatorioGastos)
      .catch((e): Envio => ({ ok: false, erro: e instanceof Error ? e.message : String(e) }));
    if (!rel.ok) {
      const aviso = "Não consegui mandar a planilha agora. Tente de novo daqui a pouco.";
      await deps.registrarSaida(r.telefone, aviso, await deps.enviar(m.de, aviso));
    }
  }
  await deps.marcarEntrada(m.wamid, erro || !envio.ok ? "erro" : "respondida", erro ?? envio.erro);
}

// ── Quem é de fora do M4 ─────────────────────────────────────────────────

/** Guarda os cartões de contato na agenda de fora de quem mandou; devolve o que foi feito, em frases. */
async function guardarCartoes(cartoes: Cartao[], r: Remetente, deps: DepsAssessor): Promise<string> {
  let m4: Promise<PessoaM4[]> | null = null;
  const portas = {
    pessoasDoM4: () => (m4 ??= deps.pessoasDoM4()),
    externos: () => deps.externos(r.telefone),
    salvarExterno: (e: { nome: string; telefone: string; email: string | null }) => deps.salvarExterno({ ...e, criadoPor: r.telefone }),
  };
  const notas: string[] = [];
  for (const c of cartoes.slice(0, 5)) notas.push((await guardarContato(lerCartao(c), portas)).nota);
  return notas.join("\n");
}

/** Mensagens por dia de quem é de fora: acima disso, ninguém responde. */
const LIMITE_EXTERNO = 30;

/**
 * Quem não está na lista do Matheus IV. Só três caminhos — e nenhum passa pela IA:
 *  1) a mensagem do link do convite (com o código): o Matheus IV se apresenta (no
 *     primeiro contato) e pede a confirmação com botões;
 *  2) um botão do convite: confirma, recusa ou pede para não receber mais —
 *     e o dono é avisado;
 *  3) texto livre de um contato de fora conhecido: repassado ao dono.
 * Qualquer outro número: registra que chegou (sem o texto) e não responde.
 */
async function tratarDeFora(m: MensagemRecebida, deps: DepsAssessor): Promise<void> {
  // A mesma pessoa pode estar na agenda de contatos de mais de uma pessoa do M4.
  const linhas = await deps.buscarExternos(m.de);
  const codigo = extrairCodigo(m.texto);
  const botao = lerBotao(m.botaoId ?? null);
  // «Não receber mais» é do TELEFONE: quem pediu volta só pelo link.
  const bloqueado = linhas.some((e) => e.bloqueadoEm);
  // A que convite isto responde: o do botão, ou — texto livre — o mais recente
  // com esta pessoa. Sem convite, ninguém responde: guardar o cartão de alguém
  // não abre conversa com ele.
  let alvo: { ext: Externo; conv: Convite } | null = null;
  if (!codigo && !bloqueado && linhas.length > 0) {
    const conv = botao ? await deps.buscarConvite(botao.conviteId) : await deps.ultimoConviteCom(linhas.map((e) => e.id));
    // Botão de convite de OUTRA pessoa não vale.
    const ext = conv ? linhas.find((e) => e.id === conv.externoId) : undefined;
    if (conv && ext) alvo = { ext, conv };
  }
  if (!codigo && !alvo) {
    await deps.registrarEntrada(m, linhas[0]?.telefone ?? m.de, "ignorada", false);
    return;
  }
  const telefone = alvo?.ext.telefone ?? linhas[0]?.telefone ?? m.de;
  if (!(await deps.registrarEntrada(m, telefone, "recebida", true))) return;
  if ((await deps.contarEntradas24h(telefone, deps.agora())) > LIMITE_EXTERNO) {
    await deps.marcarEntrada(m.wamid, "ignorada", "limite diário de quem é de fora");
    return;
  }
  let erro: string | undefined;
  try {
    if (codigo) await chegouPeloLink(m, codigo, deps);
    else if (alvo && botao) await respondeuOConvite(m, alvo.ext, alvo.conv, botao.acao, deps);
    // «parar», «sair», «não quero mais»…: o mesmo que o botão «Não receber mais» (que saiu do modelo de convite em 06/12).
    else if (alvo && pedeParaParar(m.texto)) await respondeuOConvite(m, alvo.ext, alvo.conv, "parar", deps);
    else if (alvo && (await mandouOEndereco(m, alvo.ext, alvo.conv, deps))) {
      // O endereço que o dono pediu: já gravado e avisado.
    } else if (alvo) await repassarAoDono(m, alvo.ext, alvo.conv.criadoPor, deps);
  } catch (e) {
    erro = e instanceof Error ? e.message : String(e);
    console.error("[assessor] falha com quem é de fora", { wamid: m.wamid, erro });
  }
  await deps.marcarEntrada(m.wamid, erro ? "erro" : "respondida", erro);
}

async function responderDeFora(m: MensagemRecebida, telefone: string, texto: string, deps: DepsAssessor) {
  const envio = await deps.enviar(m.de, texto);
  await deps.registrarSaida(telefone, texto, envio);
}

/** A pessoa tocou no link do convite e mandou a mensagem com o código. */
async function chegouPeloLink(m: MensagemRecebida, codigo: string, deps: DepsAssessor) {
  const conv = await deps.buscarConvitePorCodigo(codigo);
  if (!conv) return responderDeFora(m, m.de, TEXTO_CONVITE_NAO_ENCONTRADO, deps);
  const ext = await deps.buscarExternoPorId(conv.externoId);
  // O link é o aceite da PESSOA — de outro número, não vale (encaminhado, por engano).
  if (!ext || !mesmoTelefone(m.de, ext.telefone)) return responderDeFora(m, m.de, TEXTO_CONVITE_DE_OUTRO_NUMERO, deps);
  const comp = conv.estado === "cancelado" ? null : await deps.buscarCompromisso(conv.compromissoId);
  if (!comp) return responderDeFora(m, ext.telefone, TEXTO_REUNIAO_CANCELADA, deps);
  if (comp.fim <= deps.agora()) return responderDeFora(m, ext.telefone, TEXTO_REUNIAO_PASSOU, deps);
  const dono = await deps.buscarRemetente(conv.criadoPor);
  const corpo = textoDoConvite({
    nomeExterno: ext.nome,
    nomeDono: dono?.nome ?? "quem convidou você",
    quando: quando(comp.inicio, comp.fim),
    online: !comp.local && !conv.aguardaEndereco,
    local: comp.local,
    donoVai: conv.deslocamento === "dono_vai",
    primeiroContato: !ext.apresentadoEm,
  });
  const envio = await deps.enviarBotoes(m.de, corpo, botoesDoConvite(conv.id));
  await deps.registrarSaida(ext.telefone, corpo, envio);
  if (!envio.ok) return;
  if (!ext.apresentadoEm) await deps.atualizarExterno(ext.id, { apresentadoEm: deps.agora() });
  // Tocou no link = aceitou falar com o Matheus IV: some o «não receber mais» de antes (do telefone, em todas as linhas).
  await deps.atualizarPorTelefone(ext.telefone, { waId: m.de, bloqueadoEm: null });
  if (conv.estado === "aguardando_contato") await deps.atualizarConvite(conv.id, { estado: "enviado" });
}

/** A pessoa tocou num botão do convite. */
async function respondeuOConvite(m: MensagemRecebida, ext: Externo, conv: Convite, acao: AcaoDoBotao, deps: DepsAssessor) {
  const comp = conv.estado === "cancelado" ? null : await deps.buscarCompromisso(conv.compromissoId);
  // «Não receber mais» vale SEMPRE — mesmo com a reunião cancelada ou passada.
  if (acao === "parar" && (!comp || comp.fim <= deps.agora())) {
    await deps.atualizarPorTelefone(ext.telefone, { bloqueadoEm: deps.agora() });
    await responderDeFora(m, ext.telefone, respostaAoExterno("parar", ext.nome, "", false), deps);
    const dono = await deps.buscarRemetente(conv.criadoPor);
    if (dono) {
      await deps.enviarRecado(
        { telefone: dono.telefone, nome: dono.nome },
        ext.nome,
        "pediu para não receber mais mensagens do Matheus IV.",
        `${primeiroNome(dono.nome)}, ${ext.nome} pediu para não receber mais mensagens do Matheus IV.`,
        true,
      );
    }
    return;
  }
  if (!comp) return responderDeFora(m, ext.telefone, TEXTO_REUNIAO_CANCELADA, deps);
  if (comp.fim <= deps.agora()) return responderDeFora(m, ext.telefone, TEXTO_REUNIAO_PASSOU, deps);
  const dono = await deps.buscarRemetente(conv.criadoPor);
  const nomeDono = dono?.nome ?? "quem convidou você";
  const antes = conv.estado;
  const novo: EstadoConvite = acao === "sim" ? "confirmado" : "recusado";
  // O mesmo botão de novo (tocou duas vezes): responde, mas não avisa o dono outra vez.
  const repetido = antes === novo && acao !== "parar";
  if (!repetido) {
    await deps.atualizarConvite(conv.id, { estado: novo });
    // O título na agenda de quem marcou: sem o «[a confirmar]» ao confirmar; com ele de volta se desconfirmou.
    // Se o Google falhar, a resposta da pessoa vale do mesmo jeito: ela e o dono ficam sabendo.
    const agenda = deps.agendaDa(comp.contaTelefone ?? null);
    const titulo = novo === "confirmado" ? comp.titulo : antes === "confirmado" ? `${A_CONFIRMAR}${comp.titulo}` : null;
    if (titulo) {
      await agenda.renomearEvento(comp.calendarId, comp.googleEventId, titulo).catch((e) => {
        console.error("[assessor] convite respondido, o título no Google não mudou", { evento: comp.googleEventId, erro: String(e) });
      });
    }
  }
  if (acao === "parar") await deps.atualizarPorTelefone(ext.telefone, { bloqueadoEm: deps.agora() });
  // Convite direto (template): o número de onde ela respondeu passa a ser o dela (o nono dígito).
  if (!ext.waId && acao !== "parar") await deps.atualizarPorTelefone(ext.telefone, { waId: m.de });
  await responderDeFora(m, ext.telefone, respostaAoExterno(acao, ext.nome, nomeDono, !comp.local && !conv.aguardaEndereco), deps);
  // «Pergunte a ele» (07/12): depois do «Confirmo», o endereço de quem recebe a reunião.
  if (acao === "sim" && conv.aguardaEndereco && !comp.local && !repetido) {
    await responderDeFora(m, ext.telefone, pedidoDeEndereco(ext.nome, nomeDono), deps);
  }
  if (dono && !repetido) {
    const reuniao = reuniaoEmFrase(comp.titulo, quando(comp.inicio, comp.fim));
    const curto = acao === "sim" ? `confirmou presença em ${comp.titulo}.` : acao === "nao" ? `não pode em ${comp.titulo}.` : "pediu para não receber mais mensagens do Matheus IV.";
    await deps.enviarRecado({ telefone: dono.telefone, nome: dono.nome }, ext.nome, curto, avisoAoDono(acao, dono.nome, ext.nome, reuniao), true);
  }
}

/**
 * O convidado mandou o endereço que o dono pediu («Pergunte a ele», 07/12)? Só
 * com o convite confirmado e ainda esperando, e só se a mensagem é um endereço
 * (localização pelo 📎, ou texto com número) — senão segue para o dono, como sempre.
 * Vira o local do evento e do compromisso; o dono é avisado. `false` = não era.
 */
async function mandouOEndereco(m: MensagemRecebida, ext: Externo, conv: Convite, deps: DepsAssessor): Promise<boolean> {
  if (!conv.aguardaEndereco || conv.estado !== "confirmado") return false;
  const local = enderecoDaMensagem(m.texto, m.localizacao ? localDaLocalizacao(m.localizacao) : null);
  if (!local) return false;
  const comp = await deps.buscarCompromisso(conv.compromissoId);
  if (!comp || comp.fim <= deps.agora()) return false;
  const agenda = deps.agendaDa(comp.contaTelefone ?? null);
  if (agenda.trocarLocalEvento) {
    await agenda.trocarLocalEvento(comp.calendarId, comp.googleEventId, local).catch((e) => {
      console.error("[assessor] endereço do convidado: o Google não trocou o local", { evento: comp.googleEventId, erro: String(e) });
    });
  }
  if (deps.gravarEnderecoDoConvite) await deps.gravarEnderecoDoConvite(conv, comp.id, local);
  const dono = await deps.buscarRemetente(conv.criadoPor);
  await responderDeFora(m, ext.telefone, enderecoRecebido(ext.nome, dono?.nome ?? "quem convidou você"), deps);
  if (dono) {
    const reuniao = reuniaoEmFrase(comp.titulo, quando(comp.inicio, comp.fim));
    await deps.enviarRecado(
      { telefone: dono.telefone, nome: dono.nome },
      ext.nome,
      `mandou o endereço: ${local}`,
      avisoDeEndereco(dono.nome, ext.nome, reuniao, local),
      true,
    );
  }
  return true;
}

/** Texto livre de um contato de fora: vai para o dono, nunca para a IA. */
async function repassarAoDono(m: MensagemRecebida, ext: Externo, donoTelefone: string, deps: DepsAssessor) {
  const dono = await deps.buscarRemetente(donoTelefone);
  if (!dono) return;
  await deps.enviarRecado(
    { telefone: dono.telefone, nome: dono.nome },
    ext.nome,
    m.texto ? `mandou: ${m.texto.slice(0, 300)}` : "mandou uma mensagem que não é texto.",
    repasseAoDono(dono.nome, ext.nome, m.texto),
    true,
  );
  await responderDeFora(m, ext.telefone, recebidoPeloExterno(ext.nome, dono.nome), deps);
}
