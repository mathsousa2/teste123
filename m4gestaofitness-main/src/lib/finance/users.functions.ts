import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { LeituraCadastro } from "./conviteReenvio";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rotuloPapelFinance } from "./roles";

/**
 * 🔴 `diretor` ENTROU AQUI EM 09/09/2026, e isso reverte a `0033`.
 *
 * A `0033` (08/09) decidiu que `diretor` era papel ACRESCENTADO — quem o
 * tinha continuava `admin`. O Gustavo decidiu outra coisa: a diretora **vê
 * tudo que o admin vê, menos as chaves de integração**. Isso é papel
 * PRÓPRIO, no nível de admin, e por isso ele entra no enum e no seletor.
 *
 * ⚠️ Os dois modelos convivem de propósito: quem é `admin` E direção ao
 *    mesmo tempo (o caso do dono) tem as DUAS linhas em `user_roles`, e
 *    ganha/perde a segunda pelo interruptor, não pelo seletor.
 */
const ROLE = z.enum(["admin", "diretor", "manager", "socio_investidor", "viewer"]);
export type AppRole = z.infer<typeof ROLE>;

/**
 * A HIERARQUIA DOS PAPÉIS, e ela mora aqui porque estava em DOIS lugares.
 *
 * 🔴 Até 09/09/2026 havia duas cópias: um `rank()` dentro de `listAllUsers`
 * e uma cadeia de ternários dentro de `getMyProfile`. Duas fontes para o
 * mesmo fato é uma delas virando cópia, e cópia diverge (§2.1 do CLAUDE.md)
 * — e divergiu na hora exata em que `diretor` virou papel próprio: o `rank`
 * ganhou o novo papel e a cadeia de ternários não, o que faria a diretora
 * sem admin resolver para **null** e cair como se não tivesse papel nenhum.
 *
 * ⭐ Quem tem MAIS DE UM papel resolve para o mais alto. É o caso do dono,
 * que é `admin` e direção ao mesmo tempo: ele resolve para `admin`, e o
 * cargo de direção aparece por `isDiretor`, que lê a LISTA, não este valor.
 */
export const HIERARQUIA: ReadonlyArray<AppRole> = [
  "admin", "diretor", "manager", "socio_investidor", "viewer",
];

/** O papel que vale, entre os que a pessoa tem. `null` = não tem nenhum. */
export function papelPrincipal(list: readonly AppRole[]): AppRole | null {
  for (const p of HIERARQUIA) if (list.includes(p)) return p;
  return null;
}
export type AccountStatus = "pending" | "approved" | "denied" | "suspended";
export type Gender = "masculino" | "feminino";

export interface MyProfile {
  id: string;
  display_name: string | null;
  email: string | null;
  status: AccountStatus;
  denial_reason: string | null;
  role: AppRole | null;
  isAdmin: boolean;
  /** Vê o painel de operação inteiro: admin OU direção. Não dá acesso ao menu de administração. */
  vePainelCompleto: boolean;
  canEdit: boolean;
  /** Sócio-investidor: leitura de portal, histórico, análise, projeção e dívida. */
  isSocio: boolean;
  /** Papéis sem nenhuma permissão de escrita no Finance. */
  isReadOnly: boolean;
  /**
   * Direção do M4 Contas: quem decide os pedidos de correção que vêm do
   * M4 Acordo (migration 0033, 08/09).
   *
   * 🔴 Booleano PRÓPRIO, e não derivado de `role`: `role` escolhe UM papel por
   * hierarquia (admin > manager > socio_investidor > viewer), e o diretor
   * também tem `admin` — então ele resolve para «admin» e o cargo some. Quem
   * perguntasse `role === "diretor"` nunca acharia ninguém.
   */
  isDiretor: boolean;
  gender: Gender | null;
  onboardedAt: string | null;
  onboarded: boolean;
  phone: string | null;
  phone_verified_at: string | null;
  /** A conta já tem senha própria (lida de auth.users pela RPC eu_tenho_senha). */
  temSenha: boolean;
}


