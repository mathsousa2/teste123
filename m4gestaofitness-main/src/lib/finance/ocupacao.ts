import { effectiveMonthlyValue, isActiveInMonth, type Extra } from "./combine";
import { MONTHS } from "./schema";

/**
 * M4 Contas › Cadastros › Despesas de Ocupação (Gustavo 10/12, passo 6): um cartão por imóvel da unidade com o
 * que o DRE chama de «(–) Ocupação e estrutura» por imóvel — aluguel, IPTU, condomínio, energia, água, seguro.
 * Só lê o que já está cadastrado; nada aqui grava. «Sem valor» diz POR QUÊ (vem dos lançamentos × nada cadastrado).
 */

export type ImovelOcupacao = {
  id: string;
  nome: string;
  principal: boolean;
  regime: string | null;
  status: string | null;
  endereco: string | null;
  areaConstruidaM2: number | null;
  /** Subcategorias do M4 Acordo ligadas ao imóvel. */
  acordo: string[];
};

export type LinhaUtilidade = { anchor_row_id: string | null; source_extra_id: string | null; name: string; active_until_year: number | null; active_until_month: number | null };

export type LinhaOcupacao = {
  chave: string;
  titulo: string;
  /** Valor cadastrado; null = sem valor no cadastro (o motivo está em `detalhe`). */
  valor: number | null;
  por: "mes" | "ano" | null;
  detalhe: string;
  /** Documento no M4 Acordo: true = ligado, false = falta, null = não se aplica. */
  noAcordo: boolean | null;
  rotuloAcordo?: string;
};

