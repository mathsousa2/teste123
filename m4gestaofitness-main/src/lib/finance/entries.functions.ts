import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LINHAS_CALCULADAS } from "./schema";
import { ORIGEM_MANUAL, ORIGEM_NAO_TEM } from "./dre/estadoDaLinha";

export const listUnits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // admin vê todas; demais veem apenas as unidades liberadas via user_units.
    // has_role e units são independentes — em paralelo, uma onda só.
    const [roleRes, unitsRes] = await Promise.all([
      context.supabase.rpc("has_role", {
        _user_id: context.userId,
        _role: "admin",
      }),
      context.supabase
        .from("units")
        .select("id, name, color, sort_order")
        .order("sort_order"),
    ]);
    if (unitsRes.error) throw new Error(unitsRes.error.message);
    const all = unitsRes.data;
    if (roleRes.data) return all ?? [];
    const { data: uu } = await context.supabase
      .from("user_units")
      .select("unit_id")
      .eq("user_id", context.userId);
    const allowed = new Set((uu ?? []).map((r) => r.unit_id));
    return (all ?? []).filter((u) => allowed.has(u.id));
  });

export const getCurrentRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    // ⚠️ `diretor` entrou no enum em 08/09 (migration 0033). Ele é papel
    // ACRESCENTADO: quem é diretor também tem `admin`, então `canEdit` abaixo
    // continua verdadeiro sem tratamento especial — e os 57 lugares do app que
    // comparam com "admin" seguem funcionando.
    const roles = (data ?? []).map(
      (r) => r.role as "admin" | "manager" | "socio_investidor" | "viewer" | "diretor",
    );
    const canEdit = roles.includes("admin") || roles.includes("manager");
    return { roles, canEdit };
  });

const periodInput = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
});

export const getEntries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("monthly_entries")
      .select("row_id, value")
      .eq("unit_id", data.unitId)
      .eq("year", data.year)
      .eq("month", data.month);
    if (error) throw new Error(error.message);
    const map: Record<string, number> = {};
    (rows ?? []).forEach((r) => {
      map[r.row_id] = Number(r.value);
    });
    return map;
  });

const yearInput = z.object({
  unitId: z.string().nullable(),
  year: z.number().int(),
});

export const getYearEntries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => yearInput.parse(input))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("monthly_entries")
      .select("unit_id, month, row_id, value")
      .eq("year", data.year);
    if (data.unitId) q = q.eq("unit_id", data.unitId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const byMonth: Record<number, Record<string, number>> = {};
    (rows ?? []).forEach((r) => {
      const m = r.month;
      byMonth[m] ??= {};
      byMonth[m][r.row_id] = (byMonth[m][r.row_id] || 0) + Number(r.value);
    });
    return byMonth;
  });

export const getEntriesAggregated = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ year: z.number().int(), month: z.number().int().min(0).max(11) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("monthly_entries")
      .select("row_id, value, unit_id")
      .eq("year", data.year)
      .eq("month", data.month);
    if (error) throw new Error(error.message);
    const total: Record<string, number> = {};
    const byUnit: Record<string, Record<string, number>> = {};
    (rows ?? []).forEach((r) => {
      total[r.row_id] = (total[r.row_id] || 0) + Number(r.value);
      (byUnit[r.unit_id] ??= {})[r.row_id] =
        (byUnit[r.unit_id][r.row_id] || 0) + Number(r.value);
    });
    return { total, byUnit };
  });

export const listYearsWithData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("monthly_entries").select("year");
    if (error) throw new Error(error.message);
    const set = new Set<number>();
    (data ?? []).forEach((r) => set.add(r.year));
    return Array.from(set).sort((a, b) => b - a);
  });

const upsertInput = z.object({
  unitId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(0).max(11),
  rowId: z.string().min(1),
  value: z.number().finite(),
  /** «não tem»: a linha não existe neste mês — grava `value = 0` com `origem = 'nao_tem'` (§3) */
  naoTem: z.boolean().optional(),
});

/**
 * Linhas alimentadas pelo cronograma de financiamentos — nunca manuais.
 * Desde 15/09/2026 a lista é a ficha do SCHEMA (`calculada: true` → `LINHAS_CALCULADAS`:
 * juros_fin, principal, amortizacao_extra), e não uma cópia local que divergiria (§2.1).
 * O nome antigo fica como apelido para quem ainda o importa.
 */
