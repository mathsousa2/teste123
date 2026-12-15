import { describe, it, expect } from "vitest";
import { avisosDeParticipacao, usuariosVisiveis, type SocioDaUnidade } from "../avisosParticipacaoTela";

describe("aviso de participação x população da lista", () => {
  const joao = "33333333-3333-3333-3333-333333333333";
  const carlos = "44444444-4444-4444-4444-444444444444";
  const users = [
    { id: carlos, display_name: "Carlos", archived: false },
    { id: joao, display_name: "João Pedro", archived: true },
  ];
  const socios: Record<string, SocioDaUnidade[]> = {
    rdp: [
      { id: carlos, name: "Carlos", pct: 75, espelhaDe: null, archived: false },
      { id: joao, name: "João Pedro", pct: 60, espelhaDe: null, archived: true },
    ],
  };

  it("a lista não mostra o arquivado", () => {
    expect(usuariosVisiveis(users).map((u) => u.display_name)).toEqual(["Carlos"]);
  });

  it("o aviso cita o nome de quem está fora da lista", () => {
    const [aviso] = avisosDeParticipacao([{ id: "rdp", name: "Rio das Pedras" }], socios);
    expect(aviso).toContain("Rio das Pedras soma 135%");
    expect(aviso).toContain("Inclui 60% de João Pedro");
    expect(aviso).toContain("arquivado e não aparece nesta lista");
  });

  it("sem arquivados, o aviso continua o de sempre", () => {
    const [aviso] = avisosDeParticipacao([{ id: "rdp", name: "Rio das Pedras" }], {
      rdp: [{ id: carlos, name: "Carlos", pct: 75, espelhaDe: null, archived: false }],
    });
    expect(aviso).toBe(
      "Rio das Pedras soma 75% — as participações não fecham. Revise ou marque as cotas espelhadas.",
    );
  });

  it("fechando 100% entre os visíveis, sem arquivado, cala", () => {
    expect(
      avisosDeParticipacao([{ id: "rdp", name: "Rio das Pedras" }], {
        rdp: [{ id: carlos, name: "Carlos", pct: 100, espelhaDe: null, archived: false }],
      }),
    ).toEqual([]);
  });
});
