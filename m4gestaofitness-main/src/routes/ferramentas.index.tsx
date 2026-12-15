import { useState } from "react";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { TOOL_JORNADA, type ToolDef } from "@/lib/tools/registry";
import { TrilhoM4, TopoCelularM4 } from "@/components/marca/TrilhoM4";
import { CartaoFerramenta } from "@/components/marca/CartaoFerramenta";
import { ConstelacaoM4 } from "@/components/marca/ConstelacaoM4";
import "@/components/marca/ferramentas.css";

export const Route = createFileRoute("/ferramentas/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "M4 Ferramentas — prateleira" },
      {
        name: "description",
        content: "Ferramentas avulsas do M4: pátio de equipamentos e simulador de BTS.",
      },
      { property: "og:title", content: "M4 Ferramentas — prateleira" },
      {
        property: "og:description",
        content: "Ferramentas avulsas do M4: pátio de equipamentos e simulador de BTS.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: FerramentasPage,
});

/**
 * /ferramentas (09/12/2026, aprovado no mockup «Cartões + ficha»): as quatro
 * ferramentas na ordem em que se abre uma unidade, no painel solto do hub.
 * No computador, a ficha marinho embaixo mostra o passo apontado (mouse ou
 * foco) com a descrição completa; clicar no cartão continua abrindo a
 * ferramenta. No celular a ficha some e o cartão segue com «Ver detalhes».
 */
function FerramentasPage() {
  const [sel, setSel] = useState(0);
  return (
    <div className="m4h m4h--cabe m4-marca m4-tema m4f">
      <TrilhoM4 ativo="ferramentas" />
      <div className="m4h-corpo m4h-corpo--painel">
        <header className="m4h-topo m4h-topo--recorte">
          <ConstelacaoM4 className="m4h-constelacao" />
          <div className="m4h-miolo">
            <TopoCelularM4 ativo="ferramentas" />
            <h1>Ferramentas</h1>
            <p>Na ordem em que se abre uma unidade.</p>
          </div>
        </header>
        <div className="m4h-base">
          <main className="m4h-miolo" style={{ width: "100%" }}>
            <section className="m4h-secao m4f-secao" aria-labelledby="m4f-jornada">
              <h2 id="m4f-jornada">Do terreno à unidade montada</h2>
              <div className="m4h-ferramentas m4f-cartoes">
                {TOOL_JORNADA.map((t, i) => (
                  <CartaoFerramenta
                    key={t.key}
                    t={t}
                    passo={i + 1}
                    selecionado={sel === i}
                    onApontar={() => setSel(i)}
                  />
                ))}
              </div>
              <FichaFerramenta t={TOOL_JORNADA[sel]} passo={sel + 1} />
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}

function FichaFerramenta({ t, passo }: { t: ToolDef; passo: number }) {
  return (
    <div className="m4f-ficha" aria-live="polite">
      <ConstelacaoM4 className="m4f-const" cintilar />
      <div className="m4f-ficha-conteudo">
        {t.iconeImagem ? <img className="m4f-ficha-icone" src={t.iconeImagem} alt="" aria-hidden="true" /> : null}
        <div className="m4f-ficha-texto">
          <span className="m4f-ficha-passo">Passo {passo}</span>
          <h3>{t.name}</h3>
          <p>{t.desc}</p>
          {t.status === "active" ? (
            <Link to={t.path} className="m4f-ficha-abrir">
              Abrir {t.name}
              <ArrowRight aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
