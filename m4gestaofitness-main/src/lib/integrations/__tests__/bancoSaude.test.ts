import { describe, expect, it } from "vitest";
import {
  chaveDre,
  chaveMes,
  correspondeBusca,
  deslocarMes,
  destinosPara,
  diasAte,
  faixaCompetencia,
  fmtCnpj,
  fmtDataBR,
  fmtDuracao,
  fmtRelativo,
  intervaloIds,
  janelaMes,
  nivelCertificado,
  nivelExecucao,
  nivelPedido,
  nivelSincronizacao,
  normalizarBusca,
  pedidoEsquecido,
  piorNivel,
  rotuloDestino,
  rotuloPedido,
  rotuloStatus,
  tiraMeses,
  valorDaBusca,

} from "../banco";

// 15h UTC = 12h em São Paulo (UTC-3): a data SP é estável nos testes.
const AGORA = new Date("2026-08-21T15:00:00Z");

describe("nivelCertificado", () => {
  it("sem validade cadastrada é âmbar (o aviso não funciona sem ela)", () => {
    expect(nivelCertificado(null, AGORA)).toBe("ambar");
  });
  it("mais de 30 dias é verde", () => {
    expect(nivelCertificado("2026-09-21", AGORA)).toBe("verde"); // 31 dias
    expect(nivelCertificado("2026-11-21", AGORA)).toBe("verde"); // caso real: 92 dias
  });
  it("de 30 a 0 dias é âmbar", () => {
    expect(nivelCertificado("2026-09-20", AGORA)).toBe("ambar"); // exatos 30
    expect(nivelCertificado("2026-08-21", AGORA)).toBe("ambar"); // vence hoje
  });
  it("vencido é vermelho", () => {
    expect(nivelCertificado("2026-08-20", AGORA)).toBe("vermelho");
    expect(nivelCertificado("2025-01-01", AGORA)).toBe("vermelho");
  });
});

describe("nivelSincronizacao", () => {
  it("nunca sincronizou é neutro, não vermelho", () => {
    expect(nivelSincronizacao(null, AGORA)).toBe("neutro");
  });
  it("menos de 36h é verde", () => {
    expect(nivelSincronizacao("2026-08-21T14:00:00Z", AGORA)).toBe("verde"); // 1h
    expect(nivelSincronizacao("2026-08-20T04:00:01Z", AGORA)).toBe("verde"); // ~35h
  });
  it("de 36h a 72h é âmbar", () => {
    expect(nivelSincronizacao("2026-08-20T03:00:00Z", AGORA)).toBe("ambar"); // exatas 36h
    expect(nivelSincronizacao("2026-08-18T15:00:00Z", AGORA)).toBe("ambar"); // exatas 72h
  });
  it("mais de 72h é vermelho", () => {
    expect(nivelSincronizacao("2026-08-18T14:59:59Z", AGORA)).toBe("vermelho");
    expect(nivelSincronizacao("2026-08-01T00:00:00Z", AGORA)).toBe("vermelho");
  });
});

describe("nivelExecucao", () => {
  it("mapeia status para o semáforo", () => {
    expect(nivelExecucao("ok")).toBe("verde");
    expect(nivelExecucao("parcial")).toBe("ambar");
    expect(nivelExecucao("erro")).toBe("vermelho");
    expect(nivelExecucao("rodando")).toBe("neutro");
  });
});

describe("piorNivel", () => {
  it("vermelho manda em tudo, âmbar manda em verde e neutro", () => {
    expect(piorNivel(["verde", "neutro"])).toBe("verde");
    expect(piorNivel(["verde", "ambar", "neutro"])).toBe("ambar");
    expect(piorNivel(["ambar", "vermelho", "verde"])).toBe("vermelho");
    expect(piorNivel([])).toBe("neutro");
  });
});

describe("diasAte", () => {
  it("conta dias de calendário, não horas", () => {
    expect(diasAte("2026-08-21", AGORA)).toBe(0);
    expect(diasAte("2026-08-22", AGORA)).toBe(1);
    expect(diasAte("2026-08-20", AGORA)).toBe(-1);
    expect(diasAte("2026-11-21", AGORA)).toBe(92);
  });
});

