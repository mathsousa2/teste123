import { describe, expect, it } from "vitest";
import { REGRAS, lerHistorico, porqueDoHistorico } from "../reconhecimento/fonteHistorico";
import { SCHEMA } from "../schema";

const saida = (historico: string) => ({ historico, entrou: false });
const entrada = (historico: string) => ({ historico, entrou: true });

// ════════════════════════════════════════════════════════════════════════
// 🔴 O QUE O BANCO DIZ, E O QUE ELE NÃO DIZ.
//
// Medido em 09/09/2026 sobre 5.931 linhas de Rio das Pedras: 3.574 delas —
// 60% do extrato — só contam o MEIO. `PIX ENVIADO` são 2.091 linhas e não
// identificam destino nenhum. Uma fonte que tirasse linha do DRE daí estaria
// adivinhando, e sairia como PROVA, que é o pior lugar para um palpite.
// ════════════════════════════════════════════════════════════════════════
describe("o banco quase sempre diz só COMO o dinheiro andou", () => {
  it.each([
    "PIX ENVIADO", "PIX RECEBIDO", "PIX AGENDADO", "TED RECEBIDA",
    "PAGAMENTO DE BOLETO OUTROS BANCOS", "PIX DEVOLVIDO",
  ])("%s não identifica linha do DRE", (h) => {
    expect(lerHistorico(saida(h)).situacao).toBe("nada");
    expect(porqueDoHistorico(lerHistorico(saida(h)))).toBe(null);
  });
});

describe("o que ele identifica, e é prova", () => {
  // ⭐ O maior pedaço: 1.265 linhas e R$ 2.591.160,41 de receita de cartão.
  it.each(["PAGAMENTO CARTAO DE CREDITO", "PAGAMENTO CARTAO DE DEBITO"])(
    "%s é receita de vendas",
    (h) => {
      const l = lerHistorico(entrada(h));
      expect(l.situacao === "casou" && l.rowId).toBe("vendas");
      expect(l.situacao === "casou" && l.forca).toBe("prova");
    },
  );

  // ⚠️ Até 15/09/2026 a linha chamava-se `juros` e o NOME dela já era «Tarifas
  //    bancárias» — o id enganava. Na DRE por natureza o id diz o que a linha é
  //    (`tarifas_bancarias`, grupo `financeiro`); o nome continua conferido no SCHEMA.
  it("tarifa vai para a linha de tarifas, cujo id é `tarifas_bancarias`", () => {
    const l = lerHistorico(saida("TARIFA AVULSA ENVIO PIX"));
    expect(l.situacao === "casou" && l.rowId).toBe("tarifas_bancarias");
    const nome = SCHEMA.flatMap((g) => g.rows).find((r) => r.id === "tarifas_bancarias")?.name;
    expect(nome).toBe("Tarifas bancárias");
  });

  it.each([
    ["CONTA DE AGUA E ESGOTO EM CANAIS", "agua"],
    ["PAGAMENTO CONTA LUZ EM CANAIS", "energia"],
    ["DEBITO AUT. CTA ENERGIA ELETRICA", "energia"],
    ["PGTO CONTA DE TELEFONE EM CANAIS", "telefone"],
    ["PAGAMENTO CONTA CELULAR EM CANAIS", "telefone"],
    // ⚠️ Era `imposto` até 15/09/2026. O DARF de jun/2026 era o INSS patronal
    //    (medido, 09/09): a linha `darf` saiu do DRE e o DARF aponta para `inss`.
    ["PAGAMENTO DARF EM CANAIS", "inss"],
    // Era `emprestimos`: a parcela inteira aponta para a linha do cadastro
    // (`principal`, D1/D25); juros × amortização é o motor quem desdobra.
    ["PREST. EMPREST/FINANC. C/ GARANTIA", "principal"],
  ])("%s → %s", (h, row) => {
    const l = lerHistorico(saida(h));
    expect(l.situacao).toBe("casou");
    expect(l.situacao === "casou" ? l.rowId : null).toBe(row);
  });

  it("a pontuação do banco não atrapalha", () => {
    // «PREST. EMPREST/FINANC.» tem ponto e barra; a normalização os come.
    expect(lerHistorico(saida("PREST. EMPREST/FINANC. C/ GARANTIA")).situacao).toBe("casou");
  });
});

