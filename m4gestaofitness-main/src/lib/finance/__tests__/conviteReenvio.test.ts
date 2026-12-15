import { describe, it, expect } from "vitest";
import {
  CARENCIA_REENVIO_MS, checarCarencia, formatarEspera,
  mostrarAcoesDeConvite, semSenhaAposEntrar,
} from "../conviteReenvio";

const T0 = Date.parse("2026-08-12T12:00:00.000Z");

describe("carência de 2 minutos", () => {
  it("recusa reenvio dentro dos 2 minutos com a mensagem certa", () => {
    const r = checarCarencia(new Date(T0).toISOString(), T0 + 40_000);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.mensagem).toBe(
        "Convite reenviado há menos de 2 minutos. Aguarde 1 min 20 s para reenviar.",
      );
    }
  });

  it("libera exatamente no fim da carência e depois dela", () => {
    expect(checarCarencia(new Date(T0).toISOString(), T0 + CARENCIA_REENVIO_MS).ok).toBe(true);
    expect(checarCarencia(new Date(T0).toISOString(), T0 + 5 * 60_000).ok).toBe(true);
  });

  it("sem envio anterior, pode reenviar", () => {
    expect(checarCarencia(null, T0).ok).toBe(true);
    expect(checarCarencia("não é data", T0).ok).toBe(true);
  });

  it("formata a espera em minutos e segundos", () => {
    expect(formatarEspera(45_000)).toBe("45 s");
    expect(formatarEspera(60_000)).toBe("1 min");
    expect(formatarEspera(80_000)).toBe("1 min 20 s");
  });
});

describe("selo de 'entrou mas sem senha'", () => {
  it("só aparece para quem entrou e não tem senha", () => {
    expect(semSenhaAposEntrar(true, false)).toBe(true);
    expect(semSenhaAposEntrar(true, true)).toBe(false);
    expect(semSenhaAposEntrar(false, false)).toBe(false);
    expect(semSenhaAposEntrar(true, null)).toBe(false);
  });
});

describe("visibilidade dos botões de convite", () => {
  it("aparece para quem não entrou", () => {
    expect(mostrarAcoesDeConvite(false, true)).toBe(true);
    expect(mostrarAcoesDeConvite(false, false)).toBe(true);
  });
  it("aparece para quem entrou e está sem senha", () => {
    expect(mostrarAcoesDeConvite(true, false)).toBe(true);
  });
  it("some para quem entrou e já tem senha", () => {
    expect(mostrarAcoesDeConvite(true, true)).toBe(false);
    expect(mostrarAcoesDeConvite(true, null)).toBe(false);
  });
});
