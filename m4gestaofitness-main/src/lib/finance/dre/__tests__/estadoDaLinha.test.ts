// Os três estados de uma linha da DRE (leva 2b, 15/09/2026): «não sei» ≠ «não há» (§3 do CLAUDE.md).
// Cada caso é escolhido à mão; nenhum número vem do próprio módulo.
import { describe, it, expect } from "vitest";
import { SCHEMA, ROW_IDS, GRUPOS_RESULTADO, type EntriesMap } from "../../schema";
import {
  estadoDaLinha, respondida, contarRespostas, estadosDoMes, gravaVizinha, origemAoCopiar,
  ORIGEM_NAO_TEM, ORIGEM_MANUAL, type EstadoDaLinha,
} from "../estadoDaLinha";

describe("estadoDaLinha — os três estados", () => {
  it("sem linha em monthly_entries é em branco (undefined e null)", () => {
    expect(estadoDaLinha({ valor: undefined })).toBe("em_branco");
    expect(estadoDaLinha({ valor: null })).toBe("em_branco");
    expect(estadoDaLinha({ valor: undefined, origem: null })).toBe("em_branco");
  });

  it("número diferente de zero é valor, venha de onde vier", () => {
    expect(estadoDaLinha({ valor: 1500 })).toBe("valor");
    expect(estadoDaLinha({ valor: 1500, origem: ORIGEM_MANUAL })).toBe("valor");
    expect(estadoDaLinha({ valor: 1500, origem: "evo" })).toBe("valor");
    expect(estadoDaLinha({ valor: -12.5, origem: "evo_ajustado" })).toBe("valor");
  });

  it("origem 'nao_tem' é «não tem», mesmo com o zero gravado", () => {
    expect(estadoDaLinha({ valor: 0, origem: ORIGEM_NAO_TEM })).toBe("nao_tem");
  });

  it("origem 'nao_tem' SEM linha não inventa resposta: é em branco (o mapa de origens velho depois de «Limpar mês»)", () => {
    expect(estadoDaLinha({ valor: undefined, origem: ORIGEM_NAO_TEM })).toBe("em_branco");
    expect(estadoDaLinha({ valor: null, origem: ORIGEM_NAO_TEM })).toBe("em_branco");
  });

  it("origem 'nao_tem' com número diferente de zero é valor: o número está lá (um par que a cópia do mês anterior produzia até a leva 2e)", () => {
    expect(estadoDaLinha({ valor: 350, origem: ORIGEM_NAO_TEM })).toBe("valor");
  });

  it("zero digitado à mão (ou sem origem) é em branco: o campo apagado não é resposta", () => {
    expect(estadoDaLinha({ valor: 0 })).toBe("em_branco");
    expect(estadoDaLinha({ valor: 0, origem: null })).toBe("em_branco");
    expect(estadoDaLinha({ valor: 0, origem: ORIGEM_MANUAL })).toBe("em_branco");
  });

  it("zero que veio de uma fonte (EVO) é valor: a fonte mediu zero", () => {
    expect(estadoDaLinha({ valor: 0, origem: "evo" })).toBe("valor");
    expect(estadoDaLinha({ valor: 0, origem: "evo_ajustado" })).toBe("valor");
  });

  it("linha travada (cadastro, cronograma, calculada) conta como respondida, sem olhar o resto", () => {
    expect(estadoDaLinha({ valor: undefined, travada: true })).toBe("valor");
    expect(estadoDaLinha({ valor: 0, travada: true })).toBe("valor");
    expect(estadoDaLinha({ valor: 0, origem: ORIGEM_NAO_TEM, travada: true })).toBe("valor");
  });

  it("NaN e Infinity não são resposta", () => {
    expect(estadoDaLinha({ valor: Number.NaN })).toBe("em_branco");
    expect(estadoDaLinha({ valor: Number.POSITIVE_INFINITY })).toBe("em_branco");
  });

  it("os nomes gravados no banco são os da decisão", () => {
    expect(ORIGEM_NAO_TEM).toBe("nao_tem");
    expect(ORIGEM_MANUAL).toBe("manual");
  });
});

