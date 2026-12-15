import { describe, it, expect, vi } from "vitest";
import { caminhoPdfContrato, guardarPdfContrato } from "../contratoPdf";

const clientFalso = (upload: ReturnType<typeof vi.fn>) => ({
  storage: { from: vi.fn().mockReturnValue({ upload }) },
});

describe("caminho do PDF do contrato", () => {
  it("começa pela unidade — é o que as regras do bucket usam para escopar o acesso", () => {
    expect(caminhoPdfContrato("aricanduva", "0123-456789", "2026-02-10")).toBe(
      "aricanduva/0123456789/2026-02-10.pdf",
    );
  });

  it("preserva histórico: cada emissão vira um arquivo novo", () => {
    const a = caminhoPdfContrato("u1", "999", "2026-02-10");
    const b = caminhoPdfContrato("u1", "999", "2026-05-10");
    expect(a).not.toBe(b);
  });

  it("é determinístico para a mesma emissão", () => {
    expect(caminhoPdfContrato("u1", "999", "2026-02-10")).toBe(caminhoPdfContrato("u1", "999", "2026-02-10"));
  });
});

describe("guardar o PDF nunca derruba a importação", () => {
  it("devolve o caminho quando o envio dá certo", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const r = await guardarPdfContrato(clientFalso(upload) as never, new Blob(), "u1", "999", "2026-02-10");
    expect(r).toEqual({ pdfUrl: "u1/999/2026-02-10.pdf", aviso: null });
  });

  it("erro do bucket vira aviso, não exceção", async () => {
    const upload = vi.fn().mockResolvedValue({ error: { message: "sem permissão" } });
    const r = await guardarPdfContrato(clientFalso(upload) as never, new Blob(), "u1", "999", "2026-02-10");
    expect(r.pdfUrl).toBeNull();
    expect(r.aviso).toMatch(/sem permissão/);
  });

  it("queda de rede vira aviso, não exceção", async () => {
    const upload = vi.fn().mockRejectedValue(new Error("Failed to fetch"));
    const r = await guardarPdfContrato(clientFalso(upload) as never, new Blob(), "u1", "999", "2026-02-10");
    expect(r.pdfUrl).toBeNull();
    expect(r.aviso).toMatch(/Failed to fetch/);
  });
});
