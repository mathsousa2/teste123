// Análise do pátio: linhas, agrupamento e números de composição.
// Tudo calculado em memória, sem escrever em lugar nenhum.

import { M2_POR_ESTACAO, type PatioItem } from "./patio";
import { SEM_LINHA, SETORES, SETOR_LABEL, type CatalogEquip } from "./patioCatalog";

export type Linha = {
  /** null quando a chave não existe mais no catálogo */
  equip: CatalogEquip | null;
  item: PatioItem;
  comprimento_cm: number | null;
  largura_cm: number | null;
  /** medida digitada na mão na hora de inserir */
  medidaManual: boolean;
};

export function linhasDe(itens: PatioItem[], catalogo: Map<string, CatalogEquip>): Linha[] {
  const out: Linha[] = [];
  for (const it of itens) {
    if (!it.qtd) continue;
    const equip = catalogo.get(it.equip_id) ?? null;
    const manual = it.comprimento_cm != null && it.largura_cm != null;
    out.push({
      equip,
      item: it,
      comprimento_cm: it.comprimento_cm ?? equip?.comprimento_cm ?? null,
      largura_cm: it.largura_cm ?? equip?.largura_cm ?? null,
      medidaManual: manual,
    });
  }
  return out;
}

export type Grupo = { setor: string; marca: string; linha: string; itens: Linha[] };

export function agrupar(linhas: Linha[]): Grupo[] {
  const map = new Map<string, Grupo>();
  for (const l of linhas) {
    if (!l.equip) continue;
    const e = l.equip;
    const k = `${e.setor}|${e.marca}|${e.linha}`;
    if (!map.has(k)) map.set(k, { setor: e.setor, marca: e.marca, linha: e.linha, itens: [] });
    map.get(k)!.itens.push(l);
  }
  const ordem = (s: string) => {
    const i = SETORES.indexOf(s as never);
    return i < 0 ? 99 : i;
  };
  const gs = [...map.values()].sort(
    (a, b) =>
      ordem(a.setor) - ordem(b.setor) ||
      a.marca.localeCompare(b.marca, "pt-BR") ||
      a.linha.localeCompare(b.linha, "pt-BR"),
  );
  for (const g of gs) {
    g.itens.sort((a, b) => (a.equip?.nome ?? "").localeCompare(b.equip?.nome ?? "", "pt-BR"));
  }
  return gs;
}

export function tituloGrupo(g: Grupo): string {
  return `${SETOR_LABEL[g.setor] ?? g.setor} — ${g.marca} · ${g.linha}`;
}

export const EMPURRAR = ["Peito", "Ombros", "Tríceps"];
export const PUXAR = ["Costas", "Bíceps", "Antebraço"];

export type Analise = {
  estacoes: number;
  modelos: number;
  emRepetidos: number;
  marcas: number;
  areaFisicaM2: number;
  salaoM2: number;
  setor: Record<string, number>;
  musculacao: number;
  grupos: Record<string, number>;
  marcasQtd: Record<string, number>;
  empurrar: number;
  puxar: number;
  razao: number | null;
  concentracaoMarca: { marca: string; pct: number } | null;
  buracos: {
    gruposZerados: string[];
    semCodigo: number;
    medidaManual: number;
    muscSemGrupo: number;
    foraCatalogo: number;
    semMedida: number;
  };
  chaves: Set<string>;
};

