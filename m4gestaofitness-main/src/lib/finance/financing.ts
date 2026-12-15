// Amortization utilities — Price and SAC. Pure functions, client/server safe.

export type AmortSystem = "price" | "sac";

export interface AmortRow {
  n: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

/** Price (parcela fixa). monthlyRate as decimal, e.g. 0.0125 for 1.25% a.m. */
export function pricePayment(principal: number, monthlyRate: number, periods: number): number {
  if (monthlyRate === 0) return principal / periods;
  const f = Math.pow(1 + monthlyRate, periods);
  return (principal * monthlyRate * f) / (f - 1);
}

export function buildSchedule(
  principal: number,
  monthlyRate: number,
  periods: number,
  system: AmortSystem,
): AmortRow[] {
  const out: AmortRow[] = [];
  let balance = principal;
  if (system === "price") {
    const pmt = pricePayment(principal, monthlyRate, periods);
    for (let n = 1; n <= periods; n++) {
      const interest = balance * monthlyRate;
      const principalPart = pmt - interest;
      balance = Math.max(0, balance - principalPart);
      out.push({ n, payment: pmt, interest, principal: principalPart, balance });
    }
  } else {
    const principalPart = principal / periods;
    for (let n = 1; n <= periods; n++) {
      const interest = balance * monthlyRate;
      const pmt = principalPart + interest;
      balance = Math.max(0, balance - principalPart);
      out.push({ n, payment: pmt, interest, principal: principalPart, balance });
    }
  }
  return out;
}

export function scheduleTotals(rows: AmortRow[]) {
  return rows.reduce(
    (acc, r) => ({
      payment: acc.payment + r.payment,
      interest: acc.interest + r.interest,
      principal: acc.principal + r.principal,
    }),
    { payment: 0, interest: 0, principal: 0 },
  );
}
