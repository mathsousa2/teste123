import { getLocalUser } from "@/lib/care/localUser";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  UserRound, LogOut, KeyRound, Mail, Users, UserPlus, Shield,
  Building2, ClipboardCheck, XCircle, CheckCircle2, Loader2, ChevronRight,
  Pencil, UserMinus, MailPlus, X, Search, AlertTriangle, ClipboardList,
  ChevronDown, Check, Wrench, Building, Copy, Link2 as LinkIcon, ScanLine,
} from "lucide-react";
import { QrScanner } from "@/components/care/QrScanner";
import { caminhoDoQrDeInventario, parseMachineCode } from "@/lib/care/machineCode";
import {
  fetchAccessRequests, dismissAccessRequest, openInviteFromRequest,
  type CareAccessRequest,
} from "@/lib/care/accessRequests";
import { AgendaView } from "@/components/care/AgendaView";
import { ProcessosView } from "@/components/care/ProcessosView";
import { EtiquetasPanel } from "@/components/care/EtiquetasPanel";
import { useCareGlobalUnit } from "@/components/care/careUnitStore";
import { useMyProfile } from "@/components/app/useMyProfile";
import {
  useCareIdentity, CARE_ROLE_LABEL, CARE_ROLE_SUMMARY, type CareRole,
} from "@/components/care/useCareIdentity";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import {
  createCareInvite, authorizeCareInvite, denyCareInvite, cancelCareInvite,
  listCareMembers, updateCareMember, removeCareMember, resendCareInvite,
  updateCareMemberPhone, adminSetPhoneVerified,
} from "@/lib/care/invite.functions";

import { CareViewAsInline } from "@/components/care/CareViewAsControls";
import { getCareAreas } from "@/lib/care/access.functions";
import { normalizePhoneBR, formatPhoneBR } from "@/lib/care/phone";
import {
  sendPhoneVerificationCode,
  confirmPhoneVerificationCode,
  PHONE_CODE_VERIFICATION_ENABLED,
} from "@/lib/care/phone-verification.functions";

type Unit = { id: string; name: string; code: string };

/* ============================================================
 * Header entry: avatar + Usuários button
 * ============================================================ */

