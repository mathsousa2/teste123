import { describe, it, expect } from "vitest";
import { periodoDoDia, saudacaoDoPeriodo } from "../ia/abertura";
import { ORION } from "../ia/identidade";
import {
  carimbosDaResposta,
  etiquetaDePeriodo,
  etiquetasDePremissa,
  etiquetaDeEscopo,
} from "../ia/etiquetas";
import { centavosDoTexto, mascararMoeda, aporteValido, reaisDeCentavos } from "../ia/moedaMascara";
import { precisaPremissaDeAmortizacao, perguntaComPremissa } from "../ia/elicitacao";
import { indiceForaDaCurva, ehLinhaDeTotal } from "../ia/quebra";
import { fixar, desafixar, registrar, type PerguntasSalvas } from "../ia/perguntasSalvas";

const em = (h: number) => new Date(2026, 7, 12, h, 0, 0);

describe("saudação do Orion", () => {
  it("00–05 é madrugada", () => {
    for (const h of [0, 3, 4]) expect(saudacaoDoPeriodo(periodoDoDia(em(h)))).toBe("Ainda de pé");
  });
  it("05, 12 e 18 viram os turnos certos", () => {
    expect(saudacaoDoPeriodo(periodoDoDia(em(5)))).toBe("Bom dia");
    expect(saudacaoDoPeriodo(periodoDoDia(em(11)))).toBe("Bom dia");
    expect(saudacaoDoPeriodo(periodoDoDia(em(12)))).toBe("Boa tarde");
    expect(saudacaoDoPeriodo(periodoDoDia(em(17)))).toBe("Boa tarde");
    expect(saudacaoDoPeriodo(periodoDoDia(em(18)))).toBe("Boa noite");
    expect(saudacaoDoPeriodo(periodoDoDia(em(23)))).toBe("Boa noite");
  });
  it("texto de abertura é exato e não tem pontas soltas", () => {
    expect(`${ORION.saudacao} ${ORION.tagline}`).toBe(
      "Olá, eu sou a Mensa. Eu leio os números que estão no M4 Contas, faço as contas que você pedir em cima deles e mostro de onde cada resultado veio. Não opino e não invento.",
    );
    expect("convite" in ORION).toBe(false);
  });
});

describe("carimbos", () => {
  const agosto = { year: 2026, month: 7, mesPorExtenso: "Agosto" };

  it("escopo sai em caixa alta", () => {
    expect(etiquetaDeEscopo(null)).toEqual({ texto: "REDE", cor: "neutro" });
    expect(etiquetaDeEscopo("Rio das Pedras")).toEqual({ texto: "RIO DAS PEDRAS", cor: "neutro" });
  });

  it("mês corrente é EM FORMAÇÃO com o dia e o total de dias", () => {
    const e = etiquetaDePeriodo({ ...agosto, fechado: false, agora: new Date(2026, 7, 12, 10) });
    expect(e).toEqual({ texto: "EM FORMAÇÃO · DIA 12 DE 31", cor: "ambar" });
  });

  it("mês fechado é CONCILIADO, verde", () => {
    const e = etiquetaDePeriodo({ ...agosto, fechado: true, agora: new Date(2026, 8, 3) });
    expect(e).toEqual({ texto: "AGOSTO CONCILIADO", cor: "verde" });
  });

  it("mês passado aberto conta as pendências", () => {
    expect(
      etiquetaDePeriodo({ ...agosto, fechado: false, pendencias: 3, agora: new Date(2026, 8, 3) }),
    ).toEqual({
      texto: "EM CONCILIAÇÃO · 3 PENDÊNCIAS",
      cor: "roxo",
    });
    expect(
      etiquetaDePeriodo({ ...agosto, fechado: false, pendencias: 1, agora: new Date(2026, 8, 3) })
        .texto,
    ).toBe("EM CONCILIAÇÃO · 1 PENDÊNCIA");
  });

  it("resposta de contrato não usa o estado do DRE", () => {
    const fita = carimbosDaResposta({
      unitNome: null,
      ferramenta: "posicaoDivida",
      argumentos: null,
      periodo: { ...agosto, fechado: false, agora: new Date(2026, 7, 12) },
    });
    expect(fita.map((e) => e.texto)).toEqual(["REDE", "CONTRATADO"]);
  });

  it("premissa da ferramenta vira etiqueta", () => {
    expect(etiquetasDePremissa(JSON.stringify({ dias: 30 }))[0]).toEqual({
      texto: "CORTE DE 30 DIAS",
      cor: "neutro",
    });
    expect(etiquetasDePremissa("{ isto não é json")).toEqual([]);
    expect(etiquetasDePremissa(null)).toEqual([]);
  });
});

