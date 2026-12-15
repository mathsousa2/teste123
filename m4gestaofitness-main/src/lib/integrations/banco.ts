// Regras puras da tela de saúde da integração bancária (Santander).
// Só metadado de execução: NUNCA ler banco_transacoes nem o campo `bruto` —
// o extrato contém nome completo e CPF de funcionários (folha de pagamento).

export type NivelSemaforo = "verde" | "ambar" | "vermelho" | "neutro";

/** Data "YYYY-MM-DD" no fuso de São Paulo (o banco roda para o Brasil). */
export function dataSp(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Dias de `hoje` até `validoAte` (negativo = vencido). Compara datas, não horas. */
export function diasAte(validoAte: string, hoje: Date): number {
  const [y, m, d] = validoAte.split("-").map(Number);
  const [hy, hm, hd] = dataSp(hoje).split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(hy, hm - 1, hd)) / 86_400_000);
}

/**
 * Semáforo do certificado A1: verde > 30 dias, âmbar de 30 a 0, vermelho vencido.
 * Sem validade cadastrada vira âmbar — sem ela o aviso de vencimento não existe.
 */
export function nivelCertificado(validoAte: string | null, hoje: Date): NivelSemaforo {
  if (!validoAte) return "ambar";
  const dias = diasAte(validoAte, hoje);
  if (dias < 0) return "vermelho";
  if (dias <= 30) return "ambar";
  return "verde";
}

/**
 * Semáforo da sincronização: verde < 36h, âmbar de 36h a 72h, vermelho > 72h.
 * Nunca sincronizou é neutro ("aguardando a primeira sincronização"), não vermelho.
 */
export function nivelSincronizacao(ultimaSyncEm: string | null, agora: Date): NivelSemaforo {
  if (!ultimaSyncEm) return "neutro";
  const horas = (agora.getTime() - new Date(ultimaSyncEm).getTime()) / 3_600_000;
  if (horas < 36) return "verde";
  if (horas <= 72) return "ambar";
  return "vermelho";
}

/** Semáforo de uma execução individual. */
export function nivelExecucao(status: string): NivelSemaforo {
  if (status === "ok") return "verde";
  if (status === "parcial") return "ambar";
  if (status === "erro") return "vermelho";
  return "neutro"; // rodando e desconhecidos
}

const PESO: Record<NivelSemaforo, number> = { vermelho: 3, ambar: 2, verde: 1, neutro: 0 };

/** Pior nível do conjunto — é o que manda no ponto de alerta do menu. */
export function piorNivel(niveis: NivelSemaforo[]): NivelSemaforo {
  let pior: NivelSemaforo = "neutro";
  for (const n of niveis) if (PESO[n] > PESO[pior]) pior = n;
  return pior;
}

