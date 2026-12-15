import { describe, it, expect } from "vitest";
import {
  calcularBts,
  calcularPrimario,
  calcularSecundario,
  colunasRateio,
  mostraEntrega,
  type BtsEntrada,
  type BtsPlayer,
} from "@/lib/tools/bts";
import { cabecalhoTk, celulasCondicoes, entregaMista, modoDiscreto, taxaCelula, textoBts } from "@/lib/tools/btsExport";
import { aluguelNoCenario } from "@/lib/tools/bts";
import { normalizeEntrada } from "@/lib/tools/btsProjeto";
import { DOCUMENTO_PADRAO, documentoDe } from "@/lib/tools/bts";

// Fixture: a simulação medida em produção em 15/09/2026 (Gaviões + Farmacia).
// Sem estacionamento a tela dava Gaviões R$ 6.314.000 e Farmacia R$ 1.910.000 de investimento.
const gavioes: BtsPlayer = {
  id: "p1",
  nome: "Academia Gaviões",
  construcao: 1620,
  terrenoOcupado: 660,
  estac: 0,
  taxa: 0.8,
};
const farmacia: BtsPlayer = {
  id: "p2",
  nome: "Farmacia",
  construcao: 300,
  terrenoOcupado: 300,
  estac: 0,
  taxa: 1.71,
};

const base: BtsEntrada = {
  endereco: "",
  origemTerreno: "comprar",
  areaTerreno: 1375,
  valorTerreno: 4_000_000,
  custoObraShell: 2200,
  entrega: "shell",
  custoObraTurnKey: 2950,
  temEstac: false,
  tipoEstac: "subsolo",
  areaEstacTotal: 0,
  custoObraEstac: 0,
  players: [gavioes, farmacia],
  prazoMeses: 120,
};

/** Estacionamento de 960 m² a R$ 2.200/m² = R$ 2.112.000, subsolo. */
const comEstac = (extra: Partial<BtsEntrada> = {}): BtsEntrada => ({
  ...base,
  temEstac: true,
  areaEstacTotal: 960,
  custoObraEstac: 2200,
  ...extra,
});

const vagas = (e: BtsEntrada, v: [number, number]): BtsEntrada => ({
  ...e,
  players: [
    { ...gavioes, estac: v[0] },
    { ...farmacia, estac: v[1] },
  ],
});

describe("calcularBts — a base sem estacionamento bate com a tela de 15/09", () => {
  const r = calcularBts(base);
  it("terreno rateado pela ocupação: 660/960 e 300/960", () => {
    expect(r.players[0]!.custoTerreno).toBeCloseTo(2_750_000, 0);
    expect(r.players[1]!.custoTerreno).toBeCloseTo(1_250_000, 0);
  });
  it("investimento por player e total", () => {
    expect(r.players[0]!.investimento).toBeCloseTo(6_314_000, 0);
    expect(r.players[1]!.investimento).toBeCloseTo(1_910_000, 0);
    expect(r.invTotal).toBeCloseTo(8_224_000, 0);
    expect(r.obraEstacTotal).toBe(0);
    expect(r.estacIgualPorPlayer).toBeNull();
  });
});

describe("estacionamento — vagas informadas rateiam pela proporção das vagas", () => {
  const r = calcularBts(vagas(comEstac(), [720, 240]));
  it("75 % / 25 % de R$ 2.112.000", () => {
    expect(r.obraEstacTotal).toBe(2_112_000);
    expect(r.players[0]!.obraEstac).toBeCloseTo(1_584_000, 0);
    expect(r.players[1]!.obraEstac).toBeCloseTo(528_000, 0);
    expect(r.players[0]!.estac).toBe(720);
    expect(r.players[1]!.estac).toBe(240);
  });
  it("não é rateio assumido", () => {
    expect(r.estacIgualPorPlayer).toBeNull();
  });
  it("vaga em um player só: quem informou leva tudo, sem suposição", () => {
    const so = calcularBts(vagas(comEstac(), [500, 0]));
    expect(so.estacIgualPorPlayer).toBeNull();
    expect(so.players[0]!.obraEstac).toBe(2_112_000);
    expect(so.players[1]!.obraEstac).toBe(0);
    expect(so.players[1]!.estac).toBe(0);
  });
});

