import { describe, expect, it } from "vitest";
import {
  fechadosNoIntervalo,
  mesesAfetados,
  novaVigencia,
  quantosMeses,
  resumoDaCorrecao,
  mudancaDaCorrecao,
  rotuloVigencia,
} from "../correcao";

describe("novaVigencia", () => {
  it("caso real do ACADEMIA: 11/11/2024 + 60 meses = Nov/2024 → Out/2029", () => {
    const v = novaVigencia({ valorData: "2024-11-11", prazoMeses: 60 });
    expect(v).toEqual({ startYear: 2024, startMonth: 10, endYear: 2029, endMonth: 9 });
    expect(rotuloVigencia(v!)).toBe("Nov/2024 → Out/2029");
  });

  it("fim caindo em dezembro (mês 11) e o mês seguinte virando o ano", () => {
    expect(novaVigencia({ valorData: "2024-01-05", prazoMeses: 12 })).toEqual({
      startYear: 2024, startMonth: 0, endYear: 2024, endMonth: 11,
    });
    expect(novaVigencia({ valorData: "2024-01-05", prazoMeses: 13 })).toEqual({
      startYear: 2024, startMonth: 0, endYear: 2025, endMonth: 0,
    });
  });

  it("prazo 0, negativo ou data inválida devolvem null", () => {
    expect(novaVigencia({ valorData: "2024-11-11", prazoMeses: 0 })).toBeNull();
    expect(novaVigencia({ valorData: "2024-11-11", prazoMeses: -3 })).toBeNull();
    expect(novaVigencia({ valorData: "banana", prazoMeses: 60 })).toBeNull();
    expect(novaVigencia({ valorData: null, prazoMeses: 60 })).toBeNull();
    expect(novaVigencia({ valorData: "2024-11-11", prazoMeses: null })).toBeNull();
  });
});

describe("mesesAfetados", () => {
  const antes = { startYear: 2024, startMonth: 9, endYear: 2029, endMonth: 8 };
  const depois = { startYear: 2024, startMonth: 10, endYear: 2029, endMonth: 9 };

  it("pega o menor início e o maior fim entre antes e depois", () => {
    const i = mesesAfetados({ antes, depois });
    expect(i.primeiroYm).toBe(2024 * 12 + 9);
    expect(i.ultimoYm).toBe(2029 * 12 + 9);
    expect(quantosMeses(i)).toBe(61);
  });

  it("é simétrico: trocar antes por depois dá o mesmo intervalo", () => {
    expect(mesesAfetados({ antes: depois, depois: antes })).toEqual(mesesAfetados({ antes, depois }));
  });

  it("conta só os meses fechados dentro do intervalo", () => {
    const i = mesesAfetados({ antes, depois });
    expect(
      fechadosNoIntervalo(
        [
          { ano: 2024, mes: 9 },
          { ano: 2024, mes: 10 },
          { ano: 2024, mes: 8 }, // fora
          { ano: 2030, mes: 0 }, // fora
        ],
        i,
      ),
    ).toBe(2);
  });
});

describe("resumoDaCorrecao", () => {
  it("vigência", () => {
    expect(
      resumoDaCorrecao(
        "vigencia",
        { startYear: 2024, startMonth: 9, endYear: 2029, endMonth: 8 },
        { startYear: 2024, startMonth: 10, endYear: 2029, endMonth: 9 },
      ),
    ).toBe("de Out/2024 → Set/2029 para Nov/2024 → Out/2029");
  });

  it("aluguel", () => {
    const t = resumoDaCorrecao("aluguel", { monthlyValue: 38000 }, { monthlyValue: 40000 });
    expect(t.replace(/\u00a0/g, " ")).toBe("de R$ 38.000,00 para R$ 40.000,00");
  });
});

describe("mudancaDaCorrecao (DS-28)", () => {
  const sem = (t: string) => t.replace(/\u00a0/g, " ");
  it("escalonamento: diz qual degrau mudou de data (caso real do Estacionamento de RDP)", () => {
    const m = mudancaDaCorrecao(
      "escalonamento",
      { steps: [{ year: 2026, month: 2, value: 7000 }, { year: 2026, month: 5, value: 10000 }, { year: 2026, month: 8, value: 12000 }] },
      { steps: [{ year: 2026, month: 2, value: 7000 }, { year: 2026, month: 5, value: 10000 }, { year: 2027, month: 2, value: 12000 }] },
    );
    expect(sem(m.detalhe!)).toBe("3º degrau (R$ 12.000,00) começava em");
    expect([m.de, m.para]).toEqual(["Set/2026", "Mar/2027"]);
  });
  it("escalonamento: valor de um degrau", () => {
    const m = mudancaDaCorrecao("escalonamento", { steps: [{ year: 2026, month: 2, value: 7000 }] }, { steps: [{ year: 2026, month: 2, value: 7500 }] });
    expect(m.detalhe).toBe("1º degrau (Mar/2026)");
    expect(sem(m.para)).toBe("R$ 7.500,00");
  });
  it("escalonamento: quantidade diferente lista os degraus", () => {
    const m = mudancaDaCorrecao("escalonamento", { steps: [] }, { steps: [{ year: 2026, month: 2, value: 7000 }] });
    expect(m.detalhe).toBeNull();
    expect(m.de).toBe("sem degraus");
    expect(sem(m.para)).toBe("R$ 7.000,00 a partir de Mar/2026");
  });
  it("vigência e aluguel", () => {
    expect(mudancaDaCorrecao("vigencia", { startYear: 2026, startMonth: 2, endYear: 2031, endMonth: 1 }, { startYear: 2026, startMonth: 2, endYear: 2036, endMonth: 1 }))
      .toEqual({ detalhe: null, de: "Mar/2026 a Fev/2031", para: "Mar/2026 a Fev/2036" });
    const a = mudancaDaCorrecao("aluguel", { monthlyValue: 7000 }, { monthlyValue: 12000 });
    expect([sem(a.de), sem(a.para)]).toEqual(["R$ 7.000,00", "R$ 12.000,00"]);
  });
});
