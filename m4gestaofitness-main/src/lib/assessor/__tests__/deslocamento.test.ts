import { describe, expect, it } from "vitest";
import { aplicarEtapa, deslocamentoDaIa, etapaEmAberto, lerBotaoEtapa, rotaPara } from "../deslocamento";
import { antecedenciaDoAviso, enderecoDaMensagem, paramsDoConvite } from "../externos";
import type { PropostaReuniaoExterna } from "../tipos";

const P = (o: Partial<PropostaReuniaoExterna> = {}): PropostaReuniaoExterna => ({
  acao: "reuniao_externa",
  titulo: "Reunião com João",
  inicio: "2026-12-10T10:00",
  fim: "2026-12-10T11:00",
  local: null,
  descricao: null,
  videochamada: false,
  externo: { id: null, nome: "João Prado", telefone: "5511988887777" },
  ...o,
});
const ID = "00000000-0000-4000-8000-000000000009";

describe("quem vai até quem (07/12)", () => {
  it("a ordem das perguntas: modo → lugar/endereço → quem; pronta quando nada falta", () => {
    expect(etapaEmAberto(P({ modoEmAberto: true }))).toBe("modo");
    expect(etapaEmAberto(P({ videochamada: true }))).toBeNull();
    expect(etapaEmAberto(P())).toBe("lugar");
    expect(etapaEmAberto(P({ deslocamento: "dono_vai" }))).toBe("endereco");
    expect(etapaEmAberto(P({ deslocamento: "dono_vai", pedirEndereco: true }))).toBeNull();
    expect(etapaEmAberto(P({ local: "R. Augusta, 2100" }))).toBe("quem");
    expect(etapaEmAberto(P({ local: "R. Augusta, 2100", deslocamento: "encontro" }))).toBeNull();
    // O «Qual destes?» e a espera do 📎 são do mecanismo de lugares.
    expect(etapaEmAberto(P({ aguardaLocal: true }))).toBeNull();
  });

  it("os toques: só valem na etapa certa; online limpa o que era do presencial", () => {
    expect(aplicarEtapa(P({ modoEmAberto: true }), "online")).toMatchObject({ videochamada: true, local: null });
    expect(aplicarEtapa(P({ modoEmAberto: true }), "presencial")).toMatchObject({ videochamada: false, aguardaLocal: true });
    expect(aplicarEtapa(P({ local: "X, 1" }), "eu_vou")).toMatchObject({ deslocamento: "dono_vai" });
    expect(aplicarEtapa(P({ local: "X, 1" }), "online")).toBeNull();
    expect(aplicarEtapa(P({ deslocamento: "dono_vai" }), "pedir")).toMatchObject({ pedirEndereco: true });
    expect(aplicarEtapa(P({ deslocamento: "dono_vai" }), "mando")).toMatchObject({ aguardaLocal: true });
    expect(lerBotaoEtapa(`etapa:${ID}:encontro`)).toEqual({ pendenciaId: ID, valor: "encontro" });
    expect(lerBotaoEtapa(`etapa:${ID}:qualquer`)).toBeNull();
    expect(deslocamentoDaIa("nos_encontramos")).toBe("encontro");
    expect(deslocamentoDaIa(null)).toBeUndefined();
  });

  it("a rota vai a quem se desloca; sem dado (convite de antes), como sempre foi", () => {
    expect(rotaPara("dono_vai")).toEqual({ convidado: false, dono: true });
    expect(rotaPara("convidado_vem")).toEqual({ convidado: true, dono: false });
    expect(rotaPara("encontro")).toEqual({ convidado: true, dono: true });
    expect(rotaPara(null)).toEqual({ convidado: true, dono: false });
    expect(antecedenciaDoAviso(null, "X, 1", "dono_vai")).toBe(60 * 60_000);
    expect(antecedenciaDoAviso(null, "X, 1", "encontro")).toBe(90 * 60_000);
    expect(antecedenciaDoAviso(null, "X, 1")).toBe(90 * 60_000);
  });

  it("o convite diz que o dono vai; o endereço do convidado só vale se parece endereço", () => {
    const base = { nomeExterno: "João Prado", nomeDono: "Gustavo Medeiros", quando: "quinta, 10/12, das 10h às 11h", online: false };
    expect(paramsDoConvite({ ...base, local: "R. Tuiuti, 1200", donoVai: true })[2]).toBe(
      "quinta, 10/12, das 10h às 11h, em R. Tuiuti, 1200 (Gustavo vai até você)",
    );
    expect(paramsDoConvite({ ...base, local: null, donoVai: true })[2]).toBe("quinta, 10/12, das 10h às 11h, presencial (Gustavo vai até você)");
    expect(paramsDoConvite({ ...base, local: "R. Tuiuti, 1200" })[2]).toBe("quinta, 10/12, das 10h às 11h, em R. Tuiuti, 1200");
    expect(enderecoDaMensagem("Rua Tuiuti, 1200", null)).toBe("Rua Tuiuti, 1200");
    expect(enderecoDaMensagem("ok, obrigado", null)).toBeNull();
    expect(enderecoDaMensagem("às 10h", null)).toBeNull();
    expect(enderecoDaMensagem(null, "Café Lema — R. Augusta, 2100")).toBe("Café Lema — R. Augusta, 2100");
  });
});