describe("estacionamento definido e nenhuma vaga informada — «não sei» não vira «não tem»", () => {
  const r = calcularBts(comEstac());
  it("a área é dividida em partes iguais: 480 m² por player", () => {
    expect(r.estacIgualPorPlayer).toBe(480);
    expect(r.players[0]!.estac).toBe(480);
    expect(r.players[1]!.estac).toBe(480);
    expect(r.excedeEstac).toBe(false);
  });
  it("o custo entra na conta e segue as vagas: R$ 1.056.000 por player", () => {
    expect(r.obraEstacTotal).toBe(2_112_000);
    expect(r.players[0]!.obraEstac).toBeCloseTo(1_056_000, 0);
    expect(r.players[1]!.obraEstac).toBeCloseTo(1_056_000, 0);
    expect(r.players[0]!.investimento).toBeCloseTo(7_370_000, 0);
    expect(r.players[1]!.investimento).toBeCloseTo(2_966_000, 0);
    expect(r.invTotal).toBeCloseTo(10_336_000, 0);
  });
  it("as vagas assumidas contam na área locada", () => {
    expect(r.players[0]!.areaTotal).toBe(2100);
    expect(r.players[1]!.areaTotal).toBe(780);
    expect(r.areaTotal).toBe(2880);
  });
  it("subsolo não ocupa terreno: o rateio do terreno não muda", () => {
    expect(r.ocupacaoTotal).toBe(960);
    expect(r.players[0]!.pctTerreno).toBeCloseTo(0.6875, 6);
    expect(r.excedeTerreno).toBe(false);
  });
  it("sobrevive ao resolvedor de cenário (calcularPrimario)", () => {
    const p = calcularPrimario(comEstac());
    expect(p.estacIgualPorPlayer).toBe(480);
    expect(p.invTotal).toBeCloseTo(10_336_000, 0);
  });
  it("player sozinho leva o estacionamento inteiro", () => {
    const so = calcularBts({ ...comEstac(), players: [gavioes] });
    expect(so.estacIgualPorPlayer).toBe(960);
    expect(so.players[0]!.obraEstac).toBe(2_112_000);
    expect(so.players[0]!.pctTerreno).toBe(1);
  });
  it("térreo assumido ocupa o terreno — e aqui não cabe: 1.920 m² num terreno de 1.375", () => {
    const t = calcularBts(comEstac({ tipoEstac: "terreo" }));
    expect(t.players[0]!.ocupacaoTerreno).toBe(1140);
    expect(t.players[1]!.ocupacaoTerreno).toBe(780);
    expect(t.ocupacaoTotal).toBe(1920);
    expect(t.excedeTerreno).toBe(true);
    expect(t.players[0]!.pctTerreno).toBeCloseTo(1140 / 1920, 6);
  });
  it("área definida com custo zero: divide a área, obra fica em zero", () => {
    const z = calcularBts(comEstac({ custoObraEstac: 0 }));
    expect(z.estacIgualPorPlayer).toBe(480);
    expect(z.obraEstacTotal).toBe(0);
    expect(z.players[0]!.obraEstac).toBe(0);
  });
  it("área zero: nada a dividir, nada assumido", () => {
    const z = calcularBts(comEstac({ areaEstacTotal: 0 }));
    expect(z.estacIgualPorPlayer).toBeNull();
    expect(z.obraEstacTotal).toBe(0);
    expect(z.players[0]!.estac).toBe(0);
  });
  it("estacionamento desligado ignora área e vagas", () => {
    const d = calcularBts(vagas(comEstac({ temEstac: false }), [720, 240]));
    expect(d.estacIgualPorPlayer).toBeNull();
    expect(d.obraEstacTotal).toBe(0);
    expect(d.players[0]!.estac).toBe(0);
    expect(d.invTotal).toBeCloseTo(8_224_000, 0);
  });
});

