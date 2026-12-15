import { describe, it, expect, vi, afterEach } from "vitest";
import {
  ehVencimentoPresumivel,
  ehParcelaPresumidaPaga,
  presumirBaixas,
  hojeSaoPaulo,
  horaSaoPaulo,
  diasEntreDatas,
  idadeDaPosicao,
  DIAS_POSICAO_ENVELHECIDA,
  DIAS_PRESUNCAO_MAXIMA,
  type ContratoPosicao,
  type ParcelaBaixa,
} from "../baixaPorVencimento";

const C = (id: string, posicao: string | null, status = "ativo"): ContratoPosicao =>
  ({ id, status, saldo_devedor_em: posicao });

const P = (id: string, fid: string, vencimento: string, status = "a_pagar", valor = 100, amort = 60, enc = 40, saldo = 99): ParcelaBaixa =>
  ({ id, financiamento_id: fid, vencimento, status, valor_parcela: valor, amortizacao: amort, encargos_remuneratorios: enc, saldo_atual: saldo });

describe("ehVencimentoPresumivel", () => {
  it("vencida exatamente na data da posição → NÃO presume (o banco diz que está aberta)", () => {
    expect(ehVencimentoPresumivel("2026-08-05", "2026-08-05", "2026-08-21")).toBe(false);
  });
  it("vencida antes da posição → NÃO presume", () => {
    expect(ehVencimentoPresumivel("2026-08-05", "2026-08-04", "2026-08-21")).toBe(false);
  });
  it("vencida no dia seguinte à posição → presume", () => {
    expect(ehVencimentoPresumivel("2026-08-05", "2026-08-06", "2026-08-21")).toBe(true);
  });
  it("vencendo hoje → presume (o débito do dia já aconteceu)", () => {
    expect(ehVencimentoPresumivel("2026-08-05", "2026-08-21", "2026-08-21")).toBe(true);
  });
  it("vencendo amanhã → NÃO presume", () => {
    expect(ehVencimentoPresumivel("2026-08-05", "2026-08-22", "2026-08-21")).toBe(false);
  });
  it("contrato sem posição do banco → nunca presume", () => {
    expect(ehVencimentoPresumivel(null, "2026-08-06", "2026-08-21")).toBe(false);
  });
});

describe("ehParcelaPresumidaPaga — as quatro condições juntas", () => {
  it("caso feliz", () => {
    expect(ehParcelaPresumidaPaga(P("p", "c", "2026-08-09"), C("c", "2026-08-05"), "2026-08-21")).toBe(true);
  });
  it("contrato inativo → ignorado", () => {
    expect(ehParcelaPresumidaPaga(P("p", "c", "2026-08-09"), C("c", "2026-08-05", "quitado"), "2026-08-21")).toBe(false);
  });
  it("parcela já 'paga' → ignorada (fato do banco, não presunção)", () => {
    expect(ehParcelaPresumidaPaga(P("p", "c", "2026-08-09", "paga"), C("c", "2026-08-05"), "2026-08-21")).toBe(false);
  });
  it("parcela 'quitada_antecipado' → ignorada", () => {
    expect(ehParcelaPresumidaPaga(P("p", "c", "2026-08-09", "quitada_antecipado"), C("c", "2026-08-05"), "2026-08-21")).toBe(false);
  });
  it("parcela 'paga_parcial' → ignorada", () => {
    expect(ehParcelaPresumidaPaga(P("p", "c", "2026-08-09", "paga_parcial"), C("c", "2026-08-05"), "2026-08-21")).toBe(false);
  });
});

describe("presumirBaixas — agregados", () => {
  it("soma tudo e devolve o último vencimento presumido", () => {
    const r = presumirBaixas(
      [C("a", "2026-08-05"), C("b", "2026-08-05")],
      [
        P("p1", "a", "2026-08-09", "a_pagar", 4393.18, 2528.48, 1864.70, 4382.46),
        P("p2", "b", "2026-08-19", "a_pagar", 9846.72, 4688.99, 5157.73, 9775.85),
        P("p3", "a", "2026-09-09"), // futura: fora
        P("p4", "b", "2026-08-05"), // na posição: fora
      ],
      "2026-08-21",
    );
    expect(r.quantidade).toBe(2);
    expect(r.valorParcela).toBeCloseTo(14239.9, 2);
    expect(r.amortizacao).toBeCloseTo(7217.47, 2);
    expect(r.encargos).toBeCloseTo(7022.43, 2);
    expect(r.saldoAtual).toBeCloseTo(14158.31, 2);
    expect(r.ultimoVencimento).toBe("2026-08-19");
    expect(r.ids).toEqual(["p1", "p2"]);
  });

  it("vazio quando nada se qualifica", () => {
    const r = presumirBaixas([C("a", null)], [P("p1", "a", "2026-08-09")], "2026-08-21");
    expect(r.quantidade).toBe(0);
    expect(r.ultimoVencimento).toBeNull();
    expect(r.ids).toEqual([]);
  });

  it("nunca presume quando hoje é anterior à posição do banco", () => {
    const r = presumirBaixas([C("a", "2026-08-05")], [P("p1", "a", "2026-08-06")], "2026-08-04");
    expect(r.quantidade).toBe(0);
  });
});