export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyProfile> => {
    // As três leituras são independentes — uma onda só, em paralelo. O custo
    // por ida ao banco é alto (~250 ms), então a profundidade da fila é o
    // que importa. A deduplicação entre navegações fica no cliente (entrada
    // ["sessao"] do React Query, ver src/lib/shared/sessaoQuery.ts).
    const [pRes, rolesRes, temSenhaRes] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("id, display_name, email, status, denial_reason, gender, onboarded_at, onboarded, phone, phone_verified_at")
        .eq("id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (context.supabase as any).rpc("eu_tenho_senha"),
    ]);
    const p = pRes.data;
    const roles = rolesRes.data;
    const temSenha = temSenhaRes.data;
    const list = (roles ?? []).map((r) => r.role as AppRole);
    const role: AppRole | null = papelPrincipal(list);
    const pAny = p as Record<string, unknown> | null;
    return {
      temSenha: temSenha === true,
      id: context.userId,
      display_name: p?.display_name ?? null,
      email: p?.email ?? null,
      status: (p?.status as AccountStatus) ?? "pending",
      denial_reason: p?.denial_reason ?? null,
      role,
      isAdmin: role === "admin",
      /**
       * 🔴 O PAINEL DE OPERAÇÃO, que NÃO é o mesmo que ser admin.
       *
       * A direção vê lançamentos, cadastros, dashboard, conciliação e as
       * telas de leitura — tudo que o admin vê no dia a dia. O que ela NÃO
       * vê é o menu de administração do app (integrações, usuários,
       * unidades, backup), e isso não é restrição inventada: TODA server fn
       * atrás daquelas telas checa `has_role(admin)`. Mostrá-las à direção
       * daria uma tela onde nenhum botão funciona.
       */
      vePainelCompleto: role === "admin" || role === "diretor",
      // O sócio-investidor NÃO edita nada.
      canEdit: role === "admin" || role === "diretor" || role === "manager",
      isSocio: role === "socio_investidor",
      isReadOnly: role === "viewer" || role === "socio_investidor",
      // Da LISTA, não do `role`: o diretor também tem `admin`, e a hierarquia
      // acima resolveria para «admin», escondendo o cargo.
      isDiretor: list.includes("diretor" as AppRole),

      gender: (pAny?.gender as Gender | null | undefined) ?? null,
      onboardedAt: (pAny?.onboarded_at as string | null | undefined) ?? null,
      onboarded: Boolean(pAny?.onboarded ?? false),
      phone: (pAny?.phone as string | null | undefined) ?? null,
      phone_verified_at: (pAny?.phone_verified_at as string | null | undefined) ?? null,
    };
  });

export const listAllUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");
    // Arquivados VÊM na lista (com `archived: true`) — a tela tem um filtro
    // próprio para eles. Esconder do servidor foi o que criou o beco sem saída:
    // o aviso de participação somava gente que a tela não mostrava.
    const { data: profiles, error } = await context.supabase
      .from("profiles")
      .select("id, display_name, email, status, approved_at, denial_reason, created_at, gender, origem, archived_at")
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    const { data: roles } = await context.supabase.from("user_roles").select("user_id, role");
    // 🔴 O CARGO É ACRESCENTADO, então ele NÃO cabe no `roleMap`, que
    //    resolve UM papel por hierarquia. Quem é diretor também é admin e
    //    resolve para «admin» — perguntar `role === "diretor"` nunca acharia
    //    ninguém. Vai num conjunto à parte, que é o que ele é.
    const diretores = new Set<string>(
      (roles ?? []).filter((r) => r.role === "diretor").map((r) => r.user_id as string),
    );
    // A MESMA hierarquia do `getMyProfile` — uma fonte só (ver `HIERARQUIA`).
    const listaPorUsuario: Record<string, AppRole[]> = {};
    (roles ?? []).forEach((r) => {
      (listaPorUsuario[r.user_id] ??= []).push(r.role as AppRole);
    });
    const roleMap: Record<string, AppRole> = {};
    for (const uid in listaPorUsuario) {
      const p = papelPrincipal(listaPorUsuario[uid]);
      if (p) roleMap[uid] = p;
    }
    // `profiles` é a identidade única entre Care e Finance. A tela do Finance só
    // gerencia quem NASCEU no Finance (origem = 'finance') ou, para perfis
    // antigos sem origem, quem tem algum vínculo de Finance (papel ou unidade).
    // Perfil criado por convite do Care nunca aparece aqui.
    const { data: unitRows } = await context.supabase
      .from("user_units")
      .select("user_id");
    const financeLinked = new Set<string>([
      ...Object.keys(roleMap),
      ...((unitRows ?? []).map((r) => r.user_id as string)),
    ]);
    return (profiles ?? [])
      .filter((p) => {
        const origem = (p as Record<string, unknown>).origem as string | null | undefined;
        if (origem === "finance") return true;
        if (origem === "care") return false;
        return financeLinked.has(p.id);
      })
      .map((p) => {

        const pAny = p as Record<string, unknown>;
        return {
          id: p.id,
          display_name: p.display_name,
          email: p.email,
          status: p.status as AccountStatus,
          approved_at: p.approved_at,
          denial_reason: p.denial_reason,
          created_at: p.created_at,
          role: roleMap[p.id] ?? null,
          gender: (pAny.gender as Gender | null | undefined) ?? null,
          archived: Boolean(pAny.archived_at),
          isDiretor: diretores.has(p.id),
        };
      });
  });


