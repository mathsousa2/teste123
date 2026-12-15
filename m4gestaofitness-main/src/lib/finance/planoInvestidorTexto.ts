/**
 * O PLANO LIDO POR SÓCIO E INVESTIDOR.
 *
 * Este módulo é texto puro: monta os blocos do PDF do plano sem tocar em jsPDF,
 * para que a suíte confira o CONTEÚDO sem abrir um arquivo binário.
 *
 * O leitor não conhece o vocabulário — não sabe que aqui amortizar é comprar
 * parcela futura pelo valor presente — e não vai perguntar. Ele tem três
 * perguntas, nesta ordem: quando isso acaba, quanto está me custando, quanto
 * volta pra mim. Os blocos abaixo respondem nessa ordem.
 *
 * Nenhum número é calculado aqui: tudo vem de `resumoQuitacao()`.
 */
import type { ResumoQuitacao } from "@/lib/finance/amortizacaoSim";
import { fmtBRL } from "@/lib/finance/schema";

export interface LinhaPlano {
  rotulo: string;
  valor: string;
  /** linha de fecho do bloco — o PDF põe em negrito */
  destaque?: boolean;
}

export interface BlocoPlanoInvestidor {
  titulo: string;
  linhas: LinhaPlano[];
  /** prosa curta abaixo das linhas — é o que impede a leitura errada */
  nota?: string | null;
}

export interface PlanoInvestidor {
  /** primeira dobra: só a resposta, nada mais */
  resposta: { manchete: string; apoio: string };
  custa: BlocoPlanoInvestidor;
  volta: BlocoPlanoInvestidor;
  escada: {
    titulo: string;
    nota: string;
    degraus: { mes: string; label: string; parcela: string; acumulado: string; ultimo: boolean }[];
  };
  ressalvas: string[];
}

const meses = (n: number) => `${n} ${n === 1 ? "mês" : "meses"}`;

const pctPeriodo = (v: number) =>
  `${(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

export const FRASE_DISTRIBUICAO_ADIADA =
  "O aporte não é despesa: é distribuição adiada. O dinheiro sai do bolso dos sócios agora e volta " +
  "como parcela que deixa de existir — não vira custo do negócio em nenhum momento.";

/** Premissa do cenário COM a capitalização reinvestida. */
export const RESSALVA_CAPITALIZACAO_REINVESTIDA =
  "O plano assume que a capitalização resgatada na liquidação de cada contrato é reaplicada na amortização, entrando no orçamento do mês seguinte. É premissa, não fato: esse dinheiro pode ser distribuído em vez de reinvestido.";

/** Premissa do cenário SEM reinvestir o título resgatado. */
export const RESSALVA_CAPITALIZACAO_DISTRIBUIDA =
  "O plano assume que a capitalização resgatada NÃO volta para a amortização: fica no caixa, disponível para distribuição. Reinvestindo esse dinheiro, as datas antecipam.";

export const RESSALVAS_PLANO = [
  "Isto é uma projeção, não um compromisso. A cada amortização o banco recalcula o cronograma, e o mês seguinte deve ser reconsultado com os saldos atualizados.",
  "O aporte não está contratado. É a premissa do estudo; se ele não entrar no valor e no mês previstos, as datas mudam.",
  "A correção dos títulos retidos usa a TR como PREMISSA, projetada constante. A TR ficou exatamente zero de 2017 a 2021: se voltar a zero, a perda de correção desta projeção é zero; se subir, é maior.",
  RESSALVA_CAPITALIZACAO_REINVESTIDA,
  "A redução de encargos na liquidação antecipada não é automática: o banco recalcula e precisa ser formalmente solicitado a cada amortização.",
];

/** Monta os blocos do documento a partir do resumo do motor. */
export function planoInvestidor(
  resumo: ResumoQuitacao,
  opts: { reinvestirCapitalizacao?: boolean } = {},
): PlanoInvestidor {
  const ressalvas =
    opts.reinvestirCapitalizacao === false
      ? RESSALVAS_PLANO.map((r) =>
          r === RESSALVA_CAPITALIZACAO_REINVESTIDA ? RESSALVA_CAPITALIZACAO_DISTRIBUIDA : r,
        )
      : RESSALVAS_PLANO;
  const linhasVolta: LinhaPlano[] = [
    { rotulo: "Juros evitados", valor: fmtBRL(resumo.jurosEvitados) },
  ];
  if (resumo.capitalizacaoNaoCorrigida !== null) {
    linhasVolta.push({
      rotulo: "Capitalização não corrigida",
      valor: fmtBRL(resumo.capitalizacaoNaoCorrigida),
    });
  }
  if (resumo.economiaLiquida !== null) {
    linhasVolta.push({
      rotulo: "Economia líquida",
      valor: fmtBRL(resumo.economiaLiquida),
      destaque: true,
    });
  }
  // O prazo vai JUNTO do número: "31,4%" solto é lido como taxa ao ano.
  linhasVolta.push({
    rotulo: "Retorno sobre o aporte no período",
    valor: `${pctPeriodo(resumo.retornoSobreAporte)} em ${meses(resumo.mesesAteFim)}`,
  });

  return {
    resposta: {
      manchete: `A dívida acaba em ${resumo.fimLabel}`,
      apoio: `Em vez de ${resumo.fimSemLabel} — ${meses(resumo.mesesAntes)} antes.`,
    },
    custa: {
      titulo: "O que custa",
      linhas: [
        { rotulo: "Aporte mensal", valor: fmtBRL(resumo.aporteMensal) },
        {
          rotulo: `Aporte total no período (${meses(resumo.mesesAteFim)})`,
          valor: fmtBRL(resumo.aporteTotal),
          destaque: true,
        },
      ],
      nota: FRASE_DISTRIBUICAO_ADIADA,
    },
    volta: {
      titulo: "O que volta",
      linhas: linhasVolta,
      nota: resumo.notaCapitalizacao,
    },
    escada: {
      titulo: "A escada de liberação de caixa",
      nota:
        "Cada degrau é um contrato que morre: a partir daquele mês a parcela deixa de sair do caixa. " +
        "O acumulado à direita é quanto a rede deixa de pagar por mês depois de cada degrau.",
      degraus: resumo.escada.map((d) => ({
        mes: d.mesLabel,
        label: d.label,
        parcela: fmtBRL(d.parcelaLiberada),
        acumulado: fmtBRL(d.acumuladoLiberado),
        ultimo: d.ultimo,
      })),
    },
    ressalvas,
  };
}

/**
 * A matriz contrato × mês (Anexo C) só existe na planilha: em A4 ela tem uma
 * coluna por mês do plano e sai ilegível em retrato e em paisagem.
 */
export const PONTEIRO_ANEXO_C =
  "A visão por contrato — quantas parcelas de cada contrato o plano compra em cada mês e em que mês " +
  'cada um termina — está na planilha em Excel deste mesmo plano, na aba "Matriz". ' +
  "São uma coluna por mês: numa página A4 a tabela sairia ilegível.";