describe("hojeSaoPaulo — a data não é UTC", () => {
  afterEach(() => vi.useRealTimers());

  it("23h em UTC ainda é o mesmo dia em São Paulo (não vira amanhã)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T23:30:00Z")); // 20h30 em SP
    expect(hojeSaoPaulo()).toBe("2026-08-21");
  });

  it("depois das 3h UTC (meia-noite em SP) vira o dia seguinte", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-22T03:00:00Z")); // 00h00 em SP
    expect(hojeSaoPaulo()).toBe("2026-08-22");
  });

  it("02h59 UTC ainda é ontem em SP", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-22T02:59:00Z")); // 23h59 do dia 21 em SP
    expect(hojeSaoPaulo()).toBe("2026-08-21");
  });
});

describe("freio da presunção — 45 dias avisa, 90 dias para", () => {
  // Posição fixa em 05/08/2026; as datas abaixo foram conferidas no calendário.
  const EM = "2026-08-05";

  it("diasEntreDatas conta dias de calendário entre datas ISO", () => {
    expect(diasEntreDatas(EM, EM)).toBe(0);
    expect(diasEntreDatas(EM, "2026-09-18")).toBe(44);
    expect(diasEntreDatas(EM, "2026-11-04")).toBe(91);
    expect(diasEntreDatas("2026-09-01", EM)).toBe(-27); // hoje antes da posição: negativo
  });

  it("sem posição do banco, idade é null", () => {
    expect(idadeDaPosicao(null, "2026-09-18")).toBeNull();
    expect(idadeDaPosicao(undefined, "2026-09-18")).toBeNull();
  });

  it("44 dias: presume e NÃO avisa", () => {
    const hoje = "2026-09-18";
    expect(idadeDaPosicao(EM, hoje)).toBe(44);
    expect(idadeDaPosicao(EM, hoje)!).toBeLessThan(DIAS_POSICAO_ENVELHECIDA);
    expect(ehVencimentoPresumivel(EM, "2026-09-09", hoje)).toBe(true);
  });

  it("46 dias: presume e avisa", () => {
    const hoje = "2026-09-20";
    expect(idadeDaPosicao(EM, hoje)).toBe(46);
    expect(idadeDaPosicao(EM, hoje)!).toBeGreaterThanOrEqual(DIAS_POSICAO_ENVELHECIDA);
    expect(ehVencimentoPresumivel(EM, "2026-09-09", hoje)).toBe(true);
  });

  it("89 dias: ainda presume (último dia antes do teto)", () => {
    const hoje = "2026-11-02";
    expect(idadeDaPosicao(EM, hoje)).toBe(89);
    expect(ehVencimentoPresumivel(EM, "2026-10-09", hoje)).toBe(true);
  });

  it("91 dias: NÃO presume mais — o contrato volta ao número cru do banco", () => {
    const hoje = "2026-11-04";
    expect(idadeDaPosicao(EM, hoje)).toBe(91);
    expect(idadeDaPosicao(EM, hoje)!).toBeGreaterThan(DIAS_PRESUNCAO_MAXIMA);
    expect(ehVencimentoPresumivel(EM, "2026-10-09", hoje)).toBe(false);
  });

  it("o teto não quebra a regra normal: perto da posição tudo continua igual", () => {
    expect(ehVencimentoPresumivel(EM, "2026-08-05", "2026-08-21")).toBe(false); // na posição
    expect(ehVencimentoPresumivel(EM, "2026-08-06", "2026-08-21")).toBe(true);  // dia seguinte
  });
});

describe("horaSaoPaulo — a hora não é a do servidor", () => {
  it("20h30 UTC é 17h30 em São Paulo", () => {
    expect(horaSaoPaulo(new Date("2026-08-21T20:30:00Z"))).toBe("17:30");
  });

  it("02h59 UTC ainda é 23h59 do dia anterior em São Paulo", () => {
    expect(horaSaoPaulo(new Date("2026-08-22T02:59:00Z"))).toBe("23:59");
  });

  // Este é o arame: sem `timeZone` explícito, o mesmo instante virava "20:30"
  // num servidor em UTC — que é onde a Vercel roda, e onde `TZ` é nome
  // reservado e não pode ser trocada.
  it("não muda quando o fuso do processo muda", () => {
    const antes = process.env.TZ;
    try {
      process.env.TZ = "UTC";
      const emUtc = horaSaoPaulo(new Date("2026-08-21T20:30:00Z"));
      process.env.TZ = "America/Sao_Paulo";
      const emSp = horaSaoPaulo(new Date("2026-08-21T20:30:00Z"));
      expect(emUtc).toBe("17:30");
      expect(emUtc).toBe(emSp);
    } finally {
      process.env.TZ = antes;
    }
  });
});
