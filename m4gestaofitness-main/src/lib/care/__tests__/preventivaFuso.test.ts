import { describe, it, expect, afterAll } from "vitest";
import { buildPreventiveRows, type PreventiveRule, type PreventiveUnit } from "@/lib/care/preventive";

// A contagem de dias da preventiva usa DIA DE CALENDARIO LOCAL do aparelho.
// Estes testes travam o comportamento atual e documentam que dois aparelhos
// em fusos diferentes podem ver status diferentes para o mesmo evento.

const REGRA_GUIAS: PreventiveRule = {
  id: "r1", key: "guias", nome: "Lubrificar guias", material: "Óleo Singer",
  ideal_days: 15, limite_days: 23, aviso_days: 8,
};
const UNIDADE: PreventiveUnit = { id: "u1", name: "Rio das Pedras", code: "RDP" };

function statusCom(tz: string, doneAtIso: string, nowIso: string) {
  const antes = process.env.TZ;
  process.env.TZ = tz;
  try {
    const rows = buildPreventiveRows({
      units: [UNIDADE],
      machines: [{ id: "m1", product_id: "p1", unit_id: "u1", seq_number: 1, status: "ok" }],
      products: [{ id: "p1", sector: "musculacao", load_type: "bateria", tem_guias: null, tem_engraxamento: null, cardio_tipo: null }],
      rules: [REGRA_GUIAS],
      events: [{ id: "e1", machine_id: "m1", rule_key: "guias", done_at: doneAtIso }],
      now: new Date(nowIso),
    });
    return { status: rows[0].status, days: rows[0].days };
  } finally {
    process.env.TZ = antes;
  }
}

const TZ_ORIGINAL = process.env.TZ;
afterAll(() => { process.env.TZ = TZ_ORIGINAL; });

describe("preventiva — dependência de fuso horário", () => {
  it("conclusão feita às 23h de São Paulo conta um dia a mais em UTC", () => {
    const doneAt = "2026-08-24T02:00:00.000Z";
    const now = "2026-09-16T12:00:00.000Z";
    expect(statusCom("America/Sao_Paulo", doneAt, now).days).toBe(24);
    expect(statusCom("UTC", doneAt, now).days).toBe(23);
  });

  it("na fronteira do limite (23 dias) os dois aparelhos discordam do status", () => {
    const doneAt = "2026-08-24T02:00:00.000Z";
    const now = "2026-09-16T12:00:00.000Z";
    expect(statusCom("America/Sao_Paulo", doneAt, now).status).toBe("vencida");
    expect(statusCom("UTC", doneAt, now).status).toBe("a_vencer");
  });

  it("conclusão no meio do dia é estável entre fusos próximos", () => {
    const doneAt = "2026-08-24T15:00:00.000Z";
    const now = "2026-09-16T12:00:00.000Z";
    expect(statusCom("America/Sao_Paulo", doneAt, now).days)
      .toBe(statusCom("UTC", doneAt, now).days);
  });
});

describe("carência — data sem hora termina à meia-noite", () => {
  it("training_until '2026-09-22' já não protege às 08h do dia 22", () => {
    const antes = process.env.TZ;
    process.env.TZ = "America/Sao_Paulo";
    try {
      const rows = buildPreventiveRows({
        units: [{ ...UNIDADE, training_until: "2026-09-22" }],
        machines: [{ id: "m1", product_id: "p1", unit_id: "u1", seq_number: 1, status: "ok" }],
        products: [{ id: "p1", sector: "musculacao", load_type: "bateria", tem_guias: null, tem_engraxamento: null, cardio_tipo: null }],
        rules: [REGRA_GUIAS],
        events: [{ id: "e1", machine_id: "m1", rule_key: "guias", done_at: "2026-08-01T12:00:00.000Z" }],
        now: new Date("2026-09-22T11:00:00.000Z"),
      });
      expect(rows[0].status).toBe("vencida");
    } finally {
      process.env.TZ = antes;
    }
  });

  it("training_until com hora (como está no banco) protege o dia todo", () => {
    const rows = buildPreventiveRows({
      units: [{ ...UNIDADE, training_until: "2026-09-22T18:30:40.767Z" }],
      machines: [{ id: "m1", product_id: "p1", unit_id: "u1", seq_number: 1, status: "ok" }],
      products: [{ id: "p1", sector: "musculacao", load_type: "bateria", tem_guias: null, tem_engraxamento: null, cardio_tipo: null }],
      rules: [REGRA_GUIAS],
      events: [{ id: "e1", machine_id: "m1", rule_key: "guias", done_at: "2026-08-01T12:00:00.000Z" }],
      now: new Date("2026-09-22T11:00:00.000Z"),
    });
    expect(rows[0].status).toBe("carencia");
  });
});
