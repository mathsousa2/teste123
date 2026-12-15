// Detalhe de um contrato de financiamento — cabeçalho, conferências e tabela de
// parcelas. Compartilhado pela tela cheia de Financiamentos e pela tela de
// Dívida (onde o sócio-investidor entra em modo leitura).
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Check, X, FileText, Pencil, TrendingDown, AlertTriangle, Upload, Minus } from "lucide-react";
import { toast } from "sonner";
import { ImportarContratoPdfDialog } from "@/components/finance/ImportarContratoPdfDialog";
import { useMyProfile } from "@/components/app/useMyProfile";
import { getFinanciamento, upsertFinanciamento, listAmortizacoes, previewAmortizacao, registrarAmortizacao, contarLotes, getContratoPdfUrl } from "@/lib/finance/financiamentos.functions";
import { MoneyInput } from "@/components/app/MoneyInput";
import { fmtBRL } from "@/lib/finance/schema";
import { maskCnpj, isValidCnpj, onlyDigits } from "@/lib/finance/cnpj";
import { cn } from "@/lib/utils";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

export const SEM_DOC = "(sem documento)";
export const mono = "tabular-nums-mono";

export const N = (v: number | null | undefined) => (typeof v === "number" && isFinite(v) ? v : 0);
export const pct = (v: number | null | undefined, d = 2) =>
  typeof v === "number" && isFinite(v) ? `${v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d })}%` : "—";