/** "há 5 min", "há 3 horas", "há 2 dias". */
export function fmtRelativo(iso: string, agora: Date): string {
  const ms = agora.getTime() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `há ${h} hora${h === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24);
  return `há ${d} dia${d === 1 ? "" : "s"}`;
}

/** "21/08/2026 14:32" no fuso de São Paulo. */
export function fmtDataHora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** "2026-11-21" → "21/11/2026" sem conversão de fuso (coluna date). */
export function fmtDataBR(d: string): string {
  const [y, m, dd] = d.split("-");
  return `${dd}/${m}/${y}`;
}

/** Janela da execução: coluna date vira dd/mm/aaaa; timestamp vira data+hora. */
export function fmtDataOuDataHora(v: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDataBR(v) : fmtDataHora(v);
}

/** Duração entre início e fim: "45 s", "2 min 10 s", "1 h 3 min". */
export function fmtDuracao(inicio: string, fim: string | null): string {
  if (!fim) return "em andamento";
  const s = Math.max(0, Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return s % 60 === 0 ? `${min} min` : `${min} min ${s % 60} s`;
  const h = Math.floor(min / 60);
  return min % 60 === 0 ? `${h} h` : `${h} h ${min % 60} min`;
}

/** "58158083000121" → "58.158.083/0001-21" (devolve o original se não tiver 14 dígitos). */
export function fmtCnpj(cnpj: string): string {
  const d = cnpj.replace(/\D/g, "");
  if (d.length !== 14) return cnpj;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export const STATUS_ROTULO: Record<string, string> = {
  ok: "Concluída",
  parcial: "Parcial",
  erro: "Erro",
  rodando: "Em andamento",
};

export function rotuloStatus(status: string): string {
  return STATUS_ROTULO[status] ?? status;
}

// ===== "Importar extrato": pedidos manuais de leitura =====
// Só metadado de fila: a leitura em si é feita pelo worker externo a partir
// de banco_sync_pedidos. Aqui só montamos janelas e rótulos.

/** Um mês da tira de 12, com a janela pronta para banco_pedido_criar. */
export interface MesTira {
  /** "2026-08" — casa com o resultado de banco_meses_carregados. */
  chave: string;
  /** "ago/2026" */
  rotulo: string;
  de: string;
  /** Último dia do mês; no mês corrente é hoje, porque a função recusa data futura. */
  ate: string;
  corrente: boolean;
  /** Linhas já gravadas; null = mês vazio (a informação principal da tira). */
  linhas: number | null;
}

const MES_ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-08-01" → "2026-08" (a RPC devolve o mês como coluna date). */
export function chaveMes(mes: string): string {
  return mes.slice(0, 7);
}

/**
 * Os últimos 12 meses, do mais recente para o mais antigo, no fuso de
 * São Paulo (o banco roda para o Brasil).
 */
export function tiraMeses(agora: Date, carregados: { mes: string; linhas: number }[]): MesTira[] {
  const linhasPorMes = new Map(carregados.map((c) => [chaveMes(c.mes), c.linhas]));
  const hoje = dataSp(agora);
  const [anoHoje, mesHoje] = hoje.split("-").map(Number);
  const out: MesTira[] = [];
  for (let i = 0; i < 12; i++) {
    // Aritmética em UTC para não depender do fuso da máquina.
    const base = new Date(Date.UTC(anoHoje, mesHoje - 1 - i, 1));
    const y = base.getUTCFullYear();
    const m = base.getUTCMonth();
    const chave = `${y}-${String(m + 1).padStart(2, "0")}`;
    const corrente = i === 0;
    const ultimoDia = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    out.push({
      chave,
      rotulo: `${MES_ABREV[m]}/${y}`,
      de: `${chave}-01`,
      ate: corrente ? hoje : `${chave}-${String(ultimoDia).padStart(2, "0")}`,
      corrente,
      linhas: linhasPorMes.get(chave) ?? null,
    });
  }
  return out;
}

export const PEDIDO_ROTULO: Record<string, string> = {
  pendente: "Na fila",
  rodando: "Rodando",
  feito: "Feito",
  erro: "Erro",
};

export function rotuloPedido(status: string): string {
  return PEDIDO_ROTULO[status] ?? status;
}

/** Semáforo do pedido: feito verde, erro vermelho, fila/execução neutros. */
export function nivelPedido(status: string): NivelSemaforo {
  if (status === "feito") return "verde";
  if (status === "erro") return "vermelho";
  return "neutro";
}

/** Pendente há mais de 3 minutos: o worker, que confere a cada minuto, deveria ter pego. */
export function pedidoEsquecido(status: string, pedidoEm: string, agora: Date): boolean {
  if (status !== "pendente") return false;
  return agora.getTime() - new Date(pedidoEm).getTime() > 3 * 60_000;
}

// ===== Conciliação bancária: destinos e janelas =====
// Espelha as regras de banco_conciliar (SQL): misturar sinais só permite
// Linha do DRE / Não é DRE; "Já veio do EVO" só aparece para entradas.

export type DestinoConciliacao = "linha" | "extra" | "evo" | "fora";

/** Destinos possíveis para a seleção, conforme o sinal (credito_debito) dos lançamentos. */
export function destinosPara(sinais: string[]): DestinoConciliacao[] {
  const temDebito = sinais.includes("DEBITO");
  const temCredito = sinais.includes("CREDITO");
  if (temDebito && temCredito) return ["linha", "fora"];
  if (temCredito && !temDebito) return ["linha", "extra", "evo", "fora"];
  return ["linha", "extra", "fora"];
}

/** Rótulo do destino; "extra" muda de nome conforme o sinal (entrada x despesa). */
export function rotuloDestino(destino: DestinoConciliacao, sinal: string | null): string {
  switch (destino) {
    case "linha":
      return "Linha do DRE";
    case "extra":
      return sinal === "CREDITO" ? "Entrada extra" : "Despesa extra";
    case "evo":
      return "Já veio do EVO";
    case "fora":
      return "Não é DRE";
  }
}

/** Janela [de, ate] de um mês (mes0 é 0-indexed, como no resto do app), em ISO. */
export function janelaMes(ano: number, mes0: number): { de: string; ate: string } {
  const mm = String(mes0 + 1).padStart(2, "0");
  const ultimo = new Date(Date.UTC(ano, mes0 + 1, 0)).getUTCDate();
  return { de: `${ano}-${mm}-01`, ate: `${ano}-${mm}-${String(ultimo).padStart(2, "0")}` };
}

/** Minúsculas e sem acento — a busca da conciliação não distingue caso nem acento. */
export function normalizarBusca(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Campos do lançamento que a busca da fila enxerga (estrutural). */
export interface AlvoBusca {
  historico: string;
  complemento?: string | null;
  documento?: string | null;
  /** Valor com sinal; a busca compara o módulo. */
  valor?: number | null;
}

/**
 * Termo digitado interpretado como dinheiro: tira "R$", espaços e pontos de
 * milhar, e a vírgula vira ponto decimal. Devolve null quando não sobra um
 * número — aí não é busca por valor.
 */
export function valorDaBusca(busca: string): { numero: number; comCentavos: boolean } | null {
  const limpo = busca.trim().replace(/^r\$/i, "").replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  return { numero: Number(limpo), comCentavos: limpo.includes(".") };
}

/** Centavos inteiros — evita que 38000.00 e 38000 discordem por float. */
function centavos(v: number): number {
  return Math.round(v * 100);
}

/**
 * Verdadeiro quando a busca aparece no histórico, no complemento, no número do
 * documento ou casa com o valor. Valor digitado com centavos casa exato; valor
 * inteiro casa com a parte inteira (38000 acha R$ 38.000,49 e NÃO acha
 * R$ 380.000,00).
 */
export function correspondeBusca(l: AlvoBusca, busca: string): boolean {
  const alvo = normalizarBusca(busca.trim());
  if (!alvo) return true;
  if (normalizarBusca(l.historico).includes(alvo)) return true;
  if (normalizarBusca(l.complemento ?? "").includes(alvo)) return true;
  if (normalizarBusca(l.documento ?? "").includes(alvo)) return true;
  const num = valorDaBusca(busca);
  if (num && l.valor != null) {
    const abs = Math.abs(l.valor);
    return num.comCentavos
      ? centavos(abs) === centavos(num.numero)
      : Math.trunc(abs) === Math.trunc(num.numero);
  }
  return false;
}


// ===== Prévia do DRE e seleção em massa =====

/**
 * Chave do mapa combinado do DRE (combineEntries) para um row_id vindo da
 * conciliação. Destino "linha"/"evo" referencia uma linha real do DRE — a
 * chave é o próprio row_id. Destino "extra" grava o id do GRUPO, e
 * despesa/entrada extra vive no mapa sob a chave sintética `__g_<grupo>`
 * (mesma convenção de extrasByRowForMonth em combine.ts). Errar isso coloca
 * o dinheiro no grupo errado sem nenhum erro na tela.
 */
export function chaveDre(rowId: string, grupoIds: ReadonlySet<string>): string {
  return grupoIds.has(rowId) ? `__g_${rowId}` : rowId;
}

/**
 * Ids entre a âncora e o alvo na lista VISÍVEL, inclusive — o shift+clique
 * marca o intervalo inteiro, nunca alterna. Âncora fora da lista (filtro
 * mudou) devolve só o alvo.
 */
export function intervaloIds<T extends { id: string }>(
  linhas: readonly T[],
  ancora: string,
  alvo: string,
): string[] {
  const iA = linhas.findIndex((l) => l.id === ancora);
  const iB = linhas.findIndex((l) => l.id === alvo);
  if (iB < 0) return [];
  if (iA < 0) return [alvo];
  const [de, ate] = iA <= iB ? [iA, iB] : [iB, iA];
  return linhas.slice(de, ate + 1).map((l) => l.id);
}

// ===== Competência da classificação =====
// O mês a que a despesa pertence nem sempre é o mês em que o dinheiro saiu
// (boleto de junho pago em julho). A tela deixa trocar a competência dentro
// de uma faixa curta em torno das datas dos lançamentos selecionados.

/** Desloca (ano, mes0) por delta meses — mes0 é 0-indexed, como no resto do app. */
export function deslocarMes(ano: number, mes0: number, delta: number): { ano: number; mes: number } {
  const t = ano * 12 + mes0 + delta;
  return { ano: Math.floor(t / 12), mes: ((t % 12) + 12) % 12 };
}

/**
 * Faixa de competência oferecida ao classificar: de 6 meses antes do
 * lançamento mais ANTIGO até 1 mês depois do mais RECENTE. Cobre pagamento
 * atrasado e adiantado e impede escolher 2019 por engano — fora da faixa,
 * a tela simplesmente não oferece. Lista vazia devolve faixa nula (ano 0):
 * sem seleção, nenhuma competência é válida.
 */
export function faixaCompetencia(datas: readonly string[]): {
  minAno: number;
  minMes: number;
  maxAno: number;
  maxMes: number;
} {
  let min = Infinity;
  let max = -Infinity;
  for (const d of datas) {
    const v = Number(d.slice(0, 4)) * 12 + (Number(d.slice(5, 7)) - 1);
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === Infinity) return { minAno: 0, minMes: 0, maxAno: 0, maxMes: 0 };
  const de = deslocarMes(Math.floor(min / 12), min % 12, -6);
  const ate = deslocarMes(Math.floor(max / 12), max % 12, 1);
  return { minAno: de.ano, minMes: de.mes, maxAno: ate.ano, maxMes: ate.mes };
}

// ===== Estado do card de importação (Puxar extrato) =====

/** Estado que o card do mês mostra enquanto um pedido cruza aquele mês. */
export type EstadoCard =
  | { tipo: "fila"; segundos: number }
  | { tipo: "lendo"; segundos: number; de: string; ate: string }
  | { tipo: "feito"; novas: number | null; repetidas: number | null }
  | { tipo: "erro"; segundos: number; mensagem: string | null }
  | { tipo: "normal" };

/** Janela em que um novo pedido da mesma janela é recusado pela RPC. */
export const JANELA_BLOQUEIO_MS = 10 * 60_000;
/** Quanto tempo o carimbo "feito" fica visível no card. */
export const FEITO_VISIVEL_MS = 10_000;

/** Subconjunto de BancoPedidoInfo que o estado do card precisa (estrutural). */
export interface PedidoJanela {
  janelaDe: string;
  janelaAte: string;
  status: string;
  pedidoEm: string;
  inicio: string | null;
  fim: string | null;
  erro: string | null;
  linhasNovas: number | null;
  linhasRepetidas: number | null;
}

/**
 * Estado de um mês da tira a partir dos pedidos cuja janela cruza o mês
 * (inclusive os de "Período personalizado"; se dois cruzam, manda o mais
 * recente) + o cooldown de 10 minutos por janela, que vale também para
 * retentar depois de erro.
 */
export function estadoDoMes(
  mes: Pick<MesTira, "de" | "ate">,
  pedidos: readonly PedidoJanela[],
  agoraMs: number,
): { estado: EstadoCard; cooldownMs: number } {
  const recentes = pedidos
    .filter((p) => p.janelaDe <= mes.ate && p.janelaAte >= mes.de)
    .sort((a, b) => (a.pedidoEm < b.pedidoEm ? 1 : -1));

  let estado: EstadoCard = { tipo: "normal" };
  const andamento = recentes.find((p) => !p.fim && p.status !== "erro");
  if (andamento) {
    // fim nulo & início nulo → na fila; fim nulo & início preenchido → lendo.
    estado = andamento.inicio
      ? {
          tipo: "lendo",
          segundos: Math.max(0, Math.floor((agoraMs - Date.parse(andamento.inicio)) / 1000)),
          de: andamento.janelaDe,
          ate: andamento.janelaAte,
        }
      : { tipo: "fila", segundos: Math.max(0, Math.floor((agoraMs - Date.parse(andamento.pedidoEm)) / 1000)) };
  } else {
    const erroRecente = recentes.find(
      (p) => p.status === "erro" && agoraMs - Date.parse(p.pedidoEm) < JANELA_BLOQUEIO_MS,
    );
    if (erroRecente) {
      // Tempo total do pedido que falhou: da fila até o erro (fim − pedido_em).
      const fimMs = erroRecente.fim ? Date.parse(erroRecente.fim) : agoraMs;
      estado = {
        tipo: "erro",
        segundos: Math.max(0, Math.floor((fimMs - Date.parse(erroRecente.pedidoEm)) / 1000)),
        mensagem: erroRecente.erro,
      };
    } else {
      const feitoRecente = recentes.find(
        (p) => p.status === "feito" && p.fim && agoraMs - Date.parse(p.fim) < FEITO_VISIVEL_MS,
      );
      if (feitoRecente) {
        estado = { tipo: "feito", novas: feitoRecente.linhasNovas, repetidas: feitoRecente.linhasRepetidas };
      }
    }
  }

  const ultimoPedidoMs = recentes.reduce((max, p) => Math.max(max, Date.parse(p.pedidoEm)), 0);
  const cooldownMs = ultimoPedidoMs > 0 ? Math.max(0, JANELA_BLOQUEIO_MS - (agoraMs - ultimoPedidoMs)) : 0;
  return { estado, cooldownMs };
}
