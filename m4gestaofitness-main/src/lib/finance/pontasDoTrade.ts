// AS DUAS PONTAS DO TRADE — decisão do dono, não regra de motor.
//
// O motor calcula os quatro critérios. Escolher sozinho o de menor prazo esconde
// que, às vezes, um mês a menos custa dezenas de milhares de reais. Aqui o
// resultado vira DUAS pontas:
//   - maisRapido: menor prazo; empatando no mês, o de menor saída líquida.
//   - maisBarato: menor saída líquida; empatando na saída, o de menor prazo.
// Nunca quatro: mostrar o meio devolve o problema para quem perguntou.
// Quando as duas apontam para o mesmo critério (ou a diferença é ruído),
// devolvemos UMA — sem conflito, sem pergunta.
//
// Esta é a ÚNICA implementação do trade: tela e Orion leem daqui.
import { ESTRATEGIA, type EscolhaPadrao, type OrdemAtaque } from "./amortizacaoSim";
import { fmtBRL, MONTHS_FULL } from "./schema";

/**
 * LIMIAR DE CONFLITO — abaixo desta diferença de saída líquida, a troca é ruído
 * e não vale perguntar nada ao dono. Um lugar só, de propósito.
 */
export const LIMIAR_CONFLITO_SAIDA = 5000;

export interface PontaDoTrade {
  ordem: OrdemAtaque;
  /** rótulo objetivo do critério ("Quitar mais rápido", ...) */
  criterio: string;
  fimYear: number;
  fimMonth: number;
  /** "junho/2028" */
  mesLabel: string;
  saidaLiquida: number;
}

export interface TradeDePrazo {
  /** a ponta que termina antes — sempre existe quando algum critério quita */
  maisRapido: PontaDoTrade;
  /** a ponta que gasta menos — só quando há conflito de verdade */
  maisBarato: PontaDoTrade | null;
  conflito: boolean;
  /** quantos meses a mais a ponta barata demora (0 sem conflito) */
  mesesADiferenca: number;
  /** quanto a ponta rápida custa a mais (0 sem conflito) */
  diferencaSaida: number;
  /** "Um mês a menos custa R$ 39.945." — determinístico; null sem conflito */
  frasePreco: string | null;
}

function labelDoMes(year: number, m0: number): string {
  return `${MONTHS_FULL[m0] ?? "?"}/${year}`;
}

/** "{N} mês(es) a menos custa {R$ X}." — concordância de plural resolvida aqui. */
export function frasePrecoDoTrade(meses: number, valor: number): string {
  const n = Math.max(1, Math.round(meses));
  const sujeito = n === 1 ? "Um mês a menos" : `${n} meses a menos`;
  const verbo = n === 1 ? "custa" : "custam";
  return `${sujeito} ${verbo} ${fmtBRL(Math.round(valor))}.`;
}

/**
 * Frase determinística da alternativa, para a LEITURA do Orion. O modelo não
 * redige esta parte — é dinheiro. Sem conflito, não existe frase.
 */
export function fraseAlternativaDoTrade(trade: TradeDePrazo | null): string | null {
  if (!trade?.conflito || !trade.maisBarato) return null;
  const n = trade.mesesADiferenca;
  const depois = n === 1 ? "um mês depois" : `${n} meses depois`;
  return `Existe um caminho que termina ${depois} e custa ${fmtBRL(Math.round(trade.diferencaSaida))} a menos — se o prazo não for o mais importante, vale olhar.`;
}

/**
 * Deriva as duas pontas dos candidatos já simulados. Devolve null quando
 * nenhum critério quita dentro do horizonte.
 */
export function pontasDoTrade(escolha: EscolhaPadrao): TradeDePrazo | null {
  const validos = escolha.candidatos.filter((c) => Number.isFinite(c.fimAbs) && c.fimYear !== null);
  if (!validos.length) return null;

  // menor prazo; empatando no mês, menor saída líquida
  const rapido = validos.reduce((a, b) =>
    b.fimAbs < a.fimAbs || (b.fimAbs === a.fimAbs && b.saidaLiquida < a.saidaLiquida) ? b : a,
  );
  // menor saída líquida; empatando na saída, menor prazo
  const barato = validos.reduce((a, b) =>
    b.saidaLiquida < a.saidaLiquida || (b.saidaLiquida === a.saidaLiquida && b.fimAbs < a.fimAbs) ? b : a,
  );

  const ponta = (c: typeof rapido): PontaDoTrade => ({
    ordem: c.ordem,
    criterio: ESTRATEGIA[c.ordem]?.label ?? c.ordem,
    fimYear: c.fimYear as number,
    fimMonth: c.fimMonth ?? 0,
    mesLabel: labelDoMes(c.fimYear as number, c.fimMonth ?? 0),
    saidaLiquida: c.saidaLiquida,
  });

  const mesesADiferenca = barato.fimAbs - rapido.fimAbs;
  const diferencaSaida = rapido.saidaLiquida - barato.saidaLiquida;
  const conflito =
    barato.ordem !== rapido.ordem && mesesADiferenca > 0 && diferencaSaida > LIMIAR_CONFLITO_SAIDA;

  return {
    maisRapido: ponta(rapido),
    maisBarato: conflito ? ponta(barato) : null,
    conflito,
    mesesADiferenca: conflito ? mesesADiferenca : 0,
    diferencaSaida: conflito ? diferencaSaida : 0,
    frasePreco: conflito ? frasePrecoDoTrade(mesesADiferenca, diferencaSaida) : null,
  };
}
