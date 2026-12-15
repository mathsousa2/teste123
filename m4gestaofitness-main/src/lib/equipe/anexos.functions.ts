import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { extensaoDoArquivo, TIPOS_ANEXO } from "@/lib/equipe/anexos";

/**
 * Envio dos anexos do Equipe ao balde privado `equipe-pessoas` (0295): o servidor confere a permissão
 * (`m4_pode_anexar`, com a sessão da pessoa), prepara uma URL assinada de envio, o navegador envia direto,
 * e o registro (`m4_anexar`) confere de novo e guarda o caminho. O balde não tem policy: só o servidor lê.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
const BALDE = "equipe-pessoas";

async function admin(): Promise<Qualquer> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Qualquer;
}

const Tipo = z.enum(TIPOS_ANEXO as [string, ...string[]]);

export const prepararAnexo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ vinculoId: z.string().uuid(), tipo: Tipo, mime: z.string().max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const ext = extensaoDoArquivo(data.mime);
    if (!ext) throw new Error("Envie uma foto (JPG, PNG, WEBP) ou um PDF.");
    const p = await (context.supabase as Qualquer).rpc("m4_pode_anexar", { _vinculo: data.vinculoId });
    if (p.error) throw new Error("Não consegui conferir sua permissão: " + p.error.message);
    if (p.data !== true) throw new Error("Anexar é de quem admite nesta unidade ou administra o cliente.");
    const db = await admin();
    const v = await db.from("m4_vinculos").select("empresa_id, parte_id").eq("id", data.vinculoId).maybeSingle();
    if (v.error || !v.data) throw new Error(v.error?.message ?? "Vínculo não encontrado.");
    const path = `${v.data.empresa_id}/${v.data.parte_id}/${data.tipo}-${Date.now()}.${ext}`;
    const up = await db.storage.from(BALDE).createSignedUploadUrl(path);
    if (up.error || !up.data?.token) throw new Error(up.error?.message ?? "Não consegui preparar o envio.");
    return { path, token: up.data.token as string };
  });

export const registrarAnexo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ vinculoId: z.string().uuid(), tipo: Tipo, path: z.string().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as Qualquer).rpc("m4_anexar", { _vinculo: data.vinculoId, _tipo: data.tipo, _arquivo: data.path });
    if (r.error) {
      await (await admin()).storage.from(BALDE).remove([data.path]);
      throw new Error(r.error.message);
    }
    return { ok: true as const };
  });
