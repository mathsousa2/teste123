import { describe, expect, it } from "vitest";
import { rotuloStart, termometro, textosTicket, type Estudo, type LinhaTermometro } from "../estudoPonto";

// Ponto fictício na Av. Rio das Pedras; só os campos que o termômetro lê.
const r = {
  parametros: { lat: -23.5606, lon: -46.5188, tipo: "raio", valor: 1500 },
  classes: { ds: [{ classe: "B2", pct: 30 }] },
  populacao_atual: 80000,
  renda_corrigida: { renda_pc_media: 2500 },
  censo: { renda_pc_media: 2000 },
  empregos: { rais: { em_50mais: 10000 }, cnpj: { academias: [] } },
} as unknown as Estudo;

const perfil = { moradores: 80000, renda_pc: 2500, pct_b2: 35, empregos50: 9000, academias: 40, hab_acad: 2000 };
const linha = (unidade: string, lat: number, lon: number, extra: Partial<LinhaTermometro>): LinhaTermometro => ({
  unidade, endereco: "", municipio: "São Paulo", lat, lon, perfil, ativos: null, checkins: 20000, periodo: "set/2026", ...extra,
});

describe("termômetro · ticket (Start mensal)", () => {
  it("usa a mediana do Start das Gaviões a até 5 km e deixa premium e «não vende» fora da régua", () => {
    const t = termometro(r, [
      linha("PERTO A", -23.565, -46.52, { start_mensal: 129, start_tipo: "start", precos_em: "2026-11-27" }),
      linha("PERTO B", -23.57, -46.51, { start_mensal: 149, start_tipo: "start", precos_em: "2026-11-27" }),
      linha("PERTO PREMIUM", -23.555, -46.515, { start_mensal: 299, start_tipo: "premium", precos_em: "2026-11-27" }),
      linha("PERTO SEM", -23.562, -46.525, { start_mensal: null, start_tipo: "sem_start", precos_em: "2026-11-27" }),
      linha("LONGE", -23.4, -46.8, { start_mensal: 169, start_tipo: "start", precos_em: "2026-11-27" }),
    ])!;
    expect(t.ticket).toEqual({ valor: 139, base: "proximas", unidades: ["PERTO A", "PERTO B"] });
    expect(t.faixa.start).toEqual([129, 149, 169]);
    expect(t.nStart).toBe(3);
    expect(t.nPremium).toBe(1);
    expect(t.precosEm).toBe("2026-11-27");
  });

  it("sem Gaviões perto, o ticket vem das regiões mais parecidas; sem nenhum preço coletado, fica nulo («não sei»)", () => {
    const longe = termometro(r, [linha("LONGE", -23.4, -46.8, { start_mensal: 169, start_tipo: "start" })])!;
    expect(longe.ticket?.base).toBe("analogos");
    expect(longe.ticket?.valor).toBe(169);
    const semPreco = termometro(r, [linha("SEM COLETA", -23.565, -46.52, {})])!;
    expect(semPreco.ticket).toBeNull();
    expect(semPreco.faixa.start).toBeNull();
  });

  it("rótulo do Start distingue «não vende» (a página não mostra) de «—» (sem coleta) e marca o premium", () => {
    expect(rotuloStart({ start_mensal: 149, start_tipo: "start" })).toMatch(/149/);
    expect(rotuloStart({ start_mensal: 299, start_tipo: "premium" })).toMatch(/^premium .*299/);
    expect(rotuloStart({ start_mensal: null, start_tipo: "sem_start" })).toBe("não vende");
    expect(rotuloStart({})).toBe("—");
    const t = termometro(r, [linha("PERTO A", -23.565, -46.52, { start_mensal: 129, start_tipo: "start", precos_em: "2026-11-27" })])!;
    const tk = textosTicket(t);
    expect(tk.data).toBe("27/11/2026");
    expect(tk.ref?.[1]).toMatch(/Gaviões a até 5 km: PERTO A/);
  });
});
