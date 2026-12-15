import { createFileRoute, redirect } from "@tanstack/react-router";

// O assessor do WhatsApp saiu do Finance em 07/10: é do M4 inteiro, e mora em
// M4 → Conta (`/conta`, seção «Assessor do WhatsApp»). Este endereço fica só
// para quem guardou o link — e leva o `?google=` junto, se vier.
export const Route = createFileRoute("/_authenticated/contas/integracao-assessor")({
  validateSearch: (s: Record<string, unknown>): { google?: string } =>
    typeof s.google === "string" ? { google: s.google } : {},
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/configuracoes", search: { item: "assessor", ...(search.google ? { google: search.google } : {}) } });
  },
});
