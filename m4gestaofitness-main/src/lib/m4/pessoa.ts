import { z } from "zod";
import { soDigitos } from "@/lib/m4/cadastro";

/**
 * Ficha da pessoa física (`m4_pessoas`, migration 0264, D-51) — a parte pura: lista de escolaridade,
 * normalizações e o validador de «Meus dados pessoais». Nome civil e CPF NÃO estão aqui: moram em
 * `entidades_juridicas` e só o RH troca. As chaves são os nomes das colunas, para o servidor gravar sem mapa.
 */

/** Mesmos valores, na mesma ordem, do CHECK `m4_pessoas.escolaridade` da 0264. */
export const ESCOLARIDADES = [
  { valor: "fundamental_incompleto", rotulo: "Fundamental incompleto" },
  { valor: "fundamental_completo", rotulo: "Fundamental completo" },
  { valor: "medio_incompleto", rotulo: "Médio incompleto" },
  { valor: "medio_completo", rotulo: "Médio completo" },
  { valor: "tecnico", rotulo: "Técnico" },
  { valor: "superior_incompleto", rotulo: "Superior incompleto" },
  { valor: "superior_completo", rotulo: "Superior completo" },
  { valor: "pos_graduacao", rotulo: "Pós-graduação" },
  { valor: "mestrado", rotulo: "Mestrado" },
  { valor: "doutorado", rotulo: "Doutorado" },
] as const;

export type Escolaridade = (typeof ESCOLARIDADES)[number]["valor"];
const VALORES_ESCOLARIDADE = ESCOLARIDADES.map((e) => e.valor) as [Escolaridade, ...Escolaridade[]];

export function rotuloEscolaridade(v: string | null | undefined): string {
  return ESCOLARIDADES.find((e) => e.valor === v)?.rotulo ?? "";
}

/** CEP: só dígitos. Devolve "" quando não sobra nada. */
export const normalizarCep = (s: string | null | undefined): string => soDigitos(s ?? "");
/** PIS/PASEP/NIT: só dígitos. */
export const normalizarPis = (s: string | null | undefined): string => soDigitos(s ?? "");
/** Telefone: só dígitos, sem o 55 do país quando vier com ele (12–13 dígitos começando por 55). */
export function normalizarTelefone(s: string | null | undefined): string {
  const d = soDigitos(s ?? "");
  return d.length >= 12 && d.startsWith("55") ? d.slice(2) : d;
}

/** Data ISO (AAAA-MM-DD) que existe no calendário. */
export function dataIsoValida(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, me - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === me - 1 && dt.getUTCDate() === d;
}

// ── validador ────────────────────────────────────────────────────────────────────

/** Texto: trim; vazio (ou ausente) vira null; máximo de caracteres. */
const vazioNull = (v: unknown) => {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return v;
  const t = v.trim();
  return t === "" ? null : t;
};
const texto = (max: number) => z.preprocess(vazioNull, z.string().max(max, `Até ${max} caracteres.`).nullable());

const data = (rotulo: string) =>
  z.preprocess(
    vazioNull,
    z
      .string()
      .refine(dataIsoValida, `${rotulo}: data inválida.`)
      .refine((s) => s >= "1900-01-01", `${rotulo}: data antes de 1900.`)
      .nullable(),
  );

const uf = (rotulo: string) =>
  z.preprocess(
    (v) => {
      const t = vazioNull(v);
      return typeof t === "string" ? t.toUpperCase() : t;
    },
    z.string().regex(/^[A-Z]{2}$/, `${rotulo}: use as 2 letras do estado (ex.: SP).`).nullable(),
  );

const digitos = (tam: number, msg: string, normalizar: (s: string) => string) =>
  z.preprocess(
    (v) => {
      const t = vazioNull(v);
      if (typeof t !== "string") return t;
      const d = normalizar(t);
      return d === "" ? null : d;
    },
    z.string().regex(new RegExp(`^[0-9]{${tam}}$`), msg).nullable(),
  );

const telefone = (rotulo: string) =>
  z.preprocess(
    (v) => {
      const t = vazioNull(v);
      if (typeof t !== "string") return t;
      const d = normalizarTelefone(t);
      return d === "" ? null : d;
    },
    z.string().regex(/^[0-9]{10,11}$/, `${rotulo}: DDD + número (10 ou 11 dígitos).`).nullable(),
  );

export const esquemaDadosPessoais = z
  .object({
    nome_social: texto(120),
    nascimento: data("Nascimento"),
    passaporte: texto(20),
    pais: texto(60),
    rg_numero: texto(20),
    rg_orgao: texto(20),
    rg_uf: uf("UF do RG"),
    rg_emissao: data("Emissão do RG"),
    pis: digitos(11, "PIS: são 11 dígitos.", normalizarPis),
    ctps_numero: texto(20),
    ctps_serie: texto(10),
    escolaridade: z.preprocess(vazioNull, z.enum(VALORES_ESCOLARIDADE, { errorMap: () => ({ message: "Escolaridade fora da lista." }) }).nullable()),
    celular: telefone("Celular"),
    email: z.preprocess(vazioNull, z.string().max(254).email("E-mail inválido.").nullable()),
    cep: digitos(8, "CEP: são 8 dígitos.", normalizarCep),
    logradouro: texto(200),
    numero: texto(20),
    complemento: texto(80),
    bairro: texto(80),
    cidade: texto(80),
    uf: uf("UF do endereço"),
    emergencia_nome: texto(120),
    emergencia_parentesco: texto(40),
    emergencia_telefone: telefone("Telefone de emergência"),
  })
  .strict();

export type DadosPessoais = z.infer<typeof esquemaDadosPessoais>;
export type CampoPessoa = keyof DadosPessoais;
export const CAMPOS_PESSOA = Object.keys(esquemaDadosPessoais.shape) as CampoPessoa[];

/** Ficha vazia (tudo null) — o estado de quem ainda não preencheu nada. */
export function dadosVazios(): DadosPessoais {
  return Object.fromEntries(CAMPOS_PESSOA.map((c) => [c, null])) as DadosPessoais;
}

/**
 * Valida e normaliza o que a tela mandou. `ok:false` traz a primeira mensagem por campo.
 * Nascimento no futuro é recusado (a data é comparada com `hoje`, AAAA-MM-DD, para o teste fixar o dia).
 */
export function validarDadosPessoais(
  entrada: unknown,
  hoje: string = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }),
): { ok: true; dados: DadosPessoais } | { ok: false; erros: Partial<Record<string, string>>; mensagem: string } {
  const r = esquemaDadosPessoais
    .superRefine((d, ctx) => {
      if (d.nascimento && d.nascimento > hoje) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["nascimento"], message: "Nascimento: data no futuro." });
      if (d.rg_emissao && d.rg_emissao > hoje) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["rg_emissao"], message: "Emissão do RG: data no futuro." });
    })
    .safeParse(entrada);
  if (r.success) return { ok: true, dados: r.data };
  const erros: Partial<Record<string, string>> = {};
  for (const i of r.error.issues) {
    const k = String(i.path[0] ?? "_");
    if (!erros[k]) erros[k] = i.message;
  }
  return { ok: false, erros, mensagem: r.error.issues[0]?.message ?? "Dados inválidos." };
}

/** Compara nomes sem acento, caixa nem espaço repetido — para conferir o nome civil de um CPF já cadastrado. */
export function nomesConferem(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (s: string | null | undefined) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  const x = n(a);
  return x !== "" && x === n(b);
}
