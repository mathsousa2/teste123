/**
 * ORION × PRESUNÇÃO — número estimado nunca sai como posição do banco.
 *
 * As três ferramentas que leem `loadResumoDivida` (posicaoDivida,
 * pagoAteAqui e o verbete "Saldo devedor" do explicarTermo) têm que DECLARAR
 * a presunção quando ela existe — e não dizer nada a mais quando não existe.
 * A marca travada aqui é o prefixo "Estimativa de leitura", produzido por
 * `frasePresuncao`.
 */
import { describe, it, expect } from "vitest";
import { posicaoDivida, pagoAteAqui, explicarTermo, frasePresuncao, type Ctx } from "../ia/tools";
import { hojeSaoPaulo } from "../baixaPorVencimento";

type Row = Record<string, unknown>;

/** Mesmo fake do teste de integração do resumo, mais o `rpc` do has_role. */
function fakeSb(tables: Record<string, Row[]>) {
  return {
    rpc: () => Promise.resolve({ data: false, error: null }),
    from(table: string) {
      const filters: Array<(r: Row) => boolean> = [];
      let lim = Infinity;
      const chain: Record<string, unknown> = {};
      const self = chain as {
        select: () => typeof chain; eq: (c: string, v: unknown) => typeof chain;
        in: (c: string, v: unknown[]) => typeof chain; order: () => typeof chain;
        limit: (n: number) => typeof chain;
        then: (onF: (v: { data: Row[]; error: null }) => unknown) => Promise<unknown>;
      };
      self.select = () => chain;
      self.eq = (c, v) => { filters.push((r) => r[c] === v); return chain; };
      self.in = (c, vals) => { const s = new Set(vals); filters.push((r) => s.has(r[c])); return chain; };
      self.order = () => chain;
      self.limit = (n) => { lim = n; return chain; };
      self.then = (onF) => {
        let rows = (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
        if (Number.isFinite(lim)) rows = rows.slice(0, lim);
        return Promise.resolve(onF({ data: rows, error: null }));
      };
      return chain;
    },
  };
}

// Datas RELATIVAS a hoje: o teste não pode virar bomba-relógio de calendário.
const hoje = hojeSaoPaulo();
const addDias = (n: number) => {
  const d = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10)));
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const parcela = (id: string, venc: string, status: string, totalPago: number | null): Row => ({
  id, financiamento_id: "c1", vencimento: venc, status,
  valor_parcela: 200, amortizacao: 120, encargos_remuneratorios: 80,
  encargos_moratorios: 0, total_pago: totalPago, saldo_atual: 190,
});

function tabelas(posicao: string | null): Record<string, Row[]> {
  return {
    units: [{ id: "unit1", name: "Loja Teste", sort_order: 1 }],
    user_units: [{ user_id: "u1", unit_id: "unit1" }],
    financiamentos: [{
      id: "c1", label: "CDC Teste", nro_contrato: "123", status: "ativo", unit_id: "unit1",
      saldo_devedor: 380, saldo_devedor_em: posicao, taxa_am: 1.5, cet_am: 1.8,
      data_ultimo_vencimento: addDias(400), valor_liberado: 1000, valor_financiado: 1100,
      capitalizacao_valor: 0,
    }],
    financiamento_parcelas: [
      parcela("p0", addDias(-35), "paga", 200),      // fato do banco
      parcela("p1", addDias(-5), "a_pagar", null),   // presumida quando a posição é hoje-10
      parcela("p2", addDias(25), "a_pagar", null),   // futura
    ],
    financiamento_amortizacoes: [],
  };
}

const ctxDe = (posicao: string | null): Ctx => ({
  supabase: fakeSb(tabelas(posicao)) as never,
  userId: "u1", unitId: "unit1",
  year: 2026, month: 7, papel: "socio_investidor",
});

const MARCA = "Estimativa de leitura";
const COM_PRESUNCAO = () => ctxDe(addDias(-10)); // p1 (hoje-5) venceu depois da posição
const SEM_PRESUNCAO = () => ctxDe(hoje);         // posição de hoje: nada a presumir

describe("frasePresuncao (pura)", () => {
  it("sem presumidas → null (nenhuma frase a mais)", () => {
    expect(
      frasePresuncao(
        { presumidasQtd: 0, presumidasValor: 0, presumidaUltimoVencimento: null },
        { rotulo: "o saldo devedor", valor: 100 },
      ),
    ).toBeNull();
  });

  it("com presumidas → declara quantidade, valor, último vencimento e o número sem presunção", () => {
    const f = frasePresuncao(
      { presumidasQtd: 4, presumidasValor: 95383.03, presumidaUltimoVencimento: "2026-08-19" },
      { rotulo: "o saldo devedor", valor: 4884408.66 },
    )!;
    expect(f).toContain("4 parcelas venceram");
    expect(f).toContain("débito automático");
    expect(f).toContain("95.383,03");
    expect(f).toContain("19/08/2026");
    expect(f).toContain("Sem a presunção, o saldo devedor seria");
  });

  it("concordância no singular", () => {
    const f = frasePresuncao(
      { presumidasQtd: 1, presumidasValor: 200, presumidaUltimoVencimento: "2026-08-09" },
      { rotulo: "o total já pago", valor: 200 },
    )!;
    expect(f).toContain("1 parcela venceu");
    expect(f).toContain("está presumida paga");
  });
});

describe("as três ferramentas declaram a presunção", () => {
  it("posicaoDivida: com presunção a ressalva declara; sem, não", async () => {
    const com = await posicaoDivida(COM_PRESUNCAO(), {});
    const txtCom = (com.ressalvas ?? []).join("\n");
    expect(txtCom).toContain(MARCA);
    expect(txtCom).toContain("débito automático");

    const sem = await posicaoDivida(SEM_PRESUNCAO(), {});
    expect((sem.ressalvas ?? []).join("\n")).not.toContain(MARCA);
  });

  it("pagoAteAqui: com presunção a ressalva declara; sem, não", async () => {
    const com = await pagoAteAqui(COM_PRESUNCAO(), {});
    const txtCom = (com.ressalvas ?? []).join("\n");
    expect(txtCom).toContain(MARCA);
    expect(txtCom).toContain("o total já pago seria");

    const sem = await pagoAteAqui(SEM_PRESUNCAO(), {});
    expect((sem.ressalvas ?? []).join("\n")).not.toContain(MARCA);
  });

  it("a ressalva antiga — que virou mentira depois da presunção — não existe mais", async () => {
    const com = await pagoAteAqui(COM_PRESUNCAO(), {});
    const sem = await pagoAteAqui(SEM_PRESUNCAO(), {});
    for (const out of [com, sem]) {
      expect((out.ressalvas ?? []).join("\n")).not.toContain("pode haver parcela já vencida ainda marcada");
    }
  });

  it("verbete Saldo devedor: com presunção a frase declara; sem, não", async () => {
    const com = await explicarTermo(COM_PRESUNCAO(), { termo: "saldo devedor" });
    expect(com.destaque?.rotulo).toBe("Saldo devedor");
    expect(com.textoFixo).toContain(MARCA);

    const sem = await explicarTermo(SEM_PRESUNCAO(), { termo: "saldo devedor" });
    expect(sem.destaque?.rotulo).toBe("Saldo devedor");
    expect(sem.textoFixo ?? "").not.toContain(MARCA);
  });
});
