import { useEffect, type RefObject } from "react";
import { CLASSE_CARREGOU } from "@/components/app/NeutralSplash";

/**
 * A cena de abertura da página principal (landing.css) fica PARADA no primeiro
 * quadro até a tela de carregamento começar a sair, e aí toca: a raiz recebe
 * `.abriu`. Sem isto a cena inteira (~1,5 s) acontecia atrás da tela de
 * carregamento, que cobre a página por ~2 s (medido em 07/12/2026).
 *
 * 🔴 Parada, a cena deixa título, texto e botões invisíveis — então há um teto:
 * se o aviso não vier (outra tela de carregamento, erro), abre assim mesmo.
 */
const TETO_MS = 3500;

export function useAbertura(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;
    const html = document.documentElement;
    const abrir = () => raiz.classList.add("abriu");
    if (html.classList.contains(CLASSE_CARREGOU)) {
      abrir();
      return;
    }
    const vigia = new MutationObserver(() => {
      if (!html.classList.contains(CLASSE_CARREGOU)) return;
      vigia.disconnect();
      abrir();
    });
    vigia.observe(html, { attributes: true, attributeFilter: ["class"] });
    const teto = window.setTimeout(abrir, TETO_MS);
    return () => {
      vigia.disconnect();
      window.clearTimeout(teto);
    };
  }, [ref]);
}
