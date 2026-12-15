import { describe, expect, it } from "vitest";
import {
  A_CONFIRMAR,
  avisoAoDono,
  avisoDeRespostaPorEmail,
  botoesDoConvite,
  codigoDe,
  extrairCodigo,
  idDoBotao,
  lerBotao,
  linkDeConvite,
  mensagemDoLink,
  payloadsDoConvite,
  pedeParaParar,
  reuniaoEmFrase,
  telefoneDeContato,
  textoDoConvite,
  antecedenciaDoAviso,
  ANTECEDENCIA_PRESENCIAL_MIN,
  codigoDoMeet,
  lembreteDoConvidado,
  textoDoLinkDaReuniao,
  viaDoAvisoAoExterno,
  URL_BASE_GOOGLE_MAPS,
  URL_BASE_WAZE,
} from "../externos";
import { componentesComUrl } from "@/lib/messaging/whatsapp.server";
import { extrairMensagens, textoDoCartao } from "../meta";

const ID = "11111111-1111-4111-8111-111111111111";

describe("o convite pelo link", () => {
  it("o código tem 6 caracteres sem 0/O/1/I, e volta da mensagem que a pessoa manda", () => {
    const c = codigoDe(new Uint8Array([0, 1, 2, 3, 30, 31]));
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(extrairCodigo(mensagemDoLink(c))).toBe(c);
    expect(extrairCodigo("oi, tudo bem?")).toBeNull();
  });

  it("o link abre o WhatsApp do Matheus IV com a mensagem pronta", () => {
    expect(linkDeConvite("+55 11 4000-0000", "ABC123")).toBe(
      `https://wa.me/551140000000?text=${encodeURIComponent("Olá! Quero confirmar a reunião (código ABC123).")}`,
    );
  });

  it("o telefone do cartão vira só dígitos com o 55; número curto ou torto é recusado", () => {
    expect(telefoneDeContato("(11) 99999-8888")).toBe("5511999998888");
    expect(telefoneDeContato("+55 11 99999-8888")).toBe("5511999998888");
    expect(telefoneDeContato("+1 415 555 0172")).toBe("14155550172");
    expect(telefoneDeContato("9999")).toBeNull();
  });

  it("os botões: o id volta ao convite e à ação; id de outro formato não vale", () => {
    expect(botoesDoConvite(ID).map((b) => b.titulo)).toEqual(["Confirmo", "Não posso", "Não receber mais"]);
    expect(botoesDoConvite(ID).every((b) => b.titulo.length <= 20)).toBe(true);
    expect(lerBotao(idDoBotao(ID, "sim"))).toEqual({ conviteId: ID, acao: "sim" });
    expect(lerBotao("conv:x:sim")).toBeNull();
    expect(lerBotao(null)).toBeNull();
  });
});

describe("os textos para quem é de fora", () => {
  it("a apresentação só no primeiro contato", () => {
    const base = { nomeExterno: "João Silva", nomeDono: "Gustavo Medeiros", quando: "quinta, 08/10, das 10h às 11h", online: true, local: null };
    expect(textoDoConvite({ ...base, primeiroContato: true })).toBe(
      "Olá, João! Prazer, eu sou o Matheus IV e cuido da agenda de Gustavo Medeiros, da M4 Gestão Fitness.\n\n" +
        "Gustavo gostaria de confirmar uma reunião com você para quinta, 08/10, das 10h às 11h, online. Você confirma?",
    );
    expect(textoDoConvite({ ...base, primeiroContato: false })).not.toContain("Sou o Matheus IV");
    expect(textoDoConvite({ ...base, online: false, local: "Av. Paulista, 1000", primeiroContato: false })).toContain(", em Av. Paulista, 1000.");
  });

  it("o aviso ao dono, e a frase da reunião sem o «[a confirmar]»", () => {
    const reuniao = reuniaoEmFrase(`${A_CONFIRMAR}Reunião com João Silva`, "quinta, 08/10, das 10h às 11h");
    expect(reuniao).toBe("*Reunião com João Silva*, quinta, 08/10, das 10h às 11h");
    expect(avisoAoDono("sim", "Gustavo Medeiros", "João Silva", reuniao)).toBe(
      "Gustavo, João Silva confirmou presença em *Reunião com João Silva*, quinta, 08/10, das 10h às 11h.",
    );
    expect(avisoDeRespostaPorEmail("Gustavo", "Ana", "declined", reuniao)).toContain("Ana recusou o convite para");
  });
});