export const approveUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      role: ROLE,
      unitIds: z.array(z.string().min(1)).default([]),
      pcts: z.array(z.number().min(0).max(100)).optional(),
      // confirmação explícita quando a conta já existe (e pode estar suspensa)
      confirmarContaExistente: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    if (data.role !== "admin" && data.unitIds.length === 0) {
      throw new Error("Selecione pelo menos uma unidade para aprovar este usuário.");
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("approve_user_with_units", {
      target: data.userId,
      _role: data.role,
      _unit_ids: data.unitIds,
      _pcts: data.pcts ?? data.unitIds.map(() => 0),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Contas em `profiles` sem papel no Finance (`user_roles`) nem no Care
 * (`care_user_roles`). São resíduos: conseguem entrar, mas não acessam nada.
 */
export const listOrphanProfiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId, _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");
    const { data: profiles, error } = await context.supabase
      .from("profiles")
      .select("id, display_name, email, status, created_at, origem")
      .is("archived_at", null)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const { data: fin } = await context.supabase.from("user_roles").select("user_id");
    const { data: care } = await context.supabase.from("care_user_roles").select("user_id");
    const comPapel = new Set<string>([
      ...((fin ?? []).map((r) => r.user_id as string)),
      ...((care ?? []).map((r) => r.user_id as string)),
    ]);
    return (profiles ?? [])
      .filter((p) => !comPapel.has(p.id))
      .map((p) => ({
        id: p.id,
        display_name: p.display_name ?? null,
        email: p.email ?? null,
        status: p.status as AccountStatus,
        created_at: p.created_at as string,
        origem: (p as Record<string, unknown>).origem as string | null,
      }));
  });

/** Exclui de vez uma conta sem papel em nenhum módulo. Nunca automático. */
export const deleteOrphanProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId, _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");
    if (data.userId === context.userId) throw new Error("Você não pode excluir a própria conta.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = supabaseAdmin as any;
    const { data: fin } = await admin.from("user_roles").select("user_id").eq("user_id", data.userId);
    const { data: care } = await admin.from("care_user_roles").select("user_id").eq("user_id", data.userId);
    if ((fin ?? []).length || (care ?? []).length) {
      throw new Error("Esta conta tem papel em algum módulo — remova o acesso antes de excluir.");
    }
    const del = await admin.auth.admin.deleteUser(data.userId);
    if (del.error) throw new Error(del.error.message);
    await admin.from("profiles").delete().eq("id", data.userId);
    return { ok: true as const };
  });

