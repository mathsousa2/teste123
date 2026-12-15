import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ESPACO_TITULO,
  logoDaMarca,
  tamanhoLogo,
  type LogoMarca as Logo,
  type ModoLogo,
} from "@/lib/marcas/logos";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";

const MARINHO = "#0F2E3D";

type Espaco = { area: number; larguraMax: number; alturaMax: number };

function Img({ logo, versao, espaco, className }: {
  logo: Logo;
  versao: "claro" | "escuro";
  espaco: Espaco;
  className?: string;
}) {
  const a = logo[versao];
  const t = tamanhoLogo(a.aspecto, logo.otico, espaco);
  return (
    <img
      src={a.src}
      alt={logo.nome}
      width={t.largura}
      height={t.altura}
      style={{ width: t.largura, height: t.altura, objectFit: "contain" }}
      className={className}
      draggable={false}
    />
  );
}

/**
 * Logo de uma marca no tamanho padronizado. Sem logo cadastrado → `null`
 * (quem chama mostra o nome em texto). Na TELA escolhe a versão pela cor do
 * fundo atrás dele; no PAPEL usa sempre a versão clara.
 */
export function LogoMarca({
  marca,
  meio = "tela",
  modo = "original",
  espaco = ESPACO_TITULO,
  className,
  versao,
}: {
  marca: string;
  meio?: "tela" | "papel";
  modo?: ModoLogo;
  espaco?: Espaco;
  className?: string;
  /** força uma versão (página sempre escura, como a do QR) */
  versao?: "claro" | "escuro";
}) {
  useLogosMarcas();
  const logo = logoDaMarca(marca);
  if (!logo || modo === "texto") return null;

  if (modo === "marinho" && !logo.semSilhueta) {
    const a = logo.claro;
    const t = tamanhoLogo(a.aspecto, logo.otico, espaco);
    return (
      <span
        role="img"
        aria-label={logo.nome}
        className={className}
        style={{
          display: "block",
          width: t.largura,
          height: t.altura,
          background: MARINHO,
          WebkitMaskImage: `url(${a.src})`,
          maskImage: `url(${a.src})`,
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          WebkitMaskPosition: "left center",
          maskPosition: "left center",
          printColorAdjust: "exact",
          WebkitPrintColorAdjust: "exact",
        }}
      />
    );
  }

  if (versao)
    return <Img logo={logo} versao={versao} espaco={espaco} className={`block ${className ?? ""}`} />;

  if (meio === "papel")
    return <Img logo={logo} versao="claro" espaco={espaco} className={`block ${className ?? ""}`} />;

  return <LogoTela logo={logo} espaco={espaco} className={className} />;
}

const useLayoutSeguro = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Cor do fundo de verdade atrás do elemento: sobe pelos pais até achar um fundo
 * opaco. O Care é escuro sem a classe `.dark` (medido em produção 23/11: o
 * logo claro sumia no fundo #14120F), então o tema não serve de pista.
 */
export function fundoAtras(el: Element | null): "claro" | "escuro" {
  let e: Element | null = el?.parentElement ?? null;
  while (e) {
    const c = claridade(getComputedStyle(e).backgroundColor);
    if (c) return c.lum < 0.45 ? "escuro" : "claro";
    e = e.parentElement;
  }
  return "claro";
}

/**
 * Claridade (0–1) de uma cor CSS calculada, se ela for opaca o bastante (alfa > 0,5).
 * O navegador devolve rgb()/rgba(), mas o Tailwind 4 usa oklch() — e o Chrome
 * devolve oklch/lab/color() como vieram. Fundo transparente → null.
 */
export function claridade(cor: string): { lum: number } | null {
  const m = /^(rgba?|oklch|oklab|lab|lch|color)\((.*)\)$/.exec(cor.trim());
  if (!m) return null;
  const [fn, corpo] = [m[1], m[2]];
  const [antes, alfaTxt] = corpo.split("/");
  const partes = antes.replace(/,/g, " ").trim().split(/\s+/);
  const num = (t: string | undefined, escala = 1) =>
    t == null ? NaN : t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t) / escala;
  let alfa = alfaTxt != null ? num(alfaTxt.trim()) : 1;
  if (fn === "rgba" && partes.length === 4) alfa = num(partes[3]);
  if (!(alfa > 0.5)) return null;
  if (fn === "rgb" || fn === "rgba") {
    const [r, g, b] = partes.slice(0, 3).map((t) => (t.endsWith("%") ? num(t) : num(t, 255)));
    return { lum: 0.2126 * r + 0.7152 * g + 0.0722 * b };
  }
  if (fn === "color") {
    // color(srgb r g b): valores 0–1
    const [r, g, b] = partes.slice(1, 4).map((t) => num(t));
    return { lum: 0.2126 * r + 0.7152 * g + 0.0722 * b };
  }
  // oklch/oklab: L em 0–1 (ou %); lab/lch: L em 0–100
  const L = fn === "lab" || fn === "lch" ? num(partes[0], 100) : num(partes[0]);
  return Number.isFinite(L) ? { lum: L } : null;
}

