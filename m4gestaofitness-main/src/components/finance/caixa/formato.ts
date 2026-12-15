/** «12.345,67» sem o «R$» — para as colunas de valor dos blocos, onde o símbolo repetiria em toda linha. */
export const brl2 = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** «DD/MM» de um ISO YYYY-MM-DD — a data é civil, sem `Date` e sem fuso. */
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
