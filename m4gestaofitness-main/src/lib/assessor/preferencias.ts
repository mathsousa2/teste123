// As preferências de cada número (`assessor_preferencias`): a leitura da linha
// do banco e o resumo curto que a tela mostra. Puro — usado pelo servidor do
// assessor e pelo painel.

import { descreverLembretes } from "./tempo";
import { PREFERENCIAS_PADRAO, type Preferencias } from "./tipos";

export const COLUNAS_PREFERENCIAS =
  "telefone, lembretes_minutos, lembrar_agenda_toda, hora_de_sair_agenda_toda, resumo_dia, resumo_noite, resumo_semana, resumo_dias";

/** `time` do Postgres vem como "07:00:00"; o assessor fala "07:00". */
const hhmm = (t: string | null) => (t ? String(t).slice(0, 5) : null);

export function preferenciasDe(l: any | null): Preferencias {
  if (!l) return { ...PREFERENCIAS_PADRAO };
  return {
    lembretesMinutos: l.lembretes_minutos ?? null,
    lembrarAgendaToda: !!l.lembrar_agenda_toda,
    horaDeSairAgendaToda: !!l.hora_de_sair_agenda_toda,
    resumoDia: hhmm(l.resumo_dia),
    resumoNoite: hhmm(l.resumo_noite),
    resumoSemana: hhmm(l.resumo_semana),
    resumoDias: (l.resumo_dias ?? PREFERENCIAS_PADRAO.resumoDias).map(Number),
  };
}

const ABREV = ["", "seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

function dias(d: number[]): string {
  const s = [...d].sort().join();
  if (s === "1,2,3,4,5,6,7") return "";
  if (s === "1,2,3,4,5") return " seg–sex";
  return ` ${[...d].sort().map((n) => ABREV[n]).join(", ")}`;
}

/** "dia 07:00 seg–sex · noite 21:00 · semana 08:00 · lembretes 1 h antes · agenda inteira" — ou `null` se nada foi configurado. */
export function resumoCurto(p: Preferencias, papel: "dono" | "equipe"): string | null {
  const partes: string[] = [];
  if (p.resumoDia) partes.push(`dia ${p.resumoDia}${dias(p.resumoDias)}`);
  if (p.resumoNoite) partes.push(`noite ${p.resumoNoite}${dias(p.resumoDias)}`);
  if (p.resumoSemana) partes.push(`semana ${p.resumoSemana}`);
  if (p.lembretesMinutos != null) {
    partes.push(p.lembretesMinutos.length ? `lembretes ${descreverLembretes(p.lembretesMinutos)}` : "sem lembretes");
  }
  if (papel === "dono" && p.lembrarAgendaToda) partes.push("agenda inteira");
  if (p.horaDeSairAgendaToda) partes.push("hora de sair nos eventos com endereço");
  return partes.length ? partes.join(" · ") : null;
}
