import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listarAcessos } from "@/lib/m4/pessoas.functions";
import type { MatrizDeAcesso, ModuloComPapel, PessoaComAcesso, Unidade } from "@/lib/m4/pessoas";
import { decidirCaminho, mudaAcesso, type EstadoDaConta } from "@/lib/m4/conceder";
import { avisarDeAcesso, concederAcessoLegal } from "@/lib/m4/acesso.functions";
import { changeUserRole } from "@/lib/finance/users.functions";
import { updateCareMember } from "@/lib/care/invite.functions";
import { useMyProfile } from "@/components/app/useMyProfile";
import { TrilhoM4, TopoCelularM4 } from "@/components/marca/TrilhoM4";
import { SecaoAparencia } from "@/components/marca/Aparencia";
import {
  Archive, ArrowLeft, ArrowRight, Building2, ChevronLeft, ChevronRight, ExternalLink, Palette,
  Plug, Search, Users as UsersIcon,
} from "lucide-react";
import { ConstelacaoM4 } from "@/components/marca/ConstelacaoM4";
import { Antares } from "@/components/marca/Antares";
import { PreferenciaEmailCard } from "@/components/finance/PreferenciaEmailCard";
import { UnidadesM4 } from "@/components/configuracoes/UnidadesM4";
import { CatalogoM4 } from "@/components/configuracoes/CatalogoM4";
import { EmpresasM4 } from "@/components/configuracoes/EmpresasM4";
import { IndicesM4 } from "@/components/configuracoes/IndicesM4";
import { TabelasFolhaM4 } from "@/components/configuracoes/TabelasFolhaM4";
import { ConvencoesColetivas } from "@/components/configuracoes/ConvencoesColetivas";
import { AssessorNasConfiguracoes, SUBS_ASSESSOR, type SubAssessor } from "@/components/assessor/PainelAssessor";
import { useMeusConectores } from "@/components/assessor/MeusConectores";
import { MeuPerfil } from "@/components/configuracoes/MeuPerfil";
import "@/components/configuracoes/pessoas.css";
import { FichaParaRh, PessoasNova } from "@/components/configuracoes/PessoasNova";
import { BolinhasCanto, IconeM4, gruposPara, type ChaveItem, type ItemConfig } from "@/components/configuracoes/itens";
import "@/components/marca/hub.css";
import "@/components/configuracoes/configuracoes.css";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { MODULE_LIST, MODULES, type ModuleKey } from "@/lib/modules/registry";
import { ModuleIcon } from "@/components/app/ModuleMark";
import { rotuloPapelFinance } from "@/lib/finance/roles";
import { LEGAL_ROLE_LABEL } from "@/lib/legal/acesso.functions";
import { cn } from "@/lib/utils";

/**
 * CONFIGURAÇÕES — a área do M4, não de um módulo.
 *
 * 🔴 Por que ela existe: até aqui a engrenagem do rail e o avatar apontavam os
 * DOIS para `/conta` (`hub.tsx:148` e `hub.tsx:159`), e a engrenagem dizia
 * `aria-label="Configurações"`. Prometia configuração e entregava perfil.
 *
 * Layout **B · Painel**, decidido em 06/09: cabeçalho fino, índice horizontal e
 * a lista rolando dentro do próprio contêiner. Medido no andaime: como coluna,
 * o índice tira 268px e a matriz cai de 1150 para 882px, quebrando 3 badges em
 * duas linhas — por isso ele é horizontal aqui.
 *
 * Casco da área M4 (desde 11/11/2026): `TrilhoM4` + topo `.m4a-topo` +
 * tema claro `.m4-tema` (src/components/marca/area.css). Até então: rail
 * `#141b17` e cabeçalho `#16211c` literais, copiados do hub.
 */
export const Route = createFileRoute("/configuracoes")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): Busca => ({
    ...(typeof s.item === "string" && (CHAVES as string[]).includes(s.item) ? { item: s.item as ChaveItem } : {}),
    ...(typeof s.google === "string" ? { google: s.google } : {}),
    ...(typeof s.sub === "string" && SUBS_ASSESSOR.some((x) => x.k === s.sub) ? { sub: s.sub as SubAssessor } : {}),
    ...(s.aba === "m4" || s.aba === "empresas" || s.aba === "marcas" || s.aba === "clientes" ? { aba: s.aba } : {}),
  }),
  head: () => ({ meta: [{ title: "Configurações — M4 Gestão Fitness" }] }),
  // `listarAcessos` lê `profiles` e as três tabelas de papel; nenhuma responde a
  // quem não entrou. Mesma guarda que `/conta` usa.
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: Configuracoes,
});

type ChaveMod = "m4" | ModuleKey;

/** O selo oficial do módulo (ModuleIcon, do registro); «m4» = o símbolo da M4. Nunca ícone escolhido à mão. */
function SeloMod({ k, size }: { k: ChaveMod; size: number }) {
  return <ModuleIcon module={k === "m4" ? null : MODULES[k]} size={size} />;
}

/**
 * Rótulo humano do papel. 🔴 Os três mapas JÁ EXISTEM no projeto e são a fonte:
 *   · Finance → `rotuloPapelFinance`  (src/lib/finance/roles.ts, exportado)
 *   · Legal   → `LEGAL_ROLE_LABEL`    (src/lib/legal/acesso.functions.ts, exportado)
 *   · Care    → `ROLE_LABEL`          (src/lib/care/invite.functions.ts:483)
 *
 * ⚠️ O do Care é o único SEM `export` e sem casa própria: mora enterrado num
 * arquivo de server functions. Copiar aqui é dívida consciente — o certo é
 * extraí-lo para `src/lib/care/roles.ts`, como o Finance já fez.
 */
const CARE_ROLE_LABEL: Record<string, string> = {
  gerente_geral: "Gerente geral",
  gerente_unidade: "Gerente da unidade",
  lider: "Líder",
  tecnico: "Técnico",
  professor: "Professor",
  estagiario: "Estagiário",
};

const LEGAL_LABEL = LEGAL_ROLE_LABEL as Record<string, string>;

