import { describe, it, expect } from "vitest";
import {
  calcularPrimario,
  calcularSecundario,
  DOCUMENTO_PADRAO,
  ENTRADA_INICIAL,
  mostraEntregaNoDocumento,
  type BtsEntrada,
  type BtsPlayer,
} from "@/lib/tools/bts";
import { cabecalhoPorLocatario, cabecalhoTk, textoBts } from "@/lib/tools/btsExport";

const player = (id: string, nome: string, construcao: number, entrega: BtsPlayer["entrega"]): BtsPlayer => ({
  id,
  nome,
  construcao,
  terrenoOcupado: 0,
  estac: 0,
  taxa: 1,
  entrega,
  custoObraShell: null,
  custoObraTurnKey: null,
});

// Vila Prudente, 03/10: Academia só Turn Key, Farmácia só Shell
const vp: BtsEntrada = {
  ...ENTRADA_INICIAL,
  entrega: "ambas",
  custoObraShell: 2169,
  custoObraTurnKey: 3000,
  players: [player("a", "Academia", 1660, "turnkey"), player("f", "Farmacia", 250, "shell")],
};
const cab = { contexto: "teste", data: "03/10/2026" };

describe("entregas fixas por locatário", () => {
  it("cada um numa entrega fixa: uma proposta só", () => {
    expect(calcularSecundario(vp)).toBeNull();
    const r = calcularPrimario(vp);
    // a Academia paga Turn Key e a Farmácia Shell, no mesmo cartão
    expect(r.players.find((p) => p.id === "a")!.custoObra).toBe(3000);
    expect(r.players.find((p) => p.id === "f")!.custoObra).toBe(2169);
    expect(cabecalhoPorLocatario(vp)).toEqual({
      titulo: "PROPOSTA — ENTREGA POR LOCATÁRIO",
      subtitulo: "Turn Key para Academia · Farmacia em Shell",
    });
    const t = textoBts(vp, r, cab, false, null);
    expect(t).toContain("PROPOSTA — ENTREGA POR LOCATÁRIO");
    expect(t).not.toContain("PROPOSTA 2");
  });

  it("alguém em «Os dois»: as duas propostas continuam", () => {
    const e: BtsEntrada = {
      ...vp,
      players: [player("a", "Academia", 1660, "ambas"), player("f", "Farmacia", 250, "shell")],
    };
    expect(calcularSecundario(e)).not.toBeNull();
    expect(cabecalhoPorLocatario(e)).toBeNull();
  });

  it("todos na mesma entrega: cabeçalho de sempre", () => {
    const e: BtsEntrada = {
      ...vp,
      players: [player("a", "Academia", 1660, "shell"), player("f", "Farmacia", 250, "shell")],
    };
    expect(cabecalhoPorLocatario(e)).toBeNull();
    expect(calcularSecundario(e)).toBeNull();
  });
});

describe("bloco «Entrega por player» desligado", () => {
  const sem = (e: BtsEntrada): BtsEntrada => ({
    ...e,
    documento: { ...DOCUMENTO_PADRAO, entregaPorPlayer: false },
  });

  it("proposta única: o cartão não diz quem recebe o quê", () => {
    const e = sem(vp);
    expect(cabecalhoPorLocatario(e)).toEqual({
      titulo: "LOCAÇÃO BUILT TO SUIT",
      subtitulo: "Entrega conforme o projeto de cada locatário",
    });
    expect(mostraEntregaNoDocumento(e)).toBe(false);
    expect(mostraEntregaNoDocumento(vp)).toBe(true);
    const t = textoBts(e, calcularPrimario(e), cab, false, null);
    expect(t).not.toMatch(/Turn Key|Shell/);
  });

  it("duas propostas: ficam os títulos Shell × Turn Key, sem o «para Academia»", () => {
    const e = sem({
      ...vp,
      players: [player("a", "Academia", 1660, "ambas"), player("f", "Farmacia", 250, "shell")],
    });
    expect(cabecalhoTk(e, false).titulo).toBe("PROPOSTA 2 — TURN KEY");
    const t = textoBts(e, calcularPrimario(e), cab, false, calcularSecundario(e));
    expect(t).toContain("PROPOSTA 1 — SHELL");
    expect(t).toContain("PROPOSTA 2 — TURN KEY");
    expect(t).not.toContain("Academia: Turn Key");
    expect(t).not.toContain("entrega Turn Key");
    expect(t).not.toContain("segue em Shell");
  });
});
