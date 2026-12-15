import { describe, expect, it } from "vitest";
import { avisoDeRenovacao, normalizarProposta } from "./convencaoPdf";

describe("normalizarProposta", () => {
  it("mantém o que veio certo", () => {
    const p = normalizarProposta({
      nome: "CCT 2026/2027 academias SP",
      sindicatoLaboral: "Sindicato X",
      dataBaseMes: 5,
      desde: "2026-05-01",
      ate: "2027-04-30",
      clausulas: [{ tipo: "piso", descricao: "Piso do instrutor", cargo: "Instrutor", valor: 2200, percentual: null, unidade: "R$/mês", clausula: "3ª" }],
      avisos: [],
    });
    expect(p.dataBaseMes).toBe(5);
    expect(p.clausulas).toHaveLength(1);
    expect(p.avisos).toEqual([]);
  });
  it("não inventa: o que falta continua faltando", () => {
    const p = normalizarProposta({ clausulas: [] });
    expect(p).toMatchObject({ sindicatoLaboral: null, dataBaseMes: null, desde: null, ate: null });
    expect(p.nome).toBe("Convenção coletiva");
  });
  it("descarta data impossível e mês fora de 1–12, com aviso", () => {
    const p = normalizarProposta({ desde: "2026-02-30", dataBaseMes: 13, clausulas: [] });
    expect(p.desde).toBeNull();
    expect(p.dataBaseMes).toBeNull();
    expect(p.avisos).toHaveLength(2);
  });
  it("vigência invertida fica em branco", () => {
    const p = normalizarProposta({ desde: "2027-05-01", ate: "2026-04-30", clausulas: [] });
    expect([p.desde, p.ate]).toEqual([null, null]);
    expect(p.avisos[0]).toMatch(/antes de começar/);
  });
  it("cláusula com valor E percentual sai, com aviso; tipo desconhecido vira «outro»", () => {
    const p = normalizarProposta({
      clausulas: [
        { tipo: "piso", descricao: "Errada", valor: 10, percentual: 5, unidade: "%", clausula: "9ª" },
        { tipo: "banco_de_horas", descricao: "Banco de horas de 6 meses", valor: null, percentual: null, unidade: null, clausula: "20ª" },
      ],
    });
    expect(p.clausulas).toHaveLength(1);
    expect(p.clausulas[0].tipo).toBe("outro");
    expect(p.avisos[0]).toMatch(/9ª/);
  });
});

it("percentual sem unidade ganha «%»; valor sem unidade sai", () => {
  const p = normalizarProposta({
    clausulas: [
      { tipo: "reajuste", descricao: "Reajuste", valor: null, percentual: 5.5, unidade: null, clausula: "4ª" },
      { tipo: "piso", descricao: "Piso", valor: 2000, percentual: null, unidade: null, clausula: "3ª" },
    ],
  });
  expect(p.clausulas.map((c) => c.unidade)).toEqual(["%"]);
  expect(p.avisos[0]).toMatch(/3ª/);
});

describe("avisoDeRenovacao", () => {
  it("vencida", () => expect(avisoDeRenovacao({ ate: "2026-04-30", dataBaseMes: 5 }, "2026-12-14")).toMatch(/terminou em 30\/04\/2026/));
  it("faltando 31 dias ou menos", () => expect(avisoDeRenovacao({ ate: "2027-01-10", dataBaseMes: null }, "2026-12-14")).toMatch(/faltam 27 dias/));
  it("mês anterior à data-base", () => expect(avisoDeRenovacao({ ate: null, dataBaseMes: 1 }, "2026-12-14")).toMatch(/janeiro/));
  it("longe da data-base: sem aviso", () => expect(avisoDeRenovacao({ ate: "2027-04-30", dataBaseMes: 5 }, "2026-12-14")).toBeNull());
  it("sem vigência nem data-base: não sei, sem aviso", () => expect(avisoDeRenovacao({ ate: null, dataBaseMes: null }, "2026-12-14")).toBeNull());
});

it("valor único (indenização) fica no texto da cláusula, com aviso; «Cláusula» não se repete", () => {
  const p = normalizarProposta({
    clausulas: [
      { tipo: "outro", descricao: "Indenização por morte", valor: 6000, percentual: null, unidade: null, clausula: "Cláusula 22ª" },
      { tipo: "piso", descricao: "Piso", valor: 2000, percentual: null, unidade: null, clausula: "Cláusula 3ª" },
    ],
  });
  expect(p.clausulas).toHaveLength(1);
  expect(p.clausulas[0].valor).toBeNull();
  expect(p.clausulas[0].descricao).toMatch(/valor único: R\$\s?6\.000,00/);
  expect(p.avisos[0]).toMatch(/^Cláusula 22ª: /);
  expect(p.avisos[1]).toMatch(/^Cláusula 3ª \(«Piso»\) ficou de fora/);
  expect(p.avisos.join(" ")).not.toMatch(/Cláusula Cláusula/);
});
