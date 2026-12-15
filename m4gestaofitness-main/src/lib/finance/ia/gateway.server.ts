// Chamada DIRETA à OpenAI (Responses API) — SOMENTE servidor.
// O modelo escolhe ferramenta/argumentos e redige a frase final; ele nunca calcula.
// Toda chamada é streaming (exigência da Responses API) e consumida no servidor.

import { ROTULO_FALHA, type MotivoFalhaIA } from "./falhas";

const ENDPOINT = "https://api.openai.com/v1/responses";

/** Um motor por função. Trocar o roteador depois é uma linha só. */
export const MODELO_ROTEADOR = "gpt-5.6-sol";
export const MODELO_ESCRITOR = "gpt-5.6-sol";

/** Consumo real devolvido pelo provedor. Nunca estimado. */
export interface UsoTokens {
  entrada: number;
  cache: number;
  saida: number;
}

/** Callback opcional para registrar o consumo — não muda a assinatura de quem já chama. */
export type ColetorDeUso = (uso: UsoTokens | null) => void;

interface CallOpts {
  instructions: string;
  input: string;
  modelo: string;
  /** json_schema estrito, quando queremos saída estruturada */
  schema?: { name: string; schema: Record<string, unknown> };
  /** teto de saída — sem ele, um modelo de raciocínio pode gastar tudo pensando */
  maxOutputTokens?: number;
  /** esforço de raciocínio; o roteador escolhe ferramenta, não precisa pensar fundo */
  esforco?: "low" | "medium" | "high";
}

/**
 * Falha com MOTIVO. Sem isso, `response.incomplete`, `response.failed` e o
 * frame `error` (que chegam com HTTP 200) morriam em silêncio e viravam a
 * mesma mensagem opaca.
 */
export class FalhaIA extends Error {
  constructor(
    readonly motivo: MotivoFalhaIA,
    mensagem: string,
    readonly detalhe?: string,
  ) {
    super(mensagem);
    this.name = "FalhaIA";
  }
}

/** Teto de saída do roteador: ele devolve um JSON pequeno. */
export const MAX_TOKENS_ROTEADOR = 3000;


/** Traduz o erro do provedor com a CAUSA certa — a ação do dono muda conforme ela. */
export function mensagemDeErro(status: number, corpo: string): string {
  if (status === 401) return "A chave da OpenAI foi recusada. Confira o segredo OPENAI_API_KEY.";
  if (status === 429) {
    return /insufficient_quota/i.test(corpo)
      ? "O saldo da OpenAI acabou."
      : "Muitas perguntas em sequência. Tente de novo em instantes.";
  }
  return `Falha na IA (${status}): ${corpo.slice(0, 300)}`;
}

/** Lê `response.usage` do evento `response.completed`. Ausente → null, sem derrubar nada. */
export function lerUso(response: unknown): UsoTokens | null {
  const u = (response as { usage?: Record<string, unknown> } | null | undefined)?.usage;
  if (!u || typeof u !== "object") return null;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const detalhes = u["input_tokens_details"] as Record<string, unknown> | undefined;
  return {
    entrada: num(u["input_tokens"]),
    cache: num(detalhes?.["cached_tokens"]),
    saida: num(u["output_tokens"]),
  };
}

export function somarUso(a: UsoTokens | null, b: UsoTokens | null): UsoTokens | null {
  if (!a) return b;
  if (!b) return a;
  return { entrada: a.entrada + b.entrada, cache: a.cache + b.cache, saida: a.saida + b.saida };
}

async function callGateway({ instructions, input, schema, modelo, maxOutputTokens, esforco }: CallOpts): Promise<{ texto: string; uso: UsoTokens | null }> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) throw new Error("OPENAI_API_KEY não configurada");

  const body: Record<string, unknown> = {
    model: modelo,
    instructions,
    input,
    stream: true,
  };
  if (schema) {
    body.text = {
      format: { type: "json_schema", name: schema.name, strict: true, schema: schema.schema },
    };
  }
  if (maxOutputTokens) body["max_output_tokens"] = maxOutputTokens;
  if (esforco) body["reasoning"] = { effort: esforco };

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new FalhaIA("rede", "Não consegui falar com o serviço de IA.", e instanceof Error ? e.message : String(e));
  }

  if (!res.ok || !res.body) {
    const txt = await res.text().catch(() => "");
    throw new FalhaIA("provedor", mensagemDeErro(res.status, txt), `http ${res.status}`);
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let out = "";
  let uso: UsoTokens | null = null;
  let concluiu = false;
  /** falha vinda DENTRO do stream (HTTP 200) — não pode ser engolida */
  let falha: FalhaIA | null = null;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split("\n\n");
    buf = parts.pop() ?? "";
    for (const part of parts) {
      for (const line of part.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const ev = JSON.parse(payload) as {
            type?: string;
            delta?: string;
            error?: { message?: string; code?: string };
            response?: {
              output_text?: string;
              error?: { message?: string; code?: string };
              incomplete_details?: { reason?: string };
            };
          };
          if (ev.type === "response.output_text.delta" && typeof ev.delta === "string") out += ev.delta;
          else if (ev.type === "response.completed") {
            concluiu = true;
            if (!out && ev.response?.output_text) out = ev.response.output_text;
            uso = lerUso(ev.response) ?? uso;
          } else if (ev.type === "response.incomplete") {
            const razao = ev.response?.incomplete_details?.reason ?? "desconhecido";
            uso = lerUso(ev.response) ?? uso;
            falha ??= new FalhaIA(
              "incompleto",
              "A resposta foi interrompida antes de terminar.",
              `incomplete: ${razao}`,
            );
          } else if (ev.type === "response.failed" || ev.type === "error") {
            const err = ev.error ?? ev.response?.error;
            uso = lerUso(ev.response) ?? uso;
            falha ??= new FalhaIA(
              "provedor",
              err?.message?.trim() || "O serviço de IA recusou a chamada.",
              `${ev.type}${err?.code ? `: ${err.code}` : ""}`,
            );
          }
        } catch {
          // ignora frames não-JSON
        }
      }
    }
  }
  if (falha) throw falha;
  const texto = out.trim();
  if (!texto && !concluiu) {
    // HTTP 200, stream consumido, nenhum texto e nenhum evento terminal.
    throw new FalhaIA("incompleto", "A resposta foi interrompida antes de terminar.", "stream sem evento terminal");
  }
  return { texto, uso };
}


