import { describe, expect, it } from "vitest";
import {
  SNAPSHOT_VAZIO, colunasDoSnapshot, distribuivelDe, snapshotDaLinha, snapshotDoMes, somarSnapshots,
  type Snapshot,
} from "../snapshot";
import { dfcDoMes, type LinhaDeCaixa } from "../../caixa/dfc";
import { calcMonth } from "../../schema";

const l = (p: Partial<LinhaDeCaixa> & { valor: number }): LinhaDeCaixa => ({
  data: p.data ?? "2026-09-10",
  valor: p.valor,
  entrou: p.entrou ?? false,
  balde: p.balde ?? "operacao",
  rowId: p.rowId ?? null,
  juros: p.juros,
});

const summary = { receitaBruta: 459366.17, receitaLiquida: 424490.79, despesaTotal: 316190.48, resultado: 143175.69 };

// ════════════════════════════════════════════════════════════════════════
// 🔴 O DISTRIBUÍVEL: o menor entre o lucro e o caixa livre, nunca negativo,
//    e «não sei» quando o caixa ou a reserva não foram medidos (§3).
// ════════════════════════════════════════════════════════════════════════
describe("distribuivelDe", () => {
  it("caixa livre maior que o lucro → o lucro manda", () => {
    expect(distribuivelDe(143175.69, 150618.33, 0)).toBe(143175.69);
  });

  it("caixa livre menor que o lucro → o caixa livre manda (caixa gerado − reserva)", () => {
    expect(distribuivelDe(143175.69, 150618.33, 13574.98)).toBe(137043.35);
  });

  it("nunca negativo: prejuízo → 0; caixa consumido → 0", () => {
    expect(distribuivelDe(-10_000, 50_000, 1_000)).toBe(0);
    expect(distribuivelDe(50_000, -10_000, 1_000)).toBe(0);
    expect(distribuivelDe(50_000, 1_000, 5_000)).toBe(0);
  });

  it("caixa null → null (não zero); reserva null → null (não zero)", () => {
    expect(distribuivelDe(143175.69, null, 0)).toBeNull();
    expect(distribuivelDe(143175.69, 150618.33, null)).toBeNull();
    expect(distribuivelDe(143175.69, null, null)).toBeNull();
  });
});

describe("snapshotDoMes", () => {
  it("com DFC: os quatro da DRE, os quatro do caixa, a reserva e o distribuível", () => {
    const dfc = {
      recebimentos: { linhas: [], total: 425531.66, temNumero: true },
      pagamentos: { linhas: [], total: 271698.47, temNumero: true },
      caixaGerado: 150618.33,
      reserva: 13574.98,
    };
    const s = snapshotDoMes({ summary, dfc, ponta: { estado: "medido", valor: 248490.72, data: "2026-10-01" } });
    expect(s).toEqual<Snapshot>({
      receitaBruta: 459366.17,
      receitaLiquida: 424490.79,
      despesaTotal: 316190.48,
      resultado: 143175.69,
      recebimentos: 425531.66,
      pagamentos: 271698.47,
      caixaGerado: 150618.33,
      saldoFechamento: 248490.72,
      reserva: 13574.98,
      distribuivel: 137043.35,
    });
  });

  it("sem DFC (sem conta, sem extrato): a DRE vem; o caixa e o distribuível ficam null — nunca zero", () => {
    const s = snapshotDoMes({ summary, dfc: null });
    expect(s.resultado).toBe(143175.69);
    expect(s.recebimentos).toBeNull();
    expect(s.pagamentos).toBeNull();
    expect(s.caixaGerado).toBeNull();
    expect(s.saldoFechamento).toBeNull();
    expect(s.reserva).toBeNull();
    expect(s.distribuivel).toBeNull();
  });

  it("DFC com Salários em branco (reserva null): o caixa vem, o distribuível não", () => {
    const dfc = {
      recebimentos: { linhas: [], total: 100, temNumero: true },
      pagamentos: { linhas: [], total: 40, temNumero: true },
      caixaGerado: 60,
      reserva: null,
    };
    const s = snapshotDoMes({ summary: { ...summary, resultado: 50 }, dfc });
    expect(s.caixaGerado).toBe(60);
    expect(s.reserva).toBeNull();
    expect(s.distribuivel).toBeNull();
  });

  it("ponta «nao-sei» → saldo null; ponta anotada vale como número", () => {
    const dfc = { recebimentos: { linhas: [], total: 1, temNumero: true }, pagamentos: { linhas: [], total: 0, temNumero: false }, caixaGerado: 1, reserva: 0 };
    expect(snapshotDoMes({ summary, dfc, ponta: { estado: "nao-sei" } }).saldoFechamento).toBeNull();
    expect(snapshotDoMes({ summary, dfc, ponta: { estado: "anotado", valor: 10, data: "2026-10-01", fonte: "x" } }).saldoFechamento).toBe(10);
  });

  it("⭐ com a DFC de verdade: o snapshot lê os mesmos números que dfcDoMes e calcMonth dão", () => {
    const entries = { vendas: 100_000, salarios: 30_000, deprec_equip: 5_000 };
    const linhas = [
      l({ valor: 90_000, entrou: true, rowId: "vendas" }),
      l({ valor: 20_000, rowId: "salarios" }),
      l({ valor: 8_000, rowId: "investimentos" }),
    ];
    const dfc = dfcDoMes({ linhas, entries, month: 8, salarios: "valor", aReceber: { mes: null, anterior: null } });
    const resumo = calcMonth(entries, 8, []);
    const s = snapshotDoMes({ summary: resumo, dfc });
    expect(s.resultado).toBe(Math.round(resumo.resultado * 100) / 100);
    expect(s.recebimentos).toBe(90_000);
    expect(s.pagamentos).toBe(20_000);
    expect(s.caixaGerado).toBe(dfc.caixaGerado);
    expect(s.reserva).toBe(dfc.reserva);
    expect(s.distribuivel).toBe(distribuivelDe(s.resultado, dfc.caixaGerado, dfc.reserva));
  });
});