export function analisar(linhas: Linha[], todosGrupos: string[]): Analise {
  const setor: Record<string, number> = {};
  const grupos: Record<string, number> = {};
  const marcasQtd: Record<string, number> = {};
  let estacoes = 0;
  let areaCm2 = 0;
  let musculacao = 0;
  const buracos = {
    gruposZerados: [] as string[],
    semCodigo: 0,
    medidaManual: 0,
    muscSemGrupo: 0,
    foraCatalogo: 0,
    semMedida: 0,
  };
  const chaves = new Set<string>();
  /** soma por chave: o mesmo modelo pode estar em mais de uma linha */
  const porChave = new Map<string, number>();

  for (const l of linhas) {
    const q = l.item.qtd;
    estacoes += q;
    porChave.set(l.item.equip_id, (porChave.get(l.item.equip_id) ?? 0) + q);
    chaves.add(l.item.equip_id);
    if (l.comprimento_cm != null && l.largura_cm != null) {
      areaCm2 += q * l.comprimento_cm * l.largura_cm;
    } else {
      buracos.semMedida += q;
    }
    if (l.medidaManual) buracos.medidaManual += q;
    const e = l.equip;
    if (!e) {
      buracos.foraCatalogo += q;
      continue;
    }
    setor[e.setor] = (setor[e.setor] ?? 0) + q;
    marcasQtd[e.marca] = (marcasQtd[e.marca] ?? 0) + q;
    if (!e.codigo) buracos.semCodigo += q;
    if (e.setor === "musculacao") {
      musculacao += q;
      if (e.grupos.length === 0) buracos.muscSemGrupo += q;
      for (const g of e.grupos) grupos[g] = (grupos[g] ?? 0) + q;
    }
  }

  let emRepetidos = 0;
  for (const q of porChave.values()) if (q >= 2) emRepetidos += q;

  for (const g of todosGrupos) if (!grupos[g]) buracos.gruposZerados.push(g);

  const empurrar = EMPURRAR.reduce((a, g) => a + (grupos[g] ?? 0), 0);
  const puxar = PUXAR.reduce((a, g) => a + (grupos[g] ?? 0), 0);
  const razao = puxar > 0 ? empurrar / puxar : null;

  const marcasOrd = Object.entries(marcasQtd).sort((a, b) => b[1] - a[1]);
  const concentracaoMarca =
    marcasOrd.length > 0 && estacoes > 0
      ? { marca: marcasOrd[0][0], pct: (marcasOrd[0][1] / estacoes) * 100 }
      : null;

  return {
    estacoes,
    modelos: chaves.size,
    emRepetidos,
    marcas: Object.keys(marcasQtd).length,
    areaFisicaM2: areaCm2 / 10000,
    salaoM2: estacoes * M2_POR_ESTACAO,
    setor,
    musculacao,
    grupos,
    marcasQtd,
    empurrar,
    puxar,
    razao,
    concentracaoMarca,
    buracos,
    chaves,
  };
}

/**
 * RÉGUA DA RIO DAS PEDRAS — números MEDIDOS no cadastro do M4 Zelo.
 * Não recalcular: servem de referência fixa de comparação.
 */
export const RDP_REGUA = {
  // remedida em 01/12/2026 no Care (180 máquinas; era 177), junto com o tipo de carga
  estacoes: 180,
  modelos: 91,
  emRepetidos: 120,
  setor: { musculacao: 109, cardio: 46, peso_livre: 25 } as Record<string, number>,
  musculacao: 109,
  grupos: {
    Pernas: 43,
    Costas: 20,
    Peito: 16,
    Multi: 15,
    Ombros: 11,
    Bíceps: 6,
    Tríceps: 5,
    Panturrilha: 2,
    Glúteos: 2,
    Abdômen: 2,
    Lombar: 1,
    Antebraço: 1,
  } as Record<string, number>,
  marcas: {
    "Total Health": 87,
    Movement: 41,
    "Hammer Strength": 40,
    "Life Fitness": 12,
  } as Record<string, number>,
  /** estações por tipo (musculação aberta pela carga) */
  tipo: { bateria: 61, anilheiro: 48, peso_livre: 25, cardio: 46 } as Record<string, number>,
  modelosTipo: { bateria: 33, anilheiro: 38, peso_livre: 14, cardio: 6 } as Record<string, number>,
  /** máquinas que trabalham o grupo, por carga (uma máquina conta em cada grupo) */
  cargaPorGrupo: {
    Pernas: { bateria: 19, anilheiro: 24 },
    Costas: { bateria: 10, anilheiro: 10 },
    Peito: { bateria: 8, anilheiro: 8 },
    Ombros: { bateria: 9, anilheiro: 2 },
    Braços: { bateria: 9, anilheiro: 2 },
  } as Record<string, { bateria: number; anilheiro: number }>,
  m2PorEstacao: M2_POR_ESTACAO,
  nota: "Régua: Rio das Pedras, medida no cadastro do M4 Zelo.",
};

export function pct(parte: number, total: number): number {
  return total > 0 ? (parte / total) * 100 : 0;
}

