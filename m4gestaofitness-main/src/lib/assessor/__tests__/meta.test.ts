import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { assinaturaMetaValida, extrairMensagens, variantesTelefone } from "../meta";

const SEGREDO = "segredo-de-teste";
const assinar = (corpo: string, segredo = SEGREDO) =>
  `sha256=${createHmac("sha256", segredo).update(corpo, "utf8").digest("hex")}`;

const payload = (phoneNumberId: string, messages: unknown[], statuses: unknown[] = []) => ({
  object: "whatsapp_business_account",
  entry: [
    {
      id: "WABA",
      changes: [
        {
          field: "messages",
          value: { messaging_product: "whatsapp", metadata: { phone_number_id: phoneNumberId }, messages, statuses },
        },
      ],
    },
  ],
});

describe("assinatura da Meta", () => {
  const corpo = JSON.stringify({ a: 1, texto: "ação às 15h" });

  it("aceita a assinatura certa do corpo cru", () => {
    expect(assinaturaMetaValida(SEGREDO, corpo, assinar(corpo))).toBe(true);
  });

  it("recusa segredo errado, corpo alterado, cabeçalho ausente ou malformado", () => {
    expect(assinaturaMetaValida(SEGREDO, corpo, assinar(corpo, "outro"))).toBe(false);
    expect(assinaturaMetaValida(SEGREDO, corpo + " ", assinar(corpo))).toBe(false);
    expect(assinaturaMetaValida(SEGREDO, corpo, null)).toBe(false);
    expect(assinaturaMetaValida(SEGREDO, corpo, "sha1=abc")).toBe(false);
    expect(assinaturaMetaValida("", corpo, assinar(corpo, ""))).toBe(false);
  });
});

describe("mensagens do webhook", () => {
  it("extrai só as do número do assessor; status e outros números ficam de fora", () => {
    const p = {
      object: "whatsapp_business_account",
      entry: [
        payload("ASSESSOR", [{ id: "wamid.1", from: "5511999998888", timestamp: "1791400000", type: "text", text: { body: "marca reunião amanhã 15h" } }], [{ id: "wamid.x", status: "read" }]).entry[0],
        payload("CARE", [{ id: "wamid.2", from: "5511988887777", timestamp: "1791400000", type: "text", text: { body: "ok" } }]).entry[0],
      ],
    };
    const ms = extrairMensagens(p, "ASSESSOR");
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({ wamid: "wamid.1", de: "5511999998888", tipo: "text", texto: "marca reunião amanhã 15h" });
    expect(ms[0].instante?.toISOString()).toBe(new Date(1791400000 * 1000).toISOString());
  });

  it("08/12: a resposta citando uma mensagem traz o wamid dela", () => {
    const [m, sem] = extrairMensagens(
      payload("A", [
        { id: "w1", from: "551199998888", type: "text", text: { body: "desmarque" }, context: { from: "5511943178711", id: "wamid.SAIDA" } },
        { id: "w2", from: "551199998888", type: "text", text: { body: "oi" } },
      ]),
      "A",
    );
    expect(m.respondeA).toBe("wamid.SAIDA");
    expect(sem.respondeA).toBeUndefined();
  });

  it("lê botão e resposta interativa; áudio vem sem texto", () => {
    const ms = extrairMensagens(
      payload("A", [
        { id: "w1", from: "551199998888", type: "button", button: { text: "Sim" } },
        { id: "w2", from: "551199998888", type: "interactive", interactive: { button_reply: { title: "Não" } } },
        { id: "w3", from: "551199998888", type: "audio", audio: { id: "x" } },
      ]),
      "A",
    );
    expect(ms.map((m) => m.texto)).toEqual(["Sim", "Não", null]);
    expect(ms[2].midia).toEqual({ id: "x", mimeType: null }); // sem mime_type: o download informa depois
    expect(ms[0].midia).toBeNull(); // botão não tem mídia
  });

  it("nota de voz traz o id da mídia e o tipo para baixar", () => {
    const [m] = extrairMensagens(
      payload("A", [
        { id: "w4", from: "551199998888", type: "audio", audio: { id: "MEDIA123", mime_type: "audio/ogg; codecs=opus", voice: true } },
      ]),
      "A",
    );
    expect(m).toMatchObject({ tipo: "audio", texto: null, midia: { id: "MEDIA123", mimeType: "audio/ogg; codecs=opus" } });
  });

  it("payload estranho não quebra", () => {
    expect(extrairMensagens(null, "A")).toEqual([]);
    expect(extrairMensagens({ object: "page", entry: [] }, "A")).toEqual([]);
    expect(extrairMensagens({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages" }] }] }, "A")).toEqual([]);
  });
});

describe("o nono dígito do celular brasileiro", () => {
  it("cadastrado com o 9 casa com o from sem o 9, e vice-versa", () => {
    expect(variantesTelefone("5511999998888")).toEqual(["5511999998888", "551199998888"]);
    expect(variantesTelefone("551199998888")).toEqual(["551199998888", "5511999998888"]);
  });

  it("fixo e número estrangeiro não ganham variante", () => {
    expect(variantesTelefone("551133334444")).toEqual(["551133334444"]);
    expect(variantesTelefone("14155550100")).toEqual(["14155550100"]);
  });
});
