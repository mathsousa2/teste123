// O app do Matheus IV (iPhone e Android): o canal que fala com o MESMO núcleo
// do WhatsApp. Puro — o que o servidor (`canal-app.server.ts`) e os testes usam.
//
// A pessoa entra com a conta do M4; quem ela é no Matheus IV sai do telefone
// do cadastro dela, conferido contra a lista ativa (`assessor_numeros`). Sem
// telefone, ou fora da lista, o app não conversa — a mesma regra do WhatsApp.

import type { CapacidadesGoogle } from "./google-conectores";
import type { ConexoesIphone, EscritaApp } from "./iphone";
import type { LinhaPermissao } from "./permissoes";
import type { Preferencias, Recorrencia, Tarefa } from "./tipos";
import { infoParcela, resumoDoMes, type Despesa, type InfoParcela, type LinhaCategoria } from "./despesas";

/** O telefone do cadastro do M4 → só dígitos com o 55 (o cadastro guarda «(11) 9…» às vezes). */
export function telefoneDoCadastro(bruto: string | null | undefined): string | null {
  const t = String(bruto ?? "").trim();
  const d = t.replace(/\D/g, "");
  if (!d) return null;
  // Com «+», o DDI está escrito: só vale o do Brasil.
  if (t.startsWith("+") && !d.startsWith("55")) return null;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  return null;
}

/** O prefixo das mensagens do app em `assessor_mensagens.wamid` — o WhatsApp nunca usa. */
export const PREFIXO_APP = "app.";

export type MensagemApp = {
  id: string;
  direcao: "entrada" | "saida";
  texto: string;
  em: string;
  /** Veio pelo WhatsApp ou pelo app — a conversa é uma só. */
  canal: "whatsapp" | "app";
};

export type PedidoApp = {
  id: string;
  acao: string;
  resumo: string;
  estado: "aguardando" | "confirmada" | "descartada" | "falhou" | "expirada" | "substituida";
  em: string;
  resolvidoEm: string | null;
};

export type EstadoApp = {
  pessoa: { nome: string; papel: "dono" | "equipe" };
  mensagens: MensagemApp[];
  /** A proposta esperando resposta agora, com os botões — o cartão no fim da conversa. */
  pendente: { id: string; resumo: string; botoes: { id: string; titulo: string }[] } | null;
  pedidos: PedidoApp[];
  permissoes: LinhaPermissao[];
  conectores: ConectoresApp;
  /** As pendências abertas (aba Metas). */
  tarefas: TarefaApp[];
  /** Resumos e lembretes que ele manda sozinho (Configurações › Quando eu falo). */
  preferencias: PreferenciasApp;
  /** Os últimos resumos enviados (aba Resumos). */
  resumos: ResumoApp[];
  /** Os gastos pessoais do mês atual e os meses com relatório (Resumos › Despesas). */
  gastos: GastosApp;
  /**
   * Calendário, Contatos e Lembretes do iPhone: o que está conectado (e quando
   * sincronizou) e o que o app tem de gravar. `null` = não deu para ler agora
   * (o app mantém o que sabe e não grava nada).
   */
  iphone: IphoneApp | null;
};

export type IphoneApp = { conexoes: ConexoesIphone; escritas: EscritaApp[] };

/**
 * Os conectores, como o Muse mostra: o que está ligado e se dá para ligar.
 * `pronto: false` = falta a configuração única do M4 (chaves na Vercel), não da pessoa.
 */
