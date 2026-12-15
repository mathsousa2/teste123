import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Arame (10/12/2026, pedido do Gustavo: «pra evitar que isso aconteça»). O selo de um módulo é o
 * `ModuleIcon` (ModuleMark.tsx), que lê a ficha do `registry.ts`. Três telas (Meu perfil › Meus
 * módulos, o sino e Pessoas e acessos) tinham cada uma o seu mapa `finance: Banknote`, `care:
 * Wrench`, `legal: Scale` — ícones genéricos no lugar dos oficiais. Este teste reprova esse mapa.
 */
const CHAVES = "finance|care|human|legal|supply";
const GENERICOS = "Banknote|Wrench|Scale|Package|Users|UsersIcon|ShieldCheck|Building2|DollarSign|Hammer|Briefcase|FileText";
const PROIBIDO = new RegExp(`\\b(${CHAVES})\\s*:\\s*(${GENERICOS})\\b`);

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "__tests__" || n === "node_modules" ? [] : arquivos(p);
    return /\.(tsx?|jsx?)$/.test(n) ? [p] : [];
  });
}

describe("selo de módulo", () => {
  it("nenhuma tela liga um módulo a um ícone genérico — usa o ModuleIcon", () => {
    const achados = arquivos("src")
      .filter((f) => !f.endsWith("routeTree.gen.ts"))
      .flatMap((f) =>
        readFileSync(f, "utf8")
          .split("\n")
          .map((l, i) => (PROIBIDO.test(l) ? `${f}:${i + 1}: ${l.trim()}` : null))
          .filter((x): x is string => !!x),
      );
    expect(achados).toEqual([]);
  });
});
