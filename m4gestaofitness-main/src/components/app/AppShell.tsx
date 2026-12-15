import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowLeft, ArrowRightLeft, Building2, Check, ChevronDown, Eye, Landmark, LogOut, Plug, SlidersHorizontal, UserCircle2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FinanceMark } from "@/components/app/FinanceMark";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { OrionTrigger } from "@/components/finance/FinanceAssistant";
import { ExplorarPainel } from "@/components/finance/ExplorarPainel";
import { InstallBanner } from "@/components/app/InstallBanner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { listUnits } from "@/lib/finance/entries.functions";
import { listUnitInvestors } from "@/lib/finance/freeze.functions";
import { getBancoAlerta } from "@/lib/integrations/banco.functions";
import { contarApontamentos } from "@/lib/m4/apontamentos.functions";
import { SinoDeNotificacoes } from "@/components/app/SinoDeNotificacoes";
import { MONTHS_FULL } from "@/lib/finance/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMyProfile } from "@/components/app/useMyProfile";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import { clearWelcomeFlag } from "@/components/app/WelcomeSplash";
import { MODULES, moduleForPath, type ModuleKey, type ModuleMenuItem } from "@/lib/modules/registry";
import { LegalUnidadeNaBarra, LegalUnidadeNoMenu } from "@/components/legal/LegalUnidade";

// Montagem por módulo, movida por mapa (padrão do `__root.tsx`): módulo sem
// entrada não ganha nada e não muda em nada.
const BARRA_UNIDADE: Partial<Record<ModuleKey, React.ComponentType>> = { legal: LegalUnidadeNaBarra };
const MENU_UNIDADE: Partial<Record<ModuleKey, React.ComponentType>> = { legal: LegalUnidadeNoMenu };



// Ícones do menu do usuário: a ficha do módulo guarda o NOME; o componente
// resolve aqui. Ícone desconhecido cai no padrão — uma ficha errada não pode
// derrubar o cabeçalho do app inteiro.
const MENU_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Users,
  Building2,
  Archive,
  Plug,
  Landmark,
  SlidersHorizontal,
};
const menuIcon = (nome: string) => MENU_ICONS[nome] ?? UserCircle2;
import { usePeriod, type UnitId } from "./PeriodContext";
import { cn } from "@/lib/utils";


const TABS_FULL: { to: string; label: string }[] = [
  { to: "/contas/lancamentos", label: "Lançamentos" },
  { to: "/contas/cadastros", label: "Cadastros" },
  { to: "/contas/dashboard", label: "Dashboard" },
  { to: "/contas/resumo", label: "Resumo" },
  { to: "/contas/analise", label: "Análise" },
  { to: "/contas/projecao", label: "Projeção" },
  { to: "/contas/historico", label: "Histórico" },

];

