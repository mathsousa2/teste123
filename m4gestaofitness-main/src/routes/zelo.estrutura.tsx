import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { IconHomeCog } from "@tabler/icons-react";
import { getLocalUser } from "@/lib/care/localUser";
import { getCareAreas } from "@/lib/care/access.functions";
import { CarePhoneGate } from "@/components/care/CarePhoneGate";
import { hasBypassedPhoneGate } from "@/lib/care/phone";
import { PHONE_CODE_VERIFICATION_ENABLED } from "@/lib/care/phone-verification.functions";

import { useMyProfile } from "@/components/app/useMyProfile";
import { useCareIdentity } from "@/components/care/useCareIdentity";

import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

export const Route = createFileRoute("/zelo/estrutura")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "M4 Zelo — Estrutura" },
      { name: "apple-mobile-web-app-title", content: "M4 Zelo" },
      { name: "theme-color", content: MODULES.care.themeColor },
    ],
    links: [
    ],
  }),
  beforeLoad: async () => {
    const { data } = await getLocalUser();
    if (!data.user) throw redirect({ to: "/zelo/login", search: {} });
    const areas: string[] = await getCareAreas().catch(() => ["equipamentos"]);
    if (!areas.includes("estrutura")) throw redirect({ to: "/zelo/equipamentos" });
  },
  component: CareEstruturaComingSoon,
});

function CareEstruturaComingSoon() {
  const profile = useMyProfile();
  const identity = useCareIdentity();
  const needsPhone =
    !identity.loading &&
    identity.homeRole !== "none" &&
    !identity.viewAsActive &&
    !profile.isLoading &&
    !profile.isError &&
    !!profile.data &&
    !hasBypassedPhoneGate((profile.data as any).id) &&
    (!((profile.data as any).phone) ||
      (PHONE_CODE_VERIFICATION_ENABLED && !((profile.data as any).phone_verified_at)));

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {needsPhone && <CarePhoneGate />}
      <header className="border-b border-border bg-card pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="mx-auto max-w-3xl px-4 py-3 flex items-center gap-3">
          <ModuleIcon module={MODULES.care} size={32} />
          <div className="text-sm tracking-wide">
            <ModuleWordmark module={MODULES.care} className="font-display font-semibold" />
            <span className="text-muted-foreground"> · Estrutura</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <span
          className="inline-flex items-center justify-center rounded-2xl mb-6"
          style={{ width: 128, height: 128, background: "color-mix(in srgb, var(--primary) 14%, transparent)" }}
        >
          <IconHomeCog size={72} stroke={1.5} className="text-primary" />
        </span>
        <h1 className="text-2xl font-semibold text-foreground mb-2">Estrutura</h1>
        <p className="text-muted-foreground max-w-md">
          Em breve — prédio, elétrica, hidráulica e climatização.
        </p>
        <Link
          to="/zelo"
          className="mt-8 text-sm text-muted-foreground hover:text-primary transition underline-offset-4 hover:underline"
        >
          Voltar
        </Link>
      </main>
    </div>
  );
}
