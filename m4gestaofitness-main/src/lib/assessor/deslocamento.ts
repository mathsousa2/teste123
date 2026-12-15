/**
 * Marcar reunião com alguém de fora, passo a passo (decisão do Gustavo, 07/12):
 * online ou presencial? → presencial: qual lugar? → quem vai até quem? — cada
 * pergunta com botões, e só a que a mensagem do dono ainda não respondeu.
 * Depois, o resumo mostra as mensagens que vão sair para cada um.
 *
 * A regra da rota é uma só: vai para QUEM SE DESLOCA.
 *   · «Eu vou até ele»     → o convidado recebe o lembrete SEM rota, 1 h antes;
 *                            o dono, o «Hora de sair» com Maps e Waze, 1h30 antes;
 *   · «Ele vem até mim»    → como sempre foi: a rota ao convidado, 1h30 antes;
 *   · «Nos encontramos lá» → a rota aos dois, 1h30 antes.
 * Nada fica guardado (nem o endereço do contato, nem o do dono): por enquanto não.
 * Puro: o núcleo grava, manda e lê os toques.
 */
import { primeiroNome } from "./voz";
import type { Deslocamento, LugarAchado, Proposta, PropostaReuniaoExterna } from "./tipos";

export type EtapaReuniao = "modo" | "lugar" | "endereco" | "quem" | "continua" | "quem_vai";
export type ValorEtapa =
  | "online"
  | "presencial"
  | "eu_vou"
  | "ele_vem"
  | "encontro"
  | "mando"
  | "pedir"
  | "mesmo"
  | "outro"
  | "virou_online"
  | "todos"
  | "so_eu"
  | "ninguem"
  | "semaviso";

const DO_BOTAO: Record<"eu_vou" | "ele_vem" | "encontro", Deslocamento> = {
  eu_vou: "dono_vai",
  ele_vem: "convidado_vem",
  encontro: "encontro",
};

/** O que a ferramenta recebe da IA («eu_vou» / «ele_vem» / «nos_encontramos») como fica na proposta. */
export function deslocamentoDaIa(v: string | null | undefined): Deslocamento | undefined {
  if (v === "eu_vou") return "dono_vai";
  if (v === "ele_vem") return "convidado_vem";
  if (v === "nos_encontramos") return "encontro";
  return undefined;
}

/** O que importa do lugar de uma reunião com alguém de fora (marcar ou remarcar). */
export type ReuniaoComLugar = {
  externo: { nome: string };
  videochamada?: boolean;
  local?: string | null;
  deslocamento?: Deslocamento;
  pedirEndereco?: boolean;
  lugares?: LugarAchado[];
  aguardaLocal?: boolean;
};

function etapaDoLugar(p: ReuniaoComLugar): EtapaReuniao | null {
  if (p.videochamada) return null;
  if (p.lugares?.length || p.aguardaLocal) return null;
  if (!p.local) {
    if (p.pedirEndereco) return p.deslocamento ? null : "quem";
    return p.deslocamento === "dono_vai" ? "endereco" : "lugar";
  }
  return p.deslocamento ? null : "quem";
}

/**
 * A próxima pergunta em aberto, na ordem do fluxo; `null` = pronta para o «sim».
 * O «Qual destes?» do Google e a espera da localização (`lugares`/`aguardaLocal`)
 * continuam com o mecanismo de lugares, e vêm antes daqui.
 *   · marcar com alguém de fora: online/presencial → lugar → quem vai até quem;
 *   · remarcar com alguém de fora: «Continua assim?» → (se mudou) lugar → quem;
 *   · compromisso com lugar e gente do M4: «Quem vai até lá?».
 */
export function etapaEmAberto(p: Proposta): EtapaReuniao | null {
  if (p.acao === "reuniao_externa") return p.modoEmAberto ? "modo" : etapaDoLugar(p);
  if (p.acao === "remarcar") {
    if (!p.externo) return null;
    if (p.continuaEmAberto) return "continua";
    return p.mudouLugar ? etapaDoLugar(p as ReuniaoComLugar) : null;
  }
  if (p.acao === "criar") return p.quemVaiEmAberto && p.local && !p.lugares?.length && !p.aguardaLocal ? "quem_vai" : null;
  return null;
}

