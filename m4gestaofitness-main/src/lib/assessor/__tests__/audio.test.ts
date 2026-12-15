// As fixtures são Ogg/Opus de verdade, mono, 48 kHz — o formato da nota de voz
// do WhatsApp: `voz.ogg` é a voz sintética do macOS (Luciana) dizendo «Marca
// reunião com o contador amanhã às três da tarde.» (3,78 s); `silencio.ogg`
// são 2 s de zeros. Geradas com `say` + `afconvert` (Opus em CAF) e um remux
// CAF→Ogg (RFC 7845) — o `afinfo` do macOS leu as duas como Ogg/Opus válidos.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { codificarWav, oggOpusParaWav, paraMono, prepararAudio, reamostrar, TAXA_SAIDA } from "../audio";

const fixture = (nome: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${nome}`, import.meta.url)));

function lerWav(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const txt = (o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));
  return {
    riff: txt(0, 4),
    wave: txt(8, 4),
    formato: v.getUint16(20, true),
    canais: v.getUint16(22, true),
    taxa: v.getUint32(24, true),
    bits: v.getUint16(34, true),
    dados: v.getUint32(40, true),
    tamanhoBate: v.getUint32(4, true) === b.length - 8,
  };
}

describe("nota de voz do WhatsApp → WAV 16 kHz mono", () => {
  it("decodifica a voz: 3,776 s, WAV PCM 16 bits mono a 16 kHz, cabeçalho coerente", async () => {
    const r = await oggOpusParaWav(fixture("voz.ogg"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // 181.572 amostras − 312 de pre-skip = 181.260 a 48 kHz
    expect(r.segundos).toBeCloseTo(181_260 / 48_000, 6);
    expect(r.tipo).toBe("audio/wav");
    const w = lerWav(r.bytes);
    expect(w).toMatchObject({ riff: "RIFF", wave: "WAVE", formato: 1, canais: 1, taxa: TAXA_SAIDA, bits: 16, tamanhoBate: true });
    // 181.260 / 3 = 60.420 amostras de 2 bytes
    expect(w.dados).toBe(60_420 * 2);
  });

  it("silêncio NÃO vai para a transcrição", async () => {
    expect(await oggOpusParaWav(fixture("silencio.ogg"))).toEqual({ ok: false, motivo: "silencio" });
  });

  it("bytes que não são Ogg/Opus viram «formato», sem lançar", async () => {
    const r = await oggOpusParaWav(new TextEncoder().encode("isto não é áudio nenhum, só texto"));
    expect(r).toMatchObject({ ok: false, motivo: "formato" });
  });
});

describe("o caminho pelo tipo que a Meta informa", () => {
  it("audio/ogg; codecs=opus decodifica", async () => {
    expect(await prepararAudio(fixture("voz.ogg"), "audio/ogg; codecs=opus")).toMatchObject({ ok: true, nome: "nota.wav" });
  });

  it("mp3 e m4a encaminhados vão direto, com a extensão certa", async () => {
    const b = new Uint8Array([1, 2, 3]);
    expect(await prepararAudio(b, "audio/mpeg")).toMatchObject({ ok: true, nome: "audio.mp3", tipo: "audio/mpeg", segundos: null });
    expect(await prepararAudio(b, "audio/mp4")).toMatchObject({ ok: true, nome: "audio.m4a" });
  });

  it("AMR, AAC e tipo ausente são recusados como formato", async () => {
    const b = new Uint8Array([1, 2, 3]);
    for (const t of ["audio/amr", "audio/aac", null]) {
      expect(await prepararAudio(b, t)).toMatchObject({ ok: false, motivo: "formato" });
    }
  });
});

describe("as peças", () => {
  it("mono é a média dos canais", () => {
    expect(Array.from(paraMono([new Float32Array([1, 0]), new Float32Array([0, 1])]))).toEqual([0.5, 0.5]);
  });

  it("48 k → 16 k faz a média de 3 em 3; taxa igual não mexe", () => {
    expect(Array.from(reamostrar(new Float32Array([0.3, 0.6, 0.9, 0, 0, 0.3]), 48_000, 16_000)).map((x) => +x.toFixed(4))).toEqual([0.6, 0.1]);
    const x = new Float32Array([1, 2]);
    expect(reamostrar(x, 16_000, 16_000)).toBe(x);
  });

  it("WAV satura em −1..1 e escreve little-endian", () => {
    const w = codificarWav(new Float32Array([2, -2, 0]), 16_000);
    const v = new DataView(w.buffer);
    expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)]).toEqual([32767, -32768, 0]);
  });
});
