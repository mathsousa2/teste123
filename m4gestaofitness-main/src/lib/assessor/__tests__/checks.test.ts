// Arame: as listas dos CHECKs do banco batem com as do código.
//
// Em 08/10/2026 o CHECK de `assessor_pendencias.acao` estava parado na 0063
// enquanto o código ganhava 'recados' e 'reuniao_externa': as duas propostas
// falhariam ao gravar, e nenhum teste via — o banco falso não tem CHECK. O
// `Record<…, true>` obriga o `tsc` a reclamar se o código ganhar um valor sem
// ele estar aqui; o teste compara com a ÚLTIMA migration que define o CHECK.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { TipoAviso } from "../rotinas";
import { MODOS, ORDEM_PERMISSOES } from "../permissoes";
import type { Proposta } from "../tipos";

const PASTA = join(process.cwd(), "drizzle/migrations");

/** Os valores do CHECK na última migration que o (re)cria com `add constraint`. */
function ultimaLista(constraint: string, coluna: string): string[] {
  const re = new RegExp(`add constraint ${constraint}\\s+check \\(${coluna} in \\(([^)]*)\\)\\)`, "i");
  let lista: string[] | null = null;
  for (const arquivo of readdirSync(PASTA).filter((f) => f.endsWith(".sql")).sort()) {
    const m = re.exec(readFileSync(join(PASTA, arquivo), "utf8"));
    if (m) lista = m[1].split(",").map((v) => v.trim().replace(/^'|'$/g, ""));
  }
  if (!lista) throw new Error(`nenhuma migration cria ${constraint}`);
  return lista.sort();
}

const ACOES: Record<Proposta["acao"], true> = {
  criar: true,
  remarcar: true,
  cancelar: true,
  recado: true,
  recados: true,
  reuniao_externa: true,
  conciliar: true,
  email: true,
  tarefa_google: true,
  planilha: true,
  iphone_evento: true,
  iphone_lembrete: true,
};

const TIPOS_DE_AVISO: Record<TipoAviso, true> = {
  lembrete: true,
  resumo_dia: true,
  resumo_noite: true,
  resumo_semana: true,
  tarefa: true,
  recado: true,
  notas: true,
  convite: true,
  externo: true,
  conciliacao: true,
  gastos_mes: true,
};

describe("os CHECKs do banco aceitam o que o código grava", () => {
  it("toda ação de proposta cabe em assessor_pendencias.acao", () => {
    expect(ultimaLista("assessor_pendencias_acao_check", "acao")).toEqual(Object.keys(ACOES).sort());
  });

  it("toda chave e todo modo de permissão cabem em assessor_permissoes", () => {
    expect(ultimaLista("assessor_permissoes_chave_check", "chave")).toEqual([...ORDEM_PERMISSOES].sort());
    expect(ultimaLista("assessor_permissoes_modo_check", "modo")).toEqual([...MODOS].sort());
  });

  it("todo tipo de aviso cabe em assessor_avisos.tipo", () => {
    expect(ultimaLista("assessor_avisos_tipo_check", "tipo")).toEqual(Object.keys(TIPOS_DE_AVISO).sort());
  });
});