export function fmtNum(n: number, casas = 0): string {
  return n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/* ------------------------------------------------------------------------
 * Análise detalhada (23/11/2026): por tipo, por marca, superiores × inferiores,
 * repetição, espaço e cadastro com os NOMES das máquinas. Pedido do Gustavo:
 * «a análise do pátio poderia ser melhor e mais completa … aproveitar a análise
 * por marca». Mockup aprovado: claude.ai/artifact/TEAytAni3vmLbiKJGCGUHb.
 * ---------------------------------------------------------------------- */

/** Grupos de membros superiores e inferiores. Multi, Abdômen e Lombar ficam fora (core/multi). */
export const SUPERIORES = ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Antebraço"];
export const INFERIORES = [
  "Pernas",
  "Glúteos",
  "Panturrilha",
  "Posteriores de coxa",
  "Quadríceps",
  "Adutores/Abdutores",
  "Tibial",
];

export type MarcaResumo = {
  marca: string;
  estacoes: number;
  modelos: number;
  /** linhas da marca, da maior para a menor */
  linhas: { linha: string; estacoes: number; modelos: number }[];
  /** estações por setor (musculacao, peso_livre, cardio) */
  porSetor: Record<string, number>;
  areaM2: number;
  /** estações da marca sem medida (a área fica por baixo) */
  semMedida: number;
};

export type ItemCadastro = { nome: string; marca: string; extra?: string };
export type PontoCadastro = {
  chave: string;
  texto: string;
  estacoes: number;
  itens: ItemCadastro[];
};

export type Detalhe = {
  porSetor: Record<
    string,
    {
      estacoes: number;
      modelos: number;
      areaM2: number;
      marcas: { marca: string; estacoes: number }[];
    }
  >;
  marcas: MarcaResumo[];
  /** máquinas de musculação: cada uma conta UMA vez, pelo grupo que manda */
  superiores: number;
  inferiores: number;
  multiCore: number;
  /** estações de musculação por grupo e marca (uma máquina conta em cada grupo que trabalha) */
  matriz: Record<string, Record<string, number>>;
  repetidos: { nome: string; marca: string; qtd: number }[];
  /** modelos com uma unidade só */
  unicos: number;
  cadastro: PontoCadastro[];
};

const areaDe = (l: Linha) =>
  l.comprimento_cm != null && l.largura_cm != null
    ? (l.item.qtd * l.comprimento_cm * l.largura_cm) / 10000
    : 0;
const temMedida = (l: Linha) => l.comprimento_cm != null && l.largura_cm != null;
const nomeDe = (l: Linha) => l.equip?.nome ?? l.item.equip_id;

export function detalhar(linhas: Linha[]): Detalhe {
  const conhecidas = linhas.filter((l) => l.equip);

  const porSetor: Detalhe["porSetor"] = {};
  for (const s of SETORES) {
    const ls = conhecidas.filter((l) => l.equip!.setor === s);
    const pm = new Map<string, number>();
    for (const l of ls) pm.set(l.equip!.marca, (pm.get(l.equip!.marca) ?? 0) + l.item.qtd);
    porSetor[s] = {
      estacoes: ls.reduce((t, l) => t + l.item.qtd, 0),
      modelos: ls.length,
      areaM2: ls.reduce((t, l) => t + areaDe(l), 0),
      marcas: [...pm]
        .map(([marca, estacoes]) => ({ marca, estacoes }))
        .sort((a, b) => b.estacoes - a.estacoes),
    };
  }

  const porMarca = new Map<string, Linha[]>();
  for (const l of conhecidas) {
    const m = l.equip!.marca;
    if (!porMarca.has(m)) porMarca.set(m, []);
    porMarca.get(m)!.push(l);
  }
  const marcas: MarcaResumo[] = [...porMarca].map(([marca, ls]) => {
    const pl = new Map<string, { estacoes: number; modelos: number }>();
    const ps: Record<string, number> = {};
    for (const l of ls) {
      const k = l.equip!.linha;
      const x = pl.get(k) ?? { estacoes: 0, modelos: 0 };
      x.estacoes += l.item.qtd;
      x.modelos += 1;
      pl.set(k, x);
      ps[l.equip!.setor] = (ps[l.equip!.setor] ?? 0) + l.item.qtd;
    }
    return {
      marca,
      estacoes: ls.reduce((t, l) => t + l.item.qtd, 0),
      modelos: ls.length,
      linhas: [...pl]
        .map(([linha, v]) => ({ linha, ...v }))
        .sort((a, b) => b.estacoes - a.estacoes || a.linha.localeCompare(b.linha, "pt-BR")),
      porSetor: ps,
      areaM2: ls.reduce((t, l) => t + areaDe(l), 0),
      semMedida: ls.filter((l) => !temMedida(l)).reduce((t, l) => t + l.item.qtd, 0),
    };
  });
  marcas.sort((a, b) => b.estacoes - a.estacoes || a.marca.localeCompare(b.marca, "pt-BR"));

  let superiores = 0;
  let inferiores = 0;
  let multiCore = 0;
  const matriz: Detalhe["matriz"] = {};
  for (const l of conhecidas) {
    const e = l.equip!;
    if (e.setor !== "musculacao") continue;
    const sup = e.grupos.some((g) => SUPERIORES.includes(g));
    const inf = e.grupos.some((g) => INFERIORES.includes(g));
    if (inf && !sup) inferiores += l.item.qtd;
    else if (sup && !inf) superiores += l.item.qtd;
    else multiCore += l.item.qtd;
    for (const g of e.grupos) {
      matriz[g] ??= {};
      matriz[g][e.marca] = (matriz[g][e.marca] ?? 0) + l.item.qtd;
    }
  }

  const repetidos = conhecidas
    .map((l) => ({ nome: nomeDe(l), marca: l.equip!.marca, qtd: l.item.qtd }))
    .sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, 6);
  const unicos = linhas.filter((l) => l.item.qtd === 1).length;

  const ponto = (
    chave: string,
    texto: string,
    ls: Linha[],
    extra?: (l: Linha) => string,
  ): PontoCadastro => ({
    chave,
    texto,
    estacoes: ls.reduce((t, l) => t + l.item.qtd, 0),
    itens: ls.map((l) => ({
      nome: nomeDe(l),
      marca: l.equip?.marca ?? "fora do catálogo",
      extra: extra?.(l),
    })),
  });
  const cadastro = [
    ponto(
      "sem_medida",
      "sem medida",
      linhas.filter((l) => !temMedida(l)),
    ),
    ponto(
      "medida_suspeita",
      "com medida suspeita (um lado menor que 40 cm)",
      linhas.filter((l) => temMedida(l) && (l.comprimento_cm! < 40 || l.largura_cm! < 40)),
      (l) => `${fmtNum(l.comprimento_cm!)} × ${fmtNum(l.largura_cm!)} cm`,
    ),
    ponto(
      "medida_manual",
      "com medida digitada na mão",
      linhas.filter((l) => l.medidaManual),
    ),
    ponto(
      "sem_linha",
      "sem linha cadastrada",
      conhecidas.filter((l) => l.equip!.linha === SEM_LINHA),
    ),
    ponto(
      "sem_codigo",
      "sem código de fabricante",
      conhecidas.filter((l) => !l.equip!.codigo),
    ),
    ponto(
      "musc_sem_grupo",
      "de musculação sem grupo muscular",
      conhecidas.filter((l) => l.equip!.setor === "musculacao" && l.equip!.grupos.length === 0),
    ),
    ponto(
      "fora_catalogo",
      "fora do catálogo",
      linhas.filter((l) => !l.equip),
    ),
  ].filter((p) => p.estacoes > 0);

  return {
    porSetor,
    marcas,
    superiores,
    inferiores,
    multiCore,
    matriz,
    repetidos,
    unicos,
    cadastro,
  };
}

