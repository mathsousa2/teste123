import { describe, it, expect } from "vitest";
import { somarParticipacoes, avisoParticipacao, linhasQueSomam } from "../participacoes";

describe("cota espelhada", () => {
  const claudio = "11111111-1111-1111-1111-111111111111";
  const patricia = "22222222-2222-2222-2222-222222222222";
  const linhas = [
    { userId: claudio, participationPct: 33, cotaEspelhaDe: null },
    { userId: patricia, participationPct: 33, cotaEspelhaDe: claudio },
  ];

  it("conta a cota compartilhada uma vez só", () => {
    expect(somarParticipacoes(linhas)).toBe(33);
  });

  it("a leitura individual de cada uma continua devolvendo 33%", () => {
    expect(linhas.find((l) => l.userId === patricia)!.participationPct).toBe(33);
    expect(linhas.find((l) => l.userId === claudio)!.participationPct).toBe(33);
  });

  it("as duas continuam na lista (espelho afeta soma, não visibilidade)", () => {
    expect(linhas).toHaveLength(2);
    expect(linhasQueSomam(linhas)).toHaveLength(1);
  });

  it("avisa quando não fecha 100% e cala quando fecha", () => {
    expect(avisoParticipacao("Aricanduva", 132)).toBe(
      "Aricanduva soma 132% — as participações não fecham. Revise ou marque as cotas espelhadas.",
    );
    expect(avisoParticipacao("Aricanduva", 100)).toBeNull();
    expect(avisoParticipacao("Sem cotas", 0)).toBeNull();
  });
});
