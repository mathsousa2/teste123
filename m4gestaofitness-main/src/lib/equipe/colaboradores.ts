/**
 * M4 Equipe › Colaboradores: uma linha por VÍNCULO (D-58: CLT, hora/aula e PJ no mesmo cadastro), com ou sem login.
 * Avisos: documento obrigatório faltando e documento com validade (ASO, CREF) vencido ou vencendo em 30 dias.
 * Aqui só o que é puro (tipos, avisos e filtros); a leitura está em `colaboradores.functions.ts`.
 */
import { nomeDoDocumento } from "@/lib/equipe/admissao";

export type Situacao = "rascunho" | "aguardando_documentos" | "ativo" | "desligado";
export const NOME_SITUACAO: Record<Situacao, string> = {
  rascunho: "Rascunho",
  aguardando_documentos: "Aguardando documentos",
  ativo: "Ativo",
  desligado: "Desligado",
};

export type DocEntregue = { tipo: string; validade: string | null };

export type Colaborador = {
  vinculoId: string;
  nome: string;
  matricula: number | null;
  cargo: string | null;
  unidade: string | null;
  unidadeId: string | null;
  tipoVinculo: string | null;
  situacao: Situacao;
  desde: string | null;
  temLogin: boolean;
  avisos: string[];
  vencendo: boolean;
  faltando: boolean;
};

export type DadosColaboradores = {
  clientes: { id: string; nome: string }[];
  empresaId: string | null;
  unidades: { id: string; nome: string }[];
  colaboradores: Colaborador[];
  podeAdmitir: boolean;
};

const DIA = 86_400_000;

/** Avisos de um vínculo: o que falta (regra única do banco, `m4_pendencias_do_vinculo`, D-87) e o que venceu ou vence em até 30 dias. */
export function avisosDoVinculo(
  faltam: string[],
  docs: DocEntregue[],
  hoje: string,
): { avisos: string[]; faltando: boolean; vencendo: boolean } {
  const avisos: string[] = [];
  for (const t of faltam) avisos.push(`Falta ${nomeDoDocumento(t)}`);
  let vencendo = false;
  const h = Date.parse(hoje);
  // Por tipo, vale o documento de validade mais longa.
  const maior = new Map<string, string>();
  for (const d of docs) if (d.validade && (!maior.has(d.tipo) || d.validade > maior.get(d.tipo)!)) maior.set(d.tipo, d.validade);
  for (const [tipo, val] of maior) {
    const dias = Math.round((Date.parse(val) - h) / DIA);
    if (dias < 0) { avisos.push(`${nomeDoDocumento(tipo)} vencido`); vencendo = true; }
    else if (dias <= 30) { avisos.push(`${nomeDoDocumento(tipo)} vence em ${dias} ${dias === 1 ? "dia" : "dias"}`); vencendo = true; }
  }
  return { avisos, faltando: faltam.length > 0, vencendo };
}

export type Filtro = "todos" | "ativos" | "aguardando" | "vencendo" | "sem_login" | "desligados";

export function filtrar(lista: Colaborador[], filtro: Filtro, unidadeId: string, busca: string): Colaborador[] {
  const b = busca.trim().toLocaleLowerCase("pt-BR");
  return lista.filter((c) => {
    if (unidadeId && c.unidadeId !== unidadeId) return false;
    if (filtro === "ativos" && c.situacao !== "ativo") return false;
    if (filtro === "aguardando" && c.situacao !== "aguardando_documentos") return false;
    if (filtro === "vencendo" && !c.vencendo) return false;
    if (filtro === "sem_login" && (c.temLogin || c.situacao === "desligado")) return false;
    if (filtro === "desligados" ? c.situacao !== "desligado" : filtro !== "todos" && c.situacao === "desligado") return false;
    if (filtro === "todos" && c.situacao === "desligado") return false;
    if (b && ![c.nome, c.cargo, c.unidade, c.matricula?.toString()].some((x) => x?.toLocaleLowerCase("pt-BR").includes(b))) return false;
    return true;
  });
}

export function contadores(lista: Colaborador[]) {
  const vivos = lista.filter((c) => c.situacao !== "desligado");
  return {
    ativos: vivos.filter((c) => c.situacao === "ativo").length,
    aguardando: vivos.filter((c) => c.situacao === "aguardando_documentos").length,
    vencendo: vivos.filter((c) => c.vencendo).length,
    semLogin: vivos.filter((c) => !c.temLogin).length,
  };
}
