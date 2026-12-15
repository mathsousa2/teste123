// Ditado por voz usando o reconhecimento do próprio navegador.
// Custo zero: nada é gravado nem enviado por nós. Chrome (Android/desktop) e
// Safari (iOS/macOS) têm suporte; Firefox não — nesse caso `suportado` é false
// e quem chama simplesmente não desenha o botão.

import { useCallback, useEffect, useRef, useState } from "react";

type Reconhecimento = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

function construtor(): (new () => Reconhecimento) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as
    | (new () => Reconhecimento)
    | null ?? null;
}

export type EstadoDitado = "parado" | "ouvindo" | "bloqueado";

export function useDitado({
  lang = "pt-BR",
  onTexto,
}: {
  lang?: string;
  /** Recebe o texto reconhecido: `parcial` enquanto fala, final ao fechar a frase. */
  onTexto: (texto: string, parcial: boolean) => void;
}) {
  const [suportado, setSuportado] = useState(false);
  const [estado, setEstado] = useState<EstadoDitado>("parado");
  const refRec = useRef<Reconhecimento | null>(null);
  const refTexto = useRef(onTexto);
  refTexto.current = onTexto;

  useEffect(() => {
    setSuportado(Boolean(construtor()));
  }, []);

  const parar = useCallback(() => {
    try {
      refRec.current?.stop();
    } catch {
      /* já parado */
    }
  }, []);

  const iniciar = useCallback(() => {
    const C = construtor();
    if (!C) return;
    const rec = new C();
    refRec.current = rec;
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => setEstado("ouvindo");

    rec.onresult = (e: any) => {
      let finais = "";
      let parcial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? "";
        if (r.isFinal) finais += t;
        else parcial += t;
      }
      if (finais.trim()) refTexto.current(finais.trim(), false);
      else if (parcial.trim()) refTexto.current(parcial.trim(), true);
    };

    rec.onerror = (e: any) => {
      const erro = String(e?.error ?? "");
      // "not-allowed"/"service-not-allowed": permissão negada — avisar uma vez.
      // "no-speech", "aborted", "network": voltar ao normal, em silêncio.
      if (erro === "not-allowed" || erro === "service-not-allowed") setEstado("bloqueado");
      else setEstado("parado");
    };

    rec.onend = () => {
      setEstado((s) => (s === "bloqueado" ? s : "parado"));
      refRec.current = null;
    };

    try {
      rec.start();
      setEstado("ouvindo");
    } catch {
      setEstado("parado");
    }
  }, [lang]);

  const alternar = useCallback(() => {
    if (estado === "ouvindo") parar();
    else iniciar();
  }, [estado, iniciar, parar]);

  useEffect(() => () => {
    try {
      refRec.current?.abort();
    } catch {
      /* nada */
    }
  }, []);

  return { suportado, estado, ouvindo: estado === "ouvindo", alternar, parar, iniciar };
}
