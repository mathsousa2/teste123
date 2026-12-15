import { createFileRoute } from "@tanstack/react-router";
import { HubPage, antesDoHub } from "@/components/marca/HubPagina";

export const Route = createFileRoute("/hub")({
  ssr: false,
  head: () => ({ meta: [{ title: "M4 Gestão Fitness — Hub" }] }),
  beforeLoad: antesDoHub,
  component: () => <HubPage />,
});
