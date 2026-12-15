import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { moduleForPath, DEFAULT_THEME_COLOR, DEFAULT_APPLE_TITLE } from "@/lib/modules/registry";

const DEFAULT_ICON = "/icons/m4.svg";

/**
 * Áreas que NÃO são módulo mas têm ícone próprio na aba e na tela inicial.
 * Tabela, não `if`: área nova entra como linha (11/11/2026 — pedido do Gustavo:
 * «crie um icone para /projetos/»). Módulo continua vindo do registry.
 */
const AREAS: { prefixo: string; icone: string; apple: string }[] = [
  { prefixo: "/projetos", icone: "/icons/projetos.svg", apple: "/icons/projetos-180.png" },
];
const DEFAULT_MANIFEST = "/manifest.webmanifest";
const DEFAULT_APPLE_ICON = "/icons/m4-180.png";
/** As variáveis que o area.css lê para pintar o módulo (ver `ModuleCores`). */
const VARS_MODULO: [string, keyof import("@/lib/modules/registry").ModuleCores][] = [
  ["--mod-acento", "acento"],
  ["--mod-acento-texto", "acentoTexto"],
  ["--mod-tinta", "tinta"],
  ["--mod-acento-escuro", "acentoEscuro"],
  ["--mod-acento-escuro-texto", "acentoEscuroTexto"],
  ["--mod-positivo", "positivo"],
  ["--mod-positivo-escuro", "positivoEscuro"],
];

function upsertLink(rel: string, href: string, extra?: Record<string, string>) {
  const head = document.head;
  let link = head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    head.appendChild(link);
  }
  if (link.getAttribute("href") !== href) link.setAttribute("href", href);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (link.getAttribute(k) !== v) link.setAttribute(k, v);
    }
  }
}

function upsertMeta(name: string, content: string) {
  const head = document.head;
  let meta = head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", name);
    head.appendChild(meta);
  }
  if (meta.getAttribute("content") !== content) meta.setAttribute("content", content);
}

/**
 * Swaps favicon, manifest, apple-touch-icon, PWA meta tags e o chão da página
 * depending on the current module (registro central em src/lib/modules/registry.ts).
 *
 * O nome do arquivo ficou pequeno para o que ele faz — hoje ele é o ponto único
 * que aplica a ficha do módulo ao documento. Renomear mexe nos imports e fica
 * para outro dia.
 */
export function FaviconSwitcher() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const mod = moduleForPath(pathname);

    const area = mod ? undefined : AREAS.find((a) => pathname.startsWith(a.prefixo));
    const href = mod?.iconSvg ?? area?.icone ?? DEFAULT_ICON;
    const manifest = mod?.manifest ?? DEFAULT_MANIFEST;
    const apple = mod?.appleIcon ?? area?.apple ?? DEFAULT_APPLE_ICON;
    // Fonte única: registry.ts descreve o módulo (inclusive tema e título iOS).
    const appleTitle = mod?.appleTitle ?? DEFAULT_APPLE_TITLE;
    const theme = mod?.themeColor ?? DEFAULT_THEME_COLOR;
    /**
     * 🔴 A COR SEGUE O MÓDULO — desde 07/09 (antes, todo botão do Care e do
     * Legal saía com o vermelho do Finance). Rebranding interno (08/12/2026):
     * o chão, o texto e as superfícies são SEMPRE os da M4 (`.m4-tema` no
     * <body>, claro/escuro pela Aparência); o módulo só põe a cor dele, que
     * sai de `registry.cores` como `--mod-*`. Fora de módulo as variáveis
     * saem, e o area.css cai no marinho/verde da M4. `--destructive` não muda:
     * erro continua vermelho de alerta em todo lugar.
     */
    const raiz = document.documentElement.style;
    raiz.removeProperty("--chao");
    raiz.removeProperty("--primary");
    raiz.removeProperty("--primary-foreground");
    raiz.removeProperty("--ring");
    for (const [nome, campo] of VARS_MODULO) {
      const v = mod?.cores?.[campo];
      if (v) raiz.setProperty(nome, v);
      else raiz.removeProperty(nome);
    }

    // Favicon (dedup: mantém 1 link[rel~=icon] sem sizes)
    const head = document.head;
    const iconLinks = Array.from(
      head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'),
    ).filter((l) => !l.hasAttribute("sizes") && l.rel !== "apple-touch-icon");
    if (iconLinks.length === 0) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/svg+xml";
      link.href = href;
      head.appendChild(link);
    } else {
      iconLinks.forEach((link, idx) => {
        if (idx === 0) {
          link.type = "image/svg+xml";
          link.href = href;
        } else {
          link.parentNode?.removeChild(link);
        }
      });
    }

    upsertLink("manifest", manifest);
    upsertLink("apple-touch-icon", apple, { sizes: "180x180" });
    upsertMeta("apple-mobile-web-app-title", appleTitle);
    upsertMeta("theme-color", theme);
  }, [pathname]);

  return null;
}
