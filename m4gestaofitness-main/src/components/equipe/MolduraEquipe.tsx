/**
 * Moldura do M4 Equipe — desde 14/12/2026 usa a moldura comum dos módulos (MolduraModulo, design-m4 v2):
 * saudação com o cliente na frase, céu da Auriga, marca grande, menu na linha do painel, painel fixo que
 * rola, expandir e o botão da Auriga. A interface (aba, clientes, empresaId, onCliente, fixo) não mudou.
 */
import { useEffect, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { usePainelLembrado } from "@/components/marca/usePainelLembrado";
import type { ClienteEquipe } from "@/lib/equipe/cargos";
import { MolduraModulo, SeletorNaFrase, type CoresModulo } from "@/components/marca/moldura/MolduraModulo";
import { AURIGA } from "@/components/marca/moldura/CeuModulo";
import "./equipe.css";

type Aba = "colaboradores" | "admissao" | "existente" | "importar" | "esocial" | "cargos";

const Icone = {
  colaboradores: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1" /><circle cx="9.5" cy="7" r="3.5" /><path d="M21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8" />
    </svg>
  ),
  admissao: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="7" r="3.5" /><path d="M3 20v-1a5 5 0 0 1 5-5h2M18 13v7M14.5 16.5h7" />
    </svg>
  ),
  existente: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="7" r="3.5" /><path d="M3 20v-1a5 5 0 0 1 5-5h2M14.5 17l2 2 4.5-4.5" />
    </svg>
  ),
  importar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M12 18v-6M9 15l3 3 3-3" />
    </svg>
  ),
  esocial: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 21V9l8-6 8 6v12" /><path d="M9 21v-6h6v6M8.5 12.5l2.5 2.5 4.5-4.5" />
    </svg>
  ),
  cargos: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
    </svg>
  ),
};

/** Cores do Equipe (D-67): base roxa do módulo; sustentam preto, branco, off-white e grafite. */
const CORES: CoresModulo = {
  fundo: "#30265e",
  acento: "#5d51b7",
  painel: "#f1eff8",
  claro: "#e9e6f7",
  tenue: "#b9b0ee",
  estrela: "#f1edff",
};

const FRASE: Record<Aba, string> = {
  colaboradores: "Colaboradores de",
  admissao: "Nova admissão em",
  existente: "Já registrados em",
  importar: "Importar planilha para",
  esocial: "Envios ao eSocial de",
  cargos: "Cargos de",
};

export function MolduraEquipe({
  aba,
  clientes,
  empresaId,
  onCliente,
  fixo,
  children,
}: {
  aba: Aba;
  clientes?: ClienteEquipe[];
  empresaId?: string | null;
  onCliente?: (id: string) => void;
  /** Painel do tamanho da tela; quem rola é o conteúdo de dentro (Nova admissão com crachá, D-71). */
  fixo?: boolean;
  children: ReactNode;
}) {
  const opcoes = (clientes ?? []).map((c) => ({ id: c.id, nome: c.nome }));
  // A unidade vem do hub (15/12): em Colaboradores sem `?unidade=`, entra na unidade do painel em vez de abrir
  // o cliente inteiro com «Todas as unidades». Painel da M4 → só a M4 (`?so=m4`), como o hub já faz.
  const pathname = useRouterState({ select: (st) => st.location.pathname });
  const busca = useRouterState({ select: (st) => st.location.search as Record<string, unknown> });
  const navigate = useNavigate();
  const painel = usePainelLembrado();
  const naUnidade = typeof busca.unidade === "string" && !!busca.unidade;
  const doPainel: Record<string, string> | undefined = !painel
    ? undefined
    : painel.empresaId === "m4"
      ? { so: "m4" }
      : painel.unidadeId
        ? { unidade: painel.unidadeId }
        : undefined;
  const semUnidade = pathname === "/equipe" && !naUnidade && busca.so !== "m4";
  useEffect(() => {
    if (semUnidade && doPainel) navigate({ to: "/equipe", search: doPainel as never, replace: true });
  }, [semUnidade, doPainel?.unidade, doPainel?.so, navigate]); // eslint-disable-line react-hooks/exhaustive-deps
  const buscaDoMenu = naUnidade ? { unidade: busca.unidade as string } : busca.so === "m4" ? { so: "m4" } : doPainel;
  return (
    <MolduraModulo
      cores={CORES}
      marca={{ nome: "M4 Equipe", area: "Recursos humanos", simbolo: "/marca/modulos/human.svg" }}
      ia={{ nome: "Auriga", descricao: "é a IA do M4 Equipe. Ainda está em construção.", constelacao: AURIGA, simbolo: "/marca/ias/auriga.svg" }}
      ceu={{ semente: 4021, jeito: "aglomerados" }}
      frase={FRASE[aba]}
      seletor={opcoes.length ? <SeletorNaFrase valor={empresaId} opcoes={opcoes} onTrocar={onCliente} rotulo="Cliente" /> : null}
      rotuloMenu="M4 Equipe"
      painelFixo={fixo}
      menu={[
        { chave: "colaboradores", rotulo: "Colaboradores", para: "/equipe", busca: buscaDoMenu, icone: Icone.colaboradores, ativo: aba === "colaboradores" },
        { chave: "admissao", rotulo: "Nova admissão", para: "/equipe/admissao", icone: Icone.admissao, ativo: aba === "admissao" },
        { chave: "existente", rotulo: "Já registrados", para: "/equipe/quem-ja-trabalha", icone: Icone.existente, ativo: aba === "existente" },
        { chave: "importar", rotulo: "Importar planilha", para: "/equipe/importar", icone: Icone.importar, ativo: aba === "importar" },
        { chave: "esocial", rotulo: "Envios ao eSocial", para: "/equipe/esocial", icone: Icone.esocial, ativo: aba === "esocial" },
        { chave: "cargos", rotulo: "Cargos", para: "/equipe/cargos", icone: Icone.cargos, ativo: aba === "cargos" },
      ]}
    >
      <div className="eq eq--na-moldura">{children}</div>
    </MolduraModulo>
  );
}
