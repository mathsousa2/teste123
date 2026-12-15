// Ficha única de cada FERRAMENTA M4. Ferramenta não é módulo: você abre, usa
// e fecha — não tem time, papel, rotina de fundo nem manifest próprio.
// Ao criar uma ferramenta nova, adicione a ficha AQUI e faça as telas
// consumirem daqui — não duplique nome/cor/rota.

export type ToolStatus = "active" | "soon";
export type ToolKey = "projetos" | "patio" | "bts" | "estudo";

export type ToolDef = {
  key: ToolKey;
  name: string;
  /** Uma linha, o que aparece no cartão fechado (09/12/2026). */
  resumo: string;
  /** A descrição completa, que aparece ao abrir os detalhes do cartão. */
  desc: string;
  status: ToolStatus;
  path: string;
  color: string;
  /** Ícone próprio em imagem (o da área, o mesmo da aba); sem ele, o de toolIcons. */
  iconeImagem?: string;
};

export const TOOLS: Record<ToolKey, ToolDef> = {
  // 11/11/2026: os estudos 3D dos terrenos entram como ferramenta, com o ícone
  // próprio dos Projetos (pedido do Gustavo). A lista mora em src/lib/projetos/lista.ts.
  projetos: {
    key: "projetos",
    name: "Projetos",
    resumo: "Estudos 3D dos terrenos.",
    desc: "Volumetria, vagas, cotas e layout de máquinas de cada terreno, em 3D.",
    status: "active",
    path: "/projetos",
    color: "#90D67C",
    iconeImagem: "/icons/projetos.svg",
  },
  patio: {
    key: "patio",
    name: "Pátio de Equipamentos",
    resumo: "Lista de máquinas do projeto.",
    desc: "Monta a lista de máquinas de um projeto novo, com análise e exportação.",
    status: "active",
    path: "/ferramentas/patio",
    color: "var(--brand-red-bright)",
    iconeImagem: "/icons/patio.svg",
  },
  bts: {
    key: "bts",
    name: "Simulador de BTS",
    resumo: "Simulação de built to suit.",
    desc: "Investimento do terreno e da obra, rateio entre players e aluguel proposto.",
    status: "active",
    path: "/ferramentas/bts",
    color: "var(--brand-red-bright)",
    iconeImagem: "/icons/bts.svg",
  },
  // 26/11/2026: estudo de ponto à la Geofusion, com bases públicas guardadas no banco (tabelas regiao_*).
  estudo: {
    key: "estudo",
    name: "Estudo de ponto",
    resumo: "Público e entorno do endereço.",
    desc: "Moradores, renda, crescimento, vendas de imóveis e entorno de um endereço, por raio ou a pé e de carro.",
    status: "active",
    path: "/ferramentas/estudo-de-ponto",
    color: "#90D67C",
    iconeImagem: "/icons/estudo-ponto.svg",
  },
};

export const TOOL_LIST: ToolDef[] = [TOOLS.projetos, TOOLS.estudo, TOOLS.patio, TOOLS.bts];

/** A ordem em que se abre uma unidade — a tela /ferramentas (09/12/2026, «do
 *  terreno à unidade montada»): estudo do ponto → projeto → BTS → equipamentos. */
export const TOOL_JORNADA: ToolDef[] = [TOOLS.estudo, TOOLS.projetos, TOOLS.bts, TOOLS.patio];