describe("mostraEntrega — a régua única do documento e do cartão", () => {
  it("todos herdam a entrega do projeto e ninguém tem custo próprio: não mostra", () => {
    expect(mostraEntrega(base)).toBe(false);
    expect(mostraEntrega({ ...base, entrega: "ambas" })).toBe(false);
  });
  it("entregas efetivas divergem (Gaviões «Os dois», Farmacia herda Shell): mostra", () => {
    const e: BtsEntrada = { ...base, players: [{ ...gavioes, entrega: "ambas" }, farmacia] };
    expect(mostraEntrega(e)).toBe(true);
  });
  it("mesma entrega, mas um player com custo de obra próprio: mostra", () => {
    const e: BtsEntrada = { ...base, players: [{ ...gavioes, custoObraShell: 2200 }, farmacia] };
    expect(mostraEntrega(e)).toBe(true);
  });
  it("player que só faz Turn Key num projeto Shell: entregas divergem, mostra", () => {
    const e: BtsEntrada = { ...base, players: [gavioes, { ...farmacia, entrega: "turnkey" }] };
    expect(mostraEntrega(e)).toBe(true);
  });
});

describe("colunasRateio — coluna em que ninguém informou nada não se imprime", () => {
  // A simulação do PDF de 15/09 (20h56): ocupação em 0 nos dois, estacionamento térreo 1.125 m² a R$ 70, vagas vazias.
  const pdf: BtsEntrada = {
    ...base,
    temEstac: true,
    tipoEstac: "terreo",
    areaEstacTotal: 1125,
    custoObraEstac: 70,
    players: [
      { ...gavioes, construcao: 1690, terrenoOcupado: 0, taxa: 0.9, taxaTurnKey: 0.91, entrega: "ambas", custoObraTurnKey: 3000 },
      { ...farmacia, construcao: 200, terrenoOcupado: 0, taxa: 1.21 },
    ],
  };
  it("ocupação em 0 nos dois: a coluna do terreno some; a de estacionamento fica (rateio assumido)", () => {
    const r = calcularPrimario(pdf);
    expect(colunasRateio(pdf, r)).toEqual({ terrenoLoja: false, estac: true });
    // peso = construção + vagas térreas: (1.690 + 563) / (1.690 + 563 + 200 + 563)
    expect(r.players[0]!.pctTerreno).toBeCloseTo(2252.5 / 3015, 6);
    // ocupação que se sabe: só as vagas térreas (1.125 m²) — e cabe no terreno de 1.375
    expect(r.ocupacaoTotal).toBeCloseTo(1125, 6);
    expect(r.excedeTerreno).toBe(false);
  });
  it("ocupação informada: as duas colunas ficam", () => {
    const r = calcularPrimario(base);
    expect(colunasRateio(base, r)).toEqual({ terrenoLoja: true, estac: false });
    const c = calcularPrimario(comEstac());
    expect(colunasRateio(comEstac(), c)).toEqual({ terrenoLoja: true, estac: true });
  });
  it("estacionamento ligado com área zero: coluna de estacionamento some", () => {
    const e = comEstac({ areaEstacTotal: 0 });
    expect(colunasRateio(e, calcularPrimario(e)).estac).toBe(false);
  });
  it("o texto exportado não diz «ocupa 0 m²» e imprime o estacionamento assumido", () => {
    const r = calcularPrimario(pdf);
    const t = textoBts(pdf, r, { contexto: "teste", data: "15/09/2026" }, false, calcularSecundario(pdf));
    expect(t).not.toContain("ocupa 0 m²");
    expect(t).toContain("— Academia Gaviões: 1.690 m² · estac 563 m² · 74,7% do rateio · taxa 0,90% / 0,91% a.m. · entrega Os dois");
    expect(t).toContain("— Farmacia: 200 m² · estac 563 m² · 25,3% do rateio · taxa 1,21% a.m. · entrega Shell");
  });
  it("o texto exportado com ocupação informada diz o chão da loja, não o chão mais as vagas", () => {
    const e = comEstac({ tipoEstac: "terreo" });
    const t = textoBts(e, calcularPrimario(e), { contexto: "teste", data: "15/09/2026" }, false);
    expect(t).toContain("— Academia Gaviões: 1.620 m² · ocupa 660 m² + estac 480 m² · 59,4% do rateio");
  });
});