export interface ChamadaFerramenta {
  ferramenta: string;
  argumentos: string; // JSON serializado
}

/** Quatro caminhos distintos — antes tudo colapsava em "chamadas vazio". */
export type TipoDePergunta = "dados" | "conversa" | "fora" | "ambiguo";

export interface EscolhaFerramenta {
  /** até 3 chamadas, executadas em ordem */
  chamadas: ChamadaFerramenta[];
  perguntaDeVolta: string | null;
  tipo: TipoDePergunta;
}

const ESCOLHA_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["tipo", "chamadas", "perguntaDeVolta"],
  properties: {
    tipo: {
      type: "string",
      enum: ["dados", "conversa", "fora", "ambiguo"],
      description:
        "dados = pergunta sobre números do M4 Contas (tem ferramenta); conversa = papo trivial (cortesia, agradecimento, brincadeira, pergunta sobre o próprio assistente); fora = outro assunto que o M4 Contas não cobre; ambiguo = falta informação para escolher.",
    },
    chamadas: {
      type: "array",
      description:
        "De 0 a 3 ferramentas, na ordem em que devem rodar. Use mais de uma só quando a pergunta exigir dados de fontes diferentes. Vazio quando `tipo` não for \"dados\".",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ferramenta", "argumentos"],
        properties: {
          ferramenta: { type: "string", description: "nome exato da ferramenta" },
          argumentos: { type: "string", description: "JSON dos argumentos (objeto). Use {} se nenhum." },
        },
      },
    },
    perguntaDeVolta: {
      type: ["string", "null"],
      description: "pergunta de esclarecimento quando faltar informação ou houver ambiguidade (só com tipo=\"ambiguo\")",
    },
  },
} as const;

export async function escolherFerramenta(
  instructions: string,
  pergunta: string,
  coletor?: ColetorDeUso,
  /** só para medição (scripts de teste); em produção fica no MODELO_ROTEADOR */
  modeloOverride?: string,
): Promise<EscolhaFerramenta> {
  const chamar = () =>
    callGateway({
      instructions,
      input: pergunta,
      modelo: modeloOverride || MODELO_ROTEADOR,
      schema: { name: "escolha_de_ferramenta", schema: ESCOLHA_SCHEMA as unknown as Record<string, unknown> },
      maxOutputTokens: MAX_TOKENS_ROTEADOR,
      esforco: "low",
    });

  let resultado: { texto: string; uso: UsoTokens | null };
  try {
    resultado = await chamar();
  } catch (e) {
    // UMA repetição, e só quando o stream veio incompleto. Falha do provedor,
    // rede ou resposta inválida não se resolvem repetindo.
    if (e instanceof FalhaIA && e.motivo === "incompleto") {
      resultado = await chamar();
    } else throw e;
  }
  const { texto: raw, uso } = resultado;
  coletor?.(uso);
  let parsed: { chamadas?: unknown; perguntaDeVolta?: unknown; tipo?: unknown } = {};
  try {
    parsed = JSON.parse(raw) as typeof parsed;
  } catch {
    throw new FalhaIA(
      "resposta_invalida",
      "Não consegui interpretar a pergunta.",
      `${ROTULO_FALHA.resposta_invalida}: ${raw.slice(0, 120)}`,
    );
  }

  const chamadas = Array.isArray(parsed.chamadas)
    ? parsed.chamadas
        .map((c) => c as { ferramenta?: unknown; argumentos?: unknown })
        .filter((c) => typeof c.ferramenta === "string" && c.ferramenta)
        .slice(0, 3)
        .map((c) => ({
          ferramenta: String(c.ferramenta),
          argumentos: typeof c.argumentos === "string" ? c.argumentos : "{}",
        }))
    : [];
  const perguntaDeVolta = typeof parsed.perguntaDeVolta === "string" && parsed.perguntaDeVolta.trim()
    ? parsed.perguntaDeVolta
    : null;
  const bruto = String(parsed.tipo ?? "");
  let tipo: TipoDePergunta =
    bruto === "conversa" || bruto === "fora" || bruto === "ambiguo" || bruto === "dados"
      ? bruto
      : chamadas.length ? "dados" : perguntaDeVolta ? "ambiguo" : "fora";
  // coerência: tipo nunca contradiz o que veio junto
  if (chamadas.length) tipo = "dados";
  else if (tipo === "dados") tipo = perguntaDeVolta ? "ambiguo" : "fora";
  return { chamadas, perguntaDeVolta, tipo };
}



export async function redigirResposta(
  instructions: string,
  input: string,
  coletor?: ColetorDeUso,
): Promise<string> {
  const { texto, uso } = await callGateway({ instructions, input, modelo: MODELO_ESCRITOR });
  coletor?.(uso);
  return texto;
}
