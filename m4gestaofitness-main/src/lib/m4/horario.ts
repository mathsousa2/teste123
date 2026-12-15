/**
 * Horário de funcionamento da unidade como DADO (0197, Gustavo 10/12): é dele que o M4 Equipe vai montar a
 * escala. Versões datadas — mudar o horário cria versão nova e a antiga fica para as escalas passadas.
 * Dia: 0 = domingo … 6 = sábado. Dia sem faixa = fechado. 24 h = «00:00»–«24:00».
 */
export interface Faixa {
  dia: number;
  abre: string; // «HH:MM»
  fecha: string; // «HH:MM», «24:00» = meia-noite do fim do dia
}

export interface HorarioVersao {
  id: string;
  desde: string | null; // «AAAA-MM-DD»; null = desde sempre (data não informada)
  criadoEm: string;
  faixas: Faixa[];
  /** 0238 (Gustavo 11/12): «o gerente edita os horários mas só muda quando o diretor aprova». Sem o campo = aprovada. */
  situacao?: "pendente" | "aprovada" | "recusada";
}

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
const CURTO = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."] as const;
/** Ordem de exibição: segunda primeiro, domingo no fim. */
export const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0] as const;

const minutos = (h: string) => {
  const [a, b] = h.split(":").map(Number);
  return a * 60 + (b || 0);
};

/** A versão que vale numa data: a de `desde` mais recente que já começou (null conta como desde sempre). */
export function horarioVigente(versoes: HorarioVersao[], dia: string): HorarioVersao | null {
  const valendo = versoes.filter((v) => (v.situacao ?? "aprovada") === "aprovada" && (!v.desde || v.desde <= dia));
  if (!valendo.length) return null;
  return [...valendo].sort((a, b) => (a.desde ?? "").localeCompare(b.desde ?? "") || a.criadoEm.localeCompare(b.criadoEm)).at(-1)!;
}

/** Erro de uma lista de faixas, ou null: hora válida, fecha depois de abre, sem sobreposição no mesmo dia. */
export function erroFaixas(faixas: Faixa[]): string | null {
  const hh = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
  for (const f of faixas) {
    if (!Number.isInteger(f.dia) || f.dia < 0 || f.dia > 6) return "Dia da semana inválido.";
    if (!hh.test(f.abre) || !hh.test(f.fecha) || f.abre === "24:00") return `${DIAS[f.dia]}: hora inválida.`;
    if (minutos(f.fecha) <= minutos(f.abre)) return `${DIAS[f.dia]}: o fechamento precisa ser depois da abertura.`;
  }
  for (let d = 0; d < 7; d++) {
    const doDia = faixas.filter((f) => f.dia === d).sort((a, b) => minutos(a.abre) - minutos(b.abre));
    for (let i = 1; i < doDia.length; i++) if (minutos(doDia[i].abre) < minutos(doDia[i - 1].fecha)) return `${DIAS[d]}: duas faixas se sobrepõem.`;
  }
  return null;
}

const hora = (h: string) => {
  const [a, b] = h.split(":");
  return b === "00" ? `${Number(a)}h` : `${Number(a)}h${b}`;
};

/** Texto do horário: «Aberta 24 horas, todos os dias» · «seg. a sex. 6h às 22h · sáb. e dom. 9h às 15h». */
export function textoHorario(faixas: Faixa[]): string {
  if (!faixas.length) return "Fechada todos os dias";
  const doDia = (d: number) =>
    faixas
      .filter((f) => f.dia === d)
      .sort((a, b) => minutos(a.abre) - minutos(b.abre))
      .map((f) => (f.abre === "00:00" && f.fecha === "24:00" ? "24 horas" : `${hora(f.abre)} às ${hora(f.fecha)}`))
      .join(" e ");
  const txt = ORDEM_DIAS.map((d) => ({ d, t: doDia(d) }));
  if (txt.every((x) => x.t === "24 horas")) return "Aberta 24 horas, todos os dias";
  if (txt.every((x) => x.t && x.t === txt[0].t)) return `Todos os dias ${txt[0].t}`;
  const grupos: { de: number; ate: number; t: string }[] = [];
  txt.forEach((x, i) => {
    const g = grupos.at(-1);
    if (g && g.t === x.t && g.ate === i - 1) g.ate = i;
    else grupos.push({ de: i, ate: i, t: x.t });
  });
  return grupos
    .map((g) => {
      const a = CURTO[ORDEM_DIAS[g.de]];
      const b = CURTO[ORDEM_DIAS[g.ate]];
      const dias = g.de === g.ate ? a : g.ate === g.de + 1 ? `${a} e ${b}` : `${a} a ${b}`;
      return `${dias} ${g.t || "fechada"}`;
    })
    .join(" · ");
}

/** Versões propostas por quem não aprova (gerente) e que ainda esperam o diretor. */
export function horariosPendentes(versoes: HorarioVersao[]): HorarioVersao[] {
  return versoes.filter((v) => v.situacao === "pendente").sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
}