describe("ocupação do terreno não informada — entra a construção, e o terreno não some da conta", () => {
  // Vila das Mercês · Opção A (15/09, 21h13): terreno 1.296 m² a R$ 5.000.000, ocupação em 0 nos dois, sem estacionamento.
  const mercês: BtsEntrada = {
    ...base,
    areaTerreno: 1296,
    valorTerreno: 5_000_000,
    players: [
      { ...gavioes, nome: "Academia", construcao: 1650, terrenoOcupado: 0, taxa: 0.95 },
      { ...farmacia, nome: "Player 2", construcao: 200, terrenoOcupado: 0, taxa: 5.91 },
    ],
  };
  it("os dois em 0: o terreno inteiro entra, rateado pela construção (89,2 % / 10,8 %)", () => {
    const r = calcularBts(mercês);
    expect(r.terrenoTotal).toBeCloseTo(5_000_000, 0);
    expect(r.players[0]!.pctTerreno).toBeCloseTo(1650 / 1850, 6);
    expect(r.players[0]!.custoTerreno).toBeCloseTo(4_459_459.46, 0);
    expect(r.players[1]!.custoTerreno).toBeCloseTo(540_540.54, 0);
    expect(r.invTotal).toBeCloseTo(5_000_000 + 1850 * 2200, 0);
    expect(r.players.map((p) => p.ocupacaoAssumida)).toEqual([true, true]);
    expect(r.players.map((p) => p.terrenoLoja)).toEqual([1650, 200]);
    expect(r.ocupacaoAssumida).toBe(true);
    expect(colunasRateio(mercês, r).terrenoLoja).toBe(false);
    // a construção é o PESO do rateio, não ocupação: nada se afirma sobre o chão, nada «excede»
    expect(r.players.map((p) => p.ocupacaoTerreno)).toEqual([0, 0]);
    expect(r.ocupacaoTotal).toBe(0);
    expect(r.excedeTerreno).toBe(false);
  });
  it("os totais não dependem do rateio: yield e cap iguais com ocupação informada ou não", () => {
    const semOcupacao = calcularBts(mercês);
    const comOcupacao = calcularBts({
      ...mercês,
      players: [{ ...mercês.players[0]!, terrenoOcupado: 648 }, { ...mercês.players[1]!, terrenoOcupado: 648 }],
    });
    expect(semOcupacao.invTotal).toBeCloseTo(comOcupacao.invTotal, 6);
    expect(semOcupacao.terrenoTotal).toBeCloseTo(comOcupacao.terrenoTotal, 6);
    // o aluguel de cada player muda (taxa × investimento do player), mas o investimento total não
    expect(semOcupacao.players[0]!.custoTerreno).not.toBeCloseTo(comOcupacao.players[0]!.custoTerreno, 0);
  });
  it("um informou, o outro não: o informado vale, o outro entra com a construção", () => {
    const e: BtsEntrada = { ...base, players: [{ ...gavioes, terrenoOcupado: 0 }, farmacia] };
    const r = calcularBts(e);
    expect(r.players[0]!.terrenoLoja).toBe(1620);
    expect(r.players[0]!.ocupacaoAssumida).toBe(true);
    expect(r.players[1]!.terrenoLoja).toBe(300);
    expect(r.players[1]!.ocupacaoAssumida).toBe(false);
    expect(r.players[0]!.pctTerreno).toBeCloseTo(1620 / 1920, 6);
    expect(colunasRateio(e, r).terrenoLoja).toBe(true);
    const t = textoBts(e, r, { contexto: "teste", data: "15/09/2026" }, false);
    // quem não informou não «ocupa» nada no documento — só o peso no rateio
    expect(t).toContain("— Academia Gaviões: 1.620 m² · 84,4% do rateio");
    expect(t).toContain("— Farmacia: 300 m² · ocupa 300 m² · 15,6% do rateio");
  });
  it("ocupação informada nos dois: nada assumido, números de sempre", () => {
    const r = calcularBts(base);
    expect(r.ocupacaoAssumida).toBe(false);
    expect(r.players[0]!.custoTerreno).toBeCloseTo(2_750_000, 0);
  });
  it("player sozinho: 100 % do terreno, como antes", () => {
    const r = calcularBts({ ...mercês, players: [mercês.players[0]!] });
    expect(r.players[0]!.pctTerreno).toBe(1);
    expect(r.terrenoTotal).toBeCloseTo(5_000_000, 0);
  });
});

