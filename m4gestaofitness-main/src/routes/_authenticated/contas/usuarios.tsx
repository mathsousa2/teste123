import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, ShieldOff, ShieldAlert, CheckCircle2, Building2, UserCog, KeyRound, UserPlus, Trash2, Link2, Mail, MailWarning, MailCheck, Clock3, KeyRound as KeyRoundIcon, Archive, Gavel } from "lucide-react";
import { toast } from "sonner";
import {
  listAllUsers, approveUser, changeUserRole, setDiretor, revokeUser,
  listUserUnitsAdmin, setUserUnits, adminUpdateUserProfile, revokeFinanceAccess, listUserModules, type UserModules,
  getUserAuthInfo, adminUpdateUserCredentials, convidarParaFinance,
  listOrphanProfiles, deleteOrphanProfile, gerarLinkConvite, reenviarConviteFinance, listConviteStatus, type ConviteStatus,
  type AppRole, type AccountStatus, type Gender, type UserAuthInfo,
} from "@/lib/finance/users.functions";
import { listUnits } from "@/lib/finance/entries.functions";
import { mostrarAcoesDeConvite, semSenhaAposEntrar } from "@/lib/finance/conviteReenvio";
import { useMyProfile } from "@/components/app/useMyProfile";
import { NativeSelect } from "@/components/app/NativeSelect";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { avisosDeParticipacao, usuariosVisiveis } from "@/lib/finance/avisosParticipacaoTela";

export const Route = createFileRoute("/_authenticated/contas/usuarios")({
  head: () => ({ meta: [{ title: "Usuários — M4 Contas" }] }),
  component: UsuariosPage,
});

const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Administrador",
  // ⭐ «Direção», e não «Diretor»/«Diretora»: em português o gênero muda com
  //    a palavra, e rótulo de papel não sabe de quem vai ser. É o §3.1 do
  //    CLAUDE.md — onde o texto pode ser neutro, neutro ganha. E é o nome
  //    que o próprio código já usa («aba da DIREÇÃO», no AppShell).
  diretor: "Direção",
  manager: "Gestor",
  socio_investidor: "Sócio-investidor",
  viewer: "Investidor",
};
/** Papéis oferecidos ao convidar, reativar e trocar papel — fonte única. */
const ROLE_OPCOES: AppRole[] = ["viewer", "socio_investidor", "manager", "diretor", "admin"];
const ROLE_HELP: Record<AppRole, string> = {
  diretor:
    "Vê e opera o mesmo que o administrador — lançamentos, cadastros, conciliação e as telas de leitura — e é quem decide os pedidos de correção que vêm do M4 Acordo. Não abre o menu de administração: integrações, usuários, unidades e backup ficam de fora.",
  viewer:
    "Só leitura do portal da unidade dele: resultado do mês e histórico. Não vê simulador, não vê plano de amortização e não altera nada.",
  socio_investidor:
    "Vê o resultado das unidades dele, os financiamentos, o simulador de amortização e o plano com export (PDF/Excel). Não cadastra, não edita lançamento, não convida ninguém, não salva plano oficial e não registra amortização.",
  manager:
    "Opera o dia a dia da unidade: lançamentos, cadastros, financiamentos, simulador, plano vigente e registro de amortização. Não gerencia usuários nem enxerga o consolidado da rede.",
  admin:
    "Acesso total: todas as unidades e o consolidado, além de usuários, unidades, backup e integrações.",
};
/** Papéis que têm participação (%) na unidade. */
const temParticipacao = (r: AppRole | null | undefined) => r === "viewer" || r === "socio_investidor";
/**
 * Status de CONTA exibidos no Finance. O Finance não aprova nem nega conta
 * (isso é do Care / cadastro): aqui a conta ou está ativa ou suspensa.
 */
type StatusVisivel = Extract<AccountStatus, "approved" | "suspended">;
const STATUS_META: Record<StatusVisivel, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  approved: { label: "Ativo", icon: CheckCircle2, color: "var(--positive)" },
  suspended: { label: "Suspenso", icon: ShieldAlert, color: "var(--muted-foreground)" },
};

type UnitLite = { id: string; name: string; color: string };
type UnitAssign = { unitId: string; pct: number; espelhaDe?: string | null };

