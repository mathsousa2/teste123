// Áudio que chega pelo WhatsApp → arquivo que o modelo de transcrição aceita.
//
// A nota de voz do WhatsApp é Ogg/Opus (`audio/ogg; codecs=opus`). A lista
// oficial de formatos do `gpt-transcribe` (07/10/2026) NÃO incluía ogg — e o
// silêncio precisa ser medido aqui de qualquer jeito (abaixo), então,
// mesmo com a transcrição no Gemini (05/12/2026): o Opus é decodificado aqui (WASM, sem ffmpeg, que a
// Vercel não tem) e vira WAV 16 kHz mono, que está na lista de todo modelo.
//
// 🔴 Silêncio não vai para a transcrição. Modelo de transcrição inventa texto em
// áudio mudo, e um «sim» falado CONFIRMA proposta (decisão de 07/10) — áudio
// sem voz não pode ter chance de virar «sim».

export const TAXA_SAIDA = 16_000;
/** WAV 16 kHz mono 16 bits = 32 KB/s: 10 min dão 19 MB, abaixo dos 25 MB da API. */
export const MAX_SEGUNDOS = 600;
const MIN_SEGUNDOS = 0.3;
/** Pico abaixo disto é silêncio (amostras em −1..1; fala normal passa de 0,1). */
const PICO_MINIMO = 0.02;
const MAX_BYTES_DIRETO = 25 * 1024 * 1024;

export type AudioPronto = { ok: true; bytes: Uint8Array; nome: string; tipo: string; segundos: number | null };
export type AudioRecusado = { ok: false; motivo: "silencio" | "formato" | "longo"; detalhe?: string };

/** Formatos que vão direto, sem decodificar (áudio encaminhado, não nota de voz). */
const DIRETOS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
};

export function paraMono(canais: Float32Array[]): Float32Array {
  if (canais.length === 1) return canais[0];
  const n = canais[0].length;
  const out = new Float32Array(n);
  for (const c of canais) for (let i = 0; i < n; i++) out[i] += c[i] / canais.length;
  return out;
}

/**
 * Reamostragem simples: média por bloco quando a razão é inteira (48 k → 16 k,
 * a média de 3 amostras já filtra o que passaria de 8 kHz); interpolação
 * linear nos outros casos. Para voz, sobra.
 */
export function reamostrar(x: Float32Array, de: number, para: number): Float32Array {
  if (de === para) return x;
  if (de % para === 0) {
    const k = de / para;
    const out = new Float32Array(Math.floor(x.length / k));
    for (let i = 0; i < out.length; i++) {
      let s = 0;
      for (let j = 0; j < k; j++) s += x[i * k + j];
      out[i] = s / k;
    }
    return out;
  }
  const out = new Float32Array(Math.floor((x.length * para) / de));
  for (let i = 0; i < out.length; i++) {
    const p = (i * de) / para;
    const a = Math.floor(p);
    const b = Math.min(a + 1, x.length - 1);
    out[i] = x[a] + (x[b] - x[a]) * (p - a);
  }
  return out;
}

/** WAV PCM 16 bits, mono, little-endian. */
export function codificarWav(amostras: Float32Array, taxa: number): Uint8Array {
  const dados = amostras.length * 2;
  const buf = new ArrayBuffer(44 + dados);
  const v = new DataView(buf);
  const ascii = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  ascii(0, "RIFF");
  v.setUint32(4, 36 + dados, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, taxa, true);
  v.setUint32(28, taxa * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ascii(36, "data");
  v.setUint32(40, dados, true);
  for (let i = 0; i < amostras.length; i++) {
    const s = Math.max(-1, Math.min(1, amostras[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

function pico(x: Float32Array): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > p) p = a;
  }
  return p;
}

/** Decodifica Ogg/Opus e devolve o WAV pronto — ou o motivo de não transcrever. */
export async function oggOpusParaWav(bytes: Uint8Array): Promise<AudioPronto | AudioRecusado> {
  const { OggOpusDecoder } = await import("ogg-opus-decoder");
  const decoder = new OggOpusDecoder();
  await decoder.ready;
  try {
    let r;
    try {
      r = await decoder.decodeFile(bytes);
    } catch (e) {
      return { ok: false, motivo: "formato", detalhe: e instanceof Error ? e.message : String(e) };
    }
    if (!r.samplesDecoded) {
      return { ok: false, motivo: "formato", detalhe: r.errors[0]?.message ?? "nenhuma amostra decodificada" };
    }
    const segundos = r.samplesDecoded / r.sampleRate;
    if (segundos > MAX_SEGUNDOS) return { ok: false, motivo: "longo" };
    const mono = paraMono(r.channelData);
    if (segundos < MIN_SEGUNDOS || pico(mono) < PICO_MINIMO) return { ok: false, motivo: "silencio" };
    return {
      ok: true,
      bytes: codificarWav(reamostrar(mono, r.sampleRate, TAXA_SAIDA), TAXA_SAIDA),
      nome: "nota.wav",
      tipo: "audio/wav",
      segundos,
    };
  } finally {
    decoder.free();
  }
}

/** Escolhe o caminho pelo tipo que a Meta informou. */
export async function prepararAudio(bytes: Uint8Array, mimeType: string | null): Promise<AudioPronto | AudioRecusado> {
  const base = String(mimeType ?? "").split(";")[0].trim().toLowerCase();
  if (base === "audio/ogg" || base === "audio/opus") return oggOpusParaWav(bytes);
  const ext = DIRETOS[base];
  if (!ext) return { ok: false, motivo: "formato", detalhe: base || "sem tipo" };
  if (bytes.length > MAX_BYTES_DIRETO) return { ok: false, motivo: "longo" };
  return { ok: true, bytes, nome: `audio.${ext}`, tipo: base, segundos: null };
}
