/**
 * Para onde cada forma de pagamento do EVO vai no DRE.
 *
 * 🔴 POR QUE ISTO EXISTE COMO LISTA, E NÃO COMO `if`.
 *
 * Até 09/09/2026 a triagem era três perguntas e um encolher de ombros:
 *
 *     if (n.includes("gympass"))   return "gympass";
 *     if (n.includes("totalpass")) return "totalpass";
 *     return "vendas";            // ← tudo o mais
 *
 * A última linha não é decisão, é suposição: «não reconheço isto, então deve
 * ser venda». Foi por ela que `Sales credit` entrou no faturamento.
 *
 * `Sales credit` NÃO é dinheiro entrando: é crédito de um pagamento sendo
 * aplicado a outra venda. Medido em 09/09/2026, com prova nos identificadores
 * consecutivos do próprio EVO — em 20 dos 22 lotes, o `id_receivable`
 * imediatamente anterior ao crédito é um pagamento de verdade:
 *
 *   · Rio das Pedras, 30/06 — R$ 258,00 de PIX (id_receivable 14044066) contra
 *     uma venda de ABRIL, e R$ 129,00 desse mesmo pagamento viraram crédito
 *     numa venda nova (14044067). Ids consecutivos: nasceram na mesma
 *     operação. Nove lotes repetem esse padrão com +50,0% exatos — plano pago
 *     à vista em que metade vira crédito.
 *   · O MAIOR caso medido tem onze créditos de R$ 159,00 contra um pagamento
 *     único de R$ 1.908,00 (12 × 159 = 1.908 — plano anual, uma parcela paga e
 *     onze quitadas com crédito do mesmo dinheiro). Somando as duas coisas o
 *     DRE lançaria R$ 3.657 para quem pagou R$ 1.908.
 *
 * ⚠️ Esse caso maior é de Aricanduva, que em 09/09/2026 está **em migração
 * bancária** (Santander R$ 784 mil, Itaú R$ 53 mil) e por isso não serve de
 * unidade de referência para nada. Aqui ele não atrapalha: o defeito é do EVO,
 * não do banco — a conta 12 × 159 = 1.908 é interna à venda e não muda com o
 * banco de destino. A referência bancária do projeto é Rio das Pedras, que
 * está inteira no Santander, e o primeiro exemplo acima é de lá.
 *
 * Total de receita fantasma já no dump: 33 linhas, R$ 4.053,37.
 * ⚠️ E o teto não é esse: é o preço do plano anual, em QUALQUER unidade que
 * venda um. Vinte anuais num mês são R$ 35 mil de receita que não existiu.
 *
 * ⭐ Consertar só o `Sales credit` deixaria a armadilha armada. O que conserta a
 * CLASSE é a lista: forma que não estiver declarada aqui devolve
 * `desconhecida` e a tela avisa, em vez de virar receita em silêncio. É o mesmo
 * remédio do §2.2 do CLAUDE.md, que no M4 Legal pegou os onze campos do IPTU.
 */

/** As três linhas de faturamento que a prévia do EVO sabe alimentar. */
export type LinhaFaturamento = "vendas" | "gympass" | "totalpass";

export type DestinoForma =
  /** Entra no faturamento, nesta linha do DRE. */
  | { tipo: "linha"; linha: LinhaFaturamento }
  /** Existe, é conhecida, e NÃO é faturamento. O `porque` vai para a tela. */
  | { tipo: "fora"; porque: string }
  /** Ninguém ensinou esta forma. Não vira receita: vira aviso. */
  | { tipo: "desconhecida" };