/* ------------------------------------------------------------------------
 * Composição por TIPO (01/12/2026, pedido do Gustavo: «bateria de peso x
 * anilheiro / bateria x anilheiro x cardio x bancos»). A musculação abre
 * pelo tipo de carga do Care. Mockup: claude.ai/artifact/Nk2Zeuifmn2D2SSPTXGzNR.
 * ---------------------------------------------------------------------- */

export type Tipo =
  | "bateria"
  | "anilheiro"
  | "eletronica"
  | "musc_sem_tipo"
  | "peso_livre"
  | "cardio";

/** ordem da tela; eletrônica e «sem tipo» só aparecem quando existem */
export const TIPOS: Tipo[] = [
  "bateria",
  "anilheiro",
  "eletronica",
  "musc_sem_tipo",
  "peso_livre",
  "cardio",
];

export const TIPO_LABEL: Record<Tipo, string> = {
  bateria: "Bateria de peso",
  anilheiro: "Anilheiro",
  eletronica: "Eletrônica (motor)",
  musc_sem_tipo: "Musculação sem tipo de carga",
  peso_livre: "Bancos, Hacks, Suportes e Equipamentos",
  cardio: "Cardio",
};

export function tipoDe(e: Pick<CatalogEquip, "setor" | "carga">): Tipo {
  if (e.setor !== "musculacao") return e.setor === "cardio" ? "cardio" : "peso_livre";
  // bateria + anilheiro (1 produto no Care) tem bateria de placas: conta como bateria
  if (e.carga === "bateria" || e.carga === "bateria_anilheiro") return "bateria";
  if (e.carga === "anilheiro") return "anilheiro";
  if (e.carga === "motor_eletronico") return "eletronica";
  return "musc_sem_tipo";
}

