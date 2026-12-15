import { fmtBRL } from "@/lib/finance/schema";

/**
 * Dinheiro dentro de prosa — sempre na mono com `tabular-nums`, como `RetratoDoMes.tsx` faz em
 * toda frase. A aba «Caixa» imprimia «abertura R$ X … com <mono>R$ Y</mono>» na mesma frase, dois
 * valores em Montserrat e um em Azeret (revisão de 15/09/2026); esta peça é a régua única.
 */
export function Moeda({ v }: { v: number }) {
  return <span className="font-mono tabular-nums">{fmtBRL(v)}</span>;
}
