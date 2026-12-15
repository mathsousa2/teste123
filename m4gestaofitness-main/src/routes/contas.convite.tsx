import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { InviteAccept, Shell, type InviteInfo } from "@/components/app/InviteAccept";
import { getFinanceConviteInfo } from "@/lib/finance/convite.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  estadoInicial, lerConviteDaUrl, resgatar, type EstadoResgate,
} from "@/lib/auth/conviteToken";
import { MODULES } from "@/lib/modules/registry";

// Fica DENTRO de /finance para que a janela do app instalado não jogue a
// pessoa para o navegador no meio do aceite.
export const Route = createFileRoute("/contas/convite")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { c?: string; th?: string; t?: string } => ({
    c: typeof s.c === "string" ? s.c : undefined,
    th: typeof s.th === "string" ? s.th : undefined,
    t: typeof s.t === "string" ? s.t : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Seu convite — M4 Contas" },
      { name: "description", content: "Aceite seu convite e crie seu acesso ao M4 Contas." },
      { name: "apple-mobile-web-app-title", content: "M4 Contas" },
      { name: "theme-color", content: MODULES.finance.themeColor },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/icons/finance.svg?v=2" }],
  }),
  component: FinanceConvitePage,
});

/** Tela de recusa com o motivo técnico à mostra — precisa ser diagnosticável. */
function Recusa({ titulo, texto, motivo }: { titulo: string; texto: string; motivo?: string | null }) {
  return (
    <Shell moduleKey="finance">
      <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6 }}>{titulo}</h1>
      <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 14, opacity: 0.75 }}>{texto}</p>
      {motivo ? (
        <p style={{ fontSize: 11, lineHeight: 1.4, opacity: 0.45, wordBreak: "break-word" }}>
          Motivo técnico: {motivo}
        </p>
      ) : null}
      <a
        href="/contas/login"
        className="mt-4 inline-block w-full text-center py-2.5 rounded-md text-sm font-semibold"
        style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
      >
        Ir para o login
      </a>
    </Shell>
  );
}

function FinanceConvitePage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/contas/convite" });
  const [leitura] = useState(() => lerConviteDaUrl(search));
  const [estado, setEstado] = useState<EstadoResgate>(() => estadoInicial(leitura));
  const [motivo, setMotivo] = useState<string | null>(null);

  // A PÁGINA NÃO FAZ NADA AO CARREGAR. Nenhuma verificação, nenhuma sessão,
  // nenhuma chamada ao Supabase com o token. Robô que abrir não gasta nada.
  const pronto = estado === "sem_token" || estado === "resgatado";

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["finance-convite", estado],
    // Sem sessão (link expirado/já usado) a chamada falha — a tela trata.
    queryFn: () => getFinanceConviteInfo(),
    enabled: pronto,
    retry: false,
    staleTime: 60_000,
  });

  async function entrarPeloLink() {
    if (leitura.estado !== "ok") return;
    setEstado("resgatando");
    // ESTE clique é o que consome o convite.
    const r = await resgatar(leitura.token, (args) => supabase.auth.verifyOtp(args));
    if (!r.ok) {
      console.error("[convite] verifyOtp recusou o token:", r.motivo);
      setMotivo(r.motivo);
      setEstado("morto");
      return;
    }
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch { /* ignora */ }
    setEstado("resgatado");
  }

  // 1) Link malformado/truncado: nunca chutamos o tipo.
  if (estado === "invalido") {
    return (
      <Recusa
        titulo="Este link de convite está incompleto"
        texto="O endereço parece ter sido cortado no caminho (WhatsApp e e-mail às vezes cortam links longos). Peça um convite novo a quem administra o M4 Contas."
        motivo={leitura.estado === "invalido" ? leitura.motivo : null}
      />
    );
  }

  // 2) Token recusado pelo Supabase — tela PRÓPRIA, com o motivo real.
  if (estado === "morto") {
    return (
      <Recusa
        titulo="Este link não vale mais"
        texto="Cada convite vale uma vez e é substituído sempre que um novo é gerado. Peça um convite novo — ou entre pelo login, se você já tem senha."
        motivo={motivo}
      />
    );
  }

  if (estado === "aguardando_clique" || estado === "resgatando") {
    return (
      <Shell moduleKey="finance">
        <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6 }}>Seu convite chegou</h1>
        <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 18, opacity: 0.75 }}>
          Toque no botão abaixo para abrir seu acesso ao M4 Contas. O convite só é usado
          quando você clica — por isso o link continua valendo mesmo depois de passar por
          e-mail ou WhatsApp.
        </p>
        <button
          onClick={entrarPeloLink}
          disabled={estado === "resgatando"}
          className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60"
          style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
        >
          {estado === "resgatando" ? "Abrindo…" : "Entrar no M4 Contas"}
        </button>
      </Shell>
    );
  }

  // 3) Token aceito, mas os dados do convite não vieram: OUTRA falha, OUTRA tela.
  if (!isLoading && (isError || !data || !data.valid)) {
    return (
      <Recusa
        titulo="Não conseguimos carregar seu convite"
        texto="Seu acesso pode estar válido — foi a consulta dos dados do convite que falhou. Tente novamente em instantes ou entre pelo login."
        motivo={
          isError
            ? (error instanceof Error ? error.message : "falha na consulta")
            : "convite não encontrado para esta sessão"
        }
      />
    );
  }

  const info: InviteInfo | null | undefined =
    isLoading || !data
      ? undefined
      : {
          email: data.email,
          display_name: data.display_name,
          inviter_name: data.inviter_name,
          roleLabel: data.roleLabel,
          chips: data.unit_names.length ? data.unit_names : ["Todas as unidades"],
        };

  return (
    <InviteAccept
      moduleKey="finance"
      info={info}
      onEnter={async () => {
        // Navegação de DOCUMENTO: a sessão nasceu neste clique, e recarregar do zero é
        // o que garante que o `_authenticated` pergunte a sessão nova em vez de um
        // cache montado quando ainda não havia nenhuma.
        window.location.assign(MODULES.finance.home ?? "/contas/lancamentos");
      }}
      onReset={async () => {
        const email = data?.email;
        if (!email) {
          navigate({ to: "/contas/login" });
          return;
        }
        const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
        await sendPasswordReset({ data: { email, moduleKey: "finance" } });
      }}
    />
  );
}
