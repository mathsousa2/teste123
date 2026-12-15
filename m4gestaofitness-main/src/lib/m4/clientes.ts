/**
 * Clientes da plataforma (D-38): o cliente é um TITULAR (pessoa física ou empresa) mais as academias dele; o nome do
 * grupo é só um apelido opcional. O que é puro (sem rede, sem banco), para a tela e o servidor.
 */
import { cpfValido, soDigitos } from "@/lib/m4/cadastro";
import { cnpjValido } from "@/lib/m4/unidades";

export type TipoTitular = "pf" | "pj";

/** Tamanho máximo do id do cliente (`m4_empresas.id`, só [a-z0-9_]). */
export const ID_CLIENTE_MAX = 40;

/** O id-base do cliente: sem acento, minúsculo, só [a-z0-9_], separadores viram «_», no máximo 40. */
export function slugDoCliente(texto: string): string {
  const s = String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, ID_CLIENTE_MAX)
    .replace(/_+$/g, "");
  return s || "cliente";
}

/** Os candidatos em ordem: base, base_2, base_3… (cortando a base para caber nos 40 com o sufixo). */
export function candidatosDeId(base: string, quantos = 50): string[] {
  const out: string[] = [];
  for (let i = 1; i <= quantos; i++) {
    if (i === 1) {
      out.push(base.slice(0, ID_CLIENTE_MAX));
      continue;
    }
    const suf = `_${i}`;
    const corpo = base.slice(0, ID_CLIENTE_MAX - suf.length).replace(/_+$/g, "") || "cliente";
    out.push(corpo + suf);
  }
  return out;
}

/** O primeiro candidato que não está ocupado (nem cliente nem marca), ou null se todos estão. */
export function primeiroIdLivre(base: string, ocupados: Iterable<string>, quantos = 50): string | null {
  const usados = new Set(ocupados);
  return candidatosDeId(base, quantos).find((c) => !usados.has(c)) ?? null;
}

/** Documento do titular: só dígitos, e válido para o tipo (CPF 11 / CNPJ 14). Devolve o erro ou null. */
export function erroDoDocumento(tipo: TipoTitular, documento: string): string | null {
  const d = soDigitos(documento);
  if (tipo === "pf") {
    if (d.length !== 11) return "O CPF tem 11 dígitos.";
    if (!cpfValido(d)) return "CPF inválido.";
    return null;
  }
  if (d.length !== 14) return "O CNPJ tem 14 dígitos.";
  if (!cnpjValido(d)) return "CNPJ inválido.";
  return null;
}

/** CPF mascarado para lista: ***.456.789-** (mostra só o miolo). Fora de 11 dígitos, nada. */
export function mascararCpf(cpf: string | null | undefined): string {
  const d = soDigitos(cpf ?? "");
  if (d.length !== 11) return "";
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

export interface ClienteLinha {
  id: string;
  nome: string;
  titular: { nome: string; tipo: TipoTitular | null; documento: string } | null;
  academias: number;
}

export interface DadosClientes {
  clientes: ClienteLinha[];
  /** Administra a plataforma: vê o botão «Novo cliente». */
  podeCriar: boolean;
}
