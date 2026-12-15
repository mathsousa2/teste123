// Módulos que aparecem no /hub como «Em breve», mas ainda não existem no
// sistema (sem rota, manifesto nem permissão) — por isso ficam fora do
// MODULE_LIST do registry.ts, que alimenta PWA, favicon e acesso.
// Quando um deles ganhar telas, ele sai daqui e entra no registry.
//
// 09/12/2026 (Gustavo): M4 Alcance com nome, IA, cor e símbolo do brandbook
// (kit em ~/Downloads/M4 2/02. Logotipos/02. Módulos/06. Alcance); o módulo de
// comunicação ainda está com o designer, então entra neutro, «em criação».

export type ModuloPlanejado = {
  key: string;
  nome: string;
  desc: string;
  ia: string;
  /** Forma do ícone (usada como máscara, como os do registry). */
  icone: string;
  cor: string;
  corEscuro: string;
  /** Nome e identidade ainda em criação: o cartão leva a «faixa de obra». */
  emCriacao?: boolean;
};

export const MODULOS_PLANEJADOS: ModuloPlanejado[] = [
  {
    key: "alcance",
    nome: "M4 Alcance",
    desc: "Comercial e marketing.",
    ia: "Sagita",
    icone: "/marca/modulos/alcance.svg",
    cor: "#59831F",
    corEscuro: "#9BC85A",
  },
  {
    key: "comunicacao",
    nome: "Comunicação",
    desc: "Nome e identidade em criação.",
    ia: "em criação",
    icone: "/marca/modulos/em-criacao.svg",
    cor: "#5E7F86",
    corEscuro: "#9DBDC2",
    emCriacao: true,
  },
];