export function CareIdentityHeader({
  units,
  allowed,
  currentUnitId,
  canPickAll,
  locked,
  onPickUnit,
}: {
  units: Unit[];
  allowed?: Unit[];
  currentUnitId?: string | null;
  canPickAll?: boolean;
  locked?: boolean;
  onPickUnit?: (id: string | null) => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [usersOpen, setUsersOpen] = useState(false);
  const [prefillInvite, setPrefillInvite] = useState<InvitePrefill | null>(null);
  const [gestaoOpen, setGestaoOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<null | "unit" | "area">(null);
  const identity = useCareIdentity();
  const profile = useMyProfile();
  const qcSessao = useQueryClient();
  const navigate = useNavigate();
  const globalUnit = useCareGlobalUnit(
    { isAdminOrGG: identity.isAdminOrGG, myUnitIds: identity.myUnitIds, viewAsUnitId: identity.viewAsUnitId },
    units,
  );
  const areasQ = useQuery({
    queryKey: ["care", "my_areas"],
    queryFn: async () => getCareAreas(),
    staleTime: 10 * 60_000,
  });
  const areas = areasQ.data ?? ["equipamentos"];
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  const currentArea: "equipamentos" | "estrutura" =
    pathname.startsWith("/zelo/estrutura") ? "estrutura" : "equipamentos";
  const canSwitchArea = areas.includes("equipamentos") && areas.includes("estrutura");

  const unitList = allowed ?? [];
  const effCurrentUnitId = currentUnitId ?? null;
  const currentUnitLabel = effCurrentUnitId
    ? (unitList.find((u) => u.id === effCurrentUnitId)?.name
        ?? units.find((u) => u.id === effCurrentUnitId)?.name
        ?? "—")
    : (canPickAll ? "Todas as unidades" : (unitList[0]?.name ?? "—"));
  const showUnitRow = unitList.length > 0 && !!onPickUnit;
  const unitExpandable = !locked && (unitList.length > 1 || !!canPickAll);

  const effectiveManage = identity.viewAsActive
    ? (identity.viewAsRole === "gerente_unidade" || identity.viewAsRole === "lider" || identity.viewAsRole === "gerente_geral")
    : false;
  const canSeeGestaoPanel =
    effectiveManage ||
    identity.isAdminOrGG ||
    identity.roles.some((r) => r.role === "gerente_unidade" || r.role === "lider");
  const canSeeProcessosSubtab = effectiveManage || identity.isAdminOrGG;
  const concreteUnitIdForEtiquetas = globalUnit.concreteUnitId || null;
  const canSeeEtiquetasSubtab =
    identity.isAppAdmin ||
    identity.isAdminOrGG ||
    (!!concreteUnitIdForEtiquetas && identity.canManageUnit(concreteUnitIdForEtiquetas));

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<InvitePrefill>).detail;
      if (!detail) return;
      setPrefillInvite(detail);
    };
    const openUsersHandler = () => setUsersOpen(true);
    window.addEventListener("care:prefill-invite", handler as EventListener);
    window.addEventListener("care:open-users", openUsersHandler);
    return () => {
      window.removeEventListener("care:prefill-invite", handler as EventListener);
      window.removeEventListener("care:open-users", openUsersHandler);
    };
  }, []);

  const initials = (profile.data?.display_name || profile.data?.email || "?")
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const realIsAdmin = profile.data?.role === "admin";

  function handleScanQr(raw: string): boolean {
    const txt = (raw ?? "").trim();
    // QR novo do inventário da unidade (D-24): abre a peça no endereço dela
    const doInventario = caminhoDoQrDeInventario(txt);
    if (doInventario) {
      setScanNotice(null);
      setScanOpen(false);
      void navigate({ to: doInventario as string });
      return true;
    }
    const idx = txt.lastIndexOf("/zelo/m/");
    const rawCode = idx >= 0 ? txt.slice(idx + "/zelo/m/".length) : txt;
    const code = rawCode.replace(/^[\s/]+|[\s/]+$/g, "").split(/[?#]/)[0];
    const parsed = parseMachineCode(code);
    if (!parsed) {
      setScanNotice("Esse QR não é de uma máquina do M4 — aponte para a etiqueta");
      return false;
    }
    setScanNotice(null);
    setScanOpen(false);
    void navigate({ to: "/zelo/m/$code", params: { code } });
    return true;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setScanNotice(null); setScanOpen(true); }}
        className="size-9 rounded-full hover:bg-muted flex items-center justify-center transition"
        aria-label="Escanear QR"
      >
        <ScanLine className="size-5" style={{ color: "var(--primary-tinta)" }} />
      </button>
      {scanOpen && (
        <QrScanner
          title="Escanear QR da máquina"
          continueOnUnhandled
          notice={scanNotice}
          onResult={handleScanQr}
          onCancel={() => { setScanOpen(false); setScanNotice(null); }}
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-care-open-users="1"
            className="size-9 rounded-full bg-muted hover:bg-muted/70 text-foreground text-xs font-bold flex items-center justify-center transition"
            aria-label="Meu perfil"
          >
            {initials || <UserRound className="size-4" />}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="truncate">
            {profile.data?.display_name || profile.data?.email || "Meu perfil"}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {showUnitRow && (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (unitExpandable) setOpenSection((s) => (s === "unit" ? null : "unit"));
                }}
                className={cn(
                  "relative flex select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none",
                  unitExpandable && "cursor-pointer focus:bg-accent hover:bg-accent",
                )}
              >
                <Building2 className="size-4 mr-2 text-muted-foreground" />
                <span>Unidade</span>
                <span className="ml-auto flex items-center gap-1 min-w-0">
                  <span className="text-xs text-muted-foreground truncate max-w-[110px]">
                    {currentUnitLabel}
                  </span>
                  {unitExpandable && (
                    <ChevronDown
                      className={cn(
                        "size-3 text-muted-foreground transition-transform",
                        openSection === "unit" && "rotate-180",
                      )}
                    />
                  )}
                </span>
              </div>
              {unitExpandable && openSection === "unit" && (
                <div className="pl-9 pr-2 pb-1">
                  {canPickAll && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onPickUnit?.(null);
                        setOpenSection(null);
                      }}
                      className="w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent text-left"
                    >
                      <span className="flex-1 truncate">Todas as unidades</span>
                      {effCurrentUnitId == null && <Check className="size-3 shrink-0" style={{ color: "var(--primary-tinta)" }} />}
                    </button>
                  )}
                  {unitList.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onPickUnit?.(u.id);
                        setOpenSection(null);
                      }}
                      className="w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent text-left"
                    >
                      <span className="flex-1 truncate">{u.name}</span>
                      {u.id === effCurrentUnitId && <Check className="size-3 shrink-0" style={{ color: "var(--primary-tinta)" }} />}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <div
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (canSwitchArea) setOpenSection((s) => (s === "area" ? null : "area"));
            }}
            className={cn(
              "relative flex select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none",
              canSwitchArea && "cursor-pointer focus:bg-accent hover:bg-accent",
            )}
          >
            {currentArea === "estrutura"
              ? <Building className="size-4 mr-2 text-muted-foreground" />
              : <Wrench className="size-4 mr-2 text-muted-foreground" />}
            <span>Frente</span>
            <span className="ml-auto flex items-center gap-1 min-w-0">
              <span className="text-xs text-muted-foreground truncate max-w-[110px]">
                {currentArea === "estrutura" ? "Estrutura" : "Maquinário"}
              </span>
              {canSwitchArea && (
                <ChevronDown
                  className={cn(
                    "size-3 text-muted-foreground transition-transform",
                    openSection === "area" && "rotate-180",
                  )}
                />
              )}
            </span>
          </div>
          {canSwitchArea && openSection === "area" && (
            <div className="pl-9 pr-2 pb-1">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpenSection(null);
                  navigate({ to: "/zelo/equipamentos" });
                }}
                className="w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent text-left"
              >
                <span className="flex-1 truncate">Maquinário</span>
                {currentArea === "equipamentos" && <Check className="size-3 shrink-0" style={{ color: "var(--primary-tinta)" }} />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpenSection(null);
                  navigate({ to: "/zelo/estrutura" });
                }}
                className="w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent text-left"
              >
                <span className="flex-1 truncate">Estrutura</span>
                {currentArea === "estrutura" && <Check className="size-3 shrink-0" style={{ color: "var(--primary-tinta)" }} />}
              </button>
              {["Ar-condicionado", "TI/Segurança"].map((l) => (
                <div
                  key={l}
                  className="w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm opacity-40 cursor-default"
                >
                  <span className="flex-1 truncate">{l}</span>
                  <span className="text-[10px] text-muted-foreground">em breve</span>
                </div>
              ))}
            </div>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setProfileOpen(true)}>
            <UserRound className="size-4 mr-2" /> Meu perfil
          </DropdownMenuItem>
          {identity.canCreateInvites && (
            <DropdownMenuItem onClick={() => setUsersOpen(true)}>
              <Users className="size-4 mr-2" /> Usuários e convites
            </DropdownMenuItem>
          )}
          {canSeeGestaoPanel && (
            <DropdownMenuItem onClick={() => setGestaoOpen(true)}>
              <ClipboardList className="size-4 mr-2 text-muted-foreground" /> Painel gerencial
            </DropdownMenuItem>
          )}
          {realIsAdmin && (
            <>
              <DropdownMenuSeparator />
              <CareViewAsInline />
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={async () => {
              invalidarIdentidade(qcSessao);
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }}
          >
            <LogOut className="size-4 mr-2" /> Sair da conta
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <MyProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        units={units}
      />
      <UsuariosDialog
        open={usersOpen}
        onOpenChange={setUsersOpen}
        units={units}
      />
      {/* Standalone prefilled invite dialog (triggered by "Criar convite" on access requests) */}
      <NewInviteDialog
        open={!!prefillInvite}
        onOpenChange={(v) => { if (!v) setPrefillInvite(null); }}
        units={units}
        prefill={prefillInvite ?? undefined}
      />
      <GestaoPanelDialog
        open={gestaoOpen}
        onOpenChange={setGestaoOpen}
        unitId={globalUnit.concreteUnitId || null}
        isAdmin={identity.isAppAdmin}
        canSeeProcessos={canSeeProcessosSubtab}
        canSeeEtiquetas={canSeeEtiquetasSubtab}
      />
    </>
  );
}

