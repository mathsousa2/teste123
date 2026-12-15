// Sugestões contextuais do Orion.
//
// Antes eram uma constante escrita à mão (`ORION.sugestoes`) — e sugeriam
// perguntas sem resposta ("faturamento de agosto" num mês sem lançamento) ou
// falavam "da unidade" no consolidado da rede.
//
// Aqui elas são MONTADAS a partir do estado real: mês mais recente COM
// lançamento naquele escopo, existência de contrato ativo e papel do usuário.
// Sem chamada ao modelo — é consulta ao banco mais montagem de texto.
import { MONTHS_FULL } from "../schema";
import type { Sb } from "../extras.server";
import { podeUsarFerramenta, unidadeTravada, type PapelIA } from "./tools";

export interface SugestoesContexto {
  sugestoes: string[];
  /** preenchido só quando não há material nenhum para sugerir */
  mensagem: string | null;
}

export const SEM_MATERIAL =
  "Ainda não há lançamentos nem contratos cadastrados nesse escopo. Assim que houver, eu consigo responder sobre resultado, despesas e dívida.";

/** Papel do usuário no Finance (o mesmo critério do assistente). */
export async function papelDoUsuario(sb: Sb, userId: string): Promise<PapelIA> {
  const { data } = await sb.from("user_roles").select("role").eq("user_id", userId);
  const lista = (data ?? []).map((r) => String(r.role));
  if (lista.includes("admin")) return "admin";
  if (lista.includes("manager")) return "manager";
  if (lista.includes("socio_investidor")) return "socio_investidor";
  if (lista.includes("viewer")) return "viewer";
  return null;
}

const mesNome = (m0: number) => (MONTHS_FULL[m0] ?? "?").toLowerCase();

export async function montarSugestoes(
  sb: Sb,
  ctx: { userId: string; unitId: string | null; unitNome?: string | null; year: number; papel: PapelIA },
): Promise<SugestoesContexto> {
  if (!ctx.papel) return { sugestoes: [], mensagem: SEM_MATERIAL };

  // Escopo: papéis travados leem sempre a própria unidade.
  let unitId = ctx.unitId;
  let unitNome = ctx.unitNome ?? null;
  if (unidadeTravada(ctx.papel) && !unitId) {
    const { data } = await sb.from("user_units").select("unit_id").eq("user_id", ctx.userId).limit(1);
    unitId = (data ?? [])[0]?.unit_id ?? null;
    unitNome = null;
  }
  if (unitId && !unitNome) {
    const { data } = await sb.from("units").select("name").eq("id", unitId).limit(1);
    unitNome = (data ?? [])[0]?.name ?? null;
  }
  const escopoNome = unitId ? (unitNome ?? "unidade") : "rede";
  const noEscopo = unitId ? `na ${escopoNome}` : "na rede";
  const doEscopo = unitId ? `da ${escopoNome}` : "da rede";

  /* ---------------------- mês mais recente COM lançamento ---------------------- */
  let qe = sb.from("monthly_entries").select("year, month, value");
  if (unitId) qe = qe.eq("unit_id", unitId);
  const { data: entradas } = await qe;
  const comDados = new Set<number>();
  for (const r of entradas ?? []) {
    if (Number(r.value) === 0) continue;
    comDados.add(Number(r.year) * 12 + Number(r.month));
  }
  const ordenados = [...comDados].sort((a, b) => b - a);
  const topo = ordenados[0] ?? null;
  const anterior = ordenados[1] ?? null;
  const rotulo = (t: number) => `${mesNome(((t % 12) + 12) % 12)} de ${Math.floor(t / 12)}`;

  /* ----------------------------- contrato ativo ----------------------------- */
  let qf = sb.from("financiamentos").select("id").eq("status", "ativo").limit(1);
  if (unitId) qf = qf.eq("unit_id", unitId);
  const { data: contratos } = await qf;
  const temContrato = (contratos ?? []).length > 0;

  /* -------------------------------- montagem -------------------------------- */
  const cand: { q: string; tool: string }[] = [];

  if (topo !== null) {
    cand.push({ q: `como ficou o resultado de ${rotulo(topo)} ${noEscopo}?`, tool: "resumoDoMes" });
    if (anterior !== null) {
      cand.push({ q: `o que mudou de ${rotulo(anterior)} para ${rotulo(topo)}?`, tool: "maioresVariacoes" });
    }
    cand.push({ q: `quais foram as maiores despesas de ${rotulo(topo)} ${noEscopo}?`, tool: "maioresDespesas" });
  }
  if (temContrato) {
    cand.push({ q: `quanto a ${escopoNome} deve hoje?`, tool: "posicaoDivida" });
    cand.push({ q: "quando as dívidas acabam se eu amortizar R$ 80 mil por mês?", tool: "simularAmortizacao" });
  }
  if (topo !== null) {
    cand.push({ q: `o que ainda falta lançar ${noEscopo} em ${ctx.year}?`, tool: "completudeDoMes" });
    cand.push({ q: `quanto foi a folha ${doEscopo} em ${rotulo(topo)}?`, tool: "linhaDoMes" });
  }

  const sugestoes = cand
    .filter((c) => podeUsarFerramenta(ctx.papel, c.tool))
    .map((c) => c.q)
    .slice(0, 3);

  return { sugestoes, mensagem: sugestoes.length ? null : SEM_MATERIAL };
}
