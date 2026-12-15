// @vitest-environment jsdom
//
// As peças da aba «Caixa» (leva 3): o bloco da DFC, os neutros, a ponte e a régua. Olha o HTML
// que a pessoa vê — em especial os estados «em branco», «sem destino», «não medido» e «não dá
// para conferir», que são onde o §3 costuma escorregar.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BlocoCaixaView } from "../BlocoCaixa";
import { Neutros } from "../Neutros";
import { PonteCaixa } from "../PonteCaixa";
import { ddmm } from "../formato";
import { ReguaCaixa } from "../ReguaCaixa";
import { dfcDoMes } from "@/lib/finance/caixa/dfc";
import { conferirMes, type PontasDoMes } from "@/lib/finance/pontasDoMes";

afterEach(cleanup);

const semNbsp = (t: string) => t.replace(/\u00a0/g, " ");

describe("BlocoCaixaView", () => {
  it("linha com número, linha em branco («—», bolinha em warning) e linha sem destino; total do bloco", () => {
    render(
      <BlocoCaixaView
        id="pag" nome="Pagamentos" sinal={-1}
        linhas={[
          { id: "ocup", nome: "Ocupação e estrutura", valor: 11_000, conciliado: "2 linhas do extrato" },
          { id: "mkt", nome: "Marketing", valor: null },
          { id: "__sem", nome: "Saídas sem destino", valor: 500, semDestino: true },
        ]}
        total={11_500}
        temNumero
      />,
    );
    expect(screen.getByText("(–) Pagamentos")).toBeTruthy();
    expect(screen.getByText("11.000,00")).toBeTruthy();
    expect(screen.getByText("2 linhas do extrato")).toBeTruthy();
    // tudo aqui vem do extrato: nenhum chip «banco» repetido em cada linha
    expect(screen.queryByText("banco")).toBeNull();
    expect(screen.getByText("em branco")).toBeTruthy();
    expect(screen.getByText("1 em branco — o total é piso")).toBeTruthy();
    expect(screen.getByText("sem destino")).toBeTruthy();
    expect(screen.getByText("com linhas sem destino")).toBeTruthy();
    expect(screen.getByText("11.500,00")).toBeTruthy();
    const mkt = screen.getByTestId("linha-caixa-mkt");
    expect(mkt.querySelector("[data-estado='em_branco']")).toBeTruthy();
    expect(mkt.textContent).toContain("—");
  });

  it("bloco sem número nenhum imprime «—» no total — em branco não é zero — e fecha/abre no clique", () => {
    render(<BlocoCaixaView id="inv" nome="Investimento" sinal={-1} linhas={[{ id: "investimentos", nome: "Investimentos (CAPEX)", valor: null }]} total={0} temNumero={false} />);
    expect(screen.getByTitle("em branco não é zero").textContent).toBe("—");
    expect(screen.getByText("Investimentos (CAPEX)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByText("Investimentos (CAPEX)")).toBeNull();
  });

  it("linha «entra» num bloco de saída pinta em positive e marca «entra»; cronograma mostra o cadeado e o chip «cronograma»", () => {
    render(
      <BlocoCaixaView
        id="fin" nome="Financiamento" sinal={-1}
        linhas={[
          { id: "aportes", nome: "Aportes", valor: 10_000, entra: true },
          { id: "principal", nome: "Amortização de principal", valor: 3_214.86, origem: "cronograma", cronograma: true },
        ]}
        total={-6_785.14}
        temNumero
      />,
    );
    expect(screen.getByText("entra")).toBeTruthy();
    expect(screen.getByText("10.000,00").className).toContain("text-positive");
    expect(screen.getByLabelText("o extrato confirma o cronograma")).toBeTruthy();
    expect(screen.getByText("cronograma")).toBeTruthy();
    // 🔴 o líquido do bloco ENTROU (aporte maior que o principal): o cabeçalho diz «(+)» e pinta em
    //    positive — «(–) Financiamento 6.785,14» era o sinal invertido
    expect(screen.getByText("(+) Financiamento")).toBeTruthy();
    expect(screen.getByText("entrou mais do que saiu")).toBeTruthy();
    expect(screen.getByText("6.785,14").className).toContain("text-positive");
  });

  it("bloco de saída com líquido de saída continua «(–)» e em foreground", () => {
    render(<BlocoCaixaView id="fin" nome="Financiamento" sinal={-1} linhas={[{ id: "principal", nome: "Principal", valor: 3_000 }]} total={3_000} temNumero />);
    expect(screen.getByText("(–) Financiamento")).toBeTruthy();
    expect(screen.queryByText("entrou mais do que saiu")).toBeNull();
    expect(screen.getAllByText("3.000,00")[0].className).not.toContain("text-positive");
  });
});

describe("Neutros", () => {
  const base = { bolso: { ida: 233_732.26, volta: 216_267.92, n: 21 }, grupo: { ida: 0, volta: 0, n: 0, liquido: 0, comDestino: [] } };

  it("ContaMax com ida, volta e contagem; grupo sem linha diz que não há; cabeçalho «neutro»", () => {
    render(<Neutros neutros={base} />);
    expect(screen.getByText("ida 233.732,26")).toBeTruthy();
    expect(screen.getByText("volta 216.267,92")).toBeTruthy();
    expect(screen.getByText(/21 linhas · o caixa não muda/)).toBeTruthy();
    expect(screen.getByText("nenhuma linha com contraparte do grupo neste mês")).toBeTruthy();
    expect(screen.getByText("neutro")).toBeTruthy();
  });

  it("grupo com líquido diferente de zero DIZ que entra na variação do saldo — e o cabeçalho deixa de afirmar «neutro» para o bloco", () => {
    render(<Neutros neutros={{ ...base, grupo: { ida: 41_000, volta: 30_000, n: 2, liquido: -11_000, comDestino: [] } }} />);
    expect(screen.getByText((t, el) => el?.tagName === "P" && semNbsp(el.textContent ?? "").includes("líquido -R$ 11.000,00 — saiu de verdade e entra na variação do saldo"))).toBeTruthy();
    expect(screen.queryByText("neutro")).toBeNull();
    expect(semNbsp(screen.getByTestId("neutros-cabecalho").textContent ?? "")).toBe("bolso neutro · grupo líquido -R$ 11.000,00");
  });

  it("linha do grupo que veio com destino é dita, nomeada e somada — não some em silêncio", () => {
    render(<Neutros neutros={{ ...base, grupo: {
      ida: 99_725.62, volta: 49_862.81, n: 3, liquido: -49_862.81,
      comDestino: [{ rowId: "investimentos", nome: "Investimentos (CAPEX)", n: 3, ida: 99_725.62, volta: 49_862.81 }],
    } }} />);
    const aviso = semNbsp(screen.getByTestId("grupo-com-destino").textContent ?? "");
    expect(aviso).toContain("3 linhas do grupo vieram com destino dado");
    expect(aviso).toContain("Investimentos (CAPEX): saiu R$ 99.725,62, entrou R$ 49.862,81");
    expect(aviso).toContain("quem manda, o balde ou o destino, ainda não foi decidido");
  });
});

const linhas = [
  { data: "2026-09-10", valor: 90_000, entrou: true, balde: "operacao" as const, rowId: "vendas" },
  { data: "2026-09-10", valor: 30_000, entrou: false, balde: "operacao" as const, rowId: "salarios" },
  { data: "2026-09-12", valor: 500, entrou: false, balde: "grupo" as const, rowId: null },
];
const dfc = dfcDoMes({
  linhas,
  entries: { vendas: 100_000, salarios: 30_000, deprec_equip: 5_000 },
  month: 8,
  salarios: "valor",
  aReceber: { mes: null, anterior: null },
});
const naoSei: PontasDoMes = { abertura: { estado: "nao-sei" }, fechamento: { estado: "nao-sei" } };
const medidas: PontasDoMes = {
  abertura: { estado: "medido", valor: 100_000, data: "2026-09-01" },
  fechamento: { estado: "medido", valor: 159_000, data: "2026-10-01" },
};

const semCorrida = { mes: null, anterior: null };

describe("PonteCaixa", () => {
  it("sem os Δ: «não medido» em cada um, «não dá para calcular» na DRE, e o extrato sempre existe", () => {
    render(<PonteCaixa ponte={dfc.ponte} pontas={naoSei} veredicto={conferirMes(naoSei, dfc.variacao)} corridas={semCorrida} regua={null} diasDoMes={30} mesLabel="setembro" />);
    expect(screen.getByText("Resultado líquido de setembro")).toBeTruthy();
    expect(screen.getByTestId("ponte-a-receber").textContent).toContain("não medido — o mês não tem corrida completa do EVO por competência");
    expect(screen.getByTestId("ponte-a-pagar").textContent).toContain("não medido — os cadastros ainda não têm vencimento");
    expect(screen.getByTestId("ponte-operacional-dre").textContent).toContain("não dá para calcular: faltam Δ a receber e Δ a pagar");
    expect(screen.getByTestId("ponte-operacional-extrato").textContent).toContain("R$ 60.000,00".replace(" ", "\u00a0"));
    expect(screen.getByTestId("ponte-diferenca").textContent).toContain("só quando os dois lados existirem");
    // o grupo aparece como linha própria, com o sinal no nome
    expect(screen.getByTestId("ponte-grupo").textContent).toContain("(–) Empresas do grupo — líquido");
    expect(screen.getByTestId("ponte-grupo").textContent).toContain("500,00");
    // sem pontas: «não dá para conferir», e o não explicado não se calcula — a frase do «não sei»
    // aparece UMA vez (o chip de origem só existe quando há valor)
    const abertura = screen.getByTestId("ponte-abertura").textContent ?? "";
    expect(abertura).toContain("não sei — sem leitura de saldo");
    expect(abertura.split("não sei").length - 1).toBe(1);
    expect(screen.getByTestId("ponte-abertura").querySelector("[data-origem]")).toBeNull();
    expect(screen.getByTestId("ponte-variacao-medida").textContent).toContain("não dá para conferir: falta a ponta de abertura e a de fechamento");
    expect(screen.getByTestId("ponte-nao-explicado").textContent).toContain("só com as duas pontas");
    // chip só onde a origem NÃO é o extrato: DRE e EVO sim; CAPEX, aportes e grupo não
    expect(screen.getByTestId("ponte-resultado").querySelector("[data-origem='dre']")).toBeTruthy();
    expect(screen.getByTestId("ponte-a-receber").querySelector("[data-origem]")).toBeNull(); // «não medido» não tem número
    expect(screen.getByTestId("ponte-grupo").querySelector("[data-origem]")).toBeNull();
    expect(document.querySelectorAll("[data-origem='banco']")).toHaveLength(0);
    // sem régua: a frase diz que a régua só tem as pontas — não afirma identidade com um número que não existe
    expect(screen.getByTestId("ponte-e-regua").textContent).toContain("A régua ao lado só tem as pontas");
  });

  it("com Δ a receber mas sem Δ a pagar, a DRE continua sem calcular — diz que falta só o a pagar, e imprime a data das corridas", () => {
    const comDelta = dfcDoMes({ linhas, entries: {}, month: 8, salarios: "em_branco", aReceber: { mes: 22_874.10, anterior: 10_000 } });
    render(<PonteCaixa
      ponte={comDelta.ponte} pontas={naoSei} veredicto={conferirMes(naoSei, comDelta.variacao)}
      corridas={{ mes: "2026-09-15T18:30:00Z", anterior: "2026-09-15T18:20:00Z" }} regua={null} diasDoMes={30} mesLabel="setembro"
    />);
    expect(screen.getByTestId("ponte-a-receber").textContent).toContain("12.874,10");
    expect(screen.getByTestId("ponte-a-receber").querySelector("[data-origem='evo_competencia']")).toBeTruthy();
    expect(screen.getByTestId("ponte-operacional-dre").textContent).toContain("não dá para calcular: falta Δ a pagar");
    const corridas = semNbsp(screen.getByTestId("ponte-a-receber-corridas").textContent ?? "");
    expect(corridas).toContain("R$ 22.874,10 neste mês (corrida de 15/09, 15:30)");
    expect(corridas).toContain("R$ 10.000,00 no anterior (corrida de 15/09, 15:20)");
    expect(corridas).toContain("na data da corrida");
  });

  it("com as duas pontas: rótulo na data civil + «lido do banco em», variação medida, e «não explicado» com a cor do veredicto", () => {
    const v = conferirMes(medidas, dfc.variacao);
    render(<PonteCaixa ponte={dfc.ponte} pontas={medidas} veredicto={v} corridas={semCorrida} regua={null} diasDoMes={30} mesLabel="setembro" />);
    // a leitura de 01/09 descreve o fim de 31/08 — a mesma convenção do cartão «Saldo em 30/09 · lido em 01/10»
    expect(screen.getByTestId("ponte-abertura").textContent).toContain("em 31/08 · lido do banco em 01/09");
    expect(screen.getByTestId("ponte-fechamento").textContent).toContain("em 30/09 · lido do banco em 01/10");
    expect(screen.getByTestId("ponte-variacao-medida").textContent).toContain("59.000,00");
    // calculada 59.500 (60.000 − 500 do grupo); medida 59.000 → não explicado −500: fora dos R$ 50 de
    // `conferirMes` → «não fecha» → destructive, a MESMA régua da Conciliação
    expect(screen.getByTestId("ponte-variacao-calculada").textContent).toContain("59.500,00");
    expect(semNbsp(screen.getByTestId("ponte-nao-explicado").textContent ?? "")).toContain("-R$ 500,00");
    expect(screen.getByTestId("ponte-nao-explicado").querySelector(".text-destructive")).toBeTruthy();
  });

  it("dentro da tolerância do veredicto, o «não explicado» pinta em positive mesmo sem ser zero (agosto de RDP: +8,06)", () => {
    const rdp: PontasDoMes = {
      abertura: { estado: "anotado", valor: 125_159.26, data: "2026-08-01", fonte: "fechamento de julho" },
      fechamento: { estado: "anotado", valor: 107_702.98, data: "2026-09-01", fonte: "fechamento de agosto" },
    };
    const agosto = dfcDoMes({ linhas: [{ data: "2026-08-10", valor: 17_464.34, entrou: false, balde: "operacao", rowId: "aluguel" }], entries: {}, month: 7, salarios: "em_branco", aReceber: { mes: null, anterior: null } });
    const v = conferirMes(rdp, agosto.variacao);
    expect(v.tipo).toBe("fecha");
    render(<PonteCaixa ponte={agosto.ponte} pontas={rdp} veredicto={v} corridas={semCorrida} regua={null} diasDoMes={31} mesLabel="agosto" />);
    expect(semNbsp(screen.getByTestId("ponte-nao-explicado").textContent ?? "")).toContain("R$ 8,06");
    expect(screen.getByTestId("ponte-nao-explicado").querySelector(".text-positive")).toBeTruthy();
    expect(screen.getByTestId("ponte-abertura").textContent).toContain("em 31/07 · anotado (fechamento de julho) em 01/08");
  });

  it("a frase sobre a régua: identidade só com o mês inteiro conferido; senão diz quantos dias", () => {
    const regua = { janelas: [], diasConferidos: 5, fecham: 0, naoFecham: [], comRendimento: [], foraDeHora: [], emAberto: [], de: "2026-09-10", ate: "2026-09-14" };
    const { unmount } = render(<PonteCaixa ponte={dfc.ponte} pontas={naoSei} veredicto={conferirMes(naoSei, dfc.variacao)} corridas={semCorrida} regua={regua} diasDoMes={30} mesLabel="setembro" />);
    expect(screen.getByTestId("ponte-e-regua").textContent).toContain("confere só 5 dias dos 30");
    unmount();
    render(<PonteCaixa ponte={dfc.ponte} pontas={naoSei} veredicto={conferirMes(naoSei, dfc.variacao)} corridas={semCorrida} regua={{ ...regua, diasConferidos: 30 }} diasDoMes={30} mesLabel="setembro" />);
    expect(screen.getByTestId("ponte-e-regua").textContent).toContain("É o mesmo número da régua ao lado");
  });

  it("ddmm imprime DD/MM sem passar por Date", () => {
    expect(ddmm("2026-09-30")).toBe("30/09");
  });
});

describe("ReguaCaixa", () => {
  it("incompleto: «não dá para conferir», nomeando a ponta que falta; sem leituras diárias diz isso", () => {
    render(<ReguaCaixa veredicto={{ tipo: "incompleto", falta: "fechamento" }} regua={null} diasDoMes={30} />);
    expect(screen.getByTestId("veredicto-do-mes").textContent).toContain("O mês não dá para conferir");
    expect(screen.getByTestId("veredicto-do-mes").textContent).toContain("falta a leitura de saldo do primeiro dia do mês seguinte");
    expect(screen.getByTestId("regua-sem-leituras").textContent).toContain("Sem leituras diárias — só as pontas");
  });

  it("fecha: a frase e a diferença como extrato − explicado (o simétrico de `conferirMes`); não fecha: em destructive", () => {
    // agosto de RDP: `conferirMes` dá −8,06 (abertura + movimento − fechamento); a tela imprime +8,06, como a ponte
    const { unmount } = render(<ReguaCaixa veredicto={{ tipo: "fecha", diferenca: -8.06, abertura: 125_159.26, fechamento: 107_702.98 }} regua={null} diasDoMes={31} />);
    expect(screen.getByText("O mês fecha").className).toContain("text-positive");
    const texto = semNbsp(screen.getByTestId("veredicto-do-mes").textContent ?? "");
    expect(texto).toContain("a menos de R$ 8,06 (extrato − explicado)");
    expect(texto).not.toContain("-R$ 8,06");
    // dinheiro em prosa, todo em mono
    expect(screen.getByTestId("veredicto-do-mes").querySelectorAll(".font-mono")).toHaveLength(3);
    unmount();
    render(<ReguaCaixa veredicto={{ tipo: "nao-fecha", diferenca: -1_200, abertura: 1, fechamento: 2 }} regua={null} diasDoMes={31} />);
    expect(screen.getByText("O mês não fecha").className).toContain("text-destructive");
    expect(semNbsp(screen.getByTestId("veredicto-do-mes").textContent ?? "")).toContain("= R$ 1.200,00 (extrato − explicado)");
  });

  it("incompleto fala em «leitura de saldo», não em nome de tabela", () => {
    render(<ReguaCaixa veredicto={{ tipo: "incompleto", falta: "as duas" }} regua={null} diasDoMes={30} />);
    expect(screen.getByTestId("veredicto-do-mes").textContent).toContain("falta a leitura de saldo do primeiro dia deste mês e a do primeiro dia do mês seguinte");
    expect(document.body.textContent).not.toContain("banco_saldos");
  });

  it("com régua (RDP 09→15/09): janelas e dias conferidos, a leitura fora de hora nomeada, a janela do fim de semana em vermelho e o rendimento em cinza", () => {
    const fds = { de: "2026-09-12", ate: "2026-09-14", dias: 3, delta: -7_979.39, mov: -7_954.30, qtd: 23, dif: -25.09, estado: "nao-fecha" as const };
    const rend = { de: "2026-09-11", ate: "2026-09-11", dias: 1, delta: 7_429.22, mov: 7_428.77, qtd: 4, dif: 0.45, estado: "rendimento" as const };
    const dez = { de: "2026-09-10", ate: "2026-09-10", dias: 1, delta: 8_351.51, mov: 8_337.71, qtd: 6, dif: 13.80, estado: "rendimento" as const };
    render(
      <ReguaCaixa
        veredicto={{ tipo: "incompleto", falta: "as duas" }}
        regua={{
          janelas: [dez, rend, fds], diasConferidos: 5, fecham: 2, naoFecham: [fds], comRendimento: [dez, rend],
          foraDeHora: [{ dia: "2026-09-09", lidoEm: "2026-09-09T14:40:29Z" }],
          emAberto: [],
          de: "2026-09-10", ate: "2026-09-14",
        }}
        diasDoMes={30}
      />,
    );
    const resumo = screen.getByTestId("regua-resumo").textContent ?? "";
    expect(resumo).toContain("2 de 3 janelas fecham");
    expect(resumo).toContain("5 de 30 dias do mês conferidos");
    expect(resumo).toContain("2 fecham a menos do rendimento");
    expect(screen.getByTestId("regua-fora-de-hora").textContent).toContain("leitura de 09/09 às 11:40 — fora de hora, não confere");
    expect(screen.getByText("12/09–14/09")).toBeTruthy();
    const vermelho = screen.getByTestId("regua-janela-2026-09-12").querySelectorAll("td")[4];
    const cinza = screen.getByTestId("regua-janela-2026-09-11").querySelectorAll("td")[4];
    expect(vermelho.className).toContain("text-destructive");
    expect(cinza.className).toContain("text-muted-foreground");
    expect(screen.getByText("1 de 3 janelas não fecham")).toBeTruthy();
    expect(document.body.textContent).not.toContain("falta leitura");
  });

  it("dias em aberto: o saldo mexeu sem linha ainda — dito como espera, não como falta de leitura", () => {
    render(<ReguaCaixa veredicto={{ tipo: "incompleto", falta: "as duas" }} regua={{ janelas: [], diasConferidos: 0, fecham: 0, naoFecham: [], comRendimento: [], foraDeHora: [], emAberto: [{ de: "2026-09-12", ate: "2026-09-13", dias: 2, delta: -747.68 }], de: "2026-09-12", ate: "2026-09-13" }} diasDoMes={30} />);
    expect(semNbsp(screen.getByTestId("regua-em-aberto").textContent ?? "")).toContain("12/09–13/09: o saldo mexeu -R$ 747,68 sem linha ainda");
    expect(screen.getByText("Nenhuma janela conferível ainda — os dias lidos estão à espera do próximo dia com lançamento.")).toBeTruthy();
  });

  it("todas fecham: a frase positiva e nenhuma tabela", () => {
    const j = (de: string) => ({ de, ate: de, dias: 1, delta: 1, mov: 1, qtd: 1, dif: 0, estado: "fecha" as const });
    render(<ReguaCaixa veredicto={{ tipo: "incompleto", falta: "as duas" }} regua={{ janelas: [j("2026-09-09"), j("2026-09-10"), j("2026-09-11")], diasConferidos: 3, fecham: 3, naoFecham: [], comRendimento: [], foraDeHora: [], emAberto: [], de: "2026-09-09", ate: "2026-09-11" }} diasDoMes={30} />);
    expect(screen.getByText("Todas as 3 janelas conferíveis fecham.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
