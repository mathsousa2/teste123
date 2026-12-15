// Transcrição dos áudios do assessor — Gemini (Google AI Studio), decisão de
// 05/12/2026 (antes OpenAI, desde 07/10). A API do Claude não recebe áudio.
//
// O áudio vai para o Google e NÃO é guardado em lugar nenhum do M4: só o texto
// transcrito fica em `assessor_mensagens`. Áudio grande passa pela Files API e é
// apagado logo depois da transcrição (o Google apagaria sozinho em 48 h).
//
// Conferido em 05/12/2026 na lista de modelos da API e num áudio de teste:
// `gemini-3.8-flash` (estável, não «preview»), ~2,6 s para 15 s de fala;
// `thinkingLevel: "low"` (o MINIMAL não existe neste modelo). Pedido inline vai
// até 20 MB no total — base64 engorda 4/3, então acima de 14 MB de áudio
// (WAV de ~7 min) usa a Files API.
//
// ⚠️ Sem contexto da conversa de propósito: texto de contexto puxa o modelo a
// escrever o que o contexto sugere quando o áudio é fraco — e um «sim»
// transcrito confirma proposta. Só a ordem de transcrever literalmente e a
// grafia dos nomes próprios da casa.
//
// Variável: GEMINI_API_KEY (segredo; chave «Matheus IV – transcrição», projeto
// Google Cloud m4-matheus-iv).

import type { AudioPronto } from "./audio";
import { THEO } from "./identidade";

export const MODELO_TRANSCRICAO = "gemini-3.8-flash";
const API = "https://generativelanguage.googleapis.com";
const NOMES_DA_CASA = [THEO.nome, "M4", "Rio das Pedras", "Aricanduva", "Taipas", "Gaviões"];
/** Acima disto (bytes de áudio) o pedido inline passaria dos 20 MB. */
export const MAX_INLINE = 14 * 1024 * 1024;

export const INSTRUCAO_TRANSCRICAO =
  "Você é um transcritor. Transcreva literalmente a fala do áudio em português do Brasil. " +
  "Devolva só o texto falado, sem comentários, aspas ou rótulos. " +
  "Não complete, não corrija e não invente palavras: se um trecho não der para entender, deixe-o de fora; " +
  "se não houver fala, devolva vazio. " +
  `Grafia de nomes próprios que podem aparecer: ${NOMES_DA_CASA.join(", ")}.`;

type Fetch = typeof fetch;

function chaveGemini(): string {
  const chave = process.env.GEMINI_API_KEY?.trim();
  if (!chave) throw new Error("GEMINI_API_KEY ausente");
  return chave;
}

function base64(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
}

async function erroDa(res: Response, etapa: string): Promise<Error> {
  const corpo: any = await res.json().catch(() => null);
  return new Error(`transcrição recusada (${etapa}): HTTP ${res.status} ${String(corpo?.error?.message ?? "").slice(0, 200)}`);
}

/** Sobe o áudio pela Files API (upload retomável em 2 passos) e devolve nome + URI. */
async function subirArquivo(audio: AudioPronto, chave: string, f: Fetch): Promise<{ name: string; uri: string }> {
  const inicio = await f(`${API}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": chave,
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(audio.bytes.byteLength),
      "X-Goog-Upload-Header-Content-Type": audio.tipo,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: audio.nome } }),
  });
  const url = inicio.headers.get("x-goog-upload-url");
  if (!inicio.ok || !url) throw await erroDa(inicio, "início do envio");

  const envio = await f(url, {
    method: "POST",
    headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
    body: audio.bytes as BodyInit,
  });
  const corpo: any = await envio.json().catch(() => null);
  if (!envio.ok || !corpo?.file?.uri) throw await erroDa(envio, "envio do áudio");
  return { name: String(corpo.file.name), uri: String(corpo.file.uri) };
}

export async function transcrever(audio: AudioPronto, f: Fetch = fetch): Promise<string> {
  const chave = chaveGemini();
  const arquivo = audio.bytes.byteLength > MAX_INLINE ? await subirArquivo(audio, chave, f) : null;
  try {
    const parteAudio = arquivo
      ? { file_data: { mime_type: audio.tipo, file_uri: arquivo.uri } }
      : { inline_data: { mime_type: audio.tipo, data: base64(audio.bytes) } };

    const res = await f(`${API}/v1beta/models/${MODELO_TRANSCRICAO}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": chave, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCAO_TRANSCRICAO }] },
        contents: [{ role: "user", parts: [parteAudio] }],
        generationConfig: { temperature: 0, thinkingConfig: { thinkingLevel: "low" } },
      }),
    });
    if (!res.ok) throw await erroDa(res, "transcrição");
    const corpo: any = await res.json().catch(() => null);
    const partes: any[] = corpo?.candidates?.[0]?.content?.parts ?? [];
    const texto = partes
      .filter((p) => typeof p?.text === "string" && !p.thought)
      .map((p) => p.text)
      .join(" ");
    return texto.replace(/\s+/g, " ").trim();
  } finally {
    if (arquivo) {
      // Não guardar o áudio: apaga já. Falha aqui não derruba a transcrição.
      await f(`${API}/v1beta/${arquivo.name}`, { method: "DELETE", headers: { "x-goog-api-key": chave } }).catch(() => {});
    }
  }
}
