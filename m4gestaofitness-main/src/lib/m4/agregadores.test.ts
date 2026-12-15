import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Arame do catálogo de agregadores (0196): todo logo declarado existe em public/, e a coluna da
 * unidade aponta para o catálogo (chave estrangeira), não para uma lista fixa.
 */
const sql = readFileSync("drizzle/migrations/0196_m4_agregadores.sql", "utf8");

describe("catálogo de agregadores (0196)", () => {
  it("todo logo do catálogo existe em public/", () => {
    const logos = [...sql.matchAll(/'(\/agregadores\/[a-z0-9]+\.png)'/g)].map((m) => m[1]);
    expect(logos.length).toBeGreaterThan(0);
    for (const l of logos) expect(existsSync(`public${l}`), l).toBe(true);
  });

  it("todo agregador tem plano", () => {
    const keys = [...sql.matchAll(/^\s+\('([a-z0-9]+)',\s+'[^']+',\s+'[^']*',\s+'\/agregadores/gm)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(sql).toMatch(new RegExp(`\\('${k}', '[^']+', \\d+\\)`));
  });

  it("o CHECK fixo sai e entra a chave estrangeira", () => {
    expect(sql).toContain("drop constraint m4_unidade_agregadores_agregador_check");
    expect(sql).toContain("references public.m4_agregadores(key)");
  });
});
