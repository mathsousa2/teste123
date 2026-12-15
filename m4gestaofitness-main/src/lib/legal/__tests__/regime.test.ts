import { describe, expect, it } from "vitest";
import {
  DESLOCAMENTO,
  deslocamentoDoRegime,
  ehRegime,
  regimeSugerido,
  motivoDaSugestao,
} from "../regime";
import { novaVigencia } from "../correcao";
import { compararCampo, type CadastroDoExtra } from "../comparacao";

describe("deslocamento", () => {
  it("os três valores", () => {
    expect(DESLOCAMENTO).toEqual({ mes_anterior: -1, mes_de_uso: 0, mes_seguinte: 1 });
  });
  it("sem regime não desloca", () => {
    expect(deslocamentoDoRegime(null)).toBe(0);
    expect(deslocamentoDoRegime(undefined)).toBe(0);
  });
  it("ehRegime recusa lixo", () => {
    expect(ehRegime("mes_seguinte")).toBe(true);
    expect(ehRegime("mês seguinte")).toBe(false);
    expect(ehRegime(null)).toBe(false);
  });
});

describe("regimeSugerido", () => {
  it("subsequente e vencido sugerem o mês seguinte", () => {
    expect(regimeSugerido("até o dia 10 do mês subsequente")).toBe("mes_seguinte");
    expect(regimeSugerido("pago mensalmente, mês vencido")).toBe("mes_seguinte");
  });
  it("antecipado e adiantado sugerem o mês anterior", () => {
    expect(regimeSugerido("pagamento antecipado, todo dia 5")).toBe("mes_anterior");
    expect(regimeSugerido("aluguel adiantado")).toBe("mes_anterior");
  });
  it("acento e caixa não atrapalham", () => {
    expect(regimeSugerido("MÊS SUBSEQÜENTE".replace("Ü", "U"))).toBe("mes_seguinte");
    expect(regimeSugerido("Antecipadamente")).toBe("mes_anterior");
  });
  it("cláusula muda sem pista não sugere nada", () => {
    expect(regimeSugerido("todo dia 10")).toBeNull();
    expect(regimeSugerido(null)).toBeNull();
    expect(motivoDaSugestao(null)).toContain("não deixa claro");
    expect(motivoDaSugestao("mês subsequente")).toContain("subsequente");
  });
});

describe("novaVigencia com deslocamento", () => {
  it("Nov/2024 + 60 no mês seguinte vira Dez/2024 → Nov/2029", () => {
    expect(novaVigencia({ valorData: "2024-11-11", prazoMeses: 60, deslocamento: 1 })).toEqual({
      startYear: 2024, startMonth: 11, endYear: 2029, endMonth: 10,
    });
  });
  it("deslocamento negativo atravessa o ano para trás", () => {
    expect(novaVigencia({ valorData: "2024-01-05", prazoMeses: 12, deslocamento: -1 })).toEqual({
      startYear: 2023, startMonth: 11, endYear: 2024, endMonth: 10,
    });
  });
  it("sem deslocamento continua igual", () => {
    expect(novaVigencia({ valorData: "2024-11-11", prazoMeses: 60 })).toEqual(
      novaVigencia({ valorData: "2024-11-11", prazoMeses: 60, deslocamento: 0 }),
    );
  });
});

const CADASTRO: CadastroDoExtra = {
  monthlyValue: 38000,
  startYear: 2024,
  startMonth: 11, // Dez/2024, 0-indexed
  endYear: 2029,
  endMonth: 10,
  faixas: 0,
};

describe("compararCampo com regime", () => {
  const campo = { campo: "inicio_vigencia", valorNum: null, valorData: "2024-11-11" };
  it("com mes_seguinte o cadastro de Dez/2024 confere", () => {
    const v = compararCampo(campo, CADASTRO, "mes_seguinte");
    expect(v).toMatchObject({ tipo: "confere", noCadastro: "Dez/2024" });
    expect((v as { explicacao?: string }).explicacao).toContain("Nov/2024");
  });
  it("sem regime o mesmo cadastro diverge, com a ressalva", () => {
    const v = compararCampo(campo, CADASTRO, null);
    expect(v).toMatchObject({ tipo: "diverge", semRegime: true, noContrato: "Nov/2024" });
  });
  it("com mes_de_uso o esperado é o próprio mês do contrato", () => {
    const v = compararCampo(campo, CADASTRO, "mes_de_uso");
    expect(v).toMatchObject({ tipo: "diverge", noContrato: "Nov/2024" });
    expect((v as { semRegime?: boolean }).semRegime).toBeUndefined();
  });
});
