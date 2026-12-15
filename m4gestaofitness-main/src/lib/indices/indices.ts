/**
 * T1 · Índices automáticos (D-50). Funções PURAS: ler a resposta das fontes oficiais e acumular um índice num
 * período. Nenhum número aqui dentro: os valores moram em `m4_indices` (migração 0280), cada um com a fonte.
 *
 * Fontes (o número vem delas, nunca de portal de terceiros):
 *  - IPCA e INPC: IBGE, SIDRA — tabela 1737 variável 63 (IPCA, variação mensal) e tabela 1736 variável 44 (INPC).
 *  - IGP-M e Selic: Banco Central, SGS — série 189 (IGP-M, % no mês) e 4390 (Selic acumulada no mês, % a.m.).
 *
 * 🔴 Leitura que falha não vira zero (§3 do CLAUDE.md): falha é `{ ok: false, erro }`; mês sem valor é «não sei».
 */

export type Indice = "ipca" | "inpc" | "igpm" | "selic";

export interface FonteIndice {
  indice: Indice;
  nome: string;
  fonte: string;
  /** Endereço da série (o que a pessoa abre para conferir). */
  fonteUrl: string;
  /** Endereço que a rotina chama, para um período `AAAAMM`–`AAAAMM`. */
  urlLeitura: (de: string, ate: string) => string;
  tipo: "sidra" | "sgs";
}

const sgs = (n: number) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados`;
const ddmmaaaa = (aaaamm: string, ultimoDia = false) => {
  const a = aaaamm.slice(0, 4);
  const m = aaaamm.slice(4, 6);
  const d = ultimoDia ? String(new Date(Date.UTC(+a, +m, 0)).getUTCDate()).padStart(2, "0") : "01";
  return `${d}/${m}/${a}`;
};

export const FONTES: Record<Indice, FonteIndice> = {
  ipca: {
    indice: "ipca",
    nome: "IPCA",
    fonte: "IBGE · SIDRA, tabela 1737, variável 63 (IPCA – variação mensal)",
    fonteUrl: "https://sidra.ibge.gov.br/tabela/1737",
    urlLeitura: (de, ate) => `https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63/p/${de}-${ate}`,
    tipo: "sidra",
  },
  inpc: {
    indice: "inpc",
    nome: "INPC",
    fonte: "IBGE · SIDRA, tabela 1736, variável 44 (INPC – variação mensal)",
    fonteUrl: "https://sidra.ibge.gov.br/tabela/1736",
    urlLeitura: (de, ate) => `https://apisidra.ibge.gov.br/values/t/1736/n1/all/v/44/p/${de}-${ate}`,
    tipo: "sidra",
  },
  igpm: {
    indice: "igpm",
    nome: "IGP-M",
    fonte: "Banco Central · SGS, série 189 (IGP-M – variação % no mês, FGV)",
    fonteUrl: "https://www3.bcb.gov.br/sgspub/consultarvalores/consultarValoresSeries.do?method=consultarValores&optSelecionaSerie=189",
    urlLeitura: (de, ate) => `${sgs(189)}?formato=json&dataInicial=${ddmmaaaa(de)}&dataFinal=${ddmmaaaa(ate, true)}`,
    tipo: "sgs",
  },
  selic: {
    indice: "selic",
    nome: "Selic",
    fonte: "Banco Central · SGS, série 4390 (Selic acumulada no mês, % a.m.)",
    fonteUrl: "https://www3.bcb.gov.br/sgspub/consultarvalores/consultarValoresSeries.do?method=consultarValores&optSelecionaSerie=4390",
    urlLeitura: (de, ate) => `${sgs(4390)}?formato=json&dataInicial=${ddmmaaaa(de)}&dataFinal=${ddmmaaaa(ate, true)}`,
    tipo: "sgs",
  },
};

export const INDICES: Indice[] = ["ipca", "inpc", "igpm", "selic"];

/** Um mês lido: `mes` é `AAAA-MM-01`; `valor` é a variação do mês em % (0.52 = 0,52%). */
export interface MesIndice {
  mes: string;
  valor: number;
}

export type Leitura = { ok: true; meses: MesIndice[] } | { ok: false; erro: string };

