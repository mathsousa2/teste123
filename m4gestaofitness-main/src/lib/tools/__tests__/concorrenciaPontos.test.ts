import { describe, expect, it } from "vitest";
import { linkComoChegar, linkDaFonte, linkGoogleMaps, minutos, nomePonto, siteDaUnidade, tipoPonto } from "../estudoPonto";

describe("pontos da concorrência", () => {
  it("tipo: rede, academia com musculação, estúdio", () => {
    expect(tipoPonto({ rede: "Smart Fit", modalidades: null })).toBe("rede");
    expect(tipoPonto({ rede: "independente", modalidades: "Musculação; Abdominais" })).toBe("musc");
    expect(tipoPonto({ rede: "independente", modalidades: "Pilates; Yoga" })).toBe("outra");
    expect(tipoPonto({ rede: "independente", modalidades: null })).toBe("outra");
  });
  it("nome: rede + unidade, sem repetir a rede nem gritar em maiúsculas", () => {
    expect(nomePonto({ rede: "Smart Fit", unidade: "Vila Prudente" })).toBe("Smart Fit Vila Prudente");
    expect(nomePonto({ rede: "Panobianco", unidade: "PANOBIANCO ACADEMIA - VILA PRUDENTE" })).toBe("Panobianco Vila Prudente");
    expect(nomePonto({ rede: "Bio Ritmo", unidade: "Bio Ritmo Paulista" })).toBe("Bio Ritmo Paulista");
    expect(nomePonto({ rede: "independente", unidade: "Espaço Move Fitness" })).toBe("Espaço Move Fitness");
  });
  it("links: site da unidade sem a anotação de coleta; fonte só vira link quando tem url", () => {
    expect(siteDaUnidade("https://www.smartfit.com.br/academias/mooca (dados: /academias.json?uf=XX&page=N)")).toBe("https://www.smartfit.com.br/academias/mooca");
    expect(siteDaUnidade("https://a.com/x + https://b.com/y (dados: z)")).toBe("https://a.com/x");
    expect(siteDaUnidade(null)).toBeNull();
    expect(siteDaUnidade("site da rede")).toBeNull();
    expect(linkDaFonte("diretório: https://totalpass.com/br/academias/x/")).toBe("https://totalpass.com/br/academias/x/");
    expect(linkDaFonte("fora do diretório TotalPass de SP (lista inteira lida em 27/11)")).toBeNull();
    expect(linkGoogleMaps({ rede: "independente", unidade: "Pugna Gym", endereco: "R Americo Vespucci, 943" })).toBe(
      "https://www.google.com/maps/search/?api=1&query=Pugna%20Gym%2C%20R%20Americo%20Vespucci%2C%20943",
    );
  });
  it("como chegar: minutos arredondados, nunca 0; link de rota com origem no endereço", () => {
    expect(minutos(988)).toBe("16 min");
    expect(minutos(7)).toBe("1 min");
    expect(minutos(null)).toBe("—");
    expect(linkComoChegar(-23.5963, -46.5772, { rede: "Smart Fit", unidade: "Vila Prudente", endereco: "Av. X, 10" })).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=-23.5963,-46.5772&destination=Smart%20Fit%20Av.%20X%2C%2010",
    );
  });
});
