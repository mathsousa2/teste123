import { describe, it, expect } from "vitest";
import {
  buildPreventiveRows,
  buildLastEventMap,
  countByStatus,
  sortRowsForDisplay,
  preventiveProgressPct,
  preventiveFullLabel,
  type PreventiveEvent,
  type PreventiveMachine,
  type PreventiveProduct,
  type PreventiveRule,
  type PreventiveUnit,
} from "@/lib/care/preventive";

// Regras reais de producao (care_maintenance_rules)
const REGRAS: PreventiveRule[] = [
  { id: "r1", key: "guias", nome: "Lubrificar guias", material: "Óleo Singer", ideal_days: 15, limite_days: 23, aviso_days: 8 },
  { id: "r2", key: "engraxamento", nome: "Engraxar", material: "Graxa Azul", ideal_days: 40, limite_days: 47, aviso_days: 7 },
  { id: "r3", key: "esteira_preventiva", nome: "Preventiva", material: null, ideal_days: 40, limite_days: 47, aviso_days: 7 },
  { id: "r4", key: "esteira_profunda", nome: "Preventiva profunda", material: null, ideal_days: 180, limite_days: 201, aviso_days: 21 },
];

const UNIDADE: PreventiveUnit = { id: "u1", name: "Rio das Pedras", code: "RDP" };

const PROD_BATERIA: PreventiveProduct = {
  id: "p1", name: "Puxada Alta", sector: "musculacao", load_type: "bateria",
  tem_guias: null, tem_engraxamento: null, cardio_tipo: null,
};

const MAQ: PreventiveMachine = {
  id: "m1", product_id: "p1", unit_id: "u1", seq_number: 1, status: "ok",
};

const AGORA = new Date(2026, 7, 24, 10, 0, 0);

function diasAtras(n: number, base = AGORA): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - n, 9, 0, 0);
  return d.toISOString();
}

function evento(dias: number, over: Partial<PreventiveEvent> = {}): PreventiveEvent {
  return {
    id: over.id ?? `e-${dias}`,
    machine_id: "m1",
    rule_key: "guias",
    done_at: diasAtras(dias),
    ...over,
  };
}

function linhas(events: PreventiveEvent[], extra: Partial<Parameters<typeof buildPreventiveRows>[0]> = {}) {
  return buildPreventiveRows({
    units: [UNIDADE], machines: [MAQ], products: [PROD_BATERIA],
    rules: REGRAS, events, now: AGORA, ...extra,
  });
}

describe("preventiva — fronteiras de status (guias 15/23)", () => {
  it("exatamente no prazo ideal (15 dias) ainda é 'em dia'", () => {
    const [r] = linhas([evento(15)]);
    expect(r.days).toBe(15);
    expect(r.status).toBe("em_dia");
  });

  it("um dia depois do ideal (16) vira 'a vencer'", () => {
    expect(linhas([evento(16)])[0].status).toBe("a_vencer");
  });

  it("exatamente no limite (23) ainda é 'a vencer'", () => {
    expect(linhas([evento(23)])[0].status).toBe("a_vencer");
  });

  it("um dia depois do limite (24) vira 'vencida'", () => {
    expect(linhas([evento(24)])[0].status).toBe("vencida");
  });

  it("sem nenhum evento a rotina é 'a fazer' e days fica null", () => {
    const [r] = linhas([]);
    expect(r.status).toBe("a_fazer");
    expect(r.days).toBeNull();
    expect(r.lastDoneAt).toBeNull();
  });

  it("conclusão feita hoje é 'em dia' com 0 dias", () => {
    const [r] = linhas([evento(0)]);
    expect(r.days).toBe(0);
    expect(r.status).toBe("em_dia");
  });

  it("data futura não gera dias negativos", () => {
    const [r] = linhas([evento(-5)]);
    expect(r.days).toBe(0);
    expect(r.status).toBe("em_dia");
  });
});

describe("preventiva — janela de aviso", () => {
  it("dentro da janela (ideal 15, aviso 8 → a partir de 7 dias) acende o aviso", () => {
    const [r] = linhas([evento(7)]);
    expect(r.status).toBe("em_dia");
    expect(r.aviso).toBe(true);
  });

  it("fora da janela (6 dias) não acende", () => {
    expect(linhas([evento(6)])[0].aviso).toBe(false);
  });

  it("aviso só existe em 'em dia' — vencida não acende aviso", () => {
    const [r] = linhas([evento(30)]);
    expect(r.status).toBe("vencida");
    expect(r.aviso).toBe(false);
  });
});

describe("preventiva — carência de implantação", () => {
  const unidadeEmCarencia: PreventiveUnit = { ...UNIDADE, training_until: "2026-09-22T18:30:40.767Z" };

  it("vencida vira 'carência' enquanto a unidade está em carência", () => {
    expect(linhas([evento(24)], { units: [unidadeEmCarencia] })[0].status).toBe("carencia");
  });

  it("carência não mexe em 'a vencer'", () => {
    expect(linhas([evento(20)], { units: [unidadeEmCarencia] })[0].status).toBe("a_vencer");
  });

  it("carência não mexe em 'a fazer' (nunca feita continua aparecendo)", () => {
    expect(linhas([], { units: [unidadeEmCarencia] })[0].status).toBe("a_fazer");
  });

  it("carência já vencida não neutraliza mais nada", () => {
    const expirada: PreventiveUnit = { ...UNIDADE, training_until: "2026-01-01T00:00:00.000Z" };
    expect(linhas([evento(24)], { units: [expirada] })[0].status).toBe("vencida");
  });
});

