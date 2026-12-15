import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import {
  descontoValeTransporte,
  fgtsDoMes,
  inssDoEmpregado,
  irrfMensal,
  salarioFamilia,
  salarioMinimo,
  vigente,
  type LinhaTabela,
  type NomeTabela,
} from "./tabelas";

/**
 * Os números vêm do PRÓPRIO arquivo da migração 0281 (o que vai para o banco), não de cópia: se alguém mudar um
 * número lá, estes testes acusam. As contas esperadas são feitas à mão a partir da lei.
 */
function linhasDaMigracao(): LinhaTabela[] {
  const sql = readFileSync(resolve(__dirname, "../../../drizzle/migrations/0281_tabelas_da_folha.sql"), "utf8");
  const re = /\('(\w+)', '(\d{4}-\d{2}-\d{2})', (null|'\d{4}-\d{2}-\d{2}'),\s*'(\{[^']*\})',\s*'([^']*)',\s*'([^']*)'/g;
  const out: LinhaTabela[] = [];
  for (const m of sql.matchAll(re)) {
    out.push({
      tabela: m[1] as NomeTabela,
      vigente_desde: m[2],
      vigente_ate: m[3] === "null" ? null : m[3].slice(1, -1),
      dados: JSON.parse(m[4]),
      fonte_ato: m[5],
      fonte_url: m[6],
    });
  }
  return out;
}
const L = linhasDaMigracao();

describe("a migração 0281", () => {
  it("carrega as 13 linhas, todas com ato e link oficial", () => {
    expect(L).toHaveLength(13);
    for (const l of L) {
      expect(l.fonte_ato.length).toBeGreaterThan(5);
      expect(l.fonte_url).toMatch(/^https:\/\/(www\.planalto\.gov\.br|www\.gov\.br)\//);
    }
  });

  it("nenhuma tabela tem duas vigências sobrepostas", () => {
    for (const t of new Set(L.map((l) => l.tabela))) {
      const v = L.filter((l) => l.tabela === t).sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde));
      for (let i = 1; i < v.length; i++) expect(v[i - 1].vigente_ate !== null && v[i - 1].vigente_ate! < v[i].vigente_desde).toBe(true);
    }
  });

  it("2025 e 2026 inteiros estão cobertos em todas as tabelas", () => {
    const tabelas: NomeTabela[] = ["inss_empregado", "irrf_mensal", "irrf_dependente", "irrf_desconto_simplificado", "salario_minimo", "salario_familia", "fgts", "vale_transporte"];
    for (const t of tabelas) for (const d of ["2025-01-01", "2025-04-30", "2025-05-01", "2025-12-31", "2026-01-01", "2026-12-31"]) expect(vigente(L, t, d), `${t} em ${d}`).not.toBeNull();
    expect(vigente(L, "irrf_reducao_mensal", "2025-12-31")).toBeNull();
    expect(vigente(L, "irrf_reducao_mensal", "2026-01-01")).not.toBeNull();
  });
});

describe("INSS do empregado", () => {
  it("2026, salário de R$ 3.000: 7,5% de 1.621 + 9% de 1.281,84 + 12% de 97,16 = R$ 248,60", () => {
    expect(inssDoEmpregado(3000, "2026-03-15", L)).toBe(248.6);
  });
  it("2026, no teto (R$ 8.475,55) ou acima: R$ 988,09", () => {
    expect(inssDoEmpregado(8475.55, "2026-01-31", L)).toBe(988.09);
    expect(inssDoEmpregado(20000, "2026-01-31", L)).toBe(988.09);
  });
  it("2025, salário mínimo (R$ 1.518): 7,5% = R$ 113,85", () => {
    expect(inssDoEmpregado(1518, "2025-06-30", L)).toBe(113.85);
  });
  it("2025, no teto (R$ 8.157,41): R$ 951,63", () => {
    expect(inssDoEmpregado(8157.41, "2025-12-31", L)).toBe(951.63);
  });
  it("antes de 2025 não há tabela carregada: «não sei», nunca zero", () => {
    expect(inssDoEmpregado(3000, "2024-12-31", L)).toBeNull();
  });
});