describe("fmtRelativo", () => {
  it("formata minutos, horas e dias", () => {
    expect(fmtRelativo("2026-08-21T14:58:00Z", AGORA)).toBe("há 2 min");
    expect(fmtRelativo("2026-08-21T12:00:00Z", AGORA)).toBe("há 3 horas");
    expect(fmtRelativo("2026-08-21T14:00:00Z", AGORA)).toBe("há 1 hora");
    expect(fmtRelativo("2026-08-18T15:00:00Z", AGORA)).toBe("há 3 dias");
    expect(fmtRelativo("2026-08-21T15:00:00Z", AGORA)).toBe("agora mesmo");
  });
});

describe("fmtDuracao", () => {
  it("formata segundos, minutos e horas", () => {
    expect(fmtDuracao("2026-08-21T10:00:00Z", "2026-08-21T10:00:45Z")).toBe("45 s");
    expect(fmtDuracao("2026-08-21T10:00:00Z", "2026-08-21T10:02:10Z")).toBe("2 min 10 s");
    expect(fmtDuracao("2026-08-21T10:00:00Z", "2026-08-21T10:02:00Z")).toBe("2 min");
    expect(fmtDuracao("2026-08-21T10:00:00Z", "2026-08-21T11:03:00Z")).toBe("1 h 3 min");
    expect(fmtDuracao("2026-08-21T10:00:00Z", null)).toBe("em andamento");
  });
});

describe("fmtCnpj", () => {
  it("formata 14 dígitos e preserva o inesperado", () => {
    expect(fmtCnpj("58158083000121")).toBe("58.158.083/0001-21");
    expect(fmtCnpj("58.158.083/0001-21")).toBe("58.158.083/0001-21");
    expect(fmtCnpj("123")).toBe("123");
  });
});

describe("fmtDataBR e rotuloStatus", () => {
  it("data ISO vira dd/mm/aaaa sem conversão de fuso", () => {
    expect(fmtDataBR("2026-11-21")).toBe("21/11/2026");
  });
  it("rótulos de status em PT-BR", () => {
    expect(rotuloStatus("ok")).toBe("Concluída");
    expect(rotuloStatus("parcial")).toBe("Parcial");
    expect(rotuloStatus("erro")).toBe("Erro");
    expect(rotuloStatus("rodando")).toBe("Em andamento");
  });
});

describe("chaveMes", () => {
  it("corta a coluna date da RPC em ano-mês", () => {
    expect(chaveMes("2026-08-01")).toBe("2026-08");
  });
});

describe("tiraMeses", () => {
  const carregados = [
    { mes: "2026-08-01", linhas: 142 },
    { mes: "2026-07-01", linhas: 414 },
  ];
  const tira = tiraMeses(AGORA, carregados);

  it("devolve 12 meses, do mais recente para o mais antigo", () => {
    expect(tira).toHaveLength(12);
    expect(tira.map((m) => m.chave)).toEqual([
      "2026-08", "2026-07", "2026-06", "2026-05", "2026-04", "2026-03",
      "2026-02", "2026-01", "2025-12", "2025-11", "2025-10", "2025-09",
    ]);
  });

  it("mês corrente termina hoje (a função recusa data futura)", () => {
    expect(tira[0]).toMatchObject({ de: "2026-08-01", ate: "2026-08-21", corrente: true });
  });

  it("meses fechados vão do dia 1 ao último dia", () => {
    expect(tira[1]).toMatchObject({ de: "2026-07-01", ate: "2026-07-31", corrente: false });
    expect(tira[6]).toMatchObject({ chave: "2026-02", ate: "2026-02-28" }); // fevereiro
    expect(tira[11]).toMatchObject({ chave: "2025-09", ate: "2025-09-30" });
  });

  it("casa a contagem da RPC pelo ano-mês; sem linha é vazio (null)", () => {
    expect(tira[0].linhas).toBe(142); // agosto
    expect(tira[1].linhas).toBe(414); // julho
    expect(tira[2].linhas).toBeNull(); // junho vazio
    expect(tira[3].linhas).toBeNull(); // maio vazio
  });

  it("rótulo é mês abreviado/ano", () => {
    expect(tira[0].rotulo).toBe("ago/2026");
    expect(tira[6].rotulo).toBe("fev/2026");
  });
});

