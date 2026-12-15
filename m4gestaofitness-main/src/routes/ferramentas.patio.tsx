import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/ferramentas/patio")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Pátio de Equipamentos — M4 Ferramentas" },
      {
        name: "description",
        content:
          "Ferramenta do M4 para montar a lista de máquinas de um projeto de academia nova.",
      },
      { property: "og:title", content: "Pátio de Equipamentos — M4 Ferramentas" },
      {
        property: "og:description",
        content:
          "Ferramenta do M4 para montar a lista de máquinas de um projeto de academia nova.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  // se algum dia uma rota filha demorar para carregar, mostra sinal de vida em
  // vez de deixar a tela anterior no ar com a URL já trocada
  pendingMs: 200,
  pendingComponent: () => (
    <div className="m4-marca m4-tema min-h-screen bg-background text-foreground flex items-center justify-center">
      <span className="text-sm text-muted-foreground">Abrindo…</span>
    </div>
  ),
  component: PatioLayout,
});

function PatioLayout() {
  return <Outlet />;
}
