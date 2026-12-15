import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { caixaDoDesenho, ehNeutro, svgInseguro } from "@/lib/marcas/processarLogo";
import {
  LOGOS_MARCAS,
  chaveMarca,
  definirLogosDoBanco,
  logoDaMarca,
  todosOsLogos,
  type LinhaLogoBanco,
} from "@/lib/marcas/logos";

describe("tratamento do arquivo de logo", () => {
  it("neutro = branco, preto, cinza, bege; cor de marca não é", () => {
    expect(ehNeutro(255, 255, 255)).toBe(true);
    expect(ehNeutro(0, 0, 0)).toBe(true);
    expect(ehNeutro(0xcd, 0xc2, 0xb1)).toBe(true); // bege da Buckler
    expect(ehNeutro(0xe3, 0x1e, 0x24)).toBe(false); // vermelho
    expect(ehNeutro(0xff, 0xe0, 0x1e)).toBe(false); // amarelo da Technogym
  });

  it("acha a caixa do desenho ignorando a margem transparente", () => {
    const w = 10, h = 6;
    const d = new Uint8ClampedArray(w * h * 4);
    for (const [x, y] of [[2, 1], [7, 4], [5, 2]]) d[(y * w + x) * 4 + 3] = 255;
    expect(caixaDoDesenho(d, w, h)).toEqual({ x: 2, y: 1, w: 6, h: 4 });
    expect(caixaDoDesenho(new Uint8ClampedArray(w * h * 4), w, h)).toBeNull();
  });

  it("recusa SVG com script, evento, objeto externo ou link para fora", () => {
    expect(svgInseguro('<svg><script>alert(1)</script></svg>')).toMatch(/script/);
    expect(svgInseguro('<svg><rect onload="x()"/></svg>')).toMatch(/evento/);
    expect(svgInseguro("<svg><foreignObject/></svg>")).toMatch(/objeto/);
    expect(svgInseguro('<svg><image href="https://x.com/a.png"/></svg>')).toMatch(/fora/);
    expect(svgInseguro('<svg><use xlink:href="#a"/><path d="M0 0" fill="#fff"/></svg>')).toBeNull();
  });
});

describe("cadastro do banco por cima do registro", () => {
  it("a carga inicial da 0096 + as correções da 0097 são o registro em código, valor por valor", () => {
    const sql = readFileSync(
      resolve(__dirname, "../../../../drizzle/migrations/0096_marcas_logos.sql"),
      "utf8",
    );
    const linhas = [...sql.matchAll(/\('([a-z0-9]+)', '([^']+)', '([^']+)', ([\d.]+), (true|false), '([^']+)', ([\d.]+), (true|false), ([\d.]+), (true|false)\)/g)];
    expect(linhas.length).toBe(LOGOS_MARCAS.length);
    // 0097 (cores oficiais, 23/11) corrige números de 3 marcas: aplica por cima da carga
    const sql97 = readFileSync(
      resolve(__dirname, "../../../../drizzle/migrations/0097_marcas_logos_cores_oficiais.sql"),
      "utf8",
    );
    const COL: Record<string, number> = { claro_aspecto: 4, claro_gerado: 5, escuro_aspecto: 7, escuro_gerado: 8, otico: 9 };
    for (const u of sql97.matchAll(/update public\.marcas_logos set ([\s\S]*?)\nwhere chave = '([a-z0-9]+)'/g)) {
      const m = linhas.find((x) => x[1] === u[2])!;
      expect(m, u[2]).toBeTruthy();
      for (const par of u[1].matchAll(/(claro_aspecto|claro_gerado|escuro_aspecto|escuro_gerado|otico) = ([\d.]+|true|false)/g)) {
        m[COL[par[1]]] = par[2];
      }
    }
    for (const m of linhas) {
      const reg = LOGOS_MARCAS.find((l) => chaveMarca(l.nome) === m[1])!;
      expect(reg, m[1]).toBeTruthy();
      expect(m[2]).toBe(reg.nome);
      expect(m[3]).toBe(reg.claro.src);
      expect(Number(m[4])).toBe(reg.claro.aspecto);
      expect(m[5] === "true").toBe(!!reg.claro.gerado);
      expect(m[6]).toBe(reg.escuro.src);
      expect(Number(m[7])).toBe(reg.escuro.aspecto);
      expect(m[8] === "true").toBe(!!reg.escuro.gerado);
      expect(Number(m[9])).toBe(reg.otico ?? 1);
      expect(m[10] === "true").toBe(!!reg.semSilhueta);
    }
  });

  it("linha do banco vale por cima; marca nova do banco aparece; o resto segue do registro", () => {
    const base: Omit<LinhaLogoBanco, "chave" | "nome"> = {
      claro_url: "https://x.supabase.co/storage/v1/object/public/marcas-logos/a.png",
      claro_aspecto: "5",
      claro_gerado: false,
      escuro_url: "https://x.supabase.co/storage/v1/object/public/marcas-logos/b.png",
      escuro_aspecto: 5,
      escuro_gerado: true,
      otico: "1.1",
      sem_silhueta: false,
      fonte: null,
    };
    definirLogosDoBanco([
      { chave: "matrix", nome: "Matrix", ...base },
      { chave: "spiritfitness", nome: "Spirit Fitness", ...base },
    ]);
    expect(logoDaMarca("Matrix")?.claro.src).toBe(base.claro_url);
    expect(logoDaMarca("Matrix")?.claro.aspecto).toBe(5);
    expect(logoDaMarca("Matrix")?.otico).toBe(1.1);
    expect(logoDaMarca("spirit fitness")?.nome).toBe("Spirit Fitness");
    expect(logoDaMarca("Technogym")?.claro.src).toBe("/marcas/technogym.svg");
    expect(todosOsLogos().length).toBe(LOGOS_MARCAS.length + 1);
    definirLogosDoBanco([]);
    expect(logoDaMarca("Matrix")?.claro.src).toBe("/marcas/matrix-claro.png");
  });
});
