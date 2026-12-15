import { describe, it, expect } from "vitest";
import { lerTudoEvo } from "../evo.functions";

/**
 * Simula o teto do PostgREST: não importa quanto a consulta peça, cada
 * resposta vem cortada em `teto` linhas, sem erro — exatamente o defeito
 * que truncava a prévia do EVO (e o `vendasCompetencia`) em 1.000 linhas.
 */
function tabelaComTeto<T extends { id: number }>(linhas: T[], teto = 1000) {
  const chamadas: { de: number; ate: number }[] = [];
  const construir = () => ({
    range: async (de: number, ate: number) => {
      chamadas.push({ de, ate });
      const fatia = linhas.slice(de, Math.min(ate + 1, de + teto));
      return { data: fatia, error: null };
    },
  });
  return { construir, chamadas };
}

/**
 * Caso real medido em julho/2026 na Rio das Pedras: 1.732 linhas no dump
 * somando R$ 223.762,97 — a leitura truncada devolvia 1.000 linhas e
 * R$ 126.967,11, e era esse número que ia para o DRE.
 */
function julhoRdp() {
  const TOTAL_REAL = 223_762.97;
  const linhas = Array.from({ length: 1732 }, (_, i) => ({ id: i + 1, amount: 0 }));
  const base = Math.floor((TOTAL_REAL / linhas.length) * 100) / 100;
  let acum = 0;
  for (const l of linhas) {
    l.amount = base;
    acum += base;
  }
  // Ajusta o resto na última linha para o total bater ao centavo.
  const ultima = linhas[linhas.length - 1]!;
  ultima.amount = Math.round((ultima.amount + (TOTAL_REAL - acum)) * 100) / 100;
  return linhas;
}

describe("lerTudoEvo — paginação contra o teto de 1.000 do PostgREST", () => {
  it("com mais de 1.000 linhas no período, a soma bate com o total real, não com o das primeiras mil", async () => {
    const linhas = julhoRdp();
    const { construir, chamadas } = tabelaComTeto(linhas);

    const lidas = await lerTudoEvo<{ id: number; amount: number }>(construir);

    expect(lidas.length).toBe(1732);
    const soma = lidas.reduce((s, l) => s + l.amount, 0);
    const somaPrimeirasMil = linhas.slice(0, 1000).reduce((s, l) => s + l.amount, 0);
    expect(soma).toBeCloseTo(223_762.97, 2);
    expect(somaPrimeirasMil).toBeLessThan(soma); // o defeito antigo somaria menos
    expect(chamadas).toEqual([
      { de: 0, ate: 999 },
      { de: 1000, ate: 1999 },
    ]);
  });

  it("pede uma página a mais quando o bloco vem exatamente cheio, e para na vazia", async () => {
    const linhas = Array.from({ length: 1000 }, (_, i) => ({ id: i + 1 }));
    const { construir, chamadas } = tabelaComTeto(linhas);

    const lidas = await lerTudoEvo<{ id: number }>(construir);

    expect(lidas.length).toBe(1000);
    expect(chamadas.length).toBe(2); // bloco cheio não prova fim de lista
  });

  it("tabela vazia devolve vazio com uma única chamada", async () => {
    const { construir, chamadas } = tabelaComTeto<{ id: number }>([]);

    expect(await lerTudoEvo(construir)).toEqual([]);
    expect(chamadas.length).toBe(1);
  });

  it("propaga o erro do banco em vez de somar resultado parcial", async () => {
    const construir = () => ({
      range: async () => ({ data: null, error: { message: "permission denied" } }),
    });

    await expect(lerTudoEvo(construir)).rejects.toThrow("permission denied");
  });
});