describe("documento — o que vai na proposta, gravado na opção", () => {
  const cab = { contexto: "teste", data: "15/09/2026" };
  const misto: BtsEntrada = {
    ...comEstac(),
    players: [{ ...gavioes, entrega: "ambas", custoObraTurnKey: 3000 }, farmacia],
    sistemaConstrutivo: "metalica",
  };
  it("ausente = tudo ligado; parcial preenche com o padrão", () => {
    expect(documentoDe(base)).toEqual(DOCUMENTO_PADRAO);
    expect(documentoDe({ ...base, documento: { ...DOCUMENTO_PADRAO, rateio: false } }).rateio).toBe(false);
    expect(modoDiscreto(base)).toBe(false);
  });
  it("normalizeEntrada: só booleanos conhecidos entram; o resto é padrão", () => {
    const n = normalizeEntrada({ ...base, documento: { rateio: false, terreno: "sim", inventado: true } });
    expect(n.documento).toEqual({ ...DOCUMENTO_PADRAO, rateio: false });
    expect(normalizeEntrada(base).documento).toEqual(DOCUMENTO_PADRAO);
  });
  it("legado: «Ocultar remuneração» com terreno do investidor vira taxaERetorno desligado — e não se grava mais", () => {
    const n = normalizeEntrada({ ...base, origemTerreno: "proprio", ocultarRemuneracao: true });
    expect(n.documento?.taxaERetorno).toBe(false);
    expect(n.ocultarRemuneracao).toBeUndefined();
    expect(modoDiscreto(n)).toBe(true);
    // com terreno a comprar o interruptor antigo nunca valeu: não migra
    expect(normalizeEntrada({ ...base, origemTerreno: "comprar", ocultarRemuneracao: true }).documento?.taxaERetorno).toBe(true);
    // documento gravado manda sobre o legado
    expect(
      normalizeEntrada({ ...base, origemTerreno: "proprio", ocultarRemuneracao: true, documento: { taxaERetorno: true } })
        .documento?.taxaERetorno,
    ).toBe(true);
  });
  it("texto: tudo ligado imprime os cinco blocos", () => {
    const t = textoBts(misto, calcularPrimario(misto), cab, false, calcularSecundario(misto));
    expect(t).toContain("RATEIO ENTRE PLAYERS");
    expect(t).toContain("TERRENO");
    expect(t).toContain("Sistema construtivo: Estrutura metálica");
    expect(t).toContain("Obra por player:");
    expect(t).toContain("taxa 0,80% a.m.");
    expect(t).toContain("Shell — yield");
  });
  it("texto: rateio e terreno desligados somem; o resto fica", () => {
    const e: BtsEntrada = { ...misto, documento: { ...DOCUMENTO_PADRAO, rateio: false, terreno: false } };
    const t = textoBts(e, calcularPrimario(e), cab, false, calcularSecundario(e));
    expect(t).not.toContain("RATEIO ENTRE PLAYERS");
    expect(t).not.toContain("\nTERRENO\n");
    expect(t).toContain("PROPOSTA 1 — SHELL");
    expect(t).toContain("Investimento total: R$ 10.336.000");
  });
  it("texto: taxa e retorno desligados = modo discreto para terreno a comprar", () => {
    const e: BtsEntrada = { ...misto, documento: { ...DOCUMENTO_PADRAO, taxaERetorno: false } };
    const r = calcularPrimario(e);
    const t = textoBts(e, r, cab, false, calcularSecundario(e));
    expect(modoDiscreto(e)).toBe(true);
    expect(t).not.toContain("taxa 0,80%");
    expect(t).not.toContain("yield");
    expect(celulasCondicoes(e, r, null, " ao ano")[0]!.rotulo).toBe("Aluguel por m²");
  });
  it("texto: sistema construtivo e obra por player desligados", () => {
    const e: BtsEntrada = { ...misto, documento: { ...DOCUMENTO_PADRAO, sistemaConstrutivo: false, obraPorPlayer: false } };
    const t = textoBts(e, calcularPrimario(e), cab, false, calcularSecundario(e));
    expect(t).not.toContain("Sistema construtivo");
    expect(t).not.toContain("Obra por player");
    expect(t).toContain("Aluguéis:");
  });
});

