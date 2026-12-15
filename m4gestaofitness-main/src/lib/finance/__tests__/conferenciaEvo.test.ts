import { describe, expect, it } from "vitest";
import {
  LINHAS_SUBSTITUIVEIS,
  ajusteAtivo,
  ajustePronto,
  chaveDaPrevia,
  estadoGravar,
  linhasParaGravar,
  previaEhDoMes,
  receitaTotal,
  veredicto,
  type Ajuste,
  type LinhaEvo,
} from "../conferenciaEvo";

// A inadimplência é a medida de ago/2026 de Rio das Pedras por competência
// (registro 2026-09-15_1412): 73 «Balance due» = R$ 10.237,30. `vendas` e `taxas`
// são os de jul/2026 por caixa (a fixture anterior; o mesmo 223.762,97 de
// evoLeituraPaginada.test.ts) — valores de exemplo, a lógica não depende deles.
const doEvo: Record<LinhaEvo, number> = {
  vendas: 223_762.97,
  gympass: 0,
  totalpass: 0,
  taxas: 8_412.11,
  inadimplencia: 10_237.3,
};
const todas: Record<LinhaEvo, boolean> = {
  vendas: true,
  gympass: true,
  totalpass: true,
  taxas: true,
  inadimplencia: true,
};

describe("conferência do EVO", () => {
  it("GymPass e TotalPass nunca entram no array enviado ao evoAplicarNoDre", () => {
    const linhas = linhasParaGravar({ selecionadas: todas, doEvo, ajustes: {} });
    expect(linhas.map((l) => l.rowId).sort()).toEqual(["inadimplencia", "taxas", "vendas"]);
    expect(JSON.stringify(linhas)).not.toContain("gympass");
    expect(JSON.stringify(linhas)).not.toContain("totalpass");
  });

  it("as linhas saem na ordem do DRE: receita, dedução, despesa", () => {
    expect([...LINHAS_SUBSTITUIVEIS]).toEqual(["vendas", "inadimplencia", "taxas"]);
    const linhas = linhasParaGravar({ selecionadas: todas, doEvo, ajustes: {} });
    expect(linhas.map((l) => l.rowId)).toEqual(["vendas", "inadimplencia", "taxas"]);
  });

  it("inadimplência selecionada vai como dedução com o valor do EVO e origem evo", () => {
    const linhas = linhasParaGravar({ selecionadas: todas, doEvo, ajustes: {} });
    expect(linhas.find((l) => l.rowId === "inadimplencia")).toEqual({
      rowId: "inadimplencia",
      value: 10_237.3,
      valorOrigem: null,
      ajusteMotivo: null,
    });
  });

  it("inadimplência desmarcada fica de fora — as outras continuam", () => {
    const linhas = linhasParaGravar({
      selecionadas: { ...todas, inadimplencia: false },
      doEvo,
      ajustes: {},
    });
    expect(linhas.map((l) => l.rowId)).toEqual(["vendas", "taxas"]);
  });

  it("inadimplência ajustada leva o valor novo, o do EVO como origem e o motivo", () => {
    const ajuste: Ajuste = { valor: 9_000, motivo: "estorno", texto: "" };
    const linhas = linhasParaGravar({ selecionadas: todas, doEvo, ajustes: { inadimplencia: ajuste } });
    expect(linhas.find((l) => l.rowId === "inadimplencia")).toEqual({
      rowId: "inadimplencia",
      value: 9_000,
      valorOrigem: 10_237.3,
      ajusteMotivo: "Estorno ou ajuste conhecido",
    });
    expect(veredicto({ linha: "inadimplencia", hoje: null, doEvo: 10_237.3, ajuste })).toBe("ajustado");
  });

  it("inadimplência 0 é medição, não «em branco»: grava 0 com origem evo (§3)", () => {
    const linhas = linhasParaGravar({
      selecionadas: todas,
      doEvo: { ...doEvo, inadimplencia: 0 },
      ajustes: {},
    });
    expect(linhas.find((l) => l.rowId === "inadimplencia")).toEqual({
      rowId: "inadimplencia",
      value: 0,
      valorOrigem: null,
      ajusteMotivo: null,
    });
    // Sem linha no DRE é «novo»; gravado 0 e o EVO traz 0 de novo: «confere» —
    // e não «novo» outra vez (o selo mentia depois da primeira gravação de 0).
    expect(veredicto({ linha: "inadimplencia", hoje: null, doEvo: 0, ajuste: null })).toBe("novo");
    expect(veredicto({ linha: "inadimplencia", hoje: 0, doEvo: 0, ajuste: null })).toBe("confere");
  });

  it("veredicto da inadimplência contra o DRE", () => {
    expect(veredicto({ linha: "inadimplencia", hoje: null, doEvo: 10_237.3, ajuste: null })).toBe("novo");
    // gravado 0 (medição) e o EVO agora traz valor: é conflito, não «novo»
    expect(veredicto({ linha: "inadimplencia", hoje: 0, doEvo: 10_237.3, ajuste: null })).toBe(
      "conflito",
    );
    expect(veredicto({ linha: "inadimplencia", hoje: 10_237.3, doEvo: 10_237.3, ajuste: null })).toBe(
      "confere",
    );
    expect(veredicto({ linha: "inadimplencia", hoje: 8_000, doEvo: 10_237.3, ajuste: null })).toBe(
      "conflito",
    );
  });

  it("importação parcial mantém o botão desabilitado", () => {
    const linhas = linhasParaGravar({ selecionadas: todas, doEvo, ajustes: {} });
    expect(
      estadoGravar({ parcial: true, fechado: false, linhas, ajustesProntos: true }),
    ).toEqual({ podeGravar: false, motivo: "parcial" });
    expect(
      estadoGravar({ parcial: false, fechado: true, linhas, ajustesProntos: true }).motivo,
    ).toBe("fechado");
    expect(
      estadoGravar({ parcial: false, fechado: false, linhas, ajustesProntos: true }).podeGravar,
    ).toBe(true);
  });

  it("digitar de volta o valor do EVO desfaz o ajuste", () => {
    const ajustado: Ajuste = { valor: 200_000, motivo: "estorno", texto: "" };
    expect(ajusteAtivo(doEvo.vendas, ajustado)).toBe(true);
    expect(veredicto({ linha: "vendas", hoje: null, doEvo: doEvo.vendas, ajuste: ajustado })).toBe(
      "ajustado",
    );

    const desfeito: Ajuste = { valor: doEvo.vendas, motivo: "estorno", texto: "" };
    expect(ajusteAtivo(doEvo.vendas, desfeito)).toBe(false);
    expect(veredicto({ linha: "vendas", hoje: null, doEvo: doEvo.vendas, ajuste: desfeito })).toBe(
      "novo",
    );
    const linhas = linhasParaGravar({
      selecionadas: todas,
      doEvo,
      ajustes: { vendas: desfeito },
    });
    expect(linhas.find((l) => l.rowId === "vendas")).toMatchObject({
      value: doEvo.vendas,
      valorOrigem: null,
      ajusteMotivo: null,
    });
  });

  it("ajuste só libera com motivo (e texto quando 'Outro')", () => {
    expect(ajustePronto(doEvo.vendas, { valor: 1, motivo: null, texto: "" })).toBe(false);
    expect(ajustePronto(doEvo.vendas, { valor: 1, motivo: "outro", texto: "  " })).toBe(false);
    expect(ajustePronto(doEvo.vendas, { valor: 1, motivo: "outro", texto: "PIX" })).toBe(true);
  });

  it("o total de receita não inclui a taxa de cartão", () => {
    expect(receitaTotal({ vendas: 100, gympass: 20, totalpass: 30, taxas: 9 })).toBe(150);
  });

  it("a receita bruta não desconta a inadimplência — ela é dedução, sai depois", () => {
    expect(receitaTotal({ vendas: 100, gympass: 20, totalpass: 30, inadimplencia: 40 })).toBe(150);
    expect(receitaTotal(doEvo)).toBe(223_762.97);
  });

  it("veredicto contra o DRE", () => {
    expect(veredicto({ linha: "vendas", hoje: null, doEvo: 10, ajuste: null })).toBe("novo");
    expect(veredicto({ linha: "vendas", hoje: 10, doEvo: 10, ajuste: null })).toBe("confere");
    expect(veredicto({ linha: "vendas", hoje: 9, doEvo: 10, ajuste: null })).toBe("conflito");
    expect(veredicto({ linha: "gympass", hoje: 0, doEvo: 0, ajuste: null })).toBe("sem-evo");
  });
});