export type ConectoresApp = {
  /** A agenda Google PRÓPRIA da pessoa (o e-mail), ou `null`. */
  agendaPropria: string | null;
  /** A agenda do M4, que vale para quem não conectou a sua. */
  agendaM4: boolean;
  /** O botão «Conectar» do Google funciona (as chaves do Google estão no M4). */
  googlePronto: boolean;
  /** O Matheus IV consegue responder (a chave da IA está no M4). */
  iaPronta: boolean;
  /**
   * A conta Google da pessoa (06/12): o e-mail e o que está ligado nela.
   * `null` = nenhuma conta. `verificado: false` = o Google ainda não verificou
   * o app (aparece o aviso «não verificado»; até 100 pessoas convidadas).
   */
  google: {
    email: string;
    /** «interno» = conta da M4 (lê e-mail e o Drive inteiro); «publico» = outra conta (envia e-mail; Drive só o escolhido). */
    tipo: "interno" | "publico";
    ligados: CapacidadesGoogle;
  } | null;
  /** O login para contas de fora da M4 está configurado (senão o app diz «em breve»). */
  googlePublicoPronto: boolean;
  /** O Google já verificou o app PÚBLICO (some o aviso «não verificado»). Contas da M4 nunca veem o aviso. */
  googleVerificado: boolean;
  /** Sem conta ligada: qual login sugerir, pelo e-mail do cadastro no M4. */
  googleSugerido: "interno" | "publico";
};

export type RespostaApp = { texto: string; botoes: { id: string; titulo: string }[] | null };

export function canalDoWamid(wamid: string | null): "whatsapp" | "app" {
  return wamid?.startsWith(PREFIXO_APP) ? "app" : "whatsapp";
}

// ── As abas do app (05/12): Resumos, Metas (pendências) e «Como eu funciono» ──


/** Uma pendência aberta da própria pessoa, como a aba Metas mostra. */
export type TarefaApp = {
  id: string;
  texto: string;
  data: string | null;
  hora: string | null;
  recorrencia: Recorrencia | null;
  /** Cobrança: espera a resposta desta pessoa. */
  aguarda: string | null;
  /** Anotada sem data: ele perguntou «Para quando?». */
  aguardaPrazo: boolean;
  modo: "prazo" | "lembrar";
};

export function tarefaParaApp(t: Tarefa): TarefaApp {
  return {
    id: t.id,
    texto: t.texto,
    data: t.data,
    hora: t.hora,
    recorrencia: t.recorrencia,
    aguarda: t.aguarda?.nome ?? null,
    aguardaPrazo: !!t.aguardaPrazo,
    modo: t.modo === "lembrar" ? "lembrar" : "prazo",
  };
}

export type TipoResumo = "resumo_dia" | "resumo_noite" | "resumo_semana";
export const TIPOS_RESUMO: TipoResumo[] = ["resumo_dia", "resumo_noite", "resumo_semana"];

/** Um resumo que ele mandou (aqui e no WhatsApp), com o texto como saiu. */
export type ResumoApp = { id: string; tipo: TipoResumo; em: string; texto: string | null };

/**
 * O aviso registra QUE o resumo saiu; o texto está na mensagem de saída gravada
 * logo depois. Junta cada aviso com a primeira saída até 5 min depois dele
 * (a versão completa guardada no aviso, se houver, vence).
 */
export function juntarResumos(
  avisos: { id: string; tipo: TipoResumo; criado_em: string; completo: string | null }[],
  saidas: { texto: string; criado_em: string }[],
): ResumoApp[] {
  const ord = [...saidas].sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  return avisos.map((a) => {
    const t0 = Date.parse(a.criado_em);
    const s = ord.find((m) => {
      const t = Date.parse(m.criado_em);
      return t >= t0 - 1000 && t <= t0 + 5 * 60_000;
    });
    return { id: a.id, tipo: a.tipo, em: a.criado_em, texto: a.completo?.trim() || s?.texto || null };
  });
}

export type PreferenciasApp = Preferencias & { lembretePadraoMinutos: number };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * O que o app pode mudar nas preferências — validado campo a campo. Devolve só
 * os campos enviados; qualquer valor fora do formato recusa o pedido inteiro.
 */
