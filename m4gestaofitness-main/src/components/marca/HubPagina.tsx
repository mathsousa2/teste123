import { redirect, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sessaoQueryOptions } from "@/lib/shared/sessaoQuery";
import { useMyProfile } from "@/components/app/useMyProfile";
import { hasAnyCareRole } from "@/lib/care/access.functions";
import { CARE_OPEN } from "@/lib/care/flags";
import { MODULE_LIST, type ModuleDef } from "@/lib/modules/registry";
import { MODULOS_PLANEJADOS, type ModuloPlanejado } from "@/lib/modules/planejados";
import { TrilhoM4, TopoCelularM4 } from "@/components/marca/TrilhoM4";
import { CeuHub } from "@/components/marca/CeuHub";
import { Antares } from "@/components/marca/Antares";
import { SeletorPainel } from "@/components/marca/SeletorPainel";
import { useServerFn } from "@tanstack/react-start";
import { listarMeusPaineis } from "@/lib/m4/paineis.functions";
import { MODULO_NO_ENDERECO, painelAtual, ultimoPainel } from "@/lib/m4/paineis";
import "@/components/marca/hub.css";

/** Quem pode abrir o hub; quem tem um módulo só vai direto para ele. Igual em /hub, /m4 e /<rede>/<unidade>. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function antesDoHub({ context }: { context: any }) {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    const { profile } = await context.queryClient.ensureQueryData(sessaoQueryOptions());
    if (!profile.onboarded) throw redirect({ to: "/onboarding" });
    if (profile.status !== "approved") throw redirect({ to: "/aguardando-aprovacao" });
    const isAdmin = profile.role === "admin";
    const isManager = profile.role === "manager";
    const hasFinance = profile.role !== null;
    const hasCare = await hasAnyCareRole().catch(() => false);
    if (isAdmin || isManager) return; // hub liberado
    if (hasFinance && hasCare) return; // multi-módulo
    // 1 módulo só
    if (hasCare && !hasFinance) throw redirect({ to: "/zelo" });
    if (hasFinance && !hasCare) {
      if (profile.role === "viewer" || profile.role === "socio_investidor") throw redirect({ to: "/contas/portal" });
      throw redirect({ to: "/contas/lancamentos" });
    }
    // fallback: sem módulos → care (mantém comportamento anterior)
    throw redirect({ to: "/zelo" });
  }

function greetingByHour(h: number) {
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/** O hub. `painel`: a chave do endereço (`/m4`, `/gavioes/aricanduva`) ou null em `/hub` (abre o último escolhido). */
export function HubPage({ painel = null }: { painel?: string | null }) {
  const navigate = useNavigate();
  const { data: profile } = useMyProfile();

  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  const { data: hasCare = false } = useQuery({
    queryKey: ["has-care-role"],
    queryFn: () => hasAnyCareRole().catch(() => false),
    staleTime: 60_000,
  });

  const now = new Date();
  const greeting = greetingByHour(now.getHours());
  const firstName = (profile?.display_name ?? "").split(" ")[0] || "";

  const isAdmin = profile?.role === "admin";
  const hasFinance = (profile?.role ?? null) !== null;
  const financeTo = profile?.role === "viewer" || profile?.role === "socio_investidor" ? "/contas/portal" : "/contas/lancamentos";


  // Painel aberto (10/12/2026): numa unidade, o módulo abre já nela — /gavioes/aricanduva/contas.
  const lerPaineis = useServerFn(listarMeusPaineis);
  const { data: paineis } = useQuery({ queryKey: ["m4", "meus-paineis"], queryFn: () => lerPaineis(), staleTime: 60_000, retry: false });
  const aberto = paineis ? painelAtual(paineis.paineis, painel, ultimoPainel()) : null;

  const openModule = (m: ModuleDef, to: string | null) => {
    if (m.status !== "active" || !to) return;
    const pedaco = MODULO_NO_ENDERECO[m.key];
    if (aberto && pedaco) navigate({ href: `/${aberto.chave}/${pedaco}` });
    else navigate({ to });
  };

  const visiveis = MODULE_LIST.filter((m) => {
    if (m.key === "care" && !CARE_OPEN && !isAdmin) return false;
    if (isAdmin) return true;
    if (m.key === "finance") return hasFinance;
    if (m.key === "care") return hasCare;
    return false;
  });
  const emUso = visiveis.filter((m) => m.status === "active");
  const emBreve = visiveis.filter((m) => m.status !== "active");
  // os planejados seguem a mesma regra dos módulos que ainda não abrem: só o
  // administrador vê o que vem aí
  const planejados = isAdmin ? MODULOS_PLANEJADOS : [];

  return (
    <div className="m4h m4h--cabe m4h--hub m4-marca m4-tema">
      <TrilhoM4 ativo="hub" titulo={email ?? undefined} />

      <div className="m4h-corpo m4h-corpo--painel">
        <header className="m4h-topo m4h-topo--recorte">
          <CeuHub />
          <div className="m4h-miolo">
            <TopoCelularM4 ativo="hub" />
            <h1>
              {greeting}
              {firstName ? (
                <>
                  , <span>{firstName}</span>
                </>
              ) : null}
            </h1>
            <SeletorPainel doEndereco={painel} />
          </div>
        </header>

        {/* «Painel solto» (09/12/2026): a área clara é um cartão arredondado
            nos quatro cantos, com a mesma faixa marinho dos três lados livres.
            A faixa Unidades / Competência / Fechamentos saiu em 08/12. */}
        <div className="m4h-base">
          <main className="m4h-miolo" style={{ width: "100%" }}>
            {/* «Em uso / Em breve» (09/12): o que já abre em cima; o resto
                embaixo. Um módulo sobe sozinho quando o status vira «active». */}
            <section className="m4h-secao" aria-labelledby="m4h-modulos">
              <h2 id="m4h-modulos">Módulos</h2>
              <div className="m4h-modulos m4h-modulos--uso">
                {emUso.map((m) => (
                  <ModuleCard key={m.key} m={m} to={m.key === "finance" ? financeTo : m.home} onOpen={openModule} />
                ))}
              </div>
            </section>
            {emBreve.length + planejados.length > 0 && (
              <section className="m4h-secao" aria-labelledby="m4h-em-breve">
                <h2 id="m4h-em-breve">Em breve</h2>
                <div className="m4h-modulos m4h-modulos--breve">
                  {emBreve.map((m) => (
                    <ModuleCard key={m.key} m={m} to={null} onOpen={openModule} />
                  ))}
                  {planejados.map((p) => (
                    <CartaoPlanejado key={p.key} p={p} />
                  ))}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
      <Antares saudacao={greeting} nome={firstName} centro />
    </div>
  );
}

function ModuleCard({
  m,
  to,
  onOpen,
}: {
  m: ModuleDef;
  to: string | null;
  onOpen: (m: ModuleDef, to: string | null) => void;
}) {
  const clickable = m.status === "active";
  // Brandbook: o que está em desenvolvimento aparece como em desenvolvimento —
  // e tudo está (24/11/2026). «active» só quer dizer que já dá para entrar.
  // «Futuro» saiu em 09/12: tudo que ainda não abre diz «Em breve».
  const statusLabel = m.status === "active" ? "Em desenvolvimento" : "Em breve";

  return (
    <button
      type="button"
      onClick={() => onOpen(m, to)}
      disabled={!clickable}
      className="m4h-modulo"
      style={{
        ["--cor" as string]: m.submarca.cor,
        ["--cor-escuro" as string]: m.submarca.corEscuro,
        ["--icone" as string]: `url("${m.submarca.icone}")`,
      }}
      title={clickable ? `Abrir ${m.submarca.nome}` : "Em breve"}
    >
      <span className="m4h-modulo-icone" aria-hidden="true" />
      <span>
        <h3>{m.submarca.nome}</h3>
        <p>{m.desc}</p>
      </span>
      <span className="m4h-modulo-pe">
        <span className={`m4h-estado m4h-estado--${m.status}`}>{statusLabel}</span>
        <span className="m4h-ia" title={`IA do ${m.submarca.nome}`}>
          {m.submarca.ia}
        </span>
      </span>
    </button>
  );
}

/** Cartão de um módulo que ainda não existe no sistema (planejados.ts). */
function CartaoPlanejado({ p }: { p: ModuloPlanejado }) {
  return (
    <button
      type="button"
      disabled
      className={`m4h-modulo${p.emCriacao ? " m4h-modulo--em-criacao" : ""}`}
      style={{
        ["--cor" as string]: p.cor,
        ["--cor-escuro" as string]: p.corEscuro,
        ["--icone" as string]: `url("${p.icone}")`,
      }}
      title="Em breve"
    >
      <span className="m4h-modulo-icone" aria-hidden="true" />
      <span>
        <h3>{p.nome}</h3>
        <p>{p.desc}</p>
      </span>
      <span className="m4h-modulo-pe">
        <span className="m4h-estado m4h-estado--soon">Em breve</span>
        <span className="m4h-ia" title={p.emCriacao ? "IA ainda em criação" : `IA do ${p.nome}`}>
          {p.ia}
        </span>
      </span>
    </button>
  );
}
