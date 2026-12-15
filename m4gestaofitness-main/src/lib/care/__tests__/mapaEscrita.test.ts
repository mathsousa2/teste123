import { describe, it, expect } from "vitest";
import { decidirEscritaMapa, apurarLote } from "@/lib/care/mapaEscrita";

describe("decidirEscritaMapa — quem escreve no mapa", () => {
  it("gestão (admin/GG/gerente da unidade) grava direto", () => {
    expect(decidirEscritaMapa({ podeGerenciar: true, propoeApenas: false })).toBe("direto");
  });
  it("gestão vence mesmo se propoeApenas vier marcado por engano", () => {
    expect(decidirEscritaMapa({ podeGerenciar: true, propoeApenas: true })).toBe("direto");
  });
  it("líder sem gestão na unidade grava proposta", () => {
    expect(decidirEscritaMapa({ podeGerenciar: false, propoeApenas: true })).toBe("proposta");
  });
  it("professor/técnico/estagiário (nem gestão nem líder) não escrevem", () => {
    expect(decidirEscritaMapa({ podeGerenciar: false, propoeApenas: false })).toBe("negado");
  });
});

describe("apurarLote — supabase-js não lança, devolve { error }", () => {
  it("lote vazio não é sucesso de nada", () => {
    expect(apurarLote([])).toEqual({ ok: 0, falhas: 0, mensagem: null });
  });
  it("todos aceitos → ok conta todos, sem mensagem", () => {
    expect(apurarLote([{ error: null }, { error: null }, {}]))
      .toEqual({ ok: 3, falhas: 0, mensagem: null });
  });
  it("todos recusados → ok=0 e mensagem do banco", () => {
    const r = apurarLote([
      { error: { message: "new row violates row-level security policy" } },
      { error: { message: "outra falha" } },
    ]);
    expect(r).toEqual({ ok: 0, falhas: 2, mensagem: "new row violates row-level security policy" });
  });
  it("parcial → conta os dois lados, mensagem da primeira falha", () => {
    const r = apurarLote([
      { error: null },
      { error: { message: "rls" } },
      { error: null },
      { error: { message: "outra" } },
    ]);
    expect(r.ok).toBe(2);
    expect(r.falhas).toBe(2);
    expect(r.mensagem).toBe("rls");
  });
  it("erro sem message não derruba a apuração", () => {
    const r = apurarLote([{ error: {} }]);
    expect(r).toEqual({ ok: 0, falhas: 1, mensagem: null });
  });
});