/** Na tela: escolhe a versão pelo fundo medido; antes de medir, vale o tema. */
function LogoTela({ logo, espaco, className }: { logo: Logo; espaco: Espaco; className?: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [fundo, setFundo] = useState<"claro" | "escuro" | null>(null);
  useLayoutSeguro(() => {
    const medir = () => setFundo(fundoAtras(ref.current));
    medir();
    // troca de tema (classe/atributo no <html>) pede nova medida
    const obs = new MutationObserver(medir);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    return () => obs.disconnect();
  }, []);
  return (
    <span ref={ref} className="inline-flex items-center">
      {fundo ? (
        <Img logo={logo} versao={fundo === "escuro" ? "escuro" : "claro"} espaco={espaco} className={`block ${className ?? ""}`} />
      ) : (
        <>
          <Img logo={logo} versao="claro" espaco={espaco} className={`block dark:hidden ${className ?? ""}`} />
          <Img logo={logo} versao="escuro" espaco={espaco} className={`hidden dark:block ${className ?? ""}`} />
        </>
      )}
    </span>
  );
}

/** Tem logo para esta marca? (para decidir entre logo e texto sem montar o componente) */
export function temLogo(marca: string | null | undefined): boolean {
  return !!logoDaMarca(marca);
}

/** Espaço do logo nas linhas do Care («[logo] · modelo»): um pouco menor que o título do Pátio. */
export const ESPACO_LINHA = { area: 900, larguraMax: 90, alturaMax: 18 };

/**
 * Linha de marca do Care — opção A aprovada (23/11): o logo no lugar do nome
 * da marca, seguido do resto («· MTS», «· MTS · SS-AB»). Sem logo, sai o texto
 * de antes. `vazio` é o que aparece quando não há marca (o Care usa «—»).
 */
export function MarcaLinha({
  marca,
  resto = [],
  vazio = "—",
  className,
  centro = false,
}: {
  marca: string | null | undefined;
  resto?: (string | null | undefined)[];
  vazio?: string;
  className?: string;
  centro?: boolean;
}) {
  useLogosMarcas();
  const partes = resto.filter((x): x is string => !!x);
  if (!marca || !logoDaMarca(marca)) {
    return <span className={className}>{[marca || vazio, ...partes].join(" · ")}</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 min-w-0 max-w-full ${centro ? "justify-center" : ""} ${className ?? ""}`}
      title={marca}
    >
      <span className="shrink-0 inline-flex items-center">
        <LogoMarca marca={marca} espaco={ESPACO_LINHA} />
      </span>
      {partes.length > 0 && <span className="truncate">· {partes.join(" · ")}</span>}
    </span>
  );
}
