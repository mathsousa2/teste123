import { describe, expect, it } from "vitest";
import { compararCriterios, convivencia, faixasDeTicket, frasePorque, montarBase, referencia, termometroMarcas, testesDeAcerto, type PerfilMarca, type UnidadeMarca } from "@/lib/tools/termometroMarcas";

// Duas marcas com perfis bem separados: «Alta» em região rica perto de shopping, «Baixa» em região popular longe.
const perfil = (rico: boolean, j: number): PerfilMarca => ({
  moradores: rico ? 60000 + j * 500 : 120000 + j * 800,
  renda_pc: rico ? 9000 + j * 100 : 1500 + j * 30,
  pct_b2: rico ? 80 : 20, pct_a: rico ? 30 : 2,
  empregos50: rico ? 40000 : 5000, hab_acad: rico ? 900 : 4000,
  d_trilho: rico ? 400 : 2500, d_shopping: rico ? 100 : 2800,
});
const u = (id: number, rede: string, rico: boolean, lat: number): UnidadeMarca => ({ id, rede, unidade: `${rede} ${id}`, lat, lon: -46.6 - id * 0.01, preco_min: rico ? 400 : 110, perfil: perfil(rico, id % 7) });
const unidades: UnidadeMarca[] = [
  ...Array.from({ length: 12 }, (_, i) => u(i + 1, "Alta", true, -23.5 - i * 0.01)),
  ...Array.from({ length: 12 }, (_, i) => u(i + 101, "Baixa", false, -23.7 - i * 0.01)),
  { ...u(999, "Pequena", true, -23.4), id: 999 },
];

describe("termometroMarcas", () => {
  const base = montarBase(unidades);
  const ref = referencia(base);
  const testes = testesDeAcerto(base, ref);

  it("dá nota alta à marca parecida e baixa à diferente — cada marca com a sua nota", () => {
    const t = termometroMarcas({ lat: -23.0, lon: -46.0 }, perfil(true, 3), base, ref, testes);
    const alta = t.notas.find((x) => x.rede === "Alta")!;
    const baixa = t.notas.find((x) => x.rede === "Baixa")!;
    expect(alta.nota!).toBeGreaterThan(70);
    expect(baixa.nota!).toBeLessThan(alta.nota!);
  });

  it("marca com menos de 10 unidades não ganha nota", () => {
    const t = termometroMarcas({ lat: -23.0, lon: -46.0 }, perfil(true, 3), base, ref, testes);
    const p = t.notas.find((x) => x.rede === "Pequena")!;
    expect(p.poucas).toBe(true);
    expect(p.nota).toBeNull();
  });

  it("teste de acerto: marcas bem diferentes se separam (bem acima de 50% = sorteio)", () => {
    expect(testes.Alta!.separacao).toBeGreaterThan(80);
    expect(testes.Baixa!.separacao).toBeGreaterThan(80);
    expect(testes.Pequena).toBeUndefined();
  });

  it("convivência conta as academias de rede a até 500 m, sem a própria", () => {
    const perto: UnidadeMarca[] = [
      { ...unidades[0], id: 1, lat: -23.5, lon: -46.6 },
      { ...unidades[0], id: 2, rede: "Bio Ritmo", lat: -23.5005, lon: -46.6 },
      { ...unidades[0], id: 3, rede: "Smart Fit", lat: -23.5, lon: -46.5 },
    ];
    expect(convivencia({ lat: -23.5, lon: -46.6 }, perto, 1)).toEqual({ volume: 0, premium: 1 });
  });
});

describe("faixasDeTicket", () => {
  it("separa volume, intermediário e premium e acha o vão", () => {
    const r = faixasDeTicket([{ rede: "Smart Fit", preco: 149.9 }, { rede: "Smart Fit", preco: 159.9 }, { rede: "Bluefit", preco: 109.9 }, { rede: "Bio Ritmo", preco: 400 }, { rede: "Bio Ritmo", preco: 480 }]);
    expect(r.faixas.map((f) => f.nome)).toEqual(["volume", "premium"]);
    expect(r.vao).toEqual([159.9, 400]);
  });
});

describe("por que é parecida", () => {
  it("aponta o critério diferente e os parecidos, na régua da base", () => {
    const base = montarBase(unidades);
    const p = perfil(true, 3);
    const u = { ...perfil(true, 3), d_shopping: 2900 }; // tudo igual, menos o shopping
    const linhas = compararCriterios(p, u, base);
    expect(linhas.find((l) => l.chave === "d_shopping")!.grau).toBe("diferente");
    expect(linhas.find((l) => l.chave === "renda_pc")!.grau).toBe("igual");
    expect(frasePorque(linhas)).toMatch(/^Parecida em .+ · diferente em shopping$/);
  });
});
