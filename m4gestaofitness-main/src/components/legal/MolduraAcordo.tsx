/**
 * Moldura do M4 Acordo (design-m4 v2, aprovada em 14/12/2026 — Figma «Telas · Aprovadas», G3):
 * a moldura comum dos módulos com as cores do Acordo, o céu e o botão da Libra, e a unidade escolhida
 * na frase da saudação («Contratos e documentos de Rio das Pedras ⌄»). A unidade é a mesma `?unidade=`
 * que a tela de contratos já usa; as unidades são as do CRACHÁ (`legal_minhas_unidades`), nunca o
 * `listUnits` do Finance — «sem contrato» e «sem acesso» não são a mesma coisa.
 */
import { useEffect, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listContratos, minhasUnidadesLegal } from "@/lib/legal/contratos.functions";
import { MolduraModulo, SeletorNaFrase, type CoresModulo } from "@/components/marca/moldura/MolduraModulo";
import { LIBRA } from "@/components/marca/moldura/CeuModulo";
import { usePainelLembrado } from "@/components/marca/usePainelLembrado";

/** Cores do Acordo: base azul do módulo (registry: acento #2878C0, tinta #0B3A5E). */
const CORES: CoresModulo = {
  fundo: "#0b3a5e",
  acento: "#2878c0",
  painel: "#eef3f9",
  claro: "#dbe7f3",
  tenue: "#7eaed9",
  estrela: "#e3effb",
};

const traco = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Icone = {
  contratos: (
    <svg viewBox="0 0 24 24" {...traco} aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  ),
  apontamentos: (
    <svg viewBox="0 0 24 24" {...traco} aria-hidden="true">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" />
    </svg>
  ),
  usuarios: (
    <svg viewBox="0 0 24 24" {...traco} aria-hidden="true">
      <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1" /><circle cx="9.5" cy="7" r="3.5" /><path d="M21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8" />
    </svg>
  ),
};

export function MolduraAcordo({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const busca = useRouterState({ select: (s) => s.location.search as Record<string, unknown> });
  const navigate = useNavigate();
  // Na ficha não há `?unidade=`: a unidade vem do próprio contrato, pela mesma consulta (e chave) da lista de
  // contratos — quem chega pela lista já a tem em cache. Até ela responder, a frase fica sem unidade.
  const naFicha = pathname.startsWith("/acordo/contratos/");
  const contratoDaFicha = naFicha ? pathname.split("/")[3] ?? "" : "";
  const fetchContratos = useServerFn(listContratos);
  const qContratos = useQuery({ queryKey: ["legalContratos"], queryFn: () => fetchContratos(), staleTime: 10_000, enabled: naFicha });
  const unidadeDaFicha = naFicha ? qContratos.data?.find((c) => c.id === contratoDaFicha)?.unitId ?? "" : "";
  const unidade = typeof busca.unidade === "string" ? busca.unidade : unidadeDaFicha;
  const fetchUnidades = useServerFn(minhasUnidadesLegal);
  // Mesma chave da tela de contratos: uma consulta só, cacheada.
  const qUnidades = useQuery({ queryKey: ["legalMinhasUnidades"], queryFn: () => fetchUnidades(), staleTime: 60_000 });
  const opcoes = (qUnidades.data ?? []).map((u) => ({ id: u.id, nome: u.name }));

  // A unidade vem do hub (15/12): sem `?unidade=` na lista de contratos, entra na unidade do painel em vez de
  // mostrar a tela de escolher unidade. Painel da M4 (sem código) segue com a visão de todas.
  const painel = usePainelLembrado();
  const doPainel = painel?.codigo ?? "";
  const semUnidadeNaLista = pathname === "/acordo/contratos" && !(typeof busca.unidade === "string" && busca.unidade);
  useEffect(() => {
    if (semUnidadeNaLista && doPainel) navigate({ to: "/acordo/contratos", search: { unidade: doPainel }, replace: true });
  }, [semUnidadeNaLista, doPainel, navigate]);
  const unidadeDoMenu = unidade || doPainel;

  const frase = pathname.startsWith("/acordo/apontamentos")
    ? "Apontamentos de"
    : pathname.startsWith("/acordo/usuarios")
      ? "Acesso ao M4 Acordo em"
      : "Contratos e documentos de";

  // Enquanto não sabe as unidades, não afirma nenhuma: mostra só a frase.
  const seletor = !qUnidades.data ? null : naFicha && !unidade ? null : (
    <SeletorNaFrase
      valor={unidade}
      opcoes={opcoes}
      todas={doPainel ? undefined : "todas as unidades"}
      rotulo="Unidade"
      onTrocar={(id) => navigate({ to: "/acordo/contratos", search: id ? { unidade: id } : {} })}
    />
  );

  return (
    <MolduraModulo
      cores={CORES}
      marca={{ nome: "M4 Acordo", area: "Jurídico", simbolo: "/marca/modulos/legal.svg" }}
      ia={{ nome: "Libra", descricao: "é a IA do M4 Acordo. Ainda está em construção.", constelacao: LIBRA, simbolo: "/marca/ias/libra.svg" }}
      ceu={{ semente: 1777, jeito: "espalhada" }}
      frase={naFicha && !unidade ? "Contratos e documentos" : frase}
      seletor={seletor}
      rotuloMenu="M4 Acordo"
      menu={[
        { chave: "contratos", rotulo: "Contratos", para: "/acordo/contratos", busca: unidadeDoMenu ? { unidade: unidadeDoMenu } : undefined, icone: Icone.contratos, ativo: pathname.startsWith("/acordo/contratos") },
        { chave: "apontamentos", rotulo: "Apontamentos", para: "/acordo/apontamentos", icone: Icone.apontamentos, ativo: pathname.startsWith("/acordo/apontamentos") },
        { chave: "usuarios", rotulo: "Acesso", para: "/acordo/usuarios", icone: Icone.usuarios, ativo: pathname.startsWith("/acordo/usuarios") },
      ]}
    >
      <div className="mm-acordo">{children}</div>
    </MolduraModulo>
  );
}
