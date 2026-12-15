/**
 * Preenchimento do imóvel pelo M4 Acordo (Gustavo 10/12/2026, decisão A): o que o Acordo LEU de um documento
 * ligado ao imóvel preenche SÓ campo vazio da ficha, marcado «lido, a conferir»; quando o advogado confere no
 * Acordo, o selo vira «conferido». Campo que já tem valor nunca é trocado: se o documento diz outra coisa, vira
 * apontamento. Módulo puro — o servidor junta os dados e grava.
 *
 * Os campos do Acordo são texto livre. Cada leitor abaixo só devolve valor quando a forma é inequívoca; na dúvida
 * devolve null e o campo fica como está (não preencher é melhor que preencher errado).
 */
import { formatarSqlIptu } from "./imoveis";

export interface CampoDoAcordo {
  contratoId: string;
  perfil: string;
  campo: string;
  valor: string | null;
  conferido: boolean;
  /** Ano do IPTU, quando o documento é um carnê. */
  exercicio: number | null;
}

export interface Proposta {
  valor: string | number;
  fonte: "lido" | "conferido";
  contratoId: string;
  documento: string;
  perfil: string;
}

const PEQUENAS = new Set(["de", "da", "do", "das", "dos", "e"]);
const ABREV: Record<string, string> = { AV: "Av.", R: "R.", AL: "Al.", PCA: "Pça.", PC: "Pça.", EST: "Est.", ROD: "Rod.", TV: "Tv." };

/** «AV RIO DAS PEDRAS» → «Av. Rio das Pedras». Texto que não está todo em maiúsculas passa como está. */
export function suavizar(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase()) return t;
  return t
    .split(" ")
    .map((w, i) => {
      const lim = w.replace(/\.$/, "");
      if (i === 0 && ABREV[lim]) return ABREV[lim];
      const lw = w.toLowerCase();
      if (i > 0 && PEQUENAS.has(lw)) return lw;
      return lw.charAt(0).toUpperCase() + lw.slice(1);
    })
    .join(" ");
}

/** Para comparar: sem acento, sem pontuação, minúsculas, abreviação de logradouro expandida. */
export function normalizar(s: string | number | null | undefined): string {
  if (s == null) return "";
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(av|avenida)\b/g, "avenida")
    .replace(/\b(r|rua)\b/g, "rua")
    .replace(/\s+/g, " ")
    .trim();
}

export interface EnderecoLido {
  logradouro: string | null;
  numero: string | null;
  bairro: string | null;
  cep: string | null;
  cidade: string | null;
  uf: string | null;
}

