import { describe, expect, it } from "vitest";
import { horaFalada } from "../tempo";
import { paraWhatsApp, primeiroNome, VOZ } from "../voz";

describe("o formato do WhatsApp, mesmo quando a IA escorrega", () => {
  it("negrito e itálico de markdown viram os do WhatsApp; o do WhatsApp fica como está", () => {
    expect(paraWhatsApp("**Reunião** às 15h e __agora__")).toBe("*Reunião* às 15h e _agora_");
    expect(paraWhatsApp("*Reunião* às 15h")).toBe("*Reunião* às 15h");
  });

  it("título vira linha comum; marcador de lista vira «•»; conta no meio da frase não", () => {
    expect(paraWhatsApp("## Amanhã\n- banco às 10h\n* dentista\n+ mercado")).toBe("Amanhã\n• banco às 10h\n• dentista\n• mercado");
    expect(paraWhatsApp("são 5 * 3 = 15")).toBe("são 5 * 3 = 15");
  });

  it("link de markdown vira «texto: url»; crase solta sai; linhas em branco a mais somem", () => {
    expect(paraWhatsApp("Entre pelo [Meet](https://meet.google.com/abc)")).toBe("Entre pelo Meet: https://meet.google.com/abc");
    expect(paraWhatsApp("o código `M4` está certo")).toBe("o código M4 está certo");
    expect(paraWhatsApp("um\n\n\n\ndois\n")).toBe("um\n\ndois");
  });
});

describe("a voz do meio-termo", () => {
  it("a hora como se fala", () => {
    expect(horaFalada("15:00")).toBe("15h");
    expect(horaFalada("15:30")).toBe("15h30");
    expect(horaFalada("09:00")).toBe("9h");
    expect(horaFalada("00:00")).toBe("0h");
  });

  it("o primeiro nome, e as regras que a IA recebe (sem «pra», sem emoji)", () => {
    expect(primeiroNome("Gustavo Medeiros")).toBe("Gustavo");
    expect(VOZ.join(" ")).toContain("«para», nunca «pra»");
    expect(VOZ.join(" ")).toContain("Sem emoji.");
  });
});
