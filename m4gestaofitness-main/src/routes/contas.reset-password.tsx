import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "@/components/app/ResetPasswordForm";
import { MODULES } from "@/lib/modules/registry";

// Existe dentro de /finance para que o link de recuperação aberto pela janela
// instalada do M4 Contas permaneça no escopo do manifesto.
export const Route = createFileRoute("/contas/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Definir senha — M4 Contas" },
      { name: "description", content: "Defina uma nova senha para sua conta M4 Contas." },
      { name: "apple-mobile-web-app-title", content: "M4 Contas" },
      { name: "theme-color", content: MODULES.finance.themeColor },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/icons/finance.svg?v=2" }],
  }),
  component: () => <ResetPasswordForm moduleKey="finance" />,
});
