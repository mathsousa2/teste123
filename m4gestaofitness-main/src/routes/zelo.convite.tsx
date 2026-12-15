import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { InviteAccept, Shell, type InviteInfo } from "@/components/app/InviteAccept";
import { supabase } from "@/integrations/supabase/client";
import { acceptCareInvites } from "@/lib/care/access.functions";
import { getCareConviteInfo } from "@/lib/care/invite.functions";
import {
  estadoInicial, lerConviteDaUrl, resgatar, type EstadoResgate,
} from "@/lib/auth/conviteToken";
import { MODULES } from "@/lib/modules/registry";

// Fica DENTRO de /care para que a janela do app instalado não jogue a pessoa
// para o navegador no meio do aceite.
export const Route = createFileRoute("/zelo/convite")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { c?: string; th?: string; t?: string } => ({
    c: typeof s.c === "string" ? s.c : undefined,
    th: typeof s.th === "string" ? s.th : undefined,
    t: typeof s.t === "string" ? s.t : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Seu convite — M4 Zelo" },
      { name: "description", content: "Aceite seu convite e crie seu acesso ao M4 Zelo." },
      { name: "apple-mobile-web-app-title", content: MODULES.care.appleTitle },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/icons/care.svg?v=2" }],
  }),
  component: CareConvitePage,
});

const b = MODULES.care.brand!;

function Recusa({ titulo, texto, motivo }: { titulo: string; texto: string; motivo?: string | null }) {
  return (
    <Shell moduleKey="care">
      <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6, color: b.heading }}>{titulo}</h1>
      <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 14, color: b.muted }}>{texto}</p>
      {motivo ? (
        <p style={{ fontSize: 11, lineHeight: 1.4, color: b.muted, opacity: 0.7, wordBreak: "break-word" }}>
          Motivo técnico: {motivo}
        </p>
      ) : null}
    </Shell>
  );
}

function CareConvitePage() {
  const search = useSearch({ from: "/zelo/convite" });
  const [leitura] = useState(() => lerConviteDaUrl(search));
  const [estado, setEstado] = useState<EstadoResgate>(() => estadoInicial(leitura));
  const [motivo, setMotivo] = useState<string | null>(null);
  const [semConvite, setSemConvite] = useState(false);
  const [info, setInfo] = useState<InviteInfo | null | undefined>(undefined);

  // A PÁGINA NÃO FAZ NADA AO CARREGAR: robô que abrir não gasta o convite.
  async function entrarPeloLink() {
    if (leitura.estado !== "ok") return;
    setEstado("resgatando");
    // ESTE clique é o que consome o convite.
    const r = await resgatar(leitura.token, (args) => supabase.auth.verifyOtp(args));
    if (!r.ok) {
      setMotivo(r.motivo);
      setEstado("morto");
      return;
    }
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignora */ }

    // O crachá do M4 Zelo nasce AQUI, e só aqui: na função de banco
    // `care_accept_invites_for_user`, chamada por `acceptCareInvites`.
    const res = await acceptCareInvites();
    if (!res || res.accepted === 0) {
      setSemConvite(true);
      setEstado("resgatado");
      setInfo(null);
      return;
    }

    const dados = await getCareConviteInfo().catch(() => null);
    if (dados && dados.valid) {
      setInfo({
        email: dados.email,
        display_name: dados.display_name,
        inviter_name: dados.inviter_name,
        roleLabel: dados.roleLabel,
        chips: dados.isGG ? ["Todas as unidades"] : dados.unit_names,
      });
    } else {
      setInfo({ email: "", display_name: "", inviter_name: null, roleLabel: "", chips: [] });
    }
    setEstado("resgatado");
  }

  if (estado === "invalido") {
    return (
      <Recusa
        titulo="Este link não está completo"
        texto="O endereço parece ter sido cortado no caminho. Peça um convite novo a quem administra o M4 Zelo."
        motivo={leitura.estado === "invalido" ? leitura.motivo : null}
      />
    );
  }

  if (estado === "morto") {
    return (
      <Recusa
        titulo="Este link não vale mais"
        texto="Cada convite vale uma vez e é substituído sempre que um novo é gerado. Peça um convite novo."
        motivo={motivo}
      />
    );
  }

  if (semConvite) {
    return (
      <Recusa
        titulo="Não há convite pendente para este e-mail"
        texto="Talvez este convite já tenha sido aceito antes — nesse caso é só entrar normalmente pelo M4 Zelo. Se não for o caso, peça um convite novo para o endereço que você usa."
      />
    );
  }

  if (estado === "sem_token") {
    return (
      <Recusa
        titulo="Nada para aceitar aqui"
        texto="Esta página só funciona pelo link do convite que chega por e-mail."
      />
    );
  }

  if (estado === "aguardando_clique" || estado === "resgatando") {
    return (
      <Shell moduleKey="care">
        <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6, color: b.heading }}>Seu convite chegou</h1>
        <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 18, color: b.muted }}>
          Toque no botão abaixo para abrir seu acesso ao M4 Zelo. O convite só é usado quando
          você clica — por isso o link continua valendo depois de passar por e-mail ou WhatsApp.
        </p>
        <button
          onClick={entrarPeloLink}
          disabled={estado === "resgatando"}
          className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60"
          style={{ background: b.accent, color: b.accentText }}
        >
          {estado === "resgatando" ? "Abrindo…" : "Entrar no M4 Zelo"}
        </button>
      </Shell>
    );
  }

  return (
    <InviteAccept
      moduleKey="care"
      info={info}
      onEnter={async () => {
        // Navegação de DOCUMENTO, igual ao login e à criação de senha: a sessão e
        // o crachá acabaram de nascer neste clique.
        window.location.assign(MODULES.care.home ?? "/zelo");
      }}
      onReset={async () => {
        const email = info?.email;
        if (!email) return;
        const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
        await sendPasswordReset({ data: { email, moduleKey: "care" } });
      }}
    />
  );
}