export type CartaoOcupacao = {
  imovel: ImovelOcupacao;
  linhas: LinhaOcupacao[];
  aluguelMes: number;
  iptuAno: number | null;
  /** Aluguel do mês + IPTU do ano ÷ 12. */
  porMes: number;
  porM2: number | null;
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const mesAno = (y: number, m: number) => `${MONTHS[m]}/${y}`;
const meta = (e: Extra) => (e.meta ?? {}) as Record<string, unknown>;

export function anoDoIptu(e: Extra): number {
  return typeof meta(e).ano === "number" ? (meta(e).ano as number) : e.start_year;
}
export function totalDoIptu(e: Extra): number {
  const t = Number(meta(e).totalValue);
  if (Number.isFinite(t) && t > 0) return t;
  return meta(e).modo === "parcelada" ? Number(e.monthly_value) * (e.installments_total ?? 1) : Number(e.monthly_value);
}

function utilidadeAtiva(u: LinhaUtilidade, year: number, month: number): boolean {
  if (u.active_until_year == null) return true;
  return year * 12 + month <= u.active_until_year * 12 + (u.active_until_month ?? 11);
}

export function montarOcupacao(
  imoveis: ImovelOcupacao[],
  extras: Extra[],
  utilidades: LinhaUtilidade[],
  year: number,
  month: number,
): { cartoes: CartaoOcupacao[]; semImovel: Extra[] } {
  const cartoes = imoveis.map((im): CartaoOcupacao => {
    const meus = extras.filter((e) => e.imovel_id === im.id);
    const linhas: LinhaOcupacao[] = [];
    const tem = (s: string) => im.acordo.includes(s);

    const locacoes = meus.filter((e) => e.kind === "locacao");
    let aluguelMes = 0;
    for (const l of locacoes) {
      const ativa = isActiveInMonth(l, year, month);
      const v = ativa ? effectiveMonthlyValue(l, year, month) : null;
      if (v != null) aluguelMes += v;
      const fim = l.end_year != null && l.end_month != null ? mesAno(l.end_year, l.end_month) : "sem fim";
      const steps = Array.isArray(meta(l).steps) && (meta(l).steps as unknown[]).length > 0;
      linhas.push({
        chave: `aluguel-${l.id}`,
        titulo: "Aluguel",
        valor: v,
        por: v == null ? null : "mes",
        detalhe: `${mesAno(l.start_year, l.start_month)} → ${fim}${steps ? " · escalonado" : ""}${ativa ? "" : ` · fora da vigência em ${mesAno(year, month)}`}`,
        noAcordo: tem("imovel_locacao") || tem("imovel_bts") || tem("imovel_comodato"),
        rotuloAcordo: "contrato",
      });
    }
    if (locacoes.length === 0 && im.regime !== "proprio") {
      linhas.push({ chave: "aluguel", titulo: "Aluguel", valor: null, por: null, detalhe: "Nada cadastrado no Contas", noAcordo: tem("imovel_locacao") || tem("imovel_bts") || tem("imovel_comodato") ? true : null, rotuloAcordo: "contrato" });
    }

    const iptus = meus.filter((e) => e.kind === "iptu");
    const anos = [...new Set(iptus.map(anoDoIptu))].sort((a, b) => b - a);
    const anoRef = anos.includes(year) ? year : anos[0];
    let iptuAno: number | null = null;
    if (anoRef != null) {
      const doAno = iptus.filter((e) => anoDoIptu(e) === anoRef);
      iptuAno = doAno.reduce((a, e) => a + totalDoIptu(e), 0);
      const e = doAno[0];
      const dia = meta(e).dueDay;
      const parc = meta(e).modo === "parcelada" && e.installments_total
        ? `${e.installments_total} parcelas de ${brl(Number(e.monthly_value))}`
        : "à vista";
      linhas.push({
        chave: "iptu",
        titulo: `IPTU ${anoRef}`,
        valor: iptuAno,
        por: "ano",
        detalhe: `${parc}${typeof dia === "number" ? ` · vence dia ${dia}` : ""}${doAno.length > 1 ? ` · ${doAno.length} cadastros` : ""}`,
        noAcordo: tem("imovel_iptu"),
        rotuloAcordo: "carnê",
      });
    } else {
      linhas.push({ chave: "iptu", titulo: "IPTU", valor: null, por: null, detalhe: "Nada cadastrado no Contas", noAcordo: tem("imovel_iptu"), rotuloAcordo: "carnê" });
    }

    const idsLoc = new Set(locacoes.map((l) => l.id));
    for (const [anchor, titulo] of [["energia", "Energia elétrica"], ["agua", "Água"]] as const) {
      const propria = utilidades.find((u) => u.anchor_row_id === anchor && u.source_extra_id && idsLoc.has(u.source_extra_id) && utilidadeAtiva(u, year, month));
      linhas.push({
        chave: anchor,
        titulo,
        valor: null,
        por: null,
        detalhe: propria
          ? `Conta própria «${propria.name}» · o valor do mês vem dos lançamentos`
          : im.principal
            ? "Linha principal do DRE · o valor do mês vem dos lançamentos"
            : "Sem conta própria: os lançamentos entram na linha principal do DRE",
        noAcordo: null,
      });
    }

    for (const [row, titulo, sub, rot] of [["condominio", "Condomínio", "imovel_condominio", "documento"], ["seguros", "Seguro do imóvel", "imovel_seguro", "apólice"]] as const) {
      const cad = meus.filter((e) => e.row_id === row && isActiveInMonth(e, year, month));
      const v = cad.length ? cad.reduce((a, e) => a + effectiveMonthlyValue(e, year, month), 0) : null;
      if (row === "condominio" && v == null && !tem(sub)) continue; // condomínio só aparece quando existe
      linhas.push({ chave: row, titulo, valor: v, por: v == null ? null : "mes", detalhe: v == null ? "Nada cadastrado no Contas" : "Cadastrado no Contas", noAcordo: tem(sub), rotuloAcordo: rot });
    }

    const porMes = aluguelMes + (iptuAno ?? 0) / 12;
    return { imovel: im, linhas, aluguelMes, iptuAno, porMes, porM2: im.areaConstruidaM2 ? porMes / im.areaConstruidaM2 : null };
  });
  const semImovel = extras.filter((e) => !e.imovel_id && (e.kind === "locacao" || e.kind === "iptu"));
  return { cartoes, semImovel };
}
