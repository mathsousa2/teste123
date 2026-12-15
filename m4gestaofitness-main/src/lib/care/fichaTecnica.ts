import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Ficha técnica com fonte por campo + famílias de equivalentes (0147, 02/12/2026).
 * Cada campo vem de manual/ficha/página oficial com URL e trecho; o que não tem
 * fonte fica «não publicado». Nada é estimado. O nome sugerido só vira nome do
 * produto quando o Gustavo aprovar — aqui ele aparece como sugestão.
 */

export type StatusCampo = "oficial" | "oficial_divergente" | "revenda" | "imagem" | "nao_encontrado";
export type Campo = { valor: unknown; status?: StatusCampo; fonte?: string | null; trecho?: string | null };
export type Familia = {
  key: string;
  grupo: string;
  nome: string;
  regra: string | null;
  ordem: number;
};
export type Spec = {
  product_id: string;
  familia: string | null;
  exercicio: string | null;
  tipo_equip: string | null;
  bracos: string | null;
  campos: Record<string, Campo>;
  documentos: string[];
  nome_sugerido: string | null;
  conferencia: "bateu" | "divergiu" | "pendente";
  pendencia: string | null;
};

/** Mapa leve produto → família, para busca, troca e filtros. */
export function useFamilias() {
  return useQuery({
    queryKey: ["care", "spec-familias"],
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const [f, s] = await Promise.all([
        supabase.from("care_spec_familias" as never).select("key, grupo, nome, regra, ordem"),
        supabase.from("care_product_specs" as never).select("product_id, familia, eixo:campos->eixo->>valor, pilhas:campos->pilhas->>valor"),
      ]);
      if (f.error) throw f.error;
      if (s.error) throw s.error;
      const familias = new Map<string, Familia>();
      for (const r of (f.data ?? []) as unknown as Familia[]) familias.set(r.key, r);
      const porProduto = new Map<string, string>();
      const eixoDe = new Map<string, string>();
      const pilhasDe = new Map<string, string>();
      for (const r of (s.data ?? []) as unknown as { product_id: string; familia: string | null; eixo: string | null; pilhas: string | null }[]) {
        if (r.familia) porProduto.set(r.product_id, r.familia);
        if (r.eixo) eixoDe.set(r.product_id, r.eixo);
        if (r.pilhas) pilhasDe.set(r.product_id, r.pilhas);
      }
      return { familias, porProduto, eixoDe, pilhasDe };
    },
  });
}

/** Ficha completa de um produto (null = ainda não pesquisado). */
export function useSpec(productId: string | null) {
  return useQuery({
    queryKey: ["care", "spec", productId],
    enabled: !!productId,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Spec | null> => {
      const { data, error } = await supabase
        .from("care_product_specs" as never)
        .select(
          "product_id, familia, exercicio, tipo_equip, bracos, campos, documentos, nome_sugerido, conferencia, pendencia",
        )
        .eq("product_id", productId as string)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as Spec | null) ?? null;
    },
  });
}

export type Equivalente = {
  product_id: string;
  nome: string;
  codigo: string | null;
  marca: string;
  comp: number | null;
  larg: number | null;
  campos: Record<string, Campo>;
  conferencia: Spec["conferencia"];
};

/** As outras máquinas da mesma família (equivalentes de verdade, outras marcas incluídas). */
export function useEquivalentes(familia: string | null, productId: string | null) {
  return useQuery({
    queryKey: ["care", "spec-equivalentes", familia],
    enabled: !!familia,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Equivalente[]> => {
      const { data, error } = await supabase
        .from("care_product_specs" as never)
        .select(
          "product_id, campos, conferencia, nome_sugerido, p:care_products!inner(name, manufacturer_code, length_cm, width_cm, b:care_brands(name))",
        )
        .eq("familia", familia as string);
      if (error) throw error;
      type Row = {
        product_id: string;
        campos: Record<string, Campo>;
        conferencia: Spec["conferencia"];
        nome_sugerido: string | null;
        p: {
          name: string;
          manufacturer_code: string | null;
          length_cm: number | null;
          width_cm: number | null;
          b: { name: string } | null;
        };
      };
      return ((data ?? []) as unknown as Row[])
        .map((r) => ({
          product_id: r.product_id,
          nome: r.nome_sugerido ?? r.p.name,
          codigo: r.p.manufacturer_code,
          marca: r.p.b?.name ?? "",
          comp: r.p.length_cm != null ? Number(r.p.length_cm) : null,
          larg: r.p.width_cm != null ? Number(r.p.width_cm) : null,
          campos: r.campos ?? {},
          conferencia: r.conferencia,
        }))
        .sort((a, b) => a.marca.localeCompare(b.marca) || (a.codigo ?? "").localeCompare(b.codigo ?? ""));
    },
    select: (lista) => lista.filter((e) => e.product_id !== productId),
  });
}

