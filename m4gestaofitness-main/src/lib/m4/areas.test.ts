import { describe, expect, it } from "vitest";
import { alternarArea, areasCoerentes, caminhosValidos, SEP } from "./areas";

const ag = ["Marketing", "Agência"].join(SEP);

describe("áreas do Trabalhe conosco", () => {
  it("achata a árvore com o separador", () => {
    const p = caminhosValidos("prestador");
    expect(p.has("Marketing")).toBe(true);
    expect(p.has(ag)).toBe(true);
    expect(p.has([ag, "Videomaker"].join(SEP))).toBe(true);
    expect(caminhosValidos("m4").has(["Marketing", "Social media"].join(SEP))).toBe(true);
    expect(caminhosValidos("m4").has(["Marketing", "Designer"].join(SEP))).toBe(true);
    expect(p.has([ag, "Designer"].join(SEP))).toBe(true);
  });

  it("agência só existe para prestador", () => {
    expect(caminhosValidos("m4").has(ag)).toBe(false);
    expect(caminhosValidos("academia").has("Marketing")).toBe(false);
  });

  it("recusa sub-item sem o pai marcado e caminho inventado", () => {
    expect(areasCoerentes("prestador", [ag])).toBe(false);
    expect(areasCoerentes("prestador", ["Marketing", ag])).toBe(true);
    expect(areasCoerentes("m4", ["Marketing", ["Marketing", "Inventado"].join(SEP)])).toBe(false);
    expect(areasCoerentes("academia", [])).toBe(true);
  });

  it("desmarcar tira os filhos e netos junto", () => {
    const tudo = ["Elétrica", "Marketing", ag, [ag, "Tráfego pago"].join(SEP)];
    expect(alternarArea(tudo, "Marketing")).toEqual(["Elétrica"]);
    expect(alternarArea(["Elétrica"], "Marketing")).toEqual(["Elétrica", "Marketing"]);
  });
});

describe("áreas da academia (12/11)", () => {
  it("ginástica abre as modalidades; estágio e musculação ficam soltos", () => {
    const a = caminhosValidos("academia");
    expect(a.has("Estágio em musculação")).toBe(true);
    expect(a.has(["Professor(a) de ginástica", "Pilates coletivo"].join(SEP))).toBe(true);
    expect(a.has("Professor(a) / instrutor(a)")).toBe(false);
  });
});
