// Mapa do estudo de ponto — MapLibre com base do OpenStreetMap (OpenFreeMap, sem chave).
// 🔴 Nada do Google entra aqui: os termos do Google proíbem dado do Places em mapa que não é deles.
// Camadas: setores do Censo coloridos (densidade ou renda), a área estudada, os pontos de interesse e o endereço.
import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MultiPolygon, Polygon } from "geojson";
import type { Estudo } from "@/lib/tools/estudoPonto";

export type CorSetor = "dens" | "renda";

const ESTILO = "https://tiles.openfreemap.org/styles/positron";

const COR_TIPO: Record<string, string> = {
  metro: "#0F2E3D",
  trem: "#0F2E3D",
  terminal_onibus: "#0F2E3D",
  parque: "#1f8a4c",
  shopping: "#c2410c",
  escola_publica: "#6d28d9",
  escola_privada: "#6d28d9",
  hospital: "#b91c1c",
  clube: "#0e7490",
  centro_esportivo: "#0e7490",
  feira_livre: "#a16207",
  favela: "#78716c",
  his_hmp_alvara: "#db2777",
};

function rampa(cor: CorSetor): maplibregl.ExpressionSpecification {
  return cor === "dens"
    ? ["interpolate", ["linear"], ["coalesce", ["get", "dens"], 0], 0, "#F4F1EA", 5000, "#cfe8c6", 15000, "#90D67C", 30000, "#3f9b52", 60000, "#1d5a30"]
    : ["interpolate", ["linear"], ["coalesce", ["get", "renda"], 0], 0, "#eeeeee", 2424, "#fde7c8", 3636, "#f9c784", 6060, "#e8954a", 12120, "#b45309", 24240, "#6b2d06"];
}

/** `aoPronto` recebe uma função que devolve o mapa como imagem PNG (data URL) — usada no relatório PDF. */
export function MapaEstudo({ estudo, cor, aoPronto }: { estudo: Estudo; cor: CorSetor; aoPronto?: (foto: () => string | null) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!caixa.current) return;
    const m = new maplibregl.Map({
      container: caixa.current,
      style: ESTILO,
      center: [estudo.parametros.lon, estudo.parametros.lat],
      zoom: 13,
      attributionControl: { compact: true },
      // necessário para tirar a «foto» do mapa para o relatório (senão o canvas WebGL sai em branco)
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    aoPronto?.(() => {
      try {
        return m.getCanvas().toDataURL("image/png");
      } catch {
        return null;
      }
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapa.current = m;
    return () => {
      m.remove();
      mapa.current = null;
    };
    // o mapa nasce uma vez; os dados entram pelo efeito de baixo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const desenhar = () => {
      for (const id of ["setores-f", "setores-l", "area-f", "area-l", "pontos", "endereco"]) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of ["setores", "area", "pontos", "endereco"]) if (m.getSource(id)) m.removeSource(id);

      m.addSource("setores", { type: "geojson", data: estudo.setores_geojson });
      m.addSource("area", { type: "geojson", data: { type: "Feature", geometry: estudo.area_geojson, properties: {} } });
      m.addSource("pontos", { type: "geojson", data: estudo.pontos_geojson });
      m.addSource("endereco", {
        type: "geojson",
        data: { type: "Feature", geometry: { type: "Point", coordinates: [estudo.parametros.lon, estudo.parametros.lat] }, properties: {} },
      });
      m.addLayer({ id: "setores-f", type: "fill", source: "setores", paint: { "fill-color": rampa(cor), "fill-opacity": 0.55 } });
      m.addLayer({ id: "setores-l", type: "line", source: "setores", paint: { "line-color": "#ffffff", "line-width": 0.4 } });
      m.addLayer({ id: "area-f", type: "fill", source: "area", paint: { "fill-color": "#0F2E3D", "fill-opacity": 0.06 } });
      m.addLayer({ id: "area-l", type: "line", source: "area", paint: { "line-color": "#0F2E3D", "line-width": 2.2 } });
      m.addLayer({
        id: "pontos",
        type: "circle",
        source: "pontos",
        paint: {
          "circle-radius": ["match", ["get", "tipo"], ["metro", "trem", "terminal_onibus", "shopping"], 6, 4],
          "circle-color": ["match", ["get", "tipo"], ...Object.entries(COR_TIPO).flat(), "#444"] as unknown as maplibregl.ExpressionSpecification,
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.2,
        },
      });
      m.addLayer({
        id: "endereco",
        type: "circle",
        source: "endereco",
        paint: { "circle-radius": 8, "circle-color": "#90D67C", "circle-stroke-color": "#0F2E3D", "circle-stroke-width": 3 },
      });

      const b = new maplibregl.LngLatBounds();
      const somar = (c: unknown): void => {
        if (Array.isArray(c) && typeof c[0] === "number") b.extend(c as [number, number]);
        else if (Array.isArray(c)) c.forEach(somar);
      };
      somar((estudo.area_geojson as Polygon | MultiPolygon).coordinates);
      if (!b.isEmpty()) m.fitBounds(b, { padding: 30, duration: 0 });
    };
    if (m.isStyleLoaded()) desenhar();
    else m.once("load", desenhar);
  }, [estudo, cor]);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: true });
    const clique = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      const p = f.properties as Record<string, string | number | null>;
      const html =
        f.layer.id === "pontos"
          ? `<b>${p.nome ?? "—"}</b><br/>${p.tipo ?? ""}`
          : `<b>Setor ${p.cd}</b><br/>${Number(p.pessoas ?? 0).toLocaleString("pt-BR")} moradores<br/>${
              p.dens != null ? `${Number(p.dens).toLocaleString("pt-BR")} hab/km²` : "densidade —"
            }<br/>renda média do responsável: ${p.renda != null ? `R$ ${Number(p.renda).toLocaleString("pt-BR")}` : "não divulgada"}<br/>apartamentos: ${p.apto != null ? `${p.apto}%` : "—"}`;
      pop.setLngLat(e.lngLat).setHTML(html).addTo(m);
    };
    m.on("click", "pontos", clique);
    m.on("click", "setores-f", clique);
    return () => {
      m.off("click", "pontos", clique);
      m.off("click", "setores-f", clique);
      pop.remove();
    };
  }, []);

  return <div ref={caixa} className="w-full h-[420px] rounded-xl overflow-hidden border border-border" />;
}
