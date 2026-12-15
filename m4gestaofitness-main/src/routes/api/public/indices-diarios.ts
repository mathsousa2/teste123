// Cron da Vercel (uma vez por dia, `vite.config.ts`): lê IPCA, INPC (IBGE) e IGP-M, Selic (Banco Central) e grava
// em `m4_indices` (T1, D-50). Fonte fora do ar não grava nada: fica registrada e o dia seguinte tenta de novo.
//
// A Vercel chama com `Authorization: Bearer <CRON_SECRET>`; sem CRON_SECRET, recusa tudo (mesmo padrão do
// `assessor-lembretes.ts`). `?carga=inicial` pede desde jan/2020 (a primeira vez, ou para refazer).
// ⚠️ O cron da Vercel só roda na PRODUÇÃO: no preview, esta rota existe mas ninguém a chama sozinha.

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

export const Route = createFileRoute("/api/public/indices-diarios")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!autorizado(request)) return new Response("unauthorized", { status: 401 });
        const cargaInicial = new URL(request.url).searchParams.get("carga") === "inicial";
        const { coletarIndices } = await import("@/lib/indices/coleta");
        const { criarDepsColeta } = await import("@/lib/indices/coleta.server");
        try {
          const resultado = await coletarIndices(await criarDepsColeta(), { cargaInicial });
          // Mesma rotina diária: aviso de renovação das convenções no sino dos diretores. Falhar aqui não apaga os índices.
          let sinoConvencoes: number | string = 0;
          try {
            const { avisarDiretoresDasConvencoes } = await import("@/lib/folha/convencaoSino.server");
            const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
            sinoConvencoes = await avisarDiretoresDasConvencoes(hoje);
          } catch (e) {
            console.error("[indices] sino das convenções falhou", String(e));
            sinoConvencoes = "falhou";
          }
          return Response.json({ indices: resultado, sinoConvencoes });
        } catch (e) {
          console.error("[indices] rotina falhou", String(e));
          return new Response("error", { status: 500 });
        }
      },
    },
  },
});
