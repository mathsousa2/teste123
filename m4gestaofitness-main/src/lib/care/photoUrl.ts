import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const SIGN_RE = /\/storage\/v1\/object\/sign\/care-photos\/([^?]+)/;

/**
 * Se o valor for null/vazio -> null.
 * Se começar com "http" e for URL assinada legada de care-photos, extrai o path.
 * Se começar com "http" e NÃO for do padrão sign/care-photos -> retorna null aqui
 *   (o hook trata como URL externa e devolve como veio). Callers em contexto de
 *   "path only" que passem uma URL externa vão receber null.
 * Caso contrário assume que já é path e retorna como veio.
 */
export function carePhotoPath(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = String(value).trim();
  if (!v) return null;
  if (isSiteFile(v)) return null;
  if (/^https?:\/\//i.test(v)) {
    const m = v.match(SIGN_RE);
    if (!m) return null;
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return null;
    }
  }
  return v;
}

/**
 * Foto guardada no próprio site (public/care/fotos), começando com "/" — servida como veio. Foi o
 * destino das 149 fotos do lifefitness.com.au, recuperadas do Internet Archive em 10/2026 (0075).
 */
export function isSiteFile(v: string): boolean {
  return v.startsWith("/");
}
function isHttpUrl(v: string): boolean {
  return /^https?:\/\//i.test(v);
}
function isLegacyCareSignedUrl(v: string): boolean {
  return SIGN_RE.test(v);
}

async function signCarePhotoPath(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from("care-photos")
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/**
 * Hook React que resolve valor -> URL assinada curta (1h) para exibição.
 * - null/vazio -> null
 * - URL externa (não care-photos) -> retorna como veio
 * - URL legada assinada de care-photos -> extrai path e reassina curto
 * - path direto -> assina curto
 */
export function useCarePhotoUrl(value: string | null | undefined): string | null {
  const raw = value == null ? "" : String(value).trim();

  let externalUrl: string | null = null;
  let path: string | null = null;

  if (raw) {
    if (isSiteFile(raw)) {
      externalUrl = raw;
    } else if (isHttpUrl(raw)) {
      if (isLegacyCareSignedUrl(raw)) {
        path = carePhotoPath(raw);
        if (!path) externalUrl = raw; // fallback: extração falhou
      } else {
        externalUrl = raw;
      }
    } else {
      path = raw;
    }
  }

  const q = useQuery({
    queryKey: ["care", "photo-url", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: () => signCarePhotoPath(path as string),
  });

  if (externalUrl) return externalUrl;
  if (!path) return null;
  return q.data ?? null;
}

/**
 * Versão imperativa (async) com a mesma lógica — para uso fora de componentes,
 * como onClick que precisa abrir a foto em nova aba.
 */
export async function getCarePhotoUrl(
  value: string | null | undefined,
): Promise<string | null> {
  if (value == null) return null;
  const v = String(value).trim();
  if (!v) return null;
  if (isSiteFile(v)) return v;
  if (isHttpUrl(v)) {
    if (!isLegacyCareSignedUrl(v)) return v;
    const p = carePhotoPath(v);
    if (!p) return v;
    return signCarePhotoPath(p);
  }
  return signCarePhotoPath(v);
}

/**
 * Wrapper de <img> que resolve o src via useCarePhotoUrl.
 * Aceita todas as props de <img>. Se o src ainda está carregando, renderiza
 * sem src (fica em branco). Use em qualquer lugar que hoje faz
 * <img src={value} ... /> com valor vindo de care-photos.
 */
export function CarePhoto(
  props: React.ImgHTMLAttributes<HTMLImageElement> & { src?: string | null },
): React.ReactElement {
  const { src, onError, ...rest } = props;
  const url = useCarePhotoUrl(src ?? null);
  // Foto que não abre (site do fabricante fora do ar ou bloqueando — lifefitness.com.au dá 403 desde
  // 10/2026) vira um ícone neutro, em vez do «imagem quebrada» com o alt escrito por cima do cartão.
  const [falhou, setFalhou] = React.useState<string | null>(null);
  if (url && falhou === url) {
    return React.createElement(
      "span",
      {
        className: `${rest.className ?? ""} inline-flex items-center justify-center text-muted-foreground/40`,
        style: rest.style,
        title: "A foto não abriu (o site de origem não respondeu)",
        role: "img",
        "aria-label": rest.alt || "foto indisponível",
      },
      React.createElement(ImageOff, { className: "size-6 max-w-[40%] max-h-[40%]" }),
    );
  }
  return React.createElement("img", {
    ...rest,
    src: url ?? undefined,
    onError: (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
      if (url) setFalhou(url);
      onError?.(e);
    },
  });
}

/** Helper para onClick={() => openCarePhoto(u)} */
export async function openCarePhoto(value: string | null | undefined): Promise<void> {
  const url = await getCarePhotoUrl(value);
  if (url) window.open(url, "_blank");
}
