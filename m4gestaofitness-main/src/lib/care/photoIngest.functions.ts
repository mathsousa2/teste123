import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Traz as fotos hospedadas nos sites dos fabricantes para dentro do bucket
 * care-photos. Roda no servidor (sem CORS) em lotes, é idempotente e nunca
 * apaga a URL externa quando o download falha.
 */

export type FalhaFoto = { id: string; codigo: string; url: string; motivo: string };
export type IngestResult = {
  processados: number;
  sucesso: number;
  falhas: FalhaFoto[];
  restantes: number;
};

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/pjpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

function slug(v: string): string {
  return (
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-+|-+$)/g, "")
      .slice(0, 60) || "foto"
  );
}

export const ingerirFotosFabricantes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        limit: z.number().int().min(1).max(50).optional(),
        pularIds: z.array(z.string()).optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }): Promise<IngestResult> => {
    const { supabase, userId } = context;

    const perm = await (supabase as any).rpc("care_can_edit_catalog", { _uid: userId });
    if (perm.error || perm.data !== true) {
      throw new Error("Somente administradores podem trazer as fotos.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const limit = data.limit ?? 20;
    const pular = new Set(data.pularIds ?? []);

    // Só produtos com foto externa. Quem dá certo sai da lista sozinho (a
    // photo_url deixa de começar com http); quem falha o chamador manda em
    // pularIds na próxima chamada, para o lote andar até o fim.
    const listRes = await admin
      .from("care_products")
      .select("id, name, manufacturer_code, photo_url")
      .like("photo_url", "http%")
      .order("id")
      .limit(500);

    if (listRes.error) throw new Error(listRes.error.message);

    const todos = (listRes.data ?? []) as Array<{
      id: string;
      name: string | null;
      manufacturer_code: string | null;
      photo_url: string | null;
    }>;

    const falhas: FalhaFoto[] = [];
    let sucesso = 0;
    let processados = 0;

    for (const p of todos) {
      if (processados >= limit) break;
      const url = (p.photo_url ?? "").trim();
      if (!/^https?:\/\//i.test(url)) continue; // idempotência
      if (pular.has(p.id)) continue; // já falhou nesta rodada
      processados++;
      const codigo = p.manufacturer_code || p.name || p.id;

      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 15000);
        let resp: Response;
        try {
          resp = await fetch(url, { redirect: "follow", signal: ctrl.signal });
        } finally {
          clearTimeout(t);
        }
        if (!resp.ok) {
          falhas.push({ id: p.id, codigo, url, motivo: `HTTP ${resp.status}` });
          continue;
        }
        const ct = (resp.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
        if (!ct.startsWith("image/")) {
          falhas.push({ id: p.id, codigo, url, motivo: `content-type inválido (${ct || "vazio"})` });
          continue;
        }
        const buf = new Uint8Array(await resp.arrayBuffer());
        if (buf.byteLength === 0) {
          falhas.push({ id: p.id, codigo, url, motivo: "arquivo vazio" });
          continue;
        }

        const ext = EXT_BY_TYPE[ct] ?? "jpg";
        const path = `produtos/${p.id}/${slug(codigo)}.${ext}`;

        const up = await admin.storage.from("care-photos").upload(path, buf, {
          contentType: ct,
          upsert: true,
        });
        if (up.error) {
          falhas.push({ id: p.id, codigo, url, motivo: `upload: ${up.error.message}` });
          continue;
        }

        const upd = await admin
          .from("care_products")
          .update({ photo_url: path, photo_url_origem: url })
          .eq("id", p.id);
        if (upd.error) {
          falhas.push({ id: p.id, codigo, url, motivo: `banco: ${upd.error.message}` });
          continue;
        }
        sucesso++;
      } catch (e: any) {
        const motivo = e?.name === "AbortError" ? "tempo esgotado (15s)" : (e?.message ?? "erro desconhecido");
        falhas.push({ id: p.id, codigo, url, motivo });
      }
    }

    const restRes = await admin
      .from("care_products")
      .select("id", { count: "exact", head: true })
      .like("photo_url", "http%");

    return {
      processados,
      sucesso,
      falhas,
      restantes: restRes.count ?? 0,
    };
  });