describe("o cartão de contato e o botão, na chegada", () => {
  it("o cartão vira texto com nome e telefone", () => {
    expect(textoDoCartao([{ name: { formatted_name: "João Silva" }, phones: [{ phone: "+55 11 99999-8888", wa_id: "5511999998888" }] }])).toBe(
      "Cartão de contato: João Silva, telefone +55 11 99999-8888",
    );
    expect(textoDoCartao([])).toBeNull();
  });

  it("o webhook entrega o cartão como texto e o id do botão", () => {
    const payload = (msg: object) => ({
      object: "whatsapp_business_account",
      entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "PN" }, messages: [msg] } }] }],
    });
    const [cartao] = extrairMensagens(
      payload({ id: "w1", from: "5511999990001", type: "contacts", contacts: [{ name: { formatted_name: "João Silva" }, phones: [{ phone: "+55 11 99999-8888" }] }] }),
      "PN",
    );
    expect(cartao.texto).toBe("Cartão de contato: João Silva, telefone +55 11 99999-8888");
    const [botao] = extrairMensagens(
      payload({ id: "w2", from: "5511999998888", type: "interactive", interactive: { button_reply: { id: idDoBotao(ID, "sim"), title: "Confirmo" } } }),
      "PN",
    );
    expect(botao).toMatchObject({ texto: "Confirmo", botaoId: `conv:${ID}:sim` });
  });
});

