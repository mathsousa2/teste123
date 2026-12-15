import { describe, expect, it } from "vitest";
import {
  ateSexta,
  atrasada,
  diasParada,
  ficouPara,
  blocoDePendencias,
  descreverQuando,
  pendenciasDaSemana,
  pendenciasDoDia,
  pendenciasEmLinha,
  prepararTarefa,
  proximaDepoisDeHoje,
} from "../tarefas";
import { instanteDeLocal, proximaOcorrencia } from "../tempo";
import type { Tarefa } from "../tipos";

// quarta, 07/10/2026, 14:00 em São Paulo
const AGORA = instanteDeLocal("2026-10-07T14:00")!;
const HOJE = "2026-10-07";
const t = (o: Partial<Tarefa>): Tarefa => ({ id: "t", telefone: "x", texto: "falar com o João", data: null, hora: null, recorrencia: null, ...o });

describe("próxima ocorrência", () => {
  it("diária, dias úteis, semanal e mensal", () => {
    expect(proximaOcorrencia("2026-10-01", "diaria", HOJE)).toBe(HOJE);
    expect(proximaOcorrencia("2026-10-10", "dias_uteis", "2026-10-10")).toBe("2026-10-12"); // sábado → segunda
    expect(proximaOcorrencia("2026-10-05", "semanal", HOJE)).toBe("2026-10-12"); // segunda → próxima segunda
    expect(proximaOcorrencia("2026-10-12", "semanal", HOJE)).toBe("2026-10-12");
    expect(proximaOcorrencia("2026-01-31", "mensal", "2026-02-01")).toBe("2026-02-28"); // mês sem dia 31: o último
    expect(proximaOcorrencia("2026-10-15", "mensal", "2026-10-16")).toBe("2026-11-15");
  });
});

describe("anotar: o que a pessoa disse vira data e hora", () => {
  it("hora sem data: hoje se ainda não passou, amanhã se já passou", () => {
    expect(prepararTarefa({ texto: "ligar", data: null, hora: "16:00", recorrencia: null }, AGORA)).toMatchObject({ ok: true, tarefa: { data: HOJE, hora: "16:00" } });
    expect(prepararTarefa({ texto: "ligar", data: null, hora: "09:00", recorrencia: null }, AGORA)).toMatchObject({ ok: true, tarefa: { data: "2026-10-08" } });
  });

  it("recorrente: começa hoje, ou na próxima se a hora de hoje já passou", () => {
    expect(prepararTarefa({ texto: "caixa", data: null, hora: null, recorrencia: "diaria" }, AGORA)).toMatchObject({ ok: true, tarefa: { data: HOJE } });
    expect(prepararTarefa({ texto: "caixa", data: "2026-10-07", hora: "09:00", recorrencia: "semanal" }, AGORA)).toMatchObject({ ok: true, tarefa: { data: "2026-10-14" } });
  });

  it("sem data nem hora = sem prazo; texto é limpo; passado e formato errado são recusados", () => {
    expect(prepararTarefa({ texto: "  resolver   a guia ", data: null, hora: null, recorrencia: null }, AGORA)).toEqual({
      ok: true,
      tarefa: { texto: "resolver a guia", data: null, hora: null, recorrencia: null, modo: "prazo" },
    });
    expect(prepararTarefa({ texto: "x", data: "2026-10-06", hora: null, recorrencia: null }, AGORA).ok).toBe(false);
    expect(prepararTarefa({ texto: "x", data: HOJE, hora: "13:00", recorrencia: null }, AGORA).ok).toBe(false);
    expect(prepararTarefa({ texto: "x", data: "07/10", hora: null, recorrencia: null }, AGORA).ok).toBe(false);
    expect(prepararTarefa({ texto: "x", data: null, hora: "9h", recorrencia: null }, AGORA).ok).toBe(false);
    expect(prepararTarefa({ texto: "   ", data: null, hora: null, recorrencia: null }, AGORA).ok).toBe(false);
  });
});

