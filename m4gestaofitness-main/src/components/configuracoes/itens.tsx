/**
 * Configurações (09/12/2026): os itens, os ícones M4 e as bolinhas do creme.
 *
 * Ícones: os oficiais do manual M4 (03. Sistema), versão preta, em
 * `public/marca/icones/` — os mesmos do mockup aprovado.
 */

export type ChaveItem =
  | "perfil"
  | "avisos"
  | "assessor"
  | "aparencia"
  | "empresa"
  | "pessoas"
  | "unidades"
  | "empresas"
  | "catalogo"
  | "indices"
  | "tabelas"
  | "convencoes"
  | "integracoes"
  | "backup";

export interface ItemConfig {
  k: ChaveItem;
  icone: string;
  nome: string;
  d: string;
  /** Parado esperando decisão: aparece, mas não abre. */
  emDecisao?: boolean;
  /** Fica para depois (decisão do Gustavo): o selo diz «em breve» no lugar de «em decisão». */
  emBreve?: boolean;
}

export interface GrupoConfig {
  k: "voce" | "empresa";
  nome: string;
  ex: string;
  itens: ItemConfig[];
}

const VOCE: ItemConfig[] = [
  { k: "perfil", icone: "pessoa", nome: "Meu perfil", d: "Nome, e-mail, senha e os seus módulos." },
  { k: "avisos", icone: "sino", nome: "Notificações", d: "O que chega por e-mail." },
  { k: "assessor", icone: "conversa", nome: "Matheus IV", d: "O assessor no WhatsApp e os conectores dele." },
  { k: "aparencia", icone: "contraste", nome: "Aparência", d: "Claro, escuro ou automático." },
];

const EMPRESA: ItemConfig[] = [
  // Gustavo 10/12/2026: «a m4 é empresa e não unidade» — ficha própria, fora de Unidades.
  // Gustavo 14/12/2026: «coloque empresa -> m4 dentro de Empresas» — a ficha da M4 virou a aba «M4» de Empresas e
  // marcas; a chave "empresa" continua aceita no endereço (abre essa aba).
  { k: "pessoas", icone: "pessoa-escudo", nome: "Pessoas e acessos", d: "Quem entra em cada módulo, e com que papel." },
  // Gustavo 11–12/12/2026: cadastro único de empresas (0243) — bancos, franqueadora, fornecedores, agregadores.
  { k: "empresas", icone: "documento-visto", nome: "Empresas e marcas", d: "A M4 e todas as empresas uma vez só (academias, franqueadora, bancos, fornecedores, agregadores), as marcas e os clientes." },
  { k: "unidades", icone: "grade", nome: "Unidades", d: "As academias, cada uma dentro da sua marca: empresa, endereço, franquia, sistema, banco e agregadores." },
  // Gustavo 10–11/12/2026: catálogo único (equipamentos, predial, móveis, utensílios) e cadastro único de marcas.
  { k: "catalogo", icone: "lista", nome: "Catálogo", d: "Tudo que uma unidade pode ter, e as marcas: fabricantes, fornecedores, franqueadoras, agregadores." },
  // Gustavo 14/12/2026 (D-50): índices oficiais lidos sozinhos do IBGE e do Banco Central; depois as tabelas da folha.
  { k: "indices", icone: "relogio", nome: "Índices oficiais", d: "IPCA, INPC, IGP-M e Selic lidos todo dia das fontes oficiais, para reajuste de aluguel e contrato." },
  { k: "tabelas", icone: "lista", nome: "Tabelas da folha", d: "INSS, IRRF, salário mínimo, salário-família, FGTS e vale-transporte, cada um com a lei de onde veio e desde quando vale." },
  // Gustavo 14/12/2026 (D-57): lista única de convenções, por estado e por cargo — não mora em cada academia.
  { k: "convencoes", icone: "documento-visto", nome: "Convenções coletivas", d: "Uma vez por estado: piso, reajuste e benefícios de cada categoria, e quais cargos seguem cada uma." },
  { k: "integracoes", icone: "baloes", nome: "Integrações", d: "Os sistemas de fora que conversam com o M4.", emDecisao: true },
  // Backup saiu da lista (Gustavo 10/12: «por enquanto pode tirar backup, só está ocupando espaço»). A chave e a
  // seção em configuracoes.tsx ficam, para voltar com uma linha quando houver backup do M4 de verdade.
];

/**
 * Quem vê o quê. A empresa só para quem administra o M4; o Matheus IV só
 * para quem o usa (admin configura o assessor; quem está liberado tem os
 * conectores). Quem não tem nenhum dos dois é «de fora».
 */
export function gruposPara(o: { admin: boolean; assessor: boolean }): GrupoConfig[] {
  const voce = VOCE.filter((i) => i.k !== "assessor" || o.assessor);
  const grupos: GrupoConfig[] = [
    { k: "voce", nome: "Você", ex: "Vale só para a sua conta, em todos os módulos.", itens: voce },
  ];
  if (o.admin) grupos.push({ k: "empresa", nome: "M4 Gestão Fitness", ex: "Vale para todos. Só quem administra vê.", itens: EMPRESA });
  return grupos;
}

export function IconeM4({ nome, pequeno }: { nome: string; pequeno?: boolean }) {
  return (
    <span className={`m4c-ci${pequeno ? " m4c-ci--sm" : ""}`} aria-hidden="true">
      <img src={`/marca/icones/${nome}.svg`} alt="" />
    </span>
  );
}

const CANTO: [number, number, number][] = [
  [8, 48, 2.4],
  [8, 72, 4.0],
  [8, 96, 5.6],
  [8, 120, 7.2],
  [8, 144, 8.8],
  [8, 168, 10.4],
  [8, 192, 12.0],
  [32, 48, 2.3],
  [32, 72, 3.8],
  [32, 96, 5.4],
  [32, 120, 6.9],
  [32, 144, 8.4],
  [32, 168, 9.7],
  [32, 192, 10.4],
  [56, 48, 1.9],
  [56, 72, 3.4],
  [56, 96, 4.8],
  [56, 120, 6.2],
  [56, 144, 7.5],
  [56, 168, 8.4],
  [56, 192, 8.8],
  [80, 72, 2.7],
  [80, 96, 4.0],
  [80, 120, 5.2],
  [80, 144, 6.2],
  [80, 168, 6.9],
  [80, 192, 7.2],
  [104, 96, 2.9],
  [104, 120, 4.0],
  [104, 144, 4.8],
  [104, 168, 5.4],
  [104, 192, 5.6],
  [128, 120, 2.7],
  [128, 144, 3.4],
  [128, 168, 3.8],
  [128, 192, 4.0],
  [152, 144, 1.9],
  [152, 168, 2.3],
  [152, 192, 2.4],
];

/** As bolinhas da constelação num canto de baixo do creme. */
export function BolinhasCanto({ direita }: { direita?: boolean }) {
  return (
    <svg className={`m4c-bolinhas${direita ? " m4c-bolinhas--dir" : ""}`} viewBox="0 0 240 200" aria-hidden="true" focusable="false">
      {CANTO.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
      ))}
    </svg>
  );
}
