import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { InviteAccept, Shell, type InviteInfo } from "@/components/app/InviteAccept";
import { supabase } from "@/integrations/supabase/client";
import { aceitarConviteLegal } from "@/lib/legal/acesso.functions";
import {
  estadoInicial, lerConviteDaUrl, resgatar, type EstadoResgate,
} from "@/lib/auth/conviteToken";
import { MODULES } from "@/lib/modules/registry";


// Fica DENTRO de /legal para que a janela do app instalado não jogue a pessoa
// para o navegador no meio do aceite.
export const Route = createFileRoute("/acordo/convite")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { c?: string; th?: string; t?: string } => ({
    c: typeof s.c === "string" ? s.c : undefined,
    th: typeof s.th === "string" ? s.th : undefined,
    t: typeof s.t === "string" ? s.t : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Seu convite — M4 Acordo" },
      { name: "description", content: "Aceite seu convite e crie seu acesso ao M4 Acordo." },
      { name: "apple-mobile-web-app-title", content: MODULES.legal.appleTitle },
      { name: "theme-color", content: MODULES.legal.themeColor },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/icons/legal.svg?v=2" }],
  }),
  component: LegalConvitePage,
});

const b = MODULES.legal.brand!;

function Recusa({ titulo, texto, motivo }: { titulo: string; texto: string; motivo?: string | null }) {
  return (
    <Shell moduleKey="legal">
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

function LegalConvitePage() {
  const search = useSearch({ from: "/acordo/convite" });
  const [leitura] = useState(() => lerConviteDaUrl(search));
  const [estado, setEstado] = useState<EstadoResgate>(() => estadoInicial(leitura));
  const [motivo, setMotivo] = useState<string | null>(null);
  const [recusadoPelaRpc, setRecusadoPelaRpc] = useState<string | null>(null);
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

    // O crachá do M4 Acordo nasce AQUI, e só aqui: na função de banco.
    const res = await aceitarConviteLegal();
    if (!res.ok) {
      // Recusou: a pessoa NÃO entra. Sem crachá, o módulo seria uma tela vazia.
      setRecusadoPelaRpc(res.motivo ?? "convite não encontrado");
      setEstado("resgatado");
      setInfo(null);
      return;
    }
    setInfo(res.info as InviteInfo);
    setEstado("resgatado");
  }

  if (estado === "invalido") {
    return (
      <Recusa
        titulo="Este link não está completo"
        texto="O endereço parece ter sido cortado no caminho. Peça um convite novo a quem administra o M4 Acordo."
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

  if (recusadoPelaRpc) {
    return (
      <Recusa
        titulo="Este convite não vale para este endereço"
        texto="Não há convite pendente do M4 Acordo para o e-mail desta conta. Peça à direção que envie um convite para o endereço que você usa."
        motivo={recusadoPelaRpc}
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
      <Shell moduleKey="legal">
        <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6, color: b.heading }}>Seu convite chegou</h1>
        <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 18, color: b.muted }}>
          Toque no botão abaixo para abrir seu acesso ao M4 Acordo. O convite só é usado quando
          você clica — por isso o link continua valendo depois de passar por e-mail ou WhatsApp.
        </p>
        <button
          onClick={entrarPeloLink}
          disabled={estado === "resgatando"}
          className="w-full py-2.5 rounded-md text-sm font-semibold disabled:opacity-60"
          style={{ background: b.accent, color: b.accentText }}
        >
          {estado === "resgatando" ? "Abrindo…" : "Entrar no M4 Acordo"}
        </button>
      </Shell>
    );
  }

  return (
    <InviteAccept
      moduleKey="legal"
      info={info}
      onEnter={async () => {
        // Navegação de DOCUMENTO, igual ao login e à criação de senha. A sessão e o
        // crachá acabaram de nascer neste clique; recarregar do zero é o que garante
        // que o `_authenticated` pergunte a sessão nova em vez de um cache montado
        // quando ainda não havia nenhuma.
        window.location.assign(MODULES.legal.home ?? "/acordo/contratos");
      }}
      onReset={async () => {
        const email = info?.email;
        if (!email) return;
        const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
        await sendPasswordReset({ data: { email, moduleKey: "legal" } });
      }}
    />
  );
}