/** Número da fonte → número, ou null quando não é número («...», «-», «X», vazio). Nunca vira zero. */
export function numeroDaFonte(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/**
 * Resposta do SIDRA (JSON): a primeira linha é o cabeçalho; nas outras, `D3C` é o mês `AAAAMM` e `V` o valor.
 * Mês sem valor publicado («...») fica de fora — não é zero.
 */
export function lerSidra(corpo: unknown): Leitura {
  if (!Array.isArray(corpo)) return { ok: false, erro: "o IBGE não devolveu uma lista" };
  if (corpo.length === 0) return { ok: false, erro: "o IBGE devolveu uma lista vazia" };
  const meses: MesIndice[] = [];
  for (const linha of corpo.slice(1)) {
    const r = linha as Record<string, unknown>;
    const cod = String(r?.D3C ?? "");
    if (!/^\d{6}$/.test(cod)) continue;
    const valor = numeroDaFonte(r?.V);
    if (valor === null) continue;
    meses.push({ mes: `${cod.slice(0, 4)}-${cod.slice(4, 6)}-01`, valor });
  }
  return { ok: true, meses };
}

/** Resposta do SGS (JSON): `[{ data: "dd/mm/aaaa", valor: "0.52" }]`. */
export function lerSgs(corpo: unknown): Leitura {
  if (!Array.isArray(corpo)) return { ok: false, erro: "o Banco Central não devolveu uma lista" };
  const meses: MesIndice[] = [];
  for (const linha of corpo) {
    const r = linha as Record<string, unknown>;
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(r?.data ?? ""));
    if (!m) continue;
    const valor = numeroDaFonte(r?.valor);
    if (valor === null) continue;
    meses.push({ mes: `${m[3]}-${m[2]}-01`, valor });
  }
  return { ok: true, meses };
}

/** `AAAA-MM` (ou `AAAA-MM-DD`) → lista dos meses de `de` a `ate`, inclusive, como `AAAA-MM-01`. */
export function mesesEntre(de: string, ate: string): string[] {
  const [a0, m0] = de.split("-").map(Number);
  const [a1, m1] = ate.split("-").map(Number);
  const out: string[] = [];
  let a = a0;
  let m = m0;
  while (a < a1 || (a === a1 && m <= m1)) {
    out.push(`${a}-${String(m).padStart(2, "0")}-01`);
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
    if (out.length > 1200) break;
  }
  return out;
}

export type Acumulado =
  | { ok: true; fator: number; percentual: number; meses: number }
  | { ok: false; faltam: string[] };

/**
 * Acumula um índice mensal de `de` a `ate` (inclusive): produto de (1 + v/100). Serve ao reajuste de aluguel
 * e de contrato. Se faltar QUALQUER mês, não calcula: devolve quais faltam («não sei» ≠ zero).
 * `percentual` vem arredondado em 4 casas; o fator, inteiro.
 */
export function acumular(valores: MesIndice[], de: string, ate: string): Acumulado {
  const porMes = new Map(valores.map((v) => [v.mes.slice(0, 7), v.valor]));
  const meses = mesesEntre(de, ate);
  if (meses.length === 0) return { ok: false, faltam: [] };
  const faltam = meses.filter((m) => !porMes.has(m.slice(0, 7)));
  if (faltam.length) return { ok: false, faltam };
  const fator = meses.reduce((f, m) => f * (1 + (porMes.get(m.slice(0, 7)) as number) / 100), 1);
  return { ok: true, fator, percentual: Math.round((fator - 1) * 100 * 10000) / 10000, meses: meses.length };
}

/**
 * Os 12 meses que corrigem um contrato no mês de aniversário: do 12º mês antes até o mês anterior
 * (aniversário em mar/2026 → mar/2025 a fev/2026). É a convenção mais comum; o contrato pode dizer outra.
 */
export function janelaDoReajuste(aniversario: string): { de: string; ate: string } {
  const [a, m] = aniversario.split("-").map(Number);
  const ante = m === 1 ? { a: a - 1, m: 12 } : { a, m: m - 1 };
  return { de: `${a - 1}-${String(m).padStart(2, "0")}`, ate: `${ante.a}-${String(ante.m).padStart(2, "0")}` };
}

/** Período a pedir à fonte: de jan/2020 (carga inicial) ou dos últimos 6 meses (rotina) até o mês corrente. */
export function periodoDeLeitura(hoje: Date, cargaInicial: boolean): { de: string; ate: string } {
  const sp = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(hoje);
  const [a, m] = sp.split("-").map(Number);
  const ate = `${a}${String(m).padStart(2, "0")}`;
  if (cargaInicial) return { de: "202001", ate };
  const d = new Date(Date.UTC(a, m - 1 - 6, 1));
  return { de: `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`, ate };
}

/** Os 12 meses que terminam em `ate` (inclusive): `2026-11` → `2025-12` a `2026-11`. */
export function ultimos12(ate: string): { de: string; ate: string } {
  const [a, m] = ate.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 - 11, 1));
  return { de: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, ate: `${a}-${String(m).padStart(2, "0")}` };
}