function GestaoPanelDialog({
  open, onOpenChange, unitId, isAdmin, canSeeProcessos, canSeeEtiquetas,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  unitId: string | null;
  isAdmin: boolean;
  canSeeProcessos: boolean;
  canSeeEtiquetas: boolean;
}) {
  const [sub, setSub] = useState<"agenda" | "processos" | "etiquetas">("agenda");
  useEffect(() => {
    if (sub === "processos" && !canSeeProcessos) setSub("agenda");
    if (sub === "etiquetas" && !canSeeEtiquetas) setSub("agenda");
  }, [sub, canSeeProcessos, canSeeEtiquetas]);
  const tabCls = (active: boolean) =>
    cn(
      "px-3 py-2 text-sm font-semibold border-b-2 -mb-px transition",
      active
        ? "border-foreground text-foreground"
        : "border-transparent text-muted-foreground hover:text-foreground",
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="size-5" /> Painel gerencial
          </DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-1.5 border-b mb-3">
          <button type="button" onClick={() => setSub("agenda")} className={tabCls(sub === "agenda")}>
            Agenda
          </button>
          {canSeeProcessos && (
            <button type="button" onClick={() => setSub("processos")} className={tabCls(sub === "processos")}>
              Processos
            </button>
          )}
          {canSeeEtiquetas && (
            <button type="button" onClick={() => setSub("etiquetas")} className={tabCls(sub === "etiquetas")}>
              Etiquetas
            </button>
          )}
        </div>
        {sub === "agenda" ? (
          <AgendaView unitId={unitId} />
        ) : sub === "processos" && canSeeProcessos ? (
          <ProcessosView isAdmin={isAdmin} unitId={unitId} />
        ) : sub === "etiquetas" && canSeeEtiquetas ? (
          <EtiquetasPanel unitId={unitId} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}


type InvitePrefill = { name: string; email: string; unit_id: string; request_id?: string };

/* ============================================================
 * Meu perfil
 * ============================================================ */

function MyProfileDialog({
  open, onOpenChange, units,
}: { open: boolean; onOpenChange: (v: boolean) => void; units: Unit[] }) {
  const profile = useMyProfile();
  const identity = useCareIdentity();
  const qc = useQueryClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setName(profile.data?.display_name || "");
      setEmail(profile.data?.email || "");
      setPhone(formatPhoneBR((profile.data as any)?.phone) || "");
    }
  }, [open, profile.data]);

  const saveName = useMutation({
    mutationFn: async () => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error("Nome é obrigatório");
      const { data: u } = await getLocalUser();
      if (!u.user) throw new Error("Sessão expirada");
      const { error } = await (supabase as any)
        .from("profiles")
        .update({ display_name: trimmed })
        .eq("id", u.user.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Nome atualizado");
      invalidarIdentidade(qc);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });

  const savePhone = useMutation({
    mutationFn: async () => {
      const trimmed = phone.trim();
      const e164 = trimmed ? normalizePhoneBR(trimmed) : null;
      if (trimmed && !e164) throw new Error("Telefone inválido. Use DDD + número (10 ou 11 dígitos).");
      const { data: u } = await getLocalUser();
      if (!u.user) throw new Error("Sessão expirada");
      const { error } = await (supabase as any)
        .from("profiles")
        .update({ phone: e164 })
        .eq("id", u.user.id);
      if (error) throw new Error(error.message);
      return e164;
    },
    onSuccess: (e164) => {
      toast.success(e164 ? "Telefone atualizado" : "Telefone removido");
      setPhone(e164 ? formatPhoneBR(e164) : "");
      invalidarIdentidade(qc);
      qc.invalidateQueries({ queryKey: ["care", "members"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar telefone"),
  });

  const requestEmailChange = useMutation({
    mutationFn: async () => {
      const trimmed = email.trim();
      if (!trimmed || trimmed === profile.data?.email) throw new Error("Digite um novo e-mail");
      const { error } = await supabase.auth.updateUser({ email: trimmed });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Confirmação enviada para o novo e-mail"),
    onError: (e: any) => toast.error(e?.message ?? "Erro ao alterar e-mail"),
  });

  const roleLines = useMemo(() => {
    if (identity.isAppAdmin) return [{ label: "Administrador", scope: "Todas as unidades" }];
    const unitById = Object.fromEntries(units.map((u) => [u.id, u.name]));
    return identity.roles.map((r) => ({
      label: CARE_ROLE_LABEL[r.role],
      scope: r.unit_id ? unitById[r.unit_id] || "—" : "Todas as unidades",
    }));
  }, [identity, units]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserRound className="size-5" /> Meu perfil
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <div className="flex gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              <Button
                onClick={() => saveName.mutate()}
                disabled={saveName.isPending || !name.trim() || name.trim() === profile.data?.display_name}
              >
                {saveName.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-2">
              Telefone (WhatsApp)
              {(profile.data as any)?.phone && (
                (profile.data as any)?.phone_verified_at ? (
                  <span
                    className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ background: "color-mix(in srgb, var(--positive) 14%, transparent)", color: "var(--positive)", border: "1px solid color-mix(in srgb, var(--positive) 40%, transparent)" }}
                  >
                    verificado
                  </span>
                ) : PHONE_CODE_VERIFICATION_ENABLED ? (
                  <span
                    className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ background: "color-mix(in srgb, var(--primary) 14%, transparent)", color: "var(--primary-tinta)", border: "1px solid color-mix(in srgb, var(--primary) 40%, transparent)" }}
                  >
                    não verificado
                  </span>
                ) : null
              )}
            </Label>
            <div className="flex gap-2">
              <Input
                type="tel"
                inputMode="tel"
                placeholder="(11) 99999-9999"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={24}
              />
              <Button
                onClick={() => savePhone.mutate()}
                disabled={
                  savePhone.isPending ||
                  formatPhoneBR((profile.data as any)?.phone) === phone.trim()
                }
              >
                {savePhone.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Usaremos para enviar avisos por WhatsApp. Formato brasileiro; DDI +55 assumido.
            </p>
            {PHONE_CODE_VERIFICATION_ENABLED && (profile.data as any)?.phone && !(profile.data as any)?.phone_verified_at && (
              <PhoneVerifyInline />
            )}
          </div>


          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><Mail className="size-3.5" /> E-mail</Label>
            <div className="flex gap-2">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} />
              <Button
                variant="outline"
                onClick={() => requestEmailChange.mutate()}
                disabled={requestEmailChange.isPending || !email.trim() || email.trim() === profile.data?.email}
              >
                {requestEmailChange.isPending ? <Loader2 className="size-4 animate-spin" /> : "Alterar"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              A troca só é concluída após confirmação no novo e-mail.
            </p>
          </div>

          <div>
            <Button variant="outline" onClick={() => setPwOpen(true)} className="gap-2">
              <KeyRound className="size-4" /> Trocar senha
            </Button>
          </div>

          <div className="rounded-lg border border-border p-3 space-y-2">
            <div className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Shield className="size-3.5" /> Papel e unidades
            </div>
            {roleLines.length === 0 ? (
              <div className="text-sm text-muted-foreground">Sem papel no Zelo atribuído.</div>
            ) : (
              <ul className="text-sm space-y-1">
                {roleLines.map((r, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{r.scope}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Papel e unidades são definidos pela gestão.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>

      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} email={profile.data?.email || ""} />
    </Dialog>
  );
}

function PhoneVerifyInline() {
  const qc = useQueryClient();
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const sendFn = useServerFn(sendPhoneVerificationCode);
  const confirmFn = useServerFn(confirmPhoneVerificationCode);

  const sendM = useMutation({
    mutationFn: () => sendFn(),
    onSuccess: (r: any) => {
      if (r?.already_verified) {
        toast.success("Telefone já verificado");
        invalidarIdentidade(qc);
        qc.invalidateQueries({ queryKey: ["care", "members"] });
        return;
      }
      setCodeSent(true);
      toast.success("Código enviado por WhatsApp");
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao enviar código"),
  });
  const confirmM = useMutation({
    mutationFn: () => confirmFn({ data: { code: code.trim() } }),
    onSuccess: () => {
      toast.success("Telefone verificado");
      setCode("");
      setCodeSent(false);
      invalidarIdentidade(qc);
      qc.invalidateQueries({ queryKey: ["care", "members"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Código inválido"),
  });

  return (
    <div className="rounded-md border border-border p-3 mt-2 space-y-2">
      {!codeSent ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => sendM.mutate()}
          disabled={sendM.isPending}
        >
          {sendM.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
          Verificar agora
        </Button>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            inputMode="numeric"
            placeholder="000000"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
            className="text-center tracking-[0.4em]"
          />
          <Button
            size="sm"
            onClick={() => confirmM.mutate()}
            disabled={confirmM.isPending || !/^\d{6}$/.test(code.trim())}
          >
            {confirmM.isPending ? <Loader2 className="size-4 animate-spin" /> : "Confirmar"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => sendM.mutate()}
            disabled={sendM.isPending}
          >
            Reenviar
          </Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Enviaremos um código de 6 dígitos por WhatsApp. Válido por 10 minutos.
      </p>
    </div>
  );
}

function VerifyControls({
  userId, verified, isSelf,
}: { userId: string; verified: boolean; isSelf: boolean }) {
  const qc = useQueryClient();
  const fn = useServerFn(adminSetPhoneVerified);
  const mut = useMutation({
    mutationFn: (verify: boolean) => fn({ data: { user_id: userId, verified: verify } }),
    onSuccess: () => {
      toast.success(verified ? "Confirmação removida" : "Telefone confirmado");
      qc.invalidateQueries({ queryKey: ["care", "members"] });
      if (isSelf) invalidarIdentidade(qc);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao alterar confirmação"),
  });
  const label = verified ? "Desfazer confirmação" : "Confirmar telefone";
  const confirmMsg = verified
    ? "Desfazer a confirmação do telefone deste membro?"
    : "Confirmar o telefone deste membro manualmente?";
  return (
    <div className="pt-1">
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          if (window.confirm(confirmMsg)) mut.mutate(!verified);
        }}
        disabled={mut.isPending}
      >
        {mut.isPending ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
        {label}
      </Button>
    </div>
  );
}




function ChangePasswordDialog({
  open, onOpenChange, email,
}: { open: boolean; onOpenChange: (v: boolean) => void; email: string }) {
  const qc = useQueryClient();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");

  useEffect(() => {
    if (!open) { setCurrent(""); setNext(""); setRepeat(""); }
  }, [open]);

  const mut = useMutation({
    mutationFn: async () => {
      if (next.length < 8) throw new Error("A nova senha precisa ter ao menos 8 caracteres");
      if (next !== repeat) throw new Error("As senhas não coincidem");
      if (!email) throw new Error("Sessão inválida");
      const { error: signErr } = await supabase.auth.signInWithPassword({ email, password: current });
      if (signErr) throw new Error("Senha atual incorreta");
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Senha atualizada");
      invalidarIdentidade(qc);
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao trocar senha"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Trocar senha</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Senha atual</Label>
            <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </div>
          <div className="space-y-1.5">
            <Label>Nova senha</Label>
            <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
            <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
          </div>
          <div className="space-y-1.5">
            <Label>Repetir nova senha</Label>
            <Input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => mut.mutate()} disabled={mut.isPending || !current || !next || !repeat}>
            {mut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Trocar senha"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================
 * Usuários (convites + pendências)
 * ============================================================ */

type Invite = {
  id: string; email: string; display_name: string | null; role: CareRole;
  unit_ids: string[]; invited_by: string | null; requires_authorization: boolean;
  authorized_by: string | null; status: string;
  created_at: string; denial_reason: string | null;
  sent_at: string | null; send_error: string | null;
  status_entrega: string | null; entrega_motivo: string | null;
};

type Member = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  phone: string | null;
  phone_verified_at: string | null;
  roles: Array<{ role: string; unit_id: string | null }>;
};

function UsuariosDialog({
  open, onOpenChange, units,
}: { open: boolean; onOpenChange: (v: boolean) => void; units: Unit[] }) {
  const identity = useCareIdentity();
  const qc = useQueryClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | CareRole>("all");

  const invitesQ = useQuery<Invite[]>({
    queryKey: ["care", "invites"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_invites")
        .select("id, email, display_name, role, unit_ids, invited_by, requires_authorization, authorized_by, status, created_at, denial_reason, sent_at, send_error, status_entrega, entrega_motivo")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data as Invite[];
    },
  });

  const membersFn = useServerFn(listCareMembers);
  const membersQ = useQuery<{ members: Member[]; self: string }>({
    queryKey: ["care", "members"],
    enabled: open,
    queryFn: async () => (await membersFn({} as any)) as any,
  });

  const authFn = useServerFn(authorizeCareInvite);
  const denyFn = useServerFn(denyCareInvite);
  const cancelFn = useServerFn(cancelCareInvite);
  const resendFn = useServerFn(resendCareInvite);

  const invalidateInvites = () => qc.invalidateQueries({ queryKey: ["care", "invites"] });
  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["care", "invites"] });
    qc.invalidateQueries({ queryKey: ["care", "members"] });
    qc.invalidateQueries({ queryKey: ["care", "my_roles"] });
  };

  const authorize = useMutation({
    mutationFn: async (id: string) => authFn({ data: { invite_id: id } }),
    onSuccess: (res: any) => {
      if (res?.ok) toast.success("Convite autorizado e enviado");
      else toast.error(res?.erro_envio ? `Autorizado, mas o e-mail não saiu: ${res.erro_envio}` : "Autorizado, mas o e-mail não saiu.");
      invalidateInvites();
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const deny = useMutation({
    mutationFn: async (id: string) => denyFn({ data: { invite_id: id } }),
    onSuccess: () => { toast.success("Convite negado"); invalidateInvites(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => cancelFn({ data: { invite_id: id } }),
    onSuccess: () => { toast.success("Convite cancelado"); invalidateInvites(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });
  const resend = useMutation({
    mutationFn: async (id: string) => resendFn({ data: { invite_id: id } }),
    onSuccess: () => { toast.success("Convite reenviado"); invalidateInvites(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
  const invites = invitesQ.data ?? [];
  const members = membersQ.data?.members ?? [];
  const selfId = membersQ.data?.self ?? "";
  const canAuthorize = identity.isAdminOrGG;

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = norm(search.trim());
  const matchText = (m: Member) =>
    !q || norm(m.display_name ?? "").includes(q) || norm(m.email ?? "").includes(q);
  const matchRole = (m: Member) =>
    roleFilter === "all" || m.roles.some((r) => r.role === roleFilter);
  const filteredMembers = members
    .filter((m) => matchText(m) && matchRole(m))
    .sort((a, b) =>
      (a.display_name ?? a.email ?? "").localeCompare(b.display_name ?? b.email ?? ""),
    );

  const matchInvite = (i: Invite) =>
    (!q || norm(i.display_name ?? "").includes(q) || norm(i.email ?? "").includes(q)) &&
    (roleFilter === "all" || i.role === roleFilter);
  const pendingInvites = invites
    .filter((i) => i.status === "pending_auth" || i.status === "sent")
    .filter(matchInvite);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[760px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5" /> Usuários e convites
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome ou e-mail…"
                className="pl-8 h-9"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as any)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="all">Todos os papéis</option>
              {(Object.keys(CARE_ROLE_LABEL) as CareRole[]).map((r) => (
                <option key={r} value={r}>{CARE_ROLE_LABEL[r]}</option>
              ))}
            </select>
            <Button onClick={() => setInviteOpen(true)} className="gap-2">
              <UserPlus className="size-4" /> Convidar
            </Button>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Users className="size-4" />
              Membros ativos · {filteredMembers.length}
            </h3>
            {membersQ.isLoading ? (
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Carregando…
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="text-sm text-muted-foreground rounded-lg border border-dashed border-border p-4 text-center">
                Nenhum membro encontrado.
              </div>
            ) : (
              <ul className="space-y-2">
                {filteredMembers.map((m) => (
                  <MemberCard
                    key={m.user_id}
                    m={m}
                    unitById={unitById}
                    isSelf={m.user_id === selfId}
                    onEdit={() => setEditing(m)}
                    onRemove={() => setRemoving(m)}
                  />
                ))}
              </ul>
            )}
          </section>

          <AccessRequestsPanel open={open} units={units} />

          <AccessLinksBlock units={units} />


          <section className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <ClipboardCheck className="size-4" />
              Convites pendentes · {pendingInvites.length}
            </h3>
            {pendingInvites.length === 0 ? (
              <div className="text-sm text-muted-foreground rounded-lg border border-dashed border-border p-4 text-center">
                Nenhum convite pendente.
              </div>
            ) : (
              <ul className="space-y-2">
                {pendingInvites.map((i) => (
                  <li
                    key={i.id}
                    className="rounded-lg border border-dashed border-border p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-warning/15 text-warning">
                          <AlertTriangle className="size-3" /> Pendente
                          {i.status === "pending_auth"
                            ? i.authorized_by ? " · autorizado" : " · aguarda autorização"
                            : ""}
                        </span>
                        <InviteEnvioBadge i={i} />
                      </div>
                      <InviteSummary i={i} unitById={unitById} />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {i.status === "pending_auth" && canAuthorize && (
                        <>
                          <Button size="sm" onClick={() => authorize.mutate(i.id)} disabled={authorize.isPending}>
                            <CheckCircle2 className="size-4 mr-1" /> Autorizar
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => deny.mutate(i.id)} disabled={deny.isPending}>
                            <XCircle className="size-4 mr-1" /> Negar
                          </Button>
                        </>
                      )}
                      {(i.status === "sent" || (i.status === "pending_auth" && i.authorized_by)) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resend.mutate(i.id)}
                          disabled={resend.isPending}
                          title="Reenviar convite"
                        >
                          <MailPlus className="size-4 mr-1" /> Reenviar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancel.mutate(i.id)}
                        disabled={cancel.isPending}
                        title="Cancelar convite"
                      >
                        <X className="size-4 mr-1" /> Cancelar
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>

        <NewInviteDialog open={inviteOpen} onOpenChange={setInviteOpen} units={units} />
        <EditMemberDialog
          open={!!editing}
          onOpenChange={(v) => { if (!v) setEditing(null); }}
          member={editing}
          units={units}
          onSaved={invalidateAll}
        />
        <RemoveMemberDialog
          open={!!removing}
          onOpenChange={(v) => { if (!v) setRemoving(null); }}
          member={removing}
          onRemoved={invalidateAll}
        />
      </DialogContent>
    </Dialog>
  );
}

/* -------- Solicitações de acesso (dentro de Usuários e convites) -------- */

function fmtWhen(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

function AccessRequestsPanel({ open, units }: { open: boolean; units: Unit[] }) {
  const qc = useQueryClient();
  const [showHistory, setShowHistory] = useState(false);
  const unitById = Object.fromEntries(units.map((u) => [u.id, u]));

  const pendingQ = useQuery<CareAccessRequest[]>({
    queryKey: ["care", "access-requests", "panel-pending"],
    enabled: open,
    queryFn: async () => fetchAccessRequests(["pending"], null),
  });

  const historyQ = useQuery<CareAccessRequest[]>({
    queryKey: ["care", "access-requests", "panel-history"],
    enabled: open && showHistory,
    queryFn: async () => fetchAccessRequests(["handled", "dismissed"], null),
  });

  const handlerIds = Array.from(
    new Set((historyQ.data ?? []).map((r) => r.handled_by).filter(Boolean) as string[]),
  );
  const handlersQ = useQuery<Record<string, string>>({
    queryKey: ["care", "access-requests", "handlers", handlerIds.join(",")],
    enabled: handlerIds.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles")
        .select("id, display_name, email")
        .in("id", handlerIds);
      if (error) throw new Error(error.message);
      return Object.fromEntries(
        (data ?? []).map((p: any) => [p.id, p.display_name || p.email || "—"]),
      );
    },
  });

  const dismiss = useMutation({
    mutationFn: async (id: string) => dismissAccessRequest(id),
    onSuccess: () => {
      toast.success("Solicitação recusada.");
      qc.invalidateQueries({ queryKey: ["care", "access-requests"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao recusar"),
  });

  const pending = pendingQ.data ?? [];
  const history = historyQ.data ?? [];

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <ClipboardList className="size-4" />
        Solicitações de acesso · {pending.length}
      </h3>
      {pendingQ.isLoading ? (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" /> Carregando…
        </div>
      ) : pending.length === 0 ? (
        <div className="text-sm text-muted-foreground rounded-lg border border-dashed border-border p-4 text-center">
          Nenhuma solicitação pendente.
        </div>
      ) : (
        <ul className="space-y-2">
          {pending.map((r) => (
            <li
              key={r.id}
              className="rounded-lg border border-dashed border-border p-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{r.name}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {r.email}
                  {r.phone ? ` · ${formatPhoneBR(r.phone)}` : ""}
                  {" · "}
                  <Building2 className="size-3 inline -mt-0.5" />{" "}
                  {unitById[r.unit_id]?.name ?? "—"} · {fmtWhen(r.created_at)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button size="sm" onClick={() => openInviteFromRequest(r)}>
                  <UserPlus className="size-4 mr-1" /> Criar convite
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={dismiss.isPending}
                  onClick={() => {
                    if (!window.confirm(`Recusar a solicitação de ${r.name}?`)) return;
                    dismiss.mutate(r.id);
                  }}
                >
                  <X className="size-4 mr-1" /> Recusar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => setShowHistory((v) => !v)}
        className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        {showHistory ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        Ver histórico
      </button>

      {showHistory && (
        historyQ.isLoading ? (
          <div className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" /> Carregando…
          </div>
        ) : history.length === 0 ? (
          <div className="text-sm text-muted-foreground rounded-lg border border-dashed border-border p-3 text-center">
            Nenhuma solicitação tratada.
          </div>
        ) : (
          <ul className="space-y-1.5">
            {history.map((r) => (
              <li key={r.id} className="rounded-md border border-border/60 px-3 py-2">
                <div className="text-sm font-medium truncate">{r.name}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {r.status === "handled" ? "Convite criado" : "Recusada"}
                  {r.handled_by ? ` por ${handlersQ.data?.[r.handled_by] ?? "—"}` : ""}
                  {r.handled_at ? ` · ${fmtWhen(r.handled_at)}` : ""}
                  {" · "}{unitById[r.unit_id]?.name ?? "—"}
                </div>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}

function AccessLinkRow({ unit }: { unit: Unit }) {
  const [copied, setCopied] = useState(false);
  const url = `https://m4gestaofitness.com.br/zelo/solicitar-acesso?unit=${unit.code}`;
  return (
    <li className="flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2">
      <div className="min-w-0 text-sm truncate">{unit.name}</div>
      <Button
        size="sm"
        variant="outline"
        className="shrink-0"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
            toast.success("Link copiado");
          } catch {
            toast.error("Não foi possível copiar");
          }
        }}
      >
        {copied ? <Check className="size-4 mr-1" /> : <Copy className="size-4 mr-1" />}
        Copiar
      </Button>
    </li>
  );
}

function AccessLinksBlock({ units }: { units: Unit[] }) {
  const identity = useCareIdentity();
  const mine = identity.invitableUnits === "all"
    ? units
    : units.filter((u) => (identity.invitableUnits as string[]).includes(u.id));
  if (mine.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <LinkIcon className="size-4" /> Link de solicitação de acesso
      </h3>
      <ul className="space-y-1.5">
        {mine.map((u) => <AccessLinkRow key={u.id} unit={u} />)}
      </ul>
      <p className="text-xs text-muted-foreground">
        Cada unidade tem o seu link — quem abrir já entra com a unidade definida.
      </p>
    </section>
  );
}

function MemberCard({
  m, unitById, isSelf, onEdit, onRemove,
}: {
  m: Member;
  unitById: Record<string, Unit>;
  isSelf: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const identity = useCareIdentity();
  const initials = (m.display_name || m.email || "?")
    .split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  const primaryRole = (m.roles[0]?.role ?? "") as CareRole;
  const roleLabel = primaryRole ? CARE_ROLE_LABEL[primaryRole] : "—";
  const unitNames = primaryRole === "gerente_geral"
    ? "Todas as unidades"
    : Array.from(new Set(m.roles.map((r) => r.unit_id).filter(Boolean) as string[]))
        .map((u) => unitById[u]?.name || "—")
        .join(", ") || "—";

  const RANK: Record<string, number> = {
    admin: 100, gerente_geral: 80, gerente_unidade: 60, lider: 40, tecnico: 20, professor: 20, estagiario: 20,
  };
  const myRank = Math.max(
    identity.isAppAdmin ? 100 : 0,
    ...identity.roles.map((r) => RANK[r.role] ?? 0),
    0,
  );
  const theirRank = Math.max(0, ...m.roles.map((r) => RANK[r.role] ?? 0));
  const canActOnTarget = identity.isAppAdmin || myRank > theirRank;
  const sharesManagedUnit = m.roles.some(
    (r) => r.unit_id && identity.canManageUnit(r.unit_id),
  );
  const canEditPhone = isSelf || identity.isAdminOrGG || sharesManagedUnit;
  const canEdit =
    (isSelf || canActOnTarget) && identity.allowedTargetRoles.length > 0
      ? true
      : canEditPhone; // permitir abrir o diálogo só p/ editar telefone
  const canRemove = canActOnTarget && !isSelf;
  const phonePretty = formatPhoneBR(m.phone);

  return (
    <li className="rounded-lg border border-border p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="size-9 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center shrink-0">
          {initials || <UserRound className="size-4" />}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">
            {m.display_name || m.email || "—"}
            {isSelf && (
              <span className="ml-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                você
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground truncate">
            {m.email ?? "—"} · {roleLabel} ·{" "}
            <Building2 className="size-3 inline -mt-0.5" /> {unitNames}
          </div>
          <div className="text-xs text-muted-foreground truncate flex items-center gap-1.5 flex-wrap">
            <span>Telefone:</span>
            {phonePretty ? (
              <>
                <span>{phonePretty}</span>
                {m.phone_verified_at ? (
                  <span
                    className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ background: "color-mix(in srgb, var(--positive) 14%, transparent)", color: "var(--positive)", border: "1px solid color-mix(in srgb, var(--positive) 40%, transparent)" }}
                  >
                    verificado
                  </span>
                ) : PHONE_CODE_VERIFICATION_ENABLED ? (
                  <span
                    className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ background: "color-mix(in srgb, var(--primary) 14%, transparent)", color: "var(--primary-tinta)", border: "1px solid color-mix(in srgb, var(--primary) 40%, transparent)" }}
                  >
                    não verificado
                  </span>
                ) : null}
              </>
            ) : (
              <span
                className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                style={{ background: "color-mix(in srgb, var(--primary) 14%, transparent)", color: "var(--primary-tinta)", border: "1px solid color-mix(in srgb, var(--primary) 40%, transparent)" }}
              >
                sem telefone
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {canEdit && (
          <Button size="sm" variant="outline" onClick={onEdit} title="Editar papel e unidades">
            <Pencil className="size-4 mr-1" /> Editar
          </Button>
        )}
        {canRemove && (
          <Button size="sm" variant="ghost" onClick={onRemove} title="Remover do Zelo">
            <UserMinus className="size-4 mr-1" /> Remover
          </Button>
        )}
      </div>
    </li>
  );
}

function EditMemberDialog({
  open, onOpenChange, member, units, onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  member: Member | null;
  units: Unit[];
  onSaved: () => void;
}) {
  const identity = useCareIdentity();
  const qc = useQueryClient();
  const [role, setRole] = useState<CareRole | "">("");
  const [unitIds, setUnitIds] = useState<string[]>([]);
  const [phone, setPhone] = useState("");
  const [selfId, setSelfId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await getLocalUser();
      setSelfId(data.user?.id ?? null);
    })();
  }, []);

  useEffect(() => {
    if (open && member) {
      const primary = (member.roles[0]?.role ?? "") as CareRole | "";
      setRole(primary || "");
      setUnitIds(
        Array.from(new Set(member.roles.map((r) => r.unit_id).filter(Boolean) as string[])),
      );
      setPhone(formatPhoneBR(member.phone));
    }
    if (!open) { setRole(""); setUnitIds([]); setPhone(""); }
  }, [open, member]);

  useEffect(() => {
    if (role === "gerente_geral") setUnitIds([]);
  }, [role]);

  const availableRoles = identity.allowedTargetRoles;
  const availableUnits = identity.invitableUnits === "all"
    ? units
    : units.filter((u) => (identity.invitableUnits as string[]).includes(u.id));

  const isSelf = !!member && selfId === member.user_id;
  const sharesManagedUnit = !!member && member.roles.some(
    (r) => r.unit_id && identity.canManageUnit(r.unit_id),
  );
  const canEditPhone = isSelf || identity.isAdminOrGG || sharesManagedUnit;

  const updateFn = useServerFn(updateCareMember);
  const updatePhoneFn = useServerFn(updateCareMemberPhone);

  const mut = useMutation({
    mutationFn: async () => {
      if (!member) throw new Error("Sem membro");
      if (!role) throw new Error("Escolha um papel");
      if (role !== "gerente_geral" && unitIds.length === 0)
        throw new Error("Selecione ao menos uma unidade");
      return updateFn({
        data: { user_id: member.user_id, role, unit_ids: role === "gerente_geral" ? [] : unitIds },
      });
    },
    onSuccess: () => {
      toast.success("Membro atualizado");
      onSaved();
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });

  const phoneMut = useMutation({
    mutationFn: async () => {
      if (!member) throw new Error("Sem membro");
      const trimmed = phone.trim();
      const e164 = trimmed ? normalizePhoneBR(trimmed) : null;
      if (trimmed && !e164) throw new Error("Telefone inválido. Use DDD + número (10 ou 11 dígitos).");
      await updatePhoneFn({ data: { user_id: member.user_id, phone: e164 } });
      return e164;
    },
    onSuccess: (e164) => {
      toast.success(e164 ? "Telefone atualizado" : "Telefone removido");
      setPhone(e164 ? formatPhoneBR(e164) : "");
      qc.invalidateQueries({ queryKey: ["care", "members"] });
      if (isSelf) invalidarIdentidade(qc);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar telefone"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="size-5" /> Editar membro
          </DialogTitle>
        </DialogHeader>

        {member && (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">
              {member.display_name || member.email}
            </div>

            <div className="space-y-1.5">
              <Label>Papel</Label>
              <div className="flex flex-wrap gap-2">
                {availableRoles.length === 0 && (
                  <span className="text-sm text-muted-foreground">
                    Você não pode alterar o papel deste membro.
                  </span>
                )}
                {availableRoles.map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setRole(r)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-sm border transition",
                      role === r
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    {CARE_ROLE_LABEL[r]}
                  </button>
                ))}
              </div>
            </div>

            {role && role !== "gerente_geral" && (
              <div className="space-y-1.5">
                <Label>Unidade(s)</Label>
                <div className="flex flex-wrap gap-2">
                  {availableUnits.map((u) => {
                    const on = unitIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          setUnitIds((prev) => on ? prev.filter((x) => x !== u.id) : [...prev, u.id])
                        }
                        className={cn(
                          "px-3 py-1.5 rounded-full text-sm border transition inline-flex items-center gap-1.5",
                          on
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border hover:bg-muted",
                        )}
                      >
                        <Building2 className="size-3.5" /> {u.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {role && (
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-1 flex items-center gap-1.5">
                  <Shield className="size-3.5" /> Resumo do acesso
                </div>
                <p className="text-sm">{CARE_ROLE_SUMMARY[role]}</p>
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-border">
              <Label>Telefone (WhatsApp)</Label>
              <div className="flex gap-2">
                <Input
                  type="tel"
                  inputMode="tel"
                  placeholder="(11) 99999-9999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!canEditPhone}
                  maxLength={24}
                />
                <Button
                  variant="outline"
                  onClick={() => phoneMut.mutate()}
                  disabled={
                    !canEditPhone ||
                    phoneMut.isPending ||
                    formatPhoneBR(member?.phone) === phone.trim()
                  }
                >
                  {phoneMut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
                </Button>
              </div>
              {canEditPhone && member?.phone && (
                <VerifyControls
                  userId={member.user_id}
                  verified={!!member.phone_verified_at}
                  isSelf={isSelf}
                />
              )}
              {!canEditPhone && (
                <p className="text-xs text-muted-foreground">
                  Você não tem permissão para editar o telefone deste membro.
                </p>
              )}
            </div>

          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            onClick={() => mut.mutate()}
            disabled={mut.isPending || !role || availableRoles.length === 0}
          >
            {mut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveMemberDialog({
  open, onOpenChange, member, onRemoved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  member: Member | null;
  onRemoved: () => void;
}) {
  const removeFn = useServerFn(removeCareMember);
  const mut = useMutation({
    mutationFn: async () => {
      if (!member) throw new Error("Sem membro");
      return removeFn({ data: { user_id: member.user_id } });
    },
    onSuccess: () => {
      toast.success("Membro removido do Zelo");
      onRemoved();
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao remover"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserMinus className="size-5" /> Remover do Zelo
          </DialogTitle>
        </DialogHeader>
        {member && (
          <div className="text-sm space-y-2">
            <p>
              Remover <strong>{member.display_name || member.email}</strong> do M4 Zelo?
            </p>
            <p className="text-muted-foreground text-xs">
              Isso apaga apenas os papéis do Zelo do usuário. A conta na plataforma e o acesso ao
              Finance não são afetados.
            </p>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            variant="destructive"
            onClick={() => mut.mutate()}
            disabled={mut.isPending}
          >
            {mut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Remover"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** O que aconteceu com o e-mail deste convite — sem promessa que não se cumpriu. */
function InviteEnvioBadge({ i }: { i: Invite }) {
  const chip = "inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full";
  if (i.send_error) {
    return (
      <span className={`${chip} bg-destructive/15 text-destructive`} title={i.send_error}>
        <XCircle className="size-3" /> E-mail não saiu
      </span>
    );
  }
  if (i.status_entrega === "bounced" || i.status_entrega === "complained") {
    return (
      <span className={`${chip} bg-destructive/15 text-destructive`} title={i.entrega_motivo ?? undefined}>
        <XCircle className="size-3" /> {i.status_entrega === "bounced" ? "Devolvido" : "Marcado como spam"}
      </span>
    );
  }
  if (i.status_entrega === "delivered") {
    return (
      <span className={`${chip} bg-positive/15 text-positive`}>
        <CheckCircle2 className="size-3" /> Entregue
      </span>
    );
  }
  if (i.sent_at) {
    return (
      <span className={`${chip} bg-muted text-muted-foreground`}
        title={new Date(i.sent_at).toLocaleString("pt-BR")}>
        <MailPlus className="size-3" /> Enviado
      </span>
    );
  }
  return null;
}


function InviteSummary({ i, unitById }: { i: Invite; unitById: Record<string, Unit> }) {
  const unitNames = i.role === "gerente_geral"
    ? "Todas as unidades"
    : i.unit_ids.map((u) => unitById[u]?.name || "—").join(", ");
  const when = new Date(i.created_at).toLocaleDateString("pt-BR");
  return (
    <div className="min-w-0">
      <div className="text-sm font-medium truncate">{i.display_name || i.email}</div>
      <div className="text-xs text-muted-foreground truncate">
        {i.email} · {CARE_ROLE_LABEL[i.role]} · <Building2 className="size-3 inline -mt-0.5" /> {unitNames} · {when}
      </div>
      {i.denial_reason && (
        <div className="text-xs text-destructive mt-0.5">Negado: {i.denial_reason}</div>
      )}
    </div>
  );
}



function NewInviteDialog({
  open, onOpenChange, units, prefill,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  units: Unit[];
  prefill?: { name: string; email: string; unit_id: string; request_id?: string };
}) {
  const identity = useCareIdentity();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CareRole | "">("");
  const [unitIds, setUnitIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) { setName(""); setEmail(""); setRole(""); setUnitIds([]); return; }
    if (prefill) {
      setName(prefill.name ?? "");
      setEmail(prefill.email ?? "");
      setUnitIds(prefill.unit_id ? [prefill.unit_id] : []);
      setRole("professor");
    }
  }, [open, prefill]);

  const prevRoleRef = useRef<CareRole | "">("");
  useEffect(() => {
    // Resetar seleção de unidade ao TROCAR de papel (não na inicialização/prefill).
    if (prevRoleRef.current && prevRoleRef.current !== role) {
      setUnitIds([]);
    }
    prevRoleRef.current = role;
  }, [role]);

  const availableRoles = identity.allowedTargetRoles;
  const availableUnits = identity.invitableUnits === "all"
    ? units
    : units.filter((u) => (identity.invitableUnits as string[]).includes(u.id));

  const createFn = useServerFn(createCareInvite);
  const mut = useMutation({
    mutationFn: async () => {
      if (!role) throw new Error("Escolha um papel");
      if (role !== "gerente_geral" && unitIds.length === 0) throw new Error("Selecione ao menos uma unidade");
      const res = await createFn({
        data: {
          email: email.trim(),
          display_name: name.trim(),
          role,
          unit_ids: role === "gerente_geral" ? [] : unitIds,
        },
      });
      if (prefill?.request_id) {
        const { data: u } = await getLocalUser();
        await (supabase as any)
          .from("care_access_requests")
          .update({
            status: "handled",
            handled_by: u.user?.id ?? null,
            handled_at: new Date().toISOString(),
          })
          .eq("id", prefill.request_id);
      }
      return res;
    },
    onSuccess: (res: any) => {
      if (res?.requires_authorization) toast.success("Convite criado — aguardando autorização do gerente geral");
      else if (res?.enviado) toast.success("Convite enviado");
      else toast.error(res?.erro_envio ? `Convite criado, mas o e-mail não saiu: ${res.erro_envio}` : "Convite criado, mas o e-mail não saiu.");
      qc.invalidateQueries({ queryKey: ["care", "invites"] });
      qc.invalidateQueries({ queryKey: ["care", "access-requests"] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao convidar"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5" /> Novo convite
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome completo</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </div>
          <div className="space-y-1.5">
            <Label>E-mail</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} />
          </div>

          <div className="space-y-1.5">
            <Label>Papel</Label>
            <div className="flex flex-wrap gap-2">
              {availableRoles.length === 0 && (
                <span className="text-sm text-muted-foreground">Você não pode convidar novos usuários.</span>
              )}
              {availableRoles.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRole(r)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-sm border transition",
                    role === r
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border hover:bg-muted",
                  )}
                >
                  {CARE_ROLE_LABEL[r]}
                </button>
              ))}
            </div>
          </div>

          {role && role !== "gerente_geral" && (
            <div className="space-y-1.5">
              <Label>Unidade(s)</Label>
              <div className="flex flex-wrap gap-2">
                {availableUnits.map((u) => {
                  const on = unitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setUnitIds((prev) => on ? prev.filter((x) => x !== u.id) : [...prev, u.id])
                      }
                      className={cn(
                        "px-3 py-1.5 rounded-full text-sm border transition inline-flex items-center gap-1.5",
                        on
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border hover:bg-muted",
                      )}
                    >
                      <Building2 className="size-3.5" /> {u.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {role && (
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-1 flex items-center gap-1.5">
                <Shield className="size-3.5" /> Resumo do acesso
              </div>
              <p className="text-sm">{CARE_ROLE_SUMMARY[role]}</p>
              {identity.liderNeedsAuth && (
                <p className="text-xs text-warning mt-2 flex items-center gap-1.5">
                  <ChevronRight className="size-3.5" />
                  Como líder, seu convite ficará aguardando autorização do gerente geral.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            onClick={() => mut.mutate()}
            disabled={
              mut.isPending || !name.trim() || !email.trim() || !role ||
              (role !== "gerente_geral" && unitIds.length === 0)
            }
          >
            {mut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Enviar convite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
