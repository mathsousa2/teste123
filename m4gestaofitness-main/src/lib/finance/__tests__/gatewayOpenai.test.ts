import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  mensagemDeErro, lerUso, somarUso, redigirResposta, escolherFerramenta,
  MODELO_ROTEADOR, MODELO_ESCRITOR,
} from "../ia/gateway.server";
import { orionLigado, TEXTO_ORION_DESLIGADO } from "../ia/flags";

function sse(frames: unknown[]): Response {
  const corpo = frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join("");
  const stream = new ReadableStream<Uint8Array>({
    start(c) { c.enqueue(new TextEncoder().encode(corpo)); c.close(); },
  });
  return new Response(stream, { status: 200 });
}

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; vi.restoreAllMocks(); });
beforeEach(() => { process.env["OPENAI_API_KEY"] = "sk-teste"; });

describe("gateway direto com a OpenAI", () => {
  it("sem a chave, o erro NOMEIA a variável", async () => {
    delete process.env["OPENAI_API_KEY"];
    await expect(redigirResposta("i", "p")).rejects.toThrow("OPENAI_API_KEY não configurada");
  });

  it("chama api.openai.com com Bearer e sem cabeçalhos do Lovable", async () => {
    const spy = vi.fn(async () => sse([
      { type: "response.output_text.delta", delta: "oi" },
      { type: "response.completed", response: {} },
    ]));
    globalThis.fetch = spy as unknown as typeof fetch;
    const txt = await redigirResposta("instr", "entrada");
    expect(txt).toBe("oi");
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/responses");
    const h = init.headers as Record<string, string>;
    expect(h["Authorization"]).toBe("Bearer sk-teste");
    expect(h["Lovable-API-Key"]).toBeUndefined();
    expect(Object.keys(h).some((k) => k.startsWith("X-Lovable-AIG"))).toBe(false);
    expect(JSON.parse(String(init.body)).model).toBe(MODELO_ESCRITOR);
  });

  it("o roteador usa o motor do roteador", async () => {
    const spy = vi.fn(async () => sse([
      { type: "response.output_text.delta", delta: JSON.stringify({ tipo: "fora", chamadas: [], perguntaDeVolta: null }) },
      { type: "response.completed", response: {} },
    ]));
    globalThis.fetch = spy as unknown as typeof fetch;
    await escolherFerramenta("instr", "oi");
    const [, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).model).toBe(MODELO_ROTEADOR);
  });

  it("três mensagens diferentes: 401, 429 com quota, 429 sem quota", () => {
    expect(mensagemDeErro(401, "{}")).toBe("A chave da OpenAI foi recusada. Confira o segredo OPENAI_API_KEY.");
    expect(mensagemDeErro(429, '{"error":{"code":"insufficient_quota"}}')).toBe("O saldo da OpenAI acabou.");
    expect(mensagemDeErro(429, '{"error":{"code":"rate_limit_exceeded"}}'))
      .toBe("Muitas perguntas em sequência. Tente de novo em instantes.");
    expect(mensagemDeErro(500, "boom")).toBe("Falha na IA (500): boom");
  });

  it("erro HTTP vira a mensagem traduzida", async () => {
    globalThis.fetch = (async () => new Response('{"error":{"code":"insufficient_quota"}}', { status: 429 })) as unknown as typeof fetch;
    await expect(redigirResposta("i", "p")).rejects.toThrow("O saldo da OpenAI acabou.");
  });
});

describe("consumo real", () => {
  it("lê o usage do response.completed", async () => {
    globalThis.fetch = (async () => sse([
      { type: "response.output_text.delta", delta: "ok" },
      {
        type: "response.completed",
        response: { usage: { input_tokens: 1200, output_tokens: 300, input_tokens_details: { cached_tokens: 800 } } },
      },
    ])) as unknown as typeof fetch;
    let uso: unknown = undefined;
    await redigirResposta("i", "p", (u) => { uso = u; });
    expect(uso).toEqual({ entrada: 1200, cache: 800, saida: 300 });
  });

  it("soma as duas chamadas da mesma pergunta", () => {
    const soma = somarUso({ entrada: 10, cache: 4, saida: 2 }, { entrada: 5, cache: 1, saida: 3 });
    expect(soma).toEqual({ entrada: 15, cache: 5, saida: 5 });
    expect(somarUso(null, { entrada: 5, cache: 1, saida: 3 })).toEqual({ entrada: 5, cache: 1, saida: 3 });
    expect(somarUso(null, null)).toBeNull();
  });

  it("usage ausente devolve null e NÃO derruba a resposta", async () => {
    globalThis.fetch = (async () => sse([
      { type: "response.output_text.delta", delta: "resposta viva" },
      { type: "response.completed", response: {} },
    ])) as unknown as typeof fetch;
    let uso: unknown = undefined;
    const txt = await redigirResposta("i", "p", (u) => { uso = u; });
    expect(txt).toBe("resposta viva");
    expect(uso).toBeNull();
    expect(lerUso(undefined)).toBeNull();
    expect(lerUso({ usage: null })).toBeNull();
  });
});

describe("interruptor", () => {
  it("desligado só quando a linha diz ligado:false", () => {
    expect(orionLigado({ ligado: false })).toBe(false);
    expect(orionLigado({ ligado: true })).toBe(true);
    expect(orionLigado(null)).toBe(true);
    expect(orionLigado(undefined)).toBe(true);
  });

  it("o texto do desligamento é o combinado", () => {
    expect(TEXTO_ORION_DESLIGADO).toBe("A Mensa está desligada no momento. Os números continuam nas telas.");
  });
});