function UsuariosPage() {
  const { data: me } = useMyProfile();
  const qc = useQueryClient();
  const listFn = useServerFn(listAllUsers);
  const approveFn = useServerFn(approveUser);
  const changeFn = useServerFn(changeUserRole);
  const diretorFn = useServerFn(setDiretor);
  const revokeFn = useServerFn(revokeUser);
  const revokeFinanceFn = useServerFn(revokeFinanceAccess);
  const userModulesFn = useServerFn(listUserModules);
  const unitsFn = useServerFn(listUnits);
  const userUnitsFn = useServerFn(listUserUnitsAdmin);
  const setUnitsFn = useServerFn(setUserUnits);
  const adminUpdateFn = useServerFn(adminUpdateUserProfile);
  const authInfoFn = useServerFn(getUserAuthInfo);
  const credsFn = useServerFn(adminUpdateUserCredentials);
  const convidarFn = useServerFn(convidarParaFinance);
  const linkConviteFn = useServerFn(gerarLinkConvite);
  const conviteStatusFn = useServerFn(listConviteStatus);
  const reenviarConviteFn = useServerFn(reenviarConviteFinance);

  const [filter, setFilter] = useState<StatusVisivel | "all" | "archived">("all");
  const [confirmar, setConfirmar] = useState<{ titulo: string; texto: string; rotulo: string; acao: () => void } | null>(null);
  const [approveTarget, setApproveTarget] = useState<{ id: string; name: string; currentUnits: UnitAssign[] } | null>(null);
  const [editUnitsTarget, setEditUnitsTarget] = useState<{ id: string; name: string; role: AppRole; currentUnits: UnitAssign[] } | null>(null);
  const [editProfileTarget, setEditProfileTarget] = useState<{ id: string; name: string; gender: Gender | null } | null>(null);
  const [credsTarget, setCredsTarget] = useState<{ id: string; name: string } | null>(null);
  const [convidarOpen, setConvidarOpen] = useState(false);
  // Depois de enviar: oferecer o link direto, porque e-mail pode não chegar.
  const [enviadoPara, setEnviadoPara] = useState<string | null>(null);
  const [copiandoLink, setCopiandoLink] = useState<string | null>(null);
  const [reenviando, setReenviando] = useState<string | null>(null);
  // Conta já existente (ex.: pessoa do Care): confirmar antes de conceder o Finance.
  type ConvitePayload = { email: string; displayName: string; role: AppRole; unitIds: string[]; pcts: number[]; confirmarContaExistente?: boolean };
  const [confirmarConvite, setConfirmarConvite] = useState<{ aviso: string; payload: ConvitePayload } | null>(null);

  /**
   * O link é credencial: vai direto para a área de transferência e não é
   * guardado em estado, log ou tela.
   */
  const copiarLink = async (email: string) => {
    setCopiandoLink(email);
    try {
      const r = await linkConviteFn({ data: { email } });
      await navigator.clipboard.writeText(r.link);
      toast.success("Link copiado", {
        description: "É de uso único e expira. Quem tiver o link entra na conta — mande direto para a pessoa, nunca em grupo.",
        duration: 9000,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível copiar o link.");
    } finally {
      setCopiandoLink(null);
    }
  };

  /**
   * UMA AÇÃO SÓ. O GoTrue guarda UM token por pessoa: quem gera um link mata o
   * anterior. Por isso enviar e copiar são o MESMO clique, com o MESMO token —
   * dois botões que se sabotavam não deveriam existir.
   * Não altera papel, unidades nem cadastro — só manda de novo.
   */
  const reenviarConvite = async (userId: string, email: string) => {
    setReenviando(userId);
    try {
      const r = await reenviarConviteFn({ data: { userId } });
      let copiou = false;
      if (r.link) {
        try { await navigator.clipboard.writeText(r.link); copiou = true; } catch { /* sem clipboard */ }
      }
      toast.success(`Convite enviado para ${r.email}.`, {
        description: copiou
          ? "O MESMO link foi copiado para a área de transferência. Ele é de uso único, dá acesso a quem o tiver e o link anterior desta pessoa deixou de valer."
          : "O link anterior desta pessoa deixou de valer. Não foi possível copiar o link automaticamente.",
        duration: 9000,
      });
      qc.invalidateQueries({ queryKey: ["conviteStatus"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível reenviar o convite.");
    } finally {
      setReenviando(null);
    }
  };


  const { data: users = [], isLoading } = useQuery({
    queryKey: ["allUsers"],
    queryFn: () => listFn(),
    enabled: me?.isAdmin === true,
  });
  const { data: units = [] } = useQuery<UnitLite[]>({
    queryKey: ["units"],
    queryFn: () => unitsFn(),
    enabled: me?.isAdmin === true,
  });
  const { data: userModules = {} } = useQuery<UserModules>({
    queryKey: ["userModules"],
    queryFn: () => userModulesFn(),
    enabled: me?.isAdmin === true,
  });
  const { data: userUnitsMap = {} } = useQuery<Record<string, Array<{ unitId: string; pct: number; espelhaDe: string | null; archived: boolean; nome: string }>>>({
    queryKey: ["userUnitsAdmin"],
    queryFn: () => userUnitsFn(),
    enabled: me?.isAdmin === true,
  });
  const { data: conviteStatus = [] } = useQuery<ConviteStatus[]>({
    queryKey: ["conviteStatus"],
    queryFn: () => conviteStatusFn(),
    enabled: me?.isAdmin === true,
  });
  const conviteMap: Record<string, ConviteStatus> = {};
  conviteStatus.forEach((c) => { conviteMap[c.email] = c; });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["allUsers"] });
    qc.invalidateQueries({ queryKey: ["userUnitsAdmin"] });
    qc.invalidateQueries({ queryKey: ["userModules"] });
    qc.invalidateQueries({ queryKey: ["conviteStatus"] });
  };

  const approveM = useMutation({
    mutationFn: (v: { userId: string; role: AppRole; unitIds: string[]; pcts: number[] }) => approveFn({ data: v }),
    onSuccess: () => { toast.success("Usuário aprovado."); refresh(); setApproveTarget(null); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const changeM = useMutation({
    mutationFn: (v: { userId: string; role: AppRole }) => changeFn({ data: v }),
    onSuccess: () => { toast.success("Papel atualizado."); refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const diretorM = useMutation({
    mutationFn: (v: { userId: string; ligado: boolean }) => diretorFn({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.ligado ? "Agora decide as correções do M4 Acordo." : "Não decide mais as correções.");
      refresh();
    },
    // A mensagem vem da função do banco e já explica o porquê da recusa.
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const convidarM = useMutation({
    mutationFn: (v: ConvitePayload) => convidarFn({ data: v }),
    onSuccess: (r, v) => {
      if (r && r.precisaConfirmar) {
        setConfirmarConvite({ aviso: r.aviso ?? "Esta pessoa já tem conta. Continuar?", payload: v });
        return;
      }
      toast.success("Convite enviado e acesso concedido.");
      refresh();
      qc.invalidateQueries({ queryKey: ["orphanProfiles"] });
      setConvidarOpen(false);
      setConfirmarConvite(null);
      setEnviadoPara(v.email.trim().toLowerCase());
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const revokeM = useMutation({
    mutationFn: (v: { userId: string }) => revokeFn({ data: v }),
    onSuccess: () => { toast.success("Conta suspensa."); refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const revokeFinanceM = useMutation({
    mutationFn: (v: { userId: string }) => revokeFinanceFn({ data: v }),
    onSuccess: () => { toast.success("Acesso ao M4 Contas removido."); refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const setUnitsM = useMutation({
    mutationFn: (v: { userId: string; unitIds: string[]; pcts: number[]; espelhos?: (string | null)[] }) => setUnitsFn({ data: v }),
    onSuccess: () => { toast.success("Unidades atualizadas."); refresh(); setEditUnitsTarget(null); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const editProfileM = useMutation({
    mutationFn: (v: { userId: string; displayName: string; gender: Gender }) => adminUpdateFn({ data: v }),
    onSuccess: () => { toast.success("Dados atualizados."); refresh(); setEditProfileTarget(null); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  if (me && !me.isAdmin) {
    return <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Apenas administradores podem acessar esta área.</div>;
  }

  // Cota espelhada: quem pode ser apontado como dono da mesma cota, por unidade.
  const nomePorId = new Map(users.map((u) => [u.id, u.display_name || u.email || "usuário"]));
  const sociosPorUnidade: Record<string, Array<{ id: string; name: string; pct: number; espelhaDe: string | null; archived: boolean }>> = {};
  Object.entries(userUnitsMap).forEach(([userId, lista]) => {
    lista.forEach((ua) => {
      (sociosPorUnidade[ua.unitId] ??= []).push({
        id: userId,
        name: nomePorId.get(userId) ?? ua.nome ?? "usuário",
        pct: ua.pct,
        espelhaDe: ua.espelhaDe ?? null,
        archived: ua.archived ?? false,
      });
    });
  });
  const avisosParticipacao = avisosDeParticipacao(units, sociosPorUnidade);

  const visiveis = usuariosVisiveis(users);
  const arquivados = users.filter((u) => u.archived);
  const filtered =
    filter === "archived" ? arquivados
      : filter === "all" ? visiveis
        : visiveis.filter((u) => u.status === filter);
  const counts: Record<StatusVisivel | "all" | "archived", number> = {
    all: visiveis.length,
    approved: visiveis.filter((u) => u.status === "approved").length,
    suspended: visiveis.filter((u) => u.status === "suspended").length,
    archived: arquivados.length,
  };


  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold uppercase tracking-tight">Usuários e acessos</h1>
          <p className="text-sm text-muted-foreground">
            O acesso ao M4 Contas é somente por convite. Aqui você convida, define papéis e controla as unidades visíveis a cada pessoa.
          </p>
        </div>
        <button
          onClick={() => setConvidarOpen(true)}
          className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold inline-flex items-center gap-1.5"
        >
          <UserPlus className="size-4" /> Convidar
        </button>
      </div>


      {avisosParticipacao.length > 0 && (
        <div className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-xs text-foreground space-y-1">
          {avisosParticipacao.map((a) => (
            <div key={a}>{a}</div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(["approved", "suspended", "all", "archived"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs border transition-colors",
              filter === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {s === "all" ? "Todos" : s === "archived" ? "Arquivados" : STATUS_META[s].label} <span className="opacity-60 ml-1">{counts[s]}</span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead className="bg-surface text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Usuário</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Papel</th>
                <th className="text-left px-4 py-3">Unidades</th>
                <th className="text-left px-4 py-3">Cadastrado</th>
                <th className="text-right px-4 py-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Carregando…</td></tr>
              )}
              {!isLoading && filtered.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Nenhum usuário neste filtro.</td></tr>
              )}
              {filtered.map((u) => {
                // Arquivado: fora da lista normal, mas com as duas ações que
                // tornam a situação resolvível — remover do Finance (que apaga a
                // participação) e editar unidades.
                const arquivado = u.archived;
                const isApproved = u.status === "approved" && !arquivado;
                const meta = STATUS_META[u.status === "approved" ? "approved" : "suspended"];
                const Icon = meta.icon;
                const myUnits = userUnitsMap[u.id] ?? [];
                const isSelf = u.id === me?.id;
                const conv = u.email ? conviteMap[u.email.toLowerCase()] : undefined;
                // Só interessa em quem ainda não entrou: depois de entrar, o
                // convite virou história.
                const pendente = !!conv && !conv.entrou && conv.entrega !== "sem_convite";
                // Entrou pelo link e nunca criou senha: estado próprio, não é
                // "ainda não entrou" — e é quem mais precisa de reenvio.
                const semSenha = !!conv && semSenhaAposEntrar(conv.entrou, conv.temSenha);
                const podeConvidar = !!conv && mostrarAcoesDeConvite(conv.entrou, conv.temSenha);
                return (
                  <tr key={u.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{u.display_name || "—"}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                      {pendente && <ConviteSelo conv={conv!} />}
                      {semSenha && (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: "var(--warning)" }}>
                            <KeyRoundIcon className="size-3" /> Entrou pelo convite, mas não criou senha
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {arquivado ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full border" style={{ borderColor: "var(--muted-foreground)", color: "var(--muted-foreground)" }}>
                          <Archive className="size-3" /> Arquivado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full border" style={{ borderColor: meta.color, color: meta.color }}>
                          <Icon className="size-3" /> {meta.label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {isApproved && u.role ? (
                        <NativeSelect
                          size="sm"
                          wrapperClassName="w-[140px]"
                          value={u.role}
                          onChange={(e) => changeM.mutate({ userId: u.id, role: e.target.value as AppRole })}
                          disabled={isSelf}
                        >
                          {[...ROLE_OPCOES].reverse().map((r) => (
                            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                          ))}
                        </NativeSelect>
                      ) : (
                        <span className="text-muted-foreground">{u.role ? ROLE_LABEL[u.role] : "—"}</span>
                      )}
                      {/* ⭐ O INTERRUPTOR SÓ EXISTE PARA O CASO DUPLO.

                          Desde 09/09/2026 «Direção» é opção do seletor acima:
                          quem é SÓ direção recebe o papel por lá, como
                          qualquer outro. Este botão serve ao caso em que a
                          mesma pessoa é administradora E direção — o dono —,
                          que precisa das DUAS linhas em `user_roles` e não
                          cabe num seletor de escolha única. */}
                      {isApproved && u.role === "admin" && (
                        <button
                          type="button"
                          aria-pressed={u.isDiretor}
                          disabled={diretorM.isPending}
                          onClick={() => diretorM.mutate({ userId: u.id, ligado: !u.isDiretor })}
                          title={
                            u.isDiretor
                              ? "Além de administrar, decide os pedidos de correção do M4 Acordo. Clique para tirar."
                              : "Clique para acumular a direção: passa a decidir também os pedidos de correção do M4 Acordo."
                          }
                          className={cn(
                            "mt-1.5 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] transition-colors",
                            "disabled:opacity-50",
                            u.isDiretor
                              ? "border-primary/60 bg-primary/10 text-primary font-semibold"
                              : "border-border text-muted-foreground hover:text-foreground",
                          )}
                        >
                          <Gavel className="size-3" />
                          {u.isDiretor ? "e Direção" : "Acumular direção"}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isApproved || arquivado ? (
                        u.role === "admin" ? (
                          <span className="text-[11px] text-muted-foreground italic">todas (admin)</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1">
                            {myUnits.length === 0 && (
                              <span className="text-[11px] text-warning">nenhuma</span>
                            )}
                            {myUnits.map((ua) => {
                              const un = units.find((x) => x.id === ua.unitId);
                              if (!un) return null;
                              const showPct = temParticipacao(u.role);
                              return (
                                <span key={ua.unitId} className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border border-border">
                                  <span className="size-1.5 rounded-full" style={{ background: un.color }} /> {un.name}
                                  {showPct && (
                                    <span className="ml-1 text-primary font-semibold">{ua.pct}%</span>
                                  )}
                                </span>
                              );
                            })}
                            <button
                              onClick={() => setEditUnitsTarget({ id: u.id, name: u.display_name || u.email || "usuário", role: u.role ?? "viewer", currentUnits: myUnits })}
                              className="text-[10px] px-1.5 py-0.5 rounded border border-border text-muted-foreground hover:text-primary hover:border-primary/40 inline-flex items-center gap-1"
                            >
                              <Building2 className="size-3" /> editar
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-[11px] text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(u.created_at).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">

                        {/* Só admin chega nesta tela, e a função também confere no servidor. */}
                        {isApproved && podeConvidar && u.email && (
                          <button
                            onClick={() => reenviarConvite(u.id, u.email!)}
                            disabled={reenviando === u.id}
                            title="Gera UM convite novo: manda por e-mail e copia o mesmo link. O link anterior deixa de valer."
                            className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-primary hover:border-primary/40 inline-flex items-center gap-1 disabled:opacity-60"
                          >
                            <Mail className="size-3.5" />
                            {reenviando === u.id ? "Enviando…" : "Enviar convite e copiar link"}
                          </button>
                        )}




                        {arquivado && (
                          <button
                            onClick={() => setConfirmar({
                              titulo: "Remover do M4 Contas",
                              texto: `${u.display_name || u.email || "Esta pessoa"} está arquivada. Remover do M4 Contas apaga o papel e a participação nas unidades — é o que faz a soma da unidade fechar.`,
                              rotulo: "Remover acesso",
                              acao: () => revokeFinanceM.mutate({ userId: u.id }),
                            })}
                            className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-primary hover:border-primary/40 inline-flex items-center gap-1"
                          >
                            <ShieldOff className="size-3.5" /> Remover do M4 Contas
                          </button>
                        )}
                        {isApproved && !isSelf && u.role && (
                          <button
                            onClick={() => setConfirmar({
                              titulo: "Remover do M4 Contas",
                              texto: `${u.display_name || u.email || "Este usuário"} perde o acesso ao M4 Contas. A conta continua ativa e o acesso ao M4 Zelo não é afetado.`,
                              rotulo: "Remover acesso",
                              acao: () => revokeFinanceM.mutate({ userId: u.id }),
                            })}
                            className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-primary hover:border-primary/40 inline-flex items-center gap-1"
                          >
                            <ShieldOff className="size-3.5" /> Remover do M4 Contas
                          </button>
                        )}
                        {isApproved && !isSelf && (
                          <button
                            onClick={() => {
                              const mods = userModules[u.id];
                              const nome = u.display_name || u.email || "este usuário";
                              setConfirmar({
                                titulo: `Suspender a conta de ${nome}`,
                                texto: mods?.care && mods?.finance
                                  ? "Isso bloqueia o acesso desta pessoa ao M4 Zelo e ao M4 Contas. Para tirar só o acesso ao M4 Contas, use “Remover do M4 Contas”."
                                  : "Isso bloqueia o acesso dela ao sistema inteiro.",
                                rotulo: "Suspender conta",
                                acao: () => revokeM.mutate({ userId: u.id }),
                              });
                            }}
                            className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 inline-flex items-center gap-1"
                          >
                            <ShieldAlert className="size-3.5" /> Suspender conta
                          </button>
                        )}

                        {u.status === "suspended" && (
                          <button
                            onClick={() => setApproveTarget({ id: u.id, name: u.display_name || u.email || "usuário", currentUnits: myUnits })}
                            className="text-xs px-2.5 py-1.5 rounded-md bg-primary text-primary-foreground font-semibold inline-flex items-center gap-1"
                          >
                            <Check className="size-3.5" /> Reativar
                          </button>
                        )}
                        {!arquivado && (
                        <button
                          onClick={() => setEditProfileTarget({ id: u.id, name: u.display_name || u.email || "usuário", gender: u.gender ?? null })}
                          className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-primary hover:border-primary/40 inline-flex items-center gap-1"
                        >
                          <UserCog className="size-3.5" /> Editar dados
                        </button>
                        )}
                        {!isSelf && !arquivado && (
                          <button
                            onClick={() => setCredsTarget({ id: u.id, name: u.display_name || u.email || "usuário" })}
                            className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-primary hover:border-primary/40 inline-flex items-center gap-1"
                          >
                            <KeyRound className="size-3.5" /> Credenciais
                          </button>
                        )}
                        {isSelf && (
                          <span className="text-[11px] text-muted-foreground italic">você</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {approveTarget && (
        <ApproveModal
          target={approveTarget}
          units={units}
          onClose={() => setApproveTarget(null)}
          onConfirm={(role, assigns) => approveM.mutate({
            userId: approveTarget.id,
            role,
            unitIds: assigns.map((a) => a.unitId),
            pcts: assigns.map((a) => a.pct),
          })}
          submitting={approveM.isPending}
        />
      )}

      {editUnitsTarget && (
        <EditUnitsModal
          target={editUnitsTarget}
          units={units}
          sociosPorUnidade={sociosPorUnidade}
          onClose={() => setEditUnitsTarget(null)}
          onConfirm={(assigns) => setUnitsM.mutate({
            userId: editUnitsTarget.id,
            unitIds: assigns.map((a) => a.unitId),
            pcts: assigns.map((a) => a.pct),
            espelhos: assigns.map((a) => a.espelhaDe ?? null),
          })}
          submitting={setUnitsM.isPending}
        />
      )}

      {editProfileTarget && (
        <EditProfileModal
          target={editProfileTarget}
          onClose={() => setEditProfileTarget(null)}
          onConfirm={(displayName, gender) => editProfileM.mutate({ userId: editProfileTarget.id, displayName, gender })}
          submitting={editProfileM.isPending}
        />
      )}

      {credsTarget && (
        <CredentialsModal
          target={credsTarget}
          loadAuth={(userId: string) => authInfoFn({ data: { userId } })}
          onSavePassword={async (password: string) => {
            await credsFn({ data: { userId: credsTarget.id, password } });
          }}
          onSaveEmail={async (email: string) => {
            await credsFn({ data: { userId: credsTarget.id, email } });
          }}
          onClose={() => setCredsTarget(null)}
        />
      )}

      {convidarOpen && (
        <ConvidarModal
          units={units}
          onClose={() => setConvidarOpen(false)}
          onConfirm={(email, displayName, role, assigns) => convidarM.mutate({
            email, displayName, role,
            unitIds: assigns.map((a) => a.unitId),
            pcts: assigns.map((a) => a.pct),
          })}
          // Enquanto a confirmação de conta existente estiver aberta, o botão do
          // convite continua travado — senão parece que o envio falhou.
          submitting={convidarM.isPending || !!confirmarConvite}
        />
      )}

      {/* Depois do envio: e-mail pode não chegar, então o link direto fica à mão. */}
      {enviadoPara && (
        <div className="fixed inset-0 z-[70] bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={() => setEnviadoPara(null)}>
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-semibold">Convite enviado</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              O e-mail foi enviado para <span className="text-foreground">{enviadoPara}</span>. Se não chegar em alguns
              minutos, copie o link de acesso e mande direto para a pessoa (WhatsApp, por exemplo).
            </p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              O link é de uso único, expira e dá acesso a quem o tiver — mande direto para a pessoa, nunca em grupo.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="rounded-lg border border-border px-3 py-2 text-sm" onClick={() => setEnviadoPara(null)}>
                Fechar
              </button>
              <button
                className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                disabled={copiandoLink === enviadoPara}
                onClick={() => copiarLink(enviadoPara)}
              >
                <Link2 className="size-4" />
                {copiandoLink === enviadoPara ? "Gerando…" : "Copiar link de acesso"}
              </button>
            </div>
          </div>
        </div>
      )}



      {/* Montado DEPOIS do modal de convite e numa camada acima (z-[70]),
          senão a pergunta nasce atrás do modal e ninguém vê. */}
      {confirmarConvite && (
        <div className="fixed inset-0 z-[70] bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={() => setConfirmarConvite(null)}>
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-semibold">Conta já existente</h2>
            <p className="mt-2 text-sm text-muted-foreground">{confirmarConvite.aviso}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="rounded-lg border border-border px-3 py-2 text-sm" onClick={() => setConfirmarConvite(null)}>
                Cancelar
              </button>
              <button
                className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60"
                disabled={convidarM.isPending}
                onClick={() => convidarM.mutate({ ...confirmarConvite.payload, confirmarContaExistente: true })}
              >
                {convidarM.isPending ? "Concedendo…" : "Continuar"}
              </button>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={!!confirmar} onOpenChange={(o) => { if (!o) setConfirmar(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmar?.titulo}</AlertDialogTitle>
            <AlertDialogDescription>{confirmar?.texto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { confirmar?.acao(); setConfirmar(null); }}>
              {confirmar?.rotulo ?? "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ContasSemAcesso enabled={me?.isAdmin === true} />



    </div>
  );
}

function ApproveModal({
  target, units, onClose, onConfirm, submitting,
}: {
  target: { id: string; name: string; currentUnits: UnitAssign[] };
  units: UnitLite[];
  onClose: () => void;
  onConfirm: (role: AppRole, assigns: UnitAssign[]) => void;
  submitting: boolean;
}) {
  const [role, setRole] = useState<AppRole>("viewer");
  const initial: Record<string, number> = {};
  target.currentUnits.forEach((a) => { initial[a.unitId] = a.pct; });
  const [selected, setSelected] = useState<Set<string>>(new Set(target.currentUnits.map((a) => a.unitId)));
  const [pcts, setPcts] = useState<Record<string, number>>(initial);
  const requiresUnits = role !== "admin";
  const canSubmit = !requiresUnits || selected.size > 0;
  const showPct = temParticipacao(role);

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-extrabold mb-1">Reativar acesso</h3>
        <p className="text-sm text-muted-foreground mb-4">{target.name}</p>

        <label className="text-xs uppercase tracking-wider text-muted-foreground">Papel</label>
        <div className="grid grid-cols-2 gap-1.5 mt-1.5">
          {ROLE_OPCOES.map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={cn(
                "text-xs py-2 rounded-md border transition-colors",
                role === r ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {ROLE_LABEL[r]}
            </button>
          ))}
        </div>
        {ROLE_HELP[role] && (
          <p className="mt-1.5 mb-4 text-[11px] leading-snug text-muted-foreground">{ROLE_HELP[role]}</p>
        )}
        {!ROLE_HELP[role] && <div className="mb-4" />}


        <label className="text-xs uppercase tracking-wider text-muted-foreground">
          Unidades visíveis {requiresUnits && <span className="text-primary">*</span>}
        </label>
        <div className="grid gap-1.5 mt-1.5">
          {units.map((u) => {
            const checked = selected.has(u.id);
            return (
              <div key={u.id} className={cn("rounded-md border transition-colors", checked ? "border-primary bg-primary/5" : "border-border")}>
                <label className="flex items-center gap-2 px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(u.id); else next.delete(u.id);
                      setSelected(next);
                    }}
                    className="accent-primary"
                  />
                  <span className="size-2 rounded-full" style={{ background: u.color }} />
                  <span className="text-sm flex-1">{u.name}</span>
                </label>
                {checked && showPct && (
                  <div className="px-3 pb-2 flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Participação</span>
                    <input
                      type="number" min={0} max={100} step="0.01"
                      value={(pcts[u.id] ?? 0) === 0 ? "" : pcts[u.id]}
                      onChange={(e) => setPcts({ ...pcts, [u.id]: e.target.value === "" ? 0 : Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                      onFocus={(e) => e.target.select()}
                      placeholder="0,00"
                      className="w-20 px-2 py-1 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm tabular-nums-mono"
                    />
                    <span className="text-[11px] text-muted-foreground">%</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {role === "admin" && (
          <p className="text-[11px] text-muted-foreground mt-2 italic">Administradores enxergam todas as unidades automaticamente.</p>
        )}
        {role === "manager" && (
          <p className="text-[11px] text-muted-foreground mt-2 italic">Participação só se aplica a investidores.</p>
        )}

        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="text-sm px-3 py-2 rounded-md border border-border">Cancelar</button>
          <button
            disabled={!canSubmit || submitting}
            onClick={() => onConfirm(
              role,
              Array.from(selected).map((unitId) => ({ unitId, pct: showPct ? (pcts[unitId] ?? 0) : 0 })),
            )}
            className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50"
          >
            {submitting ? "Reativando…" : "Reativar acesso"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditUnitsModal({
  target, units, sociosPorUnidade, onClose, onConfirm, submitting,
}: {
  target: { id: string; name: string; role: AppRole; currentUnits: UnitAssign[] };
  units: UnitLite[];
  sociosPorUnidade: Record<string, Array<{ id: string; name: string; pct: number; espelhaDe: string | null }>>;
  onClose: () => void;
  onConfirm: (assigns: UnitAssign[]) => void;
  submitting: boolean;
}) {
  const initial: Record<string, number> = {};
  target.currentUnits.forEach((a) => { initial[a.unitId] = a.pct; });
  const initialEsp: Record<string, string> = {};
  target.currentUnits.forEach((a) => { if (a.espelhaDe) initialEsp[a.unitId] = a.espelhaDe; });
  const [selected, setSelected] = useState<Set<string>>(new Set(target.currentUnits.map((a) => a.unitId)));
  const [pcts, setPcts] = useState<Record<string, number>>(initial);
  const [espelhos, setEspelhos] = useState<Record<string, string>>(initialEsp);
  useEffect(() => {
    setSelected(new Set(target.currentUnits.map((a) => a.unitId)));
    const init: Record<string, number> = {};
    const initE: Record<string, string> = {};
    target.currentUnits.forEach((a) => { init[a.unitId] = a.pct; if (a.espelhaDe) initE[a.unitId] = a.espelhaDe; });
    setPcts(init);
    setEspelhos(initE);
  }, [target.id]);
  const canSubmit = selected.size > 0;
  const showPct = temParticipacao(target.role);

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-extrabold mb-1">Unidades visíveis</h3>
        <p className="text-sm text-muted-foreground mb-4">{target.name} — {ROLE_LABEL[target.role]}</p>

        <div className="grid gap-1.5">
          {units.map((u) => {
            const checked = selected.has(u.id);
            return (
              <div key={u.id} className={cn("rounded-md border transition-colors", checked ? "border-primary bg-primary/5" : "border-border")}>
                <label className="flex items-center gap-2 px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(u.id); else next.delete(u.id);
                      setSelected(next);
                    }}
                    className="accent-primary"
                  />
                  <span className="size-2 rounded-full" style={{ background: u.color }} />
                  <span className="text-sm flex-1">{u.name}</span>
                </label>
                {checked && showPct && (
                  <div className="px-3 pb-2 flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Participação</span>
                    <input
                      type="number" min={0} max={100} step="0.01"
                      value={(pcts[u.id] ?? 0) === 0 ? "" : pcts[u.id]}
                      onChange={(e) => setPcts({ ...pcts, [u.id]: e.target.value === "" ? 0 : Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                      onFocus={(e) => e.target.select()}
                      placeholder="0,00"
                      className="w-20 px-2 py-1 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm tabular-nums-mono"
                    />
                    <span className="text-[11px] text-muted-foreground">%</span>
                  </div>
                )}
                {checked && showPct && (
                  <div className="px-3 pb-2 space-y-1">
                    <label className="text-[11px] text-muted-foreground">Esta cota é a mesma de…</label>
                    <select
                      value={espelhos[u.id] ?? ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEspelhos((prev) => {
                          const next = { ...prev };
                          if (v) next[u.id] = v; else delete next[u.id];
                          return next;
                        });
                      }}
                      className="w-full px-2 py-1 rounded-md bg-surface border border-border focus:border-primary outline-none text-xs"
                    >
                      <option value="">Cota própria</option>
                      {(sociosPorUnidade[u.id] ?? [])
                        .filter((s) => s.id !== target.id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                    </select>
                    {espelhos[u.id] && (
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        A participação continua aparecendo para ela. A cota conta uma vez só nas somas.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!canSubmit && (
          <p className="text-[11px] text-primary mt-2">Selecione pelo menos uma unidade.</p>
        )}

        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="text-sm px-3 py-2 rounded-md border border-border">Cancelar</button>
          <button
            disabled={!canSubmit || submitting}
            onClick={() => onConfirm(
              Array.from(selected).map((unitId) => ({
                unitId,
                pct: showPct ? (pcts[unitId] ?? 0) : 0,
                espelhaDe: espelhos[unitId] || null,
              })),
            )}
            className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50"
          >
            {submitting ? "Salvando…" : "Salvar unidades"}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditProfileModal({
  target, onClose, onConfirm, submitting,
}: {
  target: { id: string; name: string; gender: Gender | null };
  onClose: () => void;
  onConfirm: (displayName: string, gender: Gender) => void;
  submitting: boolean;
}) {
  const [name, setName] = useState(target.name);
  const [gender, setGender] = useState<Gender | null>(target.gender);
  const canSubmit = name.trim().length > 0 && gender !== null;

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-extrabold mb-1">Editar dados do usuário</h3>
        <p className="text-sm text-muted-foreground mb-4">{target.name}</p>

        <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Tratamento</label>
        <div className="grid grid-cols-2 gap-2 mt-1.5 mb-4">
          {(["masculino", "feminino"] as Gender[]).map((g) => {
            const active = gender === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={cn(
                  "rounded-md border py-2 text-sm font-display font-bold transition-colors",
                  active ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-foreground/40",
                )}
              >
                {g === "masculino" ? "Sr." : "Sra."}
              </button>
            );
          })}
        </div>

        <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Nome</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 w-full px-3 py-2.5 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm"
        />

        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="text-sm px-3 py-2 rounded-md border border-border">Cancelar</button>
          <button
            disabled={!canSubmit || submitting}
            onClick={() => canSubmit && onConfirm(name.trim(), gender!)}
            className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50"
          >
            {submitting ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CredentialsModal({
  target, loadAuth, onSavePassword, onSaveEmail, onClose,
}: {
  target: { id: string; name: string };
  loadAuth: (userId: string) => Promise<UserAuthInfo>;
  onSavePassword: (password: string) => Promise<void>;
  onSaveEmail: (email: string) => Promise<void>;
  onClose: () => void;
}) {
  const [info, setInfo] = useState<UserAuthInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [email, setEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    loadAuth(target.id)
      .then((r) => { if (live) { setInfo(r); setEmail(r.email ?? ""); } })
      .catch((e) => toast.error(e instanceof Error ? e.message : "Erro ao carregar"))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [target.id, loadAuth]);

  const pwdValid = pwd.length >= 6 && pwd === pwd2;
  const emailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && email.trim() !== (info?.email ?? "");
  const canChangeEmail = info ? !info.isGoogleOnly : false;

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-extrabold mb-1">Credenciais de acesso</h3>
        <p className="text-sm text-muted-foreground mb-4">{target.name}</p>

        {loading && <p className="text-sm text-muted-foreground">Carregando…</p>}

        {!loading && info && (
          <div className="space-y-6">
            <section>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs uppercase tracking-wider text-muted-foreground">Nova senha</h4>
                <span className="text-[10px] text-muted-foreground">mínimo 6 caracteres</span>
              </div>
              <input
                type="password"
                placeholder="Nova senha"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                className="w-full px-3 py-2.5 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm"
              />
              <input
                type="password"
                placeholder="Confirme a nova senha"
                value={pwd2}
                onChange={(e) => setPwd2(e.target.value)}
                className="mt-2 w-full px-3 py-2.5 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm"
              />
              <p className="text-[11px] text-muted-foreground mt-2">A senha do usuário será trocada imediatamente.</p>
              <div className="flex justify-end mt-3">
                <button
                  disabled={!pwdValid || savingPwd}
                  onClick={async () => {
                    try {
                      setSavingPwd(true);
                      await onSavePassword(pwd);
                      toast.success("Senha atualizada.");
                      setPwd(""); setPwd2("");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Erro");
                    } finally {
                      setSavingPwd(false);
                    }
                  }}
                  className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50"
                >
                  {savingPwd ? "Salvando…" : "Salvar senha"}
                </button>
              </div>
            </section>

            <section className="border-t border-border pt-5">
              <h4 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">E-mail de acesso</h4>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!canChangeEmail}
                className="w-full px-3 py-2.5 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm disabled:opacity-60"
              />
              {!canChangeEmail && (
                <p className="text-[11px] text-warning mt-2">E-mail gerido pelo Google — não pode ser alterado por aqui.</p>
              )}
              {canChangeEmail && (
                <p className="text-[11px] text-muted-foreground mt-2">O e-mail será atualizado e confirmado automaticamente.</p>
              )}
              <div className="flex justify-end mt-3">
                <button
                  disabled={!canChangeEmail || !emailValid || savingEmail}
                  onClick={async () => {
                    try {
                      setSavingEmail(true);
                      await onSaveEmail(email.trim());
                      toast.success("E-mail atualizado.");
                      setInfo({ ...info, email: email.trim() });
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Erro");
                    } finally {
                      setSavingEmail(false);
                    }
                  }}
                  className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50"
                >
                  {savingEmail ? "Salvando…" : "Salvar e-mail"}
                </button>
              </div>
            </section>
          </div>
        )}

        <div className="flex justify-end mt-6">
          <button onClick={onClose} className="text-sm px-3 py-2 rounded-md border border-border">Fechar</button>
        </div>
      </div>
    </div>
  );
}

function ConvidarModal({
  units, onClose, onConfirm, submitting,
}: {
  units: UnitLite[];
  onClose: () => void;
  onConfirm: (email: string, displayName: string, role: AppRole, assigns: UnitAssign[]) => void;
  submitting: boolean;
}) {
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [role, setRole] = useState<AppRole>("viewer");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pcts, setPcts] = useState<Record<string, number>>({});
  const requiresUnits = role !== "admin";
  const showPct = temParticipacao(role);
  const canSubmit = email.includes("@") && nome.trim().length > 0 && (!requiresUnits || selected.size > 0);

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-extrabold mb-1">Convidar para o M4 Contas</h3>
        <p className="text-sm text-muted-foreground mb-4">
          A pessoa recebe um e-mail com o link de acesso. O convite já libera o papel e as unidades escolhidas.
        </p>

        <label className="text-xs uppercase tracking-wider text-muted-foreground">Nome</label>
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className="w-full mt-1 mb-3 px-3 py-2 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm"
        />

        <label className="text-xs uppercase tracking-wider text-muted-foreground">E-mail</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full mt-1 mb-4 px-3 py-2 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm"
        />

        <label className="text-xs uppercase tracking-wider text-muted-foreground">Papel</label>
        <div className="grid grid-cols-2 gap-1.5 mt-1.5">
          {ROLE_OPCOES.map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={cn(
                "text-xs py-2 rounded-md border transition-colors",
                role === r ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {ROLE_LABEL[r]}
            </button>
          ))}
        </div>
        {ROLE_HELP[role] ? (
          <p className="mt-1.5 mb-4 text-[11px] leading-snug text-muted-foreground">{ROLE_HELP[role]}</p>
        ) : (
          <div className="mb-4" />
        )}


        <label className="text-xs uppercase tracking-wider text-muted-foreground">
          Unidades visíveis {requiresUnits && <span className="text-primary">*</span>}
        </label>
        <div className="grid gap-1.5 mt-1.5">
          {units.map((u) => {
            const checked = selected.has(u.id);
            return (
              <div key={u.id} className={cn("rounded-md border transition-colors", checked ? "border-primary bg-primary/5" : "border-border")}>
                <label className="flex items-center gap-2 px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(u.id); else next.delete(u.id);
                      setSelected(next);
                    }}
                    className="accent-primary"
                  />
                  <span className="size-2 rounded-full" style={{ background: u.color }} />
                  <span className="text-sm flex-1">{u.name}</span>
                </label>
                {checked && showPct && (
                  <div className="px-3 pb-2 flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Participação</span>
                    <input
                      type="number" min={0} max={100} step="0.01"
                      value={(pcts[u.id] ?? 0) === 0 ? "" : pcts[u.id]}
                      onChange={(e) => setPcts({ ...pcts, [u.id]: e.target.value === "" ? 0 : Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                      onFocus={(e) => e.target.select()}
                      placeholder="0,00"
                      className="w-20 px-2 py-1 rounded-md bg-surface border border-border focus:border-primary outline-none text-sm tabular-nums-mono"
                    />
                    <span className="text-[11px] text-muted-foreground">%</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="text-sm px-3 py-2 rounded-md border border-border">Cancelar</button>
          <button
            disabled={!canSubmit || submitting}
            onClick={() => onConfirm(
              email.trim(), nome.trim(), role,
              Array.from(selected).map((unitId) => ({ unitId, pct: showPct ? (pcts[unitId] ?? 0) : 0 })),
            )}
            className="text-sm px-3 py-2 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50"
          >
            {submitting ? "Enviando…" : "Enviar convite"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Contas que existem em `profiles` mas não têm papel em nenhum módulo.
 * Não conseguem fazer nada no sistema — ficam aqui para o admin decidir.
 */
function ContasSemAcesso({ enabled }: { enabled: boolean }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listOrphanProfiles);
  const delFn = useServerFn(deleteOrphanProfile);
  const [excluir, setExcluir] = useState<{ id: string; label: string } | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["orphanProfiles"],
    queryFn: () => listFn(),
    enabled,
  });
  const delM = useMutation({
    mutationFn: (v: { userId: string }) => delFn({ data: v }),
    onSuccess: () => {
      toast.success("Conta excluída.");
      qc.invalidateQueries({ queryKey: ["orphanProfiles"] });
      qc.invalidateQueries({ queryKey: ["allUsers"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  if (isLoading || data.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Contas sem acesso</div>
      <p className="mt-1 text-xs text-muted-foreground">
        Contas sem papel no M4 Contas nem no M4 Zelo. Não acessam nada — exclua se forem resíduo.
      </p>
      <ul className="mt-3 divide-y divide-border/60">
        {data.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{p.display_name || "—"}</div>
              <div className="truncate text-xs text-muted-foreground">
                {p.email} · criada em {new Date(p.created_at).toLocaleDateString("pt-BR")}
              </div>
            </div>
            <button
              onClick={() => setExcluir({ id: p.id, label: p.email || p.id })}
              className="text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 inline-flex items-center gap-1"
            >
              <Trash2 className="size-3.5" /> Excluir
            </button>
          </li>
        ))}
      </ul>

      <AlertDialog open={!!excluir} onOpenChange={(o) => { if (!o) setExcluir(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a conta {excluir?.label}</AlertDialogTitle>
            <AlertDialogDescription>
              Isso apaga o login e o perfil definitivamente. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (excluir) delM.mutate({ userId: excluir.id }); setExcluir(null); }}
            >
              Excluir conta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Situação de entrega do convite. "Enviado" é o que o Resend aceitou;
 * "entregue" é o que o webhook confirmou. São coisas diferentes.
 */
function ConviteSelo({ conv }: { conv: ConviteStatus }) {
  const quicou = conv.entrega === "quicou" || conv.entrega === "spam";
  const entregue = conv.entrega === "entregue";
  const Icone = quicou ? MailWarning : entregue ? MailCheck : Clock3;
  const cor = quicou ? "var(--destructive)" : entregue ? "var(--positive)" : "var(--muted-foreground)";
  const texto = quicou
    ? conv.entrega === "spam"
      ? "Convite marcado como spam — ainda não entrou"
      : "Convite não chegou (quicou) — ainda não entrou"
    : entregue
      ? "Convite entregue — ainda não entrou"
      : conv.entrega === "atrasado"
        ? "Entrega atrasada pelo provedor — ainda não entrou"
        : "Convite enviado, sem confirmação de entrega ainda";
  return (
    <div className="mt-1 space-y-0.5">
      <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: cor }}>
        <Icone className="size-3" /> {texto}
      </span>
      {quicou && (
        <div className="text-[10px] text-muted-foreground">
          Confira se o endereço está certo ou copie o link de acesso e mande direto para a pessoa.
          {conv.motivo ? ` (${conv.motivo})` : ""}
        </div>
      )}
    </div>
  );
}
