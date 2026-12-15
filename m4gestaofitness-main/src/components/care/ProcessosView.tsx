import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertTriangle, Lock, Pencil, Plus, X, ArrowLeft, Bell } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const CARE = "var(--primary)"; // cor do módulo (Zelo), pelo tema
const CARE_TXT = "var(--primary-tinta)"; // a mesma cor quando é texto

type Rule = {
  id: string;
  key: string;
  nome: string;
  ideal_days: number;
  limite_days: number;
  aviso_days: number;
  material: string | null;
};

type Draft = {
  prazo: number;
  aviso: number;
  tolerancia: number;
  material: string;
  materialShown: boolean;
};

type Mode = "locked" | "editing" | "confirming";

const IMPACT_HINT: Record<string, string> = {
  guias: "recalcula as máquinas de musculação com guias.",
  engraxamento: "recalcula o engraxamento das máquinas de musculação.",
  esteira_preventiva: "recalcula a preventiva das esteiras.",
  esteira_profunda: "recalcula a preventiva profunda das esteiras.",
};

type GrupoId = "musculacao" | "esteira" | "outros";

const GRUPO_POR_KEY: Record<string, GrupoId> = {
  engraxamento: "musculacao",
  guias: "musculacao",
  esteira_preventiva: "esteira",
  esteira_profunda: "esteira",
};

const GRUPOS: Array<{ id: GrupoId; titulo: string; universoKey: string | null; unidade: string }> =
  [
    { id: "musculacao", titulo: "Musculação", universoKey: "musculacao", unidade: "máquinas" },
    { id: "esteira", titulo: "Cardio › Esteira", universoKey: "esteira", unidade: "esteiras" },
    { id: "outros", titulo: "Outros", universoKey: null, unidade: "máquinas" },
  ];

type Coverage = { scope: string; rule_key: string; machines: number };

function GrupoHeader({
  titulo,
  universo,
  unidade,
}: {
  titulo: string;
  universo: number | null;
  unidade: string;
}) {
  return (
    <div className="flex items-center gap-2 pt-2">
      <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: CARE_TXT }}>
        {titulo}
      </span>
      <span
        className="h-px flex-1"
        style={{ background: `color-mix(in srgb, ${CARE} 33%, transparent)` }}
      />
      {universo != null && (
        <span className="text-[11px] text-muted-foreground shrink-0">
          {universo} {unidade}
        </span>
      )}
    </div>
  );
}

function LinhaAlcance({ n }: { n: number | null }) {
  if (n == null) return null;
  return (
    <div className="mt-2 pt-1.5 border-t border-dashed text-[11px]">
      {n === 0 ? (
        <span className="text-destructive">⚠ nenhuma máquina desta unidade recebe esta rotina</span>
      ) : (
        <span className="text-muted-foreground">
          ↳ aplica-se a{" "}
          <span className="font-semibold text-foreground">
            {n} máquina{n === 1 ? "" : "s"}
          </span>{" "}
          nesta unidade
        </span>
      )}
    </div>
  );
}

function friendlyRpcError(msg: string): string {
  if (/forbidden/i.test(msg)) return "Você não tem permissão para alterar processos.";
  if (/aviso_invalido/i.test(msg)) return "O aviso precisa ser entre 0 e o prazo (em dias).";
  if (/limite_menor_que_ideal/i.test(msg)) return "A tolerância não pode ser negativa.";
  if (/ideal_invalido/i.test(msg)) return "O prazo precisa ser no mínimo 1 dia.";
  if (/motivo_obrigatorio/i.test(msg)) return "Informe o motivo da alteração.";
  if (/regra_nao_encontrada/i.test(msg)) return "Processo não encontrado.";
  return msg || "Erro ao salvar";
}

