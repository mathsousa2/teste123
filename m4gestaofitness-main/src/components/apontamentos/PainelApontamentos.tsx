import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, ChevronDown, CircleHelp, Inbox } from "lucide-react";
import { decidirApontamento, listarApontamentos } from "@/lib/m4/apontamentos.functions";
import { fontesSemDado, MOTIVO_MIN_APONT, type Apontamento, type ModuloApont } from "@/lib/m4/apontamentos";
import { PedidosDeCorrecao } from "@/components/apontamentos/PedidosDeCorrecao";
import { SolicitacoesAoAcordo } from "@/components/apontamentos/SolicitacoesAoAcordo";

/**
 * Aba fixa «Apontamentos» do M4 Contas e do M4 Acordo (Gustavo 10/12/2026). O mesmo apontamento
 * aparece nos dois; decidir num fecha no outro (é uma linha só em `m4_apontamentos`).
 * Saídas: «Corrigir o cadastro» ou «Não corrigir» (motivo obrigatório, «vale até» opcional).
 */
const OUTRO: Record<ModuloApont, { nome: string; para: string }> = {
  contas: { nome: "Acordo", para: "/acordo/apontamentos" },
  acordo: { nome: "Contas", para: "/contas/apontamentos" },
};

const dataBR = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export function PainelApontamentos({ modulo }: { modulo: ModuloApont }) {
  const buscar = useServerFn(listarApontamentos);
  const q = useQuery({
    queryKey: ["apontamentos", "lista", modulo],
    queryFn: () => buscar({ data: { modulo } }),
    retry: false,
    staleTime: 15_000,
  });
  const [aba, setAba] = useState<"abertos" | "historico">("abertos");
  const outro = OUTRO[modulo];

  return (
    <div className="mx-auto max-w-[1200px] space-y-4">
      <div>
        <h1 className="m4-titulo-modulo font-display text-2xl font-extrabold tracking-tight">Apontamentos</h1>
        <p className="mt-1 max-w-[80ch] text-[14px] text-muted-foreground">
          Quando uma fonte não bate com outra (contrato, acordado, cadastro, o que está sendo feito), aparece
          aqui. O mesmo apontamento aparece no {outro.nome}; decidir aqui fecha lá também.
        </p>
      </div>

      {q.isLoading ? (
        <section className="rounded-[24px] border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Consultando os apontamentos…
        </section>
      ) : q.isError || !q.data ? (
        <section className="rounded-[24px] border border-destructive/40 bg-card p-6">
          <h2 className="text-sm font-semibold text-destructive">Não consegui ler os apontamentos</h2>
          <p className="mt-1 text-[12px] text-muted-foreground max-w-[70ch]">
            A consulta falhou. Não é «não há apontamento» — é «não sei se há». Recarregue.
          </p>
        </section>
      ) : !q.data.podeVer ? (
        <section className="rounded-[24px] border border-border bg-card p-6">
          <h2 className="text-sm font-semibold">Quem decide é a direção</h2>
          <p className="mt-1 text-[12px] text-muted-foreground max-w-[72ch]">
            Apontamentos mudam valores do cadastro, e a decisão é da direção. Você vê as divergências de
            cada contrato na ficha dele.
          </p>
        </section>
      ) : (
        <>
          {modulo === "contas" && <PedidosDeCorrecao />}
          {modulo === "acordo" && <SolicitacoesAoAcordo />}
          <section className="rounded-[24px] border border-border bg-card">
            <div className="flex flex-wrap items-center gap-2 px-5 py-3">
              {(
                [
                  ["abertos", "Abertos", q.data.abertos.length],
                  ["historico", "Histórico", q.data.historico.length],
                ] as const
              ).map(([k, rot, n]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setAba(k)}
                  aria-pressed={aba === k}
                  className={`rounded-full px-5 py-1.5 text-[14px] font-semibold ${aba === k ? "m4-acao-modulo bg-foreground text-background" : "bg-muted text-foreground"}`}
                >
                  {rot} <span className="font-mono tabular-nums">{n}</span>
                </button>
              ))}
              <Link to={outro.para} className="ml-auto text-[14px] font-semibold text-foreground underline">
                Ver no {outro.nome}
              </Link>
            </div>
            {aba === "abertos" ? (
              q.data.abertos.length === 0 ? (
                <div className="px-5 pb-8 pt-4 text-center">
                  <Inbox className="mx-auto size-5 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">Nenhum apontamento aberto.</p>
                </div>
              ) : (
                <Lista lista={q.data.abertos} />
              )
            ) : (
              <div className="divide-y divide-border/60">
                {q.data.historico.map((h) => (
                  <div key={h.origem + h.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 py-3">
                    <span className="font-mono tabular-nums text-[12px] text-muted-foreground">{dataBR(h.quando)}</span>
                    <span className="text-sm font-semibold text-foreground">{h.assunto}</span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">{h.saida}</span>
                    <span className="text-[11px] text-muted-foreground">{h.unidade}</span>
                    <span className="w-full text-[12px] text-muted-foreground">{h.detalhe}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Lista({ lista }: { lista: Apontamento[] }) {
  const [aberto, setAberto] = useState<string | null>(lista[0]?.id ?? null);
  return (
    <div className="divide-y divide-border/60">
      {lista.map((a) => {
        const on = aberto === a.id;
        const semDado = fontesSemDado(a);
        return (
          <div key={a.id}>
            <button
              type="button"
              onClick={() => setAberto(on ? null : a.id)}
              aria-expanded={on}
              className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-accent/40"
            >
              <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-foreground">
                  {a.assunto} <span className="text-[11px] font-semibold text-muted-foreground">· {a.unidade}</span>
                </span>
                <span className="block text-[13px] text-muted-foreground">
                  {a.par} não batem
                  {semDado ? ` · ${semDado} ${semDado === 1 ? "fonte" : "fontes"} sem dado para conferir` : ""}
                  {a.reaberto ? " · reaberto: o «vale até» passou" : ""}
                </span>
              </span>
              <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${on ? "rotate-180" : ""}`} />
            </button>
            {on && (
              <div className="space-y-3 px-5 pb-4">
                <div className="grid gap-2 sm:grid-cols-3">
                  {a.fontes.map((f) => (
                    <div
                      key={f.nome}
                      className={`rounded-[16px] border px-4 py-3 ${f.valor ? "border-border bg-card" : "border-dashed border-border bg-transparent"}`}
                    >
                      <div className="text-[13px] font-semibold text-muted-foreground">{f.nome}</div>
                      {f.valor ? (
                        <div className="mt-1 font-display text-[20px] font-bold text-foreground">{f.valor}</div>
                      ) : (
                        <div className="mt-1 flex items-center gap-1 text-[14px] text-muted-foreground">
                          <CircleHelp className="size-3.5" aria-hidden />
                          sem dado para conferir
                        </div>
                      )}
                      <div className="mt-1 text-[12px] text-muted-foreground">{f.origem}</div>
                    </div>
                  ))}
                </div>
                {a.motivoAnterior && (
                  <p className="text-[12px] text-muted-foreground">Da última vez ficou sem corrigir: {a.motivoAnterior}</p>
                )}
                <Acoes a={a} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Acoes({ a }: { a: Apontamento }) {
  const qc = useQueryClient();
  const decidir = useServerFn(decidirApontamento);
  const [nao, setNao] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [valeAte, setValeAte] = useState("");

  const mut = useMutation({
    mutationFn: (d: { saida: "corrigir" | "nao_corrigir" }) =>
      decidir({
        data: {
          id: a.id,
          saida: d.saida,
          motivo: d.saida === "nao_corrigir" ? motivo.trim() : null,
          // «vale até» vem do seletor de mês: vale até o último dia daquele mês.
          valeAte: d.saida === "nao_corrigir" && valeAte ? ultimoDia(valeAte) : null,
        },
      }),
    onSuccess: (_r, d) => {
      toast.success(d.saida === "corrigir" ? "Cadastro corrigido." : "Registrado: não corrigir.");
      qc.invalidateQueries({ queryKey: ["apontamentos"] });
      // O cadastro da unidade mudou: Configurações › Unidades lê dele.
      qc.invalidateQueries({ queryKey: ["m4", "unidades"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui registrar a decisão"),
  });

  if (!nao)
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-[11px] text-muted-foreground">
          Corrigir grava o valor do contrato no cadastro; o anterior fica no histórico.
        </span>
        <button
          type="button"
          onClick={() => setNao(true)}
          disabled={mut.isPending}
          className="rounded-full border border-border px-5 py-2 text-[14px] font-semibold text-foreground hover:bg-accent disabled:opacity-50"
        >
          Não corrigir
        </button>
        {a.podeCorrigir && (
          <button
            type="button"
            onClick={() => mut.mutate({ saida: "corrigir" })}
            disabled={mut.isPending}
            className="m4-acao-modulo rounded-full bg-primary px-5 py-2 text-[14px] font-semibold text-primary-foreground disabled:opacity-50"
          >
            {mut.isPending ? "Corrigindo…" : "Corrigir o cadastro"}
          </button>
        )}
      </div>
    );

  const curto = motivo.trim().length < MOTIVO_MIN_APONT;
  return (
    <div className="space-y-2 rounded-xl bg-muted/40 p-3">
      <div className="text-[13px] font-semibold">Por que não corrigir?</div>
      <p className="text-[11px] text-muted-foreground max-w-[80ch]">
        Obrigatório. Se for um combinado (aditivo, e-mail), diga até quando vale: quando vencer, o apontamento reabre.
      </p>
      <textarea
        rows={2}
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        aria-label="Motivo"
        className="w-full rounded-md border border-border bg-card p-2 text-[13px]"
        placeholder="Ex.: aditivo de 2025 reduziu os royalties para 5% até 12/2027"
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-[11px] text-muted-foreground">
          {curto ? `pelo menos ${MOTIVO_MIN_APONT} caracteres` : "Vale até (opcional)"}
        </span>
        <input
          type="month"
          value={valeAte}
          onChange={(e) => setValeAte(e.target.value)}
          aria-label="Vale até"
          className="rounded-md border border-border bg-card px-2 py-1 text-[12px]"
        />
        <button
          type="button"
          onClick={() => setNao(false)}
          className="rounded-full px-5 py-2 text-[14px] font-semibold text-muted-foreground hover:bg-accent"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => mut.mutate({ saida: "nao_corrigir" })}
          disabled={curto || mut.isPending}
          className="rounded-full border border-border px-5 py-2 text-[14px] font-semibold text-foreground disabled:opacity-50"
        >
          {mut.isPending ? "Registrando…" : "Registrar «não corrigir»"}
        </button>
      </div>
    </div>
  );
}

/** "2027-12" → "2027-12-31". */
export function ultimoDia(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(d).padStart(2, "0")}`;
}
