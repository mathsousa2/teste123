import { describe, expect, it } from "vitest";
import { coletarIndices, type DepsColeta, type LinhaIndice } from "./coleta";

function falsas(buscar: DepsColeta["buscar"]) {
  const gravadas: LinhaIndice[] = [];
  const registros: { indice: string; ok: boolean; linhas: number | null; erro: string | null }[] = [];
  const urls: string[] = [];
  const deps: DepsColeta = {
    buscar: async (u) => {
      urls.push(u);
      return buscar(u);
    },
    gravar: async (l) => void gravadas.push(...l),
    registrar: async (r) => void registros.push(r),
    esperar: async () => undefined,
    agora: () => new Date("2026-12-14T12:00:00Z"),
  };
  return { deps, gravadas, registros, urls };
}

describe("coletarIndices", () => {
  it("Banco Central fora do ar: tenta 3 vezes, registra a falha e não grava nada (nunca zero)", async () => {
    const { deps, gravadas, registros, urls } = falsas(async () => {
      throw new Error("HTTP 503");
    });
    const r = await coletarIndices(deps, { indices: ["igpm"] });
    expect(urls).toHaveLength(3);
    expect(gravadas).toHaveLength(0);
    expect(registros).toEqual([{ indice: "igpm", ok: false, linhas: null, erro: "HTTP 503" }]);
    expect(r[0]).toMatchObject({ ok: false, tentativas: 3 });
  });

  it("IBGE ok: grava com a fonte e registra quantos meses", async () => {
    const { deps, gravadas, registros } = falsas(async () => [{ D3C: "cab" }, { D3C: "202511", V: "0.18" }]);
    await coletarIndices(deps, { indices: ["ipca"] });
    expect(gravadas).toEqual([
      {
        indice: "ipca",
        mes: "2025-11-01",
        valor: 0.18,
        unidade: "% no mês",
        fonte: "IBGE · SIDRA, tabela 1737, variável 63 (IPCA – variação mensal)",
        fonte_url: "https://sidra.ibge.gov.br/tabela/1737",
      },
    ]);
    expect(registros).toEqual([{ indice: "ipca", ok: true, linhas: 1, erro: null }]);
  });

  it("falha na 1ª tentativa e acerta na 2ª: grava", async () => {
    let n = 0;
    const { deps, gravadas } = falsas(async () => {
      n += 1;
      if (n === 1) throw new Error("tempo esgotado");
      return [{ data: "01/11/2025", valor: "0.27" }];
    });
    const r = await coletarIndices(deps, { indices: ["igpm"] });
    expect(r[0]).toMatchObject({ ok: true, tentativas: 2, linhas: 1 });
    expect(gravadas).toHaveLength(1);
  });

  it("uma fonte fora não impede as outras", async () => {
    const { deps, registros } = falsas(async (u) => {
      if (u.includes("bcb")) throw new Error("HTTP 503");
      return [{ D3C: "cab" }, { D3C: "202511", V: "0.03" }];
    });
    await coletarIndices(deps);
    expect(registros.map((r) => `${r.indice}:${r.ok}`).sort()).toEqual(["igpm:false", "inpc:true", "ipca:true", "selic:false"]);
  });

  it("mês corrente (ainda aberto) não é gravado: a Selic de dez/2026 vem pela metade", async () => {
    const { deps, gravadas, registros } = falsas(async () => [
      { data: "01/11/2026", valor: "0.95" },
      { data: "01/12/2026", valor: "0.46" },
    ]);
    await coletarIndices(deps, { indices: ["selic"] });
    expect(gravadas.map((g) => g.mes)).toEqual(["2026-11-01"]);
    expect(registros[0]).toMatchObject({ ok: true, linhas: 1 });
  });

  it("carga inicial pede desde jan/2020", async () => {
    const { deps, urls } = falsas(async () => [{ D3C: "cab" }]);
    await coletarIndices(deps, { cargaInicial: true, indices: ["ipca"] });
    expect(urls[0]).toContain("/p/202001-202612");
  });

  it("tempo esgotado vira frase em português", async () => {
    const { deps, registros } = falsas(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    await coletarIndices(deps, { indices: ["selic"] });
    expect(registros[0].erro).toBe("a fonte não respondeu a tempo");
  });
});
