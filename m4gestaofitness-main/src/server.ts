import { enderecoNovo } from "@/lib/modules/enderecos";
import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { moduleForPath, IOS_SPLASH_SIZES } from "./lib/modules/registry";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

// Ajustes de <head> por módulo, feitos no HTML bruto que o iOS lê quando o
// usuário usa "Adicionar à Tela de Início":
//  - splash (apple-touch-startup-image): nenhum framework injeta isso por rota,
//    então sai daqui para todo módulo com splashPrefix na ficha;
//  - identidade (title, apple-mobile-web-app-title, og:title, theme-color,
//    apple-touch-icon, manifest): só para módulos ssr:false (ssrHeadRewrite),
//    cujo head() de cliente nunca chega ao HTML servido.
// O que muda por módulo vem da ficha (src/lib/modules/registry.ts).
async function rewriteModuleHead(request: Request, response: Response): Promise<Response> {
  const url = new URL(request.url);
  const mod = moduleForPath(url.pathname);
  if (!mod) return response;
  if (!mod.splashPrefix && !mod.ssrHeadRewrite) return response;
  const ct = response.headers.get("content-type") ?? "";
  if (!ct.includes("text/html")) return response;

  let html = await response.text();

  const upsertMeta = (attr: "name" | "property", key: string, content: string) => {
    const re = new RegExp(`<meta\\s+[^>]*${attr}="${key}"[^>]*>`, "i");
    const tag = `<meta ${attr}="${key}" content="${content}">`;
    if (re.test(html)) html = html.replace(re, tag);
    else html = html.replace(/<\/head>/i, `${tag}</head>`);
  };
  const upsertLink = (rel: string, tag: string) => {
    const re = new RegExp(`<link\\s+[^>]*rel="${rel}"[^>]*>`, "i");
    if (re.test(html)) html = html.replace(re, tag);
    else html = html.replace(/<\/head>/i, `${tag}</head>`);
  };

  if (mod.ssrHeadRewrite) {
    if (/<title>[^<]*<\/title>/i.test(html)) {
      html = html.replace(/<title>[^<]*<\/title>/i, `<title>${mod.headTitle}</title>`);
    } else {
      html = html.replace(/<head(\s[^>]*)?>/i, (m) => `${m}<title>${mod.headTitle}</title>`);
    }
    upsertMeta("name", "apple-mobile-web-app-title", mod.appleTitle);
    upsertMeta("property", "og:title", mod.name);
    upsertMeta("name", "theme-color", mod.themeColor);
    if (mod.appleIcon) {
      upsertLink("apple-touch-icon", `<link rel="apple-touch-icon" sizes="180x180" href="${mod.appleIcon}">`);
    }
    if (mod.manifest) {
      upsertLink("manifest", `<link rel="manifest" href="${mod.manifest}">`);
    }
  }

  if (mod.splashPrefix) {
    const prefix = mod.splashPrefix;
    const splashTags = IOS_SPLASH_SIZES.map(([dw, dh, dpr, W, H]) =>
      `<link rel="apple-touch-startup-image" media="screen and (device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" href="${prefix}-${W}x${H}.png">`
    ).join("");
    html = html.replace(/<\/head>/i, `${splashTags}</head>`);
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}


function applyHtmlNoCache(response: Response): Response {
  const ct = response.headers.get("content-type") ?? "";
  if (!ct.includes("text/html")) return response;

  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-cache");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    if (request.method === "GET" || request.method === "HEAD") {
      const url = new URL(request.url);
      const novo = enderecoNovo(url.pathname);
      if (novo) {
        return new Response(null, {
          status: 301,
          headers: { location: novo + url.search, "cache-control": "public, max-age=3600" },
        });
      }
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const rewritten = await rewriteModuleHead(request, normalized);
      return applyHtmlNoCache(rewritten);
    } catch (error) {
      console.error(error);
      return applyHtmlNoCache(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
