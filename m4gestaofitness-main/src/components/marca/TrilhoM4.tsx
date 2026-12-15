import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Home, LayoutGrid, LogOut, Menu, Settings, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import { useMyProfile } from "@/components/app/useMyProfile";
import { SinoM4 } from "./SinoM4";
import { SimboloM4 } from "./MarcaM4";
import { BotaoTema, SeletorAparencia, useAplicarAparencia } from "./Aparencia";
import "./area.css";

/**
 * O trilho da área do M4 — UM só, para hub, ferramentas, configurações e meu
 * perfil. Até 11/11 ele estava copiado em três arquivos (hub.tsx,
 * configuracoes.tsx, conta.tsx), cada um com os literais `#141b17`/`#0a0a0a`.
 *
 * 09/12/2026: o ícone de perfil SAIU — Meu perfil mora dentro de
 * Configurações (a engrenagem). Até 06/09 os dois apontavam para `/conta`.
 */
export type AreaM4 = "hub" | "ferramentas" | "configuracoes" | "conta";

export function useSairDoM4() {
  const qc = useQueryClient();
  return async () => {
    invalidarIdentidade(qc);
    await supabase.auth.signOut();
    window.location.href = "/auth";
  };
}

export function TrilhoM4({ ativo, titulo }: { ativo?: AreaM4; titulo?: string }) {
  useAplicarAparencia();
  const sair = useSairDoM4();
  const cls = (a: AreaM4) => `m4a-icone${ativo === a ? " m4a-icone--ativo" : ""}`;
  return (
    <aside className="m4a-trilho">
      <div className="m4a-trilho-grupo">
        <SimboloM4 className="m4a-simbolo" m="var(--creme)" quatro="var(--verde)" />
        <nav className="m4a-trilho-grupo" aria-label="Navegação do M4">
          <Link to="/hub" className={cls("hub")} aria-label="Hub" title="Hub">
            <Home />
          </Link>
          <Link
            to="/ferramentas"
            className={cls("ferramentas")}
            aria-label="Ferramentas"
            title="Ferramentas"
          >
            <LayoutGrid />
          </Link>
        </nav>
      </div>
      <div className="m4a-trilho-grupo">
        <SinoM4 />
        <BotaoTema className="m4a-icone" />
        <Link
          to="/configuracoes"
          className={cls("configuracoes")}
          aria-label="Configurações"
          title={titulo ? `Configurações · ${titulo}` : "Configurações"}
        >
          <Settings />
        </Link>
        <button onClick={sair} className="m4a-icone" title="Sair" aria-label="Sair">
          <LogOut />
        </button>
      </div>
    </aside>
  );
}

/**
 * No celular o trilho some (< 640 px). Este topo traz a marca (volta ao hub) e
 * o botão Menu, que abre uma gaveta com O MESMO conteúdo do trilho, com nome
 * escrito: Hub, Ferramentas, Aparência, Configurações, Meu perfil e Sair.
 *
 * Até 08/12/2026 o topo de celular só tinha tema, perfil e sair: Ferramentas e
 * Configurações só abriam digitando o endereço (Gustavo, 08/12). Item novo no
 * trilho entra aqui também.
 */
export function TopoCelularM4({ ativo }: { ativo?: AreaM4 }) {
  const sair = useSairDoM4();
  const { data: profile } = useMyProfile();
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const gavetaRef = useRef<HTMLElement>(null);

  const fechar = () => {
    setAberto(false);
    requestAnimationFrame(() => botaoRef.current?.focus());
  };

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
    };
    document.addEventListener("keydown", tecla);
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // foco no item da tela atual (ou no primeiro item), não no X do cabeçalho
    requestAnimationFrame(() => {
      const g = gavetaRef.current;
      (g?.querySelector<HTMLElement>("[aria-current='page']") ??
        g?.querySelector<HTMLElement>(".m4a-gaveta-item"))?.focus();
    });
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = rolagem;
    };
  }, [aberto]);

  const item = (a: AreaM4, to: string, rotulo: string, Icone: typeof Home) => (
    <Link
      to={to}
      className={`m4a-gaveta-item${ativo === a ? " m4a-gaveta-item--ativo" : ""}`}
      aria-current={ativo === a ? "page" : undefined}
      onClick={() => setAberto(false)}
    >
      <Icone aria-hidden="true" />
      {rotulo}
    </Link>
  );

  const nome = (profile?.display_name ?? "").trim();

  return (
    <div className="m4a-topo-celular">
      <Link to="/hub" className="m4a-topo-celular-marca" aria-label="Hub do M4">
        <SimboloM4 m="var(--creme)" quatro="var(--verde)" titulo="" />
        M4 Gestão Fitness
      </Link>
      <SinoM4 variante="celular" />
      <button
        ref={botaoRef}
        type="button"
        className="m4a-icone m4a-menu"
        onClick={() => setAberto(true)}
        aria-label="Abrir menu"
        aria-expanded={aberto}
        aria-haspopup="dialog"
      >
        <Menu />
      </button>

      {aberto &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="m4-marca m4-tema m4a-gaveta-raiz">
            <div className="m4a-gaveta-veu" onClick={fechar} />
            <nav
              ref={gavetaRef}
              className="m4a-gaveta"
              role="dialog"
              aria-modal="true"
              aria-label="Menu do M4"
            >
              <div className="m4a-gaveta-cabeca">
                <SimboloM4 m="var(--creme)" quatro="var(--verde)" titulo="" />
                <strong>{nome || "M4 Gestão Fitness"}</strong>
                <button type="button" className="m4a-icone" onClick={fechar} aria-label="Fechar menu">
                  <X />
                </button>
              </div>
              {item("hub", "/hub", "Hub", Home)}
              {item("ferramentas", "/ferramentas", "Ferramentas", LayoutGrid)}
              <span className="m4a-gaveta-rotulo">Aparência</span>
              <SeletorAparencia className="m4a-gaveta-aparencia" />
              <span className="m4a-gaveta-rotulo">Conta</span>
              {item("configuracoes", "/configuracoes", "Configurações", Settings)}
              <div className="m4a-gaveta-fim">
                <button type="button" className="m4a-gaveta-item" onClick={sair}>
                  <LogOut aria-hidden="true" />
                  Sair
                </button>
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </div>
  );
}
