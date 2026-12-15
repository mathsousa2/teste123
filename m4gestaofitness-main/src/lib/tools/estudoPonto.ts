// Estudo de ponto — tipos e leitura do que a função regiao_estudo (Postgres/PostGIS) devolve.
// As contas moram no banco (supabase/…/regiao_*.sql); aqui só formato e rótulo.
// «não sei» ≠ «zero»: campo ausente/nulo vira null e a tela mostra «—», nunca 0.
import type { FeatureCollection, Geometry } from "geojson";

export type TipoArea = "raio" | "pe" | "carro";

export const OPCOES_AREA: { tipo: TipoArea; valor: number; rotulo: string }[] = [
  { tipo: "raio", valor: 1000, rotulo: "Raio 1 km" },
  { tipo: "raio", valor: 1500, rotulo: "Raio 1,5 km" },
  { tipo: "raio", valor: 2000, rotulo: "Raio 2 km" },
  { tipo: "pe", valor: 5, rotulo: "5 min a pé" },
  { tipo: "pe", valor: 10, rotulo: "10 min a pé" },
  { tipo: "pe", valor: 15, rotulo: "15 min a pé" },
  { tipo: "carro", valor: 5, rotulo: "5 min de carro" },
  { tipo: "carro", valor: 10, rotulo: "10 min de carro" },
];

export type EnderecoAchado = {
  logradouro: string;
  numero: number;
  lat: number;
  lon: number;
  semelhanca: number;
  /** Bairro pelo OpenStreetMap (lugar mais próximo que não é distrito) — aproximado. */
  bairro: string | null;
  distrito: string | null;
  cep: string | null;
  /** Número não existe no cadastro: posição interpolada entre os vizinhos da mesma calçada. */
  aproximado: boolean;
  /** Município (capital: cadastro do IPTU; resto do estado: CNEFE/IBGE). Ausente em respostas antigas = São Paulo. */
  municipio?: string | null;
};

export type ClasseRenda = { classe: string; faixa: string; pct: number };
export type FaixaIdade = { faixa: string; total: number; homens: number; mulheres: number };
export type FaixaRenda = { faixa: string; pessoas: number };

export type PontoProximo = {
  categoria: string;
  tipo: string;
  nome: string | null;
  detalhe: Record<string, string | number | null> | null;
  d: number;
  rk: number;
};

export type Distrito = {
  municipio: string; distrito: string; pessoas: number; area_km2: number; densidade: number;
  domicilios: number; dom_ocupados: number; moradores_por_dom: number | null; pct_15_59: number | null;
  pct_apto: number | null; renda_pc: number | null; renda_dom: number | null; pct_b2: number | null;
};

export type Estudo = {
  area_km2: number;
  /** Classes de renda domiciliar (ESTIMATIVA por setor): faixas DS/Geofusion (R$ de hoje) e IBGE em SM de 2022. */
  classes: { ds: ClasseRenda[] | null; sm: ClasseRenda[] | null } | null;
  renda_corrigida: {
    indice: string;
    base: string;
    ate: string;
    fator: number;
    renda_pc_media: number | null;
    renda_pc_mediana: number | null;
    renda_dom_media: number | null;
    renda_media_resp: number | null;
  } | null;
  populacao_atual: number | null;
  densidade_atual_km2: number | null;
  censo: {
    pessoas: number | null;
    domicilios: number | null;
    dom_ocupados: number | null;
    dom_vagos: number | null;
    dom_ocasional: number | null;
    homens: number | null;
    mulheres: number | null;
    dom_casa: number | null;
    dom_casa_vila: number | null;
    dom_apto: number | null;
    dom_cortico: number | null;
    renda_media_resp: number | null;
    renda_pc_media: number | null;
    renda_pc_mediana: number | null;
    renda_resp_por_morador: number | null;
    renda_dom_media: number | null;
    areas_ponderacao: { codigo: string; nome: string; renda_pc_media: number | null; renda_pc_mediana: number | null }[] | null;
    setores: number;
    setores_inteiros: number;
    setores_borda_iptu: number;
    setores_borda_area: number;
    pessoas_sem_renda_divulgada: number | null;
    idade: FaixaIdade[] | null;
    renda_faixas: FaixaRenda[] | null;
  };
  /** Distrito do endereço com as mesmas bases (Censo 2022; rendas corrigidas pelo IPCA). null = não deu para medir. */
  distrito?: Distrito | null;
  novos_pos_censo: { unid: number | null; moradores: number | null; por_ano: Record<string, number> | null };
  imoveis: {
    lotes: number | null;
    unid_res: number | null;
    unid_apto: number | null;
    unidades: number | null;
    lotes_terreno_vago: number | null;
    vm2_terreno_mediana: number | null;
    unid_res_por_padrao: Record<string, number> | null;
  };
  vendas_12m: {
    vendas: number;
    valor_mediano: number | null;
    m2_mediano: number | null;
    vendas_apto: number;
    apto_valor_mediano: number | null;
    apto_m2_mediano: number | null;
    vendas_casa: number;
    casa_valor_mediano: number | null;
    vendas_em_terreno: number;
    lotes_vendidos_em_terreno: number;
    desde: string | null;
    ate: string | null;
  };
  entorno: {
    contagem: Record<string, number> | null;
    mais_proximos: PontoProximo[] | null;
    his_hmp: { alvaras: number; unidades: number | null; por_ano: Record<string, number> | null } | null;
    favelas: { quantidade: number; domicilios: number | null } | null;
    zona_do_endereco: string | null;
    /** Pedidos de alvará de edificação nova residencial (Aprova Digital 2024–26) sem habite-se — só a capital. */
    projetos?: {
      mercado: { projetos: number; unidades: number };
      his: { projetos: number; unidades: number };
      maiores: { unidades: number; segmento: string; protocolo: string | null; d: number }[] | null;
    } | null;
  };
  /** Polos de fluxo a até 800 m (transporte, estudo, saúde, compra) + empregos e entradas de metrô em volta. */
  polos?: {
    lista: {
      tipo: string; nome: string | null; d: number; faixa: "porta" | "caminhavel"; entradas_du: number | null;
      lojas?: number | null; vagas?: number | null; abl_m2?: number | null;
      raiox?: { empresas: number; academias: number; academias_nomes: string[] | null; marcas: string[] | null } | null;
    }[];
    empregos_300: number; empregos_800: number; entradas_800: number; onibus_pico: number | null;
  } | null;
  /** Ônibus que passam a até 300 m (GTFS SPTrans, dia útil) — só a capital. */
  onibus?: { paradas: number; linhas: number; por_hora: number[] | null; pico_manha?: number; noite?: number } | null;
  /** O que existe neste lugar: IPTU, ITBI, GeoSampa, alvarás e SPTrans são só da capital. */
  /** rmsp: o ponto fica num dos 39 municípios da Grande SP (ausente em respostas antigas = sim). */
  cobertura?: { municipio: string | null; capital: boolean; rmsp?: boolean; pct_pop_capital: number | null; coberto: boolean } | null;
  empregos: {
    rais: {
      empregos: number;
      em_50mais: number;
      em_250mais: number;
      estab_com_empregados: number;
      estab_50mais: number;
      por_setor: { setor: string; empregos: number }[] | null;
    };
    cnpj: {
      ativos: number;
      grandes: number;
      grandes_sedes: number;
      filiais_de_grandes: { nome: string | null; cnae_descricao: string | null; d: number }[] | null;
      maiores: { nome: string | null; cnae_descricao: string | null; capital_social: number | null; d: number; matriz: boolean }[] | null;
      academias: { nome: string | null; fantasia?: boolean; abertura: string | null; d: number; localizado_por: "endereco" | "cep" | null }[] | null;
    } | null;
  };
  area_geojson: Geometry;
  setores_geojson: FeatureCollection;
  pontos_geojson: FeatureCollection;
  /** Réguas (regiao_referencia): cidade de SP, Grande SP (rmsp_*), ônibus, POF e Vigitel; rendas em R$ de jul/2022. */
  referencia?: Record<string, number>;
  parametros: { lat: number; lon: number; tipo: TipoArea; valor: number };
};

