// As pendências do Matheus IV (`assessor_tarefas`): o que a pessoa tem a fazer —
// «resolver tal coisa», «falar com o João amanhã», «toda segunda conferir o
// caixa». Não é compromisso: não ocupa horário na agenda. Puro: as
// ferramentas, o núcleo e as rotinas usam as mesmas regras.

import {
  descreverRecorrencia,
  diaCurto,
  horaFalada,
  localDeInstante,
  localValida,
  horaValida,
  proximaOcorrencia,
  somarDias,
  diaDaSemanaIso,
} from "./tempo";
import type { ModoTarefa, Recorrencia, Tarefa } from "./tipos";

export const MAX_TEXTO_TAREFA = 500;
/** Quantas pendências um resumo mostra antes de «… e mais N». */
export const MAX_NO_RESUMO = 5;

export type EntradaTarefa = {
  texto: string;
  data: string | null;
  hora: string | null;
  recorrencia: Recorrencia | null;
  /** «prazo» (padrão) ou «lembrar». */
  modo?: ModoTarefa | null;
};

/** O tamanho máximo das anotações de uma pendência. */
export const MAX_NOTAS = 600;

/** Uma anotação limpa (uma linha, espaços juntos), ou `null` se vazia. */
export function limparNota(n: string | null | undefined): string | null {
  const t = (n ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, MAX_NOTAS) : null;
}

/** Acrescenta uma anotação às que a pendência já tem (« · » entre elas); corta no máximo pelo começo. */
export function juntarNotas(antes: string | null, nova: string): string | null {
  const n = limparNota(nova);
  if (!n) return null;
  const tudo = antes ? `${antes} · ${n}` : n;
  return tudo.length > MAX_NOTAS ? tudo.slice(tudo.length - MAX_NOTAS) : tudo;
}

/** Sem prazo e parada há tanto tempo: volta ao resumo da semana (decisão de 05/12). */
export const DIAS_PARADA = 14;

export function dataValida(data: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && localValida(`${data}T00:00`);
}

/**
 * Normaliza o pedido antes de gravar:
 *  · hora sem data → hoje, se a hora ainda não passou; senão amanhã;
 *  · recorrente sem data → começa hoje;
 *  · recorrente anda até a próxima ocorrência (e pula a de hoje, se a hora já passou);
 *  · não recorrente no passado é recusada — anotar «ontem» não lembra ninguém.
 */
export function prepararTarefa(
  e: EntradaTarefa,
  agora: Date,
): { ok: true; tarefa: Omit<Tarefa, "id" | "telefone"> } | { ok: false; erro: string } {
  const texto = e.texto.replace(/\s+/g, " ").trim();
  if (!texto) return { ok: false, erro: "a pendência precisa de um texto." };
  if (texto.length > MAX_TEXTO_TAREFA) return { ok: false, erro: `texto longo demais (máximo ${MAX_TEXTO_TAREFA} caracteres).` };
  if (e.hora != null && !horaValida(e.hora)) return { ok: false, erro: `hora inválida: "${e.hora}". Use "HH:MM".` };
  if (e.data != null && !dataValida(e.data)) return { ok: false, erro: `data inválida: "${e.data}". Use "AAAA-MM-DD".` };

  const local = localDeInstante(agora);
  const hoje = local.slice(0, 10);
  const horaAgora = local.slice(11);
  let data = e.data;
  if (data == null && e.hora != null) data = e.hora > horaAgora ? hoje : somarDias(hoje, 1);
  if (data == null && e.recorrencia != null) data = hoje;

  if (data != null && e.recorrencia != null) {
    data = proximaOcorrencia(data, e.recorrencia, hoje);
    if (data === hoje && e.hora != null && e.hora <= horaAgora) {
      data = proximaOcorrencia(data, e.recorrencia, somarDias(hoje, 1));
    }
  } else if (data != null) {
    if (data < hoje) return { ok: false, erro: "essa data já passou. Confirme o dia com a pessoa." };
    if (data === hoje && e.hora != null && e.hora <= horaAgora) {
      return { ok: false, erro: "esse horário de hoje já passou. Confirme com a pessoa." };
    }
  }
  return { ok: true, tarefa: { texto, data, hora: e.hora, recorrencia: e.recorrencia, modo: e.modo ?? "prazo" } };
}

type DataDaTarefa = Pick<Tarefa, "data" | "recorrencia"> & { modo?: ModoTarefa | null };

/**
 * Atrasada: tem PRAZO (não «me lembra»), não é recorrente, e a data já passou.
 * Recorrente nunca atrasa — anda.
 */
export function atrasada(t: DataDaTarefa, hoje: string): boolean {
  return t.modo !== "lembrar" && t.recorrencia == null && t.data != null && t.data < hoje;
}

/** «Me lembra» cujo dia passou sem ser feita: não é atraso, «ficou de ontem» — e vem para hoje. */
export function ficouPara(t: DataDaTarefa, hoje: string): boolean {
  return t.modo === "lembrar" && t.recorrencia == null && t.data != null && t.data < hoje;
}

/** Dias inteiros entre duas datas "AAAA-MM-DD" (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

/** Sem prazo, parada há `DIAS_PARADA` dias ou mais. Devolve os dias, ou `null`. */
export function diasParada(t: Pick<Tarefa, "data" | "recorrencia" | "criadaEm">, hoje: string): number | null {
  if (t.data != null || t.recorrencia != null || !t.criadaEm) return null;
  const dias = diasEntre(localDeInstante(t.criadaEm).slice(0, 10), hoje);
  return dias >= DIAS_PARADA ? dias : null;
}

/** «Esta semana» = até sexta (decisão de 05/12). Sábado e domingo: a sexta seguinte. */
export function ateSexta(hoje: string): string {
  const d = diaDaSemanaIso(hoje);
  return somarDias(hoje, d <= 5 ? 5 - d : 12 - d);
}

