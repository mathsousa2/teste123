import { describe, it, expect } from "vitest";
import { escalarStatusMaquina, statusesAbaixoDe } from "@/lib/care/statusMaquina";

describe("escalarStatusMaquina — escala", () => {
  it("ok → manutenção escala", () => {
    expect(escalarStatusMaquina("ok", "manutencao")).toBe("manutencao");
  });
  it("manutenção → parado escala", () => {
    expect(escalarStatusMaquina("manutencao", "parado")).toBe("parado");
  });
  it("ok → parado escala", () => {
    expect(escalarStatusMaquina("ok", "parado")).toBe("parado");
  });
  it("manutenção → interdição solicitada escala", () => {
    expect(escalarStatusMaquina("manutencao", "interdicao_solicitada")).toBe("interdicao_solicitada");
  });
});

describe("escalarStatusMaquina — nunca rebaixa", () => {
  it("máquina parada não volta para manutenção", () => {
    expect(escalarStatusMaquina("parado", "manutencao")).toBe("parado");
  });
  it("máquina parada não volta para ok", () => {
    expect(escalarStatusMaquina("parado", "ok")).toBe("parado");
  });
  it("interdição solicitada não vira manutenção", () => {
    expect(escalarStatusMaquina("interdicao_solicitada", "manutencao")).toBe("interdicao_solicitada");
  });
  it("cenário real da fila offline: interditar e depois ressalva, fora de ordem", () => {
    const depoisDoPrimeiro = escalarStatusMaquina("ok", "parado");
    const depoisDoSegundo = escalarStatusMaquina(depoisDoPrimeiro, "manutencao");
    expect(depoisDoSegundo).toBe("parado");
  });
});

describe("escalarStatusMaquina — entradas estranhas", () => {
  it("status atual nulo é tratado como ok", () => {
    expect(escalarStatusMaquina(null, "manutencao")).toBe("manutencao");
    expect(escalarStatusMaquina(undefined, "parado")).toBe("parado");
  });
  it("status desconhecido é tratado como ok e não rebaixa", () => {
    expect(escalarStatusMaquina("parado", "sei_la")).toBe("parado");
    expect(escalarStatusMaquina("valor_estranho", "manutencao")).toBe("manutencao");
  });
  it("mesmo status é idempotente", () => {
    for (const s of ["ok", "manutencao", "interdicao_solicitada", "parado"]) {
      expect(escalarStatusMaquina(s, s)).toBe(s);
    }
  });
});

describe("statusesAbaixoDe — filtro usado no update", () => {
  it("parado pode sobrescrever todos os menos graves", () => {
    expect(statusesAbaixoDe("parado").sort()).toEqual(["interdicao_solicitada", "manutencao", "ok"]);
  });
  it("manutenção só pode sobrescrever ok", () => {
    expect(statusesAbaixoDe("manutencao")).toEqual(["ok"]);
  });
  it("ok não pode sobrescrever nada (lista vazia bloqueia o update)", () => {
    expect(statusesAbaixoDe("ok")).toEqual([]);
  });
  it("nunca inclui o próprio status", () => {
    for (const s of ["ok", "manutencao", "interdicao_solicitada", "parado"]) {
      expect(statusesAbaixoDe(s)).not.toContain(s);
    }
  });
  it("é coerente com escalarStatusMaquina", () => {
    const todos = ["ok", "manutencao", "interdicao_solicitada", "parado"] as const;
    for (const novo of todos) {
      for (const atual of todos) {
        const podeSobrescrever = statusesAbaixoDe(novo).includes(atual);
        const venceu = escalarStatusMaquina(atual, novo) === novo && atual !== novo;
        expect(podeSobrescrever).toBe(venceu);
      }
    }
  });
});