describe("rotuloPedido e nivelPedido", () => {
  it("estados da fila em PT-BR", () => {
    expect(rotuloPedido("pendente")).toBe("Na fila");
    expect(rotuloPedido("rodando")).toBe("Rodando");
    expect(rotuloPedido("feito")).toBe("Feito");
    expect(rotuloPedido("erro")).toBe("Erro");
  });
  it("feito é verde, erro é vermelho, o resto é neutro", () => {
    expect(nivelPedido("feito")).toBe("verde");
    expect(nivelPedido("erro")).toBe("vermelho");
    expect(nivelPedido("pendente")).toBe("neutro");
    expect(nivelPedido("rodando")).toBe("neutro");
  });
});

describe("pedidoEsquecido", () => {
  it("pendente há mais de 3 minutos acende o aviso", () => {
    expect(pedidoEsquecido("pendente", "2026-08-21T14:56:59Z", AGORA)).toBe(true);
  });
  it("pendente há 3 minutos ainda não", () => {
    expect(pedidoEsquecido("pendente", "2026-08-21T14:57:00Z", AGORA)).toBe(false);
  });
  it("só se aplica a pendente — rodando por mais tempo não avisa", () => {
    expect(pedidoEsquecido("rodando", "2026-08-21T14:00:00Z", AGORA)).toBe(false);
    expect(pedidoEsquecido("feito", "2026-08-21T14:00:00Z", AGORA)).toBe(false);
  });
});

describe("destinosPara", () => {
  it("só entradas: linha, entrada extra, EVO e não é DRE", () => {
    expect(destinosPara(["CREDITO", "CREDITO"])).toEqual(["linha", "extra", "evo", "fora"]);
  });
  it("só saídas: sem EVO", () => {
    expect(destinosPara(["DEBITO"])).toEqual(["linha", "extra", "fora"]);
  });
  it("mistos: só Linha do DRE ou Não é DRE", () => {
    expect(destinosPara(["CREDITO", "DEBITO"])).toEqual(["linha", "fora"]);
  });
});

describe("rotuloDestino", () => {
  it("extra muda de nome conforme o sinal", () => {
    expect(rotuloDestino("extra", "CREDITO")).toBe("Entrada extra");
    expect(rotuloDestino("extra", "DEBITO")).toBe("Despesa extra");
    expect(rotuloDestino("extra", null)).toBe("Despesa extra");
  });
});

describe("janelaMes", () => {
  it("devolve o mês inteiro em ISO (mes0 0-indexed)", () => {
    expect(janelaMes(2026, 7)).toEqual({ de: "2026-08-01", ate: "2026-08-31" });
  });
  it("fevereiro fecha no dia 28 fora de ano bissexto", () => {
    expect(janelaMes(2026, 1).ate).toBe("2026-02-28");
  });
  it("fevereiro fecha no dia 29 em ano bissexto", () => {
    expect(janelaMes(2028, 1).ate).toBe("2028-02-29");
  });
});

describe("normalizarBusca", () => {
  it("minúsculas e sem acento", () => {
    expect(normalizarBusca("GETNET Soluções")).toBe("getnet solucoes");
    expect(normalizarBusca("PagSeguro CRÉDITO")).toBe("pagseguro credito");
  });
});