export const dt = (s: string | null | undefined) => {
  if (!s) return "—";
  const [y, m, d] = String(s).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
/** Nome do contrato: rótulo amigável, com fallback para o número do contrato. */
export const nomeContrato = (c: { label?: string | null; nro_contrato: string }) =>
  c.label && c.label.trim() ? c.label.trim() : c.nro_contrato;

export function Campo({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-sans">{k} </span>
      <span className="text-foreground">{v}</span>
    </div>
  );
}

export function FinanciamentoDetalhe({ id, onBack, unitName, mesRef, voltarLabel, units, unitId }: {
  id: string; onBack: () => void; unitName: string; mesRef: string; voltarLabel: string;
  units: { id: string; name: string }[]; unitId: string;
}) {
  const detFn = useServerFn(getFinanciamento);
  const { data: profile } = useMyProfile();
  // Só admin/manager escrevem. Leitura (sócio-investidor, viewer) vê o detalhe
  // inteiro, sem nenhum botão de escrita.
  const podeEditar = profile?.canEdit === true;
  const { data, isLoading } = useQuery({ queryKey: ["financiamento", id], queryFn: () => detFn({ data: { id } }) });
  const [editing, setEditing] = useState(false);
  const [amortizando, setAmortizando] = useState(false);
  const [importando, setImportando] = useState(false);
  const amortsFn = useServerFn(listAmortizacoes);
  const { data: amortizacoes = [] } = useQuery({
    queryKey: ["financiamento-amortizacoes", id],
    queryFn: () => amortsFn({ data: { financiamentoId: id } }),
  });
  const contarFn = useServerFn(contarLotes);
  const loteIds = [...new Set(amortizacoes.map((a) => a.lote_id).filter((x): x is string => !!x))];
  const { data: lotes = {} } = useQuery({
    queryKey: ["financiamento-lotes", loteIds.join(",")],
    enabled: loteIds.length > 0,
    queryFn: () => contarFn({ data: { loteIds } }),
  });


  if (isLoading || !data) return <div className="text-sm text-muted-foreground">Carregando…</div>;
  const { header: h, parcelas, checks } = data;

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {voltarLabel}
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">{nomeContrato(h)}</h1>
          <p className="text-sm text-muted-foreground">
            {h.banco === SEM_DOC ? "sem documento do banco" : `${h.banco} · ${h.nro_contrato}`} · {h.titular} · paga por {unitName}
          </p>
          <p className={cn("text-xs text-muted-foreground/70", mono)}>
            {h.titular_cnpj ? `CNPJ ${maskCnpj(h.titular_cnpj)}` : "CNPJ não informado"}
          </p>
        </div>
        {podeEditar && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setAmortizando(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
            >
              <TrendingDown className="size-3.5" /> Amortizar
            </button>
            <button
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
            >
              <Pencil className="size-3.5" /> Editar cadastro
            </button>
          </div>
        )}
      </div>

      {editing && <CadastroDialog header={h} units={units} unitIdInicial={unitId} onClose={() => setEditing(false)} />}
      {amortizando && <AmortizarDialog id={id} onClose={() => setAmortizando(false)} />}
      {importando && (
        <ImportarContratoPdfDialog
          units={units}
          unitIdInicial={unitId}
          onClose={() => setImportando(false)}
          onImported={() => setImportando(false)}
        />
      )}


      {amortizacoes.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Amortizações extraordinárias</div>
          <div className="mt-2 space-y-1.5">
            {amortizacoes.map((a) => (
              <div key={a.id} className={cn("flex flex-wrap items-baseline gap-x-3 text-xs", mono)}>
                <span>{dt(String(a.data_pagamento))}</span>
                <span className="font-medium">{fmtBRL(Number(a.valor_pago))}</span>
                <span className="font-sans text-muted-foreground">
                  {a.modalidade === "reducao_prazo" ? "redução de prazo" : "redução de parcela"}
                </span>
                {a.parcelas_quitadas > 0 && (
                  <span className="text-muted-foreground">{a.parcelas_quitadas} parcelas quitadas</span>
                )}
                <span className="text-positive">economia {fmtBRL(Number(a.desconto_juros_obtido))}</span>
                {a.lote_id && (
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-sans text-muted-foreground">
                    parte de um lote de {lotes[a.lote_id] ?? "?"} contratos em {dt(String(a.data_pagamento))}
                  </span>
                )}
                {a.notes && <span className="font-sans text-muted-foreground">· {a.notes}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-4">
        <div className={cn("grid gap-x-5 gap-y-2 text-xs sm:grid-cols-3 lg:grid-cols-4", mono)}>
          <Campo k="Banco" v={h.banco} />
          <Campo k="Nº do contrato" v={h.nro_contrato} />
          <Campo k="Modalidade" v={h.modalidade ?? "—"} />
          <Campo k="Agência / conta" v={`${h.agencia ?? "—"} / ${h.conta_debito ?? "—"}`} />
          <Campo k="Contratação" v={dt(h.data_contratacao)} />

          <Campo k="Liberação" v={dt(h.data_liberacao)} />
          <Campo k="Último vencimento" v={dt(h.data_ultimo_vencimento)} />
          <Campo k="Prazo" v={`${h.prazo_meses} meses`} />
          <Campo k="Valor liberado" v={fmtBRL(N(h.valor_liberado))} />
          <Campo k="IOF" v={fmtBRL(N(h.valor_iof))} />
          <Campo k="TAC" v={fmtBRL(N(h.valor_tac))} />
          <Campo k="Prêmio de seguro" v={fmtBRL(N(h.premio_seguro))} />
          <Campo k="Juros de carência" v={fmtBRL(N(h.juros_ajuste_carencia))} />
          <Campo k="Valor financiado" v={fmtBRL(N(h.valor_financiado))} />
          <Campo k="Taxa a.m. / a.a." v={`${pct(h.taxa_am)} / ${pct(h.taxa_aa)}`} />
          <Campo k="CET a.m. / a.a." v={`${pct(h.cet_am)} / ${pct(h.cet_aa)}`} />
          <Campo k="Saldo devedor" v={`${fmtBRL(N(h.saldo_devedor))} em ${dt(h.saldo_devedor_em)}`} />
          <Campo k="Situação" v={h.status} />
        </div>
        {N(h.capitalizacao_valor) > 0 && (
          <p className={cn("mt-3 text-xs text-muted-foreground", mono)}>
            capitalização retida {fmtBRL(N(h.capitalizacao_valor))} — volta na liquidação
            {h.capitalizacao_notas ? <span className="font-sans"> · {h.capitalizacao_notas}</span> : null}
          </p>
        )}
        {h.notes && <p className="mt-3 text-xs text-muted-foreground">{h.notes}</p>}
        {h.pdf_url && (
          <button
            onClick={async () => {
              try {
                const { url } = await getContratoPdfUrl({ data: { id: String(h.id) } });
                window.open(url, "_blank", "noreferrer");
              } catch (e) {
                toast.error((e as Error).message || "Não foi possível abrir o documento.");
              }
            }}

            className="mt-3 inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
          >
            <FileText className="size-3.5" /> Documento do contrato
          </button>
        )}

      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Conferências</div>
        {parcelas.length === 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Sem cronograma importado — as conferências não se aplicam a este contrato.
          </p>
        )}
        <ul className="mt-2 space-y-1.5">
          {checks.results.map((r) => {
            const na = parcelas.length === 0;
            return (
              <li key={r.id} className={cn("flex items-start gap-2 text-xs", na && "text-muted-foreground")}>
                {na ? (
                  <Minus className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                ) : r.ok ? (
                  <Check className="mt-0.5 size-3.5 shrink-0 text-positive" />
                ) : (
                  <X className="mt-0.5 size-3.5 shrink-0 text-negative" />
                )}
                <span className="flex-1">
                  {r.label}
                  {na && <span className="ml-1">— não aplicável</span>}
                  {!na && !r.ok && (
                    <span className={cn("ml-1 text-negative", mono)}>
                      (esperado {r.esperado.toLocaleString("pt-BR")}, encontrado {r.encontrado.toLocaleString("pt-BR")})
                    </span>
                  )}
                  {!na && !r.ok && r.detalhe && <span className="ml-1 text-muted-foreground">{r.detalhe}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>


      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <table className={cn("w-full text-xs", mono)}>
          <thead className="text-[10px] uppercase tracking-wide text-muted-foreground font-sans">
            <tr className="border-b border-border">
              <th className="p-2 text-left">Nº</th>
              <th className="p-2 text-left">Vencimento</th>
              <th className="p-2 text-right">Amortização</th>
              <th className="p-2 text-right">Encargos</th>
              <th className="p-2 text-right">Parcela</th>
              <th className="p-2 text-right">Saldo atual</th>
              <th className="p-2 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {parcelas.map((p) => {
              const doMes = String(p.vencimento).slice(0, 7) === mesRef;
              return (
                <tr key={p.id} className={cn("border-b border-border/50", doMes && "bg-primary/5")}>
                  <td className="p-2">{p.nro}</td>
                  <td className="p-2">{dt(p.vencimento)}</td>
                  <td className="p-2 text-right">{fmtBRL(N(p.amortizacao))}</td>
                  <td className="p-2 text-right">{fmtBRL(N(p.encargos_remuneratorios))}</td>
                  <td className="p-2 text-right">{fmtBRL(N(p.valor_parcela))}</td>
                  <td className="p-2 text-right">{fmtBRL(N(p.saldo_atual))}</td>
                  <td className="p-2 font-sans">
                    {p.status === "quitada_antecipado" ? (
                      <span className="text-primary">quitada antecipado</span>
                    ) : p.status === "paga" ? (
                      <span className="text-positive">paga</span>
                    ) : p.status === "paga_parcial" ? (
                      <span className="text-warning">paga parcial</span>
                    ) : (
                      <span className="text-muted-foreground">a pagar</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {parcelas.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center font-sans">
                  <p className="text-sm text-muted-foreground">Cronograma não importado.</p>
                  {podeEditar && (
                    <>
                      <button
                        onClick={() => setImportando(true)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                      >
                        <Upload className="size-4" /> Importar contrato (PDF)
                      </button>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        O documento é casado por nº do contrato ({h.nro_contrato}) e atualiza este cadastro.
                      </p>
                    </>
                  )}
                </td>
              </tr>
            )}

          </tbody>
        </table>
      </div>
    </div>
  );
}

type Header = Awaited<ReturnType<typeof getFinanciamento>>["header"];

const numBR = (s: string) => {
  const v = Number(String(s).replace(/\./g, "").replace(",", "."));
  return isFinite(v) ? v : 0;
};

export function CadastroDialog({
  header,
  units,
  unitIdInicial,
  onClose,
  onCreated,
  onImportInstead,
}: {
  header: Header | null;
  units: { id: string; name: string }[];
  unitIdInicial: string | null;
  onClose: () => void;
  onCreated?: (id: string) => void;
  onImportInstead?: () => void;
}) {
  const criando = !header;
  const qc = useQueryClient();
  const upsertFn = useServerFn(upsertFinanciamento);
  const [unitId, setUnitId] = useState(header?.unit_id ?? unitIdInicial ?? units[0]?.id ?? "");
  const [f, setF] = useState({
    label: header?.label ?? "",
    titular: header?.titular ?? "",
    titular_cnpj: maskCnpj(header?.titular_cnpj ?? ""),
    banco: header?.banco ?? SEM_DOC,
    nro_contrato: header?.nro_contrato ?? "",
    modalidade: header?.modalidade ?? "",
    agencia: header?.agencia ?? "",
    conta_debito: header?.conta_debito ?? "",
  });
  const [prazo, setPrazo] = useState(header?.prazo_meses ? String(header.prazo_meses) : "");
  const [ultimoVenc, setUltimoVenc] = useState(header?.data_ultimo_vencimento ?? "");
  const [taxaAm, setTaxaAm] = useState(header?.taxa_am != null ? String(header.taxa_am).replace(".", ",") : "");
  const [cetAm, setCetAm] = useState(header?.cet_am != null ? String(header.cet_am).replace(".", ",") : "");
  const [liberado, setLiberado] = useState(N(header?.valor_liberado));
  const [financiado, setFinanciado] = useState(N(header?.valor_financiado));
  const [iof, setIof] = useState(N(header?.valor_iof));
  const [tac, setTac] = useState(N(header?.valor_tac));
  const [premio, setPremio] = useState(N(header?.premio_seguro));
  const [carencia, setCarencia] = useState(N(header?.juros_ajuste_carencia));
  // Capitalização retida: editável SEMPRE (inclusive em contrato já cadastrado),
  // porque é o dono quem informa o valor pela tela. Zero é o normal.
  const [capitalizacao, setCapitalizacao] = useState(N(header?.capitalizacao_valor));
  const [capitalizacaoNotas, setCapitalizacaoNotas] = useState(header?.capitalizacao_notas ?? "");

  const cnpjOk = isValidCnpj(f.titular_cnpj);
  const prazoN = Math.trunc(numBR(prazo));

  const mut = useMutation({
    mutationFn: () => {
      const base = criando
        ? {
            id: null,
            unit_id: unitId,
            data_contratacao: null,
            data_liberacao: null,
            saldo_devedor: financiado,
            saldo_devedor_em: null,
            taxa_aa: null,
            cet_aa: null,
            status: "ativo" as const,
            notes: null,
            pdf_url: null,
          }
        : { ...header!, id: header!.id };
      return upsertFn({
        data: {
          ...base,
          label: f.label.trim() || null,
          titular: f.titular.trim(),
          titular_cnpj: onlyDigits(f.titular_cnpj) || null,
          banco: f.banco.trim() || SEM_DOC,
          nro_contrato: f.nro_contrato.trim(),
          modalidade: f.modalidade.trim() || null,
          agencia: f.agencia.trim() || null,
          conta_debito: f.conta_debito.trim() || null,
          prazo_meses: criando ? prazoN : header!.prazo_meses,
          data_ultimo_vencimento: criando ? (ultimoVenc || null) : header!.data_ultimo_vencimento,
          valor_liberado: criando ? liberado : header!.valor_liberado,
          valor_financiado: criando ? financiado : header!.valor_financiado,
          valor_iof: criando ? iof : header!.valor_iof,
          valor_tac: criando ? tac : header!.valor_tac,
          premio_seguro: criando ? premio : header!.premio_seguro,
          juros_ajuste_carencia: criando ? carencia : header!.juros_ajuste_carencia,
          capitalizacao_valor: capitalizacao,
          capitalizacao_notas: capitalizacaoNotas.trim() || null,
          taxa_am: criando ? (taxaAm.trim() ? numBR(taxaAm) : null) : header!.taxa_am,
          cet_am: criando ? (cetAm.trim() ? numBR(cetAm) : null) : header!.cet_am,
        },
      });
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["financiamentos"] });
      if (header) qc.invalidateQueries({ queryKey: ["financiamento", header.id] });
      toast.success(criando ? "Contrato criado" : "Cadastro atualizado");
      if (criando && onCreated) onCreated(r.id);
      else onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const campo = (k: keyof typeof f, label: string, placeholder?: string) => (
    <div>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <input
        value={f[k]}
        placeholder={placeholder}
        onChange={(e) =>
          setF({ ...f, [k]: k === "titular_cnpj" ? maskCnpj(e.target.value) : e.target.value })
        }
        className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
      />
    </div>
  );

  const texto = (label: string, v: string, set: (s: string) => void, placeholder?: string) => (
    <div>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <input
        value={v}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
        className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
      />
    </div>
  );

  const dinheiro = (label: string, v: number, set: (n: number) => void) => (
    <div>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <MoneyInput value={v} onCommit={(x) => set(Math.round(x * 100) / 100)} className="border-border text-left" />
    </div>
  );

  const podeSalvar =
    cnpjOk && !mut.isPending && f.titular.trim() && f.nro_contrato.trim() && f.banco.trim() &&
    (!criando || (unitId && prazoN > 0 && financiado > 0));

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-semibold">
            {criando ? "Novo contrato (sem documento)" : "Cadastro do contrato"}
          </h2>
          <button onClick={onClose} className="rounded p-1.5 hover:bg-accent"><X className="size-4" /></button>
        </div>

        {criando && (
          <div className="mx-5 mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Contrato sem cronograma. As parcelas não serão criadas e a linha de Juros do DRE não
                vai receber nada deste contrato até você importar o documento do banco. Prefira
                “Importar contrato (PDF)” sempre que tiver o arquivo.
              </span>
            </div>
            {onImportInstead && (
              <button
                onClick={onImportInstead}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-warning/50 px-2.5 py-1.5 text-[11px] hover:bg-warning/10"
              >
                <Upload className="size-3.5" /> Importar PDF em vez disso
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-2">
          {criando && (
            <div className="sm:col-span-2">
              <div className="mb-1 text-xs text-muted-foreground">Unidade pagadora</div>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
              >
                {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          )}
          {campo("label", "Nome do contrato")}
          {campo("titular", "Titular (razão social)")}
          <div>
            <div className="mb-1 text-xs text-muted-foreground">CNPJ do titular</div>
            <input
              value={f.titular_cnpj}
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              onChange={(e) => setF({ ...f, titular_cnpj: maskCnpj(e.target.value) })}
              className={cn(
                "w-full rounded-md border bg-surface px-3 py-2 text-sm tabular-nums",
                cnpjOk ? "border-border" : "border-destructive",
              )}
            />
            {!cnpjOk && <div className="mt-1 text-[11px] text-destructive">CNPJ inválido</div>}
          </div>
          {campo("banco", "Banco")}
          {campo("nro_contrato", "Nº do contrato")}
          {campo("modalidade", "Modalidade")}
          {campo("agencia", "Agência")}
          {campo("conta_debito", "Conta de débito")}

          {criando && (
            <>
              {texto("Prazo (meses)", prazo, setPrazo, "60")}
              <div>
                <div className="mb-1 text-xs text-muted-foreground">Data do último vencimento</div>
                <input
                  type="date"
                  value={ultimoVenc}
                  onChange={(e) => setUltimoVenc(e.target.value)}
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
                />
              </div>
              {dinheiro("Valor liberado (R$)", liberado, setLiberado)}
              {dinheiro("Valor financiado (R$)", financiado, setFinanciado)}
              {texto("Taxa a.m. (%)", taxaAm, setTaxaAm, "1,49")}
              {texto("CET a.m. (%) — opcional", cetAm, setCetAm, "1,72")}
              {dinheiro("IOF (R$) — opcional", iof, setIof)}
              {dinheiro("TAC (R$) — opcional", tac, setTac)}
              {dinheiro("Prêmio de seguro (R$) — opcional", premio, setPremio)}
              {dinheiro("Juros de carência (R$) — opcional", carencia, setCarencia)}
            </>
          )}

          {dinheiro("Capitalização retida (R$) — opcional", capitalizacao, setCapitalizacao)}
          {texto(
            "O que é essa capitalização — opcional",
            capitalizacaoNotas,
            setCapitalizacaoNotas,
            "dinheiro do dono preso na operação",
          )}
          <p className="text-[11px] text-muted-foreground sm:col-span-2">
            Dinheiro do dono retido na operação, que volta ao caixa quando o contrato é
            liquidado. Zero é o normal.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent">Cancelar</button>
          <button
            disabled={!podeSalvar}
            onClick={() => mut.mutate()}
            className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50"
          >
            {mut.isPending ? "Salvando…" : criando ? "Criar contrato" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}


function AmortizarDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const previewFn = useServerFn(previewAmortizacao);
  const registrarFn = useServerFn(registrarAmortizacao);
  const hoje = hojeSaoPaulo();
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const [valor, setValor] = useState(0);
  const [modalidade, setModalidade] = useState<"reducao_prazo" | "reducao_parcela">("reducao_prazo");
  const [comprovante, setComprovante] = useState("");
  const [obs, setObs] = useState("");

  const { data: prev, isFetching } = useQuery({
    queryKey: ["amort-preview", id, dataPagamento, valor],
    enabled: modalidade === "reducao_prazo" && valor > 0 && dataPagamento.length >= 8,
    queryFn: () => previewFn({ data: { financiamentoId: id, dataPagamento, valorPago: valor } }),
  });

  const mut = useMutation({
    mutationFn: () =>
      registrarFn({
        data: {
          financiamentoId: id,
          dataPagamento,
          valorPago: valor,
          modalidade,
          comprovanteUrl: comprovante.trim() || null,
          notes: obs.trim() || null,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["financiamento", id] });
      qc.invalidateQueries({ queryKey: ["financiamento-amortizacoes", id] });
      qc.invalidateQueries({ queryKey: ["financiamentos"] });
      toast.success("Amortização registrada");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const mmYY = (d: string | null) => (d ? `${d.slice(5, 7)}/${d.slice(0, 4)}` : "—");

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-semibold">Amortização extraordinária</h2>
          <button onClick={onClose} className="rounded p-1.5 hover:bg-accent"><X className="size-4" /></button>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1 text-xs text-muted-foreground">Data do pagamento</div>
              <input type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" />
            </div>
            <div>
              <div className="mb-1 text-xs text-muted-foreground">Valor pago (R$)</div>
              <MoneyInput value={valor} onCommit={(v) => setValor(Math.round(v * 100) / 100)}
                className="border-border text-left" />
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs text-muted-foreground">Modalidade</div>
            <div className="grid grid-cols-2 gap-2">
              {([["reducao_prazo", "Redução de prazo"], ["reducao_parcela", "Redução de parcela"]] as const).map(([k, lb]) => (
                <button key={k} type="button" onClick={() => setModalidade(k)}
                  className={cn(
                    "rounded-md border px-2 py-2 text-xs font-semibold transition-colors",
                    modalidade === k ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground",
                  )}>
                  {lb}
                </button>
              ))}
            </div>
          </div>

          {modalidade === "reducao_prazo" ? (
            <div className="rounded-md border border-border bg-surface p-3 text-xs">
              {valor <= 0 ? (
                <span className="text-muted-foreground">Informe o valor pago para ver a prévia.</span>
              ) : isFetching ? (
                <span className="text-muted-foreground">Calculando…</span>
              ) : !prev || prev.parcelasQuitadas === 0 ? (
                <span className="text-warning">O valor informado não quita nenhuma parcela em aberto.</span>
              ) : (
                <div className="space-y-1">
                  <div>
                    <span className={mono}>{fmtBRL(valor)}</span> quitam <b>{prev.parcelasQuitadas}</b> parcelas
                    {prev.primeiroNro !== null && <> (nº {prev.primeiroNro} a {prev.ultimoNro})</>}, de{" "}
                    <span className={mono}>{fmtBRL(prev.valorParcela)}</span> cada —{" "}
                    <span className={mono}>{fmtBRL(prev.somaParcelas)}</span> de parcelas futuras eliminadas.
                  </div>
                  <div className="text-positive">Economia de juros: <span className={mono}>{fmtBRL(prev.economiaJuros)}</span></div>
                  <div className="text-muted-foreground">Novo último vencimento: {mmYY(prev.novoUltimoVencimento)}</div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>O cronograma precisa ser reimportado do banco para refletir a nova parcela. As parcelas atuais ficam como estão até a reimportação.</span>
            </div>
          )}

          <div>
            <div className="mb-1 text-xs text-muted-foreground">Comprovante (link, opcional)</div>
            <input value={comprovante} onChange={(e) => setComprovante(e.target.value)} placeholder="https://…"
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" />
          </div>
          <div>
            <div className="mb-1 text-xs text-muted-foreground">Observação</div>
            <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2}
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent">Cancelar</button>
          <button
            disabled={valor <= 0 || mut.isPending || (modalidade === "reducao_prazo" && (!prev || prev.parcelasQuitadas === 0))}
            onClick={() => mut.mutate()}
            className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50"
          >
            {mut.isPending ? "Registrando…" : "Registrar amortização"}
          </button>
        </div>
      </div>
    </div>
  );
}

