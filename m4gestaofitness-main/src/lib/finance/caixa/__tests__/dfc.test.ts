import { describe, expect, it } from "vitest";
import { dfcDoMes, extratoAte, grupoDoDestino, type LinhaDeCaixa } from "../dfc";
import { retratoDoMes, type LinhaDoMes } from "../../retratoDoMes";
import { GRUPOS_DESPESA, calcMonth } from "../../schema";

const l = (p: Partial<LinhaDeCaixa> & { valor: number }): LinhaDeCaixa => ({
  data: p.data ?? "2026-09-10",
  valor: p.valor,
  entrou: p.entrou ?? false,
  balde: p.balde ?? "operacao",
  rowId: p.rowId ?? null,
  juros: p.juros,
});
const cent = (n: number) => Math.round(n * 100) / 100;

const base = (linhas: LinhaDeCaixa[], extra: Partial<Parameters<typeof dfcDoMes>[0]> = {}) =>
  dfcDoMes({
    linhas,
    entries: { vendas: 100_000, salarios: 30_000, deprec_equip: 5_000 },
    month: 8,
    salarios: "valor",
    aReceber: { mes: null, anterior: null },
    ...extra,
  });

// ════════════════════════════════════════════════════════════════════════
// 🔴 A NATUREZA DE CAIXA É O GRUPO DO DESTINO — e o destino pode ser linha,
//    grupo (despesa extra) ou custom row. Ninguém decide por `if (id)`.
// ════════════════════════════════════════════════════════════════════════
describe("grupoDoDestino", () => {
  it("linha do SCHEMA → o grupo dela; id de grupo → o próprio grupo", () => {
    expect(grupoDoDestino("vendas")?.id).toBe("rec");
    expect(grupoDoDestino("energia")?.id).toBe("ocup");
    expect(grupoDoDestino("pessoal")?.id).toBe("pessoal");
    expect(grupoDoDestino("principal")?.id).toBe("caixa");
  });

  it("custom row resolve pelo group_id dela; id desconhecido e vazio são «não sei» (null)", () => {
    const custom = [{ id: "cr-1", group_id: "mkt" }];
    expect(grupoDoDestino("cr-1", custom)?.id).toBe("mkt");
    expect(grupoDoDestino("cr-1")).toBeNull();
    expect(grupoDoDestino("nao-existe")).toBeNull();
    expect(grupoDoDestino(null)).toBeNull();
    expect(grupoDoDestino("  ")).toBeNull();
  });
});