const nf = new Intl.NumberFormat("pt-BR");
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** Número inteiro com milhar; nulo vira «—» (não sei), nunca 0. */
export function n(v: number | null | undefined): string {
  return v == null || Number.isNaN(v) ? "—" : nf.format(Math.round(v));
}
/** Valor grande em reais de forma curta: «R$ 3,1 milhões», «R$ 820 mil». */
export function reaisCurto(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "—";
  if (Math.abs(v) >= 1e6) return `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} milhões`;
  if (Math.abs(v) >= 1e4) return `R$ ${Math.round(v / 1e3).toLocaleString("pt-BR")} mil`;
  return brl.format(v);
}
export function reais(v: number | null | undefined): string {
  return v == null || Number.isNaN(v) ? "—" : brl.format(v);
}
export function pct(parte: number | null | undefined, todo: number | null | undefined): string {
  if (parte == null || !todo) return "—";
  return `${Math.round((100 * parte) / todo)}%`;
}
export function metros(d: number): string {
  if (d < 25) return "no endereço";
  return d >= 1000 ? `${(d / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km` : `${Math.round(d)} m`;
}

/** Salário mínimo de 2022 — a régua das faixas de renda do Censo. */
export const SALARIO_MINIMO_2022 = 1212;

export const ROTULO_TIPO: Record<string, string> = {
  metro: "Metrô",
  trem: "Trem (CPTM)",
  terminal_onibus: "Terminal de ônibus",
  ponto_onibus: "Ponto de ônibus",
  parque: "Parque",
  shopping: "Shopping",
  escola_publica: "Escola pública",
  escola_privada: "Escola particular",
  hospital: "Hospital",
  clube: "Clube",
  centro_esportivo: "Centro esportivo",
  feira_livre: "Feira livre",
  favela: "Favela / comunidade",
  his_hmp_alvara: "HIS/HMP com alvará",
};

export function rotuloArea(tipo: TipoArea, valor: number): string {
  if (tipo === "raio") return `raio de ${valor >= 1000 ? `${(valor / 1000).toLocaleString("pt-BR")} km` : `${valor} m`}`;
  return `${valor} min ${tipo === "pe" ? "a pé" : "de carro"}`;
}

// ── Resumo comum à comparação e ao relatório ─────────────────────────────────
// Um lugar só define quais números são «os principais» e como se formatam.
export type Indicador = { chave: string; rotulo: string; valor: number | null; texto: string; ajuda?: string };

function soma(r: Estudo, faixas: string[]): number | null {
  if (!r.censo.idade) return null;
  return r.censo.idade.filter((f) => faixas.includes(f.faixa)).reduce((s, f) => s + f.total, 0);
}
function pctNum(parte: number | null | undefined, todo: number | null | undefined): number | null {
  return parte == null || !todo ? null : (100 * parte) / todo;
}
function classesAltas(r: Estudo): number | null {
  const ds = r.classes?.ds;
  if (!ds?.length) return null;
  return ds.filter((c) => ["B2", "B1", "A+", "A++"].includes(c.classe)).reduce((s, c) => s + c.pct, 0);
}

export function indicadores(r: Estudo): Indicador[] {
  const c = r.censo;
  const rc = r.renda_corrigida;
  const p1559 = soma(r, ["15-19", "20-24", "25-29", "30-39", "40-49", "50-59"]);
  const ac = academiasUnicas(r);
  const lista: [string, string, number | null, "n" | "r" | "p" | "m" | "d", string?][] = [
    ["moradores", "Moradores hoje", r.populacao_atual, "n", "Censo 2022 + prédios entregues depois"],
    ["densidade", "Densidade (hab/km²)", r.densidade_atual_km2, "n"],
    ["publico", "Moradores de 15 a 59 anos", p1559, "n", "público principal de academia"],
    ["renda_pc", "Renda per capita (hoje)", rc?.renda_pc_media ?? c.renda_pc_media, "r", "média por morador, corrigida pelo IPCA"],
    ["renda_dom", "Renda domiciliar (hoje)", rc?.renda_dom_media ?? c.renda_dom_media, "r", "média por domicílio, corrigida pelo IPCA"],
    ["classe_b", "Domicílios B2 ou acima", classesAltas(r), "p", "renda domiciliar acima de R$ 6.200 (estimativa)"],
    ["apto", "Moradias em apartamento", pctNum(c.dom_apto, (c.dom_apto ?? 0) + (c.dom_casa ?? 0) + (c.dom_casa_vila ?? 0)), "p"],
    ["novos", "Moradores em prédios novos", r.novos_pos_censo.moradores, "n", "desde o Censo 2022"],
    ["fila", "Unidades HIS/HMP com alvará 2024–26", r.entorno.his_hmp?.unidades ?? 0, "n", "moradias que vêm aí"],
    ["empregos", "Empregos formais", r.empregos.rais.empregos, "n", "RAIS 2025"],
    ["empregos50", "Empregos em empresas 50+", r.empregos.rais.em_50mais, "n", "público típico de Wellhub/TotalPass"],
    ["academias", "Academias registradas", ac.length, "n", "CNPJ condicionamento físico"],
    ["acad_perto", "Academia mais próxima", ac[0]?.d ?? null, "d"],
    ["hab_acad", "Moradores por academia", ac.length ? (r.populacao_atual ?? 0) / ac.length : null, "n"],
    ["apto_preco", "Preço típico de apartamento", r.vendas_12m.apto_valor_mediano, "r", "mediana das vendas em 12 meses (ITBI)"],
  ];
  return lista.map(([chave, rotulo, valor, f, ajuda]) => ({
    chave, rotulo, valor, ajuda,
    texto: valor == null ? "—" : f === "r" ? reais(valor) : f === "p" ? `${Math.round(valor)}%` : f === "d" ? metros(valor) : n(valor),
  }));
}

/** Diferença de um endereço em relação ao de base, para a régua da comparação. Percentuais (classe B, apartamento)
 *  em pontos percentuais; até 5% (ou 2 p.p.) conta como «igual». Sem valor dos dois lados → null. */
export type Diferenca = { texto: string; rel: number; igual: boolean };
export const INDICADOR_EM_PONTOS = new Set(["classe_b", "apto"]);
export const INDICADOR_SEM_REGUA = new Set(["acad_perto"]);
export function diferenca(base: number | null | undefined, outro: number | null | undefined, emPontos = false): Diferenca | null {
  if (base == null || outro == null || !Number.isFinite(base) || !Number.isFinite(outro)) return null;
  const sinal = (x: number) => (x > 0 ? "+" : x < 0 ? "−" : "");
  if (emPontos) {
    const pp = Math.round(outro - base);
    return { texto: `${sinal(pp)}${Math.abs(pp)} p.p.`, rel: base ? (outro - base) / Math.abs(base) : 0, igual: Math.abs(pp) <= 2 };
  }
  if (base === 0) return null;
  const r = (outro - base) / Math.abs(base);
  const pc = Math.round(r * 100);
  return { texto: `${sinal(pc)}${Math.abs(pc)}%`, rel: r, igual: Math.abs(r) <= 0.05 };
}