/** Lê os 4 formatos medidos em 10/12 (contrato de locação e carnê de IPTU). */
export function lerEndereco(texto: string, municipioSP = false): EnderecoLido {
  let s = texto.trim();
  const mc = s.match(/\b(\d{5})-?(\d{3})\b/);
  const cep = mc ? mc[1] + mc[2] : null;
  s = s.replace(/[\s,-]*cep\.?\s*\d{5}-?\d{3}/i, "").replace(/\b\d{5}-\d{3}\b/, "");
  const sp = /s[ãa]o\s+paulo/i.test(s) || municipioSP;
  const m = s.match(/^(.+?),\s*(?:n\.?\s*[º°o]?\.?\s*)?(\d+[a-zA-Z]?)\b(.*)$/);
  if (!m) return { logradouro: null, numero: null, bairro: null, cep, cidade: sp ? "São Paulo" : null, uf: sp ? "SP" : null };
  const partes = m[3]
    .split(/\s*[-,]\s*|\s{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !/^s[ãa]o\s+paulo\b/i.test(p) && !/^sp$/i.test(p));
  const bairro = partes[0] && !/\d/.test(partes[0]) ? suavizar(partes[0]) : null;
  return { logradouro: suavizar(m[1]), numero: m[2], bairro, cep, cidade: sp ? "São Paulo" : null, uf: sp ? "SP" : null };
}

/** «matrícula de nº. 209.852 …» → «Matrícula 209.852»; «Transcrição n.º 73.237 …» → «Transcrição 73.237». */
export function lerMatricula(texto: string): string | null {
  const m = texto.match(/\b(matr[íi]cula|transcri[çc][ãa]o)\b[^\d]{0,12}?([\d][\d.]*\d|\d)/i);
  if (!m) return null;
  const tipo = /^matr/i.test(m[1]) ? "Matrícula" : "Transcrição";
  return `${tipo} ${m[2]}`;
}

/** «… do 9º Registro de Imóveis …» → «9º Registro de Imóveis». Sem o ordinal escrito (ex.: «98 Cartório»), null. */
export function lerCartorio(texto: string): string | null {
  const m = texto.match(/\b(\d{1,2})\s*[º°ª]\s*(?:oficial\s+de\s+|cart[óo]rio\s+de\s+)?registro\s+de\s+im[óo]veis/i);
  return m ? `${Number(m[1])}º Registro de Imóveis` : null;
}

const DOC_PESSOA = /\b(cpf|cnpj|rg)\b.*$/i;

/** O nome de quem aluga: até a primeira vírgula/parêntese; nunca CPF, RG ou CNPJ (ficam fora da ficha). */
export function lerProprietario(texto: string): string | null {
  const t = texto.split(/[,(;]| - /)[0].replace(DOC_PESSOA, "").replace(/[\d./-]{11,}/g, "").trim();
  return t.length >= 3 ? suavizar(t) : null;
}

/** «2.072» → 2072; «1.607,50» → 1607.5. */
export function lerArea(texto: string): number | null {
  const t = texto.replace(/m²|m2/gi, "").trim();
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return n > 0 ? n : null;
}

export function lerSql(texto: string): string | null {
  const d = texto.replace(/\D/g, "");
  return d.length === 11 ? formatarSqlIptu(d) : null;
}

const documentoDe = (c: CampoDoAcordo) => (c.perfil === "iptu" ? `IPTU ${c.exercicio ?? ""}`.trim() : c.perfil === "locacao" ? "contrato de locação" : "documento do Acordo");

/** Coluna do imóvel ← (perfil, campo do Acordo, leitor). A ordem é a preferência entre documentos. */
const MAPA: Array<{ perfil: string; campo: string; ler: (v: string, c: CampoDoAcordo) => Partial<Record<string, string | number | null>> }> = [
  { perfil: "locacao", campo: "locador", ler: (v) => ({ proprietario: lerProprietario(v) }) },
  { perfil: "locacao", campo: "imovel_matricula", ler: (v) => ({ matricula: lerMatricula(v), cartorio: lerCartorio(v) }) },
  { perfil: "locacao", campo: "imovel_endereco", ler: (v) => ({ ...lerEndereco(v) }) },
  { perfil: "iptu", campo: "endereco_imovel", ler: (v) => ({ ...lerEndereco(v, true) }) },
  { perfil: "iptu", campo: "cadastro_imovel", ler: (v) => ({ iptu_sql: lerSql(v) }) },
  { perfil: "iptu", campo: "area_construida", ler: (v) => ({ area_construida_m2: lerArea(v) }) },
  { perfil: "iptu", campo: "area_terreno", ler: (v) => ({ area_terreno_m2: lerArea(v) }) },
];

/**
 * O melhor valor de cada coluna entre os documentos do imóvel: conferido vence lido; depois a ordem do MAPA
 * (contrato de locação antes do carnê para endereço); entre carnês, o exercício mais novo.
 */
export function propostasDoAcordo(campos: CampoDoAcordo[]): Record<string, Proposta> {
  const out: Record<string, Proposta & { rank: number }> = {};
  MAPA.forEach((regra, ordem) => {
    for (const c of campos) {
      if (c.perfil !== regra.perfil || c.campo !== regra.campo || !c.valor?.trim()) continue;
      const lido = regra.ler(c.valor, c);
      for (const [col, valor] of Object.entries(lido)) {
        if (valor == null || valor === "") continue;
        const rank = (c.conferido ? 0 : 1000) + ordem * 10 - (c.exercicio ? c.exercicio / 10000 : 0);
        const atual = out[col];
        if (atual && atual.rank <= rank) continue;
        out[col] = { valor, fonte: c.conferido ? "conferido" : "lido", contratoId: c.contratoId, documento: documentoDe(c), perfil: c.perfil, rank };
      }
    }
  });
  const r: Record<string, Proposta> = {};
  for (const [k, { rank: _r, ...p }] of Object.entries(out)) r[k] = p;
  return r;
}

/** Colunas em que valor diferente vira apontamento. Logradouro não: «Av.» × «Avenida» × abreviações dariam alarme falso. */
export const COMPARAVEIS = new Set(["proprietario", "matricula", "cartorio", "iptu_sql", "area_construida_m2", "area_terreno_m2", "numero", "bairro", "cep"]);

export function iguais(col: string, a: string | number | null, b: string | number | null): boolean {
  if (a == null || b == null) return a == b;
  if (col === "cep" || col === "iptu_sql" || col === "matricula") return String(a).replace(/\D/g, "") === String(b).replace(/\D/g, "");
  if (col.endsWith("_m2")) return Math.abs(Number(a) - Number(b)) < 0.5;
  return normalizar(a) === normalizar(b);
}

export interface OrigemGravada {
  fonte: "lido" | "conferido" | "digitado";
  contrato_id?: string;
  documento?: string;
}

export interface Sincronia {
  /** Coluna vazia que recebe o valor do documento. */
  preencher: Record<string, { valor: string | number; origem: OrigemGravada }>;
  /** Coluna que já tinha o valor do documento: só a origem muda (ex.: lido → conferido). */
  origem: Record<string, OrigemGravada>;
  /** Valor da ficha diferente do documento. */
  divergencias: Array<{ coluna: string; ficha: string | number; documento: string | number; proposta: Proposta }>;
}

const vazio = (v: unknown) => v == null || (typeof v === "string" && v.trim() === "");

export function decidirSincronia(atual: Record<string, string | number | null>, origens: Record<string, OrigemGravada>, propostas: Record<string, Proposta>): Sincronia {
  const s: Sincronia = { preencher: {}, origem: {}, divergencias: [] };
  for (const [col, p] of Object.entries(propostas)) {
    const origem: OrigemGravada = { fonte: p.fonte, contrato_id: p.contratoId, documento: p.documento };
    const v = atual[col];
    if (vazio(v)) {
      s.preencher[col] = { valor: p.valor, origem };
      continue;
    }
    if (iguais(col, v as string | number, p.valor)) {
      const o = origens[col];
      // Mesmo valor: a ficha ganha o selo do documento (ou sobe de «lido» para «conferido»).
      if (!o || o.fonte === "digitado" || (o.fonte === "lido" && p.fonte === "conferido")) s.origem[col] = origem;
      continue;
    }
    if (COMPARAVEIS.has(col)) s.divergencias.push({ coluna: col, ficha: v as string | number, documento: p.valor, proposta: p });
  }
  return s;
}
