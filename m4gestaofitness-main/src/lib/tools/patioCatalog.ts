// Catálogo da ferramenta "Pátio de Equipamentos".
// Lê AO VIVO o catálogo do M4 Care (somente leitura) e junta os equipamentos
// próprios do usuário (proj_equipamentos). A ferramenta NUNCA escreve em care_*.

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PatioSetor = "musculacao" | "peso_livre" | "cardio";

export const SETOR_LABEL: Record<string, string> = {
  musculacao: "Musculação",
  // os nomes e a ordem do Care (Cadastros › Tipo), decisão do Gustavo 23/11
  peso_livre: "Bancos, Hacks, Suportes e Equipamentos",
  cardio: "Cardio",
};

export const SETORES: PatioSetor[] = ["musculacao", "peso_livre", "cardio"]; // ordem pedida pelo Gustavo (23/11): Musculação, Bancos…, Cardio

export type CatalogEquip = {
  /** id único no catálogo da ferramenta: "care:<uuid>" ou "own:<uuid>" */
  key: string;
  origem: "care" | "own";
  id: string;
  nome: string;
  /** nome secundário do Care (em geral o nome do fabricante, em inglês): só entra na busca */
  nomeSecundario?: string | null;
  marca: string;
  linha: string;
  codigo: string | null;
  setor: string;
  comprimento_cm: number | null;
  largura_cm: number | null;
  photo_url: string | null;
  grupos: string[];
  /** tipo de carga do Care (bateria, anilheiro, bateria_anilheiro, motor_eletronico); próprio = null */
  carga?: string | null;
  /** família de equivalentes da ficha técnica (0147/0148): exercício + carga + braços/pernas */
  familia?: string | null;
};

export const SEM_LINHA = "Sem linha";
export const SEM_MARCA = "Sem marca";

type CareRow = {
  id: string;
  name: string;
  secondary_name: string | null;
  manufacturer_code: string | null;
  sector: string;
  length_cm: number | null;
  width_cm: number | null;
  photo_url: string | null;
  load_type: string | null;
  care_brands: { name: string } | null;
  care_models: { name: string } | null;
  care_product_muscle_groups: { care_muscle_groups: { name: string } | null }[] | null;
};

type OwnRow = {
  id: string;
  nome: string;
  marca: string;
  linha: string | null;
  codigo: string | null;
  setor: string;
  comprimento_cm: number | string | null;
  largura_cm: number | string | null;
  grupos: string[] | null;
};

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const PAGINA_CATALOGO = 1000;

/** Lê uma tabela em páginas via `.range()`, repetindo enquanto a página vier cheia. */
async function paginar<T>(
  construir: () => {
    range: (de: number, ate: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
  },
): Promise<T[]> {
  const out: T[] = [];
  let de = 0;
  for (;;) {
    const { data, error } = await construir().range(de, de + PAGINA_CATALOGO - 1);
    if (error) throw error;
    const linhas = (data ?? []) as T[];
    out.push(...linhas);
    if (linhas.length < PAGINA_CATALOGO) break;
    de += PAGINA_CATALOGO;
  }
  return out;
}

export async function fetchPatioCatalog(): Promise<CatalogEquip[]> {
  const [careRows, ownRows, specRows] = await Promise.all([
    paginar<CareRow>(() =>
      supabase
        .from("care_products")
        .select(
          "id, name, secondary_name, manufacturer_code, sector, length_cm, width_cm, photo_url, load_type, care_brands(name), care_models(name), care_product_muscle_groups(care_muscle_groups(name))",
        )
        .order("name"),
    ),
    paginar<OwnRow>(() =>
      supabase
        .from("proj_equipamentos")
        .select("id, nome, marca, linha, codigo, setor, comprimento_cm, largura_cm, grupos")
        .order("nome"),
    ),
    // família pesquisada (ficha técnica, 02/12); sem a tabela/permissão, segue sem família
    paginar<{ product_id: string; f: { nome: string } | null }>(() =>
      supabase
        .from("care_product_specs" as never)
        .select("product_id, f:care_spec_familias(nome)")
        .order("product_id"),
    ).catch(() => []),
  ]);
  const familiaDe = new Map(specRows.map((r) => [r.product_id, r.f?.nome ?? null] as const));

  const out: CatalogEquip[] = [];

  for (const r of careRows) {
    out.push({
      key: `care:${r.id}`,
      origem: "care",
      id: r.id,
      nome: r.name,
      nomeSecundario: r.secondary_name?.trim() || null,
      marca: r.care_brands?.name?.trim() || SEM_MARCA,
      linha: r.care_models?.name?.trim() || SEM_LINHA,
      codigo: r.manufacturer_code?.trim() || null,
      setor: r.sector,
      comprimento_cm: num(r.length_cm),
      largura_cm: num(r.width_cm),
      photo_url: r.photo_url,
      carga: r.load_type ?? null,
      familia: familiaDe.get(r.id) ?? null,
      grupos: (r.care_product_muscle_groups ?? [])
        .map((g) => g?.care_muscle_groups?.name)
        .filter((n): n is string => !!n),
    });
  }

  for (const r of ownRows) {
    out.push({
      key: `own:${r.id}`,
      origem: "own",
      id: r.id,
      nome: r.nome,
      marca: r.marca?.trim() || SEM_MARCA,
      linha: r.linha?.trim() || SEM_LINHA,
      codigo: r.codigo?.trim() || null,
      setor: r.setor,
      comprimento_cm: num(r.comprimento_cm),
      largura_cm: num(r.largura_cm),
      photo_url: null,
      grupos: Array.isArray(r.grupos) ? r.grupos : [],
    });
  }

  return out;
}

export function usePatioCatalog() {
  return useQuery({
    queryKey: ["patio", "catalogo"],
    queryFn: fetchPatioCatalog,
    staleTime: 5 * 60 * 1000,
  });
}

/** Grupos musculares do Care, para o formulário de equipamento próprio. */
export function useMuscleGroups() {
  return useQuery({
    queryKey: ["patio", "grupos"],
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("care_muscle_groups")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return (data ?? []).map((g) => g.name as string);
    },
  });
}

export function medidaLabel(e: Pick<CatalogEquip, "comprimento_cm" | "largura_cm">): string | null {
  if (e.comprimento_cm == null || e.largura_cm == null) return null;
  const f = (n: number) => String(Math.round(n));
  return `${f(e.comprimento_cm)} × ${f(e.largura_cm)} cm`;
}

/** minúsculas e sem acento: «Bíceps» acha «biceps» e vice-versa */
const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Busca livre por nome, nome secundário, marca, linha e código do fabricante, sem acento.
 * O nome secundário entrou em 30/11/2026: os nomes da Hammer e da Life Fitness foram para o
 * português (0138) e o nome do fabricante, em inglês, ficou lá — «bench press» continua achando.
 */
export function matchBusca(e: CatalogEquip, termo: string): boolean {
  const t = semAcento(termo.trim());
  if (!t) return true;
  const alvo = semAcento(
    `${e.nome} ${e.nomeSecundario ?? ""} ${e.marca} ${e.linha} ${e.codigo ?? ""} ${e.familia ?? ""}`,
  );
  return t.split(/\s+/).every((p) => alvo.includes(p));
}