/** grupos do quadro bateria × anilheiro; Braços = Bíceps + Tríceps */
export const GRUPOS_CARGA: { nome: string; grupos: string[] }[] = [
  { nome: "Pernas", grupos: ["Pernas"] },
  { nome: "Costas", grupos: ["Costas"] },
  { nome: "Peito", grupos: ["Peito"] },
  { nome: "Ombros", grupos: ["Ombros"] },
  { nome: "Braços", grupos: ["Bíceps", "Tríceps"] },
];

export type ResumoTipo = {
  estacoes: number;
  modelos: number;
  areaM2: number;
  /** estações com as duas medidas (para m² por unidade) */
  comMedida: number;
  marcas: { marca: string; estacoes: number }[];
};

export type Composicao = {
  porTipo: Record<Tipo, ResumoTipo>;
  /** máquinas por grupo e carga: uma máquina conta em cada grupo que trabalha */
  cargaPorGrupo: Record<string, { bateria: number; anilheiro: number }>;
};

export function compor(linhas: Linha[]): Composicao {
  const vazio = (): ResumoTipo => ({
    estacoes: 0,
    modelos: 0,
    areaM2: 0,
    comMedida: 0,
    marcas: [],
  });
  const porTipo = Object.fromEntries(TIPOS.map((t) => [t, vazio()])) as Record<Tipo, ResumoTipo>;
  const marcas = Object.fromEntries(TIPOS.map((t) => [t, new Map<string, number>()])) as Record<
    Tipo,
    Map<string, number>
  >;
  const cargaPorGrupo: Composicao["cargaPorGrupo"] = Object.fromEntries(
    GRUPOS_CARGA.map((g) => [g.nome, { bateria: 0, anilheiro: 0 }]),
  );
  for (const l of linhas) {
    const e = l.equip;
    if (!e) continue;
    const t = tipoDe(e);
    const r = porTipo[t];
    r.estacoes += l.item.qtd;
    r.modelos += 1;
    if (l.comprimento_cm != null && l.largura_cm != null) {
      r.areaM2 += (l.item.qtd * l.comprimento_cm * l.largura_cm) / 10000;
      r.comMedida += l.item.qtd;
    }
    marcas[t].set(e.marca, (marcas[t].get(e.marca) ?? 0) + l.item.qtd);
    if (t === "bateria" || t === "anilheiro") {
      for (const g of GRUPOS_CARGA) {
        if (e.grupos.some((x) => g.grupos.includes(x))) cargaPorGrupo[g.nome][t] += l.item.qtd;
      }
    }
  }
  for (const t of TIPOS) {
    porTipo[t].marcas = [...marcas[t]]
      .map(([marca, estacoes]) => ({ marca, estacoes }))
      .sort((a, b) => b.estacoes - a.estacoes || a.marca.localeCompare(b.marca, "pt-BR"));
  }
  return { porTipo, cargaPorGrupo };
}
