// Lista dos estudos de projeto, por terreno — a página /projetos lê daqui.
// Criada em 11/11/2026 com as rotas que existiam (src/routes/projetos.*.tsx) e
// os títulos que cada uma já declarava no <head>. Projeto novo = linha nova.
// A PRIMEIRA versão de cada terreno é a principal (a do link de sempre).

export type VersaoProjeto = { nome: string; caminho: string };
export type TerrenoProjeto = { terreno: string; versoes: VersaoProjeto[] };

export const PROJETOS: TerrenoProjeto[] = [
  {
    terreno: "Mercês",
    versoes: [
      { nome: "Com subsolo", caminho: "/projetos/merces" },
      { nome: "Sem subsolo", caminho: "/projetos/merces2" },
      { nome: "Mercês Pharma", caminho: "/projetos/mercespharma" },
      { nome: "Croqui", caminho: "/projetos/merces-croqui" },
    ],
  },
  {
    terreno: "Santana",
    versoes: [
      { nome: "Santana", caminho: "/projetos/santana" },
      { nome: "Só o terreno", caminho: "/projetos/santana-terreno" },
    ],
  },
  {
    terreno: "Jabaquara",
    versoes: [
      { nome: "Jabaquara", caminho: "/projetos/jabaquara" },
      { nome: "Jabaquara 2", caminho: "/projetos/jabaquara2" },
    ],
  },
  {
    terreno: "Vila Prudente",
    versoes: [
      { nome: "Vila Prudente", caminho: "/projetos/vilaprudente" },
      { nome: "Vila Prudente 2", caminho: "/projetos/vilaprudente2" },
      { nome: "Expandido", caminho: "/projetos/vpexpandido" },
      { nome: "Anexo 1.961", caminho: "/projetos/vilaprudenteanexo" },
      { nome: "Terreno +8,5 m", caminho: "/projetos/vilaprudentemais85" },
      { nome: "Meia esquina", caminho: "/projetos/vilaprudentemeiaesquina" },
      { nome: "Meia esquina v2", caminho: "/projetos/vilaprudentemeiaesquinav2" },
      {
        nome: "Meia esquina invertida",
        caminho: "/projetos/vilaprudentemeiaesquinainvertida",
      },
      { nome: "Portal da entrada", caminho: "/projetos/vilaprudenteportal" },
    ],
  },
  {
    terreno: "Petrópolis",
    versoes: [{ nome: "Petrópolis", caminho: "/projetos/shopping" }],
  },
];