/** «Área estudada × distrito»: Censo com Censo dos dois lados (os prédios novos ficam fora, para comparar igual). */
export function distritoXArea(r: Estudo): { rotulo: string; area: string; distrito: string }[] | null {
  const d = r.distrito;
  if (!d) return null;
  const c = r.censo;
  const p1559 = soma(r, ["15-19", "20-24", "25-29", "30-39", "40-49", "50-59"]);
  const total = (c.idade ?? []).reduce((t, f) => t + (f.total ?? 0), 0);
  const rc = r.renda_corrigida;
  const casas = (c.dom_apto ?? 0) + (c.dom_casa ?? 0) + (c.dom_casa_vila ?? 0);
  const fmt = (v: number | null | undefined, f: "n" | "r" | "p" | "d" | "k") =>
    v == null || !Number.isFinite(v) ? "—" : f === "r" ? reais(v) : f === "p" ? `${Math.round(v)}%` : f === "d" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : f === "k" ? `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} km²` : n(v);
  return [
    { rotulo: "Moradores (Censo 2022)", area: fmt(c.pessoas, "n"), distrito: fmt(d.pessoas, "n") },
    { rotulo: "Área", area: fmt(r.area_km2, "k"), distrito: fmt(d.area_km2, "k") },
    { rotulo: "Densidade (moradores/km²)", area: fmt(c.pessoas != null && r.area_km2 ? c.pessoas / r.area_km2 : null, "n"), distrito: fmt(d.densidade, "n") },
    { rotulo: "Domicílios ocupados", area: fmt(c.dom_ocupados, "n"), distrito: fmt(d.dom_ocupados, "n") },
    { rotulo: "Moradores por domicílio ocupado", area: fmt(c.pessoas != null && c.dom_ocupados ? c.pessoas / c.dom_ocupados : null, "d"), distrito: fmt(d.moradores_por_dom, "d") },
    { rotulo: "Moradores de 15 a 59 anos", area: fmt(p1559 != null && total ? (100 * p1559) / total : null, "p"), distrito: fmt(d.pct_15_59, "p") },
    { rotulo: "Renda per capita (hoje)", area: fmt(rc?.renda_pc_media ?? c.renda_pc_media, "r"), distrito: fmt(d.renda_pc, "r") },
    { rotulo: "Renda domiciliar (hoje)", area: fmt(rc?.renda_dom_media ?? c.renda_dom_media, "r"), distrito: fmt(d.renda_dom, "r") },
    { rotulo: "Domicílios B2 ou acima", area: fmt(classesAltas(r), "p"), distrito: fmt(d.pct_b2, "p") },
    { rotulo: "Moradias em apartamento", area: fmt(casas ? (100 * (c.dom_apto ?? 0)) / casas : null, "p"), distrito: fmt(d.pct_apto, "p") },
  ];
}

/** Frases do resumo do relatório — só fatos que os números sustentam, sem adjetivo. */
export function frasesResumo(r: Estudo): string[] {
  const c = r.censo;
  const ind = Object.fromEntries(indicadores(r).map((i) => [i.chave, i]));
  const area = rotuloArea(r.parametros.tipo, r.parametros.valor);
  const f: string[] = [];
  f.push(`Moram ${ind.moradores.texto} pessoas num ${area} (${r.area_km2.toLocaleString("pt-BR")} km²), ${ind.densidade.texto} por km²; ${ind.publico.texto} têm de 15 a 59 anos.`);
  f.push(`A renda média é de ${ind.renda_pc.texto} por morador e ${ind.renda_dom.texto} por domicílio (Censo 2022 corrigido pela inflação); ${ind.classe_b.texto} dos domicílios estão na classe B2 ou acima.`);
  if ((r.novos_pos_censo.moradores ?? 0) > 0 || (r.entorno.his_hmp?.unidades ?? 0) > 0)
    f.push(`Depois do Censo chegaram cerca de ${ind.novos.texto} moradores em prédios novos, e há ${ind.fila.texto} unidades de HIS/HMP com alvará de 2024 a 2026.`);
  f.push(`Há ${ind.empregos.texto} empregos formais na área, ${ind.empregos50.texto} em empresas com 50 ou mais funcionários.`);
  f.push(ind.academias.valor ? `Estão registradas ${ind.academias.texto} academias e estúdios (1 para cada ${ind.hab_acad.texto} moradores); a mais próxima fica ${ind.acad_perto.valor != null && ind.acad_perto.valor < 25 ? "no próprio endereço" : `a ${ind.acad_perto.texto}`}.` : "Não há academia registrada na área.");
  if (c.dom_apto != null) f.push(temDadoCapital(r)
    ? `${ind.apto.texto} das moradias são apartamentos; o apartamento típico vendido nos últimos 12 meses saiu por ${ind.apto_preco.texto}.`
    : `${ind.apto.texto} das moradias são apartamentos.`);
  const pfr = polosDeFluxo(r);
  const naPorta = pfr?.polos.filter((x) => x.faixa === "porta") ?? [];
  if (naPorta.length) f.push(`Na porta (até 300 m): ${naPorta.slice(0, 4).map((x) => `${x.nome !== x.rotulo ? x.nome : x.rotulo} (${metros(x.d)})`).join(", ")}.`);
  const mp = mercadoPotencial(r);
  if (mp.gastoMes != null) f.push(`As famílias da área gastam cerca de ${reaisCurto(mp.gastoMes)} por mês com recreação e esportes${mp.ativos != null ? `, e perto de ${n(mp.ativos)} adultos já praticam atividade física no tempo livre` : ""} (estimativas).`);
  if (!temDadoCapital(r)) f.push(`Endereço em ${r.cobertura?.municipio ?? "município vizinho"}, fora da capital: sem dados de imóveis, prédios novos e ônibus da Prefeitura de São Paulo; a comparação é com a média ${regua(r).da}.`);
  return f;
}

// ── Endereço por extenso («R DOS MARAPES» → «Rua dos Marapes») ───────────────
// O cadastro da Prefeitura grava logradouro abreviado e em maiúsculas; capa do relatório e nome do PDF usam este.
const TIPOS_LOGRADOURO: Record<string, string> = {
  R: "Rua", AV: "Avenida", AL: "Alameda", TV: "Travessa", PC: "Praça", PCA: "Praça", ESTR: "Estrada", EST: "Estrada",
  LGO: "Largo", VL: "Viela", ROD: "Rodovia", PQ: "Parque", VD: "Viaduto", PTE: "Ponte", PASS: "Passagem", VIA: "Via",
};
const TITULOS: Record<string, string> = { DEP: "Deputado", DR: "Doutor", PROF: "Professor", GAL: "General", CEL: "Coronel", ENG: "Engenheiro", PDE: "Padre", STA: "Santa", STO: "Santo", NSRA: "Nossa Senhora", PRES: "Presidente", GOV: "Governador", SEN: "Senador", MAL: "Marechal", CAP: "Capitão", VER: "Vereador", BRIG: "Brigadeiro", CONS: "Conselheiro", DES: "Desembargador", MONS: "Monsenhor" };
const MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e"]);
export function logradouroPorExtenso(logradouro: string): string {
  const partes = logradouro.trim().split(/\s+/);
  return partes
    .map((p, i) => {
      const u = p.toUpperCase();
      if (i === 0 && TIPOS_LOGRADOURO[u]) return TIPOS_LOGRADOURO[u];
      if (TITULOS[u]) return TITULOS[u];
      const l = p.toLowerCase();
      if (i > 0 && MINUSCULAS.has(l)) return l;
      return l.charAt(0).toUpperCase() + l.slice(1);
    })
    .join(" ");
}
export function enderecoPorExtenso(p: { logradouro: string; numero: number }): string {
  return `${logradouroPorExtenso(p.logradouro)}, ${p.numero}`;
}

