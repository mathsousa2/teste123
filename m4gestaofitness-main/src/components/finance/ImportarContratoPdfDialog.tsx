import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, X, Upload, FileDown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { parseSantanderPdf, commitSantanderImport } from "@/lib/finance/santanderImport.functions";
import { guardarPdfContrato } from "@/lib/finance/contratoPdf";
import { fmtBRL } from "@/lib/finance/schema";
import { cn } from "@/lib/utils";

type Parsed = Extract<Awaited<ReturnType<typeof parseSantanderPdf>>, { ok: true }>;

const mono = "tabular-nums-mono";
const dt = (s: string | null | undefined) => {
  if (!s) return "—";
  const [y, m, d] = String(s).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
const pct = (v: number | null | undefined) =>
  typeof v === "number" && isFinite(v) ? `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : "—";

export function ImportarContratoPdfDialog({
  units,
  unitIdInicial,
  onClose,
  onImported,
}: {
  units: { id: string; name: string }[];
  unitIdInicial: string | null;
  onClose: () => void;
  onImported: (id: string) => void;
}) {
  const qc = useQueryClient();
  const parseFn = useServerFn(parseSantanderPdf);
  const commitFn = useServerFn(commitSantanderImport);
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [texto, setTexto] = useState<string>("");
  const [unitId, setUnitId] = useState<string>(unitIdInicial ?? units[0]?.id ?? "");

  const parseMut = useMutation({
    mutationFn: async (f: File) => {
      const buf = new Uint8Array(await f.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }
      return parseFn({ data: { fileBase64: btoa(bin) } });
    },
    onSuccess: (res) => {
      setTexto(res.texto ?? "");
      if (!res.ok) {
        setErro(res.motivo);
        setParsed(null);
        return;
      }
      setErro(null);
      setParsed(res);
      if (res.existente?.unit_id) setUnitId(res.existente.unit_id);
    },
    onError: (e: Error) => setErro(e.message),
  });

  const commitMut = useMutation({
    mutationFn: async () => {
      if (!parsed) throw new Error("Nada para gravar");
      const h = parsed.header;
      // Guardar o documento é desejável, não obrigatório: falha aqui vira aviso,
      // nunca derruba a importação. O número importa mais que o arquivo.
      let pdfUrl: string | null = null;
      let avisoPdf: string | null = null;
      if (file) {
        const guardado = await guardarPdfContrato(
          supabase,
          file,
          parsed.existente?.unit_id ?? unitId,
          h.nro_contrato,
          h.saldo_devedor_em,
        );
        pdfUrl = guardado.pdfUrl;
        avisoPdf = guardado.aviso;
      }


      const res = await commitFn({
        data: {
          unitId,
          pdfUrl,
          header: {
            titular: h.titular ?? "",
            nro_contrato: h.nro_contrato ?? "",
            data_contratacao: h.data_contratacao,
            data_liberacao: h.data_liberacao,
            data_ultimo_vencimento: h.data_ultimo_vencimento,
            prazo_meses: h.prazo_meses ?? 0,
            valor_liberado: h.valor_liberado ?? 0,
            valor_iof: h.valor_iof ?? 0,
            valor_tac: h.valor_tac ?? 0,
            premio_seguro: h.premio_seguro ?? 0,
            juros_ajuste_carencia: h.juros_ajuste_carencia ?? 0,
            valor_financiado: h.valor_financiado ?? 0,
            taxa_am: h.taxa_am,
            taxa_aa: h.taxa_aa,
            cet_am: h.cet_am,
            cet_aa: h.cet_aa,
            saldo_devedor: h.saldo_devedor,
            saldo_devedor_em: h.saldo_devedor_em,
            modalidade: h.modalidade,
            conta_debito: h.conta_debito,
            agencia: h.agencia,
          },
          parcelas: parsed.parcelas.map((p) => ({
            nro: p.nro,
            vencimento: p.vencimento,
            amortizacao: p.amortizacao,
            encargos_remuneratorios: p.encargos_remuneratorios,
            valor_parcela: p.valor_parcela,
            encargos_moratorios: p.encargos_moratorios,
            desconto_juros: p.desconto_juros,
            saldo_atual: p.saldo_atual,
            status: p.status,
            data_pagamento: p.data_pagamento,
            total_pago: p.total_pago,
          })),
        },
      });
      return { ...res, avisoPdf };
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["financiamentos"] });
      qc.invalidateQueries({ queryKey: ["financiamento", r.id] });
      toast.success(r.novo ? "Contrato importado" : "Contrato atualizado");
      if (r.preservadas.length) {
        toast.warning(`Parcelas ${r.preservadas.join(", ")} mantidas como quitadas por amortização.`);
      }
      if (r.avisoPdf) toast.warning(r.avisoPdf);
      onImported(r.id);
    },

    onError: (e: Error) => toast.error(e.message),
  });

  const baixarTexto = () => {
    const blob = new Blob([texto], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "texto-extraido.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pagas = parsed?.parcelas.filter((p) => p.status === "paga") ?? [];
  const aPagar = parsed?.parcelas.filter((p) => p.status === "a_pagar") ?? [];
  const primeira = parsed?.parcelas[0]?.vencimento ?? null;
  const ultima = parsed?.parcelas[parsed.parcelas.length - 1]?.vencimento ?? null;
  const allOk = parsed?.checks.allOk ?? false;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
      <div className="my-6 w-full max-w-3xl rounded-xl border border-border bg-card p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Importar contrato (PDF)</h2>
            <p className="text-xs text-muted-foreground">
              Documento Descritivo do Crédito do Santander, salvo em PDF pelo internet banking.
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>

        {/* seleção do arquivo */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setParsed(null);
              setErro(null);
              if (f) parseMut.mutate(f);
            }}
          />
          <button
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
          >
            <Upload className="size-3.5" /> Escolher PDF
          </button>
          <span className="text-xs text-muted-foreground">{file?.name ?? "nenhum arquivo"}</span>
          {parseMut.isPending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        </div>

        {erro && (
          <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            {erro}
          </div>
        )}

        {parsed && (
          <div className="mt-4 space-y-4">
            {/* unidade pagadora */}
            <div>
              <label className="text-[11px] uppercase tracking-wide text-muted-foreground">Unidade pagadora</label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                disabled={!!parsed.existente}
                className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm disabled:opacity-60"
              >
                {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              {parsed.existente && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Contrato já cadastrado — a unidade atual é preservada.
                </p>
              )}
            </div>

            {/* cabeçalho lido */}
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Cabeçalho lido</div>
              <div className={cn("mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3", mono)}>
                <L k="Titular" v={parsed.header.titular ?? "—"} />
                <L k="Nº do contrato" v={parsed.header.nro_contrato ?? "—"} />
                <L k="Modalidade" v={parsed.header.modalidade ?? "—"} />
                <L k="Agência / conta" v={`${parsed.header.agencia ?? "—"} / ${parsed.header.conta_debito ?? "—"}`} />
                <L k="Contratação" v={dt(parsed.header.data_contratacao)} />
                <L k="Liberação" v={dt(parsed.header.data_liberacao)} />
                <L k="Último vencimento" v={dt(parsed.header.data_ultimo_vencimento)} />
                <L k="Prazo" v={`${parsed.header.prazo_meses ?? "—"} meses`} />
                <L k="Valor liberado" v={fmtBRL(parsed.header.valor_liberado ?? 0)} />
                <L k="IOF" v={fmtBRL(parsed.header.valor_iof ?? 0)} />
                <L k="TAC" v={fmtBRL(parsed.header.valor_tac ?? 0)} />
                <L k="Prêmio de seguro" v={fmtBRL(parsed.header.premio_seguro ?? 0)} />
                <L k="Juros de carência" v={fmtBRL(parsed.header.juros_ajuste_carencia ?? 0)} />
                <L k="Valor financiado" v={fmtBRL(parsed.header.valor_financiado ?? 0)} />
                <L k="Taxa a.m. / a.a." v={`${pct(parsed.header.taxa_am)} / ${pct(parsed.header.taxa_aa)}`} />
                <L k="CET a.m. / a.a." v={`${pct(parsed.header.cet_am)} / ${pct(parsed.header.cet_aa)}`} />
                <L k="Saldo devedor" v={`${fmtBRL(parsed.header.saldo_devedor ?? 0)} em ${dt(parsed.header.saldo_devedor_em)}`} />
                <L k="Forma de pagamento" v={parsed.header.forma_pagamento ?? "—"} />
              </div>
            </div>

            {/* conferências */}
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Conferências</div>
              <div className="mt-2 space-y-1">
                {parsed.checks.results.map((r) => (
                  <div key={r.id} className="flex items-start gap-2 text-xs">
                    {r.ok
                      ? <Check className="mt-0.5 size-3.5 shrink-0 text-positive" />
                      : <X className="mt-0.5 size-3.5 shrink-0 text-destructive" />}
                    <div className={r.ok ? "" : "text-destructive"}>
                      {r.label}
                      {!r.ok && (
                        <span className={cn("ml-1", mono)}>
                          — esperado {r.esperado.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })},
                          encontrado {r.encontrado.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          {" "}(diferença {r.diff.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                        </span>
                      )}
                      {r.detalhe && <span className="ml-1 text-muted-foreground">{r.detalhe}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* cronograma */}
            <div className="rounded-lg border border-border p-3 text-xs">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Cronograma</div>
              <p className="mt-2">
                {parsed.parcelas.length} parcelas — {pagas.length} pagas, {aPagar.length} a pagar.
                {" "}Primeiro vencimento <span className={mono}>{dt(primeira)}</span>,
                {" "}último <span className={mono}>{dt(ultima)}</span>.
              </p>
              {parsed.warnings.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-muted-foreground">
                  {parsed.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}
            </div>

            {/* diff da reimportação */}
            {parsed.existente && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
                <div className="font-medium">Contrato já existe — reimportação</div>
                <div className={cn("mt-1 space-y-0.5", mono)}>
                  <div>
                    Saldo devedor: {fmtBRL(parsed.existente.saldo_devedor ?? 0)} ({dt(parsed.existente.saldo_devedor_em)})
                    {" → "}{fmtBRL(parsed.header.saldo_devedor ?? 0)} ({dt(parsed.header.saldo_devedor_em)})
                  </div>
                  <div>
                    Último vencimento: {dt(parsed.existente.data_ultimo_vencimento)} → {dt(parsed.header.data_ultimo_vencimento)}
                  </div>
                  <div>{parsed.existente.virandoPagas} parcelas passam de “a pagar” para “paga”.</div>
                </div>
                {parsed.existente.quitadasAntecipado.length > 0 && (
                  <p className="mt-1 font-sans text-muted-foreground">
                    Parcelas {parsed.existente.quitadasAntecipado.join(", ")} estão marcadas como quitadas por amortização.
                    Se o documento novo já as traz como pagas, o documento manda; caso contrário o status é mantido.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          {texto && (
            <button
              onClick={baixarTexto}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
            >
              <FileDown className="size-3.5" /> Baixar texto extraído
            </button>
          )}
          <button onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent">
            Cancelar
          </button>
          <button
            disabled={!parsed || !allOk || !unitId || commitMut.isPending}
            onClick={() => commitMut.mutate()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground disabled:opacity-40"
          >
            {commitMut.isPending && <Loader2 className="size-3.5 animate-spin" />}
            {parsed?.existente ? "Confirmar reimportação" : "Confirmar importação"}
          </button>
        </div>
        {parsed && !allOk && (
          <p className="mt-2 text-right text-[11px] text-destructive">
            Conferência falhou — nada será gravado. Baixe o texto extraído para conferir.
          </p>
        )}
      </div>
    </div>
  );
}

function L({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-sans">{k} </span>
      <span className="text-foreground">{v}</span>
    </div>
  );
}