export function idDaEtapa(pendenciaId: string, valor: ValorEtapa): string {
  return `etapa:${pendenciaId}:${valor}`;
}

export function lerBotaoEtapa(id: string | null | undefined): { pendenciaId: string; valor: ValorEtapa } | null {
  const m = /^etapa:([0-9a-f-]{36}):(online|presencial|eu_vou|ele_vem|encontro|mando|pedir|mesmo|outro|virou_online|todos|so_eu|ninguem|semaviso)$/.exec(id ?? "");
  return m ? { pendenciaId: m[1], valor: m[2] as ValorEtapa } : null;
}

/** A pergunta da etapa, com os botões (título até 20 caracteres, regra da Meta). «lugar» não tem botões. */
export function perguntaDaEtapa(
  etapa: EtapaReuniao,
  pendenciaId: string,
  p: Proposta,
): { texto: string; botoes: { id: string; titulo: string }[] } {
  const b = (valor: ValorEtapa, titulo: string) => ({ id: idDaEtapa(pendenciaId, valor), titulo });
  const local = "local" in p ? (p.local ?? null) : null;
  if (etapa === "quem_vai") {
    return { texto: `Em ${local}. *Quem vai até lá?*`, botoes: [b("todos", "Todos vamos"), b("so_eu", "Só eu vou"), b("ninguem", "Já estamos lá")] };
  }
  const r = p as ReuniaoComLugar;
  const quem = primeiroNome(r.externo.nome);
  if (etapa === "continua") {
    const onde = r.local ? `em ${r.local}` : r.pedirEndereco ? `no endereço de ${quem}` : "presencial";
    const frase = r.deslocamento ? ` (${fraseDoDeslocamento(r.deslocamento, r.externo.nome).replace(/\.$/, "")})` : "";
    return {
      texto: `A reunião com ${quem} é ${onde}${frase}. *Continua assim?*`,
      botoes: [b("mesmo", "Mesmo lugar"), b("outro", "Outro lugar"), b("virou_online", "Virou online")],
    };
  }
  if (etapa === "modo") return { texto: `A reunião com ${quem} é online ou presencial?`, botoes: [b("online", "Online"), b("presencial", "Presencial")] };
  if (etapa === "lugar") return { texto: PERGUNTA_QUAL_LUGAR, botoes: [] };
  if (etapa === "endereco") {
    return {
      texto: `Qual o endereço de ${quem}?\n_Escreva ou mande a localização pelo 📎 — ou eu pergunto a ${quem} depois que confirmar._`,
      botoes: [b("mando", "Te mando o endereço"), b("pedir", "Pergunte a ele")],
    };
  }
  const onde = local ? `Em ${local}. ` : "";
  return { texto: `${onde}Quem vai até quem?`, botoes: [b("eu_vou", "Eu vou até ele"), b("ele_vem", "Ele vem até mim"), b("encontro", "Nos encontramos lá")] };
}

export const PERGUNTA_QUAL_LUGAR = "*Qual lugar?*\n_Escreva o endereço ou mande a localização pelo 📎._";
export const RESPONDA_A_ETAPA = "Antes do «sim», falta responder a pergunta acima.";

/** O título do botão tocado, para o registro da conversa. */
export const TITULO_DO_VALOR: Record<ValorEtapa, string> = {
  online: "Online",
  presencial: "Presencial",
  eu_vou: "Eu vou até ele",
  ele_vem: "Ele vem até mim",
  encontro: "Nos encontramos lá",
  mando: "Te mando o endereço",
  pedir: "Pergunte a ele",
  mesmo: "Mesmo lugar",
  outro: "Outro lugar",
  virou_online: "Virou online",
  todos: "Todos vamos",
  so_eu: "Só eu vou",
  ninguem: "Já estamos lá",
  semaviso: "Sim, sem avisar",
};

