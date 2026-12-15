import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { erroFaixas, horarioVigente, textoHorario, type Faixa, type HorarioVersao } from "./horario";

const semana = (abre: string, fecha: string, dias = [0, 1, 2, 3, 4, 5, 6]): Faixa[] => dias.map((dia) => ({ dia, abre, fecha }));

describe("horário de funcionamento (0197)", () => {
  it("texto: as três unidades como estão gravadas", () => {
    expect(textoHorario(semana("00:00", "24:00"))).toBe("Aberta 24 horas, todos os dias");
    expect(textoHorario([...semana("06:00", "22:00", [1, 2, 3, 4, 5]), ...semana("09:00", "15:00", [6, 0])])).toBe("seg. a sex. 6h às 22h · sáb. e dom. 9h às 15h");
  });

  it("texto: dia fechado, meia hora e duas faixas no mesmo dia", () => {
    expect(textoHorario([...semana("06:30", "23:00", [1, 2, 3, 4, 5, 6])])).toBe("seg. a sáb. 6h30 às 23h · dom. fechada");
    expect(textoHorario([{ dia: 1, abre: "06:00", fecha: "12:00" }, { dia: 1, abre: "14:00", fecha: "22:00" }])).toBe("seg. 6h às 12h e 14h às 22h · ter. a dom. fechada");
    expect(textoHorario([])).toBe("Fechada todos os dias");
  });

  it("erros: fecha antes de abrir, sobreposição, hora inválida", () => {
    expect(erroFaixas(semana("00:00", "24:00"))).toBeNull();
    expect(erroFaixas([{ dia: 1, abre: "22:00", fecha: "06:00" }])).toMatch(/depois da abertura/);
    expect(erroFaixas([{ dia: 2, abre: "06:00", fecha: "12:00" }, { dia: 2, abre: "11:00", fecha: "20:00" }])).toMatch(/sobrepõem/);
    expect(erroFaixas([{ dia: 3, abre: "25:00", fecha: "26:00" }])).toMatch(/inválida/);
  });

  it("vigente: a de desde mais recente que já começou; null vale desde sempre", () => {
    const v = (id: string, desde: string | null): HorarioVersao => ({ id, desde, criadoEm: "2026-12-10T00:00:00Z", faixas: [] });
    const l = [v("a", null), v("b", "2027-01-01"), v("c", "2027-03-01")];
    expect(horarioVigente(l, "2026-12-10")?.id).toBe("a");
    expect(horarioVigente(l, "2027-02-15")?.id).toBe("b");
    expect(horarioVigente(l, "2027-03-01")?.id).toBe("c");
    expect(horarioVigente([], "2027-01-01")).toBeNull();
  });

  it("arame: a carga da 0197 bate com o texto que estava gravado", () => {
    const sql = readFileSync("drizzle/migrations/0197_m4_unidade_horarios.sql", "utf8");
    for (const h of ["'06:00'", "'22:00'", "'09:00'", "'15:00'", "'00:00'", "'24:00'"]) expect(sql).toContain(h);
  });
});

describe("horário com aprovação do diretor (0238)", () => {
  const v = (id: string, desde: string | null, situacao?: "pendente" | "aprovada" | "recusada"): HorarioVersao => ({ id, desde, criadoEm: `2026-12-1${id.length}T00:00:00Z`, faixas: [], situacao });
  it("proposta pendente ou recusada não vale", () => {
    const l = [v("a", null), v("bb", "2026-12-01", "pendente"), v("ccc", "2026-12-02", "recusada")];
    expect(horarioVigente(l, "2026-12-10")?.id).toBe("a");
  });
  it("aprovada passa a valer; sem situação conta como aprovada", () => {
    expect(horarioVigente([v("a", null), v("bb", "2026-12-01", "aprovada")], "2026-12-10")?.id).toBe("bb");
  });
  it("lista as pendentes", async () => {
    const { horariosPendentes } = await import("./horario");
    expect(horariosPendentes([v("a", null), v("bb", null, "pendente")]).map((x) => x.id)).toEqual(["bb"]);
  });
});