export function ProcessosView({ isAdmin, unitId }: { isAdmin: boolean; unitId?: string | null }) {
  const qc = useQueryClient();
  const rulesQ = useQuery<Rule[]>({
    queryKey: ["care", "maintenance-rules"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_maintenance_rules")
        .select("id, key, nome, ideal_days, limite_days, aviso_days, material")
        .order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as Rule[];
    },
    staleTime: 30_000,
  });

  const proposalsQ = useQuery<any[]>({
    queryKey: ["care", "rule-proposals"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_maintenance_rule_proposals")
        .select("*")
        .eq("status", "pending")
        .order("proposed_at");
      if (error) throw new Error(error.message);
      return (data ?? []) as any[];
    },
    staleTime: 15_000,
  });

  const coverageQ = useQuery<Coverage[]>({
    queryKey: ["care", "process-coverage", unitId],
    enabled: !!unitId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("care_process_coverage_by_unit", {
        p_unit_id: unitId,
      });
      if (error) throw new Error(error.message);
      return (data ?? []) as Coverage[];
    },
    staleTime: 60_000,
  });

  const [mode, setMode] = useState<Mode>("locked");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [reason, setReason] = useState("");
  const [ack, setAck] = useState(false);
  const [saving, setSaving] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const rules = rulesQ.data ?? [];
  const proposals = proposalsQ.data ?? [];

  const cobertura = useMemo(() => {
    const porRegra: Record<string, number> = {};
    const universo: Record<string, number> = {};
    for (const c of coverageQ.data ?? []) {
      if (c.scope === "rule") porRegra[c.rule_key] = c.machines;
      else if (c.scope === "universo") universo[c.rule_key] = c.machines;
    }
    return { porRegra, universo, ativo: !!unitId && !!coverageQ.data };
  }, [coverageQ.data, unitId]);

  const alcanceDe = (key: string): number | null =>
    cobertura.ativo ? (cobertura.porRegra[key] ?? 0) : null;

  const gruposComRegras = useMemo(() => {
    return GRUPOS.map((g) => ({
      ...g,
      regras: rules.filter((r) => (GRUPO_POR_KEY[r.key] ?? "outros") === g.id),
      universo: cobertura.ativo && g.universoKey ? (cobertura.universo[g.universoKey] ?? 0) : null,
    })).filter((g) => g.regras.length > 0);
  }, [rules, cobertura]);

  function startEditing() {
    const next: Record<string, Draft> = {};
    for (const r of rules) {
      next[r.id] = {
        prazo: r.ideal_days,
        aviso: r.aviso_days,
        tolerancia: r.limite_days - r.ideal_days,
        material: r.material ?? "",
        materialShown: !!(r.material && r.material.trim().length > 0),
      };
    }
    setDrafts(next);
    setReason("");
    setAck(false);
    setMode("editing");
  }

  function cancelEditing() {
    setDrafts({});
    setReason("");
    setAck(false);
    setMode("locked");
  }

  const perRuleValidation = useMemo(() => {
    const out: Record<string, { ok: boolean; err?: string }> = {};
    for (const r of rules) {
      const d = drafts[r.id];
      if (!d) {
        out[r.id] = { ok: true };
        continue;
      }
      if (!Number.isFinite(d.prazo) || d.prazo < 1) {
        out[r.id] = { ok: false, err: "O prazo precisa ser ≥ 1 dia." };
      } else if (!Number.isFinite(d.aviso) || d.aviso < 0 || d.aviso > d.prazo) {
        out[r.id] = { ok: false, err: "O aviso deve ficar entre 0 e o prazo." };
      } else if (!Number.isFinite(d.tolerancia) || d.tolerancia < 0) {
        out[r.id] = { ok: false, err: "A tolerância não pode ser negativa." };
      } else {
        out[r.id] = { ok: true };
      }
    }
    return out;
  }, [rules, drafts]);

  const changed = useMemo(() => {
    const items: Array<{
      rule: Rule;
      d: Draft;
      changedPrazo: boolean;
      changedAviso: boolean;
      changedTol: boolean;
      changedMaterial: boolean;
      newMaterial: string;
      oldMaterial: string;
    }> = [];
    for (const r of rules) {
      const d = drafts[r.id];
      if (!d) continue;
      const newMaterial = d.materialShown ? d.material.trim() : "";
      const oldMaterial = (r.material ?? "").trim();
      const changedPrazo = d.prazo !== r.ideal_days;
      const changedAviso = d.aviso !== r.aviso_days;
      const changedTol = d.tolerancia !== r.limite_days - r.ideal_days;
      const changedMaterial = newMaterial !== oldMaterial;
      if (changedPrazo || changedAviso || changedTol || changedMaterial) {
        items.push({
          rule: r,
          d,
          changedPrazo,
          changedAviso,
          changedTol,
          changedMaterial,
          newMaterial,
          oldMaterial,
        });
      }
    }
    return items;
  }, [rules, drafts]);

  const anyInvalid = Object.values(perRuleValidation).some((v) => !v.ok);
  const canReview = mode === "editing" && changed.length > 0 && !anyInvalid;
  const canConfirm = mode === "confirming" && reason.trim().length > 0 && ack && !saving;

  async function saveAll() {
    if (!canConfirm) return;
    setSaving(true);
    try {
      let anyProposed = false;
      let anyApplied = false;
      for (const item of changed) {
        const { data, error } = await (supabase as any).rpc("care_submit_maintenance_rule_change", {
          p_id: item.rule.id,
          p_ideal: item.d.prazo,
          p_limite: item.d.prazo + item.d.tolerancia,
          p_aviso: item.d.aviso,
          p_material: item.d.materialShown ? item.d.material.trim() : "",
          p_reason: reason.trim(),
        });
        if (error) {
          toast.error(`${item.rule.nome}: ${friendlyRpcError(error.message)}`);
          setSaving(false);
          return;
        }
        if (data === "proposed") anyProposed = true;
        else if (data === "applied") anyApplied = true;
      }
      if (anyProposed && !anyApplied) toast.success("Enviado para aprovação do admin");
      else if (anyProposed && anyApplied)
        toast.success("Parte aplicada; parte enviada para aprovação do admin");
      else toast.success("Processos atualizados");
      qc.invalidateQueries({ queryKey: ["care"] });
      qc.invalidateQueries({ queryKey: ["care", "maintenance-rules"] });
      qc.invalidateQueries({ queryKey: ["care", "preventive"] });
      qc.invalidateQueries({ queryKey: ["care", "rule-proposals"] });
      cancelEditing();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  async function decideProposal(id: string, approve: boolean) {
    setDecidingId(id);
    try {
      const { error } = await (supabase as any).rpc("care_decide_maintenance_rule_proposal", {
        p_proposal_id: id,
        p_approve: approve,
        p_note: null,
      });
      if (error) {
        toast.error(friendlyRpcError(error.message));
        return;
      }
      toast.success(approve ? "Proposta aprovada" : "Proposta recusada");
      qc.invalidateQueries({ queryKey: ["care", "rule-proposals"] });
      qc.invalidateQueries({ queryKey: ["care"] });
      qc.invalidateQueries({ queryKey: ["care", "maintenance-rules"] });
      qc.invalidateQueries({ queryKey: ["care", "preventive"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao decidir");
    } finally {
      setDecidingId(null);
    }
  }

  if (rulesQ.isLoading) {
    return <div className="text-sm text-muted-foreground p-4">Carregando processos…</div>;
  }
  if (rulesQ.error) {
    return <div className="text-sm text-destructive p-4">Erro ao carregar processos.</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      {proposals.length > 0 && (
        <div className="rounded-md border bg-card p-3 space-y-2">
          <div className="font-semibold text-sm">Pendentes de aprovação</div>
          <div className="space-y-2">
            {proposals.map((p: any) => {
              const curTol = (p.cur_limite_days ?? 0) - (p.cur_ideal_days ?? 0);
              const propTol = (p.proposed_limite_days ?? 0) - (p.proposed_ideal_days ?? 0);
              const changedPrazo = p.cur_ideal_days !== p.proposed_ideal_days;
              const changedAviso = (p.cur_aviso_days ?? null) !== (p.proposed_aviso_days ?? null);
              const changedTol = curTol !== propTol;
              const curMat = (p.cur_material ?? "").trim();
              const newMat = (p.proposed_material ?? "").trim();
              const changedMat = curMat !== newMat;
              return (
                <div key={p.id} className="rounded-md border bg-background px-3 py-2.5 text-sm">
                  <div className="font-semibold">{p.rule_nome}</div>
                  <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                    {changedPrazo && (
                      <li>
                        Prazo: <span className="font-mono line-through">{p.cur_ideal_days}</span> →{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {p.proposed_ideal_days}
                        </span>{" "}
                        dias
                      </li>
                    )}
                    {changedAviso && (
                      <li>
                        Aviso antes:{" "}
                        <span className="font-mono line-through">{p.cur_aviso_days ?? "—"}</span> →{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {p.proposed_aviso_days}
                        </span>{" "}
                        dias
                      </li>
                    )}
                    {changedTol && (
                      <li>
                        Vira vencida (após o prazo):{" "}
                        <span className="font-mono line-through">{curTol}</span> →{" "}
                        <span className="font-mono font-semibold text-foreground">{propTol}</span>{" "}
                        dias
                      </li>
                    )}
                    {changedMat && (
                      <li>
                        Material: <span className="line-through">{curMat || "—"}</span> →{" "}
                        <span className="font-semibold text-foreground">{newMat || "—"}</span>
                      </li>
                    )}
                  </ul>
                  {p.reason && (
                    <div className="text-xs mt-1.5">
                      <span className="text-muted-foreground">Motivo: </span>
                      {p.reason}
                    </div>
                  )}
                  {isAdmin ? (
                    <div className="flex items-center justify-end gap-2 mt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => decideProposal(p.id, false)}
                        disabled={decidingId === p.id}
                      >
                        Recusar
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => decideProposal(p.id, true)}
                        disabled={decidingId === p.id}
                      >
                        Aprovar
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <span
                        className="text-[11px] rounded-full px-2 py-0.5 font-semibold"
                        style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                      >
                        Aguardando aprovação do admin
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {mode === "locked" && (
        <>
          <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
            <AlertTriangle className="size-4 mt-0.5 text-warning shrink-0" />
            <div className="text-foreground/90">
              Alterar processos muda o funcionamento de toda a rede — prazos, avisos e o trabalho
              dos técnicos.
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-lg">Processos de manutenção</h2>
            <Button size="sm" onClick={startEditing}>
              <Pencil className="size-4 mr-1.5" /> Editar processos
            </Button>
          </div>

          <div className="space-y-2">
            {gruposComRegras.map((g) => (
              <div key={g.id} className="space-y-2">
                <GrupoHeader titulo={g.titulo} universo={g.universo} unidade={g.unidade} />
                {g.regras.map((r) => (
                  <div key={r.id} className="rounded-md border bg-card px-3 py-2.5">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Lock className="size-3.5 text-muted-foreground" />
                      <div className="font-semibold text-sm flex-1 min-w-0">{r.nome}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-x-2 gap-y-0.5 flex-wrap justify-end">
                        <span>
                          a cada{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {r.ideal_days}
                          </span>{" "}
                          dias
                        </span>
                        <span className="opacity-40">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Bell className="size-3" /> avisa{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {r.aviso_days}
                          </span>{" "}
                          d antes
                        </span>
                        <span className="opacity-40">·</span>
                        <span>
                          vencida{" "}
                          <span className="font-mono font-semibold text-foreground">
                            +{r.limite_days - r.ideal_days}
                          </span>{" "}
                          d depois
                        </span>
                      </div>
                      {r.material && r.material.trim() && (
                        <span
                          className="text-[11px] rounded-full px-2 py-0.5 font-semibold"
                          style={{ background: `color-mix(in srgb, ${CARE} 13%, transparent)`, color: CARE_TXT }}
                        >
                          {r.material}
                        </span>
                      )}
                    </div>
                    <LinhaAlcance n={alcanceDe(r.key)} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}

      {mode === "editing" && (
        <>
          <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
            <AlertTriangle className="size-4 mt-0.5 text-warning shrink-0" />
            <div>Editando processos. Alterações só serão aplicadas após revisão e confirmação.</div>
          </div>

          <h2 className="font-display font-extrabold text-lg">Editar processos</h2>

          <div className="space-y-3">
            {gruposComRegras.map((g) => (
              <div key={g.id} className="space-y-3">
                <GrupoHeader titulo={g.titulo} universo={g.universo} unidade={g.unidade} />
                {g.regras.map((r) => {
                  const d = drafts[r.id];
                  if (!d) return null;
                  const val = perRuleValidation[r.id];
                  const isFocus =
                    d.prazo !== r.ideal_days ||
                    d.aviso !== r.aviso_days ||
                    d.tolerancia !== r.limite_days - r.ideal_days ||
                    (d.materialShown ? d.material.trim() : "") !== (r.material ?? "").trim();
                  const avisoDia = Math.max(0, (d.prazo || 0) - (d.aviso || 0));
                  const vencidaDia = (d.prazo || 0) + (d.tolerancia || 0);
                  return (
                    <div
                      key={r.id}
                      className={cn(
                        "rounded-md border bg-card px-3 py-3 space-y-2",
                        isFocus && "border-2",
                      )}
                      style={isFocus ? { borderColor: CARE } : undefined}
                    >
                      <div className="font-semibold text-sm">{r.nome}</div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        <label className="flex items-center gap-1.5">
                          <span className="font-medium">Prazo</span> · a cada
                          <Input
                            type="number"
                            min={1}
                            inputMode="numeric"
                            value={d.prazo}
                            onChange={(e) =>
                              setDrafts((s) => ({
                                ...s,
                                [r.id]: { ...d, prazo: parseInt(e.target.value || "0", 10) },
                              }))
                            }
                            className="h-8 w-20 font-mono"
                          />
                          dias
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span className="font-medium">Aviso</span>
                          <Input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={d.aviso}
                            onChange={(e) =>
                              setDrafts((s) => ({
                                ...s,
                                [r.id]: { ...d, aviso: parseInt(e.target.value || "0", 10) },
                              }))
                            }
                            className="h-8 w-20 font-mono"
                          />
                          dias antes
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span className="font-medium">Vira vencida</span>
                          <Input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={d.tolerancia}
                            onChange={(e) =>
                              setDrafts((s) => ({
                                ...s,
                                [r.id]: { ...d, tolerancia: parseInt(e.target.value || "0", 10) },
                              }))
                            }
                            className="h-8 w-20 font-mono"
                          />
                          dias depois do prazo
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {d.materialShown ? (
                          <>
                            <span className="text-muted-foreground">Material:</span>
                            <Input
                              value={d.material}
                              onChange={(e) =>
                                setDrafts((s) => ({
                                  ...s,
                                  [r.id]: { ...d, material: e.target.value },
                                }))
                              }
                              className="h-8 w-56"
                              placeholder="ex.: graxa branca"
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() =>
                                setDrafts((s) => ({
                                  ...s,
                                  [r.id]: { ...d, material: "", materialShown: false },
                                }))
                              }
                            >
                              <X className="size-3.5 mr-1" /> Remover
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              setDrafts((s) => ({ ...s, [r.id]: { ...d, materialShown: true } }))
                            }
                          >
                            <Plus className="size-3.5 mr-1" /> Adicionar material
                          </Button>
                        )}
                      </div>

                      {!val.ok ? (
                        <div className="text-[11px] text-destructive">{val.err}</div>
                      ) : (
                        <div className="text-[11px] text-muted-foreground">
                          Verde até o dia {d.prazo} · amarelo {d.prazo}–{vencidaDia} · vermelho
                          depois · aviso no dia {avisoDia}
                          {isFocus && (
                            <>
                              {" "}
                              · Impacto: {IMPACT_HINT[r.key] ?? "recalcula as máquinas afetadas."}
                            </>
                          )}
                        </div>
                      )}
                      <LinhaAlcance n={alcanceDe(r.key)} />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={cancelEditing}>
              Cancelar
            </Button>
            <Button disabled={!canReview} onClick={() => setMode("confirming")}>
              Revisar alterações {changed.length > 0 && `(${changed.length})`}
            </Button>
          </div>
        </>
      )}

      {mode === "confirming" && (
        <>
          <div className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
            <AlertTriangle className="size-4 mt-0.5 text-destructive shrink-0" />
            <div>Isso altera o funcionamento da rede e pode disparar avisos assim que salvar.</div>
          </div>

          <h2 className="font-display font-extrabold text-lg">Revisar alterações</h2>

          <div className="space-y-2">
            {changed.map((c) => {
              const oldTol = c.rule.limite_days - c.rule.ideal_days;
              return (
                <div key={c.rule.id} className="rounded-md border bg-card px-3 py-2.5 text-sm">
                  <div className="font-semibold">{c.rule.nome}</div>
                  <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                    {c.changedPrazo && (
                      <li>
                        Prazo: <span className="font-mono line-through">{c.rule.ideal_days}</span> →{" "}
                        <span className="font-mono font-semibold text-foreground">{c.d.prazo}</span>{" "}
                        dias
                      </li>
                    )}
                    {c.changedAviso && (
                      <li>
                        Aviso antes:{" "}
                        <span className="font-mono line-through">{c.rule.aviso_days}</span> →{" "}
                        <span className="font-mono font-semibold text-foreground">{c.d.aviso}</span>{" "}
                        dias
                      </li>
                    )}
                    {c.changedTol && (
                      <li>
                        Vira vencida (após o prazo):{" "}
                        <span className="font-mono line-through">{oldTol}</span> →{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {c.d.tolerancia}
                        </span>{" "}
                        dias
                      </li>
                    )}
                    {c.changedMaterial && (
                      <li>
                        Material: <span className="line-through">{c.oldMaterial || "—"}</span> →{" "}
                        <span className="font-semibold text-foreground">
                          {c.newMaterial || "—"}
                        </span>
                      </li>
                    )}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 pt-1">
            <label className="text-sm font-semibold">Motivo da alteração (obrigatório)</label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explique por que essas mudanças são necessárias."
              rows={3}
            />
          </div>

          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <Checkbox checked={ack} onCheckedChange={(v) => setAck(!!v)} />
            <span>
              Entendo que isso altera o funcionamento da rede inteira e pode disparar avisos no app.
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setMode("editing")} disabled={saving}>
              <ArrowLeft className="size-4 mr-1.5" /> Voltar
            </Button>
            <Button
              onClick={saveAll}
              disabled={!canConfirm}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              Confirmar alterações
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
