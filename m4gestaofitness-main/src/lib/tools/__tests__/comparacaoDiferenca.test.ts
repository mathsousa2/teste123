import { describe, expect, it } from "vitest";
import { diferenca } from "../estudoPonto";

describe("diferenca (régua da comparação)", () => {
  it("percentual simples, com sinal e arredondado", () => {
    expect(diferenca(69811, 77021)).toEqual({ texto: "+10%", rel: (77021 - 69811) / 69811, igual: false });
    expect(diferenca(1745, 1328)?.texto).toBe("−24%");
  });
  it("até 5% conta como igual", () => {
    expect(diferenca(12049, 12137)?.igual).toBe(true);
    expect(diferenca(22565, 23395)?.igual).toBe(true);
  });
  it("percentuais em pontos percentuais", () => {
    expect(diferenca(47, 37, true)?.texto).toBe("−10 p.p.");
    expect(diferenca(54, 56, true)?.igual).toBe(true);
  });
  it("sem valor ou base zero → null", () => {
    expect(diferenca(null, 3)).toBeNull();
    expect(diferenca(0, 3)).toBeNull();
  });
});
