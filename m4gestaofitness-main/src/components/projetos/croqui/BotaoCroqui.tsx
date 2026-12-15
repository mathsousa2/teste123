// O botão «Croqui» do cabeçalho das telas de /projetos (padrão desde 16/10): abre as plantas cotadas
// do projeto na versão que está na tela, com a volta para esta mesma página.
import { PenTool } from "lucide-react";
import { linkCroqui, type ProjetoCroqui } from "@/lib/projetos/croquis";

export function BotaoCroqui({
  p,
  v,
  href,
}: {
  p?: ProjetoCroqui;
  v?: string | number | null;
  href?: string;
}) {
  const destino = href ?? (p ? linkCroqui(p, v, window.location.pathname) : "/projetos");
  return (
    <a
      href={destino}
      aria-label="Croqui com as plantas cotadas"
      className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-[12.5px] text-white/70 hover:text-white hover:border-white/30"
    >
      <PenTool className="size-3.5" /> <span className="hidden sm:inline">Croqui</span>
    </a>
  );
}
