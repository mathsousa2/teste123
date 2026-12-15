// O veredito de um contrato contra o cadastro do M4 Finance: a montagem que
// antes morava solta no corpo da ficha, agora pura e compartilhada — a ficha e
// o cartão do cadastro chamam a MESMA função, para que nunca discordem.
// Sem React, sem Supabase, sem JSX. Mês é 0-indexed, como todo o Finance.
import {
  compararCampo,
  moeda,
  ym,
  resumoComparacao,
  type CadastroDoExtra,
  type CampoComparavel,
} from "./comparacao";
import {
  compararEscalonamento,
  frasesDoVeredito,
  mesDoPagamento,
  stepsEsperados,
  type Faixa,
  type Step,
  type VereditoEscalonamento,
} from "./escalonamento";
import { rotuloCampo } from "./ficha";
import type { RegimePagamento } from "./regime";

export interface EntradaVeredito {
  campos: readonly CampoComparavel[];
  cadastro: CadastroDoExtra | null;
  /** Degraus lidos do contrato, na ordem do documento. */
  faixas: readonly Faixa[];
  /** `meta.steps` do cadastro, já normalizado. */
  steps: ReadonlyArray<Step>;
  regime: RegimePagamento | null;
  /** `valorNum` do campo `aluguel_mensal` — a âncora dos degraus. */
  aluguelLido: number | null;
  /**
   * `legal_contratos.faixas_aviso`: o leitor viu que o contrato escalona e não
   * conseguiu converter isso em meses. Sinalizador ao lado do resultado — não
   * entra em nenhuma conta.
   */
  faixasAviso?: string | null;
  /**
   * Rótulo por campo, do gabarito da categoria. Opcional: quem só conta
   * divergências não precisa nomear nenhuma, e sem ele a frase usa o nome do
   * campo.
   */
  rotulos?: ReadonlyMap<string, string>;

}

export interface ResumoVeredito {
  confere: number;
  diverge: number;
  comparaveis: number;
}

export interface VereditoDoContrato {
  resumo: ResumoVeredito;
  escalonamento: VereditoEscalonamento;
  /** Frases curtas e prontas, uma por divergência. Vazio quando tudo confere. */
  divergencias: string[];
  /** Alguma comparação dependeu de um regime que ninguém respondeu. */
  semRegime: boolean;
  /** O contrato declarou degraus que ninguém conseguiu ler: nunca concilia. */
  degrausNaoLidos: boolean;
  /** Há degrau esperado no mês de início: o aluguel mensal cala. */
  degrauNoInicio: boolean;
}

/**
 * Uma passada só: converte as faixas em degraus esperados (âncora no início da
 * vigência do cadastro, valor do campo LIDO `aluguel_mensal`), compara os
 * degraus, compara os campos e escreve as frases das divergências.
 *
 * `incompleto` no escalonamento conta como divergência e nunca deixa o
 * resultado verde — quem garante isso é `resumoComparacao`.
 */
export function vereditoDoContrato(e: EntradaVeredito): VereditoDoContrato {
  const cadastro = e.cadastro;
  const temCadastro = !!cadastro;

  const converteu =
    e.faixas.length > 0 &&
    temCadastro &&
    cadastro!.startYear != null &&
    cadastro!.startMonth != null &&
    e.aluguelLido != null
      ? stepsEsperados({
          faixas: e.faixas,
          aluguelBase: e.aluguelLido,
          inicio: { ano: cadastro!.startYear!, mes: cadastro!.startMonth! },
          fim:
            cadastro!.endYear != null && cadastro!.endMonth != null
              ? { ano: cadastro!.endYear, mes: cadastro!.endMonth }
              : null,
          regime: e.regime,
        })
      : null;

  // A trava da âncora: uma data e um mês nomeado valem sozinhos, mas uma
  // POSIÇÃO na série só vira mês se o início da vigência estiver certo — e se
  // ele estiver errado, todos os degraus caem no lugar errado, em silêncio.
  const temOrdinal = e.faixas.some((f) => (f as { mesOrdinal?: number | null }).mesOrdinal != null);
  const campoInicio = e.campos.find((c) => c.campo === "inicio_vigencia");
  const inicioConfere =
    !!campoInicio && compararCampo(campoInicio, temCadastro ? cadastro : null, e.regime).tipo === "confere";
  const problemasExtras =
    temOrdinal && !inicioConfere
      ? [
          "os degraus são contados a partir do início da vigência, e o início não confere — corrija o início primeiro",
        ]
      : [];

  const escalonamento: VereditoEscalonamento = !e.faixas.length
    ? { tipo: "sem_faixas" }
    : !converteu
      ? { tipo: "sem_cadastro" }
      : compararEscalonamento(converteu.steps, e.steps as Step[], [
          ...converteu.problemas,
          ...problemasExtras,
        ]);

  // Com degrau do CONTRATO no próprio mês de início, o `monthly_value` é base
  // que `effectiveMonthlyValue` nunca usa: o aluguel sai da conta e quem
  // responde é a comparação dos degraus. A âncora que `stepsEsperados` inventa
  // não conta — ela vale justamente o aluguel lido, e comparar continua certo.
  const inicioCadastro =
    cadastro && cadastro.startYear != null && cadastro.startMonth != null
      ? { ano: cadastro.startYear, mes: cadastro.startMonth }
      : null;
  const degrauNoInicio =
    !!inicioCadastro &&
    e.faixas.some((f) => {
      const m = mesDoPagamento(f, e.regime, inicioCadastro);
      return !!m && ym(m.ano, m.mes) === ym(inicioCadastro.ano, inicioCadastro.mes);
    });

  const resumo = resumoComparacao(
    e.campos,
    temCadastro ? cadastro : null,
    e.regime,
    escalonamento,
    degrauNoInicio,
  );

  const divergencias: string[] = [];
  let semRegime = false;
  for (const c of e.campos) {
    const v = compararCampo(c, temCadastro ? cadastro : null, e.regime, degrauNoInicio);
    if ((v as { semRegime?: boolean }).semRegime) semRegime = true;
    if (v.tipo !== "diverge") continue;
    divergencias.push(
      `${rotuloCampo(c.campo, e.rotulos)}: o contrato diz ${v.noContrato}, o cadastro tem ${v.noCadastro}`,
    );
  }
  const fr = frasesDoVeredito(escalonamento);
  if (fr && (escalonamento.tipo === "diverge" || escalonamento.tipo === "incompleto")) {
    divergencias.push(fr.principal);
  }

  return {
    resumo,
    escalonamento,
    divergencias,
    semRegime,
    degrausNaoLidos: !!(e.faixasAviso && e.faixasAviso.trim()),
    degrauNoInicio,
  };
}

/** Só para as frases de degrau, quando alguém precisar formatar valor solto. */
export const formatarMoeda = moeda;
