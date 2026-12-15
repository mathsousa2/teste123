import { createFileRoute } from "@tanstack/react-router";
import { HubPage, antesDoHub } from "@/components/marca/HubPagina";

/** Painel da M4 (gestão interna), 09/12/2026. */
export const Route = createFileRoute("/m4")({
  ssr: false,
  head: () => ({ meta: [{ title: "M4 Gestão Fitness — M4 interno" }] }),
  beforeLoad: antesDoHub,
  component: () => <HubPage painel="m4" />,
});
