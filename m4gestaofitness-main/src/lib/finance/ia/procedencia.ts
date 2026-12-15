import { ESTRATEGIA_PADRAO, ESTRATEGIAS } from "../amortizacaoSim";
// "Como cheguei nisso" em português.
//
// A caixa de procedência é lida por quem NÃO programa. Aqui traduzimos
// ferramenta + argumentos crus (JSON) numa frase em português, com números em
// formato brasileiro e meses por extenso. Nada de camelCase nem JSON na tela.

export interface ProcedenciaBruta {
  ferramenta: string;
  argumentos: string;
  unidade: string;
  periodo: string;
  fonte: string;
  lancamentos: number | null;
}

export interface ProcedenciaHumana {
  /** frase em português, com **trechos** em negrito */
  frase: string;
  /** de onde veio o dado, uma linha */
  fonte: string;
}

type Categoria = "dre" | "financiamento" | "cadastro" | "evo";

const CATEGORIA: Record<string, Categoria> = {
  resumoDoMes: "dre",
  linhaDoMes: "dre",
  compararMeses: "dre",
  compararUnidades: "dre",
  serieHistorica: "dre",
  listarExtrasDoMes: "dre",
  maioresVariacoes: "dre",
  maioresDespesas: "dre",
  detalharGrupo: "dre",
  buscarLancamento: "dre",
  completudeDoMes: "dre",
  projecaoSimples: "dre",
  fechamentoDoMes: "dre",
  participacaoSocio: "dre",
  posicaoDivida: "financiamento",
  simularAmortizacao: "financiamento",
  planoDeAmortizacao: "financiamento",
  listarContratos: "financiamento",
  detalharContrato: "financiamento",
  cronogramaParcelas: "financiamento",
  historicoAmortizacoes: "financiamento",
  custoDaDivida: "financiamento",
  listarDespesasFixas: "cadastro",
  listarInvestimentos: "cadastro",
  statusIntegracaoEvo: "evo",
};

const FONTE: Record<Categoria, string> = {
  dre: "Fonte: os lançamentos do mês. Se o mês não estiver fechado, o número está incompleto.",
  financiamento: "Fonte: os contratos e o cronograma de parcelas. Não depende do fechamento do mês.",
  cadastro: "Fonte: o cadastro de despesas fixas e investimentos. Não depende do fechamento do mês.",
  evo: "Fonte: o registro da importação do EVO. Não depende do fechamento do mês.",
};

