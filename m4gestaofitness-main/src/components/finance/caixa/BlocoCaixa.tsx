import { useState } from "react";
import { ChevronDown, Lock } from "lucide-react";
import { Ponto } from "@/components/finance/dre/Ponto";
import { ChipOrigem, type OrigemDaLinha } from "@/components/finance/dre/ChipOrigem";
import { cn } from "@/lib/utils";
import { brl2 } from "./formato";

/**
 * Um bloco da DFC («(+) Recebimentos», «(–) Pagamentos», «(–) Investimento», «(–) Financiamento»)
 * — copiado do mockup `tela-teste-dre-dfc` (opção A) para código rastreado, sobre as peças da
 * leva 2b (`Ponto`, `ChipOrigem`). Nada aqui se digita: cada linha é a soma das linhas do extrato
 * conciliadas naquela natureza, e a nota em cinza diz quantas.
 *
 * Os três estados de uma linha (§3): número · «em branco» (nenhuma linha do extrato com este
 * destino — `valor: null`, bolinha em `--warning`) · e, quando a linha é «sem destino», o aviso
 * de que ela entra no saldo em natureza nenhuma. O «não tem» derivado (extrato completo e
 * nenhuma linha) fica para quando houver fechamento de caixa — hoje não há como afirmá-lo.
 */
export interface LinhaDoBloco {
  id: string;
  nome: string;
  /** `null` = em branco. */
  valor: number | null;
  /** «N linhas do extrato», «conciliado n/N», «sem destino»… */
  conciliado?: string;
  nota?: string;
  /** a linha ENTRA num bloco de saída (aportes) — pinta em positivo e marca «entra». */
  entra?: boolean;
  origem?: OrigemDaLinha;
  /** o extrato confirma o cronograma (principal com juros do cadastro). */
  cronograma?: boolean;
  /** entra no saldo em natureza nenhuma. */
  semDestino?: boolean;
  aviso?: string;
}

export function LinhaCaixaView({ l, sinal }: { l: LinhaDoBloco; sinal: 1 | -1 }) {
  const emBranco = l.valor === null;
  const entra = (l.entra ? -sinal : sinal) > 0;
  return (
    <div className="px-4 py-1.5 hover:bg-accent/30" data-testid={`linha-caixa-${l.id}`}>
      <div className="grid items-center gap-2 grid-cols-[minmax(0,1fr)_auto_140px] sm:grid-cols-[minmax(0,1fr)_160px_200px]">
        <div className={cn("text-sm flex items-center gap-2 min-w-0", emBranco && "text-muted-foreground")}>
          <Ponto estado={emBranco ? "em_branco" : "valor"} />
          <span className="truncate">{l.nome}</span>
          {l.origem && <ChipOrigem origem={l.origem} />}
          {l.cronograma && <Lock className="size-3 text-muted-foreground shrink-0" aria-label="o extrato confirma o cronograma" />}
          {l.entra && <span className="text-[10px] uppercase tracking-wider text-positive">entra</span>}
        </div>
        <div className="flex justify-end">
          {l.semDestino ? (
            <span className="text-[10px] uppercase tracking-wider text-warning whitespace-nowrap">sem destino</span>
          ) : emBranco ? (
            <span className="text-[10px] uppercase tracking-wider text-warning whitespace-nowrap">em branco</span>
          ) : l.conciliado ? (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">{l.conciliado}</span>
          ) : null}
        </div>
        <span className={cn("text-right text-sm font-mono tabular-nums pr-2", emBranco ? "text-muted-foreground" : entra ? "text-positive" : "text-foreground")}>
          {l.valor === null ? "—" : brl2(l.valor)}
        </span>
      </div>
      {l.nota && <p className="ml-4 pl-4 text-[11px] text-muted-foreground">{l.nota}</p>}
      {l.aviso && <p className="ml-4 pl-4 text-[11px] text-warning">{l.aviso}</p>}
    </div>
  );
}

export function BlocoCaixaView({
  id, nome, sinal, linhas, total, temNumero, rodape,
}: {
  id: string;
  nome: string;
  sinal: 1 | -1;
  linhas: LinhaDoBloco[];
  /** a soma do bloco (as linhas «entra» já com sinal contrário). */
  total: number;
  /** alguma linha tem número — senão o total é «—» («em branco não é zero»). */
  temNumero: boolean;
  /** nota do bloco, abaixo das linhas (ex.: «D&A não movimenta caixa»). */
  rodape?: string;
}) {
  const [aberto, setAberto] = useState(true);
  const emBranco = linhas.filter((l) => l.valor === null).length;
  const semDestino = linhas.filter((l) => l.semDestino && l.valor !== null).length;
  // 🔴 O sinal do cabeçalho é o do TOTAL, não o do bloco: «(–) Financiamento» com empréstimo
  //    tomado maior que as parcelas é dinheiro que ENTROU, e a tela dizia «(–) 56.000,00». O
  //    módulo vai no número; a direção vai no «(+)/(–)» e na cor (positivo = entrou).
  const efetivo = total < 0 ? -sinal : sinal;
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden" data-testid={`bloco-caixa-${id}`}>
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-accent/40 transition-colors motion-reduce:transition-none"
      >
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform motion-reduce:transition-none", !aberto && "-rotate-90")} />
        <span className="font-display font-semibold text-sm">{temNumero && efetivo !== sinal ? (efetivo > 0 ? "(+)" : "(–)") : (sinal > 0 ? "(+)" : "(–)")} {nome}</span>
        {temNumero && efetivo !== sinal && (
          <span className={cn("text-[10px] uppercase tracking-wider", efetivo > 0 ? "text-positive" : "text-warning")}>{efetivo > 0 ? "entrou mais do que saiu" : "saiu mais do que entrou"}</span>
        )}
        {emBranco > 0 && (
          <span className="text-[10px] uppercase tracking-wider text-warning">{emBranco} em branco — o total é piso</span>
        )}
        {semDestino > 0 && (
          <span className="text-[10px] uppercase tracking-wider text-warning">com linhas sem destino</span>
        )}
        {temNumero ? (
          <span className={cn("ml-auto pr-2 font-mono tabular-nums text-sm", efetivo > 0 ? "text-positive" : "text-foreground")}>
            {brl2(Math.abs(total))}
          </span>
        ) : (
          <span className="ml-auto pr-2 font-mono tabular-nums text-sm text-muted-foreground" title="em branco não é zero">—</span>
        )}
      </button>
      {aberto && (
        <div className="border-t border-border divide-y divide-border/60">
          {linhas.map((l) => <LinhaCaixaView key={l.id} l={l} sinal={sinal} />)}
          {rodape && <p className="px-4 py-2 text-[11px] text-muted-foreground">{rodape}</p>}
        </div>
      )}
    </div>
  );
}
