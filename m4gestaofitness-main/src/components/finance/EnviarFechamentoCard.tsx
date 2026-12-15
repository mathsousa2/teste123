import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, AlertTriangle, FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/app/NativeSelect";
import { MONTHS_FULL, fmtBRL } from "@/lib/finance/schema";
import {
  gerarFechamentoPdf, baixarFechamentoPdf, nomeArquivoFechamento,
  type FechamentoPdfData,
} from "@/lib/finance/email/fechamentoPdf";
import { previewFechamentoEmail, enviarFechamentoEmail, enviarAlertaOperacional } from "@/lib/finance/email.functions";

/** Envio manual do e-mail de fechamento do mês, com prévia. */
export function EnviarFechamentoCard({ unitId }: { unitId: string }) {
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [sel, setSel] = useState<Record<string, boolean>>({});

  const preview = useServerFn(previewFechamentoEmail);
  const enviar = useServerFn(enviarFechamentoEmail);
  const alertar = useServerFn(enviarAlertaOperacional);

  const key = ["fechamentoEmail", unitId, year, month] as const;
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => preview({ data: { unitId, year, month } }),
  });

  const aptos = (data?.destinatarios ?? []).filter((d) => d.apto);
  const escolhidos = aptos.filter((d) => sel[d.userId] ?? true).map((d) => d.userId);

  /** O PDF é montado aqui no navegador — um por sócio, com a participação dele. */
  const dadosPdf = (): FechamentoPdfData | null => {
    const res = data?.resumo;
    if (!res) return null;
    return {
      unidade: res.unitName,
      mesLabel: res.mesLabel,
      faturamento: res.faturamento,
      despesa: res.despesa,
      resultado: res.resultado,
      margem: res.margem,
      grupos: res.grupos,
      divida: data?.divida
        ? {
            contratos: data.divida.contratos,
            saldoTotal: data.divida.saldoTotal,
            aPagarTotal: data.divida.aPagarTotal,
            jurosFuturos: data.divida.jurosFuturos,
            custoMedioAm: data.divida.custoMedioAm,
            proximaQuitacao: data.divida.proximaQuitacao,
          }
        : null,
    };
  };

  const mut = useMutation({
    mutationFn: async (opts: { teste?: boolean; reenviar?: boolean }) => {
      const base = dadosPdf();
      const anexos: Array<{ userId: string; filename: string; contentBase64: string }> = [];
      if (base) {
        const alvos = opts.teste
          ? [{ userId: "teste", nome: "Você (teste)", pct: 100, valor: base.resultado }]
          : aptos
              .filter((d) => escolhidos.includes(d.userId))
              .map((d) => ({ userId: d.userId, nome: d.nome, pct: d.participacaoPct, valor: d.participacaoValor }));
        for (const a of alvos) {
          const filename = nomeArquivoFechamento({ unidade: base.unidade, year, month, nomeSocio: a.nome });
          const contentBase64 = await gerarFechamentoPdf(base, {
            nome: a.nome, participacaoPct: a.pct, participacaoValor: a.valor,
          });
          anexos.push({ userId: a.userId, filename, contentBase64 });
        }
      }
      return enviar({ data: { unitId, year, month, userIds: opts.teste ? [] : escolhidos, teste: !!opts.teste, reenviar: !!opts.reenviar, anexos } });
    },
    onSuccess: (r) => {
      toast.success(`${r.enviados} e-mail(s) enviado(s)${r.pulados ? ` · ${r.pulados} pulado(s)` : ""}`);
      if (r.falhas.length) toast.error(`Falhas: ${r.falhas.map((f) => f.email).join(", ")}`);
      qc.invalidateQueries({ queryKey: ["fechamentoEmail"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const alertaMut = useMutation({
    mutationFn: (teste: boolean) => alertar({ data: { unitId, year, month, teste } }),
    onSuccess: (r) => toast.success(r.enviados ? `${r.enviados} alerta(s) enviado(s)` : "Nada pendente para alertar"),
    onError: (e) => toast.error((e as Error).message),
  });

  const years = Array.from({ length: now.getFullYear() - 2023 + 1 }, (_, i) => 2023 + i);
  const r = data?.resumo;

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-display text-base font-semibold">Enviar fechamento aos sócios</h2>
      </div>

      <div className="flex gap-2">
        <NativeSelect value={month} onChange={(e) => setMonth(Number(e.target.value))}>
          {MONTHS_FULL.map((m, i) => <option key={i} value={i}>{m}</option>)}
        </NativeSelect>
        <NativeSelect value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </NativeSelect>
      </div>

      {isLoading || !r ? (
        <p className="text-sm text-muted-foreground">Carregando prévia…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Linha label="Faturamento" v={fmtBRL(r.faturamento)} />
            <Linha label="Despesa total" v={fmtBRL(r.despesa)} />
            <Linha label="Resultado" v={fmtBRL(r.resultado)} />
            <Linha label="Margem" v={`${r.margem.toFixed(1)}%`} />
          </div>

          <div className="space-y-1.5">
            {(data?.destinatarios ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum sócio vinculado a esta unidade.</p>
            )}
            {(data?.destinatarios ?? []).map((d) => (
              <label key={d.userId} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={d.apto ? (sel[d.userId] ?? true) : false}
                  disabled={!d.apto}
                  onCheckedChange={(v) => setSel((s) => ({ ...s, [d.userId]: !!v }))}
                />
                <span className="flex-1 truncate">
                  {d.nome} <span className="text-muted-foreground">· {d.participacaoPct}% · {fmtBRL(d.participacaoValor)}</span>
                </span>
                {d.jaEnviado && <span className="text-[11px] text-muted-foreground">já enviado</span>}
                {!d.apto && <span className="text-[11px] text-warning">{d.motivo}</span>}
              </label>
            ))}
            <p className="text-[11px] text-muted-foreground pt-1">
              {aptos.length} destinatário(s) ativo(s) hoje. Cada um recebe o PDF com a participação dele.
            </p>
          </div>

          {(data?.contratosPendentes ?? []).length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
              <div className="space-y-1.5">
                <p>Amortização extraordinária sem reimportação: {data?.contratosPendentes.join(", ")}.</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => alertaMut.mutate(false)} disabled={alertaMut.isPending}>
                    Enviar alerta
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => alertaMut.mutate(true)} disabled={alertaMut.isPending}>
                    Testar em mim
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => mut.mutate({})} disabled={mut.isPending || escolhidos.length === 0}>
              {mut.isPending ? "Enviando…" : `Enviar (${escolhidos.length})`}
            </Button>
            <Button size="sm" variant="outline" onClick={() => mut.mutate({ teste: true })} disabled={mut.isPending}>
              Enviar teste para mim
            </Button>
            <Button size="sm" variant="ghost" onClick={() => mut.mutate({ reenviar: true })} disabled={mut.isPending || escolhidos.length === 0}>
              Reenviar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                const base = dadosPdf();
                if (!base) return;
                const primeiro = aptos[0];
                try {
                  await baixarFechamentoPdf(
                    base,
                    primeiro
                      ? { nome: primeiro.nome, participacaoPct: primeiro.participacaoPct, participacaoValor: primeiro.participacaoValor }
                      : { nome: "Exemplo", participacaoPct: 100, participacaoValor: base.resultado },
                    nomeArquivoFechamento({ unidade: base.unidade, year, month, nomeSocio: primeiro?.nome || "Exemplo" }),
                  );
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              <FileDown className="mr-1.5 h-3.5 w-3.5" /> Baixar PDF de exemplo
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Linha({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded-lg bg-muted/40 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-mono text-sm">{v}</div>
    </div>
  );
}
