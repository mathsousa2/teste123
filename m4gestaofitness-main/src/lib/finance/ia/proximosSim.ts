// Sugestões derivadas de uma simulação de amortização — módulo puro (testável).
//
// Regra do dono: no CASO INVERSO (a pessoa deu o prazo e a ferramenta calculou
// o aporte) o valor calculado já é o teto do esforço. Sugerir pagar mais que
// isso não faz sentido: as duas sugestões vão para o lado do ALÍVIO.

export interface ProximoSim {
  q: string;
  tool: string;
}

/** Maior múltiplo de R$ 10 mil ESTRITAMENTE abaixo do valor calculado. */
export function multiploDeDezMilAbaixo(valor: number): number {
  const v = Math.max(0, Number(valor) || 0);
  return Math.max(10, Math.floor((v - 1) / 10000) * 10);
}

export function proximosDaSimulacao(opts: {
  inverso: boolean;
  valorMensal: number;
  prazoAlvoMeses?: number | null;
}): ProximoSim[] {
  if (opts.inverso) {
    const prazo = Math.max(1, Math.round(Number(opts.prazoAlvoMeses) || 0));
    return [
      { q: `e se eu tiver ${prazo + 6} meses em vez de ${prazo}?`, tool: "simularAmortizacao" },
      { q: `e se eu amortizar ${multiploDeDezMilAbaixo(opts.valorMensal)} mil por mês?`, tool: "simularAmortizacao" },
    ];
  }
  return [
    { q: "o que eu faço este mês para seguir esse plano?", tool: "planoDeAmortizacao" },
    { q: `e se eu amortizar ${Math.round((opts.valorMensal * 1.5) / 1000)} mil por mês?`, tool: "simularAmortizacao" },
  ];
}

/** Prazos (em meses) citados num texto: "18 meses", "em 24 meses". */
export function prazosCitados(texto: string): number[] {
  const out: number[] = [];
  for (const m of String(texto ?? "").matchAll(/(\d{1,3})\s*(meses|m\u00eas)/gi)) out.push(Number(m[1]));
  return out;
}

/**
 * A sugestão de prazo maior não pode usar o mesmo horizonte que a leitura já
 * citou. Se citou, empurra o horizonte para frente (+6); se ainda colidir,
 * a sugestão some.
 */
export function ajustarSugestoesPelaLeitura(sugestoes: string[], leitura: string): string[] {
  const citados = new Set(prazosCitados(leitura));
  if (!citados.size) return sugestoes;
  const saida: string[] = [];
  for (const s of sugestoes) {
    const prazos = prazosCitados(s);
    if (!prazos.length || !prazos.some((p) => citados.has(p))) { saida.push(s); continue; }
    let novo = s;
    let ok = false;
    for (let passo = 6; passo <= 24; passo += 6) {
      novo = s.replace(/(\d{1,3})(\s*)(meses|m\u00eas)/i, (_m, n: string, esp: string, un: string) =>
        `${Number(n) + passo}${esp}${Number(n) + passo === 1 ? un : "meses"}`);
      if (!prazosCitados(novo).some((p) => citados.has(p))) { ok = true; break; }
    }
    if (ok) saida.push(novo);
  }
  return saida;
}
