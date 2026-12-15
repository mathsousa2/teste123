// Cronograma FALSO, no formato exato que `getSimulacaoFinanciamentos` devolve.
//
// Serve para montar o `SimuladorAmortizacao` DE CIMA — a tela inteira, do jeito
// que a rota monta — sem banco e sem rede. Três contratos, dois deles com
// capitalização retida e último vencimento DIFERENTE: é isso que faz as duas
// linhas de detalhe saírem com antecipações distintas.
import type { SimContrato, SimParcela } from "@/lib/finance/amortizacaoSim";

const iso = (y: number, m: number) => {
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, "0")}-10`;
};

/** Parcelas mensais com `saldo_atual` = valor presente das parcelas restantes. */
function cronograma(
  id: string,
  baseYear: number,
  baseMonth: number,
  n: number,
  parcela: number,
  taxa: number,
): SimParcela[] {
  const out: SimParcela[] = [];
  for (let k = 0; k < n; k++) {
    let pv = 0;
    for (let j = k; j < n; j++) pv += parcela / Math.pow(1 + taxa, j - k + 1);
    out.push({
      financiamento_id: id,
      vencimento: iso(baseYear, baseMonth + 1 + k),
      valor_parcela: parcela,
      saldo_atual: Math.round(pv * 100) / 100,
      nro: k + 1,
    });
  }
  return out;
}

export function simDataFalsa(baseYear: number, baseMonth: number): {
  contratos: SimContrato[];
  parcelas: SimParcela[];
} {
  const emissao = iso(baseYear, baseMonth);
  const contratos: SimContrato[] = [
    {
      id: "cdc",
      label: "CDC X4",
      nro_contrato: "1001",
      titular: "ACADEMIA X 4 LTDA",
      taxa_am: 1.5,
      saldo_devedor_em: emissao,
      prazo_meses: 18,
      capitalizacao: 0,
    },
    {
      id: "fgi2",
      label: "FGI 2 Milhoes",
      nro_contrato: "2002",
      titular: "INDUSTRIA E COMERCIO DE PANIFICACAO ROSA",
      taxa_am: 1.5,
      saldo_devedor_em: emissao,
      prazo_meses: 36,
      capitalizacao: 300_000,
    },
    {
      id: "fgi600",
      label: "FGI 600K",
      nro_contrato: "3003",
      titular: "INDUSTRIA E COMERCIO DE PANIFICACAO ROSA",
      taxa_am: 1.5,
      saldo_devedor_em: emissao,
      prazo_meses: 24,
      capitalizacao: 60_000,
    },
  ];
  const parcelas = [
    ...cronograma("cdc", baseYear, baseMonth, 18, 8_412.59, 0.015),
    ...cronograma("fgi2", baseYear, baseMonth, 36, 40_000, 0.0114),
    ...cronograma("fgi600", baseYear, baseMonth, 24, 12_000, 0.0114),
  ];
  return { contratos, parcelas };
}
