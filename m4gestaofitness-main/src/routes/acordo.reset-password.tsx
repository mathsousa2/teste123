import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "@/components/app/ResetPasswordForm";
import { MODULES } from "@/lib/modules/registry";

// Existe dentro de /legal para que o link de recuperação aberto pela janela
// instalada do M4 Acordo permaneça no escopo do manifesto.
export const Route = createFileRoute("/acordo/reset-password")({
  ssr: false,
  head: () => {
    const m = MODULES.legal;
    return {
      meta: [
        { title: "Definir senha — M4 Acordo" },
        { name: "description", content: "Defina uma nova senha para sua conta M4 Acordo." },
        { name: "apple-mobile-web-app-title", content: m.appleTitle },
        { name: "theme-color", content: m.themeColor },
      ],
      links: [{ rel: "icon", type: "image/svg+xml", href: m.iconSvg ?? "/icons/m4.svg" }],
    };
  },
  component: () => <ResetPasswordForm moduleKey="legal" />,
});
