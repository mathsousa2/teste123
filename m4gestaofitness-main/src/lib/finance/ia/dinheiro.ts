// Normalização de valores monetários vindos do modelo.
//
// O roteador é instruído a mandar número puro, mas NUNCA se pode depender
// disso: "80 mil", "R$ 80.000,00" e "1,5 milhão" precisam virar número aqui.
// Módulo puro (sem banco, sem IA) para ser testável isoladamente.

/**
 * Converte um argumento monetário em número.
 * Retorna `null` quando o valor não puder ser interpretado.
 * Vazio/ausente retorna `undefined` (o chamador decide o padrão).
 */
export function paraDinheiro(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v !== "string") return null;

  let t = v.trim().toLowerCase();
  if (!t) return undefined;

  // remove moeda, "por mês", espaços finos e afins
  t = t.replace(/r\$/g, "").replace(/reais?/g, "").replace(/\s*(por|ao|\/)\s*(m[êe]s|mes)\b/g, "").trim();

  let mult = 1;
  const milhao = /(milh(?:ão|ao|ões|oes))\b|(?<=\d|\s)m$/;
  const mil = /mil|(?<=\d|\s)k$/;
  if (milhao.test(t)) {
    mult = 1_000_000;
    t = t.replace(/(milh(?:ão|ao|ões|oes))/g, "").replace(/m$/, "");
  } else if (mil.test(t)) {
    mult = 1_000;
    t = t.replace(/mil/g, "").replace(/k$/, "");
  }

  // números por extenso simples ("cem mil", "duzentos mil", "meio milhão")
  const EXTENSO: Record<string, number> = {
    um: 1, dois: 2, tres: 3, "três": 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
    vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
    cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
    seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, meio: 0.5, meia: 0.5,
  };
  const palavra = t.replace(/[^a-zçãéê\s]/g, "").trim();
  if (palavra && EXTENSO[palavra] !== undefined) return EXTENSO[palavra]! * mult;

  t = t.replace(/[^\d.,-]/g, "").trim();
  if (!t || !/\d/.test(t)) return null;

  // padrão brasileiro: "." milhar, "," decimal.
  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else {
    // "80.000" = 80000 (milhar); "1.5" com sufixo = 1,5 (decimal)
    const partes = t.split(".");
    if (partes.length > 1) {
      const ultima = partes[partes.length - 1]!;
      if (ultima.length === 3) t = partes.join("");
    }
  }

  const n = Number(t);
  if (!isFinite(n)) return null;
  return n * mult;
}

/** Descrição amigável para o erro quando o valor não puder ser lido. */
export function erroDeValor(rotulo: string, bruto: unknown): string {
  const txt = typeof bruto === "string" ? bruto : String(bruto);
  return `não consegui entender o valor "${txt}" (${rotulo}). Pode escrever assim: "amortizando 80000 por mês"`;
}
