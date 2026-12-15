import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MODULE_LIST } from "@/lib/modules/registry";
import { MODULOS_PLANEJADOS } from "@/lib/modules/planejados";
import { FRENTES } from "@/lib/m4/cadastro";
import { MODULO_NO_ENDERECO } from "@/lib/m4/paineis";

/**
 * Arame (10/12/2026): `m4_modulos` e `m4_frentes` (0195) espelham o código — nome e IA do
 * registro/planejados, as frentes de `FRENTES` e o pedaço do endereço do painel. Se um mudar
 * sem o outro, quebra aqui. Mudou de propósito? Migration nova + atualizar `ARQUIVO`.
 */
const ARQUIVO = "drizzle/migrations/0195_m4_modulos_frentes.sql";
const sql = readFileSync(ARQUIVO, "utf8");

function linhas(tabela: string): string[][] {
  const bloco = sql.split(`insert into public.${tabela}`)[1]!.split(";")[0]!;
  return [...bloco.matchAll(/\(([^()]*'[^()]*)\)/g)].map((m) =>
    m[1]!.split(",").map((v) => v.trim().replace(/^'|'$/g, "")),
  );
}

describe("catálogo de módulos no banco", () => {
  const mods = linhas("m4_modulos"); // key, nome, ia, endereco, situacao, ordem
  const porChave = new Map(mods.map((r) => [r[0], r]));

  it("todo módulo do registro está no banco com o mesmo nome, IA e situação", () => {
    for (const m of MODULE_LIST) {
      const r = porChave.get(m.key);
      expect(r, m.key).toBeDefined();
      expect(r![1], m.key).toBe(m.submarca.nome);
      expect(r![2], m.key).toBe(m.submarca.ia);
      expect(r![4], m.key).toBe(m.status === "active" ? "em_uso" : "em_breve");
    }
  });

  it("os planejados também, com o mesmo nome", () => {
    for (const p of MODULOS_PLANEJADOS) {
      const r = porChave.get(p.key);
      expect(r, p.key).toBeDefined();
      expect(r![1], p.key).toBe(p.nome);
      expect(r![4], p.key).toBe(p.emCriacao ? "em_criacao" : "em_breve");
    }
    expect(mods.length).toBe(MODULE_LIST.length + MODULOS_PLANEJADOS.length);
  });

  it("o pedaço do endereço do painel é o mesmo do banco", () => {
    for (const [k, end] of Object.entries(MODULO_NO_ENDERECO)) expect(porChave.get(k)?.[3], k).toBe(end);
  });

  it("as frentes do banco são as do código, no mesmo módulo", () => {
    const fr = linhas("m4_frentes"); // key, modulo, nome, ordem
    expect(fr.map((r) => r[0])).toEqual(FRENTES.map((f) => f.k));
    for (const f of FRENTES) {
      const r = fr.find((x) => x[0] === f.k)!;
      expect(r[1], f.k).toBe(f.modulo);
      expect(r[2], f.k).toBe(f.nome);
    }
  });
});
