import { describe, expect, it } from "vitest";
import { acumular, FONTES, janelaDoReajuste, lerSgs, lerSidra, mesesEntre, numeroDaFonte, periodoDeLeitura, ultimos12 } from "./indices";

// IPCA mês a mês de 2024, lido do IBGE (SIDRA t1737 v63) em 14/12/2026. O próprio IBGE publica o acumulado em
// 12 meses de dez/2024 na variável 2265: 4,83%. O teste confere que a nossa conta chega no número oficial.
const IPCA_2024 = [0.42, 0.83, 0.16, 0.38, 0.46, 0.21, 0.38, -0.02, 0.44, 0.56, 0.39, 0.52].map((valor, i) => ({
  mes: `2024-${String(i + 1).padStart(2, "0")}-01`,
  valor,
}));

describe("acumular", () => {
  it("IPCA de 2024 acumulado dá 4,83%, o número publicado pelo IBGE", () => {
    const r = acumular(IPCA_2024, "2024-01", "2024-12");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.meses).toBe(12);
      expect(Math.round(r.percentual * 100) / 100).toBe(4.83);
    }
  });

  it("mês faltando não vira zero: diz quais faltam", () => {
    const r = acumular(IPCA_2024.filter((m) => m.mes !== "2024-08-01"), "2024-01", "2024-12");
    expect(r).toEqual({ ok: false, faltam: ["2024-08-01"] });
  });

  it("mês negativo (deflação) entra na conta", () => {
    const r = acumular(IPCA_2024, "2024-08", "2024-08");
    expect(r.ok && r.percentual).toBe(-0.02);
  });

  it("período invertido não calcula", () => {
    expect(acumular(IPCA_2024, "2024-12", "2024-01")).toEqual({ ok: false, faltam: [] });
  });
});

describe("janela do reajuste", () => {
  it("aniversário em mar/2026 usa mar/2025 a fev/2026", () => {
    expect(janelaDoReajuste("2026-03")).toEqual({ de: "2025-03", ate: "2026-02" });
  });
  it("aniversário em jan/2026 usa jan/2025 a dez/2025", () => {
    expect(janelaDoReajuste("2026-01")).toEqual({ de: "2025-01", ate: "2025-12" });
  });
  it("a janela tem 12 meses", () => {
    const j = janelaDoReajuste("2026-07");
    expect(mesesEntre(j.de, j.ate)).toHaveLength(12);
  });
});

describe("leitura das fontes", () => {
  it("SIDRA: pula o cabeçalho e o mês sem valor («...»)", () => {
    const corpo = [
      { D3C: "Mês (Código)", V: "Valor" },
      { D3C: "202510", V: "0.09" },
      { D3C: "202511", V: "..." },
      { D3C: "202512", V: "-0.10" },
    ];
    expect(lerSidra(corpo)).toEqual({
      ok: true,
      meses: [
        { mes: "2025-10-01", valor: 0.09 },
        { mes: "2025-12-01", valor: -0.1 },
      ],
    });
  });

  it("SIDRA: resposta que não é lista é falha, nunca zero", () => {
    expect(lerSidra("<html>erro</html>").ok).toBe(false);
    expect(lerSidra([]).ok).toBe(false);
  });

  it("SGS: data dd/mm/aaaa vira o mês", () => {
    expect(lerSgs([{ data: "01/11/2025", valor: "0.27" }, { data: "x", valor: "1" }])).toEqual({
      ok: true,
      meses: [{ mes: "2025-11-01", valor: 0.27 }],
    });
  });

  it("SGS fora do ar (página HTML) é falha", () => {
    expect(lerSgs({ erro: 503 }).ok).toBe(false);
  });

  it("número da fonte: só número de verdade", () => {
    expect(numeroDaFonte("0.52")).toBe(0.52);
    expect(numeroDaFonte("0,52")).toBe(0.52);
    expect(numeroDaFonte("0.00")).toBe(0);
    expect(numeroDaFonte("...")).toBeNull();
    expect(numeroDaFonte("-")).toBeNull();
    expect(numeroDaFonte("")).toBeNull();
    expect(numeroDaFonte(null)).toBeNull();
  });
});

describe("período e endereços", () => {
  it("carga inicial começa em jan/2020", () => {
    expect(periodoDeLeitura(new Date("2026-12-14T12:00:00Z"), true)).toEqual({ de: "202001", ate: "202612" });
  });
  it("rotina pede os últimos 6 meses, no mês de São Paulo", () => {
    // 01/01/2027 01:00 UTC ainda é 31/12/2026 em São Paulo
    expect(periodoDeLeitura(new Date("2027-01-01T01:00:00Z"), false)).toEqual({ de: "202606", ate: "202612" });
  });
  it("SGS recebe dd/mm/aaaa do primeiro ao último dia", () => {
    expect(FONTES.igpm.urlLeitura("202001", "202602")).toContain("dataInicial=01/01/2020&dataFinal=28/02/2026");
  });
  it("SIDRA recebe o período AAAAMM-AAAAMM", () => {
    expect(FONTES.ipca.urlLeitura("202001", "202612")).toBe("https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63/p/202001-202612");
  });
});

describe("últimos 12 meses (a conta da tela)", () => {
  it("nov/2026 → dez/2025 a nov/2026", () => {
    expect(ultimos12("2026-11")).toEqual({ de: "2025-12", ate: "2026-11" });
  });
  it("dez/2024 → jan/2024 a dez/2024, e o IPCA dá 4,83%", () => {
    const j = ultimos12("2024-12");
    expect(j).toEqual({ de: "2024-01", ate: "2024-12" });
    const r = acumular(IPCA_2024, j.de, j.ate);
    expect(r.ok && Math.round(r.percentual * 100) / 100).toBe(4.83);
  });
});
