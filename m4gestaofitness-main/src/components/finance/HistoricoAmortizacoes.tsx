// Plano versus realizado + histórico cronológico de amortizações.
// A meta mensal vem do PLANO VIGENTE da unidade (não é mais digitada à mão).
// O sócio-investidor vê tudo; só manager/admin podem excluir amortizações.
import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import {
  listAmortizacoesRede, deleteAmortizacao,
  type AmortizacaoHist,
} from "@/lib/finance/financiamentos.functions";
import { getPlanoVigente } from "@/lib/finance/planos.functions";
import { fmtBRL } from "@/lib/finance/schema";
import { cn } from "@/lib/utils";

const mono = "tabular-nums-mono";
const dt = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

type Grupo = {
  chave: string;
  data: string;
  loteId: string | null;
  itens: AmortizacaoHist[];
  valor: number;
  parcelas: number;
  economia: number;
};

function agrupar(rows: AmortizacaoHist[]): Grupo[] {
  const mapa = new Map<string, Grupo>();
  for (const r of rows) {
    const chave = r.lote_id ? `lote:${r.lote_id}` : `op:${r.id}`;
    const g = mapa.get(chave) ?? {
      chave, data: r.data_pagamento, loteId: r.lote_id, itens: [], valor: 0, parcelas: 0, economia: 0,
    };
    g.itens.push(r);
    g.valor += r.valor_pago;
    g.parcelas += r.parcelas_quitadas;
    g.economia += r.desconto_juros_obtido;
    mapa.set(chave, g);
  }
  return [...mapa.values()].sort((a, b) => b.data.localeCompare(a.data));
}

export function HistoricoAmortizacoes({
  unitId, year, month, podeGerir = true,
}: {
  unitId: string | null;
  year: number;
  month: number;
  /** Excluir amortização é ação de gestão. */
  podeGerir?: boolean;
}) {
  const qc = useQueryClient();
  const listFn = useServerFn(listAmortizacoesRede);
  const delFn = useServerFn(deleteAmortizacao);
  const planoFn = useServerFn(getPlanoVigente);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["amortizacoes-hist", unitId],
    queryFn: () => listFn({ data: { unitId } }),
  });
  const { data: plano } = useQuery({
    queryKey: ["plano-vigente", unitId],
    queryFn: () => planoFn({ data: { unitId } }),
  });
  // No escalonado a meta do mês é a faixa vigente; aportes pontuais não entram na meta recorrente.
  const meta = (() => {
    if (!plano) return 0;
    if (plano.modo === "teto_saida") return plano.teto_mensal;
    if (plano.modo === "escalonado" && Array.isArray(plano.faixas)) {
      const hoje = new Date();
      const abs = hoje.getFullYear() * 12 + hoje.getMonth();
      let v = plano.valor_mensal;
      const fs = (plano.faixas as unknown[])
        .map((x) => x as Record<string, unknown>)
        .filter((x) => x && Number.isFinite(Number(x["year"])) && Number.isFinite(Number(x["month"])))
        .map((x) => ({ abs: Number(x["year"]) * 12 + Number(x["month"]), valor: Number(x["valor"]) || 0 }))
        .sort((a, b) => a.abs - b.abs);
      for (const f of fs) if (f.abs <= abs) v = f.valor;
      return v;
    }
    return plano.valor_mensal;
  })();

  const delM = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Amortização excluída.");
      qc.invalidateQueries({ queryKey: ["amortizacoes-hist"] });
      qc.invalidateQueries({ queryKey: ["financiamentos"] });
      qc.invalidateQueries({ queryKey: ["resumo-divida"] });
      qc.invalidateQueries({ queryKey: ["cronograma-desatualizado"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const grupos = useMemo(() => agrupar(rows), [rows]);
  const mesRef = `${year}-${String(month + 1).padStart(2, "0")}`;
  const noMes = rows.filter((r) => r.data_pagamento.slice(0, 7) === mesRef)
    .reduce((s, r) => s + r.valor_pago, 0);
  const acumulado = rows.reduce((s, r) => s + r.valor_pago, 0);
  const ultima = grupos[0] ?? null;
  const falta = Math.max(0, meta - noMes);

  return (
    <div className="space-y-3">
      {/* Plano versus realizado */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Plano versus realizado
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-4">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Meta mensal</div>
            <div className={cn("truncate text-lg font-semibold text-foreground", mono)}>{fmtBRL(meta)}</div>
            <div className="text-[11px] text-muted-foreground">
              {!unitId
                ? "selecione uma unidade para ver o plano"
                : plano
                  ? "definida pelo plano vigente"
                  : "sem plano de amortização definido"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Amortizado no mês</div>
            <div className={cn("truncate text-lg font-semibold text-foreground", mono)}>{fmtBRL(noMes)}</div>
            <div className="text-[11px] text-muted-foreground">
              {meta > 0 ? (falta > 0 ? `faltam ${fmtBRL(falta)}` : "meta atingida") : "sem meta definida"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Acumulado</div>
            <div className={cn("truncate text-lg font-semibold text-foreground", mono)}>{fmtBRL(acumulado)}</div>
            <div className="text-[11px] text-muted-foreground">{grupos.length} operaç{grupos.length === 1 ? "ão" : "ões"}</div>
          </div>
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Última amortização</div>
            <div className={cn("truncate text-lg font-semibold text-foreground", mono)}>
              {ultima ? fmtBRL(ultima.valor) : "nunca"}
            </div>
            {ultima && <div className="text-[11px] text-muted-foreground">em {dt(ultima.data)}</div>}
          </div>
        </div>
      </div>

      {/* Histórico */}
      <div className="space-y-2">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Histórico de amortizações
        </div>
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Carregando…</div>
        ) : grupos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Nenhuma amortização registrada {unitId ? "nesta unidade" : "na rede"}.
          </div>
        ) : (
          grupos.map((g) => (
            <div key={g.chave} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <span className={cn("font-medium text-foreground", mono)}>{dt(g.data)}</span>
                  <span className={cn("ml-3 text-foreground", mono)}>{fmtBRL(g.valor)}</span>
                  {g.loteId && (
                    <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      lote · {g.itens.length} contratos
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {g.parcelas} parcela{g.parcelas === 1 ? "" : "s"} eliminada{g.parcelas === 1 ? "" : "s"} ·
                  economia <span className={cn("text-positive", mono)}>{fmtBRL(g.economia)}</span>
                </div>
              </div>
              <ul className="mt-2 divide-y divide-border/60">
                {g.itens.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
                    <span className="min-w-0 truncate text-muted-foreground">{it.contrato}</span>
                    <span className="flex items-center gap-3">
                      <span className={cn("text-foreground", mono)}>{fmtBRL(it.valor_pago)}</span>
                      <span className={cn("text-muted-foreground", mono)}>{it.parcelas_quitadas} parc.</span>
                      {podeGerir && (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              `Excluir a amortização de ${fmtBRL(it.valor_pago)} do contrato ${it.contrato}?\n\n` +
                              "As parcelas quitadas nessa data voltam a ficar em aberto e o saldo devedor do contrato é recalculado. " +
                              "Depois disso, reimporte o cronograma do banco. Não dá para desfazer.",
                            )
                          ) delM.mutate(it.id);
                        }}
                        className="rounded-md border border-border px-1.5 py-1 text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                        title="Excluir amortização"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
