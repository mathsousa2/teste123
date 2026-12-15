import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

function formatDisplay(v: number): string {
  if (!v) return "";
  return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseInput(s: string): number {
  const cleaned = s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function MoneyInput({
  value,
  onCommit,
  disabled,
  className,
}: {
  value: number;
  onCommit: (v: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [text, setText] = useState(() => formatDisplay(value));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setText(formatDisplay(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      disabled={disabled}
      onFocus={() => { focusedRef.current = true; }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        focusedRef.current = false;
        const n = parseInput(text);
        setText(formatDisplay(n));
        if (n !== value) onCommit(n);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
      }}
      placeholder="0,00"
      className={cn(
        "w-full bg-transparent border border-transparent hover:border-border focus:border-primary rounded-md px-2 py-1.5 text-sm text-right font-mono tabular-nums outline-none transition-colors",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    />
  );
}