describe("normalizeEntrada — ocupação em 0 sobrevive ao reload (quem assume é o motor)", () => {
  it("0 e ausente ficam 0; o motor entra com a construção e marca como assumido", () => {
    const n = normalizeEntrada({
      ...base,
      players: [
        { ...gavioes, terrenoOcupado: 0 },
        { id: "p2", nome: "Player 2", construcao: 200, estac: 0, taxa: 1 },
      ],
    });
    expect(n.players.map((p) => p.terrenoOcupado)).toEqual([0, 0]);
    const r = calcularBts(n);
    expect(r.players.map((p) => p.terrenoLoja)).toEqual([1620, 200]);
    expect(r.ocupacaoAssumida).toBe(true);
    expect(colunasRateio(n, r).terrenoLoja).toBe(false);
  });
  it("informada, continua informada", () => {
    const n = normalizeEntrada(base);
    expect(n.players.map((p) => p.terrenoOcupado)).toEqual([660, 300]);
    expect(calcularBts(n).ocupacaoAssumida).toBe(false);
  });
});

describe("documento misto — o cartão Turn Key diz para quem é (opção A de 16/09)", () => {
  const cab = { contexto: "teste", data: "15/09/2026" };
  const misto: BtsEntrada = {
    ...comEstac(),
    players: [{ ...gavioes, entrega: "ambas", custoObraTurnKey: 3000 }, farmacia],
  };
  it("entregaMista: quem faz Turn Key e quem fica em Shell; null quando todos fazem o mesmo", () => {
    expect(entregaMista(base)).toBeNull();
    expect(entregaMista({ ...base, entrega: "ambas" })).toBeNull();
    expect(entregaMista(misto)).toEqual({ tk: ["Academia Gaviões"], shell: ["Farmacia"] });
  });
  it("cabecalhoTk: título e subtítulo dizem os dois fatos; sem mistura, o de sempre", () => {
    expect(cabecalhoTk(misto, false)).toEqual({
      titulo: "PROPOSTA 2 — TURN KEY PARA ACADEMIA GAVIÕES",
      subtitulo: "Chave na mão para Academia Gaviões · Farmacia segue em Shell",
    });
    expect(cabecalhoTk({ ...base, entrega: "ambas" }, false).titulo).toBe("PROPOSTA 2 — TURN KEY");
    expect(cabecalhoTk(misto, true).titulo).toBe("PROPOSTA — ENTREGA TURN KEY");
    const tres: BtsEntrada = {
      ...misto,
      players: [misto.players[0]!, farmacia, { ...farmacia, id: "p3", nome: "Padaria" }],
    };
    expect(cabecalhoTk(tres, false).subtitulo).toBe(
      "Chave na mão para Academia Gaviões · Farmacia, Padaria seguem em Shell",
    );
  });
  it("texto: o título do Turn Key e a linha de quem segue em Shell", () => {
    const t = textoBts(misto, calcularPrimario(misto), cab, false, calcularSecundario(misto));
    expect(t).toContain("PROPOSTA 2 — TURN KEY PARA ACADEMIA GAVIÕES\nChave na mão para Academia Gaviões · Farmacia segue em Shell");
    expect(t).not.toContain("demais em Shell");
  });
  it("texto: rateio desligado vira LOCATÁRIOS com a construção de cada um", () => {
    const e: BtsEntrada = { ...misto, documento: { ...DOCUMENTO_PADRAO, rateio: false } };
    const t = textoBts(e, calcularPrimario(e), cab, false, calcularSecundario(e));
    expect(t).not.toContain("RATEIO ENTRE PLAYERS");
    expect(t).toContain("LOCATÁRIOS\n— Academia Gaviões: 1.620 m² · entrega Os dois\n— Farmacia: 300 m² · entrega Shell");
  });
  it("texto: rateio desligado com um player só não inventa bloco", () => {
    const e: BtsEntrada = { ...base, players: [gavioes], documento: { ...DOCUMENTO_PADRAO, rateio: false } };
    const t = textoBts(e, calcularPrimario(e), cab, false);
    expect(t).not.toContain("LOCATÁRIO");
  });
});

