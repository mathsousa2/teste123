import { Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Building2, Check } from "lucide-react";
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { minhasUnidadesLegal } from "@/lib/legal/contratos.functions";
import { cn } from "@/lib/utils";

/**
 * A unidade do M4 Legal é um LUGAR NA ÁRVORE (`?unidade=` de
 * `/acordo/contratos`), não uma escolha de sessão. Por isso nada aqui toca o
 * `PeriodContext` do Finance — nem `period.unit`, nem `period.setUnit`.
 *
 * A lista vem sempre de `minhasUnidadesLegal()` (crachá), NUNCA do `listUnits`
 * do Finance: «sem contrato» e «sem acesso» não são a mesma coisa.
 */
const ARVORE = "/acordo/contratos";

function useUnidadeCorrente() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search }) as { unidade?: unknown };
  const fetchUnidades = useServerFn(minhasUnidadesLegal);
  const q = useQuery({
    queryKey: ["legalMinhasUnidades"],
    queryFn: () => fetchUnidades(),
    staleTime: 60_000,
  });

  const naArvore = pathname === ARVORE;
  const unidadeId = typeof search?.unidade === "string" && search.unidade ? search.unidade : null;
  const unidades = q.data;
  // ⚠️ Enquanto não respondeu (ou falhou), não afirme nada.
  const pronto = !!unidades;
  const encontrada = unidades?.find((u) => u.id === unidadeId) ?? null;

  return { naArvore, unidadeId, unidades, pronto, encontrada };
}

/** O texto ao lado da marca: «Todas as unidades» ou o nome da unidade. */
export function LegalUnidadeNaBarra() {
  const { naArvore, unidadeId, pronto, encontrada } = useUnidadeCorrente();
  if (!naArvore || !pronto) return null;
  // Unidade fora do crachá: a tela de contratos já avisa; a barra não repete.
  if (unidadeId && !encontrada) return null;
  const texto = unidadeId ? encontrada!.name : "Todas as unidades";
  return (
    <div className="min-w-0 border-l border-border pl-3 text-[11px] text-muted-foreground truncate">
      {texto}
    </div>
  );
}

/** A seção «Unidade» do menu do avatar, dentro do M4 Legal. */
export function LegalUnidadeNoMenu() {
  const { naArvore, unidadeId, unidades, pronto, encontrada } = useUnidadeCorrente();
  if (!pronto || unidades!.length === 0) return null;

  const lista = unidades!;
  const mostrarTodas = lista.length > 1;
  const valor = !naArvore ? null : unidadeId ? (encontrada?.name ?? null) : "Todas as unidades";
  const todasAtiva = naArvore && !unidadeId;

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="gap-2">
        <Building2 className="size-4" /> Unidade
        {valor && <span className="ml-auto pl-2 text-[11px] text-muted-foreground truncate">{valor}</span>}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-[200px]">
        {mostrarTodas && (
          <DropdownMenuItem asChild className="cursor-pointer">
            <Link to={ARVORE} className="flex items-center gap-2">
              <span className={cn("flex-1 truncate", todasAtiva && "font-semibold text-foreground")}>
                Todas as unidades
              </span>
              {todasAtiva && <Check className="text-primary size-4" />}
            </Link>
          </DropdownMenuItem>
        )}
        {lista.map((u) => {
          const ativa = naArvore && unidadeId === u.id;
          return (
            <DropdownMenuItem key={u.id} asChild className="cursor-pointer">
              <Link to={ARVORE} search={{ unidade: u.id }} className="flex items-center gap-2">
                <span className={cn("flex-1 truncate", ativa && "font-semibold text-foreground")}>{u.name}</span>
                {ativa && <Check className="text-primary size-4" />}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