describe("aviso antes da reunião a quem é de fora (m4_lembrete_convidado)", () => {
  it("presencial: corpo com a hora e o local, 2 sufixos iguais (endereço codificado)", () => {
    const m = lembreteDoConvidado("Gabriella Souza", "Gustavo Medeiros", "10h", null, "Av. Paulista, 1000")!;
    expect(m.nome).toBe("m4_lembrete_convidado_v2");
    expect(m.reserva).toEqual({ nome: "m4_lembrete_convidado", params: m.params });
    expect(m.params).toEqual(["Gabriella", "Gustavo", "10h", "Av. Paulista, 1000"]);
    expect(m.sufixos).toEqual(["Av.%20Paulista%2C%201000", "Av.%20Paulista%2C%201000"]);
    expect(m.texto).toBe(
      "*Lembrete de reunião*\n\nGabriella, sua reunião com Gustavo é hoje às 10h.\n\n*Local:* Av. Paulista, 1000\n\nUse os botões abaixo para ver o trajeto até o local.",
    );
  });

  it("URL codificada: acento, vírgula, «/» e quebra de linha viram uma URL que abre", () => {
    const local = "Rua São João, 12/3 - Sé,\nSão Paulo";
    const m = lembreteDoConvidado("Ana", "Gustavo", "14h30", null, local)!;
    expect(m.params[3]).toBe("Rua São João, 12/3 - Sé, São Paulo");
    const suf = m.sufixos[0];
    expect(suf).toBe("Rua%20S%C3%A3o%20Jo%C3%A3o%2C%2012%2F3%20-%20S%C3%A9%2C%20S%C3%A3o%20Paulo");
    expect(suf).not.toMatch(/[\s,\/ãéÃ&?#]/);
    const google = new URL(URL_BASE_GOOGLE_MAPS + suf);
    expect(google.searchParams.get("destination")).toBe("Rua São João, 12/3 - Sé, São Paulo");
    expect(google.searchParams.get("api")).toBe("1");
    const waze = new URL(URL_BASE_WAZE + suf);
    expect(waze.searchParams.get("q")).toBe("Rua São João, 12/3 - Sé, São Paulo");
    expect(waze.searchParams.get("navigate")).toBe("yes");
    // «&» no endereço não vira outro parâmetro.
    const comE = lembreteDoConvidado("Ana", "Gustavo", "9h", null, "Galeria A&B, loja 3")!;
    expect(new URL(URL_BASE_WAZE + comE.sufixos[1]).searchParams.get("q")).toBe("Galeria A&B, loja 3");
  });

  it("online: só Meet, o código da sala é o sufixo; outro link ou nada → sem modelo", () => {
    const m = lembreteDoConvidado("João Silva", "Gustavo", "10h", "https://meet.google.com/abc-defg-hij?authuser=0", "Sala 2")!;
    expect(m.nome).toBe("m4_lembrete_convidado_online");
    expect(m.params).toEqual(["João", "Gustavo", "10h"]);
    expect(m.sufixos).toEqual(["abc-defg-hij"]);
    expect(m.texto).toBe("*Lembrete de reunião*\n\nJoão, sua reunião com Gustavo é hoje às 10h.\n\n_É online: toque abaixo para entrar._");
    expect(lembreteDoConvidado("João", "Gustavo", "10h", "https://zoom.us/j/123", null)).toBeNull();
    expect(lembreteDoConvidado("João", "Gustavo", "10h", null, null)).toBeNull();
    expect(lembreteDoConvidado("João", "Gustavo", "10h", null, "   ")).toBeNull();
    expect(codigoDoMeet("https://meet.google.com.evil.com/abc")).toBeNull();
    expect(codigoDoMeet("http://meet.google.com/abc-defg-hij")).toBeNull();
  });

  it("antecedência: presencial 1h30 fixo, online 30 min (com link vale o link)", () => {
    expect(ANTECEDENCIA_PRESENCIAL_MIN).toBe(90);
    expect(antecedenciaDoAviso(null, "Av. Paulista, 1000")).toBe(90 * 60_000);
    expect(antecedenciaDoAviso("https://meet.google.com/abc", "Av. Paulista, 1000")).toBe(30 * 60_000);
    expect(antecedenciaDoAviso(null, null)).toBe(30 * 60_000);
  });

  it("texto livre (alternativa) diz a hora, não «30 minutos»", () => {
    expect(textoDoLinkDaReuniao("João Silva", "Gustavo", "10h", "https://meet.google.com/abc", null)).toBe(
      "João, a reunião com Gustavo é hoje às 10h. Link: https://meet.google.com/abc",
    );
  });

  it("escolha template × texto: fora da janela, modelo se houver, senão recado; dentro, texto (com botão de link)", () => {
    expect(viaDoAvisoAoExterno({ janelaAberta: false, temModelo: true, temAcao: true, tamanhoDoCorpo: 100 })).toBe("modelo");
    expect(viaDoAvisoAoExterno({ janelaAberta: false, temModelo: false, temAcao: true, tamanhoDoCorpo: 100 })).toBe("recado");
    expect(viaDoAvisoAoExterno({ janelaAberta: true, temModelo: true, temAcao: true, tamanhoDoCorpo: 100 })).toBe("link");
    expect(viaDoAvisoAoExterno({ janelaAberta: true, temModelo: true, temAcao: false, tamanhoDoCorpo: 100 })).toBe("texto");
    expect(viaDoAvisoAoExterno({ janelaAberta: true, temModelo: false, temAcao: true, tamanhoDoCorpo: 2000 })).toBe("texto");
  });

  it("o envio à Meta: corpo + um componente de botão URL por sufixo, na ordem", () => {
    const m = lembreteDoConvidado("Ana", "Gustavo", "10h", null, "Av. Paulista, 1000")!;
    expect(componentesComUrl(m.params, m.sufixos)).toEqual([
      { type: "body", parameters: m.params.map((text) => ({ type: "text", text })) },
      { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "Av.%20Paulista%2C%201000" }] },
      { type: "button", sub_type: "url", index: "1", parameters: [{ type: "text", text: "Av.%20Paulista%2C%201000" }] },
    ]);
  });
});

describe("convite _v2 (Utilidade, 06/12): sem «Não receber mais» no modelo", () => {
  const C = "11111111-2222-4333-8444-555555555555";
  it("os payloads seguem os botões de cada modelo", () => {
    const b = botoesDoConvite(C);
    expect(payloadsDoConvite("m4_convite_v2", b)).toEqual([`conv:${C}:sim`, `conv:${C}:nao`]);
    expect(payloadsDoConvite("m4_convite_reuniao", b)).toEqual([`conv:${C}:sim`, `conv:${C}:nao`, `conv:${C}:parar`]);
  });

  it("o pedido de parar por texto: só quando a mensagem É o pedido", () => {
    for (const t of ["parar", "Parar.", "PARE", "pare!", "sair", "Sair", "não quero mais", "Nao quero mais!!", "stop", "não receber mais", "pare de me mandar mensagens", "Não quero mais receber isso", "não me mande mais nada"])
      expect(pedeParaParar(t), t).toBe(true);
    for (const t of ["Não posso, vou sair mais cedo", "posso parar o carro aí?", "cancelar", "oi", "", null, "Confirmo"])
      expect(pedeParaParar(t), String(t)).toBe(false);
  });
});
