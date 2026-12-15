import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/app/NativeSelect";
import { GRUPOS_DESPESA_EXTRA, MONTHS_FULL, SCHEMA, fmtBRL } from "@/lib/finance/schema";
import { META_AVULSA } from "@/lib/finance/meta";
import { installmentIndex, type ExtraKind, type Extra } from "@/lib/finance/combine";

export interface NewExtraPayload {
  id?: string | null;
  unit_id: string;
  kind: ExtraKind;
  label: string;
  row_id: string; // group id
  monthly_value: number;
  start_year: number;
  start_month: number;
  end_year: number | null;
  end_month: number | null;
  installments_total: number | null;
  notes: string | null;
  meta?: Record<string, unknown>;
  metaChaves?: string[];
}

type DurMode = "avulsa" | "parcelada" | "recorrente";

interface Props {
  unitId: string;
  year: number;
  month: number;
  groupId?: string; // se omitido, deixa o usuário escolher entre os grupos de despesa
  kind?: "despesa" | "entrada";
  editExtra?: Extra;
  onClose: () => void;
  onSave: (payload: NewExtraPayload) => void;
  saving: boolean;
}

export function AddExtraDialog({
  unitId, year, month, groupId, kind = "despesa", editExtra, onClose, onSave, saving,
}: Props) {
  // D7: despesa extra só em deduções, variáveis, fixos e financeiro — `da` e `caixa` não aceitam.
  const expenseGroups = GRUPOS_DESPESA_EXTRA; // D7, uma fonte (schema.ts)
  const revenueGroups = SCHEMA.filter((g) => g.papel === "receita");
  const groups = kind === "entrada" ? revenueGroups : expenseGroups;

  const _meta = (editExtra?.meta ?? {}) as Record<string, unknown>;
  const _editMode: DurMode = editExtra
    ? ((editExtra.installments_total ?? 0) > 1
      ? "parcelada"
      : (editExtra.installments_total === null && editExtra.end_year === null ? "recorrente" : "avulsa"))
    : "avulsa";
  const _editTotal = editExtra ? (_editMode === "parcelada" ? Number((_meta.totalValue as number) ?? Number(editExtra.monthly_value) * (editExtra.installments_total ?? 1)) : Number(editExtra.monthly_value)) : 0;
  const _editInstallments = editExtra?.installments_total && editExtra.installments_total > 1 ? editExtra.installments_total : 2;
  const _editCurrent = editExtra ? Math.min(Math.max(1, installmentIndex(editExtra, year, month) ?? 1), editExtra.installments_total ?? 1) : 1;
  const _editDueDay = typeof _meta.dueDay === "number" ? (_meta.dueDay as number) : 10;

  const [mode, setMode] = useState<DurMode>(_editMode);
  const [label, setLabel] = useState(editExtra?.label ?? "");
  const [chosenGroup, setChosenGroup] = useState(editExtra?.row_id ?? groupId ?? groups[0]?.id ?? "");
  const [totalValue, setTotalValue] = useState<number>(_editTotal);
  const [installments, setInstallments] = useState<number>(_editInstallments);
  const [currentInstallment, setCurrentInstallment] = useState<number>(_editCurrent);
  const [dueDay, setDueDay] = useState<number>(_editDueDay);
  const [notes, setNotes] = useState(editExtra?.notes ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return toast.error("Informe a descrição");
    if (totalValue <= 0) return toast.error("Valor inválido");
    if (!chosenGroup) return toast.error("Selecione o grupo");

    if (mode === "avulsa") {
      onSave({
        id: editExtra?.id ?? undefined,
        unit_id: unitId,
        kind,
        label: label.trim(),
        row_id: chosenGroup,
        monthly_value: totalValue,
        start_year: year,
        start_month: month,
        end_year: year,
        end_month: month,
        installments_total: 1,
        notes: notes.trim() || null,
        meta: { dueDay, mode: "avulsa" },
        metaChaves: [...META_AVULSA],
      });
      return;
    }

    if (mode === "recorrente") {
      onSave({
        id: editExtra?.id ?? undefined,
        unit_id: unitId,
        kind,
        label: label.trim(),
        row_id: chosenGroup,
        monthly_value: totalValue,
        start_year: year,
        start_month: month,
        end_year: null,
        end_month: null,
        installments_total: null,
        notes: notes.trim() || null,
        meta: { dueDay, mode: "recorrente" },
        metaChaves: [...META_AVULSA],
      });
      return;
    }

    // parcelada — calcular mês de início subtraindo (currentInstallment - 1)
    const N = Math.max(1, Math.floor(installments));
    const k = Math.min(Math.max(1, Math.floor(currentInstallment)), N);
    const ymStart = year * 12 + month - (k - 1);
    const sy = Math.floor(ymStart / 12);
    const sm = ((ymStart % 12) + 12) % 12;
    const parcela = +(totalValue / N).toFixed(2);

    onSave({
      id: editExtra?.id ?? undefined,
      unit_id: unitId,
      kind,
      label: label.trim(),
      row_id: chosenGroup,
      monthly_value: parcela,
      start_year: sy,
      start_month: sm,
      end_year: null,
      end_month: null,
      installments_total: N,
      notes: notes.trim() || null,
      meta: { dueDay, mode: "parcelada", totalValue, startInstallment: k },
      metaChaves: [...META_AVULSA],
    });
  }

  const parcelaValor = mode === "parcelada" && installments > 0 ? totalValue / installments : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
        className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-display text-lg font-semibold">
            {editExtra ? (kind === "entrada" ? "Editar entrada extra" : "Editar despesa extra") : (kind === "entrada" ? "Nova entrada extra" : "Adicionar despesa extra")}
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <div>
            <div className="text-xs text-muted-foreground mb-1">Duração</div>
            <div className="grid grid-cols-3 gap-2">
              {([
                ["avulsa", "Só este mês"],
                ["parcelada", "Por N meses"],
                ["recorrente", "Recorrente"],
              ] as const).map(([m, lb]) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={`px-2 py-2 rounded-md text-xs font-semibold border transition-colors ${mode === m ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
                  {lb}
                </button>
              ))}
            </div>
            {mode === "recorrente" && (
              <div className="mt-1.5 text-[11px] text-warning">
                Recorrente, sem data para acabar — vale para todos os meses seguintes.
              </div>
            )}
          </div>

          <Field label="Descrição">
            <input value={label} onChange={(e) => setLabel(e.target.value)}
              placeholder={kind === "entrada" ? "Ex: Patrocínio único" : "Ex: Manutenção emergencial"}
              className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </Field>

          {!groupId && (
            <Field label="Grupo do DRE">
              <NativeSelect value={chosenGroup} onChange={(e) => setChosenGroup(e.target.value)}>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
              </NativeSelect>
            </Field>
          )}

          <Field label={mode === "parcelada" ? "Valor total (R$)" : mode === "recorrente" ? "Valor mensal (R$)" : "Valor (R$)"}>
            <input type="number" step="0.01" min="0"
              value={totalValue === 0 ? "" : totalValue}
              onChange={(e) => setTotalValue(e.target.value === "" ? 0 : Number(e.target.value))}
              onFocus={(e) => e.target.select()}
              placeholder="0,00"
              className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </Field>

          {mode === "parcelada" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nº de parcelas">
                  <input type="number" min="1"
                    value={installments === 0 ? "" : installments}
                    onChange={(e) => setInstallments(e.target.value === "" ? 0 : Math.max(1, Number(e.target.value)))}
                    onFocus={(e) => e.target.select()}
                    placeholder="2"
                    className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
                </Field>
                <Field label="Parcela atual">
                  <input type="number" min="1" max={installments}
                    value={currentInstallment === 0 ? "" : currentInstallment}
                    onChange={(e) => setCurrentInstallment(e.target.value === "" ? 0 : Math.max(1, Number(e.target.value)))}
                    onFocus={(e) => e.target.select()}
                    placeholder="1"
                    className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
                </Field>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Cada parcela: <span className="font-mono text-foreground">{fmtBRL(parcelaValor)}</span>
                {" · "}Iniciada em {MONTHS_FULL[((year * 12 + month - (currentInstallment - 1)) % 12 + 12) % 12]} de{" "}
                {Math.floor((year * 12 + month - (currentInstallment - 1)) / 12)}
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Dia de vencimento">
              <input type="number" min="1" max="31"
                value={dueDay === 0 ? "" : dueDay}
                onChange={(e) => setDueDay(e.target.value === "" ? 0 : Number(e.target.value))}
                onFocus={(e) => e.target.select()}
                placeholder="10"
                className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono" />
            </Field>
            <Field label="Mês de referência">
              <div className="px-3 py-2 text-sm text-muted-foreground bg-surface border border-border rounded-md">
                {MONTHS_FULL[month]} / {year}
              </div>
            </Field>
          </div>

          <Field label="Notas (opcional)">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm" />
          </Field>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface/50">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-md text-sm border border-border hover:border-foreground/40">Cancelar</button>
          <button type="submit" disabled={saving}
            className="px-3 py-2 rounded-md text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {saving ? "..." : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      {children}
    </div>
  );
}
