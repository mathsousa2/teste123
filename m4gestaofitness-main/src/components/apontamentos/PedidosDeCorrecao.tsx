import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Undo2 } from "lucide-react";
import {
  aprovarCorrecao, devolverCorrecao, listarPedidosPendentes,
} from "@/lib/legal/correcaoPedida.functions";
import { MOTIVO_MIN } from "@/lib/legal/correcaoPedida";

/**
 * Pedidos de correção do M4 Acordo esperando a direção (até 10/12/2026 eram a aba «Correções»).
 * Agora moram DENTRO de «Apontamentos» (Gustavo 10/12): mesma decisão, mesma caixa.
 *
 * ⚠️ Esta tela não é a guarda — quem impede é o banco: `has_role(uid,'diretor')` no corpo de
 * cada função. Esconder o botão de quem não é diretor é cortesia, não segurança.
 *
 * 🔴 Lista vazia não desenha nada (os apontamentos ficam no lugar); consulta que falhou desenha
 * «não consegui ler» — «não sei se há» nunca vira «não há».
 */
export function PedidosDeCorrecao() {
  const buscar = useServerFn(listarPedidosPendentes);
  const { data: pedidos, isLoading, isError } = useQuery({
    queryKey: ["finance", "correcoesPedidas"],
    queryFn: () => buscar(),
    retry: false,
    staleTime: 15_000,
  });
  if (isLoading) return null;
  if (isError || !pedidos)
    return (
      <section className="rounded-2xl border border-destructive/40 bg-card p-5">
        <h2 className="text-sm font-semibold text-destructive">Não consegui ler os pedidos de correção</h2>
        <p className="mt-1 text-[12px] text-muted-foreground max-w-[70ch]">
          A consulta falhou. Não é «não há pedido» — é «não sei se há». Recarregue.
        </p>
      </section>
    );
  if (pedidos.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Pedidos de correção do M4 Acordo
      </div>
      {pedidos.map((p) => <Pedido key={p.id} p={p} />)}
    </div>
  );
}

type PedidoNaTela = NonNullable<Awaited<ReturnType<typeof listarPedidosPendentes>>>[number];

function Pedido({ p }: { p: PedidoNaTela }) {
  const qc = useQueryClient();
  const aprovarFn = useServerFn(aprovarCorrecao);
  const devolverFn = useServerFn(devolverCorrecao);
  const [devolvendo, setDevolvendo] = useState(false);
  const [motivo, setMotivo] = useState("");

  const atualizar = () => {
    qc.invalidateQueries({ queryKey: ["finance", "correcoesPedidas"] });
    qc.invalidateQueries({ queryKey: ["apontamentos"] });
    qc.invalidateQueries({ queryKey: ["legal", "pedidosCorrecao", p.contratoId] });
    // O cadastro mudou: o DRE e as listas do Finance leem dele.
    qc.invalidateQueries({ queryKey: ["yearEntries"] });
    qc.invalidateQueries({ queryKey: ["customRows"] });
  };

  const mutAprovar = useMutation({
    mutationFn: () => aprovarFn({ data: { pedidoId: p.id } }),
    onSuccess: () => { toast.success("Cadastro corrigido."); atualizar(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui aplicar a correção"),
  });

  const mutDevolver = useMutation({
    mutationFn: () => devolverFn({ data: { pedidoId: p.id, motivo: motivo.trim() } }),
    onSuccess: () => { toast.success("Não corrigido. O motivo foi para quem pediu, no M4 Acordo."); setDevolvendo(false); atualizar(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui registrar"),
  });

  const r = p.resumo ?? {};
  const ocupado = mutAprovar.isPending || mutDevolver.isPending;
  const motivoCurto = motivo.trim().length < MOTIVO_MIN;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h2 className="font-display text-sm uppercase tracking-wider">{r.campo ?? "Correção pedida"}</h2>
        <span className="text-[11.5px] text-muted-foreground">
          {p.pedidoPorNome ?? "alguém do M4 Acordo"} · {p.unitId}
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Lado rotulo="No contrato" valor={r.noContrato} />
        <Lado rotulo="No cadastro do M4 Contas" valor={r.noCadastro} destaque />
      </div>

      {r.trecho && (
        <div className="rounded-xl bg-muted/40 p-4">
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
            O que o contrato diz
          </div>
          <p className="mt-2 text-[12.5px] italic leading-relaxed">“{r.trecho}”</p>
        </div>
      )}

      <p className="text-[12.5px] text-muted-foreground max-w-[74ch]">
        <strong className="text-foreground">Se você corrigir</strong>, o cadastro passa a dizer o que
        o contrato diz. Dá para desfazer — a correção fica registrada com quem fez e quando.
      </p>

      {!devolvendo ? (
        <div className="flex items-center justify-end gap-2 flex-wrap">
          <button
            onClick={() => setDevolvendo(true)}
            disabled={ocupado}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[13px] font-semibold hover:border-primary/50 disabled:opacity-50"
          >
            <Undo2 className="size-4" /> Não corrigir
          </button>
          <button
            onClick={() => mutAprovar.mutate()}
            disabled={ocupado}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Check className="size-4" /> {mutAprovar.isPending ? "Corrigindo…" : "Corrigir o cadastro"}
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="text-[13px] font-semibold">Por que não corrigir?</div>
          {/* 🔴 O motivo é obrigatório, e o mínimo é o MESMO do `check` do banco.
              Devolver sem motivo devolve o trabalho, não a informação: quem
              recebe confere de novo e chega na mesma conclusão. */}
          <p className="text-[12px] text-muted-foreground max-w-[72ch]">
            O M4 Acordo conferiu isto olhando o contrato, e a sua resposta vai junto para quem pediu.
          </p>
          <textarea
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex.: a carência foi renegociada em acordo verbal e o pagamento saiu — comprovante em anexo."
            className="w-full rounded-md bg-surface border border-border px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-muted-foreground">
              {motivoCurto ? `pelo menos ${MOTIVO_MIN} caracteres` : " "}
            </span>
            <span className="flex items-center gap-2">
              <button
                onClick={() => { setDevolvendo(false); setMotivo(""); }}
                className="rounded-md px-3 py-2 text-[13px] text-muted-foreground hover:bg-accent"
              >
                cancelar
              </button>
              <button
                onClick={() => mutDevolver.mutate()}
                disabled={ocupado || motivoCurto}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[13px] font-semibold hover:border-primary/50 disabled:opacity-40"
              >
                <Undo2 className="size-4" /> {mutDevolver.isPending ? "Registrando…" : "Registrar «não corrigir»"}
              </button>
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function Lado({ rotulo, valor, destaque }: { rotulo: string; valor?: string; destaque?: boolean }) {
  return (
    <div className="rounded-xl bg-muted/40 p-3">
      <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
        {rotulo}
      </div>
      <div
        className={`mt-1 font-mono tabular-nums text-[15px] font-semibold ${destaque ? "text-destructive" : ""}`}
      >
        {valor ?? "—"}
      </div>
    </div>
  );
}