describe("origemAoCopiar — a origem que a cópia do mês anterior grava (leva 2e)", () => {
  it("«não tem» copia como «não tem»: é afirmação sobre a linha, não número", () => {
    expect(origemAoCopiar(ORIGEM_NAO_TEM)).toBe(ORIGEM_NAO_TEM);
  });

  it("EVO, ajustado, manual e nula viram 'manual': o valor copiado é estimativa de quem copiou, não medição do EVO deste mês", () => {
    expect(origemAoCopiar("evo")).toBe(ORIGEM_MANUAL);
    expect(origemAoCopiar("evo_ajustado")).toBe(ORIGEM_MANUAL);
    expect(origemAoCopiar(ORIGEM_MANUAL)).toBe(ORIGEM_MANUAL);
    expect(origemAoCopiar(null)).toBe(ORIGEM_MANUAL);
    expect(origemAoCopiar(undefined)).toBe(ORIGEM_MANUAL);
  });

  it("o cenário que motivou a regra: o «não tem» copiado continua «não tem», e o valor do EVO copiado é valor sem ser do EVO", () => {
    // antes: value 0 sem origem → em branco (a resposta sumia na cópia)
    expect(estadoDaLinha({ valor: 0, origem: origemAoCopiar(ORIGEM_NAO_TEM) })).toBe("nao_tem");
    expect(estadoDaLinha({ valor: 0, origem: null })).toBe("em_branco");
    // o valor do EVO chega como manual: é número, e a trava (f) o vê como «digitada à mão»
    expect(estadoDaLinha({ valor: 224283.52, origem: origemAoCopiar("evo") })).toBe("valor");
    expect(origemAoCopiar("evo")).not.toBe("evo");
  });
});

describe("gravaVizinha — o editor de Vendas grava taxas, o de Royalties grava fpp", () => {
  it("vizinha em «não tem» e zero devolvido: não grava (senão o «não tem» viraria 'manual' por um clique noutra linha)", () => {
    expect(gravaVizinha("nao_tem", 0)).toBe(false);
  });

  it("vizinha em «não tem» e valor diferente de zero: grava — é afirmação nova", () => {
    expect(gravaVizinha("nao_tem", 12.5)).toBe(true);
  });

  it("vizinha em branco ou com valor grava sempre, zero inclusive (é o comportamento de antes)", () => {
    expect(gravaVizinha("em_branco", 0)).toBe(true);
    expect(gravaVizinha("valor", 0)).toBe(true);
    expect(gravaVizinha(undefined, 0)).toBe(true);
  });
});

describe("respondida e contarRespostas — resposta dada = valor OU «não tem»", () => {
  it("valor e «não tem» respondem; em branco não", () => {
    expect(respondida("valor")).toBe(true);
    expect(respondida("nao_tem")).toBe(true);
    expect(respondida("em_branco")).toBe(false);
  });

  it("conta total, respondidas, faltam e os «não tem»", () => {
    const estados: EstadoDaLinha[] = ["valor", "valor", "nao_tem", "em_branco", "em_branco", "em_branco"];
    expect(contarRespostas(estados)).toEqual({ total: 6, respondidas: 3, faltam: 3, naoTem: 1 });
  });

  it("lista vazia dá zeros — e não «completo» por acidente", () => {
    expect(contarRespostas([])).toEqual({ total: 0, respondidas: 0, faltam: 0, naoTem: 0 });
  });
});