/** A proposta depois do toque. `null` = o botão não cabe na etapa de agora (cartão antigo). */
export function aplicarEtapa<T extends Proposta>(p: T, valor: ValorEtapa): T | null;
export function aplicarEtapa(p: Proposta, valor: ValorEtapa): Proposta | null {
  const etapa = etapaEmAberto(p);
  if (p.acao === "criar") {
    if (etapa !== "quem_vai" || (valor !== "todos" && valor !== "so_eu" && valor !== "ninguem")) return null;
    const { quemVaiEmAberto: _q, ...resto } = p;
    return { ...resto, quemVai: valor };
  }
  if (p.acao === "remarcar" && etapa === "continua") {
    const { continuaEmAberto: _c, ...resto } = p;
    if (valor === "mesmo") return resto;
    const { deslocamento: _d, pedirEndereco: _e, lugares: _l, aguardaLocal: _a, ...limpo } = resto;
    if (valor === "outro") return { ...limpo, mudouLugar: true, videochamada: false, local: null, aguardaLocal: true };
    if (valor === "virou_online") return { ...limpo, mudouLugar: true, videochamada: true, local: null };
    return null;
  }
  if (p.acao !== "reuniao_externa" && p.acao !== "remarcar") return null;
  if (p.acao === "reuniao_externa" && etapa === "modo" && (valor === "online" || valor === "presencial")) {
    const { modoEmAberto: _m, ...resto } = p;
    if (valor === "online") {
      const { deslocamento: _d, pedirEndereco: _e, lugares: _l, aguardaLocal: _a, ...online } = resto;
      return { ...online, videochamada: true, local: null };
    }
    // Presencial sem lugar: espera o endereço ou a localização (o mecanismo de lugares do 📎).
    return { ...resto, videochamada: false, ...(precisaDoLugar(resto) ? { aguardaLocal: true } : {}) };
  }
  if (etapa === "quem" && (valor === "eu_vou" || valor === "ele_vem" || valor === "encontro")) {
    return { ...p, deslocamento: DO_BOTAO[valor] };
  }
  if (etapa === "endereco" && valor === "mando") return { ...p, aguardaLocal: true };
  if (etapa === "endereco" && valor === "pedir") return { ...p, pedirEndereco: true };
  return null;
}

/** Presencial, sem lugar, e não é «no escritório dele» (esse pergunta o endereço com botões). */
export function precisaDoLugar(p: { local?: string | null; deslocamento?: Deslocamento; pedirEndereco?: boolean }): boolean {
  return !p.local && !p.pedirEndereco && p.deslocamento !== "dono_vai";
}

/** Quanto antes sai o lembrete ao CONVIDADO (minutos). */
export const ANTECEDENCIA_VISITA_MIN = 60;
export const ANTECEDENCIA_SAIDA_MIN = 90;

/** Quem recebe a rota. Sem `deslocamento` (convite de antes, ou online): o convidado, como sempre foi. */
export function rotaPara(d: Deslocamento | null | undefined): { convidado: boolean; dono: boolean } {
  if (d === "dono_vai") return { convidado: false, dono: true };
  if (d === "encontro") return { convidado: true, dono: true };
  return { convidado: true, dono: false };
}

/** A frase de quem vai, no resumo. */
export function fraseDoDeslocamento(d: Deslocamento, nomeExterno: string): string {
  const quem = primeiroNome(nomeExterno);
  if (d === "dono_vai") return `Você vai até ${quem}.`;
  if (d === "convidado_vem") return `${quem} vem até você.`;
  return "Vocês se encontram lá.";
}

/** As mensagens que vão sair, uma por linha («▸ *João*, 1 h antes: lembrete, sem rota»). */
export function mensagensDaReuniao(p: ReuniaoComLugar, primeira = "convite para confirmar"): string[] {
  const quem = primeiroNome(p.externo.nome);
  const l = (para: string, quando: string, o: string) => `▸ *${para}*, ${quando}: ${o}`;
  const linhas = [l(quem, "agora", p.pedirEndereco ? `${primeira}; depois do «Confirmo», eu peço o endereço` : primeira)];
  if (p.videochamada) {
    linhas.push(l(quem, "30 min antes", "lembrete com o botão do Meet"));
    return linhas;
  }
  if (p.pedirEndereco) linhas.push(l("Você", "quando chegar", `o endereço que ${quem} mandar (se até a véspera não vier, te aviso)`));
  const rota = rotaPara(p.deslocamento);
  linhas.push(rota.convidado ? l(quem, "1h30 antes", "lembrete com Google Maps e Waze") : l(quem, "1 h antes", "lembrete, sem rota"));
  if (rota.dono) linhas.push(l("Você", "1h30 antes", "«Hora de sair», com Google Maps e Waze"));
  return linhas;
}
