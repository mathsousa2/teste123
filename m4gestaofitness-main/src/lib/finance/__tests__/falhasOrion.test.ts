import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { escolherFerramenta, FalhaIA, MAX_TOKENS_ROTEADOR } from "../ia/gateway.server";
import {
  TEXTO_FALHA,
  ROTULO_FALHA,
  textoDeFalha,
  mensagemAmigavel,
  podeEnviar,
  type MotivoFalhaIA,
} from "../ia/falhas";
import { TEXTO_ORION_DESLIGADO } from "../ia/flags";

function sse(frames: unknown[]): Response {
  const corpo = frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join("");
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new TextEncoder().encode(corpo));
      c.close();
    },
  });
  return new Response(stream, { status: 200 });
}

const escolhaOk = {
  type: "response.output_text.delta",
  delta: JSON.stringify({ tipo: "fora", chamadas: [], perguntaDeVolta: null }),
};
const completou = { type: "response.completed", response: {} };

const original = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = original;
  vi.restoreAllMocks();
});
beforeEach(() => {
  process.env["OPENAI_API_KEY"] = "sk-teste";
});

describe("eventos terminais do stream não são mais engolidos", () => {
  it("frame `error` com HTTP 200 vira falha do PROVEDOR com a mensagem dele", async () => {
    globalThis.fetch = (async () =>
      sse([
        {
          type: "error",
          error: { code: "credit_balance_exhausted", message: "You have no credits remaining." },
        },
      ])) as unknown as typeof fetch;
    const e = await escolherFerramenta("i", "p").catch((x) => x as FalhaIA);
    expect(e).toBeInstanceOf(FalhaIA);
    expect((e as FalhaIA).motivo).toBe("provedor");
    expect((e as FalhaIA).message).toContain("no credits remaining");
    expect((e as FalhaIA).detalhe).toContain("credit_balance_exhausted");
  });

  it("`response.failed` vira falha do provedor", async () => {
    globalThis.fetch = (async () =>
      sse([
        { type: "response.failed", response: { error: { code: "server_error", message: "boom" } } },
      ])) as unknown as typeof fetch;
    const e = (await escolherFerramenta("i", "p").catch((x) => x)) as FalhaIA;
    expect(e.motivo).toBe("provedor");
    expect(e.message).toBe("boom");
  });

  it("`response.incomplete` carrega o motivo do provedor", async () => {
    const spy = vi.fn(async () =>
      sse([
        {
          type: "response.incomplete",
          response: { incomplete_details: { reason: "max_output_tokens" } },
        },
      ]),
    );
    globalThis.fetch = spy as unknown as typeof fetch;
    const e = (await escolherFerramenta("i", "p").catch((x) => x)) as FalhaIA;
    expect(e.motivo).toBe("incompleto");
    expect(e.detalhe).toContain("max_output_tokens");
    // UMA repetição, e só nesse motivo
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("incompleto na primeira e bom na segunda: a resposta sai", async () => {
    let n = 0;
    globalThis.fetch = (async () => {
      n += 1;
      return n === 1
        ? sse([{ type: "response.incomplete", response: { incomplete_details: { reason: "x" } } }])
        : sse([escolhaOk, completou]);
    }) as unknown as typeof fetch;
    const r = await escolherFerramenta("i", "p");
    expect(r.tipo).toBe("fora");
    expect(n).toBe(2);
  });

  it("falha do provedor NÃO repete", async () => {
    const spy = vi.fn(async () => sse([{ type: "error", error: { message: "sem saldo" } }]));
    globalThis.fetch = spy as unknown as typeof fetch;
    await expect(escolherFerramenta("i", "p")).rejects.toThrow("sem saldo");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("stream vazio sem evento terminal é `incompleto`, não silêncio", async () => {
    globalThis.fetch = (async () =>
      sse([{ type: "response.in_progress" }])) as unknown as typeof fetch;
    const e = (await escolherFerramenta("i", "p").catch((x) => x)) as FalhaIA;
    expect(e.motivo).toBe("incompleto");
  });

  it("texto que não é JSON vira `resposta_invalida`", async () => {
    globalThis.fetch = (async () =>
      sse([
        { type: "response.output_text.delta", delta: "desculpa, não sei" },
        completou,
      ])) as unknown as typeof fetch;
    const e = (await escolherFerramenta("i", "p").catch((x) => x)) as FalhaIA;
    expect(e.motivo).toBe("resposta_invalida");
    expect(e.message).toBe("Não consegui interpretar a pergunta.");
  });

  it("queda de rede vira motivo `rede`", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    const e = (await escolherFerramenta("i", "p").catch((x) => x)) as FalhaIA;
    expect(e.motivo).toBe("rede");
  });

  it("HTTP 429 sem saldo continua traduzido, agora como FalhaIA de provedor", async () => {
    globalThis.fetch = (async () =>
      new Response('{"error":{"code":"insufficient_quota"}}', {
        status: 429,
      })) as unknown as typeof fetch;
    const e = (await escolherFerramenta("i", "p").catch((x) => x)) as FalhaIA;
    expect(e.motivo).toBe("provedor");
    expect(e.message).toBe("O saldo da OpenAI acabou.");
  });
});

describe("teto de saída e esforço do roteador", () => {
  it("a chamada do roteador manda max_output_tokens e raciocínio baixo", async () => {
    const spy = vi.fn(async () => sse([escolhaOk, completou]));
    globalThis.fetch = spy as unknown as typeof fetch;
    await escolherFerramenta("i", "p");
    const [, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body["max_output_tokens"]).toBe(MAX_TOKENS_ROTEADOR);
    expect(body["reasoning"]).toEqual({ effort: "low" });
  });
});

describe("mensagens de degradação", () => {
  const motivos: MotivoFalhaIA[] = ["incompleto", "provedor", "resposta_invalida", "rede"];

  it("nenhuma termina em dois pontos e todas são diferentes", () => {
    const textos = motivos.map(textoDeFalha);
    for (const t of textos) {
      expect(t.endsWith(":")).toBe(false);
      expect(t.trim().endsWith(".")).toBe(true);
    }
    expect(new Set(textos).size).toBe(motivos.length);
  });

  it("resposta não interpretada pede reformulação, não culpa o serviço", () => {
    expect(TEXTO_FALHA.resposta_invalida).toMatch(/reformule/i);
    expect(TEXTO_FALHA.resposta_invalida).not.toMatch(/indispon|fora do ar/i);
    expect(TEXTO_FALHA.provedor).toMatch(/fora do ar/i);
  });

  it("o texto do desligamento também termina em ponto final", () => {
    expect(TEXTO_ORION_DESLIGADO).toBe(
      "A Mensa está desligada no momento. Os números continuam nas telas.",
    );
  });

  it("cada motivo tem rótulo próprio para o registro no banco", () => {
    expect(new Set(motivos.map((m) => ROTULO_FALHA[m])).size).toBe(motivos.length);
  });
});

describe("erro estruturado nunca chega à tela", () => {
  it("JSON do validador vira frase em português", () => {
    const zod = JSON.stringify([
      {
        code: "too_small",
        minimum: 2,
        type: "string",
        message: "String must contain at least 2 character(s)",
        path: ["pergunta"],
      },
    ]);
    const r = mensagemAmigavel(zod);
    expect(r).toBe("Escreva a pergunta com pelo menos duas letras.");
    expect(r).not.toContain("too_small");
  });

  it("qualquer outro erro estruturado vira frase genérica", () => {
    expect(mensagemAmigavel('[{"code":"invalid_type","path":["x"]}]')).not.toMatch(/[[{]/);
    expect(mensagemAmigavel({ code: "invalid_type" })).not.toMatch(/code/);
    expect(mensagemAmigavel("")).toMatch(/^Não consegui/);
    expect(mensagemAmigavel(null)).toMatch(/^Não consegui/);
  });

  it("mensagem já em português passa intacta", () => {
    expect(mensagemAmigavel(new Error("O saldo da OpenAI acabou."))).toBe(
      "O saldo da OpenAI acabou.",
    );
  });

  it("pergunta com menos de 2 caracteres não sai do campo", () => {
    expect(podeEnviar("?")).toBe(false);
    expect(podeEnviar(" ")).toBe(false);
    expect(podeEnviar("")).toBe(false);
    expect(podeEnviar("oi")).toBe(true);
  });
});
