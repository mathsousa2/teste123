// Regras puras da tela de conferência do lançamento do EVO.
// Sem React, sem banco: só as decisões que precisam estar certas.

export type LinhaEvo = "vendas" | "gympass" | "totalpass" | "taxas" | "inadimplencia";

/**
 * Linhas que o EVO realmente alimenta, na ordem do DRE: receita (vendas),
 * dedução (inadimplência do mês — o que o mês vendeu e ainda não caiu, desde a
 * competência de 15/09/2026) e despesa (taxas). GymPass e TotalPass NUNCA entram.
 */
export const LINHAS_SUBSTITUIVEIS = ["vendas", "inadimplencia", "taxas"] as const;
export type LinhaGravavel = (typeof LINHAS_SUBSTITUIVEIS)[number];

/** GymPass e TotalPass pagam por repasse mensal — não existem como recebível. */
export const LINHAS_SEM_EVO = ["gympass", "totalpass"] as const;

export const TOL = 0.005;

export type Veredicto = "novo" | "confere" | "conflito" | "ajustado" | "sem-evo";

export interface Ajuste {
  valor: number;
  motivo: MotivoAjuste | null;
  texto: string;
}

export type MotivoAjuste = "incompleta" | "fora-do-evo" | "estorno" | "outro";

export const MOTIVOS: { id: MotivoAjuste; label: string }[] = [
  { id: "incompleta", label: "Importação incompleta" },
  { id: "fora-do-evo", label: "Recebimento que não passa pelo EVO" },
  { id: "estorno", label: "Estorno ou ajuste conhecido" },
  { id: "outro", label: "Outro" },
];

export function labelMotivo(m: MotivoAjuste | null): string {
  return MOTIVOS.find((x) => x.id === m)?.label ?? "";
}

/** Um ajuste só existe quando o valor difere do que o EVO trouxe. */
export function ajusteAtivo(valorEvo: number, ajuste: Ajuste | null): boolean {
  if (!ajuste) return false;
  return Math.abs(ajuste.valor - valorEvo) > TOL;
}

/**
 * Veredicto da linha contra o que está hoje no DRE.
 *
 * `hoje` é `null` quando o DRE NÃO tem a linha — aí é «novo». Um número é o que
 * está gravado e se compara, inclusive 0: inadimplência gravada com 0 é medição
 * («nada ficou em aberto», §3), e reabrir o diálogo depois de a gravar tem de
 * dizer «confere», não «novo». Até 16/09 «linha ausente» e «linha = 0» chegavam
 * aqui como o mesmo 0 e o selo mentia depois da primeira gravação de 0.
 */
export function veredicto(args: {
  linha: LinhaEvo;
  hoje: number | null;
  doEvo: number;
  ajuste: Ajuste | null;
}): Veredicto {
  if ((LINHAS_SEM_EVO as readonly string[]).includes(args.linha)) return "sem-evo";
  if (ajusteAtivo(args.doEvo, args.ajuste)) return "ajustado";
  if (args.hoje == null) return "novo";
  if (Math.abs(args.hoje - args.doEvo) <= TOL) return "confere";
  return "conflito";
}

/** Um ajuste só pode ser gravado com valor diferente E motivo escolhido. */
export function ajustePronto(valorEvo: number, ajuste: Ajuste | null): boolean {
  if (!ajuste) return true;
  if (!ajusteAtivo(valorEvo, ajuste)) return true; // voltou ao valor do EVO: desfeito
  if (!ajuste.motivo) return false;
  if (ajuste.motivo === "outro" && ajuste.texto.trim().length === 0) return false;
  return true;
}

export interface LinhaGravacao {
  rowId: LinhaGravavel;
  value: number;
  valorOrigem: number | null;
  ajusteMotivo: string | null;
}

/**
 * Monta o array enviado ao `evoAplicarNoDre`, na ordem de `LINHAS_SUBSTITUIVEIS`.
 * GymPass e TotalPass são filtrados aqui, em qualquer circunstância.
 * Inadimplência 0 é medição («nada vendido ficou em aberto»), não «em branco»:
 * vai como 0 com origem evo (§3 — «não tem» ≠ «não sei»).
 */
export function linhasParaGravar(args: {
  selecionadas: Record<LinhaEvo, boolean>;
  doEvo: Record<LinhaEvo, number>;
  ajustes: Partial<Record<LinhaEvo, Ajuste | null>>;
}): LinhaGravacao[] {
  return LINHAS_SUBSTITUIVEIS.filter((k) => args.selecionadas[k]).map((k) => {
    const evo = args.doEvo[k] ?? 0;
    const aj = args.ajustes[k] ?? null;
    const ativo = ajusteAtivo(evo, aj);
    return {
      rowId: k,
      value: ativo ? aj!.valor : evo,
      valorOrigem: ativo ? evo : null,
      ajusteMotivo: ativo
        ? aj!.motivo === "outro"
          ? aj!.texto.trim()
          : labelMotivo(aj!.motivo)
        : null,
    };
  });
}

/**
 * Receita BRUTA do mês: taxa de cartão é DESPESA e não entra; inadimplência é
 * DEDUÇÃO (sai depois, na receita líquida) e também não entra.
 */
export function receitaTotal(v: {
  vendas: number;
  gympass: number;
  totalpass: number;
  taxas?: number;
  inadimplencia?: number;
}): number {
  return (v.vendas || 0) + (v.gympass || 0) + (v.totalpass || 0);
}

/* ============ A prévia é de QUAL mês? (leva 2d, 16/09/2026) ============ */

/**
 * A chave com que a tela de integração guarda a prévia do EVO: unidade E período.
 *
 * 🔴 Até 16/09 a chave era só a unidade (`previewResults[unitId]`), e trocar o mês não a
 * limpava: o diálogo de julho de Rio das Pedras abriu com a prévia de SETEMBRO (1.009
 * recebíveis, R$ 136.276,77) sob o título de julho — «Substituir 2 linhas» gravaria setembro
 * dentro de julho com `origem = evo`, e ninguém saberia (registro 2026-09-16_0246). Quem
 * escreve e quem lê usam ESTA função — duas grafias da chave seriam o mesmo defeito de novo.
 */
export function chaveDaPrevia(unitId: string, year: number, month: number): string {
  return `${unitId}:${year}:${month}`;
}

/**
 * A prévia recebida é do mês que a tela está mostrando? `null`/`undefined` é «não há prévia» —
 * e sem prévia não há o que gravar. É a barreira ANTES do botão de gravar: o servidor grava o
 * que a tela mandar, então o diálogo recusa montar as linhas de uma prévia de outro mês.
 */
export function previaEhDoMes(
  preview: { year: number; month: number } | null | undefined,
  year: number,
  month: number,
): boolean {
  if (!preview) return false;
  return preview.year === year && preview.month === month;
}

export interface EstadoGravar {
  podeGravar: boolean;
  motivo: "parcial" | "fechado" | "nada-selecionado" | "ajuste-incompleto" | null;
}

/** As duas travas duras: importação parcial e mês fechado. */
export function estadoGravar(args: {
  parcial: boolean;
  fechado: boolean;
  linhas: LinhaGravacao[];
  ajustesProntos: boolean;
}): EstadoGravar {
  if (args.parcial) return { podeGravar: false, motivo: "parcial" };
  if (args.fechado) return { podeGravar: false, motivo: "fechado" };
  if (args.linhas.length === 0) return { podeGravar: false, motivo: "nada-selecionado" };
  if (!args.ajustesProntos) return { podeGravar: false, motivo: "ajuste-incompleto" };
  return { podeGravar: true, motivo: null };
}
