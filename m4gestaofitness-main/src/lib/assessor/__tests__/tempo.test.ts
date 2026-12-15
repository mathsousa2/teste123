import { describe, expect, it } from "vitest";
import {
  descreverAgora,
  descreverDiaInteiro,
  descreverIntervalo,
  descreverMinutos,
  instanteDeLocal,
  localDeInstante,
  localValida,
  paraGoogle,
} from "../tempo";

describe("tempo do assessor (São Paulo, servidor em UTC)", () => {
  it("converte local de São Paulo para o instante certo (UTC−3)", () => {
    expect(instanteDeLocal("2026-10-08T15:00")?.toISOString()).toBe("2026-10-08T18:00:00.000Z");
    // virada de dia em UTC
    expect(instanteDeLocal("2026-10-08T22:30")?.toISOString()).toBe("2026-10-09T01:30:00.000Z");
  });

  it("ida e volta: instante → local → instante", () => {
    const t = new Date("2026-12-31T23:59:00.000Z");
    expect(localDeInstante(t)).toBe("2026-12-31T20:59");
    expect(instanteDeLocal(localDeInstante(t))?.getTime()).toBe(t.getTime());
  });

  it("recusa data malformada ou que não existe", () => {
    expect(localValida("2026-02-30T10:00")).toBe(false);
    expect(localValida("2026-13-01T10:00")).toBe(false);
    expect(localValida("2026-10-08 15:00")).toBe(false);
    expect(localValida("2026-10-08T24:00")).toBe(false);
    expect(instanteDeLocal("amanhã às 3")).toBeNull();
    expect(localValida("2028-02-29T10:00")).toBe(true);
  });

  it("descreve o agora com o dia da semana em português", () => {
    // 07/10/2026 é quarta-feira; 17:32 UTC = 14:32 em São Paulo
    expect(descreverAgora(new Date("2026-10-07T17:32:00Z"))).toBe("quarta-feira, 07/10/2026, 14:32");
  });

  it("descreve intervalo no mesmo dia e atravessando a meia-noite", () => {
    expect(descreverIntervalo("2026-10-08T15:00", "2026-10-08T16:00")).toBe("quinta, 08/10, das 15h às 16h");
    expect(descreverIntervalo("2026-10-08T22:00", "2026-10-09T01:00")).toBe("quinta, 08/10, 22h → sexta, 09/10, 1h");
  });

  it("descreve evento de dia inteiro (fim exclusivo do Google)", () => {
    expect(descreverDiaInteiro("2026-10-08", "2026-10-09")).toBe("quinta, 08/10, dia inteiro");
    expect(descreverDiaInteiro("2026-10-08", "2026-10-11")).toBe("quinta, 08/10 → sábado, 10/10, dia inteiro");
  });

  it("manda horário ao Google sem deslocamento, com o fuso nomeado", () => {
    expect(paraGoogle("2026-10-08T15:00")).toEqual({ dateTime: "2026-10-08T15:00:00", timeZone: "America/Sao_Paulo" });
  });

  it("descreve minutos de lembrete", () => {
    expect(descreverMinutos(30)).toBe("30 min");
    expect(descreverMinutos(60)).toBe("1 h");
    expect(descreverMinutos(90)).toBe("1 h 30 min");
    expect(descreverMinutos(1440)).toBe("1 dia");
    expect(descreverMinutos(2880)).toBe("2 dias");
  });
});
