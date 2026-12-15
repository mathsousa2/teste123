// Cron da Vercel (a cada 5 min, `vite.config.ts`): os avisos automáticos do
// assessor — lembretes (pela regra de cada pessoa) e os resumos do dia, da noite
// e da semana (`rotinas.ts`).
//
// A Vercel chama com `Authorization: Bearer <CRON_SECRET>`. Sem CRON_SECRET
// configurado, recusa tudo — um endpoint público que manda WhatsApp não roda
// sem senha.

import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";

function autorizado(request: Request): boolean {
  const esperado = process.env.CRON_SECRET;
  if (!esperado) return false;
  const m = /^Bearer\s+(.+)$/i.exec((request.headers.get("authorization") ?? "").trim());
  if (!m) return false;
  const a = Buffer.from(m[1]);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const Route = createFileRoute("/api/public/assessor-lembretes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!autorizado(request)) return new Response("unauthorized", { status: 401 });
        const { executarRotinas } = await import("@/lib/assessor/rotinas");
        const { criarDepsRotinas } = await import("@/lib/assessor/deps.server");
        try {
          const conta = await executarRotinas(criarDepsRotinas());
          return Response.json(conta);
        } catch (e) {
          console.error("[assessor] rotinas falharam", String(e));
          return new Response("error", { status: 500 });
        }
      },
    },
  },
});