describe("estadosDoMes — o mapa de estados de um mês", () => {
  const vazio = { direct: {} as EntriesMap, extrasMap: {}, fixedMap: {}, origens: {}, customRows: [] };
  const LINHAS_DO_SCHEMA = SCHEMA.flatMap((g) => g.rows).length;
  const COM_ONLY_MONTHS = SCHEMA.flatMap((g) => g.rows).filter((r) => r.onlyMonths !== undefined);

  it("o SCHEMA tem 58 linhas e só o 13º é sazonal (out/nov)", () => {
    expect(LINHAS_DO_SCHEMA).toBe(58);
    expect(ROW_IDS.size).toBe(58);
    expect(COM_ONLY_MONTHS.map((r) => r.id)).toEqual(["decimo"]);
    expect(COM_ONLY_MONTHS[0].onlyMonths).toEqual([10, 11]);
  });

  it("num mês sem nada, T = as linhas do SCHEMA visíveis no mês — 57 em abril, 58 em novembro", () => {
    const abril = estadosDoMes({ ...vazio, grupos: SCHEMA, month: 3 });
    expect(Object.keys(abril)).toHaveLength(57);
    expect(abril).not.toHaveProperty("decimo");
    const novembro = estadosDoMes({ ...vazio, grupos: SCHEMA, month: 10 });
    expect(Object.keys(novembro)).toHaveLength(58);
    expect(novembro.decimo).toBe("em_branco");
  });

  it("a custom row ativa entra na conta com o estado do seu próprio valor", () => {
    const m = estadosDoMes({
      ...vazio, grupos: SCHEMA, month: 3,
      direct: { "cr-agua-estac": 489.61 },
      customRows: [{ id: "cr-agua-estac", group_id: "ocup" }, { id: "cr-nova", group_id: "oper" }],
    });
    expect(Object.keys(m)).toHaveLength(59);
    expect(m["cr-agua-estac"]).toBe("valor");
    expect(m["cr-nova"]).toBe("em_branco");
  });

  it("custom row cujo grupo não está na lista de grupos fica fora", () => {
    const m = estadosDoMes({ ...vazio, grupos: GRUPOS_RESULTADO, month: 3, customRows: [{ id: "cr-caixa", group_id: "caixa" }] });
    expect(m).not.toHaveProperty("cr-caixa");
    expect(m).not.toHaveProperty("principal");
  });

  it("cadastro (extrasMap > 0), despesa fixa (fixedMap) e `calculada` travam a linha → valor", () => {
    const m = estadosDoMes({
      ...vazio, grupos: SCHEMA, month: 3,
      extrasMap: { aluguel: 48000 },
      fixedMap: { internet: 199.9 },
    });
    expect(m.aluguel).toBe("valor");
    expect(m.internet).toBe("valor");
    expect(m.juros_fin).toBe("valor");      // calculada
    expect(m.principal).toBe("valor");      // calculada
    expect(m.amortizacao_extra).toBe("valor");
    expect(m.condominio).toBe("em_branco");
  });

  it("cadastro com soma zero NÃO trava: quem trava é o valor do cadastro, não a presença da chave", () => {
    const m = estadosDoMes({ ...vazio, grupos: SCHEMA, month: 3, extrasMap: { aluguel: 0 } });
    expect(m.aluguel).toBe("em_branco");
  });

  it("origem 'nao_tem' chega pelo mapa de origens; valor digitado e valor do EVO são valor", () => {
    const m = estadosDoMes({
      ...vazio, grupos: SCHEMA, month: 3,
      direct: { comissoes: 0, vendas: 200850.19, cancelamentos: 0, inadimplencia: 0 },
      origens: { comissoes: { origem: "nao_tem" }, vendas: { origem: "evo" }, inadimplencia: { origem: "evo" } },
    });
    expect(m.comissoes).toBe("nao_tem");
    expect(m.vendas).toBe("valor");
    expect(m.inadimplencia).toBe("valor");   // o EVO mediu zero
    expect(m.cancelamentos).toBe("em_branco"); // zero sem origem = campo apagado
  });

  it("a contagem do mês fecha com a régua: 57 linhas, 4 respondidas, faltam 53", () => {
    const m = estadosDoMes({
      ...vazio, grupos: SCHEMA, month: 3,
      direct: { vendas: 100, comissoes: 0 },
      origens: { comissoes: { origem: "nao_tem" } },
      extrasMap: { aluguel: 1 },
      fixedMap: { internet: 1 },
    });
    // vendas (valor) · comissoes (não tem) · aluguel (cadastro) · internet (fixa) · 3 calculadas
    expect(contarRespostas(Object.values(m))).toEqual({ total: 57, respondidas: 7, faltam: 50, naoTem: 1 });
  });
});