describe("IRRF mensal", () => {
  // Os dois exemplos que a Receita usou na orientação de 12/2025 (rendimento sem INSS, com o desconto simplificado),
  // refeitos pela letra da lei: tabela da Lei 11.482, art. 1º, XII + redução do art. 3º-A da Lei 9.250.
  it("2026, R$ 4.500: base 3.892,80 → R$ 200,39 pela tabela, reduzido a zero", () => {
    const r = irrfMensal({ rendimentos: 4500, inss: 0, dependentes: 0 }, "2026-01-31", L)!;
    expect(r).toMatchObject({ usouSimplificado: true, descontoSimplificado: 607.2, base: 3892.8, impostoTabela: 200.39, reducao: 200.39, imposto: 0 });
  });
  it("2026, R$ 6.000: R$ 574,29 pela tabela − redução R$ 179,75 = R$ 394,54", () => {
    const r = irrfMensal({ rendimentos: 6000, inss: 0, dependentes: 0 }, "2026-01-31", L)!;
    expect(r).toMatchObject({ base: 5392.8, impostoTabela: 574.29, reducao: 179.75, imposto: 394.54 });
  });
  it("2026, R$ 6.000 com o INSS de verdade: as deduções legais (641,51) vencem o simplificado (607,20)", () => {
    const inss = inssDoEmpregado(6000, "2026-01-31", L)!;
    expect(inss).toBe(641.51);
    const r = irrfMensal({ rendimentos: 6000, inss, dependentes: 0 }, "2026-01-31", L)!;
    expect(r.usouSimplificado).toBe(false);
    expect(r.base).toBe(5358.49);
    // 5.358,49 × 27,5% − 908,73 = 564,85475 → 564,85; redução 978,62 − 0,133145 × 6.000 = 179,75
    expect(r).toMatchObject({ impostoTabela: 564.85, reducao: 179.75, imposto: 385.1 });
  });
  it("2026, acima de R$ 7.350 não há redução", () => {
    const r = irrfMensal({ rendimentos: 8000, inss: 0, dependentes: 0 }, "2026-05-31", L)!;
    expect(r.reducao).toBe(0);
    expect(r.imposto).toBe(r.impostoTabela);
  });
  it("dependentes: 2 × R$ 189,59 entram nas deduções", () => {
    const r = irrfMensal({ rendimentos: 7000, inss: 700, dependentes: 2 }, "2025-06-30", L)!;
    expect(r.deducoesLegais).toBe(1079.18);
  });
  it("2025 (jun), R$ 4.500: tabela de maio/2025 e SEM redução (só a partir de 2026) → R$ 200,39", () => {
    expect(irrfMensal({ rendimentos: 4500, inss: 0, dependentes: 0 }, "2025-06-30", L)!.imposto).toBe(200.39);
  });
  it("2025 (jan), R$ 3.000: tabela de fev/2024 (isenta até 2.259,20; simplificado 564,80) → R$ 13,20", () => {
    const r = irrfMensal({ rendimentos: 3000, inss: 0, dependentes: 0 }, "2025-01-31", L)!;
    expect(r).toMatchObject({ descontoSimplificado: 564.8, base: 2435.2, imposto: 13.2 });
  });
  it("sem tabela na data → null", () => {
    expect(irrfMensal({ rendimentos: 3000, inss: 0, dependentes: 0 }, "2024-01-31", L)).toBeNull();
  });
});

describe("salário mínimo, salário-família, FGTS e vale-transporte", () => {
  it("salário mínimo: R$ 1.518 em 2025 e R$ 1.621 em 2026", () => {
    expect(salarioMinimo("2025-07-01", L)).toBe(1518);
    expect(salarioMinimo("2026-07-01", L)).toBe(1621);
  });
  it("salário-família 2026: até R$ 1.980,38 recebe R$ 67,54 por filho; um centavo acima, nada", () => {
    expect(salarioFamilia(1980.38, 2, "2026-02-01", L)).toBe(135.08);
    expect(salarioFamilia(1980.39, 2, "2026-02-01", L)).toBe(0);
  });
  it("salário-família 2025: R$ 65,00 até R$ 1.906,04", () => {
    expect(salarioFamilia(1906.04, 1, "2025-02-01", L)).toBe(65);
  });
  it("FGTS: 8% de R$ 3.000 = R$ 240", () => {
    expect(fgtsDoMes(3000, "2026-01-31", L)).toBe(240);
  });
  it("vale-transporte: no máximo 6% do salário básico, ou o custo se for menor", () => {
    expect(descontoValeTransporte(2000, 300, "2026-01-31", L)).toBe(120);
    expect(descontoValeTransporte(2000, 100, "2026-01-31", L)).toBe(100);
  });
});
