import { describe, expect, it } from "vitest";
import { REDES_SOCIAIS, linkDaRede, normalizarRede } from "@/lib/m4/unidades";

describe("redes sociais da unidade (0307)", () => {
  it("instagram: tira @, link colado e barra", () => {
    expect(normalizarRede("instagram", "@academiagavioes24haricanduva")).toBe("academiagavioes24haricanduva");
    expect(normalizarRede("instagram", "https://www.instagram.com/gavioes24h_riodaspedras/?hl=pt")).toBe("gavioes24h_riodaspedras");
    expect(normalizarRede("instagram", "  academiagavioestaipas24h ")).toBe("academiagavioestaipas24h");
  });
  it("vazio vira null (a unidade não tem a rede)", () => {
    for (const r of REDES_SOCIAIS) {
      expect(normalizarRede(r.k, "")).toBeNull();
      expect(normalizarRede(r.k, "   ")).toBeNull();
      expect(normalizarRede(r.k, null)).toBeNull();
    }
  });
  it("whatsapp fica só com dígitos; site sem https e barra", () => {
    expect(normalizarRede("whatsapp", "(11) 93072-9028")).toBe("11930729028");
    expect(normalizarRede("site", "https://www.academiagavioes.com.br/")).toBe("academiagavioes.com.br");
    expect(normalizarRede("tiktok", "https://www.tiktok.com/@gavioes")).toBe("gavioes");
    expect(normalizarRede("facebook", "https://m.facebook.com/academiagavioes")).toBe("academiagavioes");
  });
  it("links públicos", () => {
    expect(linkDaRede("instagram", "fulano")).toBe("https://www.instagram.com/fulano/");
    expect(linkDaRede("whatsapp", "11930729028")).toBe("https://wa.me/5511930729028");
    expect(linkDaRede("whatsapp", "5511930729028")).toBe("https://wa.me/5511930729028");
    expect(linkDaRede("tiktok", "fulano")).toBe("https://www.tiktok.com/@fulano");
  });
  it("a lista é a do CHECK da 0307", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("drizzle/migrations/0307_m4_unidade_redes_sociais.sql", "utf8");
    const check = sql.match(/rede in \(([^)]+)\)/)![1].match(/'([a-z]+)'/g)!.map((x) => x.slice(1, -1));
    expect(REDES_SOCIAIS.map((r) => r.k)).toEqual(check);
  });
});
