/**
 * Convenções coletivas: o tipo comum de cláusula para a tela. Desde a D-57 (14/12/2026) as convenções são uma LISTA
 * ÚNICA da plataforma, por estado e por cargo — funções em convencoes.functions.ts, tela em Configurações ›
 * Convenções coletivas. A ligação por academia (m4_convencao_unidades, 0282) ficou sem uso e vazia (nada se apaga).
 * O regime tributário mora só na ficha da academia (m4_unidades.regime_tributario), por decisão do Gustavo em 14/12;
 * a tabela m4_regimes_tributarios da 0282 fica vazia e sem tela.
 */
export interface ClausulaTela {
  id: string;
  tipo: string;
  descricao: string;
  cargo: string | null;
  valor: number | null;
  percentual: number | null;
  unidade: string | null;
  clausula: string | null;
}
