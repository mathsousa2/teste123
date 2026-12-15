import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { carePhotoPath, isSiteFile } from "@/lib/care/photoUrl";

/**
 * Assinatura de fotos EM LOTE para o Pátio.
 * Em vez de uma requisição por produto (a grade pode ter 200), os caminhos
 * pedidos são acumulados e assinados em uma chamada só (createSignedUrls).
 * O bucket continua privado e o helper do Care não é alterado.
 */

type Ctx = {
  pedir: (path: string) => void;
  urls: Map<string, string>;
};

const PatioFotosCtx = createContext<Ctx | null>(null);

const VALIDADE_S = 3600;

export function PatioFotosProvider({ children }: { children: ReactNode }) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const pedidos = useRef<Set<string>>(new Set());
  const fila = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const flush = useCallback(async () => {
    const lote = [...fila.current];
    fila.current.clear();
    if (lote.length === 0) return;
    // o supabase aceita muitos caminhos por chamada; fatiamos por garantia
    for (let i = 0; i < lote.length; i += 100) {
      const parte = lote.slice(i, i + 100);
      const { data, error } = await supabase.storage
        .from("care-photos")
        .createSignedUrls(parte, VALIDADE_S);
      if (error) {
        // lote que falhou volta a ser "não pedido": um pedido futuro pode passar
        for (const p of parte) pedidos.current.delete(p);
        continue;
      }
      if (!data || !vivo.current) continue;
      setUrls((prev) => {
        const m = new Map(prev);
        for (const r of data) {
          if (r.signedUrl && r.path) m.set(r.path, r.signedUrl);
        }
        return m;
      });
    }
  }, []);

  const pedir = useCallback(
    (path: string) => {
      if (pedidos.current.has(path)) return;
      pedidos.current.add(path);
      fila.current.add(path);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void flush();
      }, 60);
    },
    [flush],
  );

  const value = useMemo<Ctx>(() => ({ pedir, urls }), [pedir, urls]);
  return <PatioFotosCtx.Provider value={value}>{children}</PatioFotosCtx.Provider>;
}

/** Resolve o valor guardado em photo_url para uma URL exibível. */
export function usePatioFoto(value: string | null | undefined): string | null {
  const ctx = useContext(PatioFotosCtx);
  const raw = value == null ? "" : String(value).trim();
  const externa = raw && (/^https?:\/\//i.test(raw) || isSiteFile(raw)) && !carePhotoPath(raw) ? raw : null;
  const path = externa ? null : carePhotoPath(raw) ?? null;

  useEffect(() => {
    if (path && ctx) ctx.pedir(path);
  }, [path, ctx]);

  if (externa) return externa;
  if (!path || !ctx) return null;
  return ctx.urls.get(path) ?? null;
}
