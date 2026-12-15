import { describe, expect, it } from "vitest";
import { arbitrar, FONTES, FORCA_DA_FONTE, PARES_MEDIDOS, posicaoDe, type Leitura } from "../reconhecimento/ordem";

const casou = (fonte: (typeof FONTES)[number], rowId = "x"): Leitura =>
  ({ fonte, situacao: "casou", rowId });
const naoSei = (fonte: (typeof FONTES)[number]): Leitura => ({ fonte, situacao: "nao-sei" });
const nada = (fonte: (typeof FONTES)[number]): Leitura => ({ fonte, situacao: "nada" });

describe("a ordem congelada", () => {
  // 🔴 ARAME DE TROPEÇO. Mexer nesta lista — em qualquer sentido — quebra aqui.
  //    A ordem é a regra: a inversão de dois pares dela já custou dinheiro medido.
  it("a lista inteira, congelada", () => {
    expect(FONTES).toEqual([
      "pessoa", "cadastro", "cronograma", "contrato",
      "contraparte", "historico", "lote", "par",
    ]);
  });

  it.each(PARES_MEDIDOS)(
    "«$antes» vem antes de «$depois» — $motivo (R$ $custo)",
    ({ antes, depois }) => {
      expect(posicaoDe(antes)).toBeLessThan(posicaoDe(depois));
    },
  );

  it("toda fonte tem força declarada — nenhuma cai num padrão", () => {
    for (const f of FONTES) expect(FORCA_DA_FONTE[f]).toMatch(/^(prova|pista)$/);
  });
});

describe("arbitrar", () => {
  it("a fonte de posição menor ganha, mesmo que outra tenha casado depois", () => {
    const r = arbitrar([casou("contraparte"), casou("cronograma")]);
    expect(r.vencedora?.fonte).toBe("cronograma");
  });

  // ⭐ O caso real: o PIX de R$ 66.193,32 para a «lepada» é as duas coisas.
  //    (A parcela aponta para `principal` desde 15/09/2026; era `emprestimos`.)
  it("o caso da lepada: cronograma ganha da contraparte", () => {
    const r = arbitrar([
      { fonte: "contraparte", situacao: "casou", rowId: null, porque: "CNPJ da lepada" },
      { fonte: "cronograma", situacao: "casou", rowId: "principal", porque: "FGI 2 Milhões" },
    ]);
    expect(r.vencedora?.rowId).toBe("principal");
    expect(r.outras.map((o) => o.fonte)).toContain("contraparte");
  });

  // 🔴 As perdedoras são a SEGUNDA LEITURA, não lixo.
  it("as perdedoras são guardadas; as que não acharam nada, não", () => {
    const r = arbitrar([casou("cadastro"), casou("contraparte"), nada("lote")]);
    expect(r.outras.map((o) => o.fonte)).toEqual(["contraparte"]);
  });

  it("sem nenhuma que casou, não há vencedora nem força", () => {
    const r = arbitrar([nada("cadastro"), nada("par")]);
    expect(r.vencedora).toBeNull();
    expect(r.forca).toBeNull();
    expect(r.confirmavelEmLote).toBe(false);
  });
});

describe("degraus mudos — «não sei» não pode virar «não tem»", () => {
  it("prova sem degrau mudo é confirmável em lote", () => {
    const r = arbitrar([nada("pessoa"), nada("cadastro"), casou("contraparte")]);
    expect(r.forca).toBe("prova");
    expect(r.confirmavelEmLote).toBe(true);
    expect(r.degrausMudos).toEqual([]);
  });

  // 🔴 O invariante. Se `cadastro` CALOU (a consulta falhou), a decisão caiu em
  //    `contraparte` por acidente — e não pode ser confirmada em lote.
  it("uma fonte SUPERIOR que calou rebaixa a prova para pista e tira do lote", () => {
    const r = arbitrar([naoSei("cadastro"), casou("contraparte")]);
    expect(r.forca).toBe("pista");
    expect(r.confirmavelEmLote).toBe(false);
    expect(r.degrausMudos).toEqual(["cadastro"]);
  });

  it("fonte INFERIOR que calou não rebaixa nada — ela não decidiria mesmo", () => {
    const r = arbitrar([casou("cadastro"), naoSei("par")]);
    expect(r.forca).toBe("pista"); // cadastro já é pista por natureza
    expect(r.degrausMudos).toEqual([]);
  });

  it("sem vencedora, todo mundo que calou aparece", () => {
    const r = arbitrar([naoSei("pessoa"), naoSei("cronograma"), nada("par")]);
    expect(r.degrausMudos).toEqual(["pessoa", "cronograma"]);
  });

  // ⚠️ Pista continua pista, com ou sem degrau mudo — nunca vira lote.
  it("pista nunca é confirmável em lote", () => {
    expect(arbitrar([casou("lote")]).confirmavelEmLote).toBe(false);
    expect(arbitrar([casou("cadastro")]).confirmavelEmLote).toBe(false);
  });

  it("«varios» não é «casou»: não elege ninguém", () => {
    const r = arbitrar([{ fonte: "cadastro", situacao: "varios" }, casou("historico")]);
    expect(r.vencedora?.fonte).toBe("historico");
  });
});
