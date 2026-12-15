import { describe, it, expect } from "vitest";
import {
  decidirFalha,
  incrementosNetFails,
  isItemStuck,
  STUCK_AFTER_MS,
} from "@/lib/pwa/outboxPolitica";

describe("incrementosNetFails — netFails só conta se a rede comprovadamente funcionou", () => {
  it("rodada em que NADA passou não incrementa netFails de ninguém", () => {
    const incs = incrementosNetFails([
      { id: "a", ok: false, netFail: true },
      { id: "b", ok: false, netFail: true },
    ]);
    expect(incs).toEqual([]);
  });

  it("rodada em que outro item passou incrementa só o que falhou com cara de rede", () => {
    const incs = incrementosNetFails([
      { id: "ok-1", ok: true, netFail: false },
      { id: "foto-grande", ok: false, netFail: true },
      { id: "erro-banco", ok: false, netFail: false },
    ]);
    expect(incs).toEqual(["foto-grande"]);
  });

  it("sucesso DEPOIS do item que falhou na mesma rodada também comprova a rede", () => {
    const incs = incrementosNetFails([
      { id: "falhou-antes", ok: false, netFail: true },
      { id: "ok-depois", ok: true, netFail: false },
    ]);
    expect(incs).toEqual(["falhou-antes"]);
  });

  it("rodada só de erros de banco (sem cara de rede) não incrementa", () => {
    const incs = incrementosNetFails([
      { id: "ok-1", ok: true, netFail: false },
      { id: "rls", ok: false, netFail: false },
    ]);
    expect(incs).toEqual([]);
  });
});

describe("decidirFalha — falha de rede nunca vira error", () => {
  it("netFail online segue a fila; offline para a fila", () => {
    expect(decidirFalha({ online: true, retry: true, netFail: true, tries: 0 }))
      .toEqual({ acao: "rede_continua" });
    expect(decidirFalha({ online: false, retry: true, netFail: true, tries: 0 }))
      .toEqual({ acao: "parar_fila" });
  });

  it("item que falha por rede NÃO vira error por mais rodadas que passem", () => {
    let tries = 0;
    for (let rodada = 0; rodada < 50; rodada++) {
      const d = decidirFalha({ online: true, retry: true, netFail: true, tries });
      expect(d.acao).not.toBe("erro_final");
      expect(d.acao).toBe("rede_continua");
      if (d.acao === "retentar") tries++;
    }
    // netFail nunca conta tries — o item não se desgasta por culpa da rede.
    expect(tries).toBe(0);
  });

  it("erro retryable NÃO-rede (5xx/429) conta tries e esgota em erro_final", () => {
    expect(decidirFalha({ online: true, retry: true, netFail: false, tries: 0 }))
      .toEqual({ acao: "retentar" });
    expect(decidirFalha({ online: true, retry: true, netFail: false, tries: 7 }))
      .toEqual({ acao: "erro_final" });
  });

  it("recusa definitiva do banco (não retryable) vira error na hora", () => {
    expect(decidirFalha({ online: true, retry: false, netFail: false, tries: 0 }))
      .toEqual({ acao: "erro_final" });
  });
});

describe("isItemStuck — o estado visível vem da idade, não do contador", () => {
  const agora = 1_000_000_000_000;
  it("pendente além de 6h está preso", () => {
    expect(isItemStuck({ status: "pending", createdAt: agora - STUCK_AFTER_MS - 1 }, agora)).toBe(true);
    expect(isItemStuck({ status: "pending", createdAt: agora - STUCK_AFTER_MS }, agora)).toBe(true);
  });
  it("pendente recente não está preso", () => {
    expect(isItemStuck({ status: "pending", createdAt: agora - 60_000 }, agora)).toBe(false);
  });
  it("syncing/error/done nunca aparecem como presos", () => {
    const velho = agora - STUCK_AFTER_MS * 10;
    expect(isItemStuck({ status: "syncing", createdAt: velho }, agora)).toBe(false);
    expect(isItemStuck({ status: "error", createdAt: velho }, agora)).toBe(false);
    expect(isItemStuck({ status: "done", createdAt: velho }, agora)).toBe(false);
  });
});
