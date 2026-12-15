/**
 * Cadastro único de Empresas (0243) — tipos e regras puras. A tabela-mãe é `entidades_juridicas`; as categorias são
 * dado (`m4_empresa_categorias`), várias por empresa (`m4_entidade_categorias`).
 */
import { cnpjValido } from "@/lib/m4/unidades";

export type DocumentoEmpresa = "cnpj" | "exterior" | "a_cadastrar";

export interface CategoriaEmpresa {
  slug: string;
  nome: string;
  /** Campos que a categoria acrescenta à ficha. */
  campos: { k: string; rotulo: string }[];
}

export interface Empresa {
  id: string;
  nome: string;
  razaoSocial: string | null;
  cnpj: string | null;
  documento: DocumentoEmpresa;
  site: string | null;
  logo: string | null;
  cor: string | null;
  ativo: boolean;
  categorias: { slug: string; valores: Record<string, string> }[];
  /** O que aponta para esta empresa nos módulos (unidade, conexão, contraparte, marca…). */
  ligacoes: string[];
}

export interface EmpresasCadastro {
  categorias: CategoriaEmpresa[];
  empresas: Empresa[];
}

export const NOME_DOCUMENTO: Record<DocumentoEmpresa, string> = {
  cnpj: "CNPJ",
  exterior: "Empresa do exterior (sem CNPJ)",
  a_cadastrar: "CNPJ a cadastrar",
};

/** null = pode gravar. */
export function erroDaEmpresa(e: { nome: string; documento: DocumentoEmpresa; cnpj: string | null }): string | null {
  if (!e.nome.trim()) return "Dê um nome à empresa.";
  if (e.documento === "cnpj") {
    const d = (e.cnpj ?? "").replace(/\D/g, "");
    if (d.length !== 14) return "O CNPJ tem 14 dígitos.";
    if (!cnpjValido(d)) return "Este CNPJ não confere (dígitos verificadores).";
  }
  return null;
}

/** Busca sem acento e sem caixa, por nome, razão social ou CNPJ. */
export function empresaCasa(e: Pick<Empresa, "nome" | "razaoSocial" | "cnpj">, termo: string): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const t = n(termo.trim());
  if (!t) return true;
  const dig = termo.replace(/\D/g, "");
  return n(e.nome).includes(t) || n(e.razaoSocial ?? "").includes(t) || (dig.length >= 3 && (e.cnpj ?? "").includes(dig));
}