describe("o aluguel é o dado — a taxa é consequência (16/09)", () => {
  // Vila das Mercês: ele digitou 34.485 com o terreno fora da conta; quando o terreno entrou, a taxa gravada
  // (0,95 %) sobre a base nova dava 76.850. Agora o 34.485 fica e a taxa cai.
  const mercês: BtsEntrada = {
    ...base,
    areaTerreno: 1296,
    valorTerreno: 5_000_000,
    entrega: "ambas",
    custoObraTurnKey: 3000,
    players: [
      { ...gavioes, nome: "Academia", construcao: 1650, terrenoOcupado: 0, taxa: 0.95, aluguel: 34_485, aluguelTurnKey: 49_500, entrega: "ambas" },
      { ...farmacia, nome: "Player 2", construcao: 200, terrenoOcupado: 0, taxa: 5.91, aluguel: 26_000, entrega: "shell" },
    ],
  };
  it("aluguel gravado vence; a taxa sai de aluguel ÷ investimento", () => {
    const r = calcularPrimario(mercês);
    expect(r.players[0]!.aluguel).toBe(34_485);
    expect(r.players[0]!.aluguelFixo).toBe(true);
    expect(r.players[0]!.investimento).toBeCloseTo(8_089_459.46, 0);
    expect(r.players[0]!.taxa).toBeCloseTo((34_485 / 8_089_459.46) * 100, 4); // 0,426 %
    expect(r.players[1]!.aluguel).toBe(26_000);
    expect(r.aluTotal).toBe(60_485);
    expect(r.yieldMensal).toBeCloseTo(60_485 / r.invTotal, 9);
  });
  it("a base muda, o aluguel não: tirar o terreno da conta não mexe no 34.485", () => {
    const semTerreno = calcularPrimario({ ...mercês, valorTerreno: 0 });
    expect(semTerreno.players[0]!.aluguel).toBe(34_485);
    expect(semTerreno.players[0]!.taxa).toBeCloseTo((34_485 / 3_630_000) * 100, 4); // 0,95 %
  });
  it("sem aluguel gravado, vale o de sempre: investimento × taxa", () => {
    const r = calcularPrimario(base);
    expect(r.players[0]!.aluguelFixo).toBe(false);
    expect(r.players[0]!.aluguel).toBeCloseTo((r.players[0]!.investimento * 0.8) / 100, 6);
    expect(r.players[0]!.taxa).toBeCloseTo(0.8, 9);
  });
  it("cenários: «Os dois» usa o aluguel Shell no Shell e o Turn Key no Turn Key; só-Shell mantém o dele nos dois", () => {
    const r = calcularPrimario(mercês);
    const t = calcularSecundario(mercês)!;
    expect(r.players[0]!.aluguel).toBe(34_485);
    expect(t.players[0]!.aluguel).toBe(49_500);
    expect(r.players[1]!.aluguel).toBe(26_000);
    expect(t.players[1]!.aluguel).toBe(26_000);
    expect(t.aluTotal).toBe(75_500);
  });
  it("aluguelNoCenario: só-Turn-Key usa o Turn Key (ou o Shell na falta); «Os dois» sem TK gravado volta à taxa", () => {
    const soTk = { ...gavioes, entrega: "turnkey" as const, aluguel: 1000, aluguelTurnKey: 2000 };
    expect(aluguelNoCenario(base, soTk, "shell")).toBe(2000);
    expect(aluguelNoCenario(base, { ...soTk, aluguelTurnKey: null }, "turnkey")).toBe(1000);
    expect(aluguelNoCenario(base, { ...gavioes, entrega: "ambas", aluguel: 1000 }, "turnkey")).toBeNull();
  });
  it("normalizeEntrada: aluguel entra; negativo ou lixo vira null", () => {
    const n = normalizeEntrada({
      ...base,
      players: [{ ...gavioes, aluguel: 34_485, aluguelTurnKey: -1 }, { ...farmacia, aluguel: "x" }],
    });
    expect(n.players[0]!.aluguel).toBe(34_485);
    expect(n.players[0]!.aluguelTurnKey).toBeNull();
    expect(n.players[1]!.aluguel).toBeNull();
  });
  it("taxaCelula lê a taxa efetiva do resultado — par quando o Turn Key difere", () => {
    const r = calcularPrimario(mercês);
    const t = calcularSecundario(mercês)!;
    expect(taxaCelula(r.players[1]!, t.players[1]!)).toBe("2,65%"); // 26.000 ÷ 980.541 nos dois cenários
    expect(taxaCelula(r.players[0]!, t.players[0]!)).toMatch(/^0,43% \/ 0,5\d%$/);
  });
});
