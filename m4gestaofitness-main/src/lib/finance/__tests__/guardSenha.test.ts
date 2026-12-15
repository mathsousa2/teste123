import { describe, it, expect } from "vitest";
import {
  precisaCriarSenha,
  verificarSenha,
  ROTA_CRIAR_SENHA,
} from "@/lib/auth/guardSenha";

describe("trava de senha nos guardas de rota", () => {
  it("sessão sem senha indo para /onboarding é redirecionada", () => {
    expect(precisaCriarSenha(false, "/onboarding")).toBe(true);
  });

  it("sessão sem senha em qualquer rota de _authenticated é redirecionada", () => {
    for (const p of [
      "/contas/dashboard",
      "/contas/lancamentos",
      "/contas/portal",
      "/contas/perfil",
      "/contas/usuarios",
    ]) {
      expect(precisaCriarSenha(false, p)).toBe(true);
    }
  });

  it("sessão COM senha passa direto em ambas", () => {
    expect(precisaCriarSenha(true, "/onboarding")).toBe(false);
    expect(precisaCriarSenha(true, "/contas/dashboard")).toBe(false);
    expect(precisaCriarSenha(true, ROTA_CRIAR_SENHA)).toBe(false);
  });

  it("/contas/convite nunca redireciona para si mesma (sem laço)", () => {
    expect(precisaCriarSenha(false, ROTA_CRIAR_SENHA)).toBe(false);
    expect(precisaCriarSenha(false, "/contas/convite?x=1")).toBe(false);
  });
});

describe("verificação de senha na tela de convite", () => {
  const semEspera = async () => {};

  it("erro na consulta NÃO libera o fluxo — cai no estado de erro", async () => {
    let chamadas = 0;
    const r = await verificarSenha(
      async () => { chamadas++; throw new Error("rede"); },
      { espera: semEspera },
    );
    expect(r).toEqual({ estado: "erro" });
    expect(chamadas).toBe(3); // três tentativas antes de desistir
  });

  it("sucesso devolve a resposta real", async () => {
    expect(await verificarSenha(async () => ({ temSenha: false }), { espera: semEspera }))
      .toEqual({ estado: "ok", temSenha: false });
    expect(await verificarSenha(async () => ({ temSenha: true }), { espera: semEspera }))
      .toEqual({ estado: "ok", temSenha: true });
  });

  it("recupera se uma tentativa intermediária falhar", async () => {
    let n = 0;
    const r = await verificarSenha(
      async () => { if (++n < 3) throw new Error("frio"); return { temSenha: false }; },
      { espera: semEspera },
    );
    expect(r).toEqual({ estado: "ok", temSenha: false });
  });
});
