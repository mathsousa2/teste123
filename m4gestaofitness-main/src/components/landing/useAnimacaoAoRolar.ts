import { useEffect, type RefObject } from "react";
import "./animacao.css";

/**
 * Animação ao rolar da home (mockup aprovado pelo Gustavo em 12/11/2026).
 *
 * Marca os alvos de cada seção com a classe do movimento e um índice de
 * sequência (--i) e liga cada um quando ELE MESMO entra na tela (não quando o
 * topo da seção aparece). Ajustes medidos em 12/11:
 * - cartões e fotos das academias são altos → exigem 55% / 85% visíveis
 *   (com 15% disparavam com o cartão a 35% e a placa ainda fora da tela);
 * - o fecho é a última seção → dispara assim que entra (margem -4%);
 * - quem começa escondido fora da própria caixa (placa), recortado (bloco da
 *   marca) ou com tamanho zero (pontos) dispara pelo elemento em volta.
 * «Reduzir movimento» no sistema = nada é marcado, a página fica estática.
 *
 * A seção «Sistema modular» (07/12/2026) anima por GRUPO, não por elemento:
 * ver `ligarGrupos` abaixo. A abertura não passa por aqui — toca sozinha ao
 * carregar, em CSS (landing.css).
 */
/** Marca os alvos de UMA seção: classe do movimento + índice da sequência. */
function marcar(raiz: Element, seletor: string, classe: string, passo = 1) {
  raiz.querySelectorAll(seletor).forEach((el, i) => {
    el.classList.add("rv", classe);
    (el as HTMLElement).style.setProperty("--i", String(i * passo));
  });
}

/** Quanto de cada grupo do «Sistema modular» precisa estar na tela. */
const GRUPO_PRECISA: Record<string, number> = { intro: 0.49, quadro: 0.79, ia: 0.49, ideias: 0.39 };
/** Quem espera a formação do quadro terminar (ms contados de quando ele ligou). */
const GRUPO_DEPOIS_DO_QUADRO: Record<string, number> = { ia: 2500, ideias: 2800 };

/**
 * «Sistema modular»: cada grupo (.m4l-g, com data-g) recebe `.on` uma vez só,
 * e os filhos tocam em sequência pelo CSS (--d, em sistema.css). A formação do
 * quadro é UMA cena — setores encaixam, as placas enchem, um ponto sai de cada
 * setor e de cada IA, juntam-se no centro e aí aparecem o logo e Antares —
 * então ele só liga quando está quase inteiro na tela: 79%, ou 440 px dele
 * (em tela baixa ou estreita o quadro é mais alto que a tela e nunca chegaria
 * a 79%). Os blocos de baixo esperam a formação acabar para não disputar o
 * olhar; se o quadro ainda não ligou, entram na hora. Devolve como desfazer.
 */
function ligarGrupos(secao: Element): () => void {
  let quadroLigouEm = 0;
  const esperas: number[] = [];
  const ligar = (g: HTMLElement) => {
    const nome = g.dataset.g ?? "";
    if (nome === "quadro") quadroLigouEm = Date.now();
    const falta = (GRUPO_DEPOIS_DO_QUADRO[nome] ?? 0) - (Date.now() - quadroLigouEm);
    if (falta > 0) esperas.push(window.setTimeout(() => g.classList.add("on"), falta));
    else g.classList.add("on");
  };
  const observador = new IntersectionObserver(
    (entradas, o) =>
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        const g = e.target as HTMLElement;
        const nome = g.dataset.g ?? "";
        const alturaQueBasta = nome === "quadro" ? 440 : 360;
        if (
          e.intersectionRatio < (GRUPO_PRECISA[nome] ?? 0.15) &&
          e.intersectionRect.height < alturaQueBasta
        )
          return;
        o.unobserve(g);
        ligar(g);
      }),
    { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
  );
  secao.querySelectorAll<HTMLElement>(".m4l-g").forEach((g) => observador.observe(g));
  return () => {
    observador.disconnect();
    esperas.forEach((id) => window.clearTimeout(id));
  };
}

