// O que a tela e o servidor precisam saber igual.

/**
 * O lembrete fora da janela de 24 h, SEM nada guardado (a chamada simples).
 * Corpo: {{1}} = quando, {{2}} = horário e nome. Idioma pt_BR.
 */
export const TEMPLATE_LEMBRETE = "m4_lembrete_compromisso";

/**
 * O resumo fora da janela de 24 h, SEM nada guardado (a chamada simples).
 * Corpo: {{1}} = o período («hoje · quarta, 08/10»), {{2}} = o compromisso
 * (ou «Nenhum compromisso hoje.»). pt_BR.
 */
export const TEMPLATE_RESUMO = "m4_resumo_agenda";

/**
 * As CHAMADAS fora da janela de 24 h (decisão do Gustavo, 05/12): o essencial
 * + «Guardei para você:» com 1, 2 ou 3 linhas — uma versão do template para
 * cada quantidade, e o sistema escolhe a certa (variável não aceita quebra de
 * linha). Sem nada guardado, sai a versão simples. pt_BR, categoria Utilidade.
 *
 *  · lembrete — {{1}} quando («em 30 min»), {{2}} horário e nome, {{3}}… guardados.
 *    Simples sem botão; com lista, 1 resposta rápida: «Ver detalhes».
 *  · resumo — {{1}} o período («hoje · segunda, 07/12»), {{2}} o primeiro
 *    compromisso, {{3}}… guardados. Com lista, 1 resposta rápida: «Ver agenda».
 *  · pendência — {{1}} «agora, 16h», {{2}} a pendência, {{3}}… guardados.
 *    Simples: «Feito», «Lembrar em 1 h»; com lista: «Feito», «Ver detalhes»,
 *    «Lembrar em 1 h» — nesta ordem.
 * Os textos fixos de cada um estão em `chamadas.ts` (rótulos e frases).
 */
export const TEMPLATES_CHAMADA = {
  lembrete: { simples: TEMPLATE_LEMBRETE, lista: ["m4_lembrete_1", "m4_lembrete_2", "m4_lembrete_3"] },
  resumo: { simples: TEMPLATE_RESUMO, lista: ["m4_resumo_1", "m4_resumo_2", "m4_resumo_3"] },
  pendencia: { simples: "m4_pendencia", lista: ["m4_pendencia_1", "m4_pendencia_2"] },
} as const;

/**
 * Os modelos REESCRITOS como Utilidade (decisão do Gustavo, 06/12/2026, sobre
 * o mockup «Modelos como Utilidade»): a Meta classificou os 13 de chamada,
 * recado e convite como MARKETING (~9× o preço por envio) e não troca a
 * categoria de modelo já aprovado — então nome NOVO. Sufixo `_v2` (e não um
 * prefixo de categoria): o nome diz que é a segunda redação, não promete uma
 * categoria que quem decide é a Meta; se precisar de uma terceira, é `_v3`.
 *
 * Cada fato numa variável (título, hora, quanto falta; dia, quantos, primeiro),
 * ligado ao que a pessoa pediu, sem chamada para conversar. O texto fixo de
 * cada um está em `chamadas.ts` (`corpoUtilidade`).
 *
 * Transição: sai pelo `_v2` só se ele estiver APROVADO na Meta (o estado vem
 * do cache de `modelos.ts`, nunca uma consulta por envio); senão — ou se o
 * envio pelo `_v2` falhar — vai o antigo, que segue aprovado como Marketing.
 *
 *  · lembrete — {{1}} título, {{2}} hora do início («15h»), {{3}} quanto falta
 *    («em 30 min», «amanhã»), {{4}}… o que há sobre o compromisso. Botão «Ver
 *    detalhes» nas com item.
 *  · resumo — {{1}} o dia («segunda, 07/12») ou a semana («07/12 a 13/12»),
 *    {{2}} quantos compromissos, {{3}} hora do primeiro, {{4}} título do
 *    primeiro, {{5}}… pendências. Sem compromisso nenhum, a família `vazio`:
 *    {{1}} o dia, {{2}}… pendências. Botão «Ver agenda» nas com item.
 *  · pendência — {{1}} a hora («16h»), {{2}} a tarefa, {{3}}… o que há na
 *    conta. Botões «Feito», «Lembrar em 1 h», «Cancelar» e, nas com item,
 *    «Ver detalhes» (o WhatsApp mostra 2 e recolhe o resto em «Ver todas as
 *    opções» quando passa de 3).
 */
export const TEMPLATES_CHAMADA_UTIL = {
  lembrete: { simples: "m4_lembrete_v2", lista: ["m4_lembrete_v2_1", "m4_lembrete_v2_2", "m4_lembrete_v2_3"] },
  resumo: { simples: "m4_resumo_v2", lista: ["m4_resumo_v2_1", "m4_resumo_v2_2", "m4_resumo_v2_3"] },
  pendencia: { simples: "m4_pendencia_v2", lista: ["m4_pendencia_v2_1", "m4_pendencia_v2_2"] },
} as const;

/** O resumo de um período SEM compromisso (dia ou semana vazios): a mesma família, sem a linha de quantos/primeiro. */
export const TEMPLATES_RESUMO_VAZIO_UTIL = {
  // v3 (07/12): a Meta pôs 3 dos 4 `_v2_vazio` como Marketing («Para marcar um compromisso, responda»
  // soa como convite a usar o serviço). O texto novo só informa e diz por que chegou.
  simples: "m4_resumo_v3_vazio",
  lista: ["m4_resumo_v3_vazio_1", "m4_resumo_v3_vazio_2", "m4_resumo_v3_vazio_3"],
} as const;

