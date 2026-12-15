import { describe, expect, it } from "vitest";
import { HIERARQUIA, papelPrincipal, type AppRole } from "../users.functions";

// ════════════════════════════════════════════════════════════════════════
// 🔴 ESTA FUNÇÃO ESTAVA ESCRITA DUAS VEZES, e as duas cópias divergiram na
//    hora exata em que `diretor` virou papel próprio (09/09/2026):
//
//      · `rank()` dentro de `listAllUsers`   → ganhou o papel novo
//      · uma cadeia de ternários em `getMyProfile` → não ganhou
//
//    A segunda faria a diretora sem admin resolver para **null** — cair como
//    se não tivesse papel nenhum. É o §2.1 do CLAUDE.md: duas fontes para o
//    mesmo fato é uma delas virando cópia, e cópia diverge.
// ════════════════════════════════════════════════════════════════════════

describe("quem tem mais de um papel resolve para o mais alto", () => {
  // ⭐ O caso do dono, que é administrador E direção ao mesmo tempo.
  it("admin + diretor resolve para admin", () => {
    expect(papelPrincipal(["diretor", "admin"])).toBe("admin");
    expect(papelPrincipal(["admin", "diretor"])).toBe("admin");
  });

  // 🔴 O caso que a cópia divergente quebrava: só direção, sem admin.
  it("só diretor resolve para diretor, não para null", () => {
    expect(papelPrincipal(["diretor"])).toBe("diretor");
  });

  it("a direção vem acima do gestor", () => {
    expect(papelPrincipal(["manager", "diretor"])).toBe("diretor");
  });

  it("a ordem em que os papéis chegam não muda a resposta", () => {
    const todos: AppRole[] = ["viewer", "socio_investidor", "manager", "diretor", "admin"];
    expect(papelPrincipal(todos)).toBe("admin");
    expect(papelPrincipal([...todos].reverse())).toBe("admin");
  });

  it("sem papel nenhum é null — «não tem», e a tela sabe dizer isso", () => {
    expect(papelPrincipal([])).toBe(null);
  });

  it("papel que a hierarquia não conhece não vira resposta por acidente", () => {
    expect(papelPrincipal(["trabalhista" as AppRole])).toBe(null);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O ARAME. Papel novo que não entre na hierarquia faz a pessoa resolver
//    para `null` — ela entra no app sem papel, e nenhuma tela diz por quê.
//    Foi exatamente isso que quase aconteceu com `diretor`.
// ════════════════════════════════════════════════════════════════════════
describe("todo papel tem posição na hierarquia", () => {
  it("são cinco, e a ordem é esta", () => {
    expect([...HIERARQUIA]).toEqual([
      "admin", "diretor", "manager", "socio_investidor", "viewer",
    ]);
  });

  it("cada papel da hierarquia resolve para si mesmo quando está sozinho", () => {
    for (const p of HIERARQUIA) expect(papelPrincipal([p])).toBe(p);
  });
});
