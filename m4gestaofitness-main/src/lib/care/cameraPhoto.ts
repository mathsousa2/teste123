// Camera-only photo capture with anti-gallery guard.
// Uses <input type="file" accept="image/*" capture="environment"> — no library needed.
// Rejects files whose `lastModified` is more than ~120s in the past (galeria).

export type CapturedPhoto = {
  blob: Blob;
  name: string;
  type: string;
};

const GALLERY_MAX_AGE_MS = 120_000;

export type CaptureOptions = {
  /** Overrides the default 120s "fresh capture" window. */
  maxAgeMs?: number;
};

/**
 * Opens the phone camera (rear by default on mobile) and resolves with the
 * captured photo. Rejects with a user-friendly Error if the picked file is
 * older than `maxAgeMs` (which almost always means it came from the gallery).
 *
 * Resolves to `null` if the user cancels the picker.
 */
export function captureCameraPhoto(opts: CaptureOptions = {}): Promise<CapturedPhoto | null> {
  const maxAgeMs = opts.maxAgeMs ?? GALLERY_MAX_AGE_MS;

  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("Câmera indisponível neste ambiente."));
      return;
    }

    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    // `capture=environment` pede a câmera traseira em iOS/Android.
    input.setAttribute("capture", "environment");
    input.style.position = "fixed";
    input.style.left = "-9999px";
    input.style.top = "-9999px";
    input.style.opacity = "0";
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      try { document.body.removeChild(input); } catch { /* noop */ }
    };

    // "cancel" fires on modern browsers when the user dismisses the picker.
    input.addEventListener("cancel", () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(null);
    });

    input.addEventListener("change", () => {
      if (settled) return;
      settled = true;
      const file = input.files && input.files[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      const age = Date.now() - (file.lastModified || 0);
      if (!Number.isFinite(age) || age > maxAgeMs) {
        reject(new Error("Tire a foto na hora — não use a galeria."));
        return;
      }
      resolve({
        blob: file,
        name: file.name || `photo-${Date.now()}.jpg`,
        type: file.type || "image/jpeg",
      });
    });

    // Some browsers need the click within a user gesture — the caller invokes
    // this fn from a click handler, so we're already in one.
    input.click();
  });
}
