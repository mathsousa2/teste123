import { beforeEach, describe, expect, it } from "vitest";
import { criarPreferencia } from "@/lib/preferencias";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => void mem.set(k, v),
  };
});

describe("preferência de tela por pessoa", () => {
  it("sem nada guardado, vale o padrão", () => {
    const p = criarPreferencia<"lista" | "grade">("t.vista1", "lista", ["lista", "grade"]);
    expect(p.get()).toBe("lista");
  });

  it("valor guardado inválido cai no padrão", () => {
    mem.set("t.vista2", "mosaico");
    const p = criarPreferencia<"lista" | "grade">("t.vista2", "lista", ["lista", "grade"]);
    expect(p.get()).toBe("lista");
  });

  it("grava e lê de volta (texto e liga/desliga)", () => {
    const v = criarPreferencia<"lista" | "grade">("t.vista3", "lista", ["lista", "grade"]);
    v.set("grade");
    expect(mem.get("t.vista3")).toBe("grade");
    expect(criarPreferencia<"lista" | "grade">("t.vista3", "lista", ["lista", "grade"]).get()).toBe("grade");

    const b = criarPreferencia<boolean>("t.bool", true);
    b.set(false);
    expect(mem.get("t.bool")).toBe("0");
    expect(criarPreferencia<boolean>("t.bool", true).get()).toBe(false);
  });

  it("sem localStorage (aba privada): não quebra, vale o padrão e a escolha da visita", () => {
    (globalThis as any).localStorage = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    };
    const p = criarPreferencia<boolean>("t.priv", false);
    expect(p.get()).toBe(false);
    p.set(true);
    expect(p.get()).toBe(true);
  });
});
