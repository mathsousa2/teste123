import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { PROJETOS } from "@/lib/projetos/lista";
import { TrilhoM4, TopoCelularM4 } from "@/components/marca/TrilhoM4";
import "@/components/marca/hub.css";

/**
 * /projetos — a lista dos estudos 3D, por terreno (11/11/2026). Só para quem
 * entrou: cada projeto continua com o próprio link público (convidado), mas a
 * lista de todos não é pública.
 */
export const Route = createFileRoute("/projetos/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Projetos — M4 Gestão Fitness" }] }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: ProjetosPagina,
});

function ProjetosPagina() {
  return (
    <div className="m4h m4-marca m4-tema m4-projeto">
      <TrilhoM4 ativo="ferramentas" />
      <div className="m4h-corpo">
        <header className="m4h-topo">
          <div className="m4h-miolo">
            <TopoCelularM4 ativo="ferramentas" />
            <h1>Projetos</h1>
            <p>Estudos 3D dos terrenos, com a versão principal de cada um em destaque.</p>
          </div>
        </header>
        <main className="m4h-miolo" style={{ width: "100%" }}>
          <section className="m4h-secao" aria-label="Terrenos">
            <ul className="m4p-terrenos">
              {PROJETOS.map((t) => {
                const [principal, ...outras] = t.versoes;
                return (
                  <li key={t.terreno} className="m4p-terreno">
                    <a className="m4p-principal" href={principal.caminho}>
                      <img src="/icons/projetos.svg" alt="" aria-hidden="true" />
                      <span>
                        <strong>{t.terreno}</strong>
                        <span>Abrir o estudo 3D</span>
                      </span>
                    </a>
                    {outras.length > 0 && (
                      <div className="m4p-versoes">
                        <span>Outras versões</span>
                        <ul>
                          {outras.map((v) => (
                            <li key={v.caminho}>
                              <a href={v.caminho}>{v.nome}</a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </main>
      </div>
    </div>
  );
}