describe("correspondeBusca", () => {
  it("busca vazia não filtra nada", () => {
    expect(correspondeBusca({ historico: "PIX RECEBIDO", complemento: "qualquer coisa" }, "")).toBe(true);
    expect(correspondeBusca({ historico: "PIX RECEBIDO", complemento: "" }, "   ")).toBe(true);
  });
  it("casa no histórico sem diferenciar caso nem acento", () => {
    expect(correspondeBusca({ historico: "GETNET SOLUCOES PAGAMENTOS" }, "getnet")).toBe(true);
    expect(correspondeBusca({ historico: "Tarifa Mensalidade Pacote" }, "mensalidade")).toBe(true);
    expect(correspondeBusca({ historico: "Condomínio Ed. Central" }, "condominio")).toBe(true);
    expect(correspondeBusca({ historico: "condominio ed central" }, "Condomínio")).toBe(true);
  });
  it("casa no complemento", () => {
    expect(correspondeBusca({ historico: "TED ENVIADA", complemento: "Condomínio Ed. Central" }, "condominio")).toBe(
      true,
    );
  });
  it("casa no número do documento", () => {
    expect(correspondeBusca({ historico: "PIX ENVIADO", documento: "889717" }, "889717")).toBe(true);
    expect(correspondeBusca({ historico: "PIX ENVIADO", documento: "889717" }, "111111")).toBe(false);
  });
  it("não casa quando o texto não aparece em nenhum campo", () => {
    expect(correspondeBusca({ historico: "PIX RECEBIDO", complemento: "aluguel" }, "getnet")).toBe(false);
  });
  it("complemento nulo não derruba a busca", () => {
    expect(correspondeBusca({ historico: "GETNET SOLUCOES", complemento: null }, "getnet")).toBe(true);
    expect(correspondeBusca({ historico: "PIX RECEBIDO", complemento: null }, "getnet")).toBe(false);
  });
  it("valor inteiro casa pela parte inteira e não pega o dez vezes maior", () => {
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -38000 }, "38000")).toBe(true);
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -38000.49 }, "38000")).toBe(true);
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -380000 }, "38000")).toBe(false);
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -3800 }, "38000")).toBe(false);
  });
  it("valor com centavos casa exato", () => {
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -38000 }, "38.000,00")).toBe(true);
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -38000 }, "R$ 38000,00")).toBe(true);
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -38000.49 }, "38000,00")).toBe(false);
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -1234.56 }, "1234,56")).toBe(true);
  });
  it("termo que não é número não vira busca por valor", () => {
    expect(correspondeBusca({ historico: "ALUGUEL", valor: -38000 }, "38a00")).toBe(false);
  });
  it("lançamento sem valor não casa por valor", () => {
    expect(correspondeBusca({ historico: "ALUGUEL" }, "38000")).toBe(false);
  });
});

describe("valorDaBusca", () => {
  it("interpreta os formatos que uma pessoa digita", () => {
    expect(valorDaBusca("38000")).toEqual({ numero: 38000, comCentavos: false });
    expect(valorDaBusca("38.000,00")).toEqual({ numero: 38000, comCentavos: true });
    expect(valorDaBusca("R$ 1.234,56")).toEqual({ numero: 1234.56, comCentavos: true });
  });
  it("texto não vira número", () => {
    expect(valorDaBusca("aluguel")).toBeNull();
    expect(valorDaBusca("")).toBeNull();
  });
});


describe("chaveDre", () => {
  const grupos = new Set(["rec", "ocup"]);
  it("linha do DRE usa a própria row_id", () => {
    expect(chaveDre("vendas_credito", grupos)).toBe("vendas_credito");
  });
  it("grupo (destino extra) usa a chave sintética __g_", () => {
    expect(chaveDre("rec", grupos)).toBe("__g_rec");
    expect(chaveDre("ocup", grupos)).toBe("__g_ocup");
  });
});

describe("intervaloIds", () => {
  const itens = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  it("intervalo para frente, inclusive nas pontas", () => {
    expect(intervaloIds(itens, "a", "c")).toEqual(["a", "b", "c"]);
  });
  it("intervalo para trás devolve na ordem da lista", () => {
    expect(intervaloIds(itens, "d", "b")).toEqual(["b", "c", "d"]);
  });
  it("alvo fora da lista visível não marca nada", () => {
    expect(intervaloIds(itens, "a", "zzz")).toEqual([]);
  });
  it("âncora fora da lista (filtro a escondeu) marca só o alvo", () => {
    expect(intervaloIds(itens, "zzz", "b")).toEqual(["b"]);
  });
});

