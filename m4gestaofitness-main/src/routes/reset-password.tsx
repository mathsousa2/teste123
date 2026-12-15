import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "@/components/app/ResetPasswordForm";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Definir senha — M4 Gestão Fitness" },
      { name: "description", content: "Defina uma nova senha para sua conta M4 Gestão Fitness." },
    ],
  }),
  component: ResetPasswordForm,
});