describe("como a pendência aparece", () => {
  it("descreve o quando, inclusive atrasada e recorrente", () => {
    expect(descreverQuando(t({ data: HOJE, hora: "15:00" }), HOJE)).toBe("hoje às 15h");
    expect(descreverQuando(t({ data: "2026-10-08" }), HOJE)).toBe("amanhã");
    expect(descreverQuando(t({}), HOJE)).toBe("sem prazo");
    expect(descreverQuando(t({ data: "2026-10-05" }), HOJE)).toBe("atrasada, era de segunda, 05/10");
    expect(descreverQuando(t({ data: "2026-10-12", recorrencia: "semanal" }), HOJE)).toBe("toda segunda (próxima: segunda, 12/10)");
  });

  it("recorrente nunca atrasa", () => {
    expect(atrasada(t({ data: "2026-10-05", recorrencia: "diaria" }), HOJE)).toBe(false);
    expect(atrasada(t({ data: "2026-10-05" }), HOJE)).toBe(true);
  });

  it("o resumo de hoje traz as de hoje e as atrasadas; o de amanhã, só as de amanhã", () => {
    const lista = [
      t({ id: "a", texto: "hoje cedo", data: HOJE, hora: "08:00" }),
      t({ id: "b", texto: "atrasada", data: "2026-10-05" }),
      t({ id: "c", texto: "amanhã", data: "2026-10-08" }),
      t({ id: "d", texto: "sem prazo" }),
    ];
    expect(pendenciasDoDia(lista, HOJE, HOJE).map((x) => x.id)).toEqual(["b", "a"]);
    expect(pendenciasDoDia(lista, "2026-10-08", HOJE).map((x) => x.id)).toEqual(["c"]);
    expect(pendenciasDaSemana(lista, "2026-10-05").map((x) => x.id)).toEqual(["b", "a", "c", "d"]);
  });

  it("no máximo 5 no resumo, com «… e mais N»; em linha, sem quebra", () => {
    const muitas = Array.from({ length: 7 }, (_, k) => t({ id: String(k), texto: `coisa ${k + 1}`, data: HOJE }));
    const bloco = blocoDePendencias(muitas, HOJE);
    expect(bloco.split("\n")).toHaveLength(1 + 5 + 1);
    expect(bloco.endsWith("… e mais 2")).toBe(true);
    expect(pendenciasEmLinha(muitas, HOJE)).toBe("coisa 1; coisa 2; coisa 3; coisa 4; coisa 5 … e mais 2");
    expect(blocoDePendencias([t({ data: "2026-10-05", texto: "pagar a guia" })], HOJE)).toBe("Pendências:\n• pagar a guia (atrasada, de 05/10)");
  });

  it("concluir a recorrente leva para a próxima depois de hoje", () => {
    expect(proximaDepoisDeHoje(t({ data: HOJE, recorrencia: "dias_uteis" }), HOJE)).toBe("2026-10-08");
    expect(proximaDepoisDeHoje(t({ data: "2026-10-09", recorrencia: "dias_uteis" }), "2026-10-09")).toBe("2026-10-12");
  });
});

describe("prazo × lembrar (05/12)", () => {
  it("«me lembra» que passou não é atrasada: ficou de ontem, e vem para o resumo de hoje", () => {
    const lembrar = t({ data: "2026-10-06", modo: "lembrar" });
    expect(atrasada(lembrar, HOJE)).toBe(false);
    expect(ficouPara(lembrar, HOJE)).toBe(true);
    expect(descreverQuando(lembrar, HOJE)).toBe("ficou de ontem");
    expect(descreverQuando({ ...lembrar, data: "2026-10-02" }, HOJE)).toBe("ficou de sexta, 02/10");
    expect(pendenciasDoDia([lembrar], HOJE, HOJE)).toHaveLength(1);
    // Prazo (e as antigas, sem modo) seguem atrasando.
    expect(atrasada(t({ data: "2026-10-06", modo: "prazo" }), HOJE)).toBe(true);
    expect(atrasada(t({ data: "2026-10-06" }), HOJE)).toBe(true);
  });

  it("sem prazo parada há 14 dias ou mais; «esta semana» = até sexta", () => {
    expect(diasParada(t({ criadaEm: instanteDeLocal("2026-09-23T10:00")! }), HOJE)).toBe(14);
    expect(diasParada(t({ criadaEm: instanteDeLocal("2026-09-24T10:00")! }), HOJE)).toBeNull();
    expect(diasParada(t({ data: HOJE, criadaEm: instanteDeLocal("2026-01-01T10:00")! }), HOJE)).toBeNull();
    expect(ateSexta("2026-10-07")).toBe("2026-10-09"); // quarta
    expect(ateSexta("2026-10-09")).toBe("2026-10-09"); // sexta
    expect(ateSexta("2026-10-11")).toBe("2026-10-16"); // domingo
  });

  it("o modo dito é gravado; sem modo, prazo", () => {
    expect(prepararTarefa({ texto: "x", data: "2026-10-08", hora: null, recorrencia: null, modo: "lembrar" }, AGORA)).toMatchObject({ ok: true, tarefa: { modo: "lembrar" } });
  });
});
