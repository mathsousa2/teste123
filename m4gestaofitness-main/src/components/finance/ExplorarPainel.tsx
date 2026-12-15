import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BarChart3, CalendarRange, LayoutGrid, LineChart, Landmark } from "lucide-react";
import { cn } from "@/lib/utils";


/** A rota `/contas/divida` existe (leitura para sócio, com simulador para gestão). */
const DIVIDA_PRONTA = true;

type Cartao = {
  titulo: string;
  descricao: string;
  to: string;
  Icone: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  desabilitado?: boolean;
};

const CARTOES: Cartao[] = [
  {
    titulo: "Histórico",
    descricao: "Todos os meses fechados, lado a lado",
    to: "/contas/historico",
    Icone: CalendarRange,
  },
  {
    titulo: "Análise",
    descricao: "Evolução, composição e comparações",
    to: "/contas/analise",
    Icone: BarChart3,
  },
  {
    titulo: "Projeção",
    descricao: "Para onde a unidade caminha",
    to: "/contas/projecao",
    Icone: LineChart,
  },
  {
    titulo: "Dívida",
    descricao: DIVIDA_PRONTA
      ? "Financiamentos e quando quitam"
      : "Financiamentos e quando quitam · em breve",
    to: DIVIDA_PRONTA ? "/contas/divida" : "/contas/portal",
    Icone: Landmark,
    desabilitado: !DIVIDA_PRONTA,
  },
  {
    titulo: "Quitação",
    descricao: "Quando a dívida zera com aporte mensal",
    to: "/contas/quitacao",
    Icone: Landmark,
  },
];

/** Ícone de grade + painel ancorado — só aparece para o sócio-investidor. */
export function ExplorarPainel() {
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const raizRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  // No celular o painel é fixo e ancorado às bordas da janela; guardamos só a
  // altura em que ele começa (logo abaixo do botão) para não cobrir o cabeçalho.
  const [topo, setTopo] = useState(64);

  useEffect(() => {
    if (!aberto) return;
    const medir = () => {
      const r = botaoRef.current?.getBoundingClientRect();
      if (r) setTopo(Math.round(r.bottom + 10));
    };
    medir();
    const clique = (e: MouseEvent) => {
      if (!raizRef.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("mousedown", clique);
    document.addEventListener("keydown", tecla);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      document.removeEventListener("mousedown", clique);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [aberto]);

  return (
    <div ref={raizRef} className="relative shrink-0">
      <button
        ref={botaoRef}
        type="button"
        aria-label="Explorar"
        aria-expanded={aberto}
        title="Explorar"
        onClick={() => setAberto((v) => !v)}
        className={cn(
          "size-8 rounded-lg border flex items-center justify-center transition-colors",
          aberto
            ? ""
            : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40",
        )}
        style={
          aberto
            ? {
                borderColor: "var(--primary)",
                color: "var(--primary-tinta, var(--primary))",
                background: "color-mix(in srgb, var(--primary) 13%, transparent)",
              }
            : undefined
        }
      >
        <LayoutGrid className="size-4" />
      </button>

      {aberto && (
        <div
          className="fixed inset-x-3 top-[var(--explorar-top)] z-[60] w-auto max-w-[calc(100vw-24px)] max-h-[calc(100vh-96px)] overflow-y-auto rounded-xl p-3 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+10px)] sm:w-[min(440px,calc(100vw-24px))] sm:max-w-none sm:max-h-none sm:overflow-visible"
          style={{
            background: "var(--popover)",
            color: "var(--popover-foreground)",
            border: "1px solid var(--border)",
            ["--explorar-top" as string]: `${topo}px`,
          }}
          role="dialog"
          aria-label="Explorar a unidade"
        >
          {/* setinha apontando para o botão — só no desktop, onde o painel é ancorado */}
          <span
            className="hidden sm:block absolute -top-[6px] right-3 size-3 rotate-45"
            style={{
              background: "var(--popover)",
              borderLeft: "1px solid var(--border)",
              borderTop: "1px solid var(--border)",
            }}
          />

          <div className="px-1 pb-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Explorar a unidade
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CARTOES.map(({ titulo, descricao, to, Icone, desabilitado }) => (
              <button
                key={titulo}
                type="button"
                disabled={desabilitado}
                onClick={() => {
                  setAberto(false);
                  void navigate({ to });
                }}
                className={cn(
                  "flex items-start gap-2.5 rounded-lg border border-border/70 p-3 text-left transition-colors",
                  desabilitado
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:border-foreground/40 hover:bg-muted",
                )}
              >
                <Icone className="size-4 mt-0.5 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold leading-tight">{titulo}</span>
                  <span className="block text-[11px] leading-snug text-muted-foreground mt-0.5">
                    {descricao}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