describe("a linha do banco ↔ o snapshot", () => {
  it("snapshot_em nulo é «não há snapshot» (mês fechado antes do registro do caixa) → null", () => {
    expect(snapshotDaLinha({ ...SNAPSHOT_VAZIO })).toBeNull();
    expect(snapshotDaLinha(null)).toBeNull();
    expect(snapshotDaLinha({ resultado: 10, snapshot_em: null })).toBeNull();
  });

  it("numeric chega como string do Postgres e vira número; caixa nulo continua nulo", () => {
    const s = snapshotDaLinha({
      receita_bruta: "459366.17", receita_liquida: "424490.79", despesa_total: "316190.48", resultado: "143175.69",
      recebimentos: null, pagamentos: null, caixa_gerado: null, saldo_fechamento: null, reserva: null, distribuivel: null,
      snapshot_em: "2026-09-15T22:00:00Z",
    });
    expect(s?.receitaBruta).toBe(459366.17);
    expect(s?.resultado).toBe(143175.69);
    expect(s?.caixaGerado).toBeNull();
    expect(s?.distribuivel).toBeNull();
  });

  it("🔴 gravar e limpar tocam a MESMA lista de colunas — nada fica para trás na reabertura", () => {
    const s = snapshotDoMes({ summary, dfc: null });
    const gravadas = Object.keys(colunasDoSnapshot(s, "2026-09-15T22:00:00Z")).sort();
    const limpas = Object.keys(SNAPSHOT_VAZIO).sort();
    expect(gravadas).toEqual(limpas);
    expect(Object.values(SNAPSHOT_VAZIO).every((v) => v === null)).toBe(true);
  });

  it("ida e volta: colunasDoSnapshot → snapshotDaLinha devolve o mesmo snapshot", () => {
    const dfc = { recebimentos: { linhas: [], total: 100, temNumero: true }, pagamentos: { linhas: [], total: 40, temNumero: true }, caixaGerado: 60, reserva: 5 };
    const s = snapshotDoMes({ summary, dfc, ponta: { estado: "medido", valor: 999, data: "2026-10-01" } });
    expect(snapshotDaLinha(colunasDoSnapshot(s, "2026-09-15T22:00:00Z"))).toEqual(s);
  });
});

describe("somarSnapshots (Período/Anual)", () => {
  const a: Snapshot = { receitaBruta: 100, receitaLiquida: 90, despesaTotal: 60, resultado: 30, recebimentos: 95, pagamentos: 55, caixaGerado: 40, saldoFechamento: 500, reserva: 5, distribuivel: 30 };
  const b: Snapshot = { receitaBruta: 200, receitaLiquida: 180, despesaTotal: 150, resultado: 30, recebimentos: 190, pagamentos: 170, caixaGerado: 20, saldoFechamento: 520, reserva: 5, distribuivel: 15 };

  it("DRE soma; caixa soma; distribuível é a soma dos mensais (teto por mês), saldo é o do último", () => {
    const s = somarSnapshots([a, b]);
    expect(s.resultado).toBe(60);
    expect(s.caixaGerado).toBe(60);
    expect(s.distribuivel).toBe(45);
    expect(s.saldoFechamento).toBe(520);
    expect(s.meses).toBe(2);
    expect(s.mesesSemCaixa).toBe(0);
    expect(s.mesesSemReserva).toBe(0);
  });

  it("um mês sem caixa → o caixa e o distribuível do período ficam null e a contagem diz quantos", () => {
    const semCaixa: Snapshot = { ...b, recebimentos: null, pagamentos: null, caixaGerado: null, reserva: null, distribuivel: null };
    const s = somarSnapshots([a, semCaixa]);
    expect(s.resultado).toBe(60);
    expect(s.caixaGerado).toBeNull();
    expect(s.distribuivel).toBeNull();
    expect(s.mesesSemCaixa).toBe(1);
    expect(s.mesesSemReserva).toBe(1);
  });

  it("caixa medido mas reserva em branco num mês → o caixa do período soma; a reserva e o distribuível não, e a contagem diz qual faltou", () => {
    const semReserva: Snapshot = { ...b, reserva: null, distribuivel: null };
    const s = somarSnapshots([a, semReserva]);
    expect(s.caixaGerado).toBe(60);
    expect(s.reserva).toBeNull();
    expect(s.distribuivel).toBeNull();
    expect(s.mesesSemCaixa).toBe(0);
    expect(s.mesesSemReserva).toBe(1);
  });

  it("lista vazia → tudo nulo no caixa e zero na DRE, sem dividir por zero", () => {
    const s = somarSnapshots([]);
    expect(s.meses).toBe(0);
    expect(s.resultado).toBe(0);
    expect(s.distribuivel).toBeNull();
  });
});