export const LINHAS_SO_CRONOGRAMA: ReadonlySet<string> = LINHAS_CALCULADAS;
export const LINHA_CRONOGRAMA_MSG =
  "Esta linha vem do cronograma de financiamentos e não aceita lançamento manual.";

export const upsertEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => upsertInput.parse(input))
  .handler(async ({ data, context }) => {
    if (LINHAS_CALCULADAS.has(data.rowId)) {
      throw new Error(LINHA_CRONOGRAMA_MSG);
    }
    const { assertMonthOpen } = await import("./monthLock.server");
    await assertMonthOpen(context.supabase, data.unitId, data.year, data.month);
    // A origem vai junto com o valor (15/09/2026): «não tem» é `0` + 'nao_tem'; um valor digitado é
    // 'manual' — e é isso que desfaz o «não tem» e apaga a marca do EVO de uma linha reescrita à mão.
    // O rastro do EVO (ref, valor de origem, motivo do ajuste) só faz sentido com origem do EVO.
    const naoTem = data.naoTem === true;
    const { error } = await context.supabase
      .from("monthly_entries")
      .upsert(
        {
          unit_id: data.unitId,
          year: data.year,
          month: data.month,
          row_id: data.rowId,
          value: naoTem ? 0 : data.value,
          origem: naoTem ? ORIGEM_NAO_TEM : ORIGEM_MANUAL,
          origem_ref: null,
          valor_origem: null,
          ajuste_motivo: null,
          updated_by: context.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "unit_id,year,month,row_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Metadados de origem das linhas do mês — só leitura, para o chip de origem e o estado da linha em
 * Lançamentos. Devolve tudo que NÃO é 'manual': 'evo', 'evo_ajustado' e 'nao_tem' (o «não tem» chega
 * à tela por aqui — `value = 0` sozinho não o distingue de um campo apagado).
 */
export interface EntryOrigem {
  origem: string;
  origemRef: string | null;
  valorOrigem: number | null;
  ajusteMotivo: string | null;
  value: number;
  updatedAt: string | null;
  updatedBy: string | null;
  /**
   * quem gravou, por nome (`profiles.display_name`, ou o começo do e-mail) — para o parágrafo do
   * ajuste sob a linha. `null` quando a RLS de `profiles` não deixa ler (só admin lê os outros):
   * é «não sei», e a tela omite o autor em vez de imprimir o uuid.
   */
  updatedByNome: string | null;
}

export const getEntriesOrigem = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }): Promise<Record<string, EntryOrigem>> => {
    const { data: rows, error } = await context.supabase
      .from("monthly_entries")
      .select("row_id, value, origem, origem_ref, valor_origem, ajuste_motivo, updated_at, updated_by")
      .eq("unit_id", data.unitId)
      .eq("year", data.year)
      .eq("month", data.month)
      .neq("origem", "manual");
    if (error) throw new Error(error.message);
    const linhas = (rows ?? []).filter((r) => r.origem && r.origem !== "manual");
    // o nome de quem gravou, numa consulta só — `profiles` é self-read ou admin (RLS), então quem
    // não pode ler fica com `null`, nunca com erro
    const nomes = new Map<string, string>();
    const ids = Array.from(new Set(linhas.map((r) => r.updated_by).filter((id): id is string => !!id)));
    if (ids.length > 0) {
      const { data: perfis } = await context.supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", ids);
      for (const p of perfis ?? []) {
        const nome = p.display_name || (p.email ?? "").split("@")[0] || "";
        if (nome) nomes.set(p.id, nome);
      }
    }
    const out: Record<string, EntryOrigem> = {};
    for (const r of linhas) {
      out[r.row_id] = {
        origem: r.origem as string,
        origemRef: r.origem_ref ?? null,
        valorOrigem: r.valor_origem == null ? null : Number(r.valor_origem),
        ajusteMotivo: r.ajuste_motivo ?? null,
        value: Number(r.value),
        updatedAt: r.updated_at ?? null,
        updatedBy: r.updated_by ?? null,
        updatedByNome: r.updated_by ? (nomes.get(r.updated_by) ?? null) : null,
      };
    }
    return out;
  });