export function normalizarForma(name: string): string {
  return (name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Como a forma se chama EM PORTUGUÊS, para a tela.
 *
 * 🔴 «Deposit» é PIX — confirmado pelo Gustavo em 09/09/2026, não inferido.
 * A tela mostrava o rótulo do EVO, em inglês, para quem vai lançar no DRE:
 * «Deposit» não é o nome de nada que exista na cabeça de quem trabalha aqui.
 *
 * ⚠️ Rótulo mora AQUI e não na tela, pela convenção do §2 do CLAUDE.md: se
 * muda por forma de pagamento, é campo na ficha da forma, nunca `if` dentro do
 * componente. Duas fontes para o mesmo nome é uma delas virando cópia — e foi
 * assim que `CAMPO_LABEL` divergiu de `legal_gabaritos` em três rótulos.
 */
const ROTULO_PT: Record<string, string> = {
  "credit card": "Cartão de crédito",
  "debit card": "Cartão de débito",
  deposit: "PIX",
  cash: "Dinheiro",
  "sales credit": "Crédito de venda",
  "balance due": "Saldo em aberto",
};

/**
 * O nome em PT-BR da forma, ou o nome cru do EVO quando não conhecemos.
 *
 * ⭐ Sem tradução, mostre o NOME QUE VEIO. É feio e é honesto — melhor que
 * inventar rótulo (§2.1 do CLAUDE.md).
 */
export function rotuloForma(name: string): string {
  return ROTULO_PT[normalizarForma(name)] ?? (name || "—");
}

/**
 * Toda forma que o EVO já mandou, declarada.
 *
 * ⚠️ Chave em minúscula e sem espaço nas pontas — o EVO manda «Credit card»,
 * mas a normalização protege de variação de caixa.
 *
 * ⭐ Medido em 09/09/2026 em DUAS tabelas, e as duas foram necessárias:
 *   · `evo_deposit_dump` (38.848 linhas) → cinco formas;
 *   · `evo_sales_dump`   ( 3.182 linhas) → as mesmas menos `Deposit`… MAIS
 *     `Balance due`, 162 linhas, R$ 24.270,30, que NÃO existe na primeira.
 *
 * 🔴 A sexta forma foi achada porque o congelado obrigou a conferir, e não
 * porque alguém desconfiou. Medir uma tabela e concluir sobre a integração é o
 * mesmo erro de ler um arquivo e concluir sobre a suíte (§1 do CLAUDE.md).
 */
const FORMAS_DECLARADAS: Record<string, DestinoForma> = {
  "credit card": { tipo: "linha", linha: "vendas" },
  "debit card": { tipo: "linha", linha: "vendas" },
  deposit: { tipo: "linha", linha: "vendas" },
  cash: { tipo: "linha", linha: "vendas" },
  "sales credit": {
    tipo: "fora",
    porque:
      "crédito de um pagamento aplicado a outra venda — o dinheiro já foi " +
      "contado na forma em que entrou",
  },
  // ⚠️ Até 15/09/2026 ficava FORA («saldo em aberto — o dinheiro não entrou»),
  // porque o DRE era por caixa. Com o regime de COMPETÊNCIA (decisão A, registro
  // 2026-09-15_1412) ele é a venda do mês que ficou devendo: o EVO não estorna —
  // cancelar um recebível pago gera um «Balance due» irmão com a dívida — e
  // medido em ago/26 (RDP) TODOS os 73 não recebidos da competência eram
  // Balance due. Entra em `vendas` (bruto); enquanto não for recebido, o
  // `agregarDump` o conta como «Inadimplência do mês» (dedução).
  "balance due": { tipo: "linha", linha: "vendas" },
};

/**
 * Os nomes exatos das formas declaradas, congelados.
 *
 * 🔴 Mexer nesta lista é afirmação grande nos DOIS sentidos: acrescentar é
 * dizer «esta forma existe e eu sei o que ela é»; tirar é dizer «esta forma
 * não existe mais». O teste que compara com este congelado força a segunda
 * leitura — foi assim que o congelado de `comparacao.ts` pegou, em 05/09, uma
 * remoção que ninguém tinha previsto.
 */
export const FORMAS_CONGELADAS = [
  "balance due",
  "cash",
  "credit card",
  "debit card",
  "deposit",
  "sales credit",
] as const;

/**
 * Casamento por SUBSTRING, para os agregadores.
 *
 * ⚠️ Estes dois são especulativos e estão marcados como tal de propósito:
 * medido em 09/09/2026, NENHUMA linha de `evo_deposit_dump` jamais teve
 * `payment_type` contendo «gympass», «wellhub» ou «totalpass». O repasse dos
 * agregadores chega por outro caminho. Mantidos porque não custam nada e
 * porque o dia em que o EVO mandar um assim, é melhor acertar do que avisar.
 */
const POR_SUBSTRING: { marca: string; linha: LinhaFaturamento }[] = [
  { marca: "gympass", linha: "gympass" },
  // Wellhub é o nome novo da Gympass (2024): vai na linha dela. Até 13/12/2026 caía na TotalPass (achado da varredura).
  { marca: "wellhub", linha: "gympass" },
  { marca: "totalpass", linha: "totalpass" },
];

/**
 * Onde esta forma de pagamento entra. Nunca chuta: o que não conhece, declara
 * que não conhece.
 */
export function destinoDaForma(name: string): DestinoForma {
  const n = normalizarForma(name);
  for (const { marca, linha } of POR_SUBSTRING) {
    if (n.includes(marca)) return { tipo: "linha", linha };
  }
  return FORMAS_DECLARADAS[n] ?? { tipo: "desconhecida" };
}

/** Rótulo em PT-BR para a coluna «linha sugerida» da prévia. */
export function rotuloDestino(d: DestinoForma): string {
  if (d.tipo === "linha") {
    return d.linha === "vendas" ? "Vendas" : d.linha === "gympass" ? "Gympass" : "Totalpass";
  }
  if (d.tipo === "fora") return "fora do faturamento";
  return "forma desconhecida — não lançada";
}
