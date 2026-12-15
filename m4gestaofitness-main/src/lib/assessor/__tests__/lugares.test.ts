import { describe, expect, it } from "vitest";
import { comLocal, decidirLugar, lerBotaoLugar, listaDeLugares, localDaLocalizacao, localDoLugar, lugarEmAberto } from "../lugares";
import { extrairMensagens } from "../meta";
import type { Proposta } from "../tipos";

const MARTIN = { nome: "Martin Bar", endereco: "R. Exemplo A, 120 - Tatuapé, São Paulo - SP" };
const MARTINS = { nome: "Martin's Bar & Petiscos", endereco: "Av. Exemplo B, 2300 - Tatuapé, São Paulo - SP" };
const OUTRO = { nome: "Bar do Zé", endereco: "R. Exemplo C, 10 - Tatuapé, São Paulo - SP" };

describe("o lugar conferido no Google (05/12)", () => {
  it("um só parecido com o nome: fica o do Google, sem perguntar", () => {
    expect(decidirLugar("Martin Bar, Tatuapé", [MARTIN, OUTRO])).toEqual({ local: "Martin Bar — R. Exemplo A, 120 - Tatuapé, São Paulo - SP" });
  });
  it("dois parecidos: pergunta «Qual destes?» com os parecidos", () => {
    const d = decidirLugar("Martin Bar, Tatuapé", [MARTIN, OUTRO, MARTINS]);
    expect(d.lugares).toEqual([MARTIN, MARTINS]);
  });
  it("nada achado: fica como foi dito; endereço com número: fica o primeiro", () => {
    expect(decidirLugar("Martin Bar, Tatuapé", [])).toEqual({ local: "Martin Bar, Tatuapé" });
    const end = { nome: "Av. Paulista, 1000", endereco: "Av. Paulista, 1000 - Bela Vista, São Paulo - SP" };
    expect(decidirLugar("Av. Paulista, 1000", [end, OUTRO])).toEqual({ local: "Av. Paulista, 1000 - Bela Vista, São Paulo - SP" });
  });
  it("endereço que já começa pelo nome não repete o nome", () => {
    expect(localDoLugar({ nome: "Av. Paulista, 1000", endereco: "Av. Paulista, 1000 - Bela Vista" })).toBe("Av. Paulista, 1000 - Bela Vista");
  });
  it("a lista leva a proposta no id, e «Outro lugar…» por último", () => {
    const id = "11111111-2222-4333-8444-555555555555";
    const l = listaDeLugares(id, [MARTIN, MARTINS]);
    expect(l.secoes[0].linhas.map((x) => x.id)).toEqual([`lugar:${id}:0`, `lugar:${id}:1`, `lugar:${id}:outro`]);
    expect(lerBotaoLugar(`lugar:${id}:1`)).toEqual({ pendenciaId: id, opcao: 1 });
    expect(lerBotaoLugar(`lugar:${id}:outro`)).toEqual({ pendenciaId: id, opcao: "outro" });
    expect(lerBotaoLugar("lugar:x:1")).toBeNull();
  });
  it("trocar o local tira o «em aberto» e troca a linha do resumo", () => {
    const p: Proposta = { acao: "criar", titulo: "Aniversário", inicio: "2026-12-05T19:30", fim: "2026-12-05T20:30", local: "Martin Bar — R. Exemplo A", descricao: null, lembretesMinutos: null, lugares: [MARTIN, MARTINS] };
    expect(lugarEmAberto(p)).toBe(true);
    const n = comLocal(p, "*Aniversário*\nlocal: Martin Bar — R. Exemplo A\nlembrete 30 min antes", "Martin's Bar & Petiscos — Av. Exemplo B");
    expect(lugarEmAberto(n.proposta)).toBe(false);
    expect(n.resumo).toBe("*Aniversário*\nlocal: Martin's Bar & Petiscos — Av. Exemplo B\nlembrete 30 min antes");
  });
  it("a localização do 📎: nome e endereço, ou as coordenadas", () => {
    expect(localDaLocalizacao({ latitude: -23.54, longitude: -46.57, nome: "Martin Bar", endereco: "R. Exemplo A, 120" })).toBe("Martin Bar — R. Exemplo A, 120");
    expect(localDaLocalizacao({ latitude: -23.5401234, longitude: -46.5712345 })).toBe("-23.540123,-46.571235");
  });
  it("o webhook lê a localização e a descreve no texto", () => {
    const [m] = extrairMensagens(
      { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "P" }, messages: [{ id: "w1", from: "5511999990001", type: "location", timestamp: "1", location: { latitude: -23.54, longitude: -46.57, name: "Martin Bar", address: "R. Exemplo A, 120" } }] } }] }] },
      "P",
    );
    expect(m.localizacao).toEqual({ latitude: -23.54, longitude: -46.57, nome: "Martin Bar", endereco: "R. Exemplo A, 120" });
    expect(m.texto).toBe("📍 Localização: Martin Bar — R. Exemplo A, 120");
  });
});
