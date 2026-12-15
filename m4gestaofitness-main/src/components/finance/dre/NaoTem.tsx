import { MoneyInput } from "@/components/app/MoneyInput";
import { cn } from "@/lib/utils";

/** O chip-botão da coluna de ação: afirma que a linha não existe neste mês. */
export function BotaoNaoTem({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="text-[10px] uppercase tracking-wider text-muted-foreground border border-border rounded px-1.5 py-0.5 whitespace-nowrap hover:text-foreground hover:border-foreground/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      não tem
    </button>
  );
}

/**
 * O campo de uma linha «não tem»: o input apagado, com o texto dentro. Digitar um valor desfaz —
 * o `MoneyInput` só chama `onCommit` quando o número muda, e zero não muda nada.
 *
 * Desabilitado (mês fechado, somente leitura, linha fora do mês) o texto descreve o estado e
 * não instrui: «digite se houver» é ordem que a pessoa não pode cumprir (§3 do CLAUDE.md).
 */
export function CampoNaoTem({ onCommit, disabled, className }: { onCommit: (v: number) => void; disabled?: boolean; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <MoneyInput value={0} disabled={disabled} onCommit={(v) => { if (v !== 0) onCommit(v); }} className="peer opacity-60 border-border placeholder:text-transparent" />
      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground whitespace-nowrap peer-focus:opacity-0 transition-opacity">
        {disabled ? "não tem" : "não tem · digite se houver"}
      </span>
    </div>
  );
}