export function preferenciasDoApp(c: unknown): Partial<Preferencias> | null {
  if (!c || typeof c !== "object") return null;
  const e = c as Record<string, unknown>;
  const p: Partial<Preferencias> = {};
  for (const k of ["resumoDia", "resumoNoite", "resumoSemana"] as const) {
    if (!(k in e)) continue;
    const v = e[k];
    if (v === null) p[k] = null;
    else if (typeof v === "string" && HHMM.test(v)) p[k] = v;
    else return null;
  }
  if ("resumoDias" in e) {
    const d = e.resumoDias;
    if (!Array.isArray(d) || d.length === 0 || d.length > 7) return null;
    if (!d.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)) return null;
    p.resumoDias = [...new Set(d as number[])].sort();
  }
  if ("lembretesMinutos" in e) {
    const m = e.lembretesMinutos;
    if (m === null) p.lembretesMinutos = null;
    else if (Array.isArray(m) && m.length <= 4 && m.every((n) => Number.isInteger(n) && n >= 0 && n <= 7 * 24 * 60)) {
      p.lembretesMinutos = [...new Set(m as number[])].sort((a, b) => b - a);
    } else return null;
  }
  if ("lembrarAgendaToda" in e) {
    if (typeof e.lembrarAgendaToda !== "boolean") return null;
    p.lembrarAgendaToda = e.lembrarAgendaToda;
  }
  if ("horaDeSairAgendaToda" in e) {
    if (typeof e.horaDeSairAgendaToda !== "boolean") return null;
    p.horaDeSairAgendaToda = e.horaDeSairAgendaToda;
  }
  return Object.keys(p).length ? p : null;
}

// ── Gastos pessoais (06/12) ──

export type GastoApp = Pick<Despesa, "id" | "valorCentavos" | "descricao" | "categoria" | "data" | "forma"> & {
  /** A marca reconhecida («uber», «ifood», «spotify»), para o logo; `null` = nenhuma. */
  marca: string | null;
  /** Compra parcelada: «3/10» e, ao tocar, «R$ 1.200,00 em 10× · faltam 7 (R$ 840,00)». `null` = à vista. */
  parcela: InfoParcela | null;
};

export type GastosApp = {
  /** O mês mostrado, "AAAA-MM" (no estado, o atual). */
  mes: string;
  totalCentavos: number;
  /** O total do mês anterior, para «8% a menos que outubro» (`null` = sem gasto lá). */
  anteriorTotalCentavos: number | null;
  quantos: number;
  porCategoria: LinhaCategoria[];
  /** Os últimos gastos do mês (até 30), do mais novo para o mais velho. */
  recentes: GastoApp[];
  /** Os meses com gasto (para baixar o relatório), do mais novo para o mais velho. */
  meses: string[];
  /** Parcelas de compras parceladas que vencem depois deste mês (0 = nenhuma). */
  aVencerCentavos: number;
};

/** A tela de despesas do app, a partir dos gastos do mês (já filtrados pela pessoa). */
export function gastosParaApp(
  mes: string,
  doMes: Despesa[],
  meses: string[],
  anteriorTotalCentavos: number | null = null,
  parcelado: { grupos: Despesa[]; aVencerCentavos: number } = { grupos: [], aVencerCentavos: 0 },
): GastosApp {
  const r = resumoDoMes(doMes, mes);
  return {
    mes,
    totalCentavos: r.totalCentavos,
    anteriorTotalCentavos: anteriorTotalCentavos || null,
    quantos: r.quantos,
    porCategoria: r.porCategoria,
    recentes: doMes.slice(0, 30).map((d) => ({
      id: d.id,
      valorCentavos: d.valorCentavos,
      descricao: d.descricao,
      categoria: d.categoria,
      data: d.data,
      forma: d.forma,
      marca: d.marca ?? null,
      parcela: infoParcela(d, parcelado.grupos.length ? parcelado.grupos : doMes),
    })),
    meses,
    aVencerCentavos: parcelado.aVencerCentavos,
  };
}