// ════════════════════════════════════════════════════════════════════════
// Leva 2d (16/09/2026): a prévia é de QUAL mês? O diálogo de julho abriu com a
// prévia de setembro (1.009 recebíveis, R$ 136.276,77) sob o título de julho —
// registro 2026-09-16_0246. A barreira fica ANTES do botão de gravar.
// ════════════════════════════════════════════════════════════════════════
describe("a prévia é do mês que a tela mostra", () => {
  // A prévia de setembro/2026 de Rio das Pedras, como a resposta a traz (`month` 0-indexed).
  const setembro = { unitId: "rdp", year: 2026, month: 8 };

  it("mesmo mês e mesmo ano → é do mês", () => {
    expect(previaEhDoMes(setembro, 2026, 8)).toBe(true);
  });

  it("mês diferente → não é (o quase-erro: prévia de setembro sob o título de julho)", () => {
    expect(previaEhDoMes(setembro, 2026, 6)).toBe(false);
  });

  it("ano diferente, mesmo mês → não é", () => {
    expect(previaEhDoMes(setembro, 2025, 8)).toBe(false);
  });

  it("sem prévia (null ou undefined) → não é: sem prévia não há o que gravar", () => {
    expect(previaEhDoMes(null, 2026, 8)).toBe(false);
    expect(previaEhDoMes(undefined, 2026, 8)).toBe(false);
  });

  it("a chave da prévia leva unidade, ano E mês — quem escreve e quem lê usam a mesma", () => {
    expect(chaveDaPrevia("rdp", 2026, 8)).toBe("rdp:2026:8");
    expect(chaveDaPrevia("rdp", 2026, 6)).not.toBe(chaveDaPrevia("rdp", 2026, 8));
    expect(chaveDaPrevia("rdp", 2025, 8)).not.toBe(chaveDaPrevia("rdp", 2026, 8));
    expect(chaveDaPrevia("tai", 2026, 8)).not.toBe(chaveDaPrevia("rdp", 2026, 8));
    // a chave escrita com os campos da resposta é a chave lida com o período da tela
    expect(chaveDaPrevia(setembro.unitId, setembro.year, setembro.month)).toBe(chaveDaPrevia("rdp", 2026, 8));
  });
});
