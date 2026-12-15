// Arame de tropeço para uma classe de defeito INVISÍVEL ao compilador e ao teste
// de unidade: consultar `user_roles` esperando UMA linha.
//
// 🔴 O que aconteceu em 08/09/2026. Seis funções da conciliação bancária faziam
//
//     .from("user_roles").select("role").eq("user_id", userId).maybeSingle()
//
// e depois exigiam `role === "admin"`. Funcionou por meses porque toda pessoa
// tinha um papel só. No dia em que o cargo `diretor` nasceu, o Gustavo e a
// Lucilene passaram a ter DOIS (`admin` + `diretor`) — e o `.maybeSingle()`
// devolve `null` quando casa mais de uma linha. A guarda concluiu «não é admin»
// e a conciliação parou **para as duas únicas pessoas que a usam**, sem erro em
// lugar nenhum além da própria tela.
//
// ⭐ `tsc` não pega (o tipo é o mesmo), teste de unidade não pega (depende de
// quantas linhas o banco tem), e a tela mente com uma frase plausível. Só a
// forma do código denuncia — por isso este teste lê o código.
//
// ⭐ A saída certa é `has_role`, que responde por PAPEL e não por linha. Filtrar
// com `.eq("role", ...)` também é seguro: aí a consulta só pode casar uma linha.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function arquivosDeCodigo(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === "__tests__" || nome === "node_modules") continue;
      saida.push(...arquivosDeCodigo(caminho));
    } else if (
      (nome.endsWith(".ts") || nome.endsWith(".tsx")) &&
      !nome.endsWith(".gen.ts")
    ) {
      saida.push(caminho);
    }
  }
  return saida;
}

/** Cada cadeia que começa em `.from("user_roles")` e termina em `;`. */
function cadeiasDeUserRoles(fonte: string): string[] {
  const cadeias: string[] = [];
  const abre = /\.from\(\s*["']user_roles["']\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = abre.exec(fonte)) !== null) {
    const fim = fonte.indexOf(";", m.index);
    cadeias.push(fonte.slice(m.index, fim === -1 ? fonte.length : fim));
  }
  return cadeias;
}

describe("user_roles — ninguém pode esperar UMA linha por usuário", () => {
  it("nenhuma consulta pede single/maybeSingle sem filtrar por papel", () => {
    const suspeitas: string[] = [];
    for (const arquivo of arquivosDeCodigo("src")) {
      const fonte = readFileSync(arquivo, "utf8");
      for (const cadeia of cadeiasDeUserRoles(fonte)) {
        const pedeUmaLinha = /\.(maybeSingle|single)\s*\(/.test(cadeia);
        const filtraPapel = /\.eq\(\s*["']role["']/.test(cadeia);
        if (pedeUmaLinha && !filtraPapel) {
          suspeitas.push(`${arquivo}: ${cadeia.replace(/\s+/g, " ").slice(0, 90)}`);
        }
      }
    }
    expect(suspeitas).toEqual([]);
  });

  it("o próprio teste enxerga a forma errada quando ela existe", () => {
    // Sem este caso, um erro no regexo faria o teste acima passar sempre —
    // «nenhuma suspeita» por não saber procurar.
    const ruim = `await supabase.from("user_roles").select("role").eq("user_id", u).maybeSingle();`;
    const bom = `await supabase.from("user_roles").select("role").eq("user_id", u).eq("role", "admin").maybeSingle();`;
    const acha = (s: string) =>
      cadeiasDeUserRoles(s).some(
        (c) => /\.(maybeSingle|single)\s*\(/.test(c) && !/\.eq\(\s*["']role["']/.test(c),
      );
    expect(acha(ruim)).toBe(true);
    expect(acha(bom)).toBe(false);
  });
});
