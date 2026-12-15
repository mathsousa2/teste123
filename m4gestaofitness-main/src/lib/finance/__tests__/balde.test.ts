import { describe, expect, it } from "vitest";
import { baldeDaLinha, type SinaisDaLinha } from "../reconhecimento/balde";

const s = (p: Partial<SinaisDaLinha>): SinaisDaLinha => ({
  historico: p.historico ?? "PIX ENVIADO",
  complemento: p.complemento ?? "",
  rowId: p.rowId,
  tipoContraparte: p.tipoContraparte,
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A ORDEM É A DO `ordem.ts`, E ELA CUSTOU R$ 154.820,40 INVERTIDA.
//
// O PIX de R$ 66.193,32 com complemento «lepada» é ao mesmo tempo pagamento
// para empresa do grupo E parcela do FGI 2 Milhões. Medido: 4 linhas desse
// valor e 11 de R$ 20.189,48, todas iguais. Com `grupo` antes de
// `financiamento`, R$ 154.820,40 de serviço de dívida viram «transferência».
// ════════════════════════════════════════════════════════════════════════
describe("quando a linha é duas coisas ao mesmo tempo", () => {
  it("financiamento vence grupo — é serviço de dívida, não transferência", () => {
    const r = baldeDaLinha(s({
      historico: "PIX ENVIADO", complemento: "lepada",
      rowId: "principal", tipoContraparte: "grupo",
    }));
    expect(r.balde).toBe("financiamento");
    expect(r.porque).toContain("só os juros são despesa");
  });

  it("sem destino de financiamento, a mesma linha é grupo", () => {
    const r = baldeDaLinha(s({ complemento: "lepada", tipoContraparte: "grupo" }));
    expect(r.balde).toBe("grupo");
  });

  // 🔴 E o CONTAMAX vence TUDO: é a palavra do próprio banco, não um palpite
  //    sobre um nome. Se ele não viesse primeiro, uma varredura que casasse
  //    com um cadastro por valor entraria como despesa da operação.
  it("CONTAMAX vence até o financiamento", () => {
    const r = baldeDaLinha(s({
      historico: "APLICACAO CONTAMAX", rowId: "principal", tipoContraparte: "grupo",
    }));
    expect(r.balde).toBe("bolso");
    expect(r.porque).toContain("mudando de bolso");
  });
});

describe("o CONTAMAX, que é a palavra do banco", () => {
  it("acha no histórico ou no complemento, com ou sem caixa", () => {
    expect(baldeDaLinha(s({ historico: "APLICACAO CONTAMAX" })).balde).toBe("bolso");
    expect(baldeDaLinha(s({ historico: "RESGATE", complemento: "contamax" })).balde).toBe("bolso");
    expect(baldeDaLinha(s({ historico: "ContaMax automatica" })).balde).toBe("bolso");
  });

  it("não confunde com outra palavra", () => {
    expect(baldeDaLinha(s({ historico: "CONTA CORRENTE TARIFA" })).balde).toBe("operacao");
  });
});

describe("as duas linhas de financiamento do DRE", () => {
  // Desde 15/09/2026 são `principal` + `amortizacao_extra` (o caixa de financiamento); era `emprestimos` + `amortizacao_extra`.
  it.each(["principal", "amortizacao_extra"])("%s é financiamento", (row) => {
    expect(baldeDaLinha(s({ rowId: row })).balde).toBe("financiamento");
  });

  // ⚠️ Qualquer outra linha do DRE é operação — inclusive as que parecem
  //    financeiras. `juros_fin` é a linha de JUROS do financiamento, e juro é
  //    despesa financeira (entra no resultado), não caixa de dívida;
  //    `tarifas_bancarias` (era `juros`) é tarifa, e tarifa é despesa.
  it.each(["aluguel", "juros_fin", "tarifas_bancarias", "investimentos", "salarios"])("%s NÃO é financiamento", (row) => {
    expect(baldeDaLinha(s({ rowId: row })).balde).toBe("operacao");
  });
});

// ⚠️ «Nada disto» é uma RESPOSTA, não uma dúvida. Linha que o motor não
//    reconheceu é operação até prova em contrário: o dia a dia é o caso comum,
//    e jogá-la num balde de dúvida faria a ponte não fechar.
describe("o que sobra é operação, e isso é resposta", () => {
  it("linha que o motor não reconheceu cai na operação", () => {
    const r = baldeDaLinha(s({ historico: "PAGAMENTO DARF" }));
    expect(r.balde).toBe("operacao");
    expect(r.porque).toContain("dia a dia");
  });

  it("contraparte que não é do grupo não muda de balde", () => {
    expect(baldeDaLinha(s({ tipoContraparte: "fornecedor" })).balde).toBe("operacao");
    expect(baldeDaLinha(s({ tipoContraparte: "agregador" })).balde).toBe("operacao");
  });

  it("rowId vazio ou só espaço não vira financiamento por engano", () => {
    expect(baldeDaLinha(s({ rowId: "" })).balde).toBe("operacao");
    expect(baldeDaLinha(s({ rowId: "   " })).balde).toBe("operacao");
    expect(baldeDaLinha(s({ rowId: null })).balde).toBe("operacao");
  });
});