// ⚠️ D10 (15/09/2026): o DAS do Simples é a dedução `das`. As duas regras
//    entraram por decisão do Gustavo com `medido: 0` — «regra nova, não medida»
//    —, então os textos abaixo são SINTÉTICOS, não linhas medidas do extrato.
//    E «das» é pedaço de «todas», «liquidadas», «agendadas»: casa só como
//    palavra inteira, senão a dedução engoliria meio extrato.
describe("o DAS — a regra que entrou sem medida", () => {
  it.each(["DAS", "DAS SIMPLES NACIONAL", "SIMPLES NACIONAL"])("%s → das", (h) => {
    const l = lerHistorico(saida(h));
    expect(l.situacao === "casou" ? l.rowId : null).toBe("das");
    expect(l.situacao === "casou" && l.forca).toBe("prova");
  });

  it.each(["TODAS", "LIQUIDADAS", "AGENDADAS"])("«das» dentro de %s não é o DAS", (h) => {
    expect(lerHistorico(saida(h)).situacao).toBe("nada");
  });
});

// ⚠️ Direção contrária é FATO, não ruído: uma tarifa que ENTRA é estorno de
//    tarifa, e mandar isso para «Tarifas bancárias» soma despesa onde houve
//    devolução. Medido: existem 3 «ESTORNO MENSALIDADE PACOTE SERVICO».
describe("direção contrária é estorno, e a fonte diz isso", () => {
  it("tarifa que ENTRA não vira despesa", () => {
    const l = lerHistorico(entrada("TARIFA MENSALIDADE PACOTE SERVICOS"));
    expect(l.situacao).toBe("invertido");
    expect(porqueDoHistorico(l)).toContain("parece estorno");
  });

  it("cartão que SAI não vira receita", () => {
    expect(lerHistorico(saida("PAGAMENTO CARTAO DE CREDITO")).situacao).toBe("invertido");
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 OS ARAMES DA LISTA.
// ════════════════════════════════════════════════════════════════════════
describe("a lista congelada", () => {
  it("toda regra aponta para uma linha que existe no DRE", () => {
    const linhas = new Set(SCHEMA.flatMap((g) => g.rows.map((r) => r.id)));
    const orfas = REGRAS.filter((r) => !linhas.has(r.rowId)).map((r) => r.contem);
    expect(orfas).toEqual([]);
  });

  // ⚠️ Regra sem medição é palpite com aparência de dado (§1: número de aceite
  //    não se arredonda). Toda regra traz quantas linhas ela pegava — e a ÚNICA
  //    exceção são as duas do DAS (D10, 15/09/2026), que entraram com `medido: 0`
  //    e a marca «regra nova, não medida». O arame continua armado: a lista das
  //    que não têm número é EXATAMENTE essa; qualquer outra sem número quebra aqui.
  it("toda regra traz o número que ela pegava quando foi escrita — salvo as duas do DAS", () => {
    const semMedida = REGRAS.filter((r) => !(r.medido > 0));
    expect(semMedida.map((r) => r.contem)).toEqual(["das", "simples nacional"]);
    expect(semMedida.every((r) => r.rowId === "das" && r.medido === 0)).toBe(true);
  });

  // Eram dez até 15/09/2026; as duas do DAS entraram com zero. A soma medida não
  // muda: as contagens são de 09/09, e trocar o id de destino não troca a contagem.
  it("são doze regras, e somam 1.839 linhas medidas", () => {
    expect(REGRAS).toHaveLength(12);
    expect(REGRAS.reduce((s, r) => s + r.medido, 0)).toBe(1839);
  });

  // 🔴 O que ficou de fora, e por quê — congelado para ninguém «completar» a
  //    lista sem a segunda leitura que o §2.2 pede.
  it.each([
    "PAGAMENTO DE TRIBUTO PMSP",
    "DEBITO AUTOM MENSALIDADE TV A CABO",
  ])("%s continua fora: o banco não diz qual linha é", (h) => {
    expect(lerHistorico(saida(h)).situacao).toBe("nada");
  });
});
