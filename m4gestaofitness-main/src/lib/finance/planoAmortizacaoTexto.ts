/**
 * Explicação em prosa do critério de ataque escolhido no simulador.
 * Texto gerado em código — nada vem de IA — para quem não é do financeiro
 * entender POR QUE o plano compra as parcelas nessa ordem.
 *
 * FONTE ÚNICA: `ESTRATEGIAS` em `amortizacaoSim.ts`. Aqui só se deriva o mapa.
 */
import { ESTRATEGIAS, type OrdemAtaque } from "./amortizacaoSim";

export const PORQUE_ESSA_ORDEM: Record<OrdemAtaque, string[]> = Object.fromEntries(
  ESTRATEGIAS.map((e) => [e.value, e.paragrafos]),
) as Record<OrdemAtaque, string[]>;

export const AVISO_PROJECAO =
  "Isto é uma projeção, não um roteiro fixo. A cada amortização o banco recalcula o cronograma — o mês seguinte deve ser sempre reconsultado aqui, com os saldos atualizados.";
