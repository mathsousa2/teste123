import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import {
  CAMPO_LABEL,
  FILTRO_VAZIO,
  alternar,
  opcoesDoFiltro,
  type FiltroCampo,
  type PatioFiltro,
} from "@/lib/tools/patioFiltro";
import type { CatalogEquip } from "@/lib/tools/patioCatalog";
import type { PatioItem } from "@/lib/tools/patio";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { ESPACO_CHIP } from "@/lib/marcas/logos";

const CAMPOS: FiltroCampo[] = ["setor", "marca", "marcaLinha", "grupo", "familia"];

/** Folha de filtros: quatro grupos de escolha múltipla, só com o que existe no pátio. */
export function FiltrosSheet({
  open,
  onOpenChange,
  itens,
  catalogo,
  filtro,
  onFiltro,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  itens: PatioItem[];
  catalogo: Map<string, CatalogEquip>;
  filtro: PatioFiltro;
  onFiltro: (f: PatioFiltro) => void;
}) {
  useLogosMarcas();
  const opcoes = opcoesDoFiltro(itens, catalogo);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="m4-marca m4-tema max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Filtros</SheetTitle>
          <SheetDescription>
            Dentro de um grupo as escolhas somam; entre grupos elas se cruzam.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-5">
          {CAMPOS.map((campo) => {
            const lista = opcoes[campo];
            if (lista.length === 0) return null;
            return (
              <section key={campo}>
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">
                  {CAMPO_LABEL[campo]}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {lista.map((o) => {
                    const ativo = (filtro[campo] ?? []).includes(o.valor);
                    // só no grupo «Marca» o botão mostra o logo no lugar do nome
                    const logo = campo === "marca" && temLogo(o.valor);
                    return (
                      <button
                        key={o.valor}
                        type="button"
                        onClick={() => onFiltro(alternar(filtro, campo, o.valor))}
                        aria-pressed={ativo}
                        title={logo ? o.rotulo : undefined}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                          logo
                            ? ativo
                              ? "border-primary ring-1 ring-primary bg-card text-foreground"
                              : "border-border bg-card text-muted-foreground hover:text-foreground"
                            : ativo
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {ativo && <Check className={`size-3.5 ${logo ? "text-primary" : ""}`} />}
                        {logo ? <LogoMarca marca={o.valor} espaco={ESPACO_CHIP} /> : o.rotulo}
                        <span className="opacity-70 tabular-nums">{o.qtd}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => onFiltro(FILTRO_VAZIO)}>
            Limpar
          </Button>
          <Button className="flex-1" onClick={() => onOpenChange(false)}>
            Ver resultado
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