/** O recado INTERNO (entre pessoas do M4) reescrito: {{1}} quem deixou, {{2}} o recado. Quem é de fora segue no `m4_recado`. */
export const TEMPLATE_RECADO_UTIL = "m4_recado_v2";

/** A confirmação de reunião a quem é de fora, reescrita: as mesmas 3 variáveis do convite; botões «Confirmo», «Não posso» (sem «Não receber mais»). */
export const TEMPLATE_CONVITE_UTIL = "m4_convite_v2";

/**
 * 08/12 — o convite do PRIMEIRO contato com um número, com a apresentação do
 * Matheus IV (mockup RBbqkHWVty3DMYRnusyx1z). Mesmas 3 variáveis e botões do
 * `m4_convite_v2`; do 2º convite em diante, vai o `m4_convite_v2`.
 */
export const TEMPLATE_CONVITE_APRESENTACAO = "m4_convite_apresentacao";

/**
 * Template de utilidade da Meta para o recado a outra pessoa fora da janela de
 * 24 h. Corpo: {{1}} = quem pediu, {{2}} = o recado (numa linha só). pt_BR.
 */
export const TEMPLATE_RECADO = "m4_recado";

/**
 * Template de utilidade da Meta para as anotações do Gemini de uma reunião,
 * fora da janela de 24 h. Corpo: {{1}} = o nome da reunião, {{2}} = os
 * próximos passos (numa linha só). pt_BR.
 */
export const TEMPLATE_NOTAS = "m4_notas_reuniao";

/**
 * Template de utilidade da Meta para o convite de reunião a quem é de FORA do
 * M4, quando o Matheus IV escreve primeiro (decisão do Gustavo, 05/12). Corpo:
 * {{1}} = o primeiro nome da pessoa, {{2}} = quem convida, {{3}} = quando e
 * onde («quinta, 08/10, das 10h às 11h, online»). Três botões de resposta
 * rápida, nesta ordem: «Confirmo», «Não posso», «Não receber mais». pt_BR.
 */
export const TEMPLATE_CONVITE = "m4_convite_reuniao";

/**
 * O aviso antes da reunião a quem é de FORA e confirmou — presencial 1h30
 * antes, online 30 min (`ANTECEDENCIA_*` em `externos.ts`; decisão do
 * Gustavo, 06/12): fora da janela de 24 h, o texto livre não chega — quem
 * confirmou dias antes ficava sem o aviso. Dois modelos de utilidade, pt_BR,
 * porque a Meta não deixa o número de botões variar dentro de um modelo:
 *
 *  · presencial — {{1}} primeiro nome da pessoa, {{2}} quem convidou, {{3}} a
 *    hora do início («10h»), {{4}} o endereço (numa linha). Dois botões de URL: «Abrir no Google Maps» e
 *    «Abrir no Waze», cada um com base fixa + o endereço codificado como sufixo.
 *  · online — {{1}}, {{2}} e {{3}} iguais. Um botão de URL, «Entrar na reunião»:
 *    `https://meet.google.com/` + o código da sala. Só Meet (o domínio não
 *    pode ser variável); Zoom e outros seguem pelo recado.
 *
 * Corpo, bases das URLs e exemplos em `externos.ts` (o mesmo texto que o envio monta).
 */
export const TEMPLATE_LEMBRETE_CONVIDADO = "m4_lembrete_convidado";
export const TEMPLATE_LEMBRETE_CONVIDADO_ONLINE = "m4_lembrete_convidado_online";
/** 07/12 — o convidado que RECEBE a reunião (o dono vai até ele): lembrete 1 h antes, sem rota. */
export const TEMPLATE_LEMBRETE_VISITA = "m4_lembrete_convidado_visita";
/** 07/12 — ao dono que vai até a reunião: «Hora de sair», 1h30 antes, botões do Maps e do Waze. */
export const TEMPLATE_HORA_DE_SAIR = "m4_lembrete_rota";
/** 07/12 — logo depois do «Pronto, marquei» com lugar: a rota com os botões do Maps e do Waze. */
export const TEMPLATE_COMO_CHEGAR = "m4_como_chegar";
/** 07/12 — compromisso só do dono, com lugar: «Hora de sair», 1h30 antes, botões do Maps e do Waze. */
export const TEMPLATE_HORA_DE_SAIR_COMPROMISSO = "m4_hora_de_sair";
/** 07/12 — o dono remarcou a reunião com alguém de fora: o horário novo, com Confirmo / Não posso. */
export const TEMPLATE_REUNIAO_REMARCADA = "m4_reuniao_remarcada";
/**
 * 07/12 — reescritos pelas regras de Utilidade da Meta (M4/referencia/meta-whatsapp-categorias-de-modelo.md):
 * `m4_hora_de_sair` foi aprovado como Marketing. Enquanto o `_v2` não é aprovado, vai o antigo.
 */
export const TEMPLATE_HORA_DE_SAIR_COMPROMISSO_V2 = "m4_hora_de_sair_v2";
export const TEMPLATE_HORA_DE_SAIR_V2 = "m4_lembrete_rota_v2";
export const TEMPLATE_COMO_CHEGAR_V2 = "m4_como_chegar_v2";
export const TEMPLATE_LEMBRETE_CONVIDADO_V2 = "m4_lembrete_convidado_v2";

/**
 * O domínio do Workspace do M4: quem conecta a PRÓPRIA agenda pelo WhatsApp
 * entra com uma conta daqui (o app do Google é «Interno»), e o retorno confere.
 */
export const DOMINIO_GOOGLE = "m4gestaofitness.com.br";
