import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getLocalUser } from "@/lib/care/localUser";
import { enqueue, flush } from "@/lib/pwa/outbox";
import { QrScanner } from "@/components/care/QrScanner";
import { captureCameraPhoto } from "@/lib/care/cameraPhoto";
import { canonicalMachineCode } from "@/lib/care/machineCode";
import { useCareIdentity } from "@/components/care/useCareIdentity";
import { toastPreventiva } from "@/lib/care/offlineToast";
import type {
  PreventiveEvent,
  PreventiveRow,
  PreventiveCompletionMethod,
} from "@/lib/care/preventive";


/** Dias que faltam para uma rotina "em_dia" voltar a poder ser concluída via QR. */
export function preventiveDaysUntilAvailable(
  row: Pick<PreventiveRow, "status" | "days" | "rule">,
): number | null {
  if (row.status !== "em_dia") return null;
  const ideal = row.rule?.ideal_days;
  if (ideal == null || row.days == null) return null;
  const n = ideal + 1 - row.days;
  return n > 0 ? n : 1;
}

type ChecklistItem = {
  ruleKey: string;
  ruleName: string;
  material: string | null;
  status: PreventiveRow["status"];
  days: number | null;
  daysUntilAvailable: number | null;
  locked: boolean; // em_dia = travado no QR
  defaultChecked: boolean;
};

type ScanTarget = {
  machineId: string;
  expectedCode: string;
  machineLabel: string;
  items: ChecklistItem[];
  primaryRuleKey: string;
};

type QrConfirm = {
  machineId: string;
  machineLabel: string;
  items: ChecklistItem[];
  primaryRuleKey: string;
};

type Photo = { blob: Blob; name: string; type: string };