function rotuloPapel(mod: ChaveMod | null, papel: string): string {
  if (mod === "finance") return rotuloPapelFinance(papel);
  if (mod === "care") return CARE_ROLE_LABEL[papel] ?? papel;
  if (mod === "legal") return LEGAL_LABEL[papel] ?? papel;
  if (mod === "m4") return papel === "admin" ? "Administrador" : papel;
  if (mod) return papel;
  // ⚠️ Sem módulo escolhido, o papel vem de COMUNS — e nenhum mapa sozinho
  // conhece os três. `gerente_geral` não existe no Finance, então cair no mapa
  // dele imprimia o nome técnico cru na tela. Cascata: responde o primeiro que
  // conhece o papel.
  return CARE_ROLE_LABEL[papel] ?? LEGAL_LABEL[papel] ?? rotuloPapelFinance(papel);
}

/* Papéis reais, dos enums do banco (06/09/2026).
   `care_user_roles` e `legal_user_roles` têm `unit_id`: o papel é POR UNIDADE. */
const PAPEIS: Record<ChaveMod, string[]> = {
  m4: ["admin"],
  finance: ["admin", "manager", "viewer", "socio_investidor"],
  care: ["gerente_geral", "gerente_unidade", "lider", "tecnico", "professor", "estagiario"],
  legal: ["admin", "diretor", "gerente_geral", "gerente", "advogado", "socio_investidor"],
  human: [],
  supply: [],
};
/** Os três papéis que existem em mais de um módulo. */
const COMUNS = ["admin", "gerente_geral", "socio_investidor"];

/** Nome curto e cor saem do registro — `short`, não `name` fatiado à mão. */
const COLUNAS: { key: ChaveMod; nome: string; cor: string }[] = [
  { key: "m4", nome: "M4", cor: "var(--brand-off)" },
  ...MODULE_LIST.map((m) => ({ key: m.key as ChaveMod, nome: m.short, cor: m.color })),
];

const colDe = (key: ChaveMod) => COLUNAS.find((c) => c.key === key);
/** «M4» para a área M4, «M4 Contas» para os módulos — prefixar tudo dava «M4 M4». */
const nomeLongo = (c: { key: ChaveMod; nome: string }) => (c.key === "m4" ? "M4" : `M4 ${c.nome}`);

type Papel = { p: string; un?: string };
type Pessoa = { userId: string; nome: string; email: string } & Partial<Record<ChaveMod, Papel>>;

/**
 * O papel que vale para a rede inteira e por isso NÃO leva unidade. Sai da
 * regra de cada módulo, medida: `updateCareMember` grava `unit_id: null` para
 * `gerente_geral`; `legal_conceder_papel` recusa unidades quando o papel é
 * `admin`. O Finance não tem unidade em `user_roles`.
 */
const PAPEL_DA_REDE: Record<ModuloComPapel, string | null> = {
  finance: null, care: "gerente_geral", legal: "admin",
};
const USA_UNIDADE: Record<ModuloComPapel, boolean> = {
  finance: false, care: true, legal: true,
};

/**
 * A matriz chega em `{ userId, adminM4, modulos: { finance: { papel, unidades } } }`;
 * a tela desenha `{ m4: { p }, finance: { p, un } }`. Converte num lugar só.
 */
/**
 * O texto das unidades de um papel.
 *
 * 🔴 Unidade sem nome NÃO imprime o id. O `unit_id` do Care é um uuid e o do
 * Legal é um código curto: os dois na tela são nome de coluna do banco virando
 * interface (§3.1). E também não some da conta — sumir faria a pessoa parecer
 * ter menos acesso do que tem. Ela é CONTADA e declarada como não identificada.
 */
function rotuloUnidades(unidades: Unidade[]): string | undefined {
  if (unidades.length === 0) return undefined;
  const nomes = unidades.map((u) => u.nome).filter((n): n is string => !!n);
  const semNome = unidades.length - nomes.length;
  if (semNome === 0) return nomes.join(", ");
  const anonimas = semNome === 1
    ? "1 unidade não identificada"
    : `${semNome} unidades não identificadas`;
  return [...nomes, anonimas].join(", ");
}

function daMatriz(m: MatrizDeAcesso): Pessoa[] {
  return m.pessoas.map((p) => {
    const fora: Pessoa = {
      userId: p.userId, nome: p.nome ?? p.email ?? "(sem nome)", email: p.email ?? "",
    };
    if (p.adminM4) fora.m4 = { p: "admin" };
    for (const k of ["finance", "care", "legal"] as const) {
      const v = p.modulos[k];
      if (v) fora[k] = { p: v.papel, un: rotuloUnidades(v.unidades) };
    }
    return fora;
  });
}

/**
 * As seções da área.
 *
 * 🔴 Nenhuma é tela nova. As quatro já existem sob `/contas/`, marcadas
 * `nivel: "admin_app"` no `registry.ts` — administrador do APP, não do módulo.
 * E as URLs de primeiro nível JÁ estão reservadas, todas como redirect para
 * dentro do Finance. **A mudança é inverter o redirect, não criar rota** — e
 * isso ainda não foi feito, então o link abaixo ainda cai no Finance. A tela
 * diz isso, em vez de fingir que já mora aqui.
 */
const SECOES = [
  {
    k: "pessoas", rotulo: "Pessoas e acessos", icone: UsersIcon, estado: "aqui",
    sub: "Quem entra em cada módulo, e com que papel.",
  },
  {
    k: "unidades", rotulo: "Unidades", icone: Building2, estado: "no_finance",
    href: "/unidades",
    sub: "As unidades da rede, e o que cada módulo usa delas.",
    // ⚠️ Este texto dizia «as mesmas unidades aparecem no Care e no Legal».
    // Medido em 06/09 e é FALSO: o Care resolve em `care_units` e o Legal em
    // `units`. São dois cadastros independentes — e é justamente por isso que
    // esta tela precisa existir no M4.
    porque: "Hoje existem DOIS cadastros de unidade que ninguém reconcilia: o do M4 Zelo e o do M4 Contas, que o M4 Acordo também usa. Abrir unidade é ato da rede, não do financeiro — e é por aqui que entra o lançamento de uma unidade nova.",
  },
  {
    k: "integracoes", rotulo: "Integrações", icone: Plug, estado: "interditada",
    sub: "Os sistemas de fora que conversam com o M4.",
    porque: "O EVO traz depósitos, vendas, check-ins, planos e a filial: é dado da rede inteira, e é ele que vem para cá. A conciliação bancária é do M4 Contas e fica lá.",
    interdicao: "Enquanto as duas não estiverem separadas, esta seção não aponta para nenhuma. Apontar para as duas juntas traria para o M4 uma tela que não é dele.",
  },
  {
    // 11/11/2026: claro / escuro / automático da área do M4 (Aparencia.tsx).
    k: "aparencia", rotulo: "Aparência", icone: Palette, estado: "aparencia",
    sub: "Claro, escuro ou automático.",
  },
  {
    k: "backup", rotulo: "Backup", icone: Archive, estado: "interditada",
    sub: "Cópias do que está guardado, e quando foram feitas.",
    // 🔴 Este texto dizia «faz backup do banco inteiro». MEDIDO em 06/09:
    // `exportFullBackup` leva SEIS tabelas — units, monthly_entries, extras,
    // lease_adjustments, profiles, user_roles — de 81 no schema `public`. As 31
    // `care_*` e as 12 `legal_*` ficam TODAS de fora.
    porque: "O que existe hoje leva 6 tabelas de 81, e nenhuma do M4 Zelo nem do M4 Acordo.",
    interdicao: "Um arquivo que parece completo e não é vale menos que nenhum: quem confia nele descobre a falha no dia em que precisa dele. Por isso esta seção não aponta para ele até virar backup do M4 de verdade. A tela do M4 Contas continua onde está, fazendo o que ela faz.",
  },
] as const;

