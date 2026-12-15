import { describe, it, expect } from "vitest";
import {
  ATRASO_CARREGAMENTO_MS,
  CARREGANDO_CONTRATOS,
  CARREGANDO_PADRAO,
  CARREGANDO_SIMULACAO,
  textoDeCarregamento,
} from "../ia/carregamento";
import { periodoDoDia, saudacaoDoPeriodo } from "../ia/abertura";

describe("texto da linha de carregamento", () => {
  it("indicador comum fica no texto padrão", () => {
    expect(textoDeCarregamento("quanto foi a folha em junho?")).toBe(CARREGANDO_PADRAO);
    expect(textoDeCarregamento("qual a receita da rede?")).toBe(CARREGANDO_PADRAO);
  });

  it("financiamento consulta contratos", () => {
    for (const q of ["quanto eu devo?", "qual o saldo devedor?", "quanto sai de parcela por mês?"]) {
      expect(textoDeCarregamento(q)).toBe(CARREGANDO_CONTRATOS);
    }
  });

  it("amortização simula", () => {
    for (const q of ["quando eu quito tudo?", "e se eu amortizar 80 mil por mês?", "simular aporte"]) {
      expect(textoDeCarregamento(q)).toBe(CARREGANDO_SIMULACAO);
    }
  });

  it("o atraso da linha é de 0,45s", () => {
    expect(ATRASO_CARREGAMENTO_MS).toBe(450);
  });
});

describe("saudação segue a hora real do aparelho", () => {
  const em = (h: number) => saudacaoDoPeriodo(periodoDoDia(new Date(2026, 7, 17, h, 0, 0)));

  it("00h-05h é madrugada", () => {
    expect(em(0)).toBe("Ainda de pé");
    expect(em(2)).toBe("Ainda de pé");
    expect(em(4)).toBe("Ainda de pé");
  });

  it("05h-12h é manhã, 12h-18h tarde, 18h-24h noite", () => {
    expect(em(5)).toBe("Bom dia");
    expect(em(11)).toBe("Bom dia");
    expect(em(12)).toBe("Boa tarde");
    expect(em(17)).toBe("Boa tarde");
    expect(em(18)).toBe("Boa noite");
    expect(em(23)).toBe("Boa noite");
  });
});
