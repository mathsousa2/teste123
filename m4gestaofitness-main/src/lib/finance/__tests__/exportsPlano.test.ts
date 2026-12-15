// OS DOIS DOCUMENTOS, e a fronteira entre eles.
//
// A ORDEM PARA O BANCO é execução: a suíte cobra ASSERÇÃO NEGATIVA — nenhuma
// palavra de estudo (desconto, economia, critério, projeção) e nenhum valor em
// reais podem vazar para um papel que vai ao gerente.
//
// O PLANO é o documento do sócio/investidor: precisa conter a capitalização, a
// escada de liberação de caixa e a linha de economia líquida.
import { describe, it, expect } from "vitest";
import { montarOrdemBanco, textoOrdem, nomeArquivoOrdem } from "../ordemBancoTexto";
import { RODAPE_ORDEM, TITULO_ORDEM } from "../ordemBancoPdf";
import { planoInvestidor, RESSALVAS_PLANO, PONTEIRO_ANEXO_C } from "../planoInvestidorTexto";
import { resumoQuitacao, type SimMes } from "../amortizacaoSim";
import { baseSim, comSim } from "./fixtures/quitacao";

const compra = (contratoId: string, label: string, nro: number, vencimento: string) => ({
  contratoId,
  label,
  nro,
  prazoMeses: 48,
  vencimento,
  custo: 12_345.67,
  valorParcela: 13_000,
  desconto: 654.33,
});

const mesDoPlano: SimMes = {
  year: 2026,
  month: 7,
  key: "2026-7",
  parcelas: 100_000,
  amortizacao: 80_000,
  saldoDevedor: 4_000_000,
  compras: [
    compra("a", "CDC Life Fitness", 30, "2028-01-15"),
    compra("a", "CDC Life Fitness", 31, "2028-02-15"),
    compra("b", "FGI 2 Milhoes", 12, "2029-06-10"),
  ],
  sobra: 0,
  orcamento: 80_000,
  aporte: 0,
  quitados: [],
  capitalizacao: 0,
};

const contratos = [
  {
    id: "a",
    label: "CDC Life Fitness",
    titular: "Rio das Pedras Academia Ltda",
    titular_cnpj: "12.345.678/0001-90",
    banco: "Santander",
    agencia: "1234",
    conta_debito: "13000456-7",
    nro_contrato: "0123-456789",
  },
  {
    id: "b",
    label: "FGI 2 Milhoes",
    titular: "Rio das Pedras Academia Ltda",
    titular_cnpj: "12.345.678/0001-90",
    banco: "Santander",
    agencia: "1234",
    conta_debito: "13000456-7",
    nro_contrato: "0999-111222",
  },
];

const paginas = montarOrdemBanco({
  mes: mesDoPlano,
  contratos,
  emissao: "2026-08-17",
  pagamento: "2026-08-20",
});

describe("ordem para o banco — o que NÃO pode aparecer", () => {
  const textos = paginas.map(textoOrdem);

  it("nenhuma palavra de estudo entra no papel que vai ao gerente", () => {
    for (const t of textos) {
      for (const palavra of [
        "desconto",
        "economia",
        "critério",
        "criterio",
        "projeção",
        "projecao",
        "amortizaç",
      ]) {
        expect(t.toLowerCase()).not.toContain(palavra);
      }
    }
  });

  it("nenhum valor em reais é impresso — quem apura é quem cobra", () => {
    for (const t of textos) {
      expect(t).not.toMatch(/R\$/);
      expect(t).not.toMatch(/\d{1,3}(\.\d{3})*,\d{2}/);
    }
  });

  it("o rodapé próprio não é o aviso de projeção do plano", () => {
    expect(RODAPE_ORDEM.toLowerCase()).not.toContain("projeção");
    expect(TITULO_ORDEM).toBe("Ordem de liquidação antecipada parcial");
  });
});

describe("ordem para o banco — o que TEM de aparecer", () => {
  it("uma página por contrato, cada uma se sustentando sozinha", () => {
    expect(paginas).toHaveLength(2);
    for (const p of paginas) {
      expect(p.identificacao.length).toBeGreaterThan(0);
      expect(p.emissao).toBe("17/08/2026");
      expect(p.pagamento).toBe("20/08/2026");
      expect(p.protocolo).toBeTruthy();
    }
  });

  it("a identificação do contrato vai no cabeçalho de cada página", () => {
    const t = textoOrdem(paginas[0]);
    expect(t).toContain("Titular: Rio das Pedras Academia Ltda");
    expect(t).toContain("CNPJ: 12.345.678/0001-90");
    expect(t).toContain("Banco: Santander");
    expect(t).toContain("Agência: 1234");
    expect(t).toContain("Conta de débito: 13000456-7");
    expect(t).toContain("Contrato nº: 0123-456789");
  });

  it("o pedido é de apuração NA DATA do efetivo pagamento, por parcela", () => {
    const t = textoOrdem(paginas[0]);
    expect(t).toContain(
      "apure o valor devido de cada parcela relacionada na data do efetivo pagamento",
    );
    expect(t).toContain("por parcela, e não por valor");
  });

  it("a tabela tem parcela e vencimento, e nada além disso", () => {
    expect(paginas[0].parcelas).toEqual([
      { parcela: "30 de 48", vencimento: "15/01/2028" },
      { parcela: "31 de 48", vencimento: "15/02/2028" },
    ]);
    expect(Object.keys(paginas[0].parcelas[0])).toEqual(["parcela", "vencimento"]);
  });

  it("o nome do arquivo identifica a unidade", () => {
    expect(nomeArquivoOrdem("Rio das Pedras")).toMatch(
      /^M4_Ordem_Banco_Rio_das_Pedras_\d{4}-\d{2}-\d{2}\.pdf$/,
    );
  });
});