// ===== Estado do card de importação (Puxar extrato) =====

import { estadoDoMes, JANELA_BLOQUEIO_MS, type PedidoJanela } from "../banco";

const AGORA_MS = AGORA.getTime();
const MES = { de: "2026-08-01", ate: "2026-08-21" };
const iso = (msAtras: number) => new Date(AGORA_MS - msAtras).toISOString();

function pedido(p: Partial<PedidoJanela> = {}): PedidoJanela {
  return {
    janelaDe: "2026-08-01",
    janelaAte: "2026-08-21",
    status: "pendente",
    pedidoEm: iso(60_000),
    inicio: null,
    fim: null,
    erro: null,
    linhasNovas: null,
    linhasRepetidas: null,
    ...p,
  };
}

describe("estadoDoMes", () => {
  it("sem pedidos: normal, sem cooldown", () => {
    expect(estadoDoMes(MES, [], AGORA_MS)).toEqual({ estado: { tipo: "normal" }, cooldownMs: 0 });
  });

  it("fim e início nulos: na fila, segundos contados do pedido", () => {
    const r = estadoDoMes(MES, [pedido({ pedidoEm: iso(12_000) })], AGORA_MS);
    expect(r.estado).toEqual({ tipo: "fila", segundos: 12 });
    expect(r.cooldownMs).toBeGreaterThan(0);
  });

  it("início preenchido e fim nulo: lendo, segundos contados do início, janela exposta", () => {
    const r = estadoDoMes(MES, [pedido({ status: "rodando", inicio: iso(6_000) })], AGORA_MS);
    expect(r.estado).toEqual({ tipo: "lendo", segundos: 6, de: "2026-08-01", ate: "2026-08-21" });
  });

  it("feito há poucos segundos: mostra a contagem nova", () => {
    const r = estadoDoMes(
      MES,
      [pedido({ status: "feito", inicio: iso(9_000), fim: iso(4_000), linhasNovas: 318, linhasRepetidas: 0 })],
      AGORA_MS,
    );
    expect(r.estado).toEqual({ tipo: "feito", novas: 318, repetidas: 0 });
  });

  it("feito há mais de 10s: volta ao normal, mas o cooldown de 10 min continua", () => {
    const r = estadoDoMes(MES, [pedido({ status: "feito", inicio: iso(40_000), fim: iso(30_000) })], AGORA_MS);
    expect(r.estado).toEqual({ tipo: "normal" });
    expect(r.cooldownMs).toBeGreaterThan(0);
  });

  it("erro recente: 'Não deu' com o tempo total (fila + leitura) e a mensagem", () => {
    const r = estadoDoMes(
      MES,
      [pedido({ status: "erro", pedidoEm: iso(35_000), inicio: iso(6_000), fim: iso(0), erro: "certificado expirado" })],
      AGORA_MS,
    );
    expect(r.estado).toEqual({ tipo: "erro", segundos: 35, mensagem: "certificado expirado" });
    // Retentar depois de erro também espera os 10 minutos.
    expect(r.cooldownMs).toBeGreaterThan(0);
  });

  it("erro há mais de 10 min: card normal e botão livre", () => {
    const r = estadoDoMes(
      MES,
      [pedido({ status: "erro", pedidoEm: iso(11 * 60_000), fim: iso(10 * 60_000), erro: "x" })],
      AGORA_MS,
    );
    expect(r.estado).toEqual({ tipo: "normal" });
    expect(r.cooldownMs).toBe(0);
  });

  it("dois em andamento cruzando o mês: manda o mais recente", () => {
    const r = estadoDoMes(
      MES,
      [
        pedido({ pedidoEm: iso(60_000) }), // na fila, mais antigo
        pedido({ status: "rodando", pedidoEm: iso(30_000), inicio: iso(6_000) }), // lendo, mais recente
      ],
      AGORA_MS,
    );
    expect(r.estado.tipo).toBe("lendo");
  });

  it("pedido de período personalizado que cruza o mês conta para estado e cooldown", () => {
    const r = estadoDoMes(
      MES,
      [pedido({ janelaDe: "2026-08-15", janelaAte: "2026-08-18", pedidoEm: iso(8_000) })],
      AGORA_MS,
    );
    expect(r.estado).toEqual({ tipo: "fila", segundos: 8 });
    expect(r.cooldownMs).toBeGreaterThan(0);
  });

  it("pedido de outro mês não afasta o card nem trava o botão", () => {
    const r = estadoDoMes(
      MES,
      [pedido({ janelaDe: "2026-07-01", janelaAte: "2026-07-31", pedidoEm: iso(5_000) })],
      AGORA_MS,
    );
    expect(r).toEqual({ estado: { tipo: "normal" }, cooldownMs: 0 });
  });

  it("cooldown zera quando o último pedido da janela completa 10 minutos", () => {
    const r = estadoDoMes(MES, [pedido({ pedidoEm: iso(JANELA_BLOQUEIO_MS), fim: iso(60_000), status: "feito" })], AGORA_MS);
    expect(r.cooldownMs).toBe(0);
  });
});

