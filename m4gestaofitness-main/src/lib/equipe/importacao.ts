/**
 * M4 Equipe › Importar planilha (D-92): a relação de empregados da contabilidade vira «Cadastrar quem já trabalha»
 * em lote. Regras puras aqui (ler o CSV, achar as colunas pelo nome, interpretar cada linha, casar unidade e cargo);
 * a gravação é o mesmo `m4_admitir` (origem «cadastro_existente»), uma linha por vez. Nada é inventado: o que a
 * planilha não traz fica como pendência na ficha.
 */
import type { TipoVinculo } from "@/lib/equipe/admissao";

export const normalizar = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

/** Lê CSV com «;» ou «,» e aspas. Devolve as linhas como listas de texto. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "", linha: string[] = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas;
}

/** Colunas que a importação usa e os nomes aceitos no cabeçalho (comparados sem acento e sem caixa). */
export const COLUNAS = {
  cnpj: ["CNPJ", "CNPJ DO EMPREGADOR", "CNPJ EMPRESA"],
  matricula: ["MATRICULA", "MATRÍCULA", "CODIGO", "CODIGO DO EMPREGADO"],
  nome: ["NOME", "NOME DO EMPREGADO", "FUNCIONARIO"],
  situacao: ["SITUACAO", "STATUS"],
  cpf: ["CPF"],
  admissao: ["ADMISSAO", "DATA DE ADMISSAO"],
  vinculo: ["VINCULO", "TIPO DE VINCULO", "CATEGORIA"],
  cargo: ["CARGO", "FUNCAO"],
  horasMes: ["HORAS/MES", "HORAS MES", "HORAS"],
  salario: ["SALARIO BASE", "SALARIO"],
} as const;
export type Coluna = keyof typeof COLUNAS;
const OBRIGATORIAS: Coluna[] = ["cnpj", "matricula", "nome", "cpf", "admissao", "cargo", "salario"];

export function mapearColunas(cab: string[]): { indice: Partial<Record<Coluna, number>>; faltam: Coluna[] } {
  const n = cab.map(normalizar);
  const indice: Partial<Record<Coluna, number>> = {};
  for (const k of Object.keys(COLUNAS) as Coluna[]) {
    const i = n.findIndex((h) => (COLUNAS[k] as readonly string[]).map(normalizar).includes(h));
    if (i >= 0) indice[k] = i;
  }
  return { indice, faltam: OBRIGATORIAS.filter((k) => indice[k] === undefined) };
}

const numeroBr = (s: string): number | null => {
  const m = s.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const v = Number(m);
  return m && Number.isFinite(v) ? v : null;
};

export type LinhaLida = {
  linha: number;
  nome: string;
  cpf: string;
  cnpj: string;
  matricula: number | null;
  desde: string | null;
  tipoVinculo: TipoVinculo | null;
  cargo: string;
  salario: number | null;
  valorHora: number | null;
  cargaSemanalMin: number | null;
  /** Por que a linha fica de fora (null = entra). */
  fora: string | null;
};

const VINCULOS: [RegExp, TipoVinculo][] = [
  [/^(CELETISTA|CLT|EMPREGADO)/, "clt"], [/^ESTAGI/, "estagio"], [/APRENDIZ/, "jovem_aprendiz"],
  [/^AUTONOMO/, "autonomo"], [/^MEI$/, "mei"], [/^(PJ|PESSOA JURIDICA)/, "pj"],
];

export function interpretarLinha(linha: number, r: string[], ix: Partial<Record<Coluna, number>>): LinhaLida {
  const v = (k: Coluna) => (ix[k] === undefined ? "" : (r[ix[k]!] ?? "").trim());
  const cpf = v("cpf").replace(/\D/g, "");
  const matTxt = v("matricula").replace(/\D/g, "");
  const dt = v("admissao").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const sit = normalizar(v("situacao"));
  const vin = normalizar(v("vinculo") || "CELETISTA");
  const sal = v("salario");
  const valor = numeroBr(sal.split("/")[0] ?? "");
  const porHora = /\/\s*HORA|HORISTA/.test(normalizar(sal));
  const horas = numeroBr(v("horasMes"));
  let fora: string | null = null;
  if (/^(DEMITID|DESLIGAD|RESCI)/.test(sit)) fora = "Desligado na planilha";
  else if (!matTxt) fora = "Ainda sem matrícula na folha: cadastre quando o contador der o número";
  else if (cpf.length !== 11) fora = "CPF inválido";
  else if (!dt) fora = "Data de admissão inválida";
  else if (valor === null) fora = "Sem salário na planilha";
  return {
    linha, nome: v("nome"), cpf, cnpj: v("cnpj").replace(/\D/g, ""),
    matricula: matTxt ? Number(matTxt) : null,
    desde: dt ? `${dt[3]}-${dt[2]}-${dt[1]}` : null,
    tipoVinculo: VINCULOS.find(([re]) => re.test(vin))?.[1] ?? null,
    cargo: v("cargo"),
    salario: porHora ? null : valor,
    valorHora: porHora ? valor : null,
    // Horas por mês ÷ 5 = horas por semana (220 h/mês = 44 h/semana, o divisor da CLT).
    cargaSemanalMin: horas ? Math.round((horas / 5) * 60) : null,
    fora,
  };
}

/** Casa o cargo da planilha com um cargo do cliente pelo nome; «… PLENO/JÚNIOR/SÊNIOR/I/II/III» cai no cargo base. */
export function casarCargo<T extends { nome: string }>(texto: string, cargos: T[]): T | null {
  const alvo = normalizar(texto);
  const igual = (x: string) => cargos.find((c) => normalizar(c.nome) === x) ?? null;
  return igual(alvo) ?? igual(alvo.replace(/\s+(PLENO|JUNIOR|SENIOR|I{1,3})$/, "")) ?? null;
}

/** Casa a empresa da planilha com a unidade pelo CNPJ inteiro; se não houver, pela raiz (8 dígitos) quando só uma unidade tiver essa raiz. */
export function casarUnidade<T extends { cnpj: string | null }>(cnpj: string, unidades: T[]): T | null {
  const c = cnpj.replace(/\D/g, "");
  if (c.length !== 14) return null;
  const exata = unidades.find((u) => (u.cnpj ?? "").replace(/\D/g, "") === c);
  if (exata) return exata;
  const raiz = unidades.filter((u) => (u.cnpj ?? "").replace(/\D/g, "").slice(0, 8) === c.slice(0, 8));
  return raiz.length === 1 ? raiz[0] : null;
}