export function usePreventiveCompletion() {
  const qc = useQueryClient();
  const identity = useCareIdentity();
  const [scanTarget, setScanTarget] = useState<ScanTarget | null>(null);
  const [qrConfirm, setQrConfirm] = useState<QrConfirm | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [busyKeys, setBusyKeys] = useState<Set<string>>(new Set());

  function keyOf(machineId: string, ruleKey: string) {
    return `${machineId}::${ruleKey}`;
  }

  async function concludeSet(
    machineId: string,
    ruleKeys: string[],
    method: PreventiveCompletionMethod,
    photo?: Photo | null,
    antecipada?: boolean,
  ) {
    if (ruleKeys.length === 0) return;
    const keys = ruleKeys.map((rk) => keyOf(machineId, rk));
    setBusyKeys((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => next.add(k));
      return next;
    });
    try {
      const { data: sess } = await getLocalUser();
      const uid = sess.user?.id ?? null;
      const nowIso = new Date().toISOString();
      const verified = method === "qr";
      const isAntecipada = antecipada === true;

      // Optimistic: add one event per ruleKey
      qc.setQueryData<PreventiveEvent[]>(["care", "maintenance_events"], (prev) => {
        const list = prev ?? [];
        const optimistic = ruleKeys.map((ruleKey) => ({
          id: `local-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
          machine_id: machineId,
          rule_key: ruleKey,
          done_at: nowIso,
          verified_by_qr: verified,
          completion_method: method,
          antecipada: isAntecipada,
        }));
        return [...optimistic, ...list];
      });

      for (const ruleKey of ruleKeys) {
        await enqueue("preventive_done", {
          machine_id: machineId,
          rule_key: ruleKey,
          done_by: uid,
          done_at: nowIso,
          verified_by_qr: verified,
          completion_method: method,
          antecipada: isAntecipada,
          photo: photo ?? null,
        });
      }
      void flush();

      toastPreventiva({ method, count: ruleKeys.length });
      qc.invalidateQueries({ queryKey: ["care", "maintenance_events"] });
      qc.invalidateQueries({ queryKey: ["care", "maintenance_events_today"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao registrar");
    } finally {
      setBusyKeys((prev) => {
        const next = new Set(prev);
        keys.forEach((k) => next.delete(k));
        return next;
      });
    }
  }

  function buildItems(row: PreventiveRow, machineAllRows: PreventiveRow[] | undefined): ChecklistItem[] {
    const source = (machineAllRows && machineAllRows.length > 0) ? machineAllRows : [row];
    const seen = new Set<string>();
    const items: ChecklistItem[] = [];
    const push = (r: PreventiveRow) => {
      if (r.machine.id !== row.machine.id) return;
      if (seen.has(r.ruleKey)) return;
      seen.add(r.ruleKey);
      const locked = r.status === "em_dia";
      items.push({
        ruleKey: r.ruleKey,
        ruleName: r.rule?.nome ?? r.ruleKey,
        material: r.rule?.material ?? null,
        status: r.status,
        days: r.days,
        daysUntilAvailable: preventiveDaysUntilAvailable(r),
        locked,
        defaultChecked: !locked, // pendentes vêm marcadas
      });
    };
    // Primary first
    push(row);
    for (const r of source) push(r);
    return items;
  }

  function startCompletion(row: PreventiveRow, machineAllRows?: PreventiveRow[]) {
    if (row.status === "em_dia") {
      const n = preventiveDaysUntilAvailable(row);
      toast.info(
        n != null
          ? `Rotina em dia · disponível em ${n} dia${n === 1 ? "" : "s"}`
          : "Rotina em dia",
      );
      return;
    }
    const seq = String(row.machine.seq_number ?? "").padStart(3, "0");
    const expectedCode = row.unit ? (canonicalMachineCode(`${row.unit.code}-MAQ-${seq}`) ?? "") : "";
    if (!expectedCode) {
      toast.error("Máquina sem código configurado.");
      return;
    }
    const items = buildItems(row, machineAllRows);
    setScanTarget({
      machineId: row.machine.id,
      expectedCode,
      machineLabel: `${row.product?.name ?? "Máquina"} · ${expectedCode}`,
      items,
      primaryRuleKey: row.ruleKey,
    });
  }

  function canManual(row: PreventiveRow) {
    return identity.isAdminOrGG || identity.canManageUnit(row.machine.unit_id);
  }

  function startManual(row: PreventiveRow) {
    if (!canManual(row)) return;
    const isAntecipada = row.status === "em_dia";
    const daysLeft = preventiveDaysUntilAvailable(row);
    const msg = isAntecipada
      ? `Concluir antecipado? Faltam ${daysLeft ?? "?"} dia${daysLeft === 1 ? "" : "s"} para a próxima janela. Ficará marcada como ANTECIPADA (manual).`
      : "Concluir sem QR? Ficará registrada como conclusão manual, sem verificação de presença.";
    const ok = window.confirm(msg);
    if (!ok) return;
    void concludeSet(row.machine.id, [row.ruleKey], "manual", null, isAntecipada);
  }

  function isBusy(row: PreventiveRow) {
    return busyKeys.has(keyOf(row.machine.id, row.ruleKey));
  }

  function handleScanResult(raw: string) {
    if (!scanTarget) return;
    const scanned = canonicalMachineCode(raw);
    if (scanned !== scanTarget.expectedCode) {
      toast.error("Esse QR não é dessa máquina.");
      setScanTarget(null);
      return;
    }
    const t = scanTarget;
    setScanTarget(null);
    // Inicializa o estado do checklist com defaultChecked (pendentes ligadas, em_dia travadas).
    const initial: Record<string, boolean> = {};
    for (const it of t.items) initial[it.ruleKey] = it.defaultChecked;
    setChecked(initial);
    setQrConfirm({
      machineId: t.machineId,
      machineLabel: t.machineLabel,
      items: t.items,
      primaryRuleKey: t.primaryRuleKey,
    });
  }

  async function handleScanDamaged() {
    if (!scanTarget) return;
    const t = scanTarget;
    setScanTarget(null);
    try {
      const photo = await captureCameraPhoto();
      if (!photo) {
        toast.error("Foto obrigatória quando o QR está danificado.");
        return;
      }
      // QR danificado: conclui as pendentes (em_dia continua travado). antecipada=false.
      const keys = t.items.filter((i) => !i.locked).map((i) => i.ruleKey);
      if (keys.length === 0) {
        toast.info("Nenhuma rotina pendente nesta máquina.");
        return;
      }
      void concludeSet(t.machineId, keys, "qr_damaged", photo, false);
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível usar a foto.");
    }
  }

  function selectedKeys(): string[] {
    if (!qrConfirm) return [];
    return qrConfirm.items
      .filter((i) => !i.locked && checked[i.ruleKey])
      .map((i) => i.ruleKey);
  }

  async function handleQrConfirmWithPhoto() {
    if (!qrConfirm) return;
    const t = qrConfirm;
    const keys = selectedKeys();
    if (keys.length === 0) {
      toast.error("Marque pelo menos uma rotina.");
      return;
    }
    try {
      const photo = await captureCameraPhoto();
      if (!photo) return;
      setQrConfirm(null);
      void concludeSet(t.machineId, keys, "qr", photo, false);
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível usar a foto.");
    }
  }

  function handleQrConfirmNoPhoto() {
    if (!qrConfirm) return;
    const t = qrConfirm;
    const keys = selectedKeys();
    if (keys.length === 0) {
      toast.error("Marque pelo menos uma rotina.");
      return;
    }
    setQrConfirm(null);
    void concludeSet(t.machineId, keys, "qr", null, false);
  }

  const selectedCount = qrConfirm
    ? qrConfirm.items.filter((i) => !i.locked && checked[i.ruleKey]).length
    : 0;

  const overlay = (
    <>
      {scanTarget && (
        <QrScanner
          title="Confirmar máquina"
          subtitle={scanTarget.machineLabel}
          onResult={handleScanResult}
          onCancel={() => setScanTarget(null)}
          onDamaged={handleScanDamaged}
        />
      )}
      {qrConfirm && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/60 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div
            className="w-full sm:max-w-md rounded-2xl border p-4 space-y-3 max-h-[90vh] overflow-y-auto"
            style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
          >
            <div>
              <div className="text-sm font-semibold text-foreground">QR confirmado</div>
              <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                {qrConfirm.machineLabel}
              </div>
            </div>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: "var(--muted-foreground)" }}>
              O que foi feito?
            </div>
            <ul className="space-y-1.5">
              {qrConfirm.items.map((it) => {
                const isChecked = !!checked[it.ruleKey];
                return (
                  <li
                    key={it.ruleKey}
                    className="rounded-lg border p-2.5 flex items-start gap-2.5"
                    style={{
                      borderColor: "var(--border)",
                      background: it.locked ? "var(--card)" : "var(--card)",
                      opacity: it.locked ? 0.65 : 1,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={it.locked}
                      onChange={(e) =>
                        setChecked((prev) => ({ ...prev, [it.ruleKey]: e.target.checked }))
                      }
                      className="mt-0.5 accent-amber-500 disabled:cursor-not-allowed"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-foreground truncate">
                        {it.ruleName}
                        {it.material && (
                          <span className="font-normal" style={{ color: "var(--muted-foreground)" }}>
                            {" "}· {it.material}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                        {it.locked
                          ? `em dia · disponível em ${it.daysUntilAvailable ?? "?"} dia${it.daysUntilAvailable === 1 ? "" : "s"}`
                          : it.days == null
                            ? "nunca feita"
                            : `há ${it.days} dia${it.days === 1 ? "" : "s"}`}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleQrConfirmNoPhoto}
                disabled={selectedCount === 0}
                className="w-full text-sm font-semibold px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Concluir {selectedCount > 0 ? `(${selectedCount})` : ""}
              </button>
              <button
                type="button"
                onClick={handleQrConfirmWithPhoto}
                disabled={selectedCount === 0}
                className="w-full text-xs font-medium px-3 py-2 rounded-lg border disabled:opacity-50"
                style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}
              >
                Adicionar foto (opcional)
              </button>
              <button
                type="button"
                onClick={() => setQrConfirm(null)}
                className="w-full text-[11px] text-muted-foreground hover:text-foreground py-1"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return { startCompletion, startManual, canManual, isBusy, overlay };
}
