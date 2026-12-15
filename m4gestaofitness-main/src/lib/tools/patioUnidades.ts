// Pátio real das academias em operação: leitura direta do cadastro do M4 Care.
// SOMENTE LEITURA — a ferramenta nunca escreve em care_*.

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PatioItem } from "./patio";

export const RDP_UNIT_CODE = "RDP";
export const RDP_MONTAGEM_ID = "rdp";
export const RDP_MONTAGEM_NOME = "Rio das Pedras";

const PAGINA = 500;

export type UnidadeOperacao = {
  id: string;
  code: string;
  nome: string;
  /** total de máquinas cadastradas na unidade */
  estacoes: number;
  /** chaves de catálogo distintas ("care:<uuid>") */
  chaves: string[];
};

/** Percorre care_machines de um filtro paginando até o fim (o teto do PostgREST trunca em silêncio). */
async function paginarMaquinas(
  aplicar: (q: ReturnType<typeof baseQuery>) => ReturnType<typeof baseQuery>,
): Promise<{ unit_id: string; product_id: string | null }[]> {
  const out: { unit_id: string; product_id: string | null }[] = [];
  let de = 0;
  for (;;) {
    const { data, error } = await aplicar(baseQuery()).range(de, de + PAGINA - 1);
    if (error) throw error;
    const linhas = (data ?? []) as { unit_id: string; product_id: string | null }[];
    out.push(...linhas);
    if (linhas.length < PAGINA) break;
    de += PAGINA;
  }
  return out;
}

function baseQuery() {
  return supabase.from("care_machines").select("unit_id, product_id").order("id");
}

export async function fetchUnidadePorCodigo(
  code: string,
): Promise<{ id: string; code: string; nome: string } | null> {
  const { data, error } = await supabase
    .from("care_units")
    .select("id, code, name")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { id: data.id as string, code: data.code as string, nome: data.name as string };
}

/** Itens do pátio de uma unidade do Care, no mesmo formato do projeto. */
export async function fetchUnidadeItens(code: string): Promise<PatioItem[]> {
  const unidade = await fetchUnidadePorCodigo(code);
  if (!unidade) return [];
  const linhas = await paginarMaquinas((q) => q.eq("unit_id", unidade.id));
  const conta = new Map<string, number>();
  for (const r of linhas) {
    if (!r.product_id) continue;
    conta.set(r.product_id, (conta.get(r.product_id) ?? 0) + 1);
  }
  return [...conta.entries()].map(([pid, qtd]) => ({ equip_id: `care:${pid}`, qtd }));
}

export function useUnidadeItens(code: string | null, ativo: boolean) {
  return useQuery({
    queryKey: ["patio", "unidade", code],
    queryFn: () => fetchUnidadeItens(code as string),
    enabled: ativo && !!code,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}

/** Compatibilidade: a referência Rio das Pedras usada na aba Comparar. */
export function useRdpItens(ativo: boolean) {
  return useUnidadeItens(RDP_UNIT_CODE, ativo);
}

/** Todas as unidades do Care com o tamanho do pátio de cada uma. */
export async function fetchUnidadesOperacao(): Promise<UnidadeOperacao[]> {
  const { data, error } = await supabase
    .from("care_units")
    .select("id, code, name")
    .order("name");
  if (error) throw error;
  const unidades = (data ?? []) as { id: string; code: string; name: string }[];
  if (unidades.length === 0) return [];

  const linhas = await paginarMaquinas((q) =>
    q.in(
      "unit_id",
      unidades.map((u) => u.id),
    ),
  );

  const porUnidade = new Map<string, { estacoes: number; chaves: Set<string> }>();
  for (const u of unidades) porUnidade.set(u.id, { estacoes: 0, chaves: new Set() });
  for (const r of linhas) {
    const acc = porUnidade.get(r.unit_id);
    if (!acc) continue;
    acc.estacoes += 1;
    if (r.product_id) acc.chaves.add(`care:${r.product_id}`);
  }

  return unidades.map((u) => {
    const acc = porUnidade.get(u.id)!;
    return {
      id: u.id,
      code: u.code,
      nome: u.name,
      estacoes: acc.estacoes,
      chaves: [...acc.chaves],
    };
  });
}

export function useUnidadesOperacao() {
  return useQuery({
    queryKey: ["patio", "unidades"],
    queryFn: fetchUnidadesOperacao,
    staleTime: 5 * 60 * 1000,
  });
}
