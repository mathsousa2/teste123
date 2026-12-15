import { describe, expect, it } from "vitest";
import {
  decidirDestino,
  ehLugarPessoal,
  linkUber,
  textoCorridaPronta,
  type Destino,
} from "../uber";

const PAULISTA: Destino = {
  nome: "Av. Paulista, 1000",
  endereco: "Av. Paulista, 1000 - Bela Vista, São Paulo - SP, 01310-100",
  lat: -23.5649,
  lng: -46.6519,
};
const CGH: Destino = {
  nome: "Aeroporto de São Paulo/Congonhas",
  endereco: "Av. Washington Luís, s/n - Vila Congonhas, São Paulo - SP",
  lat: -23.6261,
  lng: -46.6564,
};
const SHOP_A: Destino = {
  nome: "Shopping Eldorado",
  endereco: "Av. Rebouças, 3970 - Pinheiros, São Paulo - SP",
  lat: -23.5726,
  lng: -46.6965,
};
const SHOP_B: Destino = {
  nome: "Shopping Ibirapuera",
  endereco: "Av. Ibirapuera, 3103 - Indianópolis, São Paulo - SP",
  lat: -23.6106,
  lng: -46.6665,
};

describe("decidirDestino", () => {
  it("sem resultado pede o endereço", () => {
    expect(decidirDestino("lugar nenhum", [])).toEqual({ tipo: "nao_achei" });
  });
  it("endereço com número vai direto no primeiro achado", () => {
    expect(decidirDestino("Av. Paulista 1000", [PAULISTA, SHOP_A])).toEqual({
      tipo: "pronto",
      destino: PAULISTA,
    });
  });
  it("um só achado vai direto", () => {
    expect(decidirDestino("aeroporto de congonhas", [CGH])).toEqual({
      tipo: "pronto",
      destino: CGH,
    });
  });
  it("um só parecido entre vários vai direto", () => {
    expect(decidirDestino("Congonhas", [CGH, SHOP_A, SHOP_B])).toEqual({
      tipo: "pronto",
      destino: CGH,
    });
  });
  it("ambíguo pergunta qual (até 3)", () => {
    const r = decidirDestino("shopping", [SHOP_A, SHOP_B, CGH, PAULISTA]);
    expect(r.tipo).toBe("escolher");
    if (r.tipo === "escolher") expect(r.opcoes).toEqual([SHOP_A, SHOP_B]);
  });
  it("ignora achado sem coordenada", () => {
    expect(decidirDestino("x", [{ ...CGH, lat: Number.NaN }])).toEqual({ tipo: "nao_achei" });
  });
});

describe("ehLugarPessoal", () => {
  it.each(["casa", "minha casa", "pra casa", "trabalho", "escritório", "apê"])(
    "«%s» é pessoal",
    (s) => expect(ehLugarPessoal(s)).toBe(true),
  );
  it.each(["Casa Bauducco Paulista", "Av. Paulista 1000", "Congonhas"])("«%s» não é", (s) =>
    expect(ehLugarPessoal(s)).toBe(false),
  );
});

describe("linkUber", () => {
  it("monta o link universal oficial com destino e partida no GPS", () => {
    const u = new URL(linkUber(PAULISTA));
    expect(u.origin + u.pathname).toBe("https://m.uber.com/ul/");
    expect(u.searchParams.get("action")).toBe("setPickup");
    expect(u.searchParams.get("pickup")).toBe("my_location");
    expect(u.searchParams.get("dropoff[latitude]")).toBe("-23.564900");
    expect(u.searchParams.get("dropoff[longitude]")).toBe("-46.651900");
    expect(u.searchParams.get("dropoff[nickname]")).toBe("Av. Paulista, 1000");
    expect(u.searchParams.get("dropoff[formatted_address]")).toContain("Bela Vista");
  });
  it("com origem dita, a partida vai preenchida", () => {
    const u = new URL(linkUber(CGH, PAULISTA));
    expect(u.searchParams.get("pickup")).toBeNull();
    expect(u.searchParams.get("pickup[latitude]")).toBe("-23.564900");
    expect(u.searchParams.get("pickup[nickname]")).toBe("Av. Paulista, 1000");
  });
});

describe("textoCorridaPronta", () => {
  it("nunca diz que chamou o carro e leva o link", () => {
    const link = linkUber(CGH);
    const t = textoCorridaPronta(CGH, null, link);
    expect(t).toContain("confirmar");
    expect(t).toContain(link);
    expect(t.toLowerCase()).not.toMatch(/chamei|pedi o carro|está a caminho|motorista/);
  });
});