export function useAnimacaoAoRolar(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const raiz = ref.current;
    if (!raiz) return;
    raiz.classList.add("anima");

    const modulos = raiz.querySelector(".m4l-modulos");
    const academias = raiz.querySelector("#nossas-academias");
    const contato = raiz.querySelector("#contato");
    const fecho = raiz.querySelector(".m4l-fecho");

    const desligarGrupos = modulos ? ligarGrupos(modulos) : () => {};
    if (academias) {
      marcar(academias, ".m4l-cabeca > *", "rv-sobe");
      marcar(academias, ".na-marca", "rv-cortina");
      marcar(academias, ".na-marca", "rv-filete");
      marcar(academias, ".na-gaviao", "rv-voa");
      marcar(academias, ".na-card", "rv-sobe", 2);
      marcar(academias, ".na-placa", "rv-placa");
      marcar(academias, ".na-foto", "rv-foto");
      marcar(academias, ".na-end:first-of-type svg", "rv-pino");
    }
    if (contato) {
      marcar(contato, ".m4l-cabeca > *", "rv-sobe");
      marcar(contato, ".fm-card", "rv-sobe", 2);
      marcar(contato, ".m4l-canais", "rv-sobe");
    }
    if (fecho) {
      // as palavras já vêm em <span class="m4l-palavra"> do JSX
      marcar(fecho, ".m4l-palavra", "rv-palavra");
      marcar(fecho, ".m4l-fecho-apoio", "rv-sobe");
      // o apoio entra logo depois da última palavra (10 palavras × 55 ms ≈ 6 × 90 ms)
      (fecho.querySelector(".m4l-fecho-apoio") as HTMLElement | null)?.style.setProperty(
        "--i",
        "6",
      );
      // pontos: acendem do canto para a diagonal
      const pontos = [...fecho.querySelectorAll(".m4l-pontos circle")].sort(
        (a, b) =>
          +b.getAttribute("cx")! +
          +b.getAttribute("cy")! -
          (+a.getAttribute("cx")! + +a.getAttribute("cy")!),
      );
      pontos.forEach((c, i) => {
        c.classList.add("rv", "rv-ponto");
        (c as SVGElement).style.setProperty("--i", String(i));
      });
    }

    // cada alvo liga quando ELE MESMO entra na tela — não quando o topo da
    // seção aparece (12/11: em seção alta, o que estava embaixo animava antes
    // de a pessoa chegar lá). A margem de -12% embaixo faz disparar já dentro
    // da tela, não rente à borda. Liga uma vez só.
    // Quem começa escondido FORA da própria caixa (a placa, recortada pelo
    // cartão), recortado (o bloco da marca) ou com tamanho zero (os pontos)
    // nunca «entra» na tela — esses
    // disparam pelo elemento em volta.
    const gatilhoDe = (el: Element): Element =>
      // o bloco da marca começa fechado pela cortina (clip-path) — o gavião
      // mora dentro dele: os dois disparam pelo invólucro da marca
      el.classList.contains("rv-cortina") || el.classList.contains("rv-voa")
        ? (el.closest(".na-marca")?.parentElement ?? el)
        : el.classList.contains("rv-placa")
          ? (el.closest(".na-foto") ?? el)
          : el.classList.contains("rv-ponto")
            ? (el.closest("svg") ?? el)
            : el;
    const porGatilho = new Map<Element, Element[]>();
    raiz.querySelectorAll(".rv").forEach((el) => {
      const g = gatilhoDe(el);
      porGatilho.set(g, [...(porGatilho.get(g) ?? []), el]);
    });
    // Quanto do alvo precisa estar visível. Padrão 15% serve para peça baixa;
    // os cartões e as fotos das academias são ALTOS e com 15% disparavam com o
    // cartão a 35% e a placa ainda fora da tela (medido 12/11). A foto espera
    // estar quase inteira — a placa mora no pé dela.
    const quantoPrecisa = (g: Element) =>
      g.classList.contains("na-foto") ? 0.85 : g.classList.contains("na-card") ? 0.55 : 0.15;
    const ligar = (alvos: Element[]) => {
      alvos.forEach((el) => el.classList.add("on"));
      window.setTimeout(() => alvos.forEach((el) => el.classList.add("pronto")), 2600);
    };
    // Regras de disparo: [limiar visível, margem embaixo]. O FECHO é a última
    // seção — quem chega nela já está no fim da página e mal rola mais; ele
    // dispara assim que entra (margem -4% em vez de -12%) — pedido de 12/11.
    const regras: Record<string, [number, string]> = {
      padrao: [0.15, "0px 0px -12% 0px"],
      card: [0.55, "0px 0px -12% 0px"],
      foto: [0.85, "0px 0px -12% 0px"],
      fecho: [0.1, "0px 0px -4% 0px"],
    };
    const regraDe = (g: Element) =>
      g.closest(".m4l-fecho")
        ? "fecho"
        : quantoPrecisa(g) === 0.85
          ? "foto"
          : quantoPrecisa(g) === 0.55
            ? "card"
            : "padrao";
    const observadores = Object.fromEntries(
      Object.entries(regras).map(([k, [limiar, margem]]) => [
        k,
        new IntersectionObserver(
          (entradas, o) =>
            entradas.forEach((e) => {
              if (!e.isIntersecting) return;
              o.unobserve(e.target);
              ligar(porGatilho.get(e.target) ?? []);
            }),
          { threshold: limiar, rootMargin: margem },
        ),
      ]),
    );
    porGatilho.forEach((_, g) => observadores[regraDe(g)].observe(g));
    return () => {
      Object.values(observadores).forEach((o) => o.disconnect());
      desligarGrupos();
    };
  }, [ref]);
}
