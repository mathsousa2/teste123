// Webhook do assessor do WhatsApp (Meta Cloud API).
//
// GET  — a verificação que a Meta faz ao cadastrar a URL (hub.verify_token).
// POST — as mensagens. Assinatura `X-Hub-Signature-256` obrigatória: sem
//        META_APP_SECRET configurado, recusa tudo — nunca aceita sem verificar.
//
// Mensagens de outros números do mesmo app (o do Care) são ignoradas aqui.
// Depois da assinatura conferida, responde 200 sempre: a reentrega da Meta é
// barrada pelo `wamid` único, e erro de processamento já foi registrado.

import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const Route = createFileRoute("/api/public/assessor-whatsapp")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const esperado = process.env.META_WA_VERIFY_TOKEN;
        const token = url.searchParams.get("hub.verify_token");
        const desafio = url.searchParams.get("hub.challenge");
        if (url.searchParams.get("hub.mode") === "subscribe" && esperado && token && desafio && iguais(token, esperado)) {
          return new Response(desafio, { status: 200, headers: { "Content-Type": "text/plain" } });
        }
        return new Response("forbidden", { status: 403 });
      },

      POST: async ({ request }) => {
        const segredo = process.env.META_APP_SECRET;
        const numero = process.env.META_WA_ASSESSOR_PHONE_NUMBER_ID?.trim();
        if (!segredo || !numero) {
          console.error("[assessor] webhook sem META_APP_SECRET ou META_WA_ASSESSOR_PHONE_NUMBER_ID");
          return new Response("not configured", { status: 503 });
        }

        const corpo = await request.text();
        const { assinaturaMetaValida, extrairMensagens } = await import("@/lib/assessor/meta");
        if (!assinaturaMetaValida(segredo, corpo, request.headers.get("x-hub-signature-256"))) {
          return new Response("unauthorized", { status: 401 });
        }

        let payload: unknown;
        try {
          payload = JSON.parse(corpo);
        } catch {
          return new Response("bad request", { status: 400 });
        }

        const mensagens = extrairMensagens(payload, numero);
        if (mensagens.length === 0) return new Response("ok", { status: 200 });

        const { processarMensagem } = await import("@/lib/assessor/nucleo");
        const { criarDepsAssessor } = await import("@/lib/assessor/deps.server");
        const { origemDaRequisicao } = await import("@/lib/assessor/origem");
        // A origem pública deste webhook: o link de «conectar minha agenda» volta para ela.
        const deps = criarDepsAssessor(origemDaRequisicao(request));
        const { sendWhatsAppTyping } = await import("@/lib/messaging/whatsapp.server");
        for (const m of mensagens) {
          // «Lida» + «digitando…» na hora; renova a cada 20 s (o WhatsApp apaga em ~25 s) até a resposta sair.
          const digitando = () => void sendWhatsAppTyping(m.wamid, { phoneNumberId: numero }).catch(() => undefined);
          digitando();
          const renovar = setInterval(digitando, 20_000);
          try {
            await processarMensagem(m, deps);
          } catch (e) {
            console.error("[assessor] mensagem não processada", { wamid: m.wamid, erro: String(e) });
          } finally {
            clearInterval(renovar);
          }
        }
        return new Response("ok", { status: 200 });
      },
    },
  },
});
