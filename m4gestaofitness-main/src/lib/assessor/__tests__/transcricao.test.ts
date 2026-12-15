import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INSTRUCAO_TRANSCRICAO, MAX_INLINE, MODELO_TRANSCRICAO, transcrever } from "../transcricao.server";
import type { AudioPronto } from "../audio";

const audio = (n: number): AudioPronto => ({ ok: true, bytes: new Uint8Array(n).fill(7), nome: "voz.wav", tipo: "audio/wav", segundos: 1 });
const json = (corpo: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(corpo), { status: 200, headers: { "content-type": "application/json", ...(init.headers ?? {}) }, ...init });
const resposta = (texto: string) => json({ candidates: [{ content: { parts: [{ text: "pensando", thought: true }, { text: texto }] } }] });

beforeEach(() => { process.env.GEMINI_API_KEY = "teste"; });
afterEach(() => { delete process.env.GEMINI_API_KEY; });

describe("transcrição pelo Gemini", () => {
  it("sem GEMINI_API_KEY falha antes de chamar a rede", async () => {
    delete process.env.GEMINI_API_KEY;
    const f = vi.fn();
    await expect(transcrever(audio(10), f as any)).rejects.toThrow("GEMINI_API_KEY ausente");
    expect(f).not.toHaveBeenCalled();
  });

  it("áudio pequeno vai inline, temperatura 0, sem contexto da conversa; ignora partes de raciocínio", async () => {
    const f = vi.fn().mockResolvedValue(resposta("  Marca reunião\n amanhã  "));
    expect(await transcrever(audio(10), f as any)).toBe("Marca reunião amanhã");
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(url).toContain(`/models/${MODELO_TRANSCRICAO}:generateContent`);
    expect(init.headers["x-goog-api-key"]).toBe("teste");
    const corpo = JSON.parse(init.body);
    expect(corpo.generationConfig.temperature).toBe(0);
    expect(corpo.systemInstruction.parts[0].text).toBe(INSTRUCAO_TRANSCRICAO);
    expect(corpo.contents).toHaveLength(1);
    expect(corpo.contents[0].parts).toEqual([{ inline_data: { mime_type: "audio/wav", data: Buffer.from(new Uint8Array(10).fill(7)).toString("base64") } }]);
  });

  it("áudio grande sobe pela Files API e o arquivo é apagado depois", async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(json({}, { headers: { "x-goog-upload-url": "https://up.example/s1" } }))
      .mockResolvedValueOnce(json({ file: { name: "files/abc", uri: "https://g/files/abc" } }))
      .mockResolvedValueOnce(resposta("oi"))
      .mockResolvedValueOnce(json({}));
    expect(await transcrever(audio(MAX_INLINE + 1), f as any)).toBe("oi");
    expect(f.mock.calls[1][0]).toBe("https://up.example/s1");
    expect(JSON.parse(f.mock.calls[2][1].body).contents[0].parts[0]).toEqual({ file_data: { mime_type: "audio/wav", file_uri: "https://g/files/abc" } });
    expect(f.mock.calls[3][0]).toContain("/v1beta/files/abc");
    expect(f.mock.calls[3][1].method).toBe("DELETE");
  });

  it("apaga o arquivo mesmo se a transcrição falhar, e o erro diz a etapa", async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(json({}, { headers: { "x-goog-upload-url": "https://up.example/s1" } }))
      .mockResolvedValueOnce(json({ file: { name: "files/abc", uri: "u" } }))
      .mockResolvedValueOnce(json({ error: { message: "quota" } }, { status: 429 }))
      .mockResolvedValueOnce(json({}));
    await expect(transcrever(audio(MAX_INLINE + 1), f as any)).rejects.toThrow(/transcrição.*HTTP 429 quota/);
    expect(f.mock.calls[3][1].method).toBe("DELETE");
  });
});
