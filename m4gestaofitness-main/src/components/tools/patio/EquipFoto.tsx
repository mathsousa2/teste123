import { useEffect, useRef, useState } from "react";
import { usePatioFoto } from "@/components/tools/patio/PatioFotos";
import type { CatalogEquip } from "@/lib/tools/patioCatalog";

/**
 * Foto do equipamento. Sem foto (ou foto que não carrega) mostra uma placa
 * com o CÓDIGO DO FABRICANTE — nunca ícone de imagem quebrada.
 * A URL vem do lote assinado pelo PatioFotosProvider (uma chamada para várias).
 * Com `lazy`, a foto só é pedida quando o cartão entra na tela.
 * A foto aparece INTEIRA (object-contain): fotos em pé, como as da
 * Technogym, eram cortadas em cima e embaixo pela moldura 4:3.
 */
export function EquipFoto({
  equip,
  className = "",
  plateTextClass = "text-[11px]",
  lazy = false,
}: {
  equip: Pick<CatalogEquip, "photo_url" | "codigo" | "nome">;
  className?: string;
  plateTextClass?: string;
  lazy?: boolean;
}) {
  const alvo = useRef<HTMLDivElement | null>(null);
  const [visivel, setVisivel] = useState(!lazy);

  useEffect(() => {
    if (!lazy || visivel) return;
    const el = alvo.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisivel(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setVisivel(true);
          obs.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [lazy, visivel]);

  const url = usePatioFoto(visivel ? equip.photo_url : null);
  const [erro, setErro] = useState(false);

  const mostrarFoto = !!url && !erro;
  // sinaliza para a rotina de espera da impressão/PNG que ainda falta a URL
  const pendente = !!equip.photo_url && visivel && !url && !erro;

  return (
    <div
      ref={alvo}
      data-foto={pendente ? "pendente" : undefined}
      className={`relative overflow-hidden ${mostrarFoto ? "bg-white" : "bg-muted/40"} ${className}`}
    >
      {mostrarFoto ? (
        <img
          src={url as string}
          alt={equip.nome}
          loading={lazy ? "lazy" : "eager"}
          onError={() => setErro(true)}
          className="absolute inset-0 size-full object-contain"
        />
      ) : (
        <div
          className={`absolute inset-0 flex items-center justify-center text-muted-foreground font-mono font-semibold uppercase tracking-wide text-center px-1 ${plateTextClass}`}
        >
          <span className="line-clamp-3 break-all">{equip.codigo || "sem código"}</span>
        </div>
      )}
    </div>
  );
}
