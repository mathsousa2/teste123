import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { atenderSolicitacao, listarSolicitacoes, type SolicitacaoNaFila } from "@/lib/m4/solicitacoes.functions";

/**
 * Fila «Solicitar ao M4 Acordo» (0204), no topo da aba Apontamentos do Acordo — mesmo lugar dos
 * pedidos de correção no Contas. Lista vazia não desenha nada; consulta que falhou diz «não sei».
 */
export function SolicitacoesAoAcordo() {
  const buscar = useServerFn(listarSolicitacoes);
  const q = useQuery({ queryKey: ["apontamentos", "solicitacoes"], queryFn: () => buscar(), retry: false, staleTime: 15_000 });
  if (q.isLoading) return null;
  if (q.isError || !q.data)
    return (
      <section className="rounded-2xl border border-destructive/40 bg-card p-5">
        <h2 className="text-sm font-semibold text-destructive">Não consegui ler os pedidos ao Acordo</h2>
        <p className="mt-1 text-[12px] text-muted-foreground">Não é «não há pedido» — é «não sei se há». Recarregue.</p>
      </section>
    );
  if (q.data.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Pedidos ao M4 Acordo</div>
      {q.data.map((s) => <Pedido key={s.id} s={s} />)}
    </div>
  );
}

function Pedido({ s }: { s: SolicitacaoNaFila }) {
  const qc = useQueryClient();
  const atender = useServerFn(atenderSolicitacao);
  const [escolhido, setEscolhido] = useState(s.candidatos[0]?.id ?? "");
  const mut = useMutation({
    mutationFn: () => atender({ data: { id: s.id, contratoId: escolhido } }),
    onSuccess: () => {
      toast.success("Pedido atendido. Quem pediu recebeu aviso.");
      qc.invalidateQueries({ queryKey: ["apontamentos"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui atender o pedido"),
  });
  const quando = new Date(s.pedidoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          {s.subcategoriaNome} <span className="text-[11px] text-muted-foreground">· {s.unidade}</span>
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {s.pedidoPor} · <span className="font-mono tabular-nums">{quando}</span>
        </span>
      </div>
      <p className="text-[13px] text-foreground">{s.assunto}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {s.candidatos.length > 0 ? (
          <>
            <select
              value={escolhido}
              onChange={(e) => setEscolhido(e.target.value)}
              aria-label="Contrato que atende o pedido"
              className="mr-auto min-w-0 max-w-full rounded-md border border-border bg-card px-2 py-1.5 text-[12px]"
            >
              {s.candidatos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titulo}{c.mesmaSub ? "" : " (outra subcategoria)"}
                </option>
              ))}
            </select>
            <Link
              to="/acordo/contratos"
              search={s.legalUnitId ? ({ unidade: s.legalUnitId } as never) : undefined}
              className="rounded-md border border-border px-3 py-1.5 text-[12px] font-semibold text-foreground hover:bg-accent"
            >
              Guardar contrato novo
            </Link>
            <button
              type="button"
              disabled={!escolhido || mut.isPending}
              onClick={() => mut.mutate()}
              className="rounded-md bg-primary px-3 py-1.5 text-[12px] font-semibold text-primary-foreground disabled:opacity-50"
            >
              {mut.isPending ? "Ligando…" : "Atender com este contrato"}
            </button>
          </>
        ) : (
          <>
            <span className="mr-auto text-[12px] text-muted-foreground">Esta unidade ainda não tem contrato guardado no Acordo.</span>
            <Link
              to="/acordo/contratos"
              search={s.legalUnitId ? ({ unidade: s.legalUnitId } as never) : undefined}
              className="rounded-md bg-primary px-3 py-1.5 text-[12px] font-semibold text-primary-foreground"
            >
              Guardar contrato novo
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