export const changeUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ userId: z.string().uuid(), role: ROLE }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("change_user_role", {
      target: data.userId,
      _role: data.role,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Liga e desliga o cargo de DIRETOR sem tocar nos outros papéis.
 *
 * 🔴 Não use `changeUserRole` para isto. Ela chama `change_user_role`, que
 * faz `DELETE ... WHERE user_id=target` antes do insert — escolher «Diretor»
 * ali apagaria o `admin` da pessoa, e a aba «Correções» vive DENTRO do ramo
 * `isAdmin` do `AppShell`. Ela perderia justamente a aba que o cargo dá.
 *
 * ⭐ As guardas moram no banco (`finance_diretor_definir`, migration 0052),
 * não aqui: só admin chama, só quem já é admin recebe, e o último diretor
 * não sai — sem nenhum, os pedidos de correção do M4 Acordo ficam sem quem
 * os aprove. A mensagem da função já é escrita para a pessoa ler.
 */
export const setDiretor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ userId: z.string().uuid(), ligado: z.boolean() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // ⚠️ `finance_diretor_definir` ainda não está nos tipos gerados, e
    //    REGENERAR AGORA seria errado: a sessão do M4 Acordo está criando
    //    tabelas no mesmo banco neste momento, e o arquivo gerado arrastaria
    //    o esquema em construção dela para dentro deste commit. Mesmo
    //    contorno de `banco_conciliar_lote` em `banco.functions.ts`.
    //    Assinatura: (_target uuid, _ligado boolean) → void.
    const rpc = context.supabase.rpc.bind(context.supabase) as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ error: { message: string } | null }>;
    const { error } = await rpc("finance_diretor_definir", {
      _target: data.userId,
      _ligado: data.ligado,
    });
    // A mensagem da RPC vem como está: ela já explica o porquê.
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * CONTA: suspende a conta inteira (bloqueia M4 Zelo e M4 Contas).
 * Use apenas quando a pessoa sai da empresa. Para tirar só o Finance,
 * use `revokeFinanceAccess`.
 */
export const revokeUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("revoke_user", { target: data.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * MÓDULO: remove o acesso ao Finance (papel + unidades) sem tocar em
 * `profiles.status` — a conta e o acesso ao Care continuam intactos.
 */
export const revokeFinanceAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("revoke_finance_access", { target: data.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export type UserModules = Record<string, { finance: boolean; care: boolean }>;

/** Em quais módulos cada pessoa tem papel (admin). */
export const listUserModules = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserModules> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (context.supabase as any).rpc("admin_user_modules");
    if (error) throw new Error(error.message);
    const map: UserModules = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (data ?? []).forEach((r: any) => {
      map[r.user_id] = { finance: Boolean(r.has_finance), care: Boolean(r.has_care) };
    });
    return map;
  });


export const listUserUnitsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (context.supabase as any)
      .from("user_units")
      .select("user_id, unit_id, participation_pct, cota_espelha_de");
    if (error) throw new Error(error.message);
    // A participação de quem está ARQUIVADO continua existindo no banco. Em vez
    // de escondê-la (e deixar o aviso da tela pedindo uma revisão impossível),
    // devolvemos `archived` e `nome` por linha — quem soma decide o que fazer.
    const { data: perfis } = await context.supabase
      .from("profiles")
      .select("id, display_name, email, archived_at");
    const perfilMap = new Map<string, { archived: boolean; nome: string }>();
    (perfis ?? []).forEach((p) => {
      const pAny = p as Record<string, unknown>;
      perfilMap.set(p.id, {
        archived: Boolean(pAny.archived_at),
        nome: (p.display_name as string) || (p.email as string) || "usuário",
      });
    });
    const map: Record<string, Array<{ unitId: string; pct: number; espelhaDe: string | null; archived: boolean; nome: string }>> = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (data ?? []).forEach((r: any) => {
      const perfil = perfilMap.get(r.user_id);
      (map[r.user_id] ??= []).push({
        unitId: r.unit_id,
        pct: Number(r.participation_pct ?? 0),
        espelhaDe: r.cota_espelha_de ?? null,
        archived: perfil?.archived ?? false,
        nome: perfil?.nome ?? "usuário",
      });
    });
    return map;
  });


export const setUserUnits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      unitIds: z.array(z.string().min(1)),
      pcts: z.array(z.number().min(0).max(100)).optional(),
      /** cota espelhada por unidade (id de quem detém a cota) — null = cota própria */
      espelhos: z.array(z.string().uuid().nullable()).optional(),
      // confirmação explícita quando a conta já existe (e pode estar suspensa)
      confirmarContaExistente: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // O RPC reescreve as linhas de `user_units` — o espelho precisa ser lido
    // antes e regravado depois, senão editar um % apagaria a marca da cota.
    const { data: antes } = await (context.supabase as any)
      .from("user_units")
      .select("unit_id, cota_espelha_de")
      .eq("user_id", data.userId);
    const espelhoAntes = new Map<string, string | null>(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((antes ?? []) as any[]).map((r) => [r.unit_id as string, r.cota_espelha_de ?? null]),
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("set_user_units", {
      target: data.userId,
      _unit_ids: data.unitIds,
      _pcts: data.pcts ?? data.unitIds.map(() => 0),
    });
    if (error) throw new Error(error.message);

    for (let i = 0; i < data.unitIds.length; i++) {
      const unitId = data.unitIds[i];
      const alvo = data.espelhos ? (data.espelhos[i] ?? null) : (espelhoAntes.get(unitId) ?? null);
      if (alvo === data.userId) throw new Error("A cota não pode espelhar a própria pessoa.");
      if (!alvo && !espelhoAntes.get(unitId)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: eErr } = await (context.supabase as any)
        .from("user_units")
        .update({ cota_espelha_de: alvo })
        .eq("user_id", data.userId)
        .eq("unit_id", unitId);
      if (eErr) throw new Error(eErr.message);
    }
    return { ok: true };
  });

export const getMyUnitParticipation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, number>> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (context.supabase as any)
      .from("user_units")
      .select("unit_id, participation_pct")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    const out: Record<string, number> = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (data ?? []).forEach((r: any) => {
      out[r.unit_id] = Number(r.participation_pct ?? 0);
    });
    return out;
  });

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      displayName: z.string().trim().min(1).max(80),
      gender: z.enum(["masculino", "feminino"]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("complete_my_onboarding", {
      _display_name: data.displayName,
      _gender: data.gender,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      displayName: z.string().trim().min(1).max(80),
      gender: z.enum(["masculino", "feminino"]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("update_my_profile", {
      _display_name: data.displayName,
      _gender: data.gender,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpdateUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      displayName: z.string().trim().min(1).max(80),
      gender: z.enum(["masculino", "feminino"]),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("admin_update_user_profile", {
      target: data.userId,
      _display_name: data.displayName,
      _gender: data.gender,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getPreviewInvestor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ displayName: string; participation: Record<string, number>; role: AppRole | null }> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores.");

    // §3: consulta que falha não é «não tem» — sem o `error`, a pré-visualização diria
    // «Participação não definida» e nome vazio para uma falha de leitura.
    const { data: profile, error: pErr } = await context.supabase
      .from("profiles")
      .select("display_name")
      .eq("id", data.userId)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);

    const { data: rows, error: uErr } = await context.supabase
      .from("user_units")
      .select("unit_id, participation_pct")
      .eq("user_id", data.userId);
    if (uErr) throw new Error(uErr.message);

    // O papel decide o que o portal mostra (leva 4, 15/09/2026: o caixa é do sócio-investidor;
    // o investidor vê o distribuível sem o caixa) — a pré-visualização tem de ver o mesmo.
    const { data: roles, error: rErr } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    if (rErr) throw new Error(rErr.message);

    const participation: Record<string, number> = {};
    (rows ?? []).forEach((r) => {
      participation[r.unit_id] = Number(r.participation_pct ?? 0);
    });

    return {
      displayName: profile?.display_name ?? "",
      participation,
      role: papelPrincipal((roles ?? []).map((r) => r.role as AppRole)),
    };
  });


export interface UserAuthInfo {
  userId: string;
  email: string | null;
  providers: string[];
  hasEmailProvider: boolean;
  isGoogleOnly: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data: isAdmin } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!isAdmin) throw new Error("forbidden");
}

export const getUserAuthInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<UserAuthInfo> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: res, error } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (error) throw new Error(error.message);
    const u = res.user;
    const providers = (u?.identities ?? []).map((i) => i.provider).filter(Boolean) as string[];
    const hasEmailProvider = providers.includes("email");
    const isGoogleOnly = providers.includes("google") && !hasEmailProvider;
    return {
      userId: data.userId,
      email: u?.email ?? null,
      providers,
      hasEmailProvider,
      isGoogleOnly,
    };
  });

