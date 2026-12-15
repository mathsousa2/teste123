import { describe, it, expect } from "vitest";
import {
  ELEMENTOS,
  GRUPOS_CAMADAS,
  VIS_INICIAL,
  alternar,
  aplicarVista,
} from "@/lib/projetos/vilaprudente";

describe("Vila Prudente — dados", () => {
  it("56 vagas de carro e 4 de moto, como diz o painel", () => {
    expect(ELEMENTOS.filter((e) => e.type === "vaga")).toHaveLength(56);
    expect(ELEMENTOS.filter((e) => e.type === "moto")).toHaveLength(4);
  });
});

describe("Vila Prudente — travas de visibilidade", () => {
  it("cota do 1º andar esconde 2º andar e cobertura, e desliga as outras de construção", () => {
    const v = alternar({ ...VIS_INICIAL, ct: true }, "c1", true);
    expect([v.ct, v.c1, v.c2]).toEqual([false, true, false]);
    expect([v.l1, v.l2, v.cob]).toEqual([true, false, false]);
  });

  it("desligar a cota de construção devolve os três andares", () => {
    const v = alternar(alternar(VIS_INICIAL, "ct", true), "ct", false);
    expect([v.l1, v.l2, v.cob]).toEqual([true, true, true]);
  });

  it("religar a cobertura desliga a cota do 2º andar", () => {
    const v = alternar(alternar(VIS_INICIAL, "c2", true), "cob", true);
    expect(v.c2).toBe(false);
  });

  it("religar o 1º andar NÃO desliga a cota do 1º andar", () => {
    const v = alternar(alternar(VIS_INICIAL, "c1", true), "l1", true);
    expect(v.c1).toBe(true);
  });

  it("vista em planta liga terreno, recuos, térreo e estacionamento, sem andares", () => {
    const v = aplicarVista(VIS_INICIAL, "planta");
    expect([v.terreno, v.recuos, v.ct, v.est, v.alturas]).toEqual([true, true, true, true, false]);
    expect([v.l1, v.l2, v.cob]).toEqual([false, false, false]);
  });

  it("vista em três quartos limpa todas as cotas e mantém as camadas de contexto", () => {
    const v = aplicarVista({ ...VIS_INICIAL, alturas: true, rua: false }, "tres");
    expect(v.alturas).toBe(false);
    expect(v.rua).toBe(false);
  });

  it("abre com rua e grama, sem vizinhos e sem carros e motos", () => {
    expect([VIS_INICIAL.rua, VIS_INICIAL.grama, VIS_INICIAL.vizinhos, VIS_INICIAL.carros]).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("carros e motos ficam no Contexto, e o Estacionamento com vagas e vagas travadas", () => {
    const grupo = (t: string) => GRUPOS_CAMADAS.find((g) => g.titulo === t)!.itens.map((i) => i.k);
    expect(grupo("Contexto")).toContain("carros");
    expect(grupo("Estacionamento")).toEqual(["vagas", "travadas"]);
  });

  it("vagas travadas abrem escondidas (só aparecem, em laranja, ligando a camada)", () => {
    expect([VIS_INICIAL.vagas, VIS_INICIAL.travadas]).toEqual([true, false]);
  });

  it("tirar a grama tira os vizinhos junto; a rua fica", () => {
    const v = alternar({ ...VIS_INICIAL, vizinhos: true }, "grama", false);
    expect([v.grama, v.vizinhos, v.rua]).toEqual([false, false, true]);
  });

  it("ligar os vizinhos traz a grama de volta", () => {
    const v = alternar({ ...VIS_INICIAL, grama: false }, "vizinhos", true);
    expect([v.vizinhos, v.grama]).toEqual([true, true]);
  });

  it("religar a grama NÃO religa os vizinhos", () => {
    const v = alternar({ ...VIS_INICIAL, grama: false, vizinhos: false }, "grama", true);
    expect([v.grama, v.vizinhos]).toEqual([true, false]);
  });
});