// ---------- formatação dos valores (heterogêneos: número, texto ou objeto por fonte) ----------

const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

const ROTULO: Record<string, string> = {
  kg: "kg",
  lb: "lb",
  padrao_kg: "padrão",
  plus_kg: "«plus»",
  kg_total: "total",
  kg_por_braco: "por braço",
  kg_por_lado: "por lado",
  manual: "manual",
  site: "site",
  site_en_us: "site",
  pagina: "página",
  ficha: "ficha",
  catalogo_2026: "catálogo 2026",
  ficha_e_catalogo: "ficha e catálogo",
  ficha_e_pagina: "ficha e página",
  manual_2010: "manual 2010",
  manual_2008: "manual 2008",
  manual_e_site: "manual e site",
  manual_e_site_en_us: "manual e site",
  site_manual: "site e manual",
};

function medida(o: Record<string, unknown>): string | null {
  const pega = (l: string) => {
    const k = Object.keys(o).find((kk) => kk === l || kk.startsWith(l + "("));
    return k && typeof o[k] === "number" ? (o[k] as number) : undefined;
  };
  const [C, L, A] = [pega("C"), pega("L"), pega("A")];
  if (C != null || L != null || A != null) {
    if (C != null && L != null && A != null) return `${num(C)} × ${num(L)} × ${num(A)} cm`;
    return [C != null && `C ${num(C)}`, L != null && `L ${num(L)}`, A != null && `A ${num(A)}`]
      .filter(Boolean)
      .join(" · ") + " cm";
  }
  for (const [k, u] of [["valores_mm", "mm"], ["valores_m", "m"]] as const)
    if (Array.isArray(o[k])) return `${(o[k] as unknown[]).join(" × ")} ${u} (ordem não declarada)`;
  if (typeof o.bruto === "string") return `${o.bruto} (ordem não declarada)`;
  return null;
}

function kgs(o: Record<string, unknown>): string | null {
  const partes: string[] = [];
  for (const k of ["kg_total", "kg", "padrao_kg", "plus_kg", "kg_por_braco", "kg_por_lado"]) {
    const v = o[k];
    if (typeof v === "number") partes.push(k === "kg" ? `${num(v)} kg` : `${ROTULO[k]} ${num(v)} kg`);
  }
  if (!partes.length) {
    for (const k of ["lb_total", "lb", "lb_por_braco"]) {
      const v = o[k];
      if (typeof v === "number" || typeof v === "string") partes.push(`${v} lb${k === "lb_por_braco" ? " por braço" : ""}`);
    }
  }
  return partes.length ? partes.join(" · ") : null;
}

/** Texto curto para um valor de campo. `chave` ajuda a pôr a unidade certa.
 *  Com `status` "oficial_divergente", o objeto traz um valor por fonte: vira «A ou B». */