export const adminUpdateUserCredentials = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      password: z.string().min(6).max(200).optional(),
      email: z.string().trim().email().max(255).optional(),
    }).refine((v) => v.password || v.email, { message: "Informe senha ou e-mail." }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) {
      throw new Error("Use 'Meu perfil' para alterar suas próprias credenciais.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.email) {
      const { data: res, error: gErr } = await supabaseAdmin.auth.admin.getUserById(data.userId);
      if (gErr) throw new Error(gErr.message);
      const providers = (res.user?.identities ?? []).map((i) => i.provider);
      if (providers.includes("google") && !providers.includes("email")) {
        throw new Error("E-mail gerido pelo Google — não pode ser alterado por aqui.");
      }
    }
    const payload: { password?: string; email?: string; email_confirm?: boolean } = {};
    if (data.password) payload.password = data.password;
    if (data.email) { payload.email = data.email; payload.email_confirm = true; }
    // Senha definida pelo admin para QUEM FOI CONVIDADO: confirma o e-mail junto.
    // O convite já prova que o endereço é da pessoa; sem isso a senha existe mas
    // o login devolve "Email not confirmed" para sempre. Conta criada por outro
    // caminho (sem `invited_at`) não é tocada.
    if (data.password && !data.email) {
      const { deveConfirmarEmailAoDefinirSenha } = await import("@/lib/auth/confirmarConvidado");
      const { data: atual } = await supabaseAdmin.auth.admin.getUserById(data.userId);
      const u = atual?.user as { invited_at?: string | null; email_confirmed_at?: string | null } | undefined;
      if (deveConfirmarEmailAoDefinirSenha({
        invitedAt: u?.invited_at ?? null,
        emailConfirmedAt: u?.email_confirmed_at ?? null,
      })) {
        payload.email_confirm = true;
      }
    }
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, payload);
    if (error) throw new Error(error.message);
    // keep profiles.email in sync when changed
    if (data.email) {
      await supabaseAdmin.from("profiles").update({ email: data.email }).eq("id", data.userId);
    }
    return { ok: true };
  });


/**
 * Diagnóstico do e-mail antes de convidar: já existe conta? está suspensa?
 * tem papel no Care? Serve para o aviso na tela antes de conceder o Finance.
 */
export const checarEmailConvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ email: z.string().email() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId, _role: "admin",
    });
    if (!isAdmin) throw new Error("Apenas administradores podem convidar.");
    const email = data.email.trim().toLowerCase();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin
      .from("profiles").select("id, display_name, status").ilike("email", email).maybeSingle();
    if (!prof) {
      return { existe: false, nome: null, status: null, temCare: false, temFinance: false, papeisFinance: [] as string[] };
    }
    const [{ data: care }, { data: fin }] = await Promise.all([
      supabaseAdmin.from("care_user_roles").select("role").eq("user_id", prof.id),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", prof.id),
    ]);
    return {
      existe: true,
      nome: prof.display_name,
      status: prof.status as string,
      temCare: (care ?? []).length > 0,
      temFinance: (fin ?? []).length > 0,
      papeisFinance: (fin ?? []).map((r) => String(r.role)),
    };
  });

/**
 * Convite do M4 Contas — única porta de entrada do módulo.
 * Cria (ou reaproveita) a conta, marca `profiles.origem = 'finance'`,
 * já libera papel + unidades e envia o e-mail de convite do Finance.
 */
