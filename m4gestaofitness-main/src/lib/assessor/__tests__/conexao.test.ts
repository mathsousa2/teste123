import { describe, expect, it } from "vitest";
import { emailDoDominio, paginaDeConexao } from "../conexao";

describe("a conexão da agenda própria", () => {
  it("só conta do domínio do M4 — sem diferenciar maiúscula; subdomínio e outro domínio não", () => {
    expect(emailDoDominio("Eric@M4GestaoFitness.com.br", "m4gestaofitness.com.br")).toBe(true);
    expect(emailDoDominio("eric@gmail.com", "m4gestaofitness.com.br")).toBe(false);
    expect(emailDoDominio("eric@mail.m4gestaofitness.com.br", "m4gestaofitness.com.br")).toBe(false);
    expect(emailDoDominio("m4gestaofitness.com.br", "m4gestaofitness.com.br")).toBe(false);
    expect(emailDoDominio("@m4gestaofitness.com.br", "m4gestaofitness.com.br")).toBe(false);
    expect(emailDoDominio(null, "m4gestaofitness.com.br")).toBe(false);
  });

  it("a página de volta é fixa, sem cache, e diz o que fazer em cada caso", async () => {
    const ok = paginaDeConexao("ok");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Cache-Control")).toBe("no-store");
    expect(await ok.text()).toContain("Pode voltar ao WhatsApp");
    const errada = paginaDeConexao("dominio");
    expect(errada.status).toBe(400);
    expect(await errada.text()).toContain("@m4gestaofitness.com.br");
  });
});
