// Scanner de QR offline-capable.
// - Usa BarcodeDetector nativo quando disponível.
// - Fallback: jsQR (JS puro, sem rede).
// Não decide nada — apenas devolve o texto lido via onResult().
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { X, Camera as CameraIcon, AlertTriangle } from "lucide-react";

const BG = "var(--background)";
const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema

type Props = {
  onResult: (rawText: string) => boolean | void | Promise<boolean | void>;
  onCancel: () => void;
  onDamaged?: () => void;
  title?: string;
  subtitle?: string | null;
  /** Se true, continua lendo quando onResult devolver false. */
  continueOnUnhandled?: boolean;
  /** Faixa âmbar de aviso no rodapé do scanner. */
  notice?: string | null;
};

export function QrScanner({ onResult, onCancel, onDamaged, title, subtitle, continueOnUnhandled = false, notice }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stoppedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const continueOnUnhandledRef = useRef(continueOnUnhandled);
  continueOnUnhandledRef.current = continueOnUnhandled;

  useEffect(() => {
    stoppedRef.current = false;
    let detector: any = null;
    const BD: any = (globalThis as any).BarcodeDetector;
    if (BD) {
      try { detector = new BD({ formats: ["qr_code"] }); } catch { detector = null; }
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError("Câmera não suportada neste dispositivo.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stoppedRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        v.setAttribute("playsinline", "true");
        await v.play().catch(() => {});
        setReady(true);
        loop();
      } catch (e: any) {
        const msg = e?.name === "NotAllowedError"
          ? "Permissão da câmera negada. Autorize nas configurações do navegador."
          : (e?.message || "Não foi possível abrir a câmera.");
        setError(msg);
      }
    }

    function stopLoop() {
      if (rafRef.current != null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    }

    async function loop() {
      const v = videoRef.current;
      const c = canvasRef.current;
      if (!v || !c || stoppedRef.current) return;
      if (v.readyState < 2 || v.videoWidth === 0) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const w = v.videoWidth;
      const h = v.videoHeight;
      c.width = w; c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, w, h);

      let text: string | null = null;
      try {
        if (detector) {
          const codes = await detector.detect(c);
          if (codes && codes.length > 0 && codes[0].rawValue) text = codes[0].rawValue;
        } else {
          const img = ctx.getImageData(0, 0, w, h);
          const res = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
          if (res && res.data) text = res.data;
        }
      } catch { /* ignore frame errors */ }

      if (text) {
        stopLoop();
        if (!continueOnUnhandledRef.current) {
          onResultRef.current(text);
          return;
        }
        let handled = false;
        try {
          handled = (await onResultRef.current(text)) === true;
        } catch { handled = false; }
        if (handled || stoppedRef.current) return;
        // pausa curta para não reprocessar o mesmo código dezenas de vezes/s
        setTimeout(() => {
          if (stoppedRef.current) return;
          rafRef.current = requestAnimationFrame(loop);
        }, 1200);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    }

    start();
    return () => {
      stoppedRef.current = true;
      stopLoop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col" style={{ background: BG }}>
      <div className="flex items-center justify-between px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] border-b" style={{ borderColor: "var(--border)" }}>
        <div className="min-w-0">
          <div className="font-semibold text-sm text-foreground truncate">
            {title ?? "Escanear QR da máquina"}
          </div>
          {subtitle && (
            <div className="text-[11px] truncate" style={{ color: "var(--muted-foreground)" }}>{subtitle}</div>
          )}
        </div>
        <button
          onClick={onCancel}
          className="rounded-lg p-2 border"
          style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
          aria-label="Fechar"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          muted
          playsInline
        />
        <canvas ref={canvasRef} className="hidden" />
        {/* moldura */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="rounded-2xl"
            style={{
              width: "min(70vw, 320px)",
              height: "min(70vw, 320px)",
              border: `3px solid ${CARE}`,
              boxShadow: "0 0 0 9999px rgba(0,0,0,0.45)",
            }}
          />
        </div>
        {!ready && !error && (
          <div className="absolute inset-x-0 bottom-6 text-center text-xs" style={{ color: "color-mix(in srgb, var(--creme) 80%, transparent)" }}>
            <CameraIcon className="size-4 inline mr-1.5" />
            abrindo câmera…
          </div>
        )}
        {error && (
          <div className="absolute inset-x-4 bottom-6 rounded-xl p-3 text-xs flex items-start gap-2"
               style={{ background: "var(--card)", color: "var(--destructive)", border: "1px solid color-mix(in srgb, var(--destructive) 45%, transparent)" }}>
            <AlertTriangle className="size-4 mt-0.5 flex-shrink-0" />
            <div>{error}</div>
          </div>
        )}
      </div>

      {notice && (
        <div
          className="mx-4 mb-2 rounded-xl p-3 text-xs flex items-start gap-2"
          style={{ background: "color-mix(in srgb, var(--warning) 14%, transparent)", color: "var(--warning)", border: "1px solid color-mix(in srgb, var(--warning) 45%, transparent)" }}
        >
          <AlertTriangle className="size-4 mt-0.5 flex-shrink-0" />
          <div>{notice}</div>
        </div>
      )}
      <div className="px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center text-[11px] space-y-2" style={{ color: "var(--muted-foreground)" }}>
        <div>Aponte a câmera para o QR fixado na máquina.</div>
        {onDamaged && (
          <button
            type="button"
            onClick={onDamaged}
            className="text-[11px] underline underline-offset-2 hover:text-foreground transition"
            style={{ color: "var(--muted-foreground)" }}
          >
            QR danificado? Concluir com foto
          </button>
        )}
      </div>
    </div>
  );
}
