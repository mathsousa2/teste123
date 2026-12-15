import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "@/components/app/ResetPasswordForm";
import { MODULES } from "@/lib/modules/registry";

// Existe dentro de /care para que o link de recuperação aberto pela janela
// instalada do M4 Zelo permaneça no escopo do manifesto.
export const Route = createFileRoute("/zelo/reset-password")({
  ssr: false,
  head: () => {
    const m = MODULES.care;
    return {
      meta: [
        { title: "Definir senha — M4 Zelo" },
        { name: "description", content: "Defina uma nova senha para sua conta M4 Zelo." },
        { name: "apple-mobile-web-app-title", content: m.appleTitle },
        { name: "theme-color", content: m.themeColor },
      ],
      links: [{ rel: "icon", type: "image/svg+xml", href: m.iconSvg ?? "/icons/m4.svg" }],
    };
  },
  component: () => <ResetPasswordForm moduleKey="care" />,
});
