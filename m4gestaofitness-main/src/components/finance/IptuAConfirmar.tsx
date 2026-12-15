import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { confirmarIptuDoCarne, listarIptusAConfirmar, type IptuAConfirmar as Item } from "@/lib/finance/iptuAConfirmar.functions";

/**
 * Cadastros › Despesas de Ocupação: IPTU «a confirmar» (passo 7, mockup /contas/tela-teste-imoveis). Some quando
 * não há nada; não decide nada sozinho — confirmar é a pessoa escolhendo a forma de pagamento.
 */

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "sem 1º vencimento");

function Linha({ i }: { i: Item }) {
  const qc = useQueryClient();
  const confirmar = useServerFn(confirmarIptuDoCarne);
  const [modo, setModo] = useState<"" | "avista" | "parcelada">("");
  const [parcelas, setParcelas] = useState("");
  const n = Number(parcelas);
  const pronto = modo === "avista" || (modo === "parcelada" && Number.isInteger(n) && n >= 1 && n <= 10);
  const mut = useMutation({
    mutationFn: () => confirmar({ data: { contratoId: i.contratoId, modo: modo as "avista" | "parcelada", parcelas: modo === "parcelada" ? n : undefined } }),
    onSuccess: () => {
      toast.success(`IPTU ${i.exercicio} confirmado no Contas.`);
      void qc.invalidateQueries({ queryKey: ["iptusAConfirmar"] });
      void qc.invalidateQueries({ queryKey: ["extras"] });
      void qc.invalidateQueries({ queryKey: ["yearEntries"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui confirmar"),
  });
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-muted/40 px-3 py-2.5">
      <div>
        <div className="text-sm font-semibold">
          {i.unidade} · {i.imovel} · IPTU {i.exercicio}
        </div>
        <div className="text-[11px] text-muted-foreground">
          {[i.notificacao ? `Notificação ${i.notificacao}` : null, `1º vencimento ${dataBr(i.vencimento1)}`, i.totalConferido ? "total conferido no Acordo" : "lido do carnê, a conferir", "nada lançado no Contas"]
            .filter(Boolean)
            .join(" · ")}
        </div>
        {i.semImovelNoAno && (
          <div className="text-[11px] text-foreground mt-1 rounded-md px-1.5 py-0.5 inline-block" style={{ background: "color-mix(in srgb, var(--warning) 22%, var(--card))" }}>
            Há IPTU {i.exercicio} desta unidade no Contas sem imóvel escolhido — confira na aba IPTUs antes, para não lançar duas vezes.
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-mono tabular-nums text-sm">{brl(i.total)}</span>
        <select aria-label="Forma de pagamento" className="bg-surface border border-border rounded-md px-2 py-1.5 text-xs" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}>
          <option value="" disabled>
            Forma de pagamento
          </option>
          <option value="avista">À vista</option>
          <option value="parcelada">Parcelado</option>
        </select>
        {modo === "parcelada" && (
          <input
            aria-label="Número de parcelas"
            inputMode="numeric"
            placeholder="Parcelas (1–10)"
            className="w-28 bg-surface border border-border rounded-md px-2 py-1.5 text-xs font-mono tabular-nums"
            value={parcelas}
            onChange={(e) => setParcelas(e.target.value.replace(/\D/g, "").slice(0, 2))}
          />
        )}
        <button
          type="button"
          disabled={!pronto || !i.vencimento1 || mut.isPending}
          onClick={() => mut.mutate()}
          className="px-3 py-1.5 text-xs font-semibold rounded-md border border-border hover:bg-muted disabled:opacity-50"
        >
          {mut.isPending ? "Confirmando…" : "Confirmar no Contas"}
        </button>
      </div>
    </div>
  );
}

export function IptuAConfirmar() {
  const listar = useServerFn(listarIptusAConfirmar);
  const q = useQuery({ queryKey: ["iptusAConfirmar"], queryFn: () => listar(), staleTime: 0, retry: false });
  if (q.isLoading || (q.data && q.data.length === 0)) return null;
  return (
    <section className="rounded-2xl bg-card p-5 space-y-3" style={{ boxShadow: "inset 0 0 0 2px color-mix(in srgb, var(--warning) 45%, transparent)" }}>
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="font-display text-base font-extrabold tracking-tight">IPTU a confirmar</div>
        <div className="text-[11px] text-muted-foreground">Vem do carnê guardado no M4 Acordo · só entra no DRE depois de confirmado</div>
      </div>
      {q.isError || !q.data ? (
        <p className="text-[11px] text-muted-foreground">Não consegui conferir os carnês do Acordo. Não é «nada a confirmar» — é «não sei». Recarregue.</p>
      ) : (
        q.data.map((i) => <Linha key={i.contratoId} i={i} />)
      )}
    </section>
  );
}
