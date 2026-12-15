import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { MODULES } from "@/lib/modules/registry";
import { ColaboradoresEquipe } from "@/components/equipe/ColaboradoresEquipe";

/**
 * M4 EQUIPE — primeira tela do módulo: Colaboradores (lista, convites e cadastro).
 *
 * Decisão do Gustavo (09/12/2026): «quem cadastra colaborador é o módulo Equipe».
 * Quem entra: quem administra o M4 ou quem tem «editar» em Equipe pelo cargo
 * (diretor, diretor de operações, gerente de unidade) — a conferência é no servidor,
 * em `cadastro.functions.ts`; aqui só a sessão.
 *
 * 14/12 (D-64): abre DENTRO da moldura própria do Equipe (barra lateral), como Cargos e Nova admissão —
 * «eu nao deveria entrar na tela que criamos depois de clicar no modulo equipe». Lista por vínculo
 * (`ColaboradoresEquipe`): matrícula, cargo, situação e avisos; acessos e convites de login seguem em Configurações.
 */
export const Route = createFileRoute("/equipe")({
  ssr: false,
  head: () => ({ meta: [{ title: `Colaboradores — ${MODULES.human.name}` }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  validateSearch: (s: Record<string, unknown>): { unidade?: string; so?: "m4" } => ({
    unidade: typeof s.unidade === "string" && s.unidade ? s.unidade : undefined,
    so: s.so === "m4" ? "m4" : undefined,
  }),
  component: Equipe,
});

function Equipe() {
  const { unidade } = Route.useSearch();
  return <ColaboradoresEquipe key={unidade ?? ""} unidadeInicial={unidade} />;
}