// ── Análise: o número contra a cidade, e o que isso significa para uma academia ─────────────
// Regras simples e explícitas (nada de nota mágica): cada destaque cita o número e a régua da cidade.
export type Comparativo = { chave: string; rotulo: string; valor: number | null; cidade: number | null; texto: string; textoCidade: string; razao: number | null; maiorMelhor: boolean | null };
export type Analise = { fortes: string[]; atencao: string[]; comparativos: Comparativo[]; faixasAcademias: { faixa: string; n: number }[]; transporte: number | null };

/** Academias sem repetição: vários CNPJs com o MESMO nome no mesmo ponto (filiais, sócios) contam uma vez. */
export function academiasUnicas(r: Estudo): NonNullable<NonNullable<Estudo["empregos"]["cnpj"]>["academias"]> {
  const vistos = new Set<string>();
  return (r.empregos.cnpj?.academias ?? []).filter((a) => {
    const k = `${(a.nome ?? "").trim().toUpperCase()}|${Math.round(a.d / 20)}`;
    if (a.nome && vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

export function faixasAcademias(r: Estudo): { faixa: string; n: number }[] {
  const ac = academiasUnicas(r);
  const f = (a: number, b: number) => ac.filter((x) => x.d >= a && x.d < b).length;
  return [
    { faixa: "até 500 m", n: f(0, 500) },
    { faixa: "500 m a 1 km", n: f(500, 1000) },
    { faixa: "1 a 1,5 km", n: f(1000, 1500) },
    { faixa: "além de 1,5 km", n: f(1500, 1e9) },
  ].filter((x, i) => i < 3 || x.n > 0);
}

function distTransporte(r: Estudo): number | null {
  const d = (r.entorno.mais_proximos ?? []).filter((p) => p.categoria === "transporte" && (p.tipo === "metro" || p.tipo === "trem")).map((p) => p.d);
  return d.length ? Math.min(...d) : null;
}

/** A área tem os dados da Prefeitura de SP (IPTU, vendas, GeoSampa, alvarás, ônibus)? */
export function temDadoCapital(r: Estudo): boolean {
  return r.cobertura == null || r.cobertura.capital;
}

/** O ponto fica fora dos 39 municípios da Grande SP (interior ou litoral)? Respostas antigas não trazem rmsp = Grande SP. */
export function foraDaGrandeSp(r: Estudo): boolean {
  return r.cobertura?.rmsp === false;
}

/** Régua de comparação: a cidade de SP na capital; na Grande SP, a Grande SP (mesmas bases somadas nos 39 municípios);
 *  no resto do estado, o estado de SP sem a Grande SP (regiao_referencia interior_*, 0158). */
export function regua(r: Estudo): { nome: string; curto: string; da: string; ref: Record<string, number> } {
  const ref = r.referencia ?? {};
  if (temDadoCapital(r)) return { nome: "cidade de São Paulo", curto: "cidade", da: "da cidade", ref };
  const fora = foraDaGrandeSp(r);
  const k = (c: string) => ref[`${fora ? "interior" : "rmsp"}_${c}`] ?? undefined;
  return {
    ...(fora
      ? { nome: "estado de SP fora da Grande SP", curto: "interior de SP", da: "do estado de SP fora da Grande SP" }
      : { nome: "Grande São Paulo", curto: "Grande SP", da: "da Grande SP" }),
    ref: Object.fromEntries(Object.entries({
      densidade: k("densidade"), renda_pc_2022: k("renda_pc_2022"), renda_dom_2022: k("renda_dom_2022"), pct_apto: k("pct_apto"),
      pct_b2: k("pct_b2"), pct_15_59: k("pct_15_59"), moradores_por_academia: k("moradores_por_academia"),
      empregos_por_morador: k("empregos_por_morador"),
    }).filter(([, v]) => v != null)) as Record<string, number>,
  };
}

export type MercadoPotencial = {
  /** Gasto mensal das famílias da área com recreação e esportes (POF × classes de renda), R$ de hoje. */
  gastoMes: number | null;
  porDomicilio: number | null;
  porAcademia: number | null;
  porClasse: { classe: string; faixa: string; gasto: number }[];
  /** Adultos da área que já praticam atividade física no tempo livre (Vigitel × idade da área). */
  ativos: number | null;
  pctAtivos: number | null;
};

/** Mercado potencial: ESTIMATIVA com pesquisas nacionais (POF, Vigitel) aplicadas à renda e à idade da área. */
export function mercadoPotencial(r: Estudo): MercadoPotencial {
  const ref = r.referencia ?? {};
  const fator = ref.pof_fator ?? null;
  const sm = r.classes?.sm ?? null;
  const chave: Record<string, string> = { E: "pof_e", D: "pof_d", C: "pof_c", B: "pof_b", A: "pof_a" };
  const porClasse = (sm ?? []).filter((c) => ref[chave[c.classe]] != null && fator != null)
    .map((c) => ({ classe: c.classe, faixa: c.faixa, gasto: ref[chave[c.classe]] * (fator as number) }));
  // domicílios de hoje: os do Censo mais os dos prédios novos (mesma média de moradores por domicílio)
  const dom = r.censo.dom_ocupados != null && r.censo.pessoas
    ? r.censo.dom_ocupados * (1 + (r.novos_pos_censo.moradores ?? 0) / r.censo.pessoas) : null;
  const porDomicilio = sm && porClasse.length
    ? sm.reduce((t, c) => t + (c.pct / 100) * (porClasse.find((x) => x.classe === c.classe)?.gasto ?? 0), 0) : null;
  const gastoMes = porDomicilio != null && dom != null ? porDomicilio * dom : null;
  const nAc = academiasUnicas(r).length;
  // Vigitel: taxa por idade das capitais, ajustada ao nível da capital de SP (36,9% ÷ 40,6%)
  const id = Object.fromEntries((r.censo.idade ?? []).map((f) => [f.faixa, f.total]));
  const aj = ref.vig_sp && ref.vig_capitais ? ref.vig_sp / ref.vig_capitais : null;
  const faixas: [number, string][] = [
    [0.4 * (id["15-19"] ?? 0) + (id["20-24"] ?? 0), "vig_18_24"],
    [(id["25-29"] ?? 0) + 0.5 * (id["30-39"] ?? 0), "vig_25_34"],
    [0.5 * (id["30-39"] ?? 0) + 0.5 * (id["40-49"] ?? 0), "vig_35_44"],
    [0.5 * (id["40-49"] ?? 0) + 0.5 * (id["50-59"] ?? 0), "vig_45_54"],
    [0.5 * (id["50-59"] ?? 0) + 0.5 * (id["60-69"] ?? 0), "vig_55_64"],
    [0.5 * (id["60-69"] ?? 0) + (id["70+"] ?? 0), "vig_65"],
  ];
  const adultos = faixas.reduce((t, [q]) => t + q, 0);
  const ativosCenso = aj != null && r.censo.idade?.length && faixas.every(([, k]) => ref[k] != null)
    ? faixas.reduce((t, [q, k]) => t + q * (ref[k] / 100) * (aj as number), 0) : null;
  // escala para a população de hoje (Censo + prédios novos)
  const escala = r.censo.pessoas ? (r.populacao_atual ?? r.censo.pessoas) / r.censo.pessoas : 1;
  return {
    gastoMes, porDomicilio, porAcademia: gastoMes != null && nAc ? gastoMes / nAc : null, porClasse,
    ativos: ativosCenso != null ? ativosCenso * escala : null,
    pctAtivos: ativosCenso != null && adultos ? (100 * ativosCenso) / adultos : null,
  };
}

export function analisar(r: Estudo): Analise {
  const rg = regua(r);
  const ref = rg.ref;
  const fator = r.renda_corrigida?.fator ?? 1;
  const ind = Object.fromEntries(indicadores(r).map((i) => [i.chave, i]));
  const pct15 = r.censo.pessoas && ind.publico.valor != null ? (100 * ind.publico.valor) / r.censo.pessoas : null;
  const empPorMorador = r.populacao_atual ? r.empregos.rais.empregos / r.populacao_atual : null;
  const tr = distTransporte(r);
  const c = (chave: string, rotulo: string, valor: number | null, cidade: number | null, fmt: (x: number) => string, maiorMelhor: boolean | null): Comparativo => ({
    chave, rotulo, valor, cidade, maiorMelhor,
    texto: valor == null ? "—" : fmt(valor),
    textoCidade: cidade == null ? "—" : fmt(cidade),
    razao: valor != null && cidade ? valor / cidade : null,
  });
  const comparativos = [
    c("densidade", "Densidade (moradores/km²)", r.densidade_atual_km2, ref.densidade ?? null, n, true),
    c("publico", "Moradores de 15 a 59 anos (%)", pct15, ref.pct_15_59 ?? null, (x) => `${Math.round(x)}%`, true),
    c("renda_pc", "Renda per capita (hoje)", ind.renda_pc.valor, ref.renda_pc_2022 ? ref.renda_pc_2022 * fator : null, reais, true),
    c("renda_dom", "Renda domiciliar (hoje)", ind.renda_dom.valor, ref.renda_dom_2022 ? ref.renda_dom_2022 * fator : null, reais, true),
    c("classe_b", "Domicílios B2 ou acima", ind.classe_b.valor, ref.pct_b2 ?? null, (x) => `${Math.round(x)}%`, true),
    c("apto", "Moradias em apartamento", ind.apto.valor, ref.pct_apto ?? null, (x) => `${Math.round(x)}%`, null),
    c("hab_acad", "Moradores por academia", ind.hab_acad.valor, ref.moradores_por_academia ?? null, n, true),
    c("empregos", "Empregos formais por morador", empPorMorador, ref.empregos_por_morador ?? null, (x) => x.toLocaleString("pt-BR", { maximumFractionDigits: 2 }), true),
    c("apto_preco", "Preço típico de apartamento", ind.apto_preco.valor, ref.apto_preco ?? null, reais, null),
    ...(temDadoCapital(r) && r.onibus?.pico_manha != null
      ? [c("onibus", "Ônibus por hora no pico (até 300 m)", r.onibus.pico_manha, r.referencia?.onibus_pico ?? null, n, true)] : []),
  ];
  const by = Object.fromEntries(comparativos.map((x) => [x.chave, x]));
  const pctDif = (x: Comparativo) => `${Math.abs(Math.round(((x.razao ?? 1) - 1) * 100))}%`;
  const fortes: string[] = [];
  const atencao: string[] = [];
  const regra = (x: Comparativo, alto: number, baixo: number, frAlto: string, frBaixo: string) => {
    if (x.razao == null) return;
    if (x.razao >= alto) fortes.push(frAlto.replace("{v}", x.texto).replace("{c}", x.textoCidade).replace("{p}", pctDif(x)));
    else if (x.razao <= baixo) atencao.push(frBaixo.replace("{v}", x.texto).replace("{c}", x.textoCidade).replace("{p}", pctDif(x)));
  };
  const L = rg.curto;
  regra(by.densidade, 1.2, 0.8, `Área densa: {v} moradores por km², {p} acima da média urbana ${rg.da} ({c}).`, `Área pouco densa: {v} moradores por km², {p} abaixo da média urbana ${rg.da} ({c}) — o público precisa vir de mais longe.`);
  regra(by.renda_pc, 1.15, 0.85, `Renda acima ${rg.da}: {v} por morador, {p} acima da média ({c}).`, "Renda abaixo da média: {v} por morador, {p} abaixo ({c}) — público mais sensível a preço.");
  regra(by.hab_acad, 1.2, 0.8, `Menos concorrência que a média: 1 academia para cada {v} moradores (${L}: {c}).`, `Mais concorrência que a média: 1 academia para cada {v} moradores (${L}: {c}).`);
  regra(by.empregos, 1.3, 0.6, `Polo de empregos: {v} empregos formais por morador (${L}: {c}) — público de quem trabalha na região.`, `Poucos empregos na área ({v} por morador; ${L}: {c}) — o público é quase só de moradores.`);
  if (pct15 != null && ref.pct_15_59 && pct15 >= ref.pct_15_59 + 2) fortes.push(`Público em idade ativa: ${Math.round(pct15)}% dos moradores têm de 15 a 59 anos (${L}: ${Math.round(ref.pct_15_59)}%).`);
  const on = r.onibus?.pico_manha ?? null;
  const onRef = r.referencia?.onibus_pico ?? null;
  if (temDadoCapital(r) && on != null && onRef) {
    if (on >= 1.5 * onRef) fortes.push(`Muito ônibus passando: ${n(on)} por hora no pico da manhã a até 300 m (média da cidade: ${n(onRef)}).`);
    else if (on <= 0.5 * onRef) atencao.push(`Pouco ônibus passando: ${n(on)} por hora no pico da manhã a até 300 m (média da cidade: ${n(onRef)}).`);
  }
  const pf = polosDeFluxo(r);
  const fortesP = pf?.polos.filter((x) => x.forte) ?? [];
  if (fortesP.length) fortes.push(`Transporte de massa colado: ${fortesP.slice(0, 3).map((x) => `${x.nome} a ${metros(x.d)}`).join(", ")} — o tipo de polo que mais acompanhou o movimento das academias.`);
  const pm = r.entorno.projetos?.mercado.unidades ?? 0;
  if (pm >= 500) fortes.push(`Prédios novos em projeto: ${n(pm)} unidades de mercado com pedido de alvará desde 2024.`);
  const novos = r.novos_pos_censo.moradores ?? 0;
  if (r.censo.pessoas && novos / r.censo.pessoas >= 0.05) fortes.push(`Área crescendo: cerca de ${n(novos)} moradores chegaram em prédios novos depois do Censo (+${Math.round((100 * novos) / r.censo.pessoas)}%).`);
  if ((r.entorno.his_hmp?.unidades ?? 0) >= 1500) fortes.push(`Mais moradias a caminho: ${n(r.entorno.his_hmp?.unidades)} unidades de habitação social com alvará de 2024 a 2026.`);
  for (const x of pf?.polos ?? []) {
    if (x.faixa === "porta" && x.academiasDentro && x.tipo === "shopping") atencao.push(`Já há academia dentro do ${x.nome} (${x.academiasNomes.slice(0, 2).join(", ")}), a ${metros(x.d)}.`);
  }
  const ac0 = academiasUnicas(r)[0];
  if (ac0 && ac0.d < 25) atencao.push("Há academia ou estúdio registrado no próprio endereço.");
  else if (ac0 && ac0.d < 300) atencao.push(`Há academia ou estúdio a ${metros(ac0.d)} do endereço.`);
  if (tr != null && tr <= 1000 && !fortesP.some((x) => x.tipo === "metro" || x.tipo === "trem")) fortes.push(`Metrô ou trem a ${metros(tr)}.`);
  else if (tr == null || tr > 2000) atencao.push(tr == null ? "Sem estação de metrô ou trem por perto — acesso depende de ônibus e carro." : `Estação de metrô ou trem mais próxima a ${metros(tr)}.`);
  return { fortes, atencao, comparativos, faixasAcademias: faixasAcademias(r), transporte: tr };
}

// ── Termômetro Gaviões (OPCIONAL, só interno) ───────────────────────────────────────────────
// Rede Gaviões da Grande SP (77 unidades ativas, endereços do site oficial) com o perfil da região (raio 1,5 km),
// check-ins de agregadores de set/2026 (ranking da rede) e alunos ativos de set/2026 (só 18 unidades da regional).
// Medido em 26/11/2026 com 71 unidades: o perfil da região NÃO acompanhou os check-ins (todas as correlações ≈ 0;
// ônibus 0,19). Por isso o termômetro não prevê nada: mostra a faixa da rede, as Gaviões mais PRÓXIMAS (quem já
// atende a região) e as de região mais parecida — referência, nunca promessa.
export type LinhaTermometro = {
  unidade: string; endereco: string; municipio: string | null; lat: number; lon: number;
  perfil: { moradores: number; renda_pc: number | null; pct_b2: number; empregos50: number; academias: number; hab_acad: number; wellhub?: string | null; totalpass?: string | null };
  ativos: number | null; checkins: number | null; periodo: string;
  /** Ticket: preço do «START RECORRENTE MENSAL» na página de matrícula da unidade (premium = «START PREMIUM», fora da régua). */
  start_mensal?: number | null; start_tipo?: "start" | "premium" | "sem_start" | null; precos_em?: string | null;
};
type ComDistancia = LinhaTermometro & { distanciaKm: number; semelhanca: number };
export type Termometro = {
  comparavel: boolean;
  analogos: ComDistancia[];
  /** Mesma ordem dos análogos, até 12 — para «ver mais unidades semelhantes» na tela. */
  parecidas: ComDistancia[];
  proximas: ComDistancia[];
  faixa: { ativos: [number, number, number] | null; checkins: [number, number, number]; start: [number, number, number] | null };
  n: number; nAtivos: number; periodo: string;
  /** Ticket de referência para o ponto: mediana do Start das Gaviões a até 5 km (ou, sem nenhuma, das regiões mais parecidas). */
  ticket: { valor: number; base: "proximas" | "analogos"; unidades: string[] } | null;
  nStart: number; nPremium: number; precosEm: string | null;
};

/** Concorrência no raio (regiao_concorrencia): redes e parceiras de agregadores, aceite POR UNIDADE. Interno. */
export type StatusAgregador = "aceita" | "nao_aceita" | "nao_sei";
export type ResumoAgregador = { aceita: number; nao_aceita: number; nao_sei: number; planos: Record<string, number> };
export type Concorrencia = {
  raio: number; n: number;
  lista: { rede: string; unidade: string; endereco: string | null; d: number; preco_min: number | null; planos: { nome: string; valor: number | null; promo: number | null }[] | null;
    wellhub: StatusAgregador; wellhub_plano: string | null; totalpass: StatusAgregador; totalpass_plano: string | null }[];
  wellhub: ResumoAgregador; totalpass: ResumoAgregador; nenhum_agregador: number;
  preco: { n: number; min: number; mediana: number; max: number; mais_barata: { rede: string; unidade: string; d: number; preco: number } } | null;
  redes: Record<string, number>;
  /** Outras academias e estúdios do diretório TotalPass no raio (fora das redes); «musculacao» pelas modalidades da página. */
  independentes?: { n: number; musculacao: number; planos: Record<string, number>; lista: { nome: string; d: number; plano: string | null; musculacao: boolean }[] };
  /** Tudo no raio com posição (até 400, pela distância) — mapa e ficha da academia na tela de Concorrência. */
  pontos?: PontoConcorrente[];
};
export type PontoConcorrente = {
  id: number; rede: string; unidade: string; endereco: string | null; url: string | null; d: number; lat: number; lon: number;
  preco_min: number | null; planos: { nome: string; valor: number | null; promo: number | null }[] | null; modalidades: string | null; coletado_em: string | null;
  wellhub: StatusAgregador; wellhub_plano: string | null; wellhub_fonte: string | null;
  totalpass: StatusAgregador; totalpass_plano: string | null; totalpass_fonte: string | null;
  /** fica na cidade de São Paulo (onde há IPTU) */
  capital?: boolean;
  /** lote do IPTU a até 20 m: área construída do lote inteiro, unidades no lote, pavimentos */
  iptu?: { area: number; unidades: number | null; pav: number | null; uso?: string | null } | null;
};
/** Como chegar do endereço até o concorrente, pelas ruas (regiao_concorrencia_rotas). null = sem caminho na malha. Carro sem trânsito. */
export type RotaConcorrente = { pe_s: number | null; pe_m: number | null; ca_s: number | null; ca_m: number | null };
/** «16 min»; menos de 1 minuto vira «1 min»; sem caminho = «—». */
export function minutos(s: number | null | undefined): string {
  return s == null ? "—" : `${Math.max(1, Math.round(s / 60))} min`;
}
/** Rota no Google Maps do endereço estudado até a academia (o Google mostra carro, transporte público, a pé e bicicleta). */
export function linkComoChegar(lat: number, lon: number, p: Pick<PontoConcorrente, "rede" | "unidade" | "endereco">): string {
  const destino = p.rede === "independente" ? `${p.unidade}, ${p.endereco ?? ""}` : `${p.rede} ${p.endereco ?? p.unidade}`;
  return `https://www.google.com/maps/dir/?api=1&origin=${lat},${lon}&destination=${encodeURIComponent(destino.trim())}`;
}
/** Porte pelo IPTU (decisão do Gustavo, 27/11): 1.401 m² ou mais = porte grande (cuidado: a Gaviões entra com 1.500 m²);
 * 1.000 a 1.400 = porte próximo. A área é a DECLARADA na Prefeitura (obra sem regularização pode deixar a real maior).
 * «não sei» quando o IPTU não separa a academia: fora da capital, endereço fora do cadastro, prédio com várias unidades
 * ou imóvel enorme (mais de 6.000 m²: o shopping ou o hipermercado inteiro, como a Smart Fit do Carrefour Aricanduva).
 * O casamento é pelo ENDEREÇO (CEP + número; senão rua + número) — a posição no mapa das redes caía no lote vizinho. */
export const PORTE_GRANDE_M2 = 1401;
export const PORTE_TETO_M2 = 6000;
export const PORTE_PROXIMO_M2 = 1000;
export type Porte =
  | { nivel: "grande" | "proximo" | "menor"; area: number; texto: string }
  | { nivel: "nao_sei"; area: null; texto: string };
export function porteIptu(p: Pick<PontoConcorrente, "capital" | "iptu">): Porte {
  if (p.capital === false) return { nivel: "nao_sei", area: null, texto: "fora da capital, sem IPTU" };
  if (!p.iptu) return { nivel: "nao_sei", area: null, texto: "endereço não achado no cadastro do IPTU" };
  const a = Math.round(p.iptu.area);
  if ((p.iptu.unidades ?? 1) > 1) return { nivel: "nao_sei", area: null, texto: `prédio com ${p.iptu.unidades} unidades: os ${n(a)} m² são do prédio todo` };
  if (a > PORTE_TETO_M2) return { nivel: "nao_sei", area: null, texto: `os ${n(a)} m² são do imóvel inteiro (shopping ou hipermercado)` };
  const uso = p.iptu.uso ? ` · uso no IPTU: ${p.iptu.uso.toLowerCase()}` : "";
  const texto = `${n(a)} m² construídos no endereço${p.iptu.pav ? ` · ${p.iptu.pav} pavimento${p.iptu.pav > 1 ? "s" : ""}` : ""}${uso}`;
  return { nivel: a >= PORTE_GRANDE_M2 ? "grande" : a >= PORTE_PROXIMO_M2 ? "proximo" : "menor", area: a, texto };
}
export const ROTULO_PORTE: Record<Porte["nivel"], string> = { grande: "porte grande", proximo: "porte próximo", menor: "abaixo de 1.000 m²", nao_sei: "não sei" };
/** rede = unidade de rede; musc = academia de bairro com musculação; outra = estúdio/outras modalidades. */
export type TipoPonto = "rede" | "musc" | "outra";
export function tipoPonto(p: Pick<PontoConcorrente, "rede" | "modalidades">): TipoPonto {
  return p.rede !== "independente" ? "rede" : /muscula/i.test(p.modalidades ?? "") ? "musc" : "outra";
}
/** «Smart Fit Vila Prudente»; academia de bairro = o próprio nome. Tira o prefixo repetido da rede («PANOBIANCO ACADEMIA - VILA PRUDENTE»). */
export function nomePonto(p: Pick<PontoConcorrente, "rede" | "unidade">): string {
  if (p.rede === "independente") return p.unidade;
  const u = p.unidade.includes(" - ") ? p.unidade.split(" - ").slice(1).join(" - ") : p.unidade;
  const bonito = u === u.toUpperCase() ? u.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : u;
  return bonito.toLowerCase().startsWith(p.rede.toLowerCase()) ? bonito : `${p.rede} ${bonito}`;
}
/** Link de dentro da «fonte»: «diretório: https://…» → a url; o resto (texto) não é link. */
export function linkDaFonte(f: string | null): string | null {
  const m = f?.match(/https?:\/\/\S+/);
  return m ? m[0] : null;
}
/** Site da unidade (a coluna url guarda também de onde veio o dado: «https://… (dados: …)» ou «a + b»). */
export function siteDaUnidade(url: string | null): string | null {
  const u = url?.split(" (dados")[0].split(" + ")[0].trim();
  return u && /^https?:\/\//.test(u) ? u : null;
}
/** Busca no Google Maps pelo nome + endereço (link externo; nada do Google entra no mapa do M4). */
export function linkGoogleMaps(p: Pick<PontoConcorrente, "rede" | "unidade" | "endereco">): string {
  const q = p.rede === "independente" ? `${p.unidade}, ${p.endereco ?? ""}` : `${p.rede} ${p.endereco ?? p.unidade}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q.trim())}`;
}
/** «59 no diretório · 12 com musculação (TP1+ 3 · TP2 3 …)» */
export function textoIndependentes(i: NonNullable<Concorrencia["independentes"]>): string {
  const pl = Object.entries(i.planos).sort((a, b) => ORDEM_PLANOS.indexOf(a[0]) - ORDEM_PLANOS.indexOf(b[0])).map(([k, v]) => `${k} ${v}`).join(" · ");
  return `${i.n} no diretório · ${i.musculacao} com musculação${pl ? ` (${pl})` : ""}`;
}
const ORDEM_PLANOS = ["Starter", "Basic", "Basic+", "Silver", "Silver+", "Gold", "Gold+", "Platinum", "Platinum+", "Diamond", "Diamond+", "TP1", "TP1+", "TP2", "TP2+", "TP3", "TP3+", "TP4", "TP4+", "TP5", "TP5+", "TP6", "TP6+", "TP7", "TP Free", "TP GO"];
/** «12 aceitam (Basic 5 · Silver 3 · sem plano informado 4) · 3 não aceitam · 2 não sei» */
export function textoAgregador(a: ResumoAgregador): string {
  const pl = Object.entries(a.planos).sort((x, y) => (ORDEM_PLANOS.indexOf(x[0]) + 1 || 99) - (ORDEM_PLANOS.indexOf(y[0]) + 1 || 99)).map(([k, v]) => `${k} ${v}`).join(" · ");
  return [`${a.aceita} aceita${a.aceita === 1 ? "" : "m"}${pl ? ` (${pl})` : ""}`, a.nao_aceita ? `${a.nao_aceita} não aceita${a.nao_aceita === 1 ? "" : "m"}` : null, a.nao_sei ? `${a.nao_sei} sem informação` : null].filter(Boolean).join(" · ");
}
/** Uma unidade concorrente: «Wellhub Basic · TotalPass não aceita». */
export function rotuloAgregadores(x: Concorrencia["lista"][number]): string {
  const um = (nome: string, s: StatusAgregador, p: string | null) => (s === "aceita" ? `${nome} ${p ?? "(plano?)"}` : s === "nao_aceita" ? `sem ${nome}` : `${nome} ?`);
  return `${um("Wellhub", x.wellhub, x.wellhub_plano)} · ${um("TotalPass", x.totalpass, x.totalpass_plano)}`;
}

/** Start de uma unidade para tabela: «não vende» (a página não mostra) ≠ «—» (não sei, sem coleta) — §3. */
export function rotuloStart(l: Pick<LinhaTermometro, "start_mensal" | "start_tipo">): string {
  return l.start_tipo === "start" ? reais(l.start_mensal) : l.start_tipo === "premium" ? `premium ${reais(l.start_mensal)}` : l.start_tipo === "sem_start" ? "não vende" : "—";
}
/** Ticket da rede e de referência do ponto, em texto (tela e PDF usam o mesmo). */
export function textosTicket(t: Termometro): { faixa: [string, string] | null; ref: [string, string] | null; data: string | null } {
  return {
    faixa: t.faixa.start ? [`Ticket (Start mensal) — ${t.nStart} unidades`, `${reais(t.faixa.start[0])} a ${reais(t.faixa.start[2])} · mediana ${reais(t.faixa.start[1])}${t.nPremium ? ` · ${t.nPremium} premium à parte` : ""}`] : null,
    ref: t.ticket ? ["Ticket de referência para este ponto", `${reais(t.ticket.valor)} · ${t.ticket.base === "proximas" ? "Gaviões a até 5 km" : "regiões mais parecidas"}: ${t.ticket.unidades.join(", ")}`] : null,
    data: t.precosEm ? t.precosEm.split("-").reverse().join("/") : null,
  };
}

function perfilDoPonto(r: Estudo) {
  const altas = (r.classes?.ds ?? []).filter((c) => ["B2", "B1", "A+", "A++"].includes(c.classe)).reduce((s, c) => s + c.pct, 0);
  const ac = academiasUnicas(r).length;
  return {
    moradores: r.populacao_atual ?? 0, renda_pc: r.renda_corrigida?.renda_pc_media ?? r.censo.renda_pc_media ?? 0, pct_b2: altas,
    empregos50: r.empregos.rais.em_50mais, hab_acad: (r.populacao_atual ?? 0) / Math.max(1, ac),
  };
}

export function termometro(r: Estudo, linhas: LinhaTermometro[]): Termometro | null {
  const base = linhas.filter((l) => l.checkins != null && l.checkins > 0);
  if (!base.length) return null;
  // variáveis em escala log (moradores, empregos, concorrência) e padronizadas pelas próprias unidades
  const vars: ((p: ReturnType<typeof perfilDoPonto> | LinhaTermometro["perfil"]) => number)[] = [
    (p) => Math.log(1 + p.moradores), (p) => Math.log(1 + (p.renda_pc ?? 0)), (p) => p.pct_b2,
    (p) => Math.log(1 + p.empregos50), (p) => Math.log(1 + p.hab_acad),
  ];
  const est = vars.map((f) => {
    const xs = base.map((l) => f(l.perfil));
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1;
    return { f, m, sd };
  });
  const z = (p: ReturnType<typeof perfilDoPonto> | LinhaTermometro["perfil"]) => est.map((e) => (e.f(p) - e.m) / e.sd);
  const zp = z(perfilDoPonto(r));
  const km = (l: LinhaTermometro) => {
    const rad = Math.PI / 180;
    const a = Math.sin(((l.lat - r.parametros.lat) * rad) / 2) ** 2 + Math.cos(r.parametros.lat * rad) * Math.cos(l.lat * rad) * Math.sin(((l.lon - r.parametros.lon) * rad) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a));
  };
  const todas: ComDistancia[] = linhas.map((l) => ({
    ...l, distanciaKm: km(l),
    semelhanca: Math.max(0, Math.round(100 * (1 - Math.sqrt(z(l.perfil).reduce((s, x, i) => s + (x - zp[i]) ** 2, 0)) / 4))),
  }));
  const q = (xs: number[]): [number, number, number] => {
    const s = [...xs].sort((a, b) => a - b);
    return [s[0], s[Math.floor(s.length / 2)], s[s.length - 1]];
  };
  const comAtivos = base.filter((l) => l.ativos != null).map((l) => l.ativos as number);
  const temStart = (l: LinhaTermometro) => l.start_tipo === "start" && l.start_mensal != null;
  const starts = linhas.filter(temStart).map((l) => l.start_mensal as number);
  const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
  const proximas = todas.filter((l) => l.distanciaKm <= 5).sort((a, b) => a.distanciaKm - b.distanciaKm).slice(0, 6);
  // análogos para o ticket: mesma conta de semelhança, só quem tem Start normal (não exige check-ins)
  const analogosStart = todas.filter((l) => temStart(l) && l.distanciaKm > 0.3).sort((a, b) => b.semelhanca - a.semelhanca).slice(0, 3);
  const pertoStart = proximas.filter(temStart).slice(0, 3);
  const baseTicket = pertoStart.length ? pertoStart : analogosStart;
  // a própria unidade (mesmo endereço) não serve de comparação para si mesma
  const parecidas = todas.filter((l) => l.checkins != null && l.checkins > 0 && l.distanciaKm > 0.3).sort((a, b) => b.semelhanca - a.semelhanca).slice(0, 12);
  return {
    comparavel: r.parametros.tipo === "raio" && r.parametros.valor === 1500,
    analogos: parecidas.slice(0, 3),
    parecidas,
    proximas,
    faixa: { ativos: comAtivos.length ? q(comAtivos) : null, checkins: q(base.map((l) => l.checkins as number)), start: starts.length ? q(starts) : null },
    n: base.length, nAtivos: comAtivos.length, periodo: base[0]?.periodo ?? "",
    ticket: baseTicket.length
      ? { valor: mediana(baseTicket.map((l) => l.start_mensal as number)), base: pertoStart.length ? "proximas" : "analogos", unidades: baseTicket.map((l) => l.unidade) }
      : null,
    nStart: starts.length, nPremium: linhas.filter((l) => l.start_tipo === "premium").length,
    precosEm: linhas.map((l) => l.precos_em).filter(Boolean).sort().pop() ?? null,
  };
}

// ── Polos de fluxo: o que traz gente até a porta ───────────────────────────────────────────
// Calibrado em 27/11/2026 com os check-ins de set/2026 de 71 unidades Gaviões: SÓ transporte de massa colado acompanhou
// (terminal de ônibus ≤ 800 m r = 0,41; estação de metrô/trem ≤ 300 m r = 0,31; entradas das estações ≤ 800 m r = 0,28).
// Shopping, faculdade, hospital, hipermercado e empregos em volta ≈ 0 → aparecem como contexto, sem selo de «forte».
export const ROTULO_POLO: Record<string, string> = {
  metro: "Metrô", trem: "Trem (CPTM)", terminal_onibus: "Terminal de ônibus", shopping: "Shopping", hospital: "Hospital",
  faculdade: "Faculdade", hipermercado: "Hipermercado",
};
export type Polo = {
  tipo: string; rotulo: string; nome: string; d: number; faixa: "porta" | "caminhavel"; entradas_du: number | null; forte: boolean;
  lojas: number | null; vagas: number | null; abl_m2: number | null;
  /** Raio-x: empresas no mesmo endereço (CNPJ), academias dentro e marcas de maior capital. */
  empresas: number; academiasDentro: number; academiasNomes: string[]; marcas: string[];
};
/** Uma linha de raio-x do polo: «153 lojas · 2.000 vagas · 135 empresas · 1 academia dentro (Bioswim)». */
export function raioxTexto(p: Polo, comMarcas = true): string {
  const partes = [
    p.lojas ? `${n(p.lojas)} lojas` : null, p.vagas ? `${n(p.vagas)} vagas` : null, p.abl_m2 ? `${n(p.abl_m2)} m² de ABL` : null,
    p.empresas ? `${n(p.empresas)} empresas no endereço` : null,
    p.academiasDentro ? `${n(p.academiasDentro)} academia${p.academiasDentro > 1 ? "s" : ""} dentro (${p.academiasNomes.slice(0, 2).join(", ")})` : null,
    comMarcas && p.marcas.length ? `marcas: ${p.marcas.slice(0, 4).join(", ")}` : null,
  ].filter(Boolean);
  return partes.join(" · ");
}
export function polosDeFluxo(r: Estudo): { polos: Polo[]; fortes: number; porta: number; caminhavel: number; empregos800: number; entradas800: number } | null {
  const p = r.polos;
  if (!p) return null;
  const polos = p.lista.map((x) => ({
    tipo: x.tipo, rotulo: ROTULO_POLO[x.tipo] ?? x.tipo, nome: x.nome ?? ROTULO_POLO[x.tipo] ?? x.tipo, d: x.d, faixa: x.faixa, entradas_du: x.entradas_du,
    // o que acompanhou os check-ins da rede: estação na porta e terminal caminhável
    forte: (["metro", "trem"].includes(x.tipo) && x.d <= 300) || x.tipo === "terminal_onibus",
    lojas: x.lojas ?? null, vagas: x.vagas ?? null, abl_m2: x.abl_m2 ?? null,
    empresas: x.raiox?.empresas ?? 0, academiasDentro: x.raiox?.academias ?? 0,
    academiasNomes: x.raiox?.academias_nomes ?? [], marcas: x.raiox?.marcas ?? [],
  }));
  return {
    polos, fortes: polos.filter((x) => x.forte).length, porta: polos.filter((x) => x.faixa === "porta").length,
    caminhavel: polos.filter((x) => x.faixa === "caminhavel").length, empregos800: p.empregos_800, entradas800: p.entradas_800,
  };
}