export const convidarParaFinance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      email: z.string().email(),
      displayName: z.string().min(1).max(120),
      role: ROLE,
      unitIds: z.array(z.string().min(1)).default([]),
      pcts: z.array(z.number().min(0).max(100)).optional(),
      // confirmação explícita quando a conta já existe (e pode estar suspensa)
      confirmarContaExistente: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Apenas administradores podem convidar.");
    if (data.role !== "admin" && data.unitIds.length === 0) {
      throw new Error("Selecione pelo menos uma unidade para este convite.");
    }

    const email = data.email.trim().toLowerCase();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildConviteEmail } = await import("./email/templates");
    const { sendFinanceEmail, siteOrigin } = await import("./email/send.server");

    const redirectTo = `${siteOrigin()}/contas/convite`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = supabaseAdmin as any;

    // Conta já existente (caso comum: pessoa do Care virando sócia no Finance).
    // Não criamos conta nova nem falhamos — concedemos o papel do Finance à conta
    // existente, mantendo o Care intacto. Se estiver suspensa, exige confirmação.
    const { data: existente } = await (supabaseAdmin as any)
      .from("profiles").select("id, status, archived_at").ilike("email", email).maybeSingle();
    if (existente && !data.confirmarContaExistente) {
      const { data: care } = await supabaseAdmin
        .from("care_user_roles").select("role").eq("user_id", existente.id);
      const temCare = (care ?? []).length > 0;
      const suspensa = existente.status === "suspended";
      const arquivada = !!existente.archived_at;
      const base = `Esta pessoa já tem conta${temCare ? " no M4 Zelo" : ""}.`;
      const partes = [base];
      if (suspensa) {
        partes.push("A conta está suspensa — conceder acesso ao M4 Contas também vai reativá-la.");
      }
      if (arquivada) {
        partes.push("A conta está arquivada — conceder acesso vai desarquivá-la e ela volta a aparecer na lista de usuários.");
      }
      if (!suspensa && !arquivada) {
        partes.push("O acesso ao M4 Contas será concedido à conta existente, mantendo o acesso atual.");
      }
      partes.push("Continuar?");
      return {
        ok: false as const,
        precisaConfirmar: true as const,
        userId: existente.id,
        aviso: partes.join(" "),
      };
    }

    // NUNCA distribuímos a URL crua do Supabase (`/auth/v1/verify?token=…`):
    // ela é consumida no primeiro GET, inclusive por robô de mensageiro.
    // Sai só um endereço nosso com o `hashed_token`.
    const { montarLinkConvite } = await import("@/lib/auth/conviteToken");
    let userId: string | null = null;
    let actionLink: string | null = null;

    const gen = await admin.auth.admin.generateLink({
      type: "invite",
      email,
      options: { redirectTo },
    });
    if (gen.error) {
      const msg = String(gen.error.message || "").toLowerCase();
      if (!(msg.includes("already") || msg.includes("registered") || msg.includes("exists"))) {
        throw new Error(gen.error.message);
      }
      const magic = await admin.auth.admin.generateLink({
        type: "magiclink", email, options: { redirectTo },
      });
      if (magic.error) throw new Error(magic.error.message);
      const th = magic.data?.properties?.hashed_token as string | undefined;
      actionLink = th ? montarLinkConvite(siteOrigin(), th, "magiclink") : null;
      userId = magic.data?.user?.id ?? null;
    } else {
      const th = gen.data?.properties?.hashed_token as string | undefined;
      actionLink = th ? montarLinkConvite(siteOrigin(), th, "invite") : null;
      userId = gen.data?.user?.id ?? null;
    }
    if (!userId) throw new Error("Não foi possível criar a conta deste convite.");
    if (!actionLink) actionLink = redirectTo;

    await admin.from("profiles").update({
      origem: "finance",
      display_name: data.displayName.trim(),
      email,
    }).eq("id", userId);

    // SECURITY DEFINER com checagem de auth.uid(): precisa rodar com a sessão do
    // admin. Chamar pelo service_role deixa auth.uid() nulo e retorna "forbidden".
    const { error: apErr } = await context.supabase.rpc("approve_user_with_units", {
      target: userId,
      _role: data.role,
      _unit_ids: data.unitIds,
      _pcts: data.pcts ?? data.unitIds.map(() => 0),
    });
    if (apErr) throw new Error(apErr.message);

    const { data: us } = data.unitIds.length
      ? await context.supabase.from("units").select("id, name").in("id", data.unitIds)
      : { data: [] as Array<{ id: string; name: string }> };
    const nomes = (us ?? []).map((u) => u.name).join(", ");

    const { data: eu } = await context.supabase
      .from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle();

    const mail = buildConviteEmail({
      nome: data.displayName.trim(),
      convidadoPor: eu?.display_name || "A equipe M4",
      unidades: nomes,
      roleLabel: rotuloPapelFinance(data.role),
      actionLink,
    });
    const r = await sendFinanceEmail({
      tipo: "convite", to: email, subject: mail.subject, html: mail.html, text: mail.text,
      userId, enviadoPor: context.userId,
      replyTo: (eu as { email?: string } | null)?.email ?? null,
    });
    if (!r.ok) throw new Error(r.erro || "Conta criada, mas o e-mail de convite falhou.");
    return { ok: true as const, precisaConfirmar: false as const, userId, aviso: null };
  });

