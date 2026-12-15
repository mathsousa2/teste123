import { describe, expect, it } from "vitest";
import { avisosDeRenovacao } from "./convencaoRenovacao";
import { notificacoesParaCriar, tipoDoAviso } from "./convencaoSino";

const sinpe = { id: "c1", uf: "SP", nome: "Sinpefesp 2026/2027", sindicatoLaboral: "Sinpefesp", desde: "2026-03-01", ate: "2027-02-28", dataBaseMes: 3 };

describe("aviso da convenção no sino dos diretores", () => {
  const avisos = avisosDeRenovacao([sinpe], "2027-02-01");
  it("um por diretor, apontando para a convenção, com o motivo no tipo", () => {
    const n = notificacoesParaCriar(avisos, ["u1", "u2", "u1"], []);
    expect(n.map((x) => x.user_id)).toEqual(["u1", "u2"]);
    expect(n[0]).toMatchObject({ tipo: "convencao_vence", alvo_tipo: "convencao", alvo_id: "c1" });
    expect(n[0].corpo).toContain("28/02/2027");
  });
  it("não repete para quem já recebeu o mesmo motivo; motivo novo (venceu) avisa de novo", () => {
    const existentes = [{ user_id: "u1", tipo: "convencao_vence", alvo_id: "c1" }];
    expect(notificacoesParaCriar(avisos, ["u1", "u2"], existentes).map((x) => x.user_id)).toEqual(["u2"]);
    expect(notificacoesParaCriar(avisosDeRenovacao([sinpe], "2027-03-02"), ["u1"], existentes)[0].tipo).toBe("convencao_venceu");
  });
  it("o ano da data-base entra no tipo", () => {
    const a = avisosDeRenovacao([{ ...sinpe, ate: null }], "2027-02-10");
    expect(tipoDoAviso(a[0])).toBe("convencao_database_2027");
  });
  it("sem diretor, nada", () => {
    expect(notificacoesParaCriar(avisos, [], [])).toEqual([]);
  });
});
