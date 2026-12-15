// @vitest-environment jsdom
//
// TESTE DE CIMA — monta o `ExtraDialog` de verdade, o mesmo que a rota
// Cadastros → Investimentos monta, e olha o HTML que a pessoa vê.
//
// Por que este arquivo existe, e não só o `faixasParcela.test.ts`: aquele
// prova que `combine.ts` sabe somar. Não prova que a TELA o chama — e é
// exatamente essa a distância que o cabeçalho do `faixaNaTela.test.tsx` já
// documentou tendo ficado verde enquanto a produção mostrava outra coisa.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("@tanstack/react-start", async (orig) => ({
  ...((await orig()) as object),
  useServerFn: () => async () => null,
}));
const erros: string[] = [];
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, {
    success: () => {},
    warning: () => {},
    error: (m: string) => { erros.push(m); },
  }),
}));
(globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;

const { ExtraDialog } = await import("@/routes/_authenticated/contas/cadastros");

const P1 = 49862.81;
const P5 = 27158.76;

const units = [{ id: "rdp", name: "Rio das Pedras", color: "#b51f14" }];

/** O aporte real: 5 parcelas a partir de mai/2026, a última de resíduo. */
const aporte = {
  id: "e659e644", unit_id: "rdp", kind: "investimento", label: "APORTE ACADEMIA ARICANDUVA",
  row_id: "investimentos", monthly_value: P1,
  start_year: 2026, start_month: 4, end_year: null, end_month: null,
  installments_total: 5, notes: null,
  meta: { refYear: 2026, refMonth: 8, faixas: [{ desde: 1, valor: P1 }, { desde: 5, valor: P5 }] },
};

let host: HTMLDivElement;
let root: Root;

function montar(extra: Record<string, unknown>, onSave = () => {}) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <ExtraDialog
        extra={extra as never}
        units={units}
        kind="investimento"
        allExtras={[]}
        onClose={() => {}}
        onSave={onSave as never}
        saving={false}
      />,
    );
  });
  return host;
}

/** Texto da tela sem quebra de linha nem espaço duplicado. */
const texto = () => (host.textContent ?? "").replace(/\s+/g, " ");

beforeEach(() => { erros.length = 0; });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("a tela mostra as faixas de um cadastro já gravado", () => {
  it("abre com o bloco ligado e as duas faixas", () => {
    montar(aporte);
    expect(texto()).toContain("Parcelas com valores diferentes");
    expect(texto()).toContain("2 faixa(s)");
  });

  it("a legenda derivada dá o intervalo, os meses e o subtotal da faixa 1", () => {
    montar(aporte);
    expect(texto()).toContain("parcelas 1–4 · mai/2026–ago/2026 · R$ 199.451,24");
  });

  it("a legenda da faixa final diz uma parcela só", () => {
    montar(aporte);
    expect(texto()).toContain("parcela 5 · set/2026 · R$ 27.158,76");
  });

  it("🔴 o painel imprime o total do contrato certo, não total × primeira parcela", () => {
    montar(aporte);
    expect(texto()).toContain("Total do contrato R$ 226.610,00");
    expect(texto()).not.toContain("249.314,05");
  });

  it("não pede o valor da parcela duas vezes — o campo único some", () => {
    montar(aporte);
    expect(texto()).not.toContain("Valor da parcela (R$)");
  });
});

describe("🔴 sob conflito a tela diz a frase e não imprime derivado", () => {
  const foraDoContrato = {
    ...aporte,
    installments_total: 4,
    meta: { ...aporte.meta, faixas: [{ desde: 1, valor: P1 }, { desde: 5, valor: P5 }] },
  };

  it("nomeia o problema", () => {
    montar(foraDoContrato);
    expect(texto()).toContain("A faixa da parcela 5 está fora do contrato");
  });

  it("marca a faixa culpada", () => {
    montar(foraDoContrato);
    expect(texto()).toContain("fora do contrato");
  });

  it("NÃO imprime saldo nem total — «não sei» não vira número", () => {
    const t = (montar(foraDoContrato), texto());
    expect(t).not.toContain("Total do contrato");
    expect(t).not.toContain("Saldo R$");
    expect(t).toContain("o cadastro não salva");
  });

  it("recusa a gravação", () => {
    let salvou = false;
    montar(foraDoContrato, () => { salvou = true; });
    const form = host.querySelector("form")!;
    act(() => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(salvou).toBe(false);
    expect(erros.join(" ")).toContain("fora do contrato");
  });
});

describe("o que a tela grava", () => {
  it("manda `meta.faixas` ordenado e a coluna base com a parcela 1", () => {
    let payload: Record<string, unknown> | null = null;
    montar(aporte, ((p: Record<string, unknown>) => { payload = p; }) as never);
    const form = host.querySelector("form")!;
    act(() => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(payload).not.toBeNull();
    const p = payload as unknown as { meta: { faixas: unknown }; monthly_value: number; metaChaves: string[] };
    expect(p.meta.faixas).toEqual([{ desde: 1, valor: P1 }, { desde: 5, valor: P5 }]);
    expect(p.monthly_value).toBe(P1);
    // Sem `faixas` entre as chaves do formulário, desmarcar não apagaria nada.
    expect(p.metaChaves).toContain("faixas");
  });
});

describe("cadastro de valor único não muda de comportamento", () => {
  const semFaixa = { ...aporte, meta: { refYear: 2026, refMonth: 8 } };

  it("abre com o bloco desligado e o campo de valor único visível", () => {
    montar(semFaixa);
    expect(texto()).toContain("Valor da parcela (R$)");
    expect(texto()).not.toContain("faixa(s)");
  });

  it("o painel segue mostrando parcela e saldo", () => {
    montar(semFaixa);
    expect(texto()).toContain("Parcela");
    expect(texto()).toContain("Saldo");
  });
});