describe("plano para sócio e investidor", () => {
  const resumo = resumoQuitacao({ base: baseSim, com: comSim, aporteMensal: 80_000 });
  const doc = planoInvestidor({
    ...resumo,
    capitalizacaoNaoCorrigida: -12_345.67,
    economiaLiquida: resumo.jurosEvitados - 12_345.67,
    vantagemVPNoMesBase: 25_488.02,
    notaCapitalizacao: "Em valor presente de agosto de 2026, receber o principal antes vale mais.",
  });

  it("a primeira dobra é a resposta: quando acaba, em vez de quando", () => {
    expect(doc.resposta.manchete).toBe("A dívida acaba em Julho de 2028");
    expect(doc.resposta.apoio).toBe("Em vez de Maio de 2030 — 22 meses antes.");
  });

  it("o que custa diz que aporte é distribuição adiada, não despesa", () => {
    expect(doc.custa.linhas.map((l) => l.rotulo)).toEqual([
      "Aporte mensal",
      "Aporte total no período (24 meses)",
    ]);
    expect(doc.custa.nota).toContain("distribuição adiada");
    expect(doc.custa.nota).not.toContain("despesa do negócio");
  });

  it("o que volta traz a capitalização e a economia líquida", () => {
    const rotulos = doc.volta.linhas.map((l) => l.rotulo);
    expect(rotulos).toContain("Juros evitados");
    expect(rotulos).toContain("Capitalização não corrigida");
    expect(rotulos).toContain("Economia líquida");
    expect(rotulos).toContain("Retorno sobre o aporte no período");
    const liquida = doc.volta.linhas.find((l) => l.rotulo === "Economia líquida");
    expect(liquida?.destaque).toBe(true);
    expect(doc.volta.nota).toContain("agosto de 2026");
  });

  it("a escada de liberação de caixa vem inteira, em degraus com data", () => {
    expect(doc.escada.degraus.map((d) => [d.mes, d.label])).toEqual([
      ["Janeiro de 2027", "CDC Life Fitness"],
      ["Setembro de 2027", "CDC X4"],
      ["Julho de 2028", "FGI 2 Milhoes"],
    ]);
    expect(doc.escada.degraus.at(-1)?.ultimo).toBe(true);
    expect(doc.escada.degraus.at(-1)?.acumulado).toContain("65.300,75");
  });

  it("as ressalvas dizem projeção, aporte não contratado, TR premissa e recálculo do banco", () => {
    const t = doc.ressalvas.join(" ").toLowerCase();
    expect(t).toContain("projeção");
    expect(t).toContain("não está contratado");
    expect(t).toContain("zero de 2017 a 2021");
    expect(t).toContain("recalcula");
    expect(doc.ressalvas).toEqual(RESSALVAS_PLANO);
  });

  it("parte de cada sócio não entra: hoje sairia errada", () => {
    const tudo = JSON.stringify(doc).toLowerCase();
    expect(tudo).not.toContain("sócio ");
    expect(tudo).not.toContain("cota");
  });
});

describe("ordem para o banco — solicitante e anexo C", () => {
  it("a ordem tem bloco de solicitante em branco, antes do protocolo do banco", () => {
    const t = textoOrdem(paginas[0]);
    expect(paginas[0].solicitante).toBe("Solicitante");
    expect(paginas[0].camposSolicitante).toEqual([
      "Nome",
      "Cargo / qualificação",
      "Data",
      "Assinatura",
    ]);
    expect(t.indexOf("Solicitante")).toBeLessThan(t.indexOf("Protocolo"));
    // Em branco mesmo: nenhum nome ou cargo é deduzido do perfil logado.
    expect(t).not.toMatch(/Nome: /);
    expect(t).not.toMatch(/Assinatura: /);
  });

  it("o anexo C não entra no PDF: o ponteiro manda para a planilha", () => {
    expect(PONTEIRO_ANEXO_C).toContain("Excel");
    expect(PONTEIRO_ANEXO_C).toContain("Matriz");
  });
});