describe("preventiva — devolução (refazer)", () => {
  it("devolução ativa sobre o último evento sobrepõe 'em dia'", () => {
    const ev = evento(1, { id: "ev-x" });
    const [r] = linhas([ev], {
      returns: [{
        id: "ret1", event_id: "ev-x", machine_id: "m1", rule_key: "guias",
        reason: "Refazer, ficou sujo", created_by: "u", created_at: diasAtras(0),
      }],
    });
    expect(r.status).toBe("refazer");
    expect(r.retorno?.id).toBe("ret1");
  });

  it("devolução apontando para evento antigo não afeta a conclusão mais recente", () => {
    const antigo = evento(30, { id: "ev-antigo" });
    const novo = evento(1, { id: "ev-novo" });
    const [r] = linhas([antigo, novo], {
      returns: [{
        id: "ret1", event_id: "ev-antigo", machine_id: "m1", rule_key: "guias",
        reason: "x", created_by: "u", created_at: diasAtras(29),
      }],
    });
    expect(r.status).toBe("em_dia");
    expect(r.retorno).toBeNull();
  });
});

describe("preventiva — último evento por (máquina, rotina)", () => {
  it("escolhe o mais recente mesmo com a lista fora de ordem", () => {
    const map = buildLastEventMap([evento(1, { id: "novo" }), evento(40, { id: "velho" }), evento(10, { id: "meio" })]);
    expect(map.get("m1::guias")?.id).toBe("novo");
  });

  it("não mistura rotinas diferentes da mesma máquina", () => {
    const map = buildLastEventMap([
      evento(1, { id: "g", rule_key: "guias" }),
      evento(50, { id: "e", rule_key: "engraxamento" }),
    ]);
    expect(map.get("m1::guias")?.id).toBe("g");
    expect(map.get("m1::engraxamento")?.id).toBe("e");
  });

  it("não mistura máquinas diferentes na mesma rotina", () => {
    const map = buildLastEventMap([
      evento(1, { id: "a", machine_id: "m1" }),
      evento(60, { id: "b", machine_id: "m2" }),
    ]);
    expect(map.get("m1::guias")?.id).toBe("a");
    expect(map.get("m2::guias")?.id).toBe("b");
  });
});

describe("preventiva — escopo de unidade", () => {
  it("máquina de unidade não visível não gera linha", () => {
    const rows = buildPreventiveRows({
      units: [UNIDADE], machines: [{ ...MAQ, id: "m9", unit_id: "outra" }],
      products: [PROD_BATERIA], rules: REGRAS, events: [], now: AGORA,
    });
    expect(rows).toHaveLength(0);
  });

  it("currentUnitId filtra para uma unidade só", () => {
    const rows = buildPreventiveRows({
      units: [UNIDADE, { id: "u2", name: "Aricanduva", code: "ARI" }],
      machines: [MAQ, { ...MAQ, id: "m2", unit_id: "u2" }],
      products: [PROD_BATERIA], rules: REGRAS, events: [], now: AGORA, currentUnitId: "u2",
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].machine.id).toBe("m2");
  });
});

describe("preventiva — contagem, ordenação e rótulos", () => {
  it("countByStatus soma cada status", () => {
    const rows = [...linhas([evento(24)]), ...linhas([evento(1)]), ...linhas([])];
    const c = countByStatus(rows);
    expect(c.vencida).toBe(1);
    expect(c.em_dia).toBe(1);
    expect(c.a_fazer).toBe(1);
  });

  it("ordenação coloca vencida antes de em dia", () => {
    const rows = sortRowsForDisplay([...linhas([evento(1)]), ...linhas([evento(24)])]);
    expect(rows[0].status).toBe("vencida");
    expect(rows[1].status).toBe("em_dia");
  });

  it("rótulo de dias no singular e plural", () => {
    expect(preventiveFullLabel({ days: 1, rule: REGRAS[0] })).toBe("há 1 dia (1/23)");
    expect(preventiveFullLabel({ days: 2, rule: REGRAS[0] })).toBe("há 2 dias (2/23)");
    expect(preventiveFullLabel({ days: null, rule: REGRAS[0] })).toBe("nunca feita (—/23)");
  });

  it("barra de progresso satura em 100%", () => {
    expect(preventiveProgressPct({ days: 0, rule: REGRAS[0] })).toBe(0);
    expect(preventiveProgressPct({ days: 23, rule: REGRAS[0] })).toBe(100);
    expect(preventiveProgressPct({ days: 200, rule: REGRAS[0] })).toBe(100);
    expect(preventiveProgressPct({ days: null, rule: REGRAS[0] })).toBe(100);
  });
});
