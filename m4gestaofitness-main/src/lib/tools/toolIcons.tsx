// Ícone de cada ferramenta. Fica AQUI (e não no registry) porque o registry
// é só dados — sem React. Mesmo padrão do HUB_ICONS do hub.
import { Box, Building2, Calculator, MapPin } from "lucide-react";
import type { ToolKey } from "@/lib/tools/registry";

export const TOOL_ICONS: Record<ToolKey, React.ComponentType<{ className?: string }>> = {
  projetos: Building2,
  patio: Box,
  bts: Calculator,
  estudo: MapPin,
};