describe("recebimentos e pagamentos por natureza", () => {
  const mes = [
    l({ valor: 50_000, entrou: true, rowId: "vendas" }),
    l({ valor: 20_000, entrou: true, rowId: "gympass" }),
    l({ valor: 1_000, entrou: false, rowId: "vendas" }),          // chargeback: contrária
    l({ valor: 8_000, rowId: "energia" }),                          // ocup
    l({ valor: 3_000, rowId: "agua" }),                             // ocup
    l({ valor: 12_000, rowId: "pessoal" }),                         // despesa extra: id de GRUPO
    l({ valor: 500, entrou: true, rowId: "rendimentos" }),          // entrada no financeiro
    l({ valor: 70, rowId: "tarifas_bancarias" }),
  ];

  it("uma linha por linha de receita (SCHEMA), estorno subtraído e contado", () => {
    const d = base(mes);
    const vendas = d.recebimentos.linhas.find((x) => x.id === "vendas")!;
    expect(vendas.valor).toBe(49_000);
    expect(vendas.n).toBe(2);
    expect(vendas.contrarias).toBe(1);
    expect(d.recebimentos.linhas.find((x) => x.id === "gympass")!.valor).toBe(20_000);
    // totalpass sem linha: null, não zero
    expect(d.recebimentos.linhas.find((x) => x.id === "totalpass")!.valor).toBeNull();
    expect(d.recebimentos.total).toBe(69_000);
  });

  it("uma linha por GRUPO de despesa, na ordem do SCHEMA; entrada no grupo reduz o grupo", () => {
    const d = base(mes);
    const ids = d.pagamentos.linhas.map((x) => x.id);
    // todos os grupos de despesa aparecem, na ordem, MENOS `da` (sem linha → some)
    expect(ids).toEqual(GRUPOS_DESPESA.filter((g) => g.id !== "da").map((g) => g.id));
    expect(d.pagamentos.linhas.find((x) => x.id === "ocup")!.valor).toBe(11_000);
    expect(d.pagamentos.linhas.find((x) => x.id === "pessoal")!.valor).toBe(12_000);
    const fin = d.pagamentos.linhas.find((x) => x.id === "financeiro")!;
    expect(fin.valor).toBe(cent(70 - 500));
    expect(fin.contrarias).toBe(1);
    // grupo sem linha: «em branco», null
    expect(d.pagamentos.linhas.find((x) => x.id === "mkt")!.valor).toBeNull();
    expect(d.pagamentos.total).toBe(cent(11_000 + 12_000 + 70 - 500));
    expect(d.operacional).toBe(cent(69_000 - 22_570));
  });

  it("D&A com linha do extrato aparece COM aviso — dinheiro com destino de depreciação está errado", () => {
    const d = base([l({ valor: 10, rowId: "deprec_equip" })]);
    const da = d.pagamentos.linhas.find((x) => x.id === "da")!;
    expect(da.valor).toBe(10);
    expect(da.aviso).toContain("não movimenta caixa");
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 LINHA SEM DESTINO ENTRA NO SALDO EM NATUREZA NENHUMA — e a tela diz.
// ════════════════════════════════════════════════════════════════════════
describe("sem destino", () => {
  it("entradas e saídas sem rowId viram as duas linhas «sem destino», dentro do operacional", () => {
    const d = base([
      l({ valor: 1_000, entrou: true }),
      l({ valor: 300 }),
      l({ valor: 200 }),
      l({ valor: 5_000, entrou: true, rowId: "vendas" }),
    ]);
    const e = d.recebimentos.linhas.find((x) => x.id === "__sem_destino_entradas")!;
    const s = d.pagamentos.linhas.find((x) => x.id === "__sem_destino_saidas")!;
    expect(e.valor).toBe(1_000);
    expect(e.semDestino).toBe(true);
    expect(s.valor).toBe(500);
    expect(s.n).toBe(2);
    expect(d.semDestino).toEqual({ n: 3, entradas: 1_000, saidas: 500, destinoDesconhecido: 0 });
    expect(d.total).toBe(4);
    expect(d.comDestino).toBe(1);
    expect(d.operacional).toBe(5_500);
  });

  it("sem nenhuma linha sem destino, as duas linhas não aparecem", () => {
    const d = base([l({ valor: 5_000, entrou: true, rowId: "vendas" })]);
    expect(d.recebimentos.linhas.some((x) => x.semDestino)).toBe(false);
    expect(d.pagamentos.linhas.some((x) => x.semDestino)).toBe(false);
  });

  it("rowId que ninguém reconhece é «sem destino» E conta como desconhecido — não some em silêncio", () => {
    const d = base([l({ valor: 100, rowId: "linha-que-nao-existe" }), l({ valor: 100, rowId: "caixa" })]);
    expect(d.semDestino.n).toBe(2);
    expect(d.semDestino.destinoDesconhecido).toBe(2);
    expect(d.comDestino).toBe(0);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 PARCELA TEM DUAS PARTES: os juros são despesa (financeiro), o resto abate
//    dívida (principal). Sem juros conhecidos, a parcela inteira é principal.
// ════════════════════════════════════════════════════════════════════════
describe("financiamento", () => {
  it("parcela com juros: juros em financeiro, parcela − juros em principal, e o cronograma contado", () => {
    const d = base([
      l({ valor: 13_831.16, balde: "financiamento", rowId: "principal", juros: 6_806.40 }),
      l({ valor: 13_831.16, balde: "financiamento", rowId: "principal" }), // o segundo débito: juros já contados
      l({ valor: 2_000, balde: "financiamento", rowId: "amortizacao_extra" }),
    ]);
    expect(d.pagamentos.linhas.find((x) => x.id === "financeiro")!.valor).toBe(6_806.40);
    expect(d.pagamentos.linhas.find((x) => x.id === "financeiro")!.n).toBe(1);
    expect(d.financiamento.principal.valor).toBe(cent(13_831.16 - 6_806.40 + 13_831.16));
    expect(d.financiamento.principal.n).toBe(2);
    expect(d.financiamento.principal.comCronograma).toBe(1);
    expect(d.financiamento.amortizacaoExtra.valor).toBe(2_000);
    expect(d.financiamento.total).toBe(cent(13_831.16 - 6_806.40 + 13_831.16 + 2_000));
    expect(d.jurosNaoCabem).toBe(false);
  });

  it("aportes entram, distribuição sai, na mesma linha do SCHEMA; empréstimo tomado é entrada em financiamento", () => {
    const d = base([
      l({ valor: 10_000, entrou: true, rowId: "aportes" }),
      l({ valor: 4_000, rowId: "aportes" }),
      l({ valor: 50_000, entrou: true, balde: "financiamento", rowId: "principal" }),
    ]);
    expect(d.financiamento.aportes).toEqual({ entradas: 10_000, saidas: 4_000, n: 2 });
    expect(d.financiamento.entradas).toEqual({ valor: 50_000, n: 1 });
    expect(d.financiamento.principal.valor).toBeNull();
    expect(d.financiamento.total).toBe(cent(4_000 - 10_000 - 50_000));
    expect(d.ponte.aportesLiq).toBe(6_000);
  });

  it("juros maiores que a parcela: principal no piso zero e a bandeira levantada", () => {
    const d = base([l({ valor: 5_000, balde: "financiamento", rowId: "principal", juros: 8_079.03 })]);
    expect(d.financiamento.principal.valor).toBe(0);
    expect(d.jurosNaoCabem).toBe(true);
    // a variação continua sendo a do extrato: saiu 5.000
    expect(d.variacao).toBe(-5_000);
  });

  // 🔴 O piso é no AGREGADO, como `retratoDoMes.amortizacao`. Piso por linha com bandeira agregada
  //    (a primeira versão) dava principal 19.000 aqui e 15.920,97 no retrato, `jurosNaoCabem`
  //    falso nos dois, e as faixas somavam R$ 3.079,03 a mais de saída do que a variação.
  it("parcela A com juros maiores que ela + parcela B normal: o principal é o do retrato e as faixas somam a variação", () => {
    const mes = [
      l({ valor: 5_000, balde: "financiamento", rowId: "principal", juros: 8_079.03 }),
      l({ valor: 20_000, balde: "financiamento", rowId: "principal", juros: 1_000 }),
    ];
    const d = base(mes);
    const r = retratoDoMes(mes.map<LinhaDoMes>((x) => ({ valor: x.valor, entrou: x.entrou, balde: x.balde, juros: x.juros })));
    expect(d.financiamento.principal.valor).toBe(cent(25_000 - 9_079.03));
    expect(d.financiamento.principal.valor).toBe(cent(r.amortizacao));
    expect(d.pagamentos.linhas.find((x) => x.id === "financeiro")!.valor).toBe(9_079.03);
    expect(d.jurosNaoCabem).toBe(false);
    expect(r.jurosNaoCabem).toBe(false);
    // as faixas somam a variação: −9.079,03 (financeiro) − 15.920,97 (principal) = −25.000
    expect(cent(d.operacional - (d.investimento.valor ?? 0) - d.financiamento.total + d.ponte.grupoLiq)).toBe(d.variacao);
    expect(d.variacao).toBe(-25_000);
    expect(d.caixaGerado).toBe(cent(-9_079.03 - 15_920.97));
  });

  it("quando os juros do mês passam das parcelas, a bandeira sobe e SÓ então as faixas deixam de somar a variação", () => {
    const d = base([
      l({ valor: 5_000, balde: "financiamento", rowId: "principal", juros: 8_079.03 }),
      l({ valor: 2_000, balde: "financiamento", rowId: "principal", juros: 1_000 }),
    ]);
    expect(d.jurosNaoCabem).toBe(true);
    expect(d.financiamento.principal.valor).toBe(0);
    expect(d.variacao).toBe(-7_000);
    // o piso engoliu 2.079,03: as faixas dizem −9.079,03, a variação −7.000 — e a tela avisa
    expect(cent(d.operacional - d.financiamento.total)).toBe(-9_079.03);
  });

  it("investimento: saída com destino `investimentos`; sem linha é null («em branco — não é zero»)", () => {
    expect(base([]).investimento).toEqual({ valor: null, n: 0 });
    const d = base([l({ valor: 9_000, rowId: "investimentos" }), l({ valor: 1_000, entrou: true, rowId: "investimentos" })]);
    expect(d.investimento).toEqual({ valor: 8_000, n: 2 });
    expect(d.ponte.capex).toBe(8_000);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 OS NEUTROS: a troca de bolso NÃO mexe no saldo; as empresas do grupo
//    MEXEM — o líquido delas entra na variação, nomeado.
// ════════════════════════════════════════════════════════════════════════
describe("bolso e grupo", () => {
  const mes = [
    l({ valor: 900, entrou: true, rowId: "vendas" }),
    l({ valor: 233_732.26, balde: "bolso" }),
    l({ valor: 216_267.92, entrou: true, balde: "bolso" }),
    l({ valor: 41_000, balde: "grupo" }),
    l({ valor: 30_000, entrou: true, balde: "grupo" }),
  ];

  it("ida e volta contadas; bolso fora de tudo; grupo líquido na variação", () => {
    const d = base(mes);
    expect(d.neutros.bolso).toEqual({ ida: 233_732.26, volta: 216_267.92, n: 2 });
    expect(d.neutros.grupo).toEqual({ ida: 41_000, volta: 30_000, n: 2, liquido: -11_000, comDestino: [] });
    expect(d.recebimentos.total).toBe(900);
    expect(d.pagamentos.total).toBe(0);
    expect(d.operacional).toBe(900);
    expect(d.variacao).toBe(cent(900 - 11_000));
    expect(d.ponte.grupoLiq).toBe(-11_000);
    // bolso e grupo contam como «com destino» na régua
    expect(d.comDestino).toBe(5);
  });

  // 🔴 Linha do grupo que veio com `rowId`: a DFC não arbitra (balde × destino é decisão do
  //    Gustavo), mas CONTA — Rio das Pedras, 24/08/2026, dois PIX de 49.862,81 para ACADEMIA
  //    ARICANDUVA cadastrados como `investimentos` deixavam o CAPEX «em branco» em silêncio.
  it("linha do grupo com destino dado fica no grupo E aparece nomeada em comDestino; o CAPEX continua em branco", () => {
    const d = base([
      l({ valor: 49_862.81, balde: "grupo", rowId: "investimentos" }),
      l({ valor: 49_862.81, balde: "grupo", rowId: "investimentos" }),
      l({ valor: 49_862.81, entrou: true, balde: "grupo", rowId: "investimentos" }),
      l({ valor: 500, balde: "grupo" }),
      l({ valor: 100, balde: "grupo", rowId: "cr-1" }),
    ], { customRows: [{ id: "cr-1", group_id: "mkt", name: "Feira do grupo" }] });
    expect(d.investimento).toEqual({ valor: null, n: 0 });
    expect(d.neutros.grupo.n).toBe(5);
    expect(d.neutros.grupo.comDestino).toEqual([
      { rowId: "investimentos", nome: "Investimentos (CAPEX)", n: 3, ida: 99_725.62, volta: 49_862.81 },
      { rowId: "cr-1", nome: "Feira do grupo", n: 1, ida: 100, volta: 0 },
    ]);
    expect(d.ponte.grupoLiq).toBe(cent(49_862.81 - 99_725.62 - 500 - 100));
  });
});

// ════════════════════════════════════════════════════════════════════════
// ⭐ A IDENTIDADE: a variação da DFC é o `caixa` do retrato — um só número no app.
// ════════════════════════════════════════════════════════════════════════
describe("a DFC e o retrato contam o mesmo caixa", () => {
  const mes: LinhaDeCaixa[] = [
    l({ valor: 537_241.02, entrou: true, rowId: "vendas" }),
    l({ valor: 120_000, entrou: true, rowId: "gympass" }),
    l({ valor: 2_300, entrou: true }),                                      // sem destino
    l({ valor: 200_000, rowId: "pessoal" }),
    l({ valor: 48_000, rowId: "aluguel" }),
    l({ valor: 31_980, rowId: "das" }),
    l({ valor: 7_500 }),                                                    // sem destino
    l({ valor: 159_213.58, balde: "financiamento", rowId: "principal", juros: 72_650.19 }),
    l({ valor: 3_000, balde: "financiamento", rowId: "amortizacao_extra" }),
    l({ valor: 9_000, rowId: "investimentos" }),
    l({ valor: 10_000, entrou: true, rowId: "aportes" }),
    l({ valor: 233_732.26, balde: "bolso" }),
    l({ valor: 216_267.92, entrou: true, balde: "bolso" }),
    l({ valor: 41_000, balde: "grupo" }),
    l({ valor: 12_500, entrou: true, balde: "grupo" }),
  ];

  it("variação = operacional − investimento − financiamento + grupo líquido = retrato.caixa", () => {
    const d = base(mes);
    const r = retratoDoMes(mes.map<LinhaDoMes>((x) => ({ valor: x.valor, entrou: x.entrou, balde: x.balde, juros: x.juros })));
    expect(d.variacao).toBe(cent(r.caixa));
    expect(cent(d.operacional - (d.investimento.valor ?? 0) - d.financiamento.total + d.ponte.grupoLiq)).toBe(d.variacao);
    expect(d.ponte.variacaoCalculada).toBe(d.variacao);
    // e o operacional da DFC é o `rendeu` do retrato (operação menos juros), sem o grupo e sem o principal
    expect(d.operacional).toBe(cent(r.operacional - r.juros + 9_000 - 10_000));
  });

  it("caixa gerado = operacional − CAPEX − principal (antes de aportes) — UMA definição", () => {
    const d = base(mes);
    expect(d.caixaGerado).toBe(cent(d.operacional - 9_000 - (159_213.58 - 72_650.19)));
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A RESERVA TEM TRÊS ESTADOS, como a linha Salários.
// ════════════════════════════════════════════════════════════════════════
describe("reserva de 13º e férias", () => {
  it("com salários: 1/12 do 13º + 1/12 das férias com o terço", () => {
    const d = base([], { entries: { salarios: 69_814.20 }, salarios: "valor" });
    expect(d.reserva).toBe(cent(69_814.20 / 12 + (69_814.20 * 4 / 3) / 12));
  });
  it("«não tem» salários é reserva zero; em branco é «não medida» (null)", () => {
    expect(base([], { entries: {}, salarios: "nao_tem" }).reserva).toBe(0);
    expect(base([], { entries: {}, salarios: "em_branco" }).reserva).toBeNull();
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 A PONTE NÃO FECHA POR CONSTRUÇÃO — e sem os dois Δ ela não calcula.
// ════════════════════════════════════════════════════════════════════════
describe("a ponte", () => {
  const entries = { vendas: 100_000, salarios: 30_000, deprec_equip: 5_000, tarifas_bancarias: 70 };
  const mes = [l({ valor: 90_000, entrou: true, rowId: "vendas" }), l({ valor: 30_000, rowId: "salarios" })];

  it("resultado e D&A vêm de calcMonth — a mesma leitura de Lançamentos", () => {
    const d = base(mes, { entries });
    const s = calcMonth(entries, 8);
    expect(d.ponte.resultado).toBe(cent(s.resultado));
    expect(d.ponte.da).toBe(5_000);
    expect(d.resumo.resultado).toBe(s.resultado);
  });

  it("Δ a receber = a receber do mês − do anterior; qualquer null é «não medido»", () => {
    expect(base(mes, { aReceber: { mes: 22_874.10, anterior: 10_000 } }).ponte.aReceber.delta).toBe(12_874.10);
    expect(base(mes, { aReceber: { mes: 22_874.10, anterior: null } }).ponte.aReceber.delta).toBeNull();
    expect(base(mes, { aReceber: { mes: null, anterior: 10_000 } }).ponte.aReceber.delta).toBeNull();
  });

  it("Δ a pagar não existe ainda: «caixa operacional pela DRE» e a diferença ficam null mesmo com Δ a receber", () => {
    const d = base(mes, { entries, aReceber: { mes: 22_874.10, anterior: 10_000 } });
    expect(d.ponte.aPagar).toBeNull();
    expect(d.ponte.operacionalPelaDre).toBeNull();
    expect(d.ponte.diferenca).toBeNull();
    // o lado do extrato existe sempre
    expect(d.ponte.operacionalPeloExtrato).toBe(60_000);
  });

  it("os pedaços da variação estão nomeados: capex, principal, extra, aportes, entradas, grupo", () => {
    const d = base([
      l({ valor: 9_000, rowId: "investimentos" }),
      l({ valor: 10_000, balde: "financiamento", rowId: "principal", juros: 4_000 }),
      l({ valor: 1_000, balde: "financiamento", rowId: "amortizacao_extra" }),
      l({ valor: 2_000, rowId: "aportes" }),
      l({ valor: 500, balde: "grupo" }),
    ]);
    expect(d.ponte.capex).toBe(9_000);
    expect(d.ponte.principal).toBe(6_000);
    expect(d.ponte.principalComCronograma).toBe(true);
    expect(base([l({ valor: 10_000, balde: "financiamento", rowId: "principal" })]).ponte.principalComCronograma).toBe(false);
    expect(d.ponte.amortizacaoExtra).toBe(1_000);
    expect(d.ponte.aportesLiq).toBe(-2_000);
    expect(d.ponte.financiamentoEntradas).toBe(0);
    expect(d.ponte.grupoLiq).toBe(-500);
    expect(d.ponte.variacaoCalculada).toBe(cent(-4_000 - 9_000 - 6_000 - 1_000 - 2_000 - 500));
  });
});

describe("extratoAte", () => {
  it("a última data das linhas; null sem linha", () => {
    expect(extratoAte([])).toBeNull();
    expect(extratoAte([l({ valor: 1, data: "2026-09-03" }), l({ valor: 1, data: "2026-09-14" }), l({ valor: 1, data: "2026-09-09" })])).toBe("2026-09-14");
  });
});
