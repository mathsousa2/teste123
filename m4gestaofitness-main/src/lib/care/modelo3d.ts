import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Modelo 3D (.glb) do produto do catálogo — care_products.model_3d_url (0073).
 * Dois tipos de valor:
 * - começa com "/": arquivo oficial embarcado no site (public/care/modelos-3d), servido como veio;
 * - qualquer outro: caminho no balde privado care-modelos-3d, assinado por 1 h para exibir.
 */
export const BALDE_MODELOS_3D = "care-modelos-3d";

export type OrigemModelo3d = "oficial" | "ia" | "modelado" | "generico";
export const ORIGENS_MODELO_3D: { k: OrigemModelo3d; t: string; d: string }[] = [
  { k: "oficial", t: "Oficial do fabricante", d: "arquivo do configurador ou do pacote do fabricante" },
  { k: "ia", t: "Gerado por IA (foto)", d: "Meshy / Blender a partir da foto do catálogo" },
  { k: "modelado", t: "Modelado à mão", d: "SketchUp, Blender…" },
  { k: "generico", t: "Modelo-base genérico", d: "forma do tipo de máquina no tamanho do cadastro" },
];

/** Medidas do 3D em metros: x = largura, z = comprimento, y = altura. */
export type Medida3d = { x: number; y: number; z: number; tri: number };

export function modelo3dEmbarcado(v: string): boolean {
  return v.startsWith("/");
}

export function useModelo3dUrl(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  const path = raw && !modelo3dEmbarcado(raw) && !/^(https?:|blob:)/i.test(raw) ? raw : null;
  const q = useQuery({
    queryKey: ["care", "modelo-3d-url", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BALDE_MODELOS_3D).createSignedUrl(path as string, 3600);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    },
  });
  if (!raw) return null;
  if (!path) return raw;
  return q.data ?? null;
}

export const MAX_MODELO_3D_MB = 50;

/** Sobe o .glb para o balde e devolve o caminho a gravar em model_3d_url. */
export async function enviarModelo3d(file: File, userId: string): Promise<string> {
  if (!/\.(glb|gltf)$/i.test(file.name)) throw new Error("Envie um arquivo .glb ou .gltf");
  if (file.size > MAX_MODELO_3D_MB * 1024 * 1024) throw new Error(`Arquivo muito grande (máx. ${MAX_MODELO_3D_MB} MB)`);
  const ext = file.name.toLowerCase().endsWith(".gltf") ? "gltf" : "glb";
  const path = `products/${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BALDE_MODELOS_3D).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: ext === "glb" ? "model/gltf-binary" : "model/gltf+json",
  });
  if (error) throw new Error(`Upload: ${error.message}`);
  return path;
}

/**
 * Maior diferença, em cm, entre o footprint do cadastro e o do 3D, comparando lado maior com lado
 * maior e menor com menor (o 3D pode vir girado). null quando falta uma das duas medidas.
 */
export function diferencaFootprintCm(lengthCm: number | null, widthCm: number | null, m: Medida3d | null): number | null {
  if (!m || lengthCm == null || widthCm == null || !(lengthCm > 0) || !(widthCm > 0)) return null;
  const c = [lengthCm, widthCm].sort((a, b) => a - b);
  const g = [m.x * 100, m.z * 100].sort((a, b) => a - b);
  return Math.max(Math.abs(c[0] - g[0]), Math.abs(c[1] - g[1]));
}

export const TOLERANCIA_FOOTPRINT_CM = 10;