describe("deslocarMes", () => {
  it("anda para trás cruzando o ano", () => {
    expect(deslocarMes(2026, 0, -1)).toEqual({ ano: 2025, mes: 11 });
    expect(deslocarMes(2026, 6, -6)).toEqual({ ano: 2026, mes: 0 });
  });
  it("anda para frente cruzando o ano", () => {
    expect(deslocarMes(2026, 11, 1)).toEqual({ ano: 2027, mes: 0 });
    expect(deslocarMes(2026, 6, 7)).toEqual({ ano: 2027, mes: 1 });
  });
  it("delta zero devolve o mesmo mês", () => {
    expect(deslocarMes(2026, 5, 0)).toEqual({ ano: 2026, mes: 5 });
  });
});

describe("faixaCompetencia", () => {
  it("um lançamento em julho: 6 antes até 1 depois — jan/2026 a ago/2026", () => {
    // O caso real: boleto da franqueadora de junho pago em 01/07.
    expect(faixaCompetencia(["2026-07-01"])).toEqual({
      minAno: 2026, minMes: 0, maxAno: 2026, maxMes: 7,
    });
  });
  it("vários lançamentos no mesmo mês dão a mesma faixa", () => {
    expect(faixaCompetencia(["2026-07-01", "2026-07-27"])).toEqual({
      minAno: 2026, minMes: 0, maxAno: 2026, maxMes: 7,
    });
  });
  it("cruza o ano para trás e para frente", () => {
    // jan/2026 − 6 = jul/2025; jan/2026 + 1 = fev/2026.
    expect(faixaCompetencia(["2026-01-15"])).toEqual({
      minAno: 2025, minMes: 6, maxAno: 2026, maxMes: 1,
    });
    // dez/2026 + 1 = jan/2027.
    expect(faixaCompetencia(["2026-12-20"])).toEqual({
      minAno: 2026, minMes: 5, maxAno: 2027, maxMes: 0,
    });
  });
  it("seleção espalhada usa o mais antigo e o mais recente", () => {
    // jun − 6 = dez/2025; ago + 1 = set/2026.
    expect(faixaCompetencia(["2026-08-05", "2026-06-10"])).toEqual({
      minAno: 2025, minMes: 11, maxAno: 2026, maxMes: 8,
    });
  });
  it("o mês da tela (mês do lançamento) está sempre dentro da faixa", () => {
    const f = faixaCompetencia(["2026-07-27"]);
    const v = 2026 * 12 + 6;
    expect(v).toBeGreaterThanOrEqual(f.minAno * 12 + f.minMes);
    expect(v).toBeLessThanOrEqual(f.maxAno * 12 + f.maxMes);
  });
  it("sem seleção, faixa nula — nenhuma competência é válida", () => {
    expect(faixaCompetencia([])).toEqual({ minAno: 0, minMes: 0, maxAno: 0, maxMes: 0 });
  });
});