/** rótulo humano da contagem — nunca "lançamentos" quando são parcelas */
function rotuloContagem(ferramenta: string, n: number): string {
  const plural = (s: string, p: string) => (n === 1 ? s : p);
  switch (ferramenta) {
    case "posicaoDivida":
    case "listarContratos":
    case "detalharContrato":
    case "custoDaDivida":
      return plural("contrato", "contratos");
    case "simularAmortizacao":
    case "planoDeAmortizacao":
    case "cronogramaParcelas":
      return plural("parcela", "parcelas");
    case "historicoAmortizacoes":
      return plural("amortização", "amortizações");
    case "listarDespesasFixas":
    case "listarInvestimentos":
      return plural("item cadastrado", "itens cadastrados");
    case "statusIntegracaoEvo":
      return plural("registro importado", "registros importados");
    case "listarExtrasDoMes":
      return plural("lançamento extra", "lançamentos extras");
    default:
      return plural("lançamento", "lançamentos");
  }
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Trecho de frase para as faixas (escalonado) e os aportes pontuais da simulação. */
function degrausEAportes(args: Record<string, unknown>): string {
  const lista = (v: unknown) =>
    Array.isArray(v)
      ? v
          .map((x) => x as Record<string, unknown>)
          .filter((x) => x && typeof x["mes"] === "string" && num(x["valor"]) !== null)
          .map((x) => ({ mes: String(x["mes"]), valor: Number(x["valor"]) }))
      : [];
  const fx = lista(args["faixas"]);
  const ap = lista(args["aportes"]);
  const partes: string[] = [];
  if (fx.length) partes.push(`subindo para ${fx.map((f) => `**${reais(f.valor)}** a partir de ${f.mes}`).join(", ")}`);
  if (ap.length) partes.push(`${ap.length === 1 ? "com um aporte de" : "com aportes de"} ${ap.map((a) => `**${reais(a.valor)}** em ${a.mes}`).join(", ")}`);
  return partes.length ? `, ${partes.join(" e ")}` : "";
}

function inteiro(v: number): string {
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

function reais(v: number): string {
  return `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
}

/** mes vem 1-12 nos argumentos das ferramentas */
function mesAno(mes: unknown, ano: unknown): string | null {
  const m = num(mes);
  const a = num(ano);
  if (m === null || m < 1 || m > 12) return null;
  const nome = MESES[m - 1]!;
  return a === null ? nome : `${nome} de ${a}`;
}

function mesSozinho(mes: unknown): string | null {
  const m = num(mes);
  if (m === null || m < 1 || m > 12) return null;
  return MESES[m - 1]!;
}

/** "Agosto/2026" → "agosto de 2026" */
function periodoPorExtenso(periodo: string): string {
  const m = /^([A-Za-zÀ-ú]+)[/\s-](\d{4})$/.exec(periodo.trim());
  if (m) return `${m[1]!.toLowerCase()} de ${m[2]}`;
  const iso = /^(\d{4})-(\d{2})$/.exec(periodo.trim());
  if (iso) {
    const mm = Number(iso[2]);
    if (mm >= 1 && mm <= 12) return `${MESES[mm - 1]} de ${iso[1]}`;
  }
  return periodo;
}

// Critério padrão vem da fonte única do motor (amortizacaoSim).
const ESTRATEGIA: Record<string, string> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, `com o critério "${e.label}" — ${e.mecanismo}`]),
);

function texto(v: unknown): string | null {
  const t = typeof v === "string" ? v.trim() : "";
  return t ? t : null;
}

function frasePorFerramenta(p: ProcedenciaBruta, args: Record<string, unknown>): string {
  const u = `**${p.unidade}**`;
  const per = `**${periodoPorExtenso(p.periodo)}**`;
  const quando = mesAno(args.mes, args.ano);
  const mesRef = quando ? `**${quando}**` : per;
  const alvo = texto(args.alvo);
  const ano = num(args.ano);

  switch (p.ferramenta) {
    case "resumoDoMes":
      return `Somei os lançamentos de ${mesRef} em ${u}.`;
    case "linhaDoMes":
      return `Peguei a linha **${alvo ?? "pedida"}** de ${mesRef} em ${u}.`;
    case "compararMeses": {
      const a = mesSozinho(args.mesA);
      const b = mesAno(args.mesB, args.anoB);
      return `Comparei **${alvo ?? "a linha pedida"}** entre **${a ?? "o primeiro mês"}** e **${b ?? "o segundo mês"}** em ${u}.`;
    }
    case "compararUnidades":
      return `Comparei **${alvo ?? "a linha pedida"}** entre as unidades em ${mesRef}.`;
    case "serieHistorica":
      return `Li os 12 meses de **${alvo ?? "a linha pedida"}** em **${ano ?? periodoPorExtenso(p.periodo)}**, em ${u}.`;
    case "listarExtrasDoMes":
      return `Listei os lançamentos extras de ${mesRef} em ${u}.`;
    case "maioresVariacoes": {
      const a = mesSozinho(args.mesA);
      const b = mesAno(args.mesB, args.anoB);
      return `Comparei todas as linhas do DRE entre **${a ?? "o primeiro mês"}** e **${b ?? "o segundo mês"}** em ${u} e ordenei pela maior diferença.`;
    }
    case "maioresDespesas":
      return `Ordenei as despesas de ${mesRef} em ${u} da maior para a menor.`;
    case "detalharGrupo":
      return `Abri o grupo **${texto(args.grupo) ?? "pedido"}** de ${mesRef} em ${u} e listei as linhas de dentro.`;
    case "buscarLancamento":
      return `Procurei por **${texto(args.termo) ?? "o termo pedido"}** nas linhas do DRE e nos lançamentos extras de ${mesRef} em ${u}.`;
    case "completudeDoMes":
      return `Conferi mês a mês de **${ano ?? periodoPorExtenso(p.periodo)}** em ${u} o que já foi lançado e o que falta.`;
    case "projecaoSimples": {
      const n = num(args.meses) ?? 6;
      return `Tirei a média dos meses que já têm lançamento em ${u} e projetei os próximos **${inteiro(n)} meses**.`;
    }
    case "fechamentoDoMes":
      return `Montei o fechamento de ${mesRef} em ${u}, com os mesmos números do e-mail mensal.`;
    case "participacaoSocio":
      return `Calculei a participação no resultado de ${mesRef} em ${u}.`;
    case "posicaoDivida":
      return `Somei os contratos ativos de ${u} e o cronograma de parcelas em aberto.`;
    case "listarContratos":
      return `Listei os contratos de financiamento ativos de ${u}.`;
    case "detalharContrato":
      return `Abri o contrato **${texto(args.contrato) ?? "pedido"}** de ${u}.`;
    case "cronogramaParcelas": {
      const n = num(args.meses) ?? 12;
      return `Li o cronograma de parcelas em aberto de ${u} e somei os próximos **${inteiro(n)} meses**.`;
    }
    case "historicoAmortizacoes":
      return `Reuni as amortizações antecipadas já feitas em ${u}${ano ? ` em **${ano}**` : ""}.`;
    case "custoDaDivida":
      return `Somei os juros dos contratos ativos de ${u} e calculei o custo médio ao mês.`;
    case "listarDespesasFixas":
      return `Li o cadastro de despesas fixas de ${u}.`;
    case "listarInvestimentos":
      return `Li o cadastro de investimentos de ${u}${ano ? ` para **${ano}**` : ""}.`;
    case "statusIntegracaoEvo":
      return `Conferi o que já foi importado do EVO para ${u}.`;
    case "planoDeAmortizacao": {
      const valor = num(args.valorMensal) ?? num(args.tetoMensal);
      const contrato = typeof args.contrato === "string" && args.contrato ? args.contrato : null;
      const estr = ESTRATEGIA[String(args.estrategia ?? ESTRATEGIA_PADRAO)] ?? ESTRATEGIA[ESTRATEGIA_PADRAO]!;
      const extra = degrausEAportes(args);
      return `Montei o plano de amortização de ${u} a partir de ${per}${valor !== null ? `, com **${reais(valor)} por mês**` : ""}${extra}, ${estr}${contrato ? `, olhando só o contrato **${contrato}**` : ", mês a mês e contrato a contrato"}.`;
    }
    case "simularAmortizacao": {
      const valor = num(args.valorMensal);
      const teto = num(args.tetoMensal);
      const modo =
        teto !== null && args.modo === "teto_saida"
          ? `respeitando um teto de saída de **${reais(teto)} por mês**`
          : valor !== null
            ? `amortizando **${reais(valor)} por mês**`
            : teto !== null
              ? `respeitando um teto de saída de **${reais(teto)} por mês**`
              : "com o valor mensal informado";
      const estr = ESTRATEGIA[String(args.estrategia ?? ESTRATEGIA_PADRAO)] ?? ESTRATEGIA[ESTRATEGIA_PADRAO]!;
      return `Li o cronograma de parcelas em aberto de ${u} e simulei a partir de ${per}, ${modo}${degrausEAportes(args)}, ${estr}.`;
    }
    default:
      return `Consultei os dados de ${u} em ${per}.`;
  }
}

export function humanizarProcedencia(p: ProcedenciaBruta): ProcedenciaHumana {
  let args: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(p.argumentos || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
  } catch {
    args = {};
  }
  let frase = frasePorFerramenta(p, args);
  const n = p.lancamentos;
  if (typeof n === "number" && n > 0) {
    frase = `${frase.replace(/\.$/, "")} — ${inteiro(n)} ${rotuloContagem(p.ferramenta, n)}.`;
  }
  const cat = CATEGORIA[p.ferramenta] ?? "dre";
  return { frase, fonte: FONTE[cat] };
}
