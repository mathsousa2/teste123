import { describe, expect, it } from "vitest";
import {
  JANELA_MS,
  PREFIXO_CHAVE,
  deveRecarregar,
  type ArmazemDoGuarda,
} from "@/lib/pwa/recarregarAoFaltarChunk";

function armazem(): ArmazemDoGuarda & { dados: Map<string, string> } {
  const dados = new Map<string, string>();
  return {
    dados,
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
  };
}

const HREF = "https://m4gestaofitness.com.br/finance/integracao-evo?unit=rdp";
const T0 = 1_760_000_000_000;

describe("guarda do reload por chunk que sumiu — uma recarga por página", () => {
  it("primeira vez: recarrega e carimba a página no armazém", () => {
    const a = armazem();
    expect(deveRecarregar(a, HREF, T0)).toBe(true);
    expect(a.dados.get(PREFIXO_CHAVE + HREF)).toBe(String(T0));
  });

  it("segunda vez na mesma página, dentro da janela: NÃO recarrega (sem laço)", () => {
    const a = armazem();
    expect(deveRecarregar(a, HREF, T0)).toBe(true);
    expect(deveRecarregar(a, HREF, T0 + 1_000)).toBe(false);
    expect(deveRecarregar(a, HREF, T0 + JANELA_MS - 1)).toBe(false);
  });

  it("passada a janela, a mesma página pode recarregar de novo — e recarimba", () => {
    const a = armazem();
    expect(deveRecarregar(a, HREF, T0)).toBe(true);
    expect(deveRecarregar(a, HREF, T0 + JANELA_MS)).toBe(true);
    expect(a.dados.get(PREFIXO_CHAVE + HREF)).toBe(String(T0 + JANELA_MS));
  });

  it("outra página é outro carimbo: a chave carrega o href", () => {
    const a = armazem();
    expect(deveRecarregar(a, HREF, T0)).toBe(true);
    expect(deveRecarregar(a, "https://m4gestaofitness.com.br/finance/lancamentos", T0)).toBe(true);
    expect(deveRecarregar(a, HREF, T0)).toBe(false);
  });

  it("carimbo estranho (não numérico) conta como ausente: recarrega uma vez", () => {
    const a = armazem();
    a.dados.set(PREFIXO_CHAVE + HREF, "lixo");
    expect(deveRecarregar(a, HREF, T0)).toBe(true);
    expect(deveRecarregar(a, HREF, T0)).toBe(false);
  });

  it("armazém que lança (modo privado, storage bloqueado): não recarrega — sem memória há laço", () => {
    const quebrado: ArmazemDoGuarda = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(deveRecarregar(quebrado, HREF, T0)).toBe(false);
  });
});