export function AppShell({ children }: { children: React.ReactNode }) {
  const period = usePeriod();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeModule = moduleForPath(pathname) ?? MODULES.finance;
  const isFinanceModule = activeModule.key === "finance";
  const searchStr = useRouterState({ select: (s) => s.location.searchStr ?? "" });
  const previewAs = (() => {
    try {
      return new URLSearchParams(searchStr).get("as");
    } catch {
      return null;
    }
  })();
  const fetchUnits = useServerFn(listUnits);
  const { data: units = [] } = useQuery({
    queryKey: ["units"],
    queryFn: () => fetchUnits(),
    staleTime: 60_000,
  });
  const { data: profile } = useMyProfile();
  const qc = useQueryClient();
  const isViewer = profile?.role === "viewer";
  const isSocio = profile?.role === "socio_investidor";
  const isAdmin = profile?.role === "admin";
  // Papéis sem barra de abas: a tela principal é o portal.
  const isPortalOnly = isViewer || isSocio;

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUnit, setPreviewUnit] = useState<string>("");
  const fetchUnitInvestors = useServerFn(listUnitInvestors);
  const { data: previewInvestors = [] } = useQuery({
    queryKey: ["unitInvestors", previewUnit],
    queryFn: () => fetchUnitInvestors({ data: { unitId: previewUnit } }),
    enabled: previewOpen && !!previewUnit,
    staleTime: 30_000,
  });

  // Semáforo da integração bancária: ponto de alerta no gatilho do menu quando
  // qualquer conexão estiver em âmbar/vermelho (só admin tem a tela).
  const fetchBancoAlerta = useServerFn(getBancoAlerta);
  const { data: bancoAlerta } = useQuery({
    queryKey: ["banco-alerta"],
    queryFn: () => fetchBancoAlerta(),
    enabled: isAdmin,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const bancoAlertaCor = !bancoAlerta?.alerta
    ? null
    : bancoAlerta.pior === "vermelho"
      ? "bg-destructive"
      : "bg-warning";
  const bancoAlertaDot = bancoAlertaCor ? (
    <span
      className={cn("inline-block size-1.5 rounded-full shrink-0", bancoAlertaCor)}
      title="Integração bancária precisa de atenção"
    />
  ) : null;

  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  const years: number[] = [];
  for (let y = 2023; y <= new Date().getFullYear(); y++) years.push(y);

  const allUnits: { id: UnitId; name: string; color: string }[] = isPortalOnly
    ? units.map((u) => ({ id: u.id as UnitId, name: u.name, color: u.color }))
    : isAdmin
      ? [
          ...units.map((u) => ({ id: u.id as UnitId, name: u.name, color: u.color })),
          { id: "ALL", name: "Consolidado", color: "var(--foreground)" },
        ]
      : units.length > 1
        ? [
            ...units.map((u) => ({ id: u.id as UnitId, name: u.name, color: u.color })),
            { id: "ALL", name: "Consolidado", color: "var(--foreground)" },
          ]
        : units.map((u) => ({ id: u.id as UnitId, name: u.name, color: u.color }));

  // Auto-ajuste: se a unidade atual não está nas permitidas, escolhe a primeira disponível.
  // Para viewer, garante que nunca fique em "ALL".
  useEffect(() => {
    if (allUnits.length === 0) return;
    const ok = allUnits.some((u) => u.id === period.unit);
    if (!ok || (isPortalOnly && period.unit === "ALL")) period.setUnit(allUnits[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units.length, isAdmin, isPortalOnly]);

  // Conciliação bancária é ferramenta de admin: segunda aba.
  //
  // ⚠️ O contador de pendentes saiu em 09/09/2026, a pedido do Gustavo. Ele
  // mostrava a fila inteira — 5.661 num dia, 3.757 noutro — e um número desse
  // tamanho não é convite, é desânimo: nenhuma sessão o faz baixar de forma
  // perceptível. A conciliação nunca foi usada uma vez, e o contador dizia
  // exatamente isso, toda hora, em amarelo.
  //
  // ⭐ Contador só ajuda quando o número é alcançável — é o caso de «Correções»
  // logo abaixo, que fica em 1 ou 2 e some quando alguém decide. Se um dia a
  // conciliação ganhar lotes e regras, e a fila virar dezenas, o contador volta
  // a fazer sentido. A server fn `getBancoPendentesContagem` continua exportada
  // para isso.
  /**
   * ⭐ «Correções» é aba da DIREÇÃO, e o contador é o que faz alguém voltar
   * aqui. O e-mail avisa uma vez; o contador lembra sempre — e um pedido fica
   * pendente independente de quem já leu o aviso.
   */
  const ehDiretor = profile?.isDiretor ?? false;
  /**
   * 🔴 A ABA «CORREÇÕES» VIVIA DENTRO DO RAMO `isAdmin`, e isso a escondia
   * de quem é SÓ direção — que é justamente quem ela serve.
   *
   * Enquanto `diretor` era papel acrescentado (migration 0033), quem o tinha
   * também era admin e o defeito não aparecia. Em 09/09/2026 o cargo virou
   * papel próprio, e a diretora sem admin perdia a aba do próprio cargo.
   *
   * ⚠️ O menu de ADMINISTRAÇÃO continua só para `isAdmin` (linha ~396):
   *    integrações, usuários, unidades e backup têm `has_role(admin)` em
   *    toda server fn atrás deles. Abrir a tela sem abrir a função daria
   *    uma tela onde nenhum botão funciona.
   */
  const vePainelCompleto = profile?.vePainelCompleto ?? isAdmin;
  const TABS: { to: string; label: string }[] = vePainelCompleto
    ? [
        TABS_FULL[0],
        // «Caixa» é a DFC (decisão A, 15/09/2026): logo depois de Lançamentos, que é a DRE. Nada se
        // digita lá — lê o extrato conciliado, o cronograma e as pontas de `banco_saldos`.
        // 🔴 Só para admin, como a porta da rota (caixa.tsx): `banco_contas`, `banco_saldos` e
        //    `banco_transacoes` têm SELECT só de admin, e aba que rebate no dashboard é botão morto.
        //    (⚠️ «Conciliação» abaixo tem a MESMA porta de admin e continua visível à direção —
        //    defeito anterior a esta leva, fora dela; registrado.)
        ...(isAdmin ? [{ to: "/contas/caixa", label: "Caixa" }] : []),
        { to: "/contas/conciliacao", label: "Conciliação" },
        // «Correções» virou parte de «Apontamentos» (Gustavo 10/12/2026): a aba é fixa e os
        // pedidos do Acordo aparecem dentro dela. A porta continua a da direção.
        ...(ehDiretor || isAdmin ? [{ to: "/contas/apontamentos", label: "Apontamentos" }] : []),
        ...TABS_FULL.slice(1),
      ]
    : TABS_FULL;
  // Abas do módulo que não é o Contas vêm do registro (ex.: Acordo «Contratos | Apontamentos»).
  const abasDoModulo = activeModule.abas ?? null;
  const moduloDoContador = isFinanceModule ? "contas" : activeModule.key === "legal" ? "acordo" : null;
  const fetchApontamentos = useServerFn(contarApontamentos);
  const { data: apontamentosAbertos } = useQuery({
    queryKey: ["apontamentos", "contagem", moduloDoContador],
    queryFn: () => fetchApontamentos({ data: { modulo: moduloDoContador ?? "contas" } }),
    enabled: moduloDoContador != null && (ehDiretor || isAdmin),
    retry: false,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });


  const showMonth = isFinanceModule && !["/contas/analise", "/contas/cadastros", "/contas/historico", "/contas/usuarios", "/contas/unidades", "/contas/perfil", "/contas/projecao", "/contas/backup", "/contas/integracao-banco", "/contas/apontamentos"].includes(pathname);
  const showYear = isFinanceModule && !["/contas/analise", "/contas/cadastros", "/contas/historico", "/contas/usuarios", "/contas/unidades", "/contas/perfil", "/contas/projecao", "/contas/backup", "/contas/integracao-banco", "/contas/apontamentos"].includes(pathname);
  const hideTabs = abasDoModulo
    ? false
    : !isFinanceModule || pathname === "/contas/selecionar-unidade";
  const abasNaBarra = abasDoModulo ?? TABS;
  const previewActive = isAdmin && pathname.startsWith("/contas/portal") && !!previewAs;

  // Home do módulo: para quem só tem portal é o portal; para os demais, Lançamentos.
  const homeDoModulo = isFinanceModule
    ? (isPortalOnly ? "/contas/portal" : "/contas/lancamentos")
    : (activeModule.home ?? "/hub");
  const isHome = pathname === homeDoModulo;
  // Só há "tela anterior" quando a navegação aconteceu dentro do app.
  const temHistorico = useRouterState({
    select: (s) => ((s.location.state as { __TSR_index?: number } | undefined)?.__TSR_index ?? 0) > 0,
  });
  const voltar = () => {
    if (temHistorico) window.history.back();
    else navigate({ to: homeDoModulo });
  };

  const firstName = (profile?.display_name ?? "").split(" ")[0];
  const honorific = profile?.gender === "feminino" ? "Sra." : profile?.gender === "masculino" ? "Sr." : null;
  const greetLabel = honorific ? `Olá, ${honorific}` : "Olá,";

  // O M4 Acordo usa a moldura própria dos módulos (design-m4 v2, 14/12/2026): saudação, céu da Libra,
  // lateral alinhada ao painel. A barra comum fica de fora só lá — o layout `/acordo` monta a moldura.
  if (pathname === "/acordo" || pathname.startsWith("/acordo/")) return <>{children}</>;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Barra fixa: logo + título + menu do usuário.
          Rebranding interno (08/12/2026), gramática do casco M4 (TrilhoM4/area.css):
          superfície do tema (bg-card, chapada — sem o vidro do backdrop-blur),
          ícone do kit (ModuleIcon/FinanceMark), aba ativa na cor do módulo
          (border-primary + text-primary, que no claro usa a tinta AA). */}
      <div className="sticky top-0 z-50 border-b border-border bg-card pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-5 py-2.5">
          {/* Linha 1: logo + email/logout */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {!isHome && (
                <button
                  type="button"
                  onClick={voltar}
                  aria-label="Voltar"
                  className="-ml-2 size-11 shrink-0 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
                >
                  <ArrowLeft className="size-5" />
                </button>
              )}
              <Link to={homeDoModulo} aria-label={`Home do ${activeModule.name}`} className="flex min-w-0 items-center gap-3 rounded-lg hover:opacity-90 transition-opacity">
                {isFinanceModule ? (
                  <FinanceMark className="h-10 sm:h-11 w-auto shrink-0" />
                ) : (
                  <ModuleIcon module={activeModule} size={44} />
                )}
                <div className="leading-tight min-w-0 border-l border-border pl-3">
                  <ModuleWordmark module={activeModule} className="font-display text-[12px] sm:text-[13px] font-extrabold tracking-tight truncate" />
                  {!previewActive && (
                    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground truncate">{activeModule.subtitle}</div>
                  )}
                </div>
              </Link>

              {(() => { const C = BARRA_UNIDADE[activeModule.key]; return C ? <C /> : null; })()}



              {!isPortalOnly && !previewActive && (
                <Link
                  to="/hub"
                  className="hidden md:inline-flex items-center gap-1 rounded-md border border-transparent px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground hover:border-border hover:bg-accent/50 transition-colors"
                  title="Voltar ao hub"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Voltar ao hub</span>
                </Link>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              {/*
                O sino do módulo em que a pessoa está. `_authenticated` cobre o
                M4 Contas E o M4 Acordo, e cada um tem tabela própria — então o
                sino segue a rota, não uma escolha fixa.

                ⚠️ O M4 Zelo não passa por aqui (as rotas dele são de primeiro
                nível) e tem o sino dele, com outro formato.

                🔴 Ele NÃO substitui o contador da aba «Correções»: o sino apaga
                quando você lê, o contador só apaga quando alguém decide.
              */}
              {(activeModule.key === "finance" || activeModule.key === "legal") && (
                <SinoDeNotificacoes modulo={activeModule.key} />
              )}
              {isPortalOnly && isFinanceModule && (
                <OrionTrigger className="hidden sm:inline-flex" />
              )}
              {isSocio && isFinanceModule && <ExplorarPainel />}
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    "flex items-center gap-1.5 max-w-[55vw] sm:max-w-none rounded-md px-2 py-1.5 text-[11px] sm:text-xs",
                    "border border-transparent text-muted-foreground hover:text-foreground hover:border-border hover:bg-accent/50",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors",
                  )}
                  aria-label="Menu do usuário"
                >
                  <UserCircle2 className="size-4 shrink-0 sm:hidden" />
                  <span className="truncate">
                    {firstName ? (
                      <>
                        <span className="hidden sm:inline">{greetLabel} </span>
                        <span className="font-semibold text-foreground">{firstName}</span>
                      </>
                    ) : (
                      "Conta"
                    )}
                  </span>
                  <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                  {bancoAlertaDot}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[180px]">
                  <div className="px-2 py-1.5 text-[11px] text-muted-foreground truncate">{email}</div>
                  <DropdownMenuSeparator />
                  {!isPortalOnly && !previewActive && isFinanceModule && (
                    <>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger className="gap-2">
                          <ArrowRightLeft className="size-4" /> Trocar unidade
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="min-w-[200px]">
                          {allUnits.map((u) => {
                            const active = period.unit === u.id;
                            return (
                              <DropdownMenuItem
                                key={u.id}
                                onSelect={() => period.setUnit(u.id)}
                                className="cursor-pointer"
                              >
                                <span className="inline-flex size-5 items-center justify-center rounded bg-primary/10 text-primary text-[10px] font-bold">
                                  {u.name.trim().charAt(0).toUpperCase()}
                                </span>
                                <span className={cn("flex-1 truncate", active && "font-semibold text-foreground")}>
                                  {u.name}
                                </span>
                                {active && <Check className="size-4 text-primary" />}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {isPortalOnly && isFinanceModule && units.length > 1 && (
                    <>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger className="gap-2">
                          <ArrowRightLeft className="size-4" /> Trocar unidade
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="min-w-[200px]">
                          {units.map((u) => {
                            const active = period.unit === u.id;
                            return (
                              <DropdownMenuItem
                                key={u.id}
                                onSelect={() => {
                                  period.setUnit(u.id as UnitId);
                                  if (isViewer && !pathname.startsWith("/contas/portal")) {
                                    navigate({ to: "/contas/portal" });
                                  }
                                }}
                                className="cursor-pointer"
                              >
                                <span className="inline-flex size-5 items-center justify-center rounded bg-primary/10 text-primary text-[10px] font-bold">
                                  {u.name.trim().charAt(0).toUpperCase()}
                                </span>
                                <span className={cn("flex-1 truncate", active && "font-semibold text-foreground")}>
                                  {u.name}
                                </span>
                                {active && <Check className="size-4 text-primary" />}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSeparator />
                    </>
                  )}

                  {(() => { const C = MENU_UNIDADE[activeModule.key]; return C ? <C /> : null; })()}


                  <DropdownMenuItem asChild>
                    <Link to="/configuracoes" search={{ item: "perfil" }} className="cursor-pointer">
                      <UserCircle2 className="size-4" /> Meu perfil
                    </Link>
                  </DropdownMenuItem>
                  {/* Itens do módulo ativo, vindos da ficha (registry.ts).
                      admin_app só para admin; modulo para quem está dentro. */}
                  {(() => {
                    const itens = (activeModule.menu ?? []).filter(
                      (i) => i.nivel === "modulo" || (i.nivel === "admin_app" && isAdmin && !previewActive),
                    );
                    const vistos = new Set<string>();
                    const blocos: ModuleMenuItem[][] = [];
                    for (const item of itens) {
                      if (!item.grupo) {
                        blocos.push([item]);
                        continue;
                      }
                      if (vistos.has(item.grupo)) continue;
                      vistos.add(item.grupo);
                      blocos.push(itens.filter((i) => i.grupo === item.grupo));
                    }
                    return blocos.map((bloco, bi) => {
                      const primeiro = bloco[0];
                      if (!primeiro.grupo) {
                        const Icone = menuIcon(primeiro.icon);
                        return (
                          <DropdownMenuItem key={primeiro.to} asChild>
                            <Link to={primeiro.to} className="cursor-pointer">
                              <Icone className="size-4" /> {primeiro.label}
                            </Link>
                          </DropdownMenuItem>
                        );
                      }
                      const GrupoIcone = menuIcon(primeiro.grupoIcon ?? primeiro.icon);
                      return (
                        <DropdownMenuSub key={`${primeiro.grupo}-${bi}`}>
                          <DropdownMenuSubTrigger className="gap-2">
                            <GrupoIcone className="size-4" /> {primeiro.grupo}
                            {primeiro.grupo === "Integração" && bancoAlertaDot}
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent className="min-w-[200px]">
                            {bloco.map((item) => {
                              const Icone = menuIcon(item.icon);
                              return (
                                <DropdownMenuItem key={item.to} asChild>
                                  <Link to={item.to} className="cursor-pointer">
                                    <Icone className="size-4" /> {item.label}
                                    {item.to === "/contas/integracao-banco" && bancoAlertaDot}
                                  </Link>
                                </DropdownMenuItem>
                              );
                            })}
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      );
                    });
                  })()}
                  {isAdmin && !previewActive && isFinanceModule && (
                    <DropdownMenuItem onSelect={() => { setPreviewUnit(units[0]?.id ?? ""); setPreviewOpen(true); }} className="cursor-pointer">
                      <Eye className="size-4" /> Ver como investidor
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={async () => {
                      clearWelcomeFlag();
                      try {
                        window.sessionStorage.removeItem("m4:unit_selected");
                        window.sessionStorage.removeItem("m4:selected_unit");
                      } catch { /* ignore */ }
                      invalidarIdentidade(qc);
                      await supabase.auth.signOut();
                      window.location.href = "/auth";
                    }}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="size-4" /> Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      {/* Bloco que rola: filtros + abas */}
      <div>

        {!hideTabs && !isPortalOnly && !previewActive && (
          <div className="border-t border-border">
            <nav className="mx-auto max-w-[1400px] px-4 sm:px-5 flex items-center gap-1 overflow-x-auto">
              {abasNaBarra.map((t) => {
                const active = pathname.startsWith(t.to);
                return (
                  <Link
                    key={t.to}
                    to={t.to}
                    className={cn(
                      "px-3 sm:px-4 py-2.5 text-[12px] sm:text-[13px] font-semibold uppercase tracking-wider border-b-2 transition-colors whitespace-nowrap",
                      active
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t.label}
                    {/* 🔴 `> 0` e não `!= null`: quando a consulta falha, a
                        função devolve `null` e o contador NÃO desenha nada. Um
                        «0» ali seria a tela afirmando «não há nada esperando»,
                        que é exatamente o que faz alguém deixar de olhar. */}
                    {t.to.endsWith("/apontamentos") && (apontamentosAbertos ?? 0) > 0 && (
                      <span
                        className="ml-1.5 rounded-full bg-warning/15 px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-bold text-warning align-middle"
                        aria-label={`${apontamentosAbertos} apontamentos esperando decisão`}
                      >
                        {apontamentosAbertos}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        {/* Linha de filtros — Período (mês/ano), abaixo das abas. O «Com/Sem financiamentos» saiu em 15/09: financeiro sempre no resultado, principal e CAPEX nunca. */}

        {/* Linha de filtros — Período (mês/ano), abaixo das abas. O «Com/Sem financiamentos» saiu em 15/09: financeiro sempre no resultado, principal e CAPEX nunca. */}
        {!isPortalOnly && !previewActive && (showMonth || showYear) && (
          <div className="border-t border-border">
            <div className="mx-auto max-w-[1400px] px-4 sm:px-5 py-2 flex flex-wrap items-center gap-2">
              {(showMonth || showYear) && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground shrink-0">Período</span>
                  {showMonth && (
                    <NativeSelect
                      size="sm"
                      wrapperClassName="w-[112px]"
                      value={String(period.month)}
                      onChange={(e) => period.setMonth(Number(e.target.value))}
                      aria-label="Mês"
                    >
                      {MONTHS_FULL.map((m, i) => (
                        <option key={m} value={i}>{m}</option>
                      ))}
                    </NativeSelect>
                  )}
                  {showYear && (
                    <NativeSelect
                      size="sm"
                      wrapperClassName="w-[74px]"
                      className="font-mono"
                      value={String(period.year)}
                      onChange={(e) => period.setYear(Number(e.target.value))}
                      aria-label="Ano"
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </NativeSelect>
                  )}
                </div>
              )}
              <OrionTrigger className="hidden sm:inline-flex ml-auto" />
            </div>
          </div>
        )}

      </div>

      <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 sm:px-5 py-5 sm:py-6 pb-24 sm:pb-6">
        {/* Convite pra instalar: só na "home" do Finance (equivalente à home do Care). */}
        {(pathname === "/contas/lancamentos" || pathname === "/contas/portal") && (
          <div className="mb-4">
            <InstallBanner module="finance" />
          </div>
        )}
        {children}
      </main>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Eye className="size-4 text-primary" /> Ver como investidor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Unidade</div>
              <NativeSelect value={previewUnit} onChange={(e) => setPreviewUnit(e.target.value)}>
                {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </NativeSelect>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Investidor</div>
              {previewInvestors.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum investidor nesta unidade.</p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {previewInvestors.map((inv) => (
                    <button
                      key={inv.userId}
                      onClick={() => { period.setUnit(previewUnit as UnitId); setPreviewOpen(false); navigate({ to: "/contas/portal", search: { as: inv.userId } }); }}
                      className="w-full flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-left text-sm hover:border-foreground/40 hover:bg-accent/40"
                    >
                      <span className="font-medium">{inv.displayName || inv.email}</span>
                      <span className="text-xs text-muted-foreground">{inv.participationPct}%</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
