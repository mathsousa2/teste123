import { describe, it, expect, vi } from "vitest";
import {
  estadoInicial, lerCodigo, lerConviteDaUrl, montarCodigo, montarLinkConvite,
  resgatar, tipoValido, type ConviteToken,
} from "@/lib/auth/conviteToken";
import { deveConfirmarEmailAoDefinirSenha } from "@/lib/auth/confirmarConvidado";

function ok(l: ReturnType<typeof lerConviteDaUrl>): ConviteToken {
  if (l.estado !== "ok") throw new Error(`esperava ok, veio ${l.estado}`);
  return l.token;
}

describe("link do convite", () => {
  it("é um endereço nosso, com UM parâmetro só", () => {
    const l = montarLinkConvite("https://m4gestaofitness.com.br", "abc123", "invite");
    expect(l).toBe("https://m4gestaofitness.com.br/contas/convite?c=invite.abc123");
    expect(l).not.toContain("supabase.co");
    expect(l).not.toContain("/auth/v1/verify");
    expect(l).not.toContain("&");
  });

  it("tipo desconhecido não vira link", () => {
    expect(() => montarLinkConvite("https://x.com", "abc", "qualquer")).toThrow();
  });

  it("tipoValido nunca chuta", () => {
    expect(tipoValido("invite")).toBe("invite");
    expect(tipoValido("recovery")).toBe("recovery");
    expect(tipoValido("magiclink")).toBe("magiclink");
    expect(tipoValido(undefined)).toBeNull();
    expect(tipoValido("qualquer")).toBeNull();
    expect(montarCodigo("recovery", "z")).toBe("recovery.z");
  });
});

describe("leitura do código", () => {
  it("formato novo funciona", () => {
    expect(lerCodigo("invite.abc123")).toEqual({ estado: "ok", token: { tokenHash: "abc123", tipo: "invite" } });
    expect(ok(lerConviteDaUrl(new URLSearchParams("c=magiclink.tok")))).toEqual({ tokenHash: "tok", tipo: "magiclink" });
  });

  it("formato inválido, tipo desconhecido e link truncado dão link inválido", () => {
    expect(lerCodigo("abc123").estado).toBe("invalido");        // sem tipo
    expect(lerCodigo("banana.abc").estado).toBe("invalido");    // tipo desconhecido
    expect(lerCodigo("invite.").estado).toBe("invalido");       // sem hash
    expect(lerCodigo(".abc").estado).toBe("invalido");
    // Truncado no meio (WhatsApp/Outlook): nunca vira magiclink calado.
    const truncado = lerConviteDaUrl({ c: "invite" });
    expect(truncado.estado).toBe("invalido");
    expect(estadoInicial(truncado)).toBe("invalido");
  });

  it("formato antigo com t continua funcionando; sem t é recusado", () => {
    expect(ok(lerConviteDaUrl({ th: "tok", t: "invite" }))).toEqual({ tokenHash: "tok", tipo: "invite" });
    expect(lerConviteDaUrl({ th: "tok" }).estado).toBe("invalido");
    expect(lerConviteDaUrl({ th: "tok", t: "banana" }).estado).toBe("invalido");
  });
});

describe("carregar a página não consome o token", () => {
  it("com token, a página nasce esperando o clique", () => {
    const leitura = lerConviteDaUrl({ c: "invite.tok" });
    const verificar = vi.fn();
    expect(estadoInicial(leitura)).toBe("aguardando_clique");
    expect(verificar).not.toHaveBeenCalled();
  });

  it("só o clique chama verifyOtp, uma vez, com token_hash e tipo", async () => {
    const token = ok(lerConviteDaUrl(new URLSearchParams("c=magiclink.tok")));
    const verificar = vi.fn(async () => ({ error: null }));
    const r = await resgatar(token, verificar);
    expect(r).toEqual({ ok: true });
    expect(verificar).toHaveBeenCalledTimes(1);
    expect(verificar).toHaveBeenCalledWith({ token_hash: "tok", type: "magiclink" });
  });

  it("o motivo real do verifyOtp chega até a tela", async () => {
    const token = ok(lerConviteDaUrl({ c: "invite.tok" }));
    const r = await resgatar(token, async () => ({ error: { message: "Token has expired or is invalid" } }));
    expect(r).toEqual({ ok: false, motivo: "Token has expired or is invalid" });
  });

  it("exceção do cliente também vira motivo, não silêncio", async () => {
    const token = ok(lerConviteDaUrl({ c: "invite.tok" }));
    const r = await resgatar(token, async () => { throw new Error("Failed to fetch"); });
    expect(r).toEqual({ ok: false, motivo: "Failed to fetch" });
  });

  it("sem token, não há o que resgatar", () => {
    expect(lerConviteDaUrl({}).estado).toBe("sem_token");
    expect(estadoInicial({ estado: "sem_token" })).toBe("sem_token");
  });
});

describe("senha definida pelo admin confirma o e-mail de quem foi convidado", () => {
  it("convidado sem confirmação: confirma", () => {
    expect(deveConfirmarEmailAoDefinirSenha({
      invitedAt: "2026-08-11T17:35:24Z", emailConfirmedAt: null,
    })).toBe(true);
  });
  it("conta criada por outro caminho: não mexe", () => {
    expect(deveConfirmarEmailAoDefinirSenha({ invitedAt: null, emailConfirmedAt: null })).toBe(false);
  });
  it("já confirmado: nada a fazer", () => {
    expect(deveConfirmarEmailAoDefinirSenha({
      invitedAt: "2026-08-11T17:35:24Z", emailConfirmedAt: "2026-08-12T00:00:00Z",
    })).toBe(false);
  });
});