// ─────────────────────────────────────────────────────────────────────────────
// CONVITE: link de acesso e situação de entrega do e-mail
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Gera um magic link de acesso para reenviar por outro canal (WhatsApp) quando
 * o e-mail de convite não chega.
 *
 * SEGREDO: o link NUNCA é gravado em `finance_emails`, em log de aplicação nem
 * em mensagem de erro. Ele só volta na resposta desta chamada, para a área de
 * transferência de quem é admin. Em `finance_emails` fica só o FATO
 * (tipo `convite_link`), que é o rastro de auditoria.
 */
export const gerarLinkConvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ email: z.string().email() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Apenas administradores podem gerar link de acesso.");

    const email = data.email.trim().toLowerCase();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { siteOrigin } = await import("./email/send.server");
    const redirectTo = `${siteOrigin()}/contas/convite`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = supabaseAdmin as any;

    const gen = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo },
    });
    // A mensagem do provedor pode conter o link — nunca repassar nem logar.
    if (gen.error) throw new Error("Não foi possível gerar o link de acesso para este e-mail.");
    // Link NOSSO com o hashed_token: só o clique na nossa página consome o convite.
    const { montarLinkConvite } = await import("@/lib/auth/conviteToken");
    const th = gen.data?.properties?.hashed_token as string | undefined;
    const link: string | null = th ? montarLinkConvite(siteOrigin(), th, "magiclink") : null;
    if (!link) throw new Error("Não foi possível gerar o link de acesso para este e-mail.");
    const userId: string | null = gen.data?.user?.id ?? null;

    await admin.from("finance_emails").insert({
      tipo: "convite_link",
      destinatario_email: email,
      user_id: userId,
      assunto: "Link de acesso gerado manualmente",
      status: "gerado",
      enviado_por: context.userId,
    });

    return { ok: true as const, link };
  });

/**
 * REENVIO do convite do Finance.
 *
 * A RAZÃO DESTA FUNÇÃO EXISTIR: reenviar um e-mail não pode ter poder de mudar
 * permissão. Ela NÃO escreve em `profiles`, NÃO escreve em `user_roles`, NÃO
 * escreve em `user_units` e NÃO chama `approve_user_with_units`. Só LÊ o
 * cadastro atual (nome, papel, unidades), gera um link novo e manda o e-mail.
 * Nada vindo da tela além do `userId` entra no conteúdo.
 *
 * SEGREDO: como em `gerarLinkConvite`, o link nunca é gravado — em
 * `finance_emails` fica só o FATO (`tipo: "convite_reenvio"`).
 */
export const reenviarConviteFinance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId, _role: "admin",
    });

    const { executarReenvio, TIPOS_CONVITE } = await import("./conviteReenvio");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildConviteEmail } = await import("./email/templates");
    const { sendFinanceEmail, siteOrigin } = await import("./email/send.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = supabaseAdmin as any;

    // FACHADA SÓ DE LEITURA: nenhum método de escrita é exposto ao motor.
    const leitura: LeituraCadastro = {
      async lerCadastro(userId) {
        const { data: alvo } = await admin
          .from("profiles").select("id, display_name, email").eq("id", userId).maybeSingle();
        if (!alvo?.email) return null;
        const { data: papeis } = await admin
          .from("user_roles").select("role").eq("user_id", userId);
        const lista = ((papeis ?? []) as Array<{ role: string }>).map((r) => String(r.role));
        const papel =
          lista.find((r) => r === "admin") ?? lista.find((r) => r === "manager") ??
          lista.find((r) => r === "socio_investidor") ?? lista.find((r) => r === "viewer") ?? null;
        const { data: uu } = await admin
          .from("user_units").select("unit_id").eq("user_id", userId);
        const ids = ((uu ?? []) as Array<{ unit_id: string }>).map((u) => u.unit_id);
        const { data: us } = ids.length
          ? await admin.from("units").select("id, name").in("id", ids)
          : { data: [] as Array<{ id: string; name: string }> };
        return {
          id: userId,
          nome: alvo.display_name || String(alvo.email).split("@")[0],
          email: String(alvo.email),
          papel,
          unidades: ((us ?? []) as Array<{ name: string }>).map((u) => u.name),
        };
      },
      async ultimoConvite(email) {
        const { data: ultimos } = await admin
          .from("finance_emails")
          .select("created_at")
          .eq("destinatario_email", email)
          .in("tipo", [...TIPOS_CONVITE])
          .order("created_at", { ascending: false })
          .limit(1);
        return (ultimos ?? [])[0]?.created_at ?? null;
      },
    };

    const { data: eu } = await context.supabase
      .from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle();
    const redirectTo = `${siteOrigin()}/contas/convite`;
    // UMA AÇÃO, UM TOKEN: o mesmo link vai no e-mail e volta para a área de
    // transferência de quem é admin. Dois botões gerando tokens diferentes se
    // sabotavam — cada `generateLink` sobrescreve o anterior no GoTrue.
    let linkGerado: string | null = null;

    const r = await executarReenvio(data.userId, {
      ehAdmin: isAdmin === true,
      agora: Date.now(),
      leitura,
      async gerarLink(email) {
        const gen = await admin.auth.admin.generateLink({
          type: "magiclink", email, options: { redirectTo },
        });
        // A mensagem do provedor pode conter o link — nunca repassar nem logar.
        if (gen?.error) throw new Error("Não foi possível gerar o convite para este e-mail.");
        const { montarLinkConvite } = await import("@/lib/auth/conviteToken");
        const th = gen?.data?.properties?.hashed_token as string | undefined;
        linkGerado = th ? montarLinkConvite(siteOrigin(), th, "magiclink") : redirectTo;
        return linkGerado;
      },
      async enviar({ para, cadastro, link }) {
        const mail = buildConviteEmail({
          nome: cadastro.nome,
          convidadoPor: eu?.display_name || "A equipe M4",
          unidades: cadastro.unidades.join(", "),
          roleLabel: rotuloPapelFinance(cadastro.papel),
          actionLink: link,
        });
        const env = await sendFinanceEmail({
          tipo: "convite_reenvio", to: para, subject: mail.subject, html: mail.html, text: mail.text,
          userId: cadastro.id, enviadoPor: context.userId,
          replyTo: (eu as { email?: string } | null)?.email ?? null,
        });
        if (!env.ok) throw new Error(env.erro || "Não foi possível reenviar o convite.");
      },
    });
    return { ok: true as const, email: r.email, link: linkGerado as string | null };
  });


