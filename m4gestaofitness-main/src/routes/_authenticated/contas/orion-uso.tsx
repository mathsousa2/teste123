import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { getOrionUso, salvarSinonimo, removerSinonimo } from "@/lib/finance/ia/uso.functions";
import { catalogo } from "@/lib/finance/ia/nomes";
import { OrionMark } from "@/components/finance/OrionMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/app/NativeSelect";

export const Route = createFileRoute("/_authenticated/contas/orion-uso")({
  head: () => ({
    meta: [
      { title: "Uso da Mensa — M4 Contas" },
      { name: "description", content: "Perguntas que falharam, termos não reconhecidos e uso das ferramentas da assistente Mensa." },
      { property: "og:title", content: "Uso da Mensa — M4 Contas" },
      { property: "og:description", content: "Painel administrativo de uso e vocabulário da assistente Mensa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: ({ context }) => {
    // O beforeLoad do layout já devolveu { user, profile } — ler do contexto,
    // sem rede.
    if (context.profile.role !== "admin") throw redirect({ to: "/contas/dashboard" });
  },
  component: OrionUsoPage,
});

function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <Card className="p-4 space-y-3">
      <div>
        <div className="text-sm font-semibold">{titulo}</div>
        {subtitulo && <div className="text-[11px] text-muted-foreground mt-0.5">{subtitulo}</div>}
      </div>
      {children}
    </Card>
  );
}

function OrionUsoPage() {
  const qc = useQueryClient();
  const usoFn = useServerFn(getOrionUso);
  const salvarFn = useServerFn(salvarSinonimo);
  const removerFn = useServerFn(removerSinonimo);
  const [termo, setTermo] = useState("");
  const [alvoId, setAlvoId] = useState("");

  const { data, isLoading } = useQuery({ queryKey: ["orion-uso"], queryFn: () => usoFn({}) });

  const alvos = useMemo(
    () => catalogo().map((a) => ({ id: a.id, label: `${a.nome} (${a.tipo})` })),
    [],
  );

  const salvar = useMutation({
    mutationFn: (v: { termo: string; alvoId: string }) => salvarFn({ data: v }),
    onSuccess: () => {
      toast.success("Termo mapeado. A Mensa já entende essa palavra.");
      setTermo(""); setAlvoId("");
      void qc.invalidateQueries({ queryKey: ["orion-uso"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remover = useMutation({
    mutationFn: (id: string) => removerFn({ data: { id } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["orion-uso"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      <header className="flex items-center gap-2">
        <OrionMark className="size-5 text-primary" />
        <div>
          <h1 className="text-lg font-semibold">Uso da Mensa</h1>
          <p className="text-[12px] text-muted-foreground">
            Últimos 90 dias. É daqui que sai o que construir a seguir — uso real, não suposição.
          </p>
        </div>
      </header>

      {isLoading && <div className="text-[13px] text-muted-foreground">Carregando…</div>}

      {data && (
        <div className="space-y-4">
          <div className="text-[12px] text-muted-foreground">
            {data.totalPerguntas} pergunta(s) registradas no período.
          </div>

          <Bloco titulo="Vocabulário que aprende" subtitulo="Mapeie o que o usuário escreveu para a linha correspondente do DRE.">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input placeholder="termo (ex.: despesas extras)" value={termo} onChange={(e) => setTermo(e.target.value)} />
              <NativeSelect value={alvoId} onChange={(e) => setAlvoId(e.target.value)}>
                <option value="">escolha a linha…</option>
                {alvos.map((a) => (
                  <option key={`${a.id}-${a.label}`} value={a.id}>{a.label}</option>
                ))}
              </NativeSelect>
              <Button
                disabled={!termo.trim() || !alvoId || salvar.isPending}
                onClick={() => salvar.mutate({ termo: termo.trim(), alvoId })}
              >
                Mapear
              </Button>
            </div>
            <div className="divide-y divide-border/40">
              {data.sinonimos.length === 0 && <div className="text-[12px] text-muted-foreground">Nenhum termo mapeado ainda.</div>}
              {data.sinonimos.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-1.5 text-[13px]">
                  <span><span className="font-medium">{s.termo}</span> → <span className="font-mono text-[12px]">{s.alvo_id}</span></span>
                  <button type="button" onClick={() => remover.mutate(s.id)} aria-label="Remover" className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Bloco>

          <Bloco titulo="Termos que não resolveram" subtitulo="O que o usuário escreveu e não bateu com nenhuma linha. Mapeie acima.">
            {data.alvosNaoResolvidos.length === 0
              ? <div className="text-[12px] text-muted-foreground">Nenhum termo em aberto.</div>
              : data.alvosNaoResolvidos.map((a) => (
                  <div key={a.termo} className="flex items-center justify-between py-1 text-[13px]">
                    <button type="button" className="text-left hover:text-primary" onClick={() => setTermo(a.termo)}>{a.termo}</button>
                    <span className="text-muted-foreground text-[12px]">{a.vezes}×</span>
                  </div>
                ))}
          </Bloco>

          <Bloco titulo="Perguntas que falharam" subtitulo="Erros e perguntas fora de escopo, por frequência.">
            {data.falhas.length === 0
              ? <div className="text-[12px] text-muted-foreground">Nenhuma falha registrada.</div>
              : data.falhas.map((f) => (
                  <div key={f.pergunta} className="py-1 text-[13px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate">{f.pergunta}</span>
                      <span className="text-muted-foreground text-[12px] shrink-0">{f.vezes}×</span>
                    </div>
                    {f.erro && <div className="text-[11px] text-muted-foreground">{f.erro}</div>}
                  </div>
                ))}
          </Bloco>

          <div className="grid gap-4 md:grid-cols-2">
            <Bloco titulo="Ferramentas por uso" subtitulo="Inclui as que nunca foram usadas.">
              {data.ferramentas.map((f) => (
                <div key={f.nome} className="flex items-center justify-between py-0.5 text-[13px]">
                  <span className={f.vezes === 0 ? "text-muted-foreground" : ""}>{f.nome}</span>
                  <span className="tabular-nums text-[12px] text-muted-foreground">{f.vezes}</span>
                </div>
              ))}
            </Bloco>

            <Bloco titulo="Perguntas por usuário">
              {data.porUsuario.map((u) => (
                <div key={u.usuario} className="flex items-center justify-between py-0.5 text-[13px]">
                  <span className="truncate">{u.usuario}</span>
                  <span className="tabular-nums text-[12px] text-muted-foreground">{u.total}</span>
                </div>
              ))}
            </Bloco>

            <Bloco titulo="Perguntas por dia">
              {data.porDia.map((d) => (
                <div key={d.dia} className="flex items-center justify-between py-0.5 text-[13px]">
                  <span className="font-mono text-[12px]">{d.dia}</span>
                  <span className="tabular-nums text-[12px] text-muted-foreground">{d.total}</span>
                </div>
              ))}
            </Bloco>

            <Bloco titulo="Invariantes quebrados" subtitulo="Casos em que a Mensa se recusou a devolver número.">
              {data.invariantes.length === 0
                ? <div className="text-[12px] text-muted-foreground">Nenhum. Os dados fecharam em todas as respostas.</div>
                : data.invariantes.map((i) => (
                    <div key={i.chave} className="flex items-center justify-between py-0.5 text-[13px]">
                      <span className="font-mono text-[12px]">{i.chave}</span>
                      <span className="tabular-nums text-[12px] text-muted-foreground">{i.vezes}</span>
                    </div>
                  ))}
            </Bloco>
          </div>
        </div>
      )}
    </div>
  );
}
