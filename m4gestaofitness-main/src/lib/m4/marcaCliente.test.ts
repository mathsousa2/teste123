import { describe, expect, it } from "vitest";
import { gruposPorMarca, idDaMarca, marcaDaUnidade, type MarcaFicha, type UnidadeFicha } from "./unidades";
import { marcasDosPaineis, type Painel } from "./paineis";

/** Cliente separado da marca (0262): a tela e o seletor agrupam pela MARCA, o dado continua do cliente. */

const uni = (id: string, empresaId: string, marcaId: string | null, empresaNome = empresaId) =>
  ({ id, empresaId, marcaId, empresaNome, nome: id }) as unknown as UnidadeFicha;
const marca = (marcaId: string, empresaId: string | null, nome = marcaId, relacao: MarcaFicha["relacao"] = empresaId ? "franqueadora" : null) =>
  ({ marcaId, empresaId, nome, relacao }) as unknown as MarcaFicha;
const painel = (marcaId: string, empresaId: string, n: number): Painel => ({
  chave: `${marcaId}/u${n}`,
  empresaId,
  marcaId,
  unidadeId: `id${n}`,
  nome: `U${n}`,
  detalhe: null,
});

describe("idDaMarca", () => {
  it("tira acento, espaço e símbolo, como o endereço gravado", () => {
    expect(idDaMarca("Gaviões")).toBe("gavioes");
    expect(idDaMarca("Smart Fit!")).toBe("smartfit");
    expect(idDaMarca("a".repeat(50))).toHaveLength(40);
  });
});

describe("marcaDaUnidade", () => {
  it("a marca ligada vence; sem marca, o cliente (caso antigo)", () => {
    expect(marcaDaUnidade({ marcaId: "gavioes", empresaId: "fulano" })).toBe("gavioes");
    expect(marcaDaUnidade({ marcaId: null, empresaId: "gavioes" })).toBe("gavioes");
  });
});

describe("gruposPorMarca", () => {
  it("caso legado: marca = cliente, um grupo só, com o cliente", () => {
    const g = gruposPorMarca({ unidades: [uni("a", "gavioes", "gavioes"), uni("b", "gavioes", "gavioes")], marcas: [marca("gavioes", "gavioes", "Gaviões")] });
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ id: "gavioes", nome: "Gaviões", clientes: ["gavioes"] });
    expect(g[0].unidades.map((u) => u.id)).toEqual(["a", "b"]);
  });

  it("dois clientes franqueados da mesma marca ficam no MESMO grupo", () => {
    const g = gruposPorMarca({
      unidades: [uni("a", "gavioes", "gavioes"), uni("b", "outro", "gavioes")],
      marcas: [marca("gavioes", "gavioes", "Gaviões"), marca("gavioes", "outro", "Gaviões")],
    });
    expect(g).toHaveLength(1);
    expect(g[0].clientes).toEqual(["gavioes", "outro"]);
    expect(g[0].unidades).toHaveLength(2);
  });

  it("marca recém-criada (sem franquia) aparece vazia e sem cliente; a M4 fica de fora", () => {
    const g = gruposPorMarca({ unidades: [uni("sede", "m4", null)], marcas: [marca("nova", null, "Nova")] });
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ id: "nova", nome: "Nova", clientes: [], unidades: [] });
    expect(g[0].marca?.empresaId).toBeNull();
  });

  it("o cabeçalho usa a ficha com franquia, não a sem cliente", () => {
    const g = gruposPorMarca({ unidades: [], marcas: [marca("x", null, "X"), marca("x", "c1", "X", "propria")] });
    expect(g[0].marca?.relacao).toBe("propria");
  });
});

describe("marcasDosPaineis", () => {
  const fichas = [{ id: "gavioes", nome: "Gaviões", simbolo: "/s.png" }];

  it("agrupa pela marca, M4 primeiro, e «Franqueado» pela franquia do cliente dono", () => {
    const p = [{ ...painel("m4", "m4", 0), chave: "m4", unidadeId: null }, painel("gavioes", "gavioes", 1), painel("gavioes", "gavioes", 2)];
    const m = marcasDosPaineis(p, fichas, [{ empresa_id: "gavioes", marca_id: "gavioes", relacao: "franqueadora" }]);
    expect(m.map((x) => x.id)).toEqual(["m4", "gavioes"]);
    expect(m[0].sub).toBe("Gestão interna");
    expect(m[1]).toEqual({ id: "gavioes", nome: "Gaviões", simbolo: "/s.png", sub: "Franqueado · 2 unidades" });
  });

  it("franquia de OUTRO cliente não marca «Franqueado» para quem não é dono dos painéis", () => {
    const m = marcasDosPaineis([painel("gavioes", "c1", 1)], fichas, [
      { empresa_id: "c1", marca_id: "gavioes", relacao: "propria" },
      { empresa_id: "c2", marca_id: "gavioes", relacao: "franqueadora" },
    ]);
    expect(m[0].sub).toBe("1 unidade");
  });

  it("sem ficha (unidade antiga sem marca ligada): o id vira o nome", () => {
    expect(marcasDosPaineis([painel("cli", "cli", 1)], [], [])[0]).toMatchObject({ id: "cli", nome: "cli", simbolo: null });
  });
});
