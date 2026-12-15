// Botões do «Entorno real (Google)» e do Street View sobre o 3D de um projeto (os mesmos em todos os
// projetos; a lógica mora em src/lib/projetos/entornoCena.ts). Fica DENTRO da caixa do 3D (position
// relative): botões no canto de cima à esquerda, créditos do Google embaixo à esquerda, acima da dica.
import { useEffect, useRef, useState } from "react";
import { Eye, Globe, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chaveGoogle, urlStreetView } from "@/lib/projetos/entornoGoogle";
import type { ControleEntorno, EstadoEntorno, VistaEntorno } from "@/lib/projetos/entornoCena";

const VISTAS: { k: VistaEntorno; nome: string }[] = [
  { k: "projeto", nome: "Projeto" },
  { k: "quadra", nome: "Quadra" },
  { k: "bairro", nome: "Bairro" },
  { k: "rua", nome: "Na rua" },
];

export function EntornoGoogle({
  controle,
  mostrarDica = true,
}: {
  /** o entorno da cena atual (null enquanto a cena não existe) */
  controle: ControleEntorno | null;
  /** a dica do clique duplo (some quando o modo de navegação não é o Padrão) */
  mostrarDica?: boolean;
}) {
  // só com a chave do navegador neste ambiente
  const [temGoogle] = useState(() => typeof window !== "undefined" && chaveGoogle() !== null);
  const [estado, setEstado] = useState<EstadoEntorno>({ estado: "desligado" });
  const [streetView, setStreetView] = useState(false);
  // a cena é refeita quando a versão muda: o entorno volta ligado se estava
  const quer = useRef(false);

  useEffect(() => {
    if (!controle) return;
    setEstado(controle.estado());
    const sair = controle.assinar(setEstado);
    if (quer.current) void controle.ligar(true);
    return sair;
  }, [controle]);

  if (!temGoogle || !controle) return null;
  const geo = controle.geo;
  const alternar = () => {
    quer.current = estado.estado !== "ligado";
    void controle.ligar(quer.current);
  };

  return (
    <>
      <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
        <div className="flex gap-1.5">
          <Button
            variant={estado.estado === "ligado" ? "default" : "outline"}
            size="sm"
            className="font-semibold"
            disabled={estado.estado === "carregando"}
            onClick={alternar}
            title="O 3D do Google em volta do projeto: só para ver, fica fora do Baixar"
          >
            <Globe /> {estado.estado === "carregando" ? "Carregando…" : "Entorno real"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="font-semibold"
            onClick={() => setStreetView(true)}
          >
            <Eye /> Street View
          </Button>
        </div>
        {estado.estado === "ligado" && (
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-md bg-card/95 p-0.5">
              {VISTAS.map((v) => (
                <button
                  key={v.k}
                  type="button"
                  onClick={() => controle.vista(v.k)}
                  className="rounded px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted"
                >
                  {v.nome}
                </button>
              ))}
            </div>
            {mostrarDica && (
              <span className="hidden md:inline rounded-md bg-card/95 px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">
                clique duplo voa até o ponto · a roda aproxima onde está o mouse
              </span>
            )}
          </div>
        )}
        {(estado.estado === "carregando" || (estado.estado === "ligado" && estado.baixando)) && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 rounded-md bg-card/95 px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground"
          >
            <Loader2 className="size-3.5 animate-spin" /> Carregando o 3D do Google…
            {estado.estado === "ligado" && (
              <span className="font-normal">os detalhes chegam aos poucos</span>
            )}
          </div>
        )}
        {estado.estado === "erro" && (
          <div className="rounded-md bg-card/95 px-2.5 py-1.5 text-[11px] font-semibold text-destructive max-w-[280px]">
            Entorno real não abriu: {estado.erro}
          </div>
        )}
      </div>
      {estado.estado === "ligado" && (
        <div
          className="absolute left-3 bottom-3 sm:bottom-12 pointer-events-none text-[11px] font-semibold text-white"
          style={{ textShadow: "0 0 3px rgba(0,0,0,.9)" }}
        >
          {estado.creditos} · {geo.fonte}
        </div>
      )}
      {streetView && (
        <div className="absolute inset-3 z-20 rounded-xl overflow-hidden bg-black shadow-2xl">
          <iframe
            title="Street View da frente do lote"
            src={urlStreetView(geo, chaveGoogle()!)}
            className="absolute inset-0 size-full border-0"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <Button
            variant="secondary"
            size="sm"
            className="absolute right-3 top-3 font-semibold"
            onClick={() => setStreetView(false)}
          >
            <X /> Fechar
          </Button>
        </div>
      )}
    </>
  );
}