export function textoCampo(chave: string, valor: unknown, status?: string): string | null {
  if (status === "oficial_divergente" && valor && typeof valor === "object" && !Array.isArray(valor)) {
    const alts = [
      ...new Set(
        Object.values(valor as Record<string, unknown>)
          .map((v) => textoCampo(chave, v))
          .filter((t): t is string => !!t),
      ),
    ];
    if (alts.length > 1) return alts.join(" ou ");
  }
  if (valor == null) return null;
  if (typeof valor === "boolean") return valor ? "sim" : "não";
  if (typeof valor === "number") {
    if (chave === "pilhas") return valor === 2 ? "Dupla (uma bateria de placas por lado)" : valor === 1 ? "Única" : num(valor);
    if (chave.endsWith("_kg")) return `${num(valor)} kg`;
    return num(valor);
  }
  if (typeof valor === "string") return humano(valor);
  if (Array.isArray(valor)) return valor.map((v) => textoCampo(chave, v)).filter(Boolean).join(" · ");
  const o = valor as Record<string, unknown>;
  if (chave === "medidas_cm") {
    const m = medida(o);
    if (m) return m;
  }
  const k = kgs(o);
  if (k) return k;
  // objeto por fonte ou por atributo: «rótulo: valor»
  return Object.entries(o)
    .filter(([kk]) => !["obs", "nota", "ordem", "ordem_fonte", "ordem_declarada", "tipo", "rotulo", "area_uso", "area_uso_m2", "area_m2"].includes(kk))
    .map(([kk, v]) => {
      const t = typeof v === "object" && v ? textoCampo(chave, v) : textoCampo(chave, v);
      return t ? `${rotuloFonte(kk)}: ${t}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

function rotuloFonte(k: string): string {
  if (ROTULO[k]) return ROTULO[k];
  return k
    .replace(/_p(\d+)$/, " p. $1")
    .replace(/_e_/g, " e ")
    .replace(/en_us|_au/g, "")
    .replace(/_/g, " ")
    .trim();
}

const PALAVRA: Record<string, string> = {
  rosca_scott: "Rosca Scott",
  rosca_sentado_reto: "Sentado com apoio de peito",
  sentado_apoio_peito: "Sentado com apoio de peito",
  rosca_em_pe: "Em pé",
  maquina_bateria: "Máquina de bateria",
  maquina_anilheiro: "Máquina de anilhas",
  motor_eletronico: "Motor eletrônico",
  banco_peso_livre: "Banco (peso livre)",
  independentes: "Independentes",
  ligados: "Ligados",
  vendida: "À venda",
  fora_de_linha: "Fora de linha",
  incerto: "Incerto",
  "n/a": "—",
  lateral: "Lateral (braço de um lado, em balanço)",
  central: "Central (braço no meio, sob o assento)",
  bilateral: "Dos dois lados (duas alavancas ou garfo)",
  ligadas: "Ligadas (rolo único)",
  unilateral: "Uma perna por vez",
};

function humano(s: string): string {
  return PALAVRA[s] ?? s;
}

/** Ordem e rótulo dos campos mostrados na ficha. */
export const CAMPOS_FICHA: { k: string; t: string }[] = [
  { k: "exercicio", t: "Exercício" },
  { k: "tipo_equip", t: "Tipo" },
  { k: "bracos", t: "Braços" },
  { k: "pernas", t: "Pernas" },
  { k: "eixo", t: "Eixo do braço" },
  { k: "pilhas", t: "Bateria de peso" },
  { k: "conjugada", t: "Conjugada" },
  { k: "um_braco_por_vez", t: "Um braço por vez" },
  { k: "carga_max_kg", t: "Carga máxima" },
  { k: "opcoes_pilha", t: "Opções de pilha" },
  { k: "incremento_kg", t: "Incremento" },
  { k: "relacao_carga", t: "Relação de carga" },
  { k: "pinos_anilha", t: "Pinos de anilha" },
  { k: "ajustes", t: "Ajustes" },
  { k: "medidas_cm", t: "Medidas (C × L × A)" },
  { k: "peso_maquina_kg", t: "Peso da máquina" },
  { k: "usuario_max_kg", t: "Usuário máximo" },
  { k: "garantia", t: "Garantia" },
  { k: "situacao", t: "Situação" },
  { k: "diferenciais", t: "Diferenciais" },
];

export const STATUS_TXT: Record<StatusCampo, string> = {
  oficial: "fonte oficial",
  oficial_divergente: "fontes divergem",
  revenda: "revenda",
  imagem: "pela foto oficial",
  nao_encontrado: "não publicado",
};
