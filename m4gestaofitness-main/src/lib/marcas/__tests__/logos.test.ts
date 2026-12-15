import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ESPACO_TITULO,
  LOGOS_MARCAS,
  chaveMarca,
  logoDaMarca,
  tamanhoLogo,
} from "@/lib/marcas/logos";

const PUBLIC = resolve(__dirname, "../../../../public");

/** largura ÷ altura medida no próprio arquivo (viewBox do SVG, cabeçalho do PNG) */
function aspectoDoArquivo(src: string): number {
  const buf = readFileSync(resolve(PUBLIC, `.${src}`));
  if (src.endsWith(".svg")) {
    const vb = /viewBox="([^"]+)"/.exec(buf.toString("utf8"))![1].split(/\s+/).map(Number);
    return vb[2] / vb[3];
  }
  return buf.readUInt32BE(16) / buf.readUInt32BE(20);
}

describe("logos das marcas", () => {
  it("acha a marca do jeito que ela vem escrita", () => {
    expect(logoDaMarca("Hammer Strength")?.nome).toBe("Hammer Strength");
    expect(logoDaMarca("hammer  strength")?.nome).toBe("Hammer Strength");
    expect(logoDaMarca("LE-FORZZ")?.nome).toBe("Le Forzz");
    expect(logoDaMarca("Évogear")?.nome).toBe("EvoGear");
    expect(chaveMarca("Total Health")).toBe("totalhealth");
  });

  it("marca sem logo e nome vazio dão null (a tela mostra o texto)", () => {
    expect(logoDaMarca("Marca Inventada")).toBeNull();
    expect(logoDaMarca("")).toBeNull();
    expect(logoDaMarca(null)).toBeNull();
  });

  it("não há duas marcas com a mesma chave", () => {
    const chaves = LOGOS_MARCAS.map((l) => chaveMarca(l.nome));
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it("todo arquivo existe e o aspecto gravado é o do arquivo", () => {
    for (const l of LOGOS_MARCAS) {
      for (const a of [l.claro, l.escuro]) {
        expect(existsSync(resolve(PUBLIC, `.${a.src}`)), a.src).toBe(true);
        expect(Math.abs(aspectoDoArquivo(a.src) - a.aspecto), a.src).toBeLessThan(0.01);
      }
    }
  });

  it("SVG nenhum leva script", () => {
    for (const l of LOGOS_MARCAS) {
      for (const a of [l.claro, l.escuro]) {
        if (!a.src.endsWith(".svg")) continue;
        const txt = readFileSync(resolve(PUBLIC, `.${a.src}`), "utf8");
        expect(/<script|\son[a-z]+=/i.test(txt), a.src).toBe(false);
      }
    }
  });

  it("todo logo cabe no espaço do título, e ocupa a mesma área quando não bate no teto", () => {
    for (const l of LOGOS_MARCAS) {
      const t = tamanhoLogo(l.claro.aspecto, l.otico, ESPACO_TITULO);
      expect(t.largura).toBeLessThanOrEqual(ESPACO_TITULO.larguraMax + 0.05);
      expect(t.altura).toBeLessThanOrEqual(ESPACO_TITULO.alturaMax + 0.05);
      expect(t.largura).toBeLessThanOrEqual(ESPACO_TITULO.caixa[0]);
    }
    // dois logos sem ajuste e sem bater no teto: mesma área
    const a = tamanhoLogo(6, undefined, ESPACO_TITULO);
    const b = tamanhoLogo(4.5, undefined, ESPACO_TITULO);
    expect(Math.abs(a.largura * a.altura - b.largura * b.altura)).toBeLessThan(5);
    expect(b.altura).toBeGreaterThan(a.altura); // o compacto fica mais alto
  });
});