export type EntregaConvite = "entregue" | "quicou" | "spam" | "atrasado" | "sem_confirmacao" | "sem_convite";

export interface ConviteStatus {
  email: string;
  /** A pessoa já entrou pelo menos uma vez? */
  entrou: boolean;
  /** A conta já tem senha própria (só admin enxerga; null quando desconhecido). */
  temSenha: boolean | null;
  entrega: EntregaConvite;
  entregaEm: string | null;
  motivo: string | null;
  enviadoEm: string | null;
}


/** Situação do convite (entrou? e-mail entregue?) de cada pessoa do Finance. */
export const listConviteStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ConviteStatus[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId, _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = supabaseAdmin as any;

    const entrou = new Map<string, boolean>();
    const idPorEmail = new Map<string, string>();
    const list = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of (list?.data?.users ?? []) as Array<{ id: string; email?: string; last_sign_in_at?: string | null }>) {
      if (!u.email) continue;
      const e = u.email.toLowerCase();
      entrou.set(e, !!u.last_sign_in_at);
      idPorEmail.set(e, u.id);
    }

    // Quem já criou senha — só o booleano, e só para admin (a função no banco
    // recusa quem não for). Roda com a SESSÃO do admin, não pelo service_role.
    const senhaPorId = new Map<string, boolean>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: senhas } = await (context.supabase as any).rpc("admin_quem_tem_senha");
    for (const s of ((senhas ?? []) as Array<{ user_id: string; tem_senha: boolean }>) ) {
      senhaPorId.set(s.user_id, !!s.tem_senha);
    }
    const temSenhaDe = (email: string): boolean | null => {
      const id = idPorEmail.get(email);
      if (!id) return null;
      const v = senhaPorId.get(id);
      return v === undefined ? null : v;
    };

    const { data: rows } = await admin
      .from("finance_emails")
      .select("destinatario_email, status, status_entrega, entrega_em, entrega_motivo, erro, created_at")
      .eq("tipo", "convite")
      .order("created_at", { ascending: false });

    const porEmail = new Map<string, ConviteStatus>();
    for (const r of (rows ?? []) as Array<Record<string, string | null>>) {
      const email = String(r.destinatario_email ?? "").toLowerCase();
      if (!email || porEmail.has(email)) continue; // só o convite mais recente
      const se = r.status_entrega;
      const entrega: EntregaConvite =
        se === "delivered" ? "entregue"
          : se === "bounced" ? "quicou"
            : se === "complained" ? "spam"
              : se === "delivery_delayed" ? "atrasado"
                : "sem_confirmacao";
      porEmail.set(email, {
        email,
        entrou: entrou.get(email) ?? false,
        temSenha: temSenhaDe(email),
        entrega: r.status === "falhou" ? "quicou" : entrega,
        entregaEm: r.entrega_em ?? null,
        motivo: r.entrega_motivo ?? r.erro ?? null,
        enviadoEm: r.created_at ?? null,
      });
    }

    for (const [email, ok] of entrou) {
      if (!porEmail.has(email)) {
        porEmail.set(email, {
          email, entrou: ok, temSenha: temSenhaDe(email), entrega: "sem_convite",
          entregaEm: null, motivo: null, enviadoEm: null,
        });
      }
    }
    return [...porEmail.values()];
  });