function PessoasEAcessos() {
  /**
   * 🔴 Três estados, não dois (§3 do CLAUDE.md): `isLoading` = ainda não sei;
   * `isError` ou `data === null` = NÃO CONSEGUI saber; `data` = sei. O `null`
   * de `montarMatriz` NÃO vira lista vazia aqui.
   *
   * 09/12/2026: esta é a matriz que era a tela inteira de Configurações; agora
   * é o item «Pessoas e acessos». A tela nova (cargo, unidades, convite) vem
   * na etapa seguinte, com o modelo de permissões unificado.
   */
  const buscar = useServerFn(listarAcessos);
  const { data: matriz, isLoading, isError, error } = useQuery({
    queryKey: ["m4", "acessos"],
    queryFn: () => buscar(),
    retry: false,
    staleTime: 10_000,
  });
  const naoSei = isError || matriz === null;
  const LISTA: Pessoa[] = matriz ? daMatriz(matriz) : [];

  const [texto, setTexto] = useState("");
  const [mod, setMod] = useState<ChaveMod | null>(null);
  const [papel, setPapel] = useState<string | null>(null);
  /**
   * ⭐ Guarda o ID, não o objeto. Depois de conceder, a matriz é buscada de
   * novo — e uma ficha presa ao objeto antigo continuaria mostrando o papel de
   * antes, fazendo a tela desmentir a escrita que ela mesma acabou de fazer.
   */
  const [abertaId, setAbertaId] = useState<string | null>(null);

  const papeisOferecidos = mod ? PAPEIS[mod] : COMUNS;

  const visiveis = useMemo(() => {
    const q = texto.trim().toLowerCase();
    const ordenadas = [...LISTA].sort((a, b) => {
      // Quem é admin do M4 vem primeiro: numa tela de acesso, é a informação
      // que muda o que a pessoa faz depois de ler.
      const aa = a.m4?.p === "admin" ? 0 : 1;
      const bb = b.m4?.p === "admin" ? 0 : 1;
      return aa !== bb ? aa - bb : a.nome.localeCompare(b.nome, "pt-BR");
    });
    return ordenadas.filter((pe) => {
      if (mod && !pe[mod]) return false;
      if (papel) {
        const casa = mod ? pe[mod]?.p === papel : COLUNAS.some((c) => pe[c.key]?.p === papel);
        if (!casa) return false;
      }
      if (!q) return true;
      const campos = [pe.nome, pe.email];
      for (const c of COLUNAS) {
        const v = pe[c.key];
        if (!v) continue;
        // A busca alcança o rótulo humano E o nome técnico: quem vem do banco
        // procura «gerente_unidade», quem vem da tela procura «Gerente da unidade».
        campos.push(c.nome, v.p, rotuloPapel(c.key, v.p), v.un ?? "");
      }
      return campos.some((c) => c.toLowerCase().includes(q));
    });
  }, [texto, mod, papel, LISTA]);

  const aberta = abertaId ? (LISTA.find((p) => p.userId === abertaId) ?? null) : null;
  const bruta = abertaId ? (matriz?.pessoas.find((p) => p.userId === abertaId) ?? null) : null;
  const admins = matriz?.adminsM4 ?? 0;
  const umSo = matriz?.emUmModuloSo ?? 0;
  const limpo = !texto.trim() && !mod && !papel;
  /** Módulo escolhido que ainda não guarda papel — Human e Supply, hoje. */
  const naoLancado = !!mod && PAPEIS[mod].length === 0;


  return (
    <div className="space-y-3">
      <div className="flex items-center gap-x-5 gap-y-2 flex-wrap">
        {aberta ? (
          <>
            <button
              type="button"
              onClick={() => setAbertaId(null)}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Todas as pessoas
            </button>
            <span className="font-display text-[15px] font-bold">{aberta.nome}</span>
            <span className="font-mono text-[11.5px] text-muted-foreground">{aberta.email}</span>
          </>
        ) : (
          !naoSei && !isLoading && (
            <div className="flex items-center gap-4 flex-wrap">
              <StatInline label="com acesso" value={LISTA.length} />
              <StatInline label="admins" value={admins} />
              <StatInline label="um módulo só" value={umSo} />
            </div>
          )
        )}
      </div>
      {aberta && bruta ? (
                <FichaDaPessoa
                  bruta={bruta}
                  unidades={matriz!.unidadesPorModulo}
                />
              ) : isLoading ? (
                <section className="rounded-2xl border border-border bg-card p-10 text-center">
                  <p className="text-sm text-muted-foreground">Consultando os acessos…</p>
                </section>
              ) : naoSei ? (
                /* 🔴 «Não consegui saber» NÃO vira lista vazia: a tela diria
                   «ninguém tem acesso» quando a verdade é que uma consulta
                   falhou (§3). */
                <section className="rounded-2xl border border-destructive/40 bg-card p-6">
                  <h2 className="font-display text-sm uppercase tracking-wider text-destructive">
                    Não consegui ler os acessos
                  </h2>
                  <p className="mt-2 text-[13px] text-muted-foreground max-w-[70ch]">
                    Uma das consultas falhou, então <strong>não dá para dizer quem tem acesso a
                    quê</strong> — e mostrar uma lista pela metade seria pior que não mostrar
                    nada: célula vazia pareceria «não tem acesso».
                  </p>
                  {error instanceof Error && (
                    <p className="mt-3 font-mono text-[11.5px] text-muted-foreground">{error.message}</p>
                  )}
                </section>
              ) : (
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
                  <div className="relative">
                    <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                    <Input
                      value={texto}
                      onChange={(e) => setTexto(e.target.value)}
                      className="pl-9"
                      placeholder="Buscar por pessoa, e-mail, módulo, papel ou unidade…"
                      aria-label="Buscar pessoa, e-mail, módulo, papel ou unidade"
                    />
                  </div>

                  <Filtro rotulo="Módulo">
                    {COLUNAS.map((c) => {
                      return (
                        <Chip
                          key={c.key}
                          ativo={mod === c.key}
                          cor={c.cor}
                          onClick={() => {
                            const novo = mod === c.key ? null : c.key;
                            setMod(novo);
                            const lista = novo ? PAPEIS[novo] : COMUNS;
                            if (papel && !lista.includes(papel)) setPapel(null);
                          }}
                        >
                          <SeloMod k={c.key} size={16} />
                          {c.nome}
                          <span className="font-mono tabular-nums text-[10px] text-muted-foreground">
                            {LISTA.filter((pe) => pe[c.key]).length}
                          </span>
                        </Chip>
                      );
                    })}
                  </Filtro>

                  <Filtro rotulo="Papel">
                    {papeisOferecidos.map((r) => (
                      <Chip key={r} ativo={papel === r} onClick={() => setPapel(papel === r ? null : r)}>
                        {rotuloPapel(mod, r)}
                      </Chip>
                    ))}
                    <span className="text-[11px] text-muted-foreground">
                      {mod
                        ? naoLancado && `${nomeLongo(colDe(mod)!)} ainda não foi lançado`
                        : "papéis que existem em mais de um módulo — escolha um módulo para ver os dele"}
                    </span>
                  </Filtro>

                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                      <b className="text-foreground">{visiveis.length}</b> de {LISTA.length} pessoas
                    </span>
                    {!limpo && (
                      <Button variant="ghost" size="sm" className="h-7 text-[11px]"
                        onClick={() => { setTexto(""); setMod(null); setPapel(null); }}>
                        limpar tudo
                      </Button>
                    )}
                  </div>

                  {/* ── Tela estreita: cartão por pessoa. Sete colunas não cabem
                      em 390px, e rolagem horizontal numa matriz esconde
                      justamente a coluna que se procura. ── */}
                  <div className="space-y-2 sm:hidden">
                    {visiveis.map((pe) => (
                      <button
                        key={pe.email}
                        onClick={() => setAbertaId(pe.userId)}
                        className="w-full text-left rounded-xl bg-muted/40 p-3 hover:bg-muted transition-colors"
                      >
                        <div className="font-semibold text-[13px]">{pe.nome}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{pe.email}</div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {COLUNAS.map((c) => {
                            const v = pe[c.key];
                            if (!v) return null;
                            return (
                              <span key={c.key}
                                className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-md text-foreground"
                                style={{ background: `color-mix(in srgb, ${c.cor} 18%, var(--card))` }}>
                                <SeloMod k={c.key} size={14} />
                                {rotuloPapel(c.key, v.p)}
                                {v.un && <span className="text-muted-foreground">· {v.un}</span>}
                              </span>
                            );
                          })}
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* ── MATRIZ — coluna por módulo; a célula vazia diz «não tem».
                      A lista rola no próprio contêiner e o cabeçalho fica preso:
                      a página não rola junto. ── */}
                  <div className="hidden sm:block overflow-x-auto max-h-[54vh] overflow-y-auto [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10 [&_thead_th]:bg-card">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-[10px] uppercase tracking-[0.14em]">Pessoa</TableHead>
                          {COLUNAS.map((c) => {
                            return (
                              <TableHead key={c.key} className="text-[10px] uppercase tracking-[0.14em] whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5" style={{ color: c.cor }}>
                                  <SeloMod k={c.key} size={16} />
                                  <span className="text-muted-foreground">{c.nome}</span>
                                </span>
                              </TableHead>
                            );
                          })}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visiveis.map((pe) => (
                          <TableRow
                            key={pe.email}
                            onClick={() => setAbertaId(pe.userId)}
                            className="cursor-pointer"
                          >
                            <TableCell className="align-top">
                              <div className="font-semibold text-[13px] whitespace-nowrap">{pe.nome}</div>
                              <div className="font-mono text-[10px] text-muted-foreground">{pe.email}</div>
                            </TableCell>
                            {COLUNAS.map((c) => {
                              const v = pe[c.key];
                              return (
                                <TableCell key={c.key} className="align-top">
                                  {v ? (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-md text-foreground whitespace-nowrap"
                                      style={{ background: `color-mix(in srgb, ${c.cor} 18%, var(--card))` }}
                                    >
                                      {rotuloPapel(c.key, v.p)}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground/30 text-[13px]">—</span>
                                  )}
                                  {v?.un && (
                                    <div className="text-[10px] text-muted-foreground mt-0.5">{v.un}</div>
                                  )}
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {visiveis.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-8 text-center">
                      {/* 🔴 «Não tem» com motivo conhecido não pode virar «não
                          achei». Human e Supply devolvem zero porque o módulo
                          não existe ainda — dizer «ninguém casa com estes
                          filtros» manda a pessoa mexer na busca para consertar
                          uma coisa que não está quebrada. */}
                      <p className="text-sm text-muted-foreground">
                        {naoLancado ? (
                          <>
                            O <span className="text-foreground">{nomeLongo(colDe(mod!)!)}</span> ainda
                            não foi lançado. Ninguém tem acesso porque ele ainda não existe.
                          </>
                        ) : (
                          <>
                            Ninguém casa com{" "}
                            <span className="font-mono text-foreground">
                              {texto.trim() ? `"${texto.trim()}"` : "estes filtros"}
                            </span>.
                          </>
                        )}
                      </p>
                      <Button variant="outline" size="sm" className="mt-3"
                        onClick={() => { setTexto(""); setMod(null); setPapel(null); }}>
                        Limpar e ver as {LISTA.length}
                      </Button>
                    </div>
                  )}
                </section>
              )}
    </div>
  );
}

type Busca = { item?: ChaveItem; google?: string; sub?: SubAssessor; aba?: "m4" | "empresas" | "marcas" | "clientes" };
const CHAVES: ChaveItem[] = ["perfil", "avisos", "assessor", "aparencia", "empresa", "pessoas", "unidades", "empresas", "catalogo", "indices", "tabelas", "convencoes", "integracoes", "backup"];

function Configuracoes() {
  const { item, google, sub } = Route.useSearch();
  const navigate = useNavigate();
  const { data: profile } = useMyProfile();
  const conectores = useMeusConectores();
  const admin = profile?.isAdmin === true;
  const assessor = admin || conectores.data?.liberado === true;
  const grupos = gruposPara({ admin, assessor });
  const todos = grupos.flatMap((g) => g.itens.map((i) => ({ ...i, grupo: g.nome })));
  /** «De fora»: não administra e não usa o Matheus IV — só o grupo Você. */
  const deFora = !admin && !assessor;
  const [sel, setSel] = useState<ChaveItem>("perfil");

  const abrir = (k: ChaveItem | null) =>
    void navigate({ to: "/configuracoes", search: k ? { item: k } : {}, replace: false });
  const limparRetorno = useCallback(() => {
    // O retorno do Google serve à agenda da M4 e à de cada pessoa: volta à tela principal do assessor.
    void navigate({ to: "/configuracoes", search: { item: "assessor" }, replace: true });
  }, [navigate]);
  const irSub = useCallback(
    (s: SubAssessor | null) => void navigate({ to: "/configuracoes", search: s ? { item: "assessor", sub: s } : { item: "assessor" } }),
    [navigate],
  );

  // Link antigo «?item=empresa» (14/12/2026: a ficha da M4 virou a aba «M4» de Empresas e marcas).
  useEffect(() => {
    if (item === "empresa") void navigate({ to: "/configuracoes", search: { item: "empresas", aba: "m4" }, replace: true });
  }, [item, navigate]);
  // item que a pessoa não vê (ou ainda carregando o perfil) não abre por link
  const aberto = item && todos.some((i) => i.k === item && !i.emDecisao) ? item : null;
  const atual = todos.find((i) => i.k === (aberto ?? sel)) ?? todos[0];
  // quem é de fora sempre vê a lista ao lado (no PC), com Meu perfil aberto
  const itemDeFora = deFora ? (aberto ?? "perfil") : null;

  // Assessor: o título é «Assessor» (Gustavo, 09/12); numa subpágina, o nome dela, e o voltar leva ao Assessor.
  const subAberta = aberto === "assessor" && admin && sub ? SUBS_ASSESSOR.find((x) => x.k === sub) : undefined;
  const titulo = subAberta ? subAberta.nome : aberto === "assessor" ? "Assessor" : aberto && !deFora ? atual.nome : "Configurações";

  return (
    <div className={`m4h${!aberto && !deFora ? " m4h--cabe" : ""} m4-marca m4-tema m4c${deFora ? " m4c-fora m4c-painel-bolinhas" : !aberto ? " m4c-painel-bolinhas" : ""}`}>
      <TrilhoM4 ativo="configuracoes" titulo={profile?.display_name ?? undefined} />

      <div className="m4h-corpo m4h-corpo--painel">
        <header className="m4h-topo m4h-topo--recorte">
          <ConstelacaoM4 className="m4h-constelacao" cintilar />
          <div className="m4h-miolo">
            <TopoCelularM4 ativo="configuracoes" />
            <h1>{titulo}</h1>
            {aberto && !deFora ? (
              <p>
                <button type="button" className="m4c-volta" onClick={() => (subAberta ? irSub(null) : abrir(null))}>
                  <ChevronLeft aria-hidden="true" /> {subAberta ? "Assessor" : "Configurações"}
                </button>
              </p>
            ) : (
              <p>{deFora ? "A sua conta no M4." : "A sua conta e a empresa, num lugar só."}</p>
            )}
          </div>
        </header>

        <div className="m4h-base">
          <main className="m4h-miolo" style={{ width: "100%" }}>
            {deFora ? (
              <>
                <BolinhasCanto />
                <BolinhasCanto direita />
                {/* celular: um cartão por item; tocar abre o item */}
                {!aberto && (
                  <div className="m4c-cartoes">
                    {grupos[0].itens.map((i) => (
                      <button key={i.k} type="button" className="m4c-cartao" onClick={() => abrir(i.k)}>
                        <IconeM4 nome={i.icone} />
                        <span>
                          <b>{i.nome}</b>
                          <span className="m4c-d">{i.k === "avisos" ? "O que chega por e-mail." : i.d}</span>
                        </span>
                        <ChevronRight aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
                <div className="m4c-lado" style={aberto ? { display: "grid" } : undefined}>
                  <nav className="m4c-menu" aria-label="Configurações">
                    {grupos.map((g) => (
                      <div key={g.k}>
                        <div className="m4c-menu-grupo">{g.nome}</div>
                        {g.itens.map((i) => (
                          <button
                            key={i.k}
                            type="button"
                            aria-current={itemDeFora === i.k ? "page" : undefined}
                            onClick={() => abrir(i.k)}
                          >
                            <IconeM4 nome={i.icone} pequeno />
                            {i.nome}
                          </button>
                        ))}
                      </div>
                    ))}
                  </nav>
                  <div className="m4c-item">
                    <ItemAberto k={itemDeFora!} google={google} aoLerRetorno={limparRetorno} sub={sub} irSub={irSub} />
                  </div>
                </div>
              </>
            ) : aberto ? (
              <div className="m4c-item" style={aberto === "pessoas" || aberto === "unidades" || aberto === "empresas" || aberto === "empresa" || aberto === "catalogo" || (aberto === "assessor" && !subAberta) ? { maxWidth: "none" } : undefined}>
                <ItemAberto k={aberto} google={google} aoLerRetorno={limparRetorno} sub={sub} irSub={irSub} />
              </div>
            ) : (
              <>
                <BolinhasCanto />
                <div className={`m4c-colunas${grupos.length === 1 ? " m4c-colunas--uma" : ""}`}>
                  {grupos.map((g) => (
                    <section key={g.k} className="m4c-bloco" aria-labelledby={`m4c-g-${g.k}`}>
                      <h2 id={`m4c-g-${g.k}`}>{g.nome}</h2>
                      <p className="m4c-ex">{g.ex}</p>
                      {g.itens.map((i, n) => (
                        <div key={i.k}>
                          {n > 0 && <hr />}
                          <button
                            type="button"
                            className={`m4c-linha${sel === i.k ? " m4c-linha--sel" : ""}`}
                            onMouseEnter={() => setSel(i.k)}
                            onFocus={() => setSel(i.k)}
                            onClick={() => (i.emDecisao ? setSel(i.k) : abrir(i.k))}
                          >
                            <IconeM4 nome={i.icone} />
                            <span className="m4c-tx">
                              <b>{i.nome}</b>
                              <small>{i.d}</small>
                            </span>
                            {i.emDecisao && <span className="m4c-em-decisao">{i.emBreve ? "em breve" : "em decisão"}</span>}
                            <ChevronRight aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </section>
                  ))}
                  {grupos.length === 1 && <FichaDoItem it={atual} abrir={abrir} />}
                </div>
                {grupos.length > 1 && <FichaDoItem it={atual} abrir={abrir} />}
              </>
            )}
          </main>
        </div>
      </div>
      <Antares saudacao={saudacaoPorHora(new Date().getHours())} nome={(profile?.display_name ?? "").split(" ")[0]} centro />
    </div>
  );
}

function saudacaoPorHora(h: number) {
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

/** A ficha marinho embaixo das colunas: o item sob o mouse, e o botão que abre. */
function FichaDoItem({ it, abrir }: { it: ItemConfig & { grupo: string }; abrir: (k: ChaveItem) => void }) {
  const sc = SECOES.find((s) => s.k === it.k);
  const texto = it.emDecisao && !it.emBreve && sc && "interdicao" in sc ? sc.porque : it.d;
  return (
    <div className="m4c-ficha" aria-live="polite">
      <IconeM4 nome={it.icone} />
      <div>
        <span className="m4c-ficha-de">{it.grupo}</span>
        <h3>{it.nome}</h3>
        <p>{texto}</p>
        {it.emDecisao ? (
          <span className="m4c-em-decisao" style={{ display: "inline-block", marginTop: 12 }}>{it.emBreve ? "em breve" : "em decisão"}</span>
        ) : (
          <button type="button" className="m4c-abrir" onClick={() => abrir(it.k)}>
            Abrir {it.nome} <ArrowRight aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function ItemAberto({
  k,
  google,
  aoLerRetorno,
  sub,
  irSub,
}: {
  k: ChaveItem;
  google?: string;
  aoLerRetorno: () => void;
  sub?: SubAssessor;
  irSub: (s: SubAssessor | null) => void;
}) {
  const { data: profile } = useMyProfile();
  const { aba } = Route.useSearch();
  if (k === "perfil") return <MeuPerfil />;
  if (k === "avisos") return <PreferenciaEmailCard />;
  if (k === "aparencia") return <SecaoAparencia />;
  if (k === "assessor")
    return (
      <AssessorNasConfiguracoes admin={profile?.isAdmin === true} sub={sub} irSub={irSub} google={google} aoLerRetorno={aoLerRetorno} />
    );
  if (k === "pessoas")
    return (
      <>
        <FichaParaRh />
        <PessoasNova semCadastro />
      </>
    );
  if (k === "unidades") return <UnidadesM4 />;
  if (k === "empresa") return <EmpresasM4 abaInicial="m4" />;
  if (k === "catalogo") return <CatalogoM4 />;
  if (k === "empresas") return <EmpresasM4 key={aba ?? "empresas"} abaInicial={aba ?? "empresas"} />;
  if (k === "indices") return <IndicesM4 />;
  if (k === "tabelas") return <TabelasFolhaM4 />;
  if (k === "convencoes") return <ConvencoesColetivas />;
  const sc = SECOES.find((s) => s.k === k);
  if (sc?.estado === "no_finance") return <SecaoNoFinance sc={sc as SecaoNoFinanceProps["sc"]} />;
  if (sc?.estado === "interditada") return <SecaoInterditada sc={sc as SecaoInterditadaProps["sc"]} />;
  return null;
}

/** Métrica em linha — a forma do layout painel, onde não há cartão de métrica. */
function StatInline({ label, value }: { label: string; value: number }) {
  return (
    <span className="text-[13px] text-muted-foreground whitespace-nowrap">
      <span className="font-mono tabular-nums font-semibold text-foreground">{value}</span> {label}
    </span>
  );
}

/**
 * Ficha de uma pessoa. 🔴 SÓ LEITURA por enquanto — e a tela diz isso.
 *
 * A regra de como conceder já existe e está testada (`src/lib/m4/conceder.ts`),
 * e a server fn do Legal também (`concederAcessoLegal`). O que falta é ligar os
 * botões. Botão que não faz nada é pior que botão ausente: ensina a duvidar dos
 * outros.
 */
function FichaDaPessoa({ bruta, unidades }: {
  bruta: PessoaComAcesso;
  unidades: { care: Unidade[]; legal: Unidade[] };
}) {
  const { data: euProfile } = useMyProfile();
  const quemConcede = euProfile?.display_name?.trim() || "quem administra o M4";

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="font-display text-sm uppercase tracking-wider">Acesso por módulo</h2>
        <p className="mt-1 text-[12.5px] text-muted-foreground max-w-[72ch]">
          {bruta.adminM4
            ? "Administrador do M4: entra em todos os módulos."
            : "Sem papel no M4. O acesso desta pessoa é decidido módulo a módulo."}
        </p>

        <div className="mt-4 space-y-2">
          {(["finance", "care", "legal"] as const).map((m) => (
            <LinhaDoModulo
              key={m}
              modulo={m}
              bruta={bruta}
              unidades={m === "finance" ? [] : unidades[m]}
              quemConcede={quemConcede}
            />
          ))}
        </div>
      </section>

      {(["human", "supply"] as const).some((k) => PAPEIS[k].length === 0) && (
        <p className="text-[12px] text-muted-foreground px-1">
          O M4 Equipe e o M4 Insumo não aparecem aqui porque ainda não foram lançados — não há papel
          para dar.
        </p>
      )}
    </div>
  );
}

/**
 * Uma linha: o que esta pessoa tem neste módulo, e o que dá para fazer.
 *
 * 🔴 Quem decide o que oferecer é `decidirCaminho`, a regra pura de
 * `conceder.ts` — a tela não repete a decisão em `if`. Isso importa porque a
 * ORDEM das perguntas é a regra: o que IMPEDE vem antes do que se quer fazer, e
 * dois testes travam isso. Uma segunda cópia aqui divergiria na primeira pressa.
 *
 * ⚠️ Cada módulo é escrito pela função DELE — `changeUserRole`, `updateCareMember`,
 * `concederAcessoLegal` —, cada uma com a sua guarda no banco. Não existe uma
 * quarta função que conceda «no M4»: isso seria uma porta nova.
 */
function LinhaDoModulo({ modulo, bruta, unidades, quemConcede }: {
  modulo: ModuloComPapel;
  bruta: PessoaComAcesso;
  unidades: Unidade[];
  quemConcede: string;
}) {
  const qc = useQueryClient();
  const trocarFinance = useServerFn(changeUserRole);
  const trocarCare = useServerFn(updateCareMember);
  const concederLegal = useServerFn(concederAcessoLegal);
  const avisar = useServerFn(avisarDeAcesso);

  const atual = bruta.modulos[modulo] ?? null;
  const [aberto, setAberto] = useState(false);
  const [papel, setPapel] = useState(atual?.papel ?? PAPEIS[modulo][0] ?? "");
  const [uns, setUns] = useState<string[]>(atual?.unidades.map((u) => u.id) ?? []);
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const col = colDe(modulo)!;
  const conviteParado = bruta.convitePendente[modulo];

  /**
   * 🔴 O estado da conta tem de ser um dos quatro do enum. Qualquer outra coisa
   * — inclusive `null` — é «não sei em que estado esta conta está», e aí a tela
   * NÃO oferece ação: oferecer seria apostar que a conta está ativa.
   */
  const ESTADOS: EstadoDaConta[] = ["pending", "approved", "denied", "suspended"];
  const estado = ESTADOS.find((e) => e === bruta.estadoDaConta) ?? null;

  const decisao = estado
    ? decidirCaminho(
        {
          conta: { userId: bruta.userId, status: estado },
          papelAtual: atual?.papel ?? null,
          // `null` (não conferi) entra como `false`: granting mesmo com convite
          // parado dá o acesso, que é o que se queria. Mas a tela AVISA abaixo
          // que não conferiu, em vez de deixar parecer que não há convite.
          convitePendente: conviteParado === true,
        },
        modulo,
      )
    : null;

  const daParaAgir = !!decisao && mudaAcesso(decisao.caminho);
  const papelDaRede = PAPEL_DA_REDE[modulo];
  const pedeUnidade = USA_UNIDADE[modulo] && papel !== papelDaRede;
  const semListaDeUnidade = pedeUnidade && unidades.length === 0;

  async function executar() {
    setSalvando(true);
    try {
      if (modulo === "finance") {
        await trocarFinance({ data: { userId: bruta.userId, role: papel as never } });
      } else if (modulo === "care") {
        await trocarCare({ data: { user_id: bruta.userId, role: papel as never, unit_ids: pedeUnidade ? uns : [] } });
      } else {
        await concederLegal({ data: { alvo: bruta.userId, papel: papel as never, unidades: pedeUnidade ? uns : [] } });
      }
      toast.success(`Acesso ao ${nomeLongo(col)} atualizado.`);

      // 🔴 O aviso vem DEPOIS e é separado: se ele falhar, o acesso já entrou, e
      // a tela tem de dizer isso em vez de fingir que nada aconteceu.
      if (decisao?.avisaPorEmail && bruta.email) {
        try {
          await avisar({
            data: {
              para: bruta.email,
              nome: bruta.nome || bruta.email,
              concedidoPor: quemConcede,
              modulo,
              papelLabel: rotuloPapel(modulo, papel),
              unidades: pedeUnidade
                ? uns.map((id) => unidades.find((u) => u.id === id)?.nome ?? "").filter(Boolean)
                : [],
            },
          });
          toast.success("Avisei por e-mail.");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "O acesso entrou, mas o aviso não foi enviado.");
        }
      }
      await qc.invalidateQueries({ queryKey: ["m4", "acessos"] });
      setAberto(false);
      setConfirmando(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui mudar o acesso.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="rounded-xl border border-border/60 p-3">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <span className="flex items-center gap-2.5 min-w-0">
          <SeloMod k={modulo} size={28} />
          <span className="font-semibold text-[13px]">{nomeLongo(col)}</span>
        </span>

        <span className="flex items-center gap-3 min-w-0">
          <span className="text-right min-w-0">
            {atual ? (
              <>
                <span className="block text-[13px] font-semibold">{rotuloPapel(modulo, atual.papel)}</span>
                {rotuloUnidades(atual.unidades) && (
                  <span className="block text-[11.5px] text-muted-foreground">
                    {rotuloUnidades(atual.unidades)}
                  </span>
                )}
              </>
            ) : (
              <span className="text-[12.5px] text-muted-foreground">sem acesso</span>
            )}
          </span>
          {daParaAgir && !aberto && (
            <Button size="sm" variant="outline" className="h-7 text-[11.5px] shrink-0"
              onClick={() => setAberto(true)}>
              {decisao!.acao}
            </Button>
          )}
        </span>
      </div>

      {/* O motivo de NÃO dar para agir é sempre dito — «sem botão» sozinho
          pareceria defeito da tela. */}
      {decisao && !daParaAgir && (
        <p className="mt-2 text-[12px] text-muted-foreground max-w-[72ch]">{decisao.motivo}</p>
      )}
      {!decisao && (
        <p className="mt-2 text-[12px] text-muted-foreground max-w-[72ch]">
          Não sei em que estado está a conta desta pessoa, então não ofereço mudança de acesso —
          seria apostar que ela está ativa.
        </p>
      )}
      {conviteParado === null && (
        <p className="mt-2 text-[12px] text-warning max-w-[72ch]">
          Não consegui conferir se já existe convite parado para este módulo.
        </p>
      )}

      {aberto && decisao && (
        <div className="mt-3 pt-3 border-t border-border/60 space-y-3">
          <p className="text-[12px] text-muted-foreground max-w-[72ch]">{decisao.motivo}</p>

          <div>
            <label className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
              Papel
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PAPEIS[modulo].map((r) => (
                <Chip key={r} ativo={papel === r} cor={col.cor}
                  onClick={() => { setPapel(r); setConfirmando(false); }}>
                  {rotuloPapel(modulo, r)}
                </Chip>
              ))}
            </div>
          </div>

          {pedeUnidade && (
            <div>
              <label className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
                Unidades
              </label>
              {semListaDeUnidade ? (
                <p className="mt-1.5 text-[12px] text-warning max-w-[72ch]">
                  Não consegui ler a lista de unidades, e este papel exige ao menos uma. Sem ela eu
                  só conseguiria mandar um pedido que o servidor recusaria.
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {unidades.map((u) => (
                    <Chip key={u.id} ativo={uns.includes(u.id)} cor={col.cor}
                      onClick={() => {
                        setConfirmando(false);
                        setUns((v) => v.includes(u.id) ? v.filter((x) => x !== u.id) : [...v, u.id]);
                      }}>
                      {u.nome ?? "unidade não identificada"}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          )}

          {papel === papelDaRede && (
            <p className="text-[11.5px] text-muted-foreground">
              Este papel vale para a rede inteira — não se escolhe unidade.
            </p>
          )}

          {/* 🔴 DOIS PASSOS. A frase diz exatamente o que vai acontecer, e diz
              se um e-mail é enviado — e-mail não se desfaz. */}
          <div className="flex items-center justify-end gap-2 flex-wrap">
            <Button size="sm" variant="ghost" className="h-7 text-[11.5px]"
              onClick={() => { setAberto(false); setConfirmando(false); }}>
              cancelar
            </Button>
            {!confirmando ? (
              <Button size="sm" variant="outline" className="h-7 text-[11.5px]"
                disabled={semListaDeUnidade || (pedeUnidade && uns.length === 0)}
                onClick={() => setConfirmando(true)}>
                {decisao.acao}
              </Button>
            ) : (
              <Button size="sm" className="h-7 text-[11.5px]" disabled={salvando} onClick={executar}>
                {salvando ? "Salvando…" : "Confirmar"}
              </Button>
            )}
          </div>

          {confirmando && (
            <p className="text-[12px] text-right max-w-[72ch] ml-auto">
              <span className="text-foreground font-semibold">{bruta.nome || bruta.email}</span> passa
              a entrar no {nomeLongo(col)} como{" "}
              <span className="text-foreground font-semibold">{rotuloPapel(modulo, papel)}</span>
              {pedeUnidade && uns.length > 0 && (
                <> em {uns.map((id) => unidades.find((u) => u.id === id)?.nome ?? "?").join(", ")}</>
              )}
              .{" "}
              {decisao.avisaPorEmail
                ? <span className="text-warning">Um e-mail é enviado para {bruta.email} avisando.</span>
                : "Nenhum e-mail é enviado."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Seção INTERDITADA: a decisão de o que ela vira ainda não foi tomada, e por
 * isso ela não aponta para lugar nenhum.
 *
 * 🔴 Interditar é uma decisão, não uma pendência — e a diferença aparece no
 * texto. Ele diz o que existe hoje, o que há de errado com isso, e por que
 * apontar para lá seria pior que não apontar. Seção que só dissesse «em breve»
 * não explicaria nada e ainda soaria como promessa de data.
 */
interface SecaoInterditadaProps {
  sc: { rotulo: string; sub: string; porque: string; interdicao: string };
}

function SecaoInterditada({ sc }: SecaoInterditadaProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-baseline gap-2.5 flex-wrap">
        <h2 className="font-display text-sm uppercase tracking-wider">{sc.rotulo}</h2>
        <span className="text-[9px] uppercase tracking-[0.12em] font-semibold px-1.5 py-0.5 rounded border border-warning/40 text-warning">
          em decisão
        </span>
      </div>
      <p className="mt-1 text-[13px] text-muted-foreground max-w-[72ch]">{sc.sub}</p>

      <div className="mt-4 rounded-xl bg-muted/40 p-4 border-l-2 border-warning/50">
        <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
          Por que esta seção ainda não abre nada
        </div>
        <p className="mt-1.5 text-[12.5px] text-muted-foreground max-w-[72ch]">{sc.porque}</p>
        <p className="mt-2 text-[12.5px] text-muted-foreground max-w-[72ch]">{sc.interdicao}</p>
      </div>
    </section>
  );
}

/**
 * Seção que ainda mora dentro do M4 Contas. Não finjo que já mudou de lugar:
 * digo onde ela está, para onde vai, e por quê.
 */
interface SecaoNoFinanceProps {
  sc: { rotulo: string; sub: string; href: string; porque: string };
}

function SecaoNoFinance({ sc }: SecaoNoFinanceProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-sm uppercase tracking-wider">{sc.rotulo}</h2>
      <p className="mt-1 text-[13px] text-muted-foreground max-w-[72ch]">{sc.sub}</p>

      <div className="mt-4 rounded-xl bg-muted/40 p-4">
        <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
          Onde esta tela está hoje
        </div>
        <p className="mt-1.5 text-[12.5px] text-muted-foreground max-w-[72ch]">
          Ela ainda é uma tela do M4 Contas. O link abaixo abre a tela que já existe — ela funciona,
          só não mora aqui ainda.
        </p>
        <a
          href={sc.href}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[13px] font-semibold hover:border-primary/50"
        >
          Abrir {sc.rotulo} <ExternalLink className="size-3.5" />
        </a>
      </div>

      <p className="mt-4 text-[12.5px] text-muted-foreground max-w-[72ch]">
        <span className="text-foreground font-semibold">Por que ela vem para cá: </span>
        {sc.porque}
      </p>
    </section>
  );
}

function Filtro({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold w-14 shrink-0">
        {rotulo}
      </span>
      {children}
    </div>
  );
}

function Chip({ ativo, cor, onClick, children }: {
  ativo: boolean; cor?: string; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={ativo}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
        ativo ? "text-foreground" : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40",
      )}
      style={ativo ? {
        borderColor: cor ?? "var(--brand-off)",
        background: `color-mix(in srgb, ${cor ?? "var(--brand-off)"} 16%, var(--card))`,
      } : undefined}
    >
      {children}
    </button>
  );
}
