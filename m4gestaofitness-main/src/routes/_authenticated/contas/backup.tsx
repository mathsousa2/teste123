import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Trash2, Download, FileSpreadsheet, FileJson, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { getCurrentRole, listUnits } from "@/lib/finance/entries.functions";
import { wipeAllFinance, wipeUnitFinance } from "@/lib/finance/batch.functions";
import { exportFullBackup } from "@/lib/finance/backup.functions";


export const Route = createFileRoute("/_authenticated/contas/backup")({
  head: () => ({ meta: [{ title: "Backup — M4 Contas" }] }),
  component: BackupPage,
});

function BackupPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Backup</h1>
        <p className="text-sm text-muted-foreground">
          Exportações completas dos dados e zona de perigo para reset.
        </p>
      </div>
      <BackupPanel />
    </div>
  );
}

function BackupPanel() {
  const fetchRole = useServerFn(getCurrentRole);
  const runBackup = useServerFn(exportFullBackup);
  const { data: role } = useQuery({ queryKey: ["role"], queryFn: () => fetchRole(), staleTime: 60_000 });
  const isAdmin = role?.roles.includes("admin") ?? false;
  const [busy, setBusy] = useState(false);

  function download(filename: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function toCSV(rows: Record<string, unknown>[]): string {
    if (rows.length === 0) return "";
    const cols = Array.from(rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set<string>()));
    const esc = (v: unknown) => {
      if (v === null || v === undefined) return "";
      const s = typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  }

  async function doJson() {
    setBusy(true);
    try {
      const snap = await runBackup();
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      download(`M4_GYM_FINANCE_backup_${stamp}.json`, JSON.stringify(snap, null, 2), "application/json");
      toast.success("Backup gerado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar backup");
    } finally { setBusy(false); }
  }

  async function doXlsx() {
    setBusy(true);
    try {
      const snap = await runBackup();
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      for (const [name, rows] of Object.entries(snap.tables)) {
        const ws = XLSX.utils.json_to_sheet(rows as Record<string, unknown>[]);
        XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
      }
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      XLSX.writeFile(wb, `M4_GYM_FINANCE_backup_${stamp}.xlsx`);
      toast.success("Backup gerado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar backup");
    } finally { setBusy(false); }
  }

  async function doCsvZip() {
    setBusy(true);
    try {
      const snap = await runBackup();
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      for (const [name, rows] of Object.entries(snap.tables)) {
        const csv = toCSV(rows as Record<string, unknown>[]);
        if (csv) download(`${name}_${stamp}.csv`, csv, "text/csv");
      }
      toast.success("CSV(s) baixados");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div>
          <h3 className="font-display text-base font-semibold">Backup completo</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Baixa uma cópia integral das tabelas do app: unidades, lançamentos mensais, cadastros recorrentes, perfis e papéis.
            Recomendado guardar mensalmente fora do sistema.
          </p>
        </div>
        {!isAdmin && (
          <div className="text-xs text-warning">Apenas administradores podem gerar backup.</div>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button disabled={!isAdmin || busy} onClick={doJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40">
            <FileJson className="size-4" /> JSON (recomendado)
          </button>
          <button disabled={!isAdmin || busy} onClick={doXlsx}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-border hover:border-foreground/40 disabled:opacity-40">
            <FileSpreadsheet className="size-4" /> Excel (uma aba por tabela)
          </button>
          <button disabled={!isAdmin || busy} onClick={doCsvZip}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-border hover:border-foreground/40 disabled:opacity-40">
            <Download className="size-4" /> CSV (um arquivo por tabela)
          </button>
        </div>
        <div className="text-[11px] text-muted-foreground pt-2 border-t border-border/60">
          O banco já mantém backups automáticos de infraestrutura.
          Este botão gera um backup adicional, sob seu controle, que você pode salvar localmente ou na nuvem da empresa.
        </div>
      </div>

      {isAdmin && <WipeUnitDangerZone />}
      {isAdmin && <WipeDangerZone />}
    </div>
  );
}

function WipeDangerZone() {
  const wipe = useServerFn(wipeAllFinance);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function go() {
    const phrase = prompt('Esta ação apaga TODOS os lançamentos, cadastros e reajustes. Digite "APAGAR" para confirmar:');
    if (phrase !== "APAGAR") return;
    setBusy(true);
    try {
      await wipe();
      toast.success("Todos os dados financeiros foram apagados");
      qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao apagar");
    } finally { setBusy(false); }
  }
  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 space-y-3">
      <div className="flex items-center gap-2">
        <AlertTriangle className="size-4 text-destructive" />
        <h3 className="font-display text-base font-semibold text-destructive">Zona de perigo</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Apaga <strong>todos os lançamentos mensais</strong>, <strong>cadastros recorrentes</strong> e <strong>histórico de reajustes</strong> de todas as unidades. Unidades, perfis e papéis são preservados. Gere um backup antes.
      </p>
      <button onClick={go} disabled={busy}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50">
        <Trash2 className="size-4" /> {busy ? "Apagando…" : "Apagar todos os dados financeiros"}
      </button>
    </div>
  );
}

function WipeUnitDangerZone() {
  const fetchUnits = useServerFn(listUnits);
  const wipeUnit = useServerFn(wipeUnitFinance);
  const qc = useQueryClient();
  const { data: units } = useQuery({
    queryKey: ["units-for-wipe"],
    queryFn: () => fetchUnits(),
    staleTime: 60_000,
  });
  const [unitId, setUnitId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!unitId) {
      toast.error("Selecione uma unidade");
      return;
    }
    const unit = units?.find((u) => u.id === unitId);
    const phrase = prompt(
      `Esta ação apaga TODOS os lançamentos, cadastros recorrentes (locação, financiamento, IPTU, entradas) e congelamentos da unidade "${unit?.name ?? unitId}". A unidade, usuários e participações (%) são preservados. Digite "APAGAR" para confirmar:`,
    );
    if (phrase !== "APAGAR") return;
    setBusy(true);
    try {
      await wipeUnit({ data: { unitId } });
      toast.success(`Dados da unidade "${unit?.name ?? unitId}" foram apagados`);
      qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao apagar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 space-y-3">
      <div className="flex items-center gap-2">
        <AlertTriangle className="size-4 text-destructive" />
        <h3 className="font-display text-base font-semibold text-destructive">
          Limpar dados de uma unidade
        </h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Apaga os <strong>lançamentos mensais</strong>, os <strong>cadastros recorrentes</strong> (locação, financiamento, IPTU, entradas) e os <strong>congelamentos</strong> da unidade selecionada.
        A unidade em si, os usuários e as participações (%) são preservados. Gere um backup antes.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={unitId}
          onChange={(e) => setUnitId(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-3 text-sm"
        >
          <option value="">Selecione uma unidade…</option>
          {(units ?? []).map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <button
          onClick={go}
          disabled={busy || !unitId}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
        >
          <Trash2 className="size-4" /> {busy ? "Apagando…" : "Apagar dados da unidade"}
        </button>
      </div>
    </div>
  );
}

