import { useState } from "react";
import { Calendar, Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MONTHS_FULL } from "@/lib/finance/schema";
import { dataSp } from "@/lib/integrations/banco";
import { cn } from "@/lib/utils";

/**
 * Filtro de dia da conciliação: uma pastilha única que abre o calendário do
 * mês do seletor Período (sem navegação entre meses). Só leitura de filtro —
 * escolher um dia apenas recorta a lista de pendentes, nada escreve no DRE.
 */

/** Abreviações de 3 letras, getDay() 0 = domingo. */
const SEMANA_MIN = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;
/** Cabeçalho das colunas — a semana começa na segunda. */
const CABECALHO = ["S", "T", "Q", "Q", "S", "S", "D"] as const;

function isoDoDia(ano: number, mes0: number, diaMes: number): string {
  return `${ano}-${String(mes0 + 1).padStart(2, "0")}-${String(diaMes).padStart(2, "0")}`;
}

/** "10 seg" — dia do mês + abreviação do dia da semana, sem zero à esquerda. */
function rotuloDia(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${SEMANA_MIN[new Date(a, m - 1, d).getDay()]}`;
}

interface SeletorDiaMesProps {
  ano: number;
  mes0: number;
  /** ISO "YYYY-MM-DD" → nº de lançamentos pendentes (já respeitando a busca). */
  contagens: Map<string, number>;
  dia: string | null;
  onChange: (dia: string | null) => void;
}

export function SeletorDiaMes({ ano, mes0, contagens, dia, onChange }: SeletorDiaMesProps) {
  const [aberto, setAberto] = useState(false);

  // Grade do mês do Período: células vazias até a primeira segunda-feira da
  // semana do dia 1, depois 1..N. Datas como string ISO — sem fuso no meio.
  const primeiro = new Date(ano, mes0, 1);
  const desloc = (primeiro.getDay() + 6) % 7; // segunda vira coluna 0
  const diasNoMes = new Date(ano, mes0 + 1, 0).getDate();
  const celulas: (number | null)[] = [
    ...Array<null>(desloc).fill(null),
    ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
  ];
  const hoje = dataSp(new Date());

  const escolher = (d: string | null) => {
    onChange(d);
    setAberto(false); // Radix devolve o foco para a pastilha ao fechar.
  };

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Filtrar por dia: ${dia ? rotuloDia(dia) : "Todo o mês"}`}
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums",
            "transition-colors motion-reduce:transition-none",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            dia !== null
              ? "border-primary bg-primary/10 text-foreground"
              : "border-border/60 text-muted-foreground hover:text-foreground",
          )}
        >
          <Calendar className="size-3.5 opacity-65" strokeWidth={1.5} />
          <span>{dia ? rotuloDia(dia) : "Todo o mês"}</span>
          <ChevronDown
            className={cn(
              "size-3 opacity-65 transition-transform motion-reduce:transition-none",
              aberto && "rotate-180",
            )}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        aria-label={`Escolher dia de ${MONTHS_FULL[mes0]} de ${ano}`}
        className="w-[248px] rounded-xl border-border bg-popover p-2 shadow-2xl motion-reduce:animate-none"
      >
        <button
          type="button"
          onClick={() => escolher(null)}
          aria-pressed={dia === null}
          className={cn(
            "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[12px]",
            "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            dia === null ? "text-foreground" : "text-muted-foreground",
          )}
        >
          <span className="flex w-4 shrink-0 items-center justify-center">
            {dia === null && <Check className="size-3.5 text-primary" />}
          </span>
          Todo o mês
        </button>
        <div className="mx-1 my-1.5 border-t border-border" />
        <div className="grid grid-cols-7 px-0.5 pb-1" aria-hidden="true">
          {CABECALHO.map((l, i) => (
            <span key={i} className="text-center text-[10px] font-medium text-muted-foreground/70">
              {l}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5 px-0.5">
          {celulas.map((d, i) => {
            if (d === null) return <span key={`vazio-${i}`} />;
            const iso = isoDoDia(ano, mes0, d);
            const n = contagens.get(iso) ?? 0;
            const futuro = iso > hoje;
            const selecionado = dia === iso;
            const clicavel = n > 0 && !futuro;
            return (
              <button
                key={iso}
                type="button"
                disabled={!clicavel}
                tabIndex={clicavel ? 0 : -1}
                title={n > 0 ? `${n} ${n === 1 ? "transação" : "transações"}` : undefined}
                aria-pressed={selecionado}
                aria-label={`${d} de ${MONTHS_FULL[mes0]}${n > 0 ? `, ${n} ${n === 1 ? "transação" : "transações"}` : ""}`}
                onClick={() => escolher(iso)}
                className={cn(
                  "flex h-7 w-full items-center justify-center rounded-md text-[11px] tabular-nums",
                  selecionado && "bg-primary font-semibold text-primary-foreground",
                  !selecionado &&
                    clicavel &&
                    "bg-muted text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  !selecionado && !clicavel && (futuro ? "opacity-[0.16]" : "opacity-[0.28]"),
                )}
              >
                {d}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