describe("o link de «Como chegar» (07/12: ocupava a tela)", () => {
  it("do lugar do Google, só o endereço; vírgula sem codificar", async () => {
    const { comoChegar } = await import("../chamadas");
    const r = comoChegar(
      "VetGo Centro Veterinário - Veterinária Tatuapé e Anália Franco, Felinos, Vacinação — R. Cantagalo, 619 - Vila Gomes Cardim, São Paulo - SP, 03319-000",
    );
    expect(r.google).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=R.%20Cantagalo,%20619%20-%20Vila%20Gomes%20Cardim,%20S%C3%A3o%20Paulo%20-%20SP,%2003319-000",
    );
    expect(r.waze).toBe("https://waze.com/ul?q=R.%20Cantagalo,%20619%20-%20Vila%20Gomes%20Cardim,%20S%C3%A3o%20Paulo%20-%20SP,%2003319-000&navigate=yes");
    // Sem « — », ou depois dele sem número (não é endereço): o texto inteiro.
    expect(comoChegar("Av. Paulista, 1000").google).toContain("destination=Av.%20Paulista,%201000");
    expect(comoChegar("Escritório — Matriz").google).toContain("destination=Escrit%C3%B3rio%20%E2%80%94%20Matriz");
  });
});

describe("a rota com os botões vai sempre por modelo (07/12)", () => {
  it("lembrete do convidado com Maps e Waze: modelo também dentro da janela; o do Meet, como antes", async () => {
    const { viaDoAvisoAoExterno } = await import("../externos");
    const base = { temModelo: true, temAcao: false, tamanhoDoCorpo: 200 };
    expect(viaDoAvisoAoExterno({ ...base, janelaAberta: true, modeloComRota: true })).toBe("modelo");
    expect(viaDoAvisoAoExterno({ ...base, janelaAberta: false, modeloComRota: true })).toBe("modelo");
    expect(viaDoAvisoAoExterno({ ...base, janelaAberta: true, temAcao: true })).toBe("link");
    expect(viaDoAvisoAoExterno({ ...base, janelaAberta: true })).toBe("texto");
  });

  it("«Como chegar» ao marcar: o texto do modelo e a reserva com o link curto", async () => {
    const { comoChegarDoMarcado } = await import("../externos");
    const r = comoChegarDoMarcado("Gustavo Medeiros", "Consulta no veterinário", "terça, 08/12, às 11h", "VetGo Centro — R. Cantagalo, 619 - São Paulo");
    // 07/12: o `_v2` (regras de Utilidade) e o antigo de reserva, com os params dele.
    expect(r.nome).toBe("m4_como_chegar_v2");
    expect(r.texto).toBe(
      "*Compromisso marcado*\n\nGustavo, seu compromisso *Consulta no veterinário* ficou marcado para terça, 08/12, às 11h.\n\n*Local:* VetGo Centro — R. Cantagalo, 619 - São Paulo\n\nUse os botões abaixo para ver o trajeto até o local.",
    );
    expect(r.reserva).toEqual({ nome: "m4_como_chegar", params: ["Consulta no veterinário", "terça, 08/12, às 11h", "VetGo Centro — R. Cantagalo, 619 - São Paulo"] });
    expect(r.textoComLinks).not.toContain("Use os botões");
    expect(r.sufixos).toEqual(["R.%20Cantagalo,%20619%20-%20S%C3%A3o%20Paulo", "R.%20Cantagalo,%20619%20-%20S%C3%A3o%20Paulo"]);
    expect(r.textoComLinks).toMatch(/\*Local:\* VetGo Centro — R\. Cantagalo, 619 - São Paulo\n\nGoogle Maps: https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=R\.%20Cantagalo,%20619%20-%20S%C3%A3o%20Paulo\nWaze: /);
  });
});
