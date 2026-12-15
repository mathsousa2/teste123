import { describe, expect, it } from "vitest";
import { preferenciasDe, resumoCurto } from "../preferencias";
import { descreverLembretes, diaDaSemanaIso, horaValida, somarDias } from "../tempo";
import { PREFERENCIAS_PADRAO } from "../tipos";

describe("preferências vindas do banco", () => {
  it("sem linha = o padrão (nenhum resumo, lembrete do assessor)", () => {
    expect(preferenciasDe(null)).toEqual(PREFERENCIAS_PADRAO);
  });

  it("`time` do Postgres vira HH:MM; dias viram número", () => {
    expect(
      preferenciasDe({
        lembretes_minutos: [1440, 60],
        lembrar_agenda_toda: true,
        resumo_dia: "07:00:00",
        resumo_noite: null,
        resumo_semana: "08:30:00",
        resumo_dias: ["1", "2", "3", "4", "5"],
      }),
    ).toEqual({
      lembretesMinutos: [1440, 60],
      lembrarAgendaToda: true,
      horaDeSairAgendaToda: false,
      resumoDia: "07:00",
      resumoNoite: null,
      resumoSemana: "08:30",
      resumoDias: [1, 2, 3, 4, 5],
    });
  });
});

describe("o resumo curto da tela", () => {
  it("nada configurado = null; o resto, numa linha", () => {
    expect(resumoCurto(PREFERENCIAS_PADRAO, "dono")).toBeNull();
    expect(
      resumoCurto(
        { ...PREFERENCIAS_PADRAO, resumoDia: "07:00", resumoNoite: "21:00", resumoDias: [1, 2, 3, 4, 5], resumoSemana: "08:00", lembretesMinutos: [60], lembrarAgendaToda: true },
        "dono",
      ),
    ).toBe("dia 07:00 seg–sex · noite 21:00 seg–sex · semana 08:00 · lembretes 1 h antes · agenda inteira");
  });

  it("«agenda inteira» só aparece para o dono; lista vazia é «sem lembretes»", () => {
    expect(resumoCurto({ ...PREFERENCIAS_PADRAO, lembrarAgendaToda: true, lembretesMinutos: [] }, "equipe")).toBe(
      "sem lembretes",
    );
  });
});

describe("datas e listas de lembrete", () => {
  it("dia da semana ISO e soma de dias atravessando mês e ano", () => {
    expect(diaDaSemanaIso("2026-10-12")).toBe(1); // segunda
    expect(diaDaSemanaIso("2026-10-11")).toBe(7); // domingo
    expect(somarDias("2026-10-31", 1)).toBe("2026-11-01");
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("hora válida", () => {
    expect(horaValida("07:00")).toBe(true);
    expect(horaValida("23:59")).toBe(true);
    expect(horaValida("24:00")).toBe(false);
    expect(horaValida("7:00")).toBe(false);
  });

  it("descreve listas de lembrete, do maior para o menor", () => {
    expect(descreverLembretes([60, 1440])).toBe("1 dia e 1 h antes");
    expect(descreverLembretes([10, 60, 1440])).toBe("1 dia, 1 h e 10 min antes");
    expect(descreverLembretes([])).toBe("sem lembrete");
  });
});