describe("máscara de moeda", () => {
  it("os dois últimos dígitos são centavos", () => {
    expect(mascararMoeda("1234567")).toBe("R$ 12.345,67");
    expect(mascararMoeda("5")).toBe("R$ 0,05");
    expect(mascararMoeda("")).toBe("");
  });
  it("descarta o que não é dígito", () => {
    expect(centavosDoTexto("R$ 12.345,67")).toBe(1234567);
    expect(reaisDeCentavos(1234567)).toBe(12345.67);
  });
  it("não existe valor sugerido e zero não simula", () => {
    expect(aporteValido(0)).toBe(false);
    expect(aporteValido(99)).toBe(false);
    expect(aporteValido(100)).toBe(true);
  });
});

describe("premissa de quitação", () => {
  it("pergunta de prazo sem premissa pede a premissa", () => {
    expect(precisaPremissaDeAmortizacao("quando eu quito tudo?")).toBe(true);
    expect(precisaPremissaDeAmortizacao("em quanto tempo eu quito a dívida?")).toBe(true);
  });
  it("premissa já dita não pergunta de novo", () => {
    expect(precisaPremissaDeAmortizacao("quando eu quito tudo amortizando 80 mil por mês?")).toBe(
      false,
    );
    expect(precisaPremissaDeAmortizacao("quanto eu devo hoje?")).toBe(false);
  });
  it("a pergunta final é montada aqui, nunca pelo modelo", () => {
    expect(perguntaComPremissa("quando eu quito tudo?", "sem")).toBe(
      "quando eu quito tudo? (sem amortização extra, só as parcelas já contratadas)",
    );
    expect(perguntaComPremissa("quando eu quito tudo?", "com", 80000)).toBe(
      "quando eu quito tudo? (com amortização extra de R$ 80.000 por mês, além da parcela)",
    );
  });
});

describe("quebra por unidade", () => {
  it("aponta a unidade fora da curva", () => {
    expect(indiceForaDaCurva([100, 105, 98, 400])).toBe(3);
  });
  it("sem dispersão relevante não aponta ninguém", () => {
    expect(indiceForaDaCurva([100, 105, 98, 110])).toBe(null);
  });
  it("menos de três valores não tem curva", () => {
    expect(indiceForaDaCurva([10, 900])).toBe(null);
  });
  it("reconhece a linha de total", () => {
    expect(ehLinhaDeTotal("Total")).toBe(true);
    expect(ehLinhaDeTotal("Rede")).toBe(true);
    expect(ehLinhaDeTotal("Rio das Pedras")).toBe(false);
  });
});

describe("perguntas salvas", () => {
  const vazio: PerguntasSalvas = { fixadas: [], recentes: [] };
  it("registra sem duplicar e mantém a mais nova no topo", () => {
    let s = registrar(vazio, "quanto eu devo?");
    s = registrar(s, "qual a margem?");
    s = registrar(s, "quanto eu devo?");
    expect(s.recentes).toEqual(["quanto eu devo?", "qual a margem?"]);
  });
  it("fixar tira das recentes; desafixar devolve", () => {
    let s = fixar(registrar(vazio, "quanto eu devo?"), "quanto eu devo?");
    expect(s).toEqual({ fixadas: ["quanto eu devo?"], recentes: [] });
    s = desafixar(s, "quanto eu devo?");
    expect(s).toEqual({ fixadas: [], recentes: ["quanto eu devo?"] });
  });
  it("pergunta fixada não volta para recentes ao ser refeita", () => {
    const s = registrar({ fixadas: ["quanto eu devo?"], recentes: [] }, "quanto eu devo?");
    expect(s.recentes).toEqual([]);
  });
});
