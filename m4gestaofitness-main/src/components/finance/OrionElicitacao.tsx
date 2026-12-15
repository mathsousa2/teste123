import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  aporteValido,
  centavosDoTexto,
  mascararMoeda,
  reaisDeCentavos,
} from "@/lib/finance/ia/moedaMascara";

export interface OpcaoElicitacao {
  id: string;
  titulo: string;
  descricao?: string;
}

/** Marcador circular de 20px: vazio quando aberto, vermelho com check quando escolhido. */
function Marcador({ escolhido }: { escolhido: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "shrink-0 rounded-full flex items-center justify-center",
        escolhido ? "bg-primary" : "border border-border",
      )}
      style={{ width: 20, height: 20 }}
    >
      {escolhido && <Check className="size-3 text-primary-foreground" strokeWidth={3} />}
    </span>
  );
}

/**
 * Cartão de elicitação: aparece SEPARADO da fala do Orion (sem selo).
 * Ao escolher, colapsa — perde fundo e borda, a pergunta vira rótulo cinza e
 * só a opção escolhida permanece.
 */
export function CartaoElicitacao({
  pergunta,
  opcoes,
  escolhida,
  onEscolher,
}: {
  pergunta: string;
  opcoes: OpcaoElicitacao[];
  escolhida?: string | null;
  onEscolher: (id: string) => void;
}) {
  const fechado = !!escolhida;
  const alvo = opcoes.find((o) => o.id === escolhida);

  if (fechado) {
    return (
      <div className="space-y-1">
        <div className="text-[11.5px] text-muted-foreground">{pergunta}</div>
        {alvo && (
          <div className="flex items-center gap-2 text-[14px] font-medium">
            <Marcador escolhido />
            <span>{alvo.titulo}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="orion-cartao space-y-3"
      style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 20, padding: 14 }}
    >
      <div className="text-[14px] font-medium">{pergunta}</div>
      <div className="flex flex-col gap-2">
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onEscolher(o.id)}
            className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            style={{ background: "transparent", border: "1px solid var(--border)", borderRadius: 14, padding: 14 }}
          >
            <span className="min-w-0">
              <span className="block text-[14px] leading-tight">{o.titulo}</span>
              {o.descricao && (
                <span className="block text-[11.5px] text-muted-foreground leading-snug mt-0.5">{o.descricao}</span>
              )}
            </span>
            <Marcador escolhido={false} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Cartão de valor: campo de moeda em largura cheia + "Simular" ao lado. */
export function CartaoValor({
  pergunta,
  valorEscolhido,
  onSimular,
}: {
  pergunta: string;
  valorEscolhido?: number | null;
  onSimular: (reais: number) => void;
}) {
  const [texto, setTexto] = useState("");
  const centavos = centavosDoTexto(texto);
  const pronto = aporteValido(centavos);

  if (valorEscolhido != null) {
    return (
      <div className="space-y-1">
        <div className="text-[11.5px] text-muted-foreground">{pergunta}</div>
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <Marcador escolhido />
          <span>{mascararMoeda(String(Math.round(valorEscolhido * 100)))} por mês</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="orion-cartao space-y-3"
      style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 20, padding: 14 }}
    >
      <div className="text-[14px] font-medium">{pergunta}</div>
      <div className="flex items-center gap-2">
        <input
          inputMode="numeric"
          aria-label="Aporte mensal"
          value={mascararMoeda(texto)}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && pronto) onSimular(reaisDeCentavos(centavos));
          }}
          placeholder="R$ 0,00"
          className="flex-1 min-w-0 min-h-[44px] bg-transparent outline-none focus-visible:border-primary"
          style={{ fontSize: 20, border: "1px solid var(--input)", borderRadius: 14, padding: "0 14px" }}
        />
        <button
          type="button"
          disabled={!pronto}
          onClick={() => onSimular(reaisDeCentavos(centavos))}
          className="min-h-[44px] shrink-0 rounded-[14px] border border-primary/40 bg-primary/15 px-4 text-[14px] font-medium text-primary disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Simular
        </button>
      </div>
    </div>
  );
}