/** «ontem», ou «sexta, 04/12». */
function diaQueFicou(data: string, hoje: string): string {
  return data === somarDias(hoje, -1) ? "ontem" : diaCurto(data);
}

function ddmm(data: string): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`;
}

/** "hoje às 15:00", "amanhã", "sexta, 10/10", "sem prazo", "toda segunda (próxima: segunda, 12/10)". */
export function descreverQuando(t: Pick<Tarefa, "data" | "hora" | "recorrencia">, hoje: string): string {
  if (t.data == null) return "sem prazo";
  const hora = t.hora ? ` às ${horaFalada(t.hora)}` : "";
  const dia =
    t.data === hoje ? "hoje" : t.data === somarDias(hoje, 1) ? "amanhã" : diaCurto(t.data);
  if (t.recorrencia) return `${descreverRecorrencia(t.recorrencia, t.data)}${hora} (próxima: ${dia})`;
  if (atrasada(t, hoje)) return `atrasada, era de ${diaCurto(t.data)}${hora}`;
  if (ficouPara(t, hoje)) return `ficou de ${diaQueFicou(t.data, hoje)}`;
  return `${dia}${hora}`;
}

/** As pendências que o resumo de `dia` mostra: as do dia, e — no resumo de hoje — as atrasadas e as que ficaram. */
export function pendenciasDoDia(tarefas: Tarefa[], dia: string, hoje: string): Tarefa[] {
  return tarefas
    .filter((t) => t.data === dia || (dia === hoje && (atrasada(t, hoje) || ficouPara(t, hoje))))
    .sort((a, b) => (a.data ?? "").localeCompare(b.data ?? "") || (a.hora ?? "99").localeCompare(b.hora ?? "99"));
}

/** As da semana que começa em `segunda` (sete dias) e as sem prazo. */
export function pendenciasDaSemana(tarefas: Tarefa[], segunda: string): Tarefa[] {
  const domingo = somarDias(segunda, 6);
  return tarefas
    .filter((t) => t.data == null || (t.data >= segunda && t.data <= domingo))
    .sort((a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999") || (a.hora ?? "99").localeCompare(b.hora ?? "99"));
}

/** Uma linha de pendência num resumo: «falar com o João (15:00)», «pagar a guia (atrasada, de 05/10)». */
export function linhaDePendencia(t: Tarefa, hoje: string): string {
  const extras: string[] = [];
  if (t.hora) extras.push(horaFalada(t.hora));
  if (atrasada(t, hoje)) extras.push(`atrasada, de ${ddmm(t.data!)}`);
  if (ficouPara(t, hoje)) extras.push(`ficou de ${t.data === somarDias(hoje, -1) ? "ontem" : ddmm(t.data!)}`);
  const parada = diasParada(t, hoje);
  if (parada != null) extras.push(`parada há ${parada} dias`);
  return extras.length ? `${t.texto} (${extras.join(", ")})` : t.texto;
}

/** O bloco das pendências num resumo em texto livre, com no máximo `MAX_NO_RESUMO`. */
export function blocoDePendencias(tarefas: Tarefa[], hoje: string, comDia = false, cabecalho = "Pendências:"): string {
  if (tarefas.length === 0) return "";
  const mostradas = tarefas.slice(0, MAX_NO_RESUMO).map((t) => {
    const dia = comDia && t.data ? `${diaCurto(t.data).split(",")[0].slice(0, 3)} ${ddmm(t.data)} · ` : comDia ? "sem prazo · " : "";
    return `• ${dia}${linhaDePendencia(t, hoje)}`;
  });
  const resto = tarefas.length - mostradas.length;
  return `${cabecalho}\n${mostradas.join("\n")}${resto > 0 ? `\n… e mais ${resto}` : ""}`;
}

/** As pendências numa linha só (variável de template não aceita quebra de linha). */
export function pendenciasEmLinha(tarefas: Tarefa[], hoje: string): string {
  const partes = tarefas.slice(0, MAX_NO_RESUMO).map((t) => linhaDePendencia(t, hoje).slice(0, 80));
  const resto = tarefas.length - partes.length;
  return `${partes.join("; ")}${resto > 0 ? ` … e mais ${resto}` : ""}`;
}

/** Depois de concluir uma recorrente: a próxima ocorrência DEPOIS de hoje. */
export function proximaDepoisDeHoje(t: Pick<Tarefa, "data" | "recorrencia">, hoje: string): string | null {
  if (!t.recorrencia || !t.data) return null;
  return proximaOcorrencia(t.data, t.recorrencia, somarDias(hoje, 1));
}

// ── Cobrança: «conferir com Fulano» ────────────────────────────────────────

const PREFIXO_COBRANCA = "Conferir com ";

/** O texto da pendência de cobrança: «Conferir com Eric Souza: orçamento das esteiras até sexta». */
export function textoDaCobranca(nome: string, pedido: string): string {
  const cabeca = `${PREFIXO_COBRANCA}${nome}: `;
  const corpo = pedido.replace(/\s+/g, " ").trim();
  const max = MAX_TEXTO_TAREFA - cabeca.length;
  return cabeca + (corpo.length > max ? `${corpo.slice(0, max - 1)}…` : corpo);
}

/** O pedido de volta, sem o «Conferir com Fulano: » — é o que a pessoa cobrada lê. */
export function pedidoDaCobranca(t: Pick<Tarefa, "texto" | "aguarda">): string {
  const cabeca = t.aguarda ? `${PREFIXO_COBRANCA}${t.aguarda.nome}: ` : null;
  return cabeca && t.texto.startsWith(cabeca) ? t.texto.slice(cabeca.length) : t.texto;
}
