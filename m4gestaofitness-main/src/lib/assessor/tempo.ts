// Datas do assessor. O servidor roda em UTC (CLAUDE.md §5); a pessoa fala em
// horário de São Paulo. Toda data que entra e sai do assessor é «local»:
// a string "AAAA-MM-DDTHH:mm" no fuso de São Paulo. A conversão para instante
// passa pelo Intl, nunca por um -03:00 escrito à mão.

export const FUSO = "America/Sao_Paulo";

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"] as const;
const DIAS_LONGOS = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
] as const;

const fmtPartes = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type Partes = { ano: number; mes: number; dia: number; hora: number; minuto: number; segundo: number };

function partesEmSaoPaulo(instante: Date): Partes {
  const p: Record<string, string> = {};
  for (const { type, value } of fmtPartes.formatToParts(instante)) p[type] = value;
  return {
    ano: Number(p.year),
    mes: Number(p.month),
    dia: Number(p.day),
    hora: Number(p.hour),
    minuto: Number(p.minute),
    segundo: Number(p.second),
  };
}

const dois = (n: number) => String(n).padStart(2, "0");

/** O instante, no relógio de São Paulo, como "AAAA-MM-DDTHH:mm". */
export function localDeInstante(instante: Date): string {
  const p = partesEmSaoPaulo(instante);
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}T${dois(p.hora)}:${dois(p.minuto)}`;
}

/** "AAAA-MM-DDTHH:mm" bem formada e que existe no calendário (sem 30/02). */
export function localValida(local: string): boolean {
  const m = LOCAL_RE.exec(local);
  if (!m) return false;
  const [ano, mes, dia, hora, minuto] = m.slice(1).map(Number);
  if (mes < 1 || mes > 12 || hora > 23 || minuto > 59) return false;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/**
 * O instante que corresponde ao relógio de São Paulo marcando `local`.
 * `null` quando a string não é uma data local válida.
 */
export function instanteDeLocal(local: string): Date | null {
  if (!localValida(local)) return null;
  const [ano, mes, dia, hora, minuto] = LOCAL_RE.exec(local)!.slice(1).map(Number);
  const chute = Date.UTC(ano, mes - 1, dia, hora, minuto);
  const deslocamento = (t: number) => {
    const p = partesEmSaoPaulo(new Date(t));
    return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - t;
  };
  let t = chute - deslocamento(chute);
  // Uma segunda passada acerta a borda de uma eventual troca de horário de verão.
  const d2 = deslocamento(t);
  if (chute - d2 !== t) t = chute - d2;
  return new Date(t);
}

/** Dia da semana (0 = domingo) de uma data local, sem depender do fuso do servidor. */
function diaDaSemana(local: string): number {
  const [ano, mes, dia] = local.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

/** "quarta, 08/10" — aceita "AAAA-MM-DD" ou "AAAA-MM-DDTHH:mm". */
export function diaCurto(local: string): string {
  return `${DIAS[diaDaSemana(local)]}, ${local.slice(8, 10)}/${local.slice(5, 7)}`;
}

/** 1 = segunda … 7 = domingo (ISO), de uma data local. */
export function diaDaSemanaIso(local: string): number {
  return diaDaSemana(local) || 7;
}

/** "AAAA-MM-DD" + n dias, sem passar por fuso nenhum. */
export function somarDias(data: string, n: number): string {
  const [ano, mes, dia] = data.slice(0, 10).split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia + n));
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;
}

/** Último dia do mês de "AAAA-MM". */
function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/**
 * A primeira data ≥ `aPartirDe` que segue a regra, ancorada em `data`:
 * diária; dias úteis (segunda a sexta); semanal (o mesmo dia da semana de
 * `data`); mensal (o mesmo dia do mês — no mês que não tem, o último dia).
 */
export function proximaOcorrencia(
  data: string,
  recorrencia: "diaria" | "dias_uteis" | "semanal" | "mensal",
  aPartirDe: string,
): string {
  const inicio = data > aPartirDe ? data : aPartirDe;
  if (recorrencia === "diaria") return inicio;
  if (recorrencia === "dias_uteis") {
    let d = inicio;
    while (diaDaSemanaIso(d) > 5) d = somarDias(d, 1);
    return d;
  }
  if (recorrencia === "semanal") {
    let d = data;
    while (d < aPartirDe) d = somarDias(d, 7);
    return d;
  }
  const diaAncora = Number(data.slice(8, 10));
  let ano = Number(data.slice(0, 4));
  let mes = Number(data.slice(5, 7));
  for (;;) {
    const dia = Math.min(diaAncora, ultimoDiaDoMes(ano, mes));
    const d = `${ano}-${dois(mes)}-${dois(dia)}`;
    if (d >= aPartirDe) return d;
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
}

/** "todo dia", "de segunda a sexta", "toda quarta", "todo dia 15". */
export function descreverRecorrencia(
  recorrencia: "diaria" | "dias_uteis" | "semanal" | "mensal",
  data: string,
): string {
  if (recorrencia === "diaria") return "todo dia";
  if (recorrencia === "dias_uteis") return "de segunda a sexta";
  if (recorrencia === "semanal") {
    const dia = DIAS[diaDaSemana(data)];
    return dia === "sábado" || dia === "domingo" ? `todo ${dia}` : `toda ${dia}`;
  }
  return `todo dia ${Number(data.slice(8, 10))}`;
}

/** "HH:MM" válido (00:00 a 23:59). */
export function horaValida(hora: string): boolean {
  const m = /^(\d{2}):(\d{2})$/.exec(hora);
  return !!m && Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

/** "terça-feira, 07/10/2026, 14:32" — o «agora» que o modelo recebe. */
export function descreverAgora(agora: Date): string {
  const local = localDeInstante(agora);
  return `${DIAS_LONGOS[diaDaSemana(local)]}, ${local.slice(8, 10)}/${local.slice(5, 7)}/${local.slice(0, 4)}, ${local.slice(11)}`;
}

/**
 * "quinta, 08/10, das 15:00 às 16:00"; atravessando o dia,
 * "quinta, 08/10, 22:00 → sexta, 09/10, 01:00".
 */
/** A hora como se fala (voz do Matheus IV, 08/10): "15:00" → "15h", "15:30" → "15h30", "09:00" → "9h". */
export function horaFalada(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  const m = hhmm.slice(3, 5);
  return m === "00" ? `${h}h` : `${h}h${m}`;
}

export function descreverIntervalo(inicioLocal: string, fimLocal: string): string {
  if (inicioLocal.slice(0, 10) === fimLocal.slice(0, 10)) {
    return `${diaCurto(inicioLocal)}, das ${horaFalada(inicioLocal.slice(11))} às ${horaFalada(fimLocal.slice(11))}`;
  }
  return `${diaCurto(inicioLocal)}, ${horaFalada(inicioLocal.slice(11))} → ${diaCurto(fimLocal)}, ${horaFalada(fimLocal.slice(11))}`;
}

/** Evento de dia inteiro do Google: `fimData` é exclusivo ("2026-10-09" para um dia só, o 08). */
export function descreverDiaInteiro(inicioData: string, fimDataExclusivo: string): string {
  const ultimo = new Date(Date.UTC(
    Number(fimDataExclusivo.slice(0, 4)),
    Number(fimDataExclusivo.slice(5, 7)) - 1,
    Number(fimDataExclusivo.slice(8, 10)) - 1,
  ));
  const ultimoLocal = `${ultimo.getUTCFullYear()}-${dois(ultimo.getUTCMonth() + 1)}-${dois(ultimo.getUTCDate())}T00:00`;
  const primeiro = `${inicioData}T00:00`;
  if (ultimoLocal.slice(0, 10) <= inicioData) return `${diaCurto(primeiro)}, dia inteiro`;
  return `${diaCurto(primeiro)} → ${diaCurto(ultimoLocal)}, dia inteiro`;
}

/** Como o Google Agenda recebe um horário local: sem deslocamento, com o fuso nomeado. */
export function paraGoogle(local: string): { dateTime: string; timeZone: string } {
  return { dateTime: `${local}:00`, timeZone: FUSO };
}

/** "30 min", "1 h", "1 h 30 min", "1 dia". */
/** "1 dia e 1 h antes", "30 min antes", "sem lembrete". */
export function descreverLembretes(minutos: number[]): string {
  if (minutos.length === 0) return "sem lembrete";
  const partes = [...minutos].sort((a, b) => b - a).map(descreverMinutos);
  const lista = partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
  return `${lista} antes`;
}

export function descreverMinutos(minutos: number): string {
  if (minutos % 1440 === 0) return minutos === 1440 ? "1 dia" : `${minutos / 1440} dias`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
