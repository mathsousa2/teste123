// Fotos do projeto na Calculadora BTS.
// Mesmo padrão do Pátio/Care: bucket privado `care-photos`, guardamos o PATH
// e a exibição resolve por URL assinada (useCarePhotoUrl).
import { supabase } from "@/integrations/supabase/client";
import type { BtsFoto } from "@/lib/tools/bts";

export const MAX_FOTOS = 3;
const MAX_LARGURA = 1600;

/** Redimensiona para no máximo 1600px de largura e devolve um JPEG leve. */
async function reduzir(file: File): Promise<Blob> {
  if (typeof document === "undefined") return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, err) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => err(new Error("Formato de imagem não suportado — use JPG ou PNG"));
      i.src = url;
    });
    const escala = img.width > MAX_LARGURA ? MAX_LARGURA / img.width : 1;
    if (escala === 1 && file.type === "image/jpeg") return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * escala));
    canvas.height = Math.max(1, Math.round(img.height * escala));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) =>
      canvas.toBlob((b) => ok(b), "image/jpeg", 0.85),
    );
    return blob ?? file;
  } catch (e) {
    // Não subir o original: um HEIC/arquivo corrompido rotulado como JPEG
    // aparece quebrado no PDF. Melhor recusar com mensagem clara.
    throw e instanceof Error ? e : new Error("Formato de imagem não suportado — use JPG ou PNG");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sobe a foto e devolve o item pronto para o jsonb da opção. */
export async function subirFotoBts(file: File): Promise<BtsFoto> {
  const { data: sess } = await supabase.auth.getUser();
  const uid = sess.user?.id;
  if (!uid) throw new Error("Sessão expirada.");
  const blob = await reduzir(file);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `bts/${uid}/${id}.jpg`;
  const { error } = await supabase.storage
    .from("care-photos")
    .upload(path, blob, { cacheControl: "3600", upsert: false, contentType: "image/jpeg" });
  if (error) throw new Error(error.message);
  return { id, url: path };
}
