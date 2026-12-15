/**
 * Áreas do «Trabalhe conosco», por porta — em ÁRVORE (12/11/2026).
 *
 * Um item pode abrir sub-itens quando marcado (Marketing → Social media…), e um
 * sub-item pode abrir outro nível (Agência → o que a agência oferece). A tela e
 * o servidor usam o MESMO caminho achatado: «Marketing › Agência › Videomaker».
 * É isso que vai para `m4_candidaturas.areas` (text[]), sem migration nova.
 */
export type NoArea = string | { nome: string; pergunta: string; filhos: readonly NoArea[] };

export const SEP = " › ";

// 12/11: «Designer» entra a pedido do Gustavo (vale para M4, prestador e agência).
const MARKETING_PESSOA = ["Social media", "Designer", "Videomaker", "Tráfego pago"] as const;

export const AREAS = {
  academia: [
    "Recepção",
    // 12/11: musculação × ginástica (coletivas) separadas; estágio à parte
    "Professor(a) de musculação",
    "Estágio em musculação",
    {
      nome: "Professor(a) de ginástica",
      pergunta: "Quais modalidades?",
      filhos: ["Dança", "Lutas", "Pilates coletivo", "Outras aulas coletivas"],
    },
    "Limpeza",
    "Manutenção",
    "Gestão da unidade",
    "Segurança",
    "Outros",
  ],
  // «Projetos e obras» fica fora (Gustavo, 11/11: «é em outro lugar»).
  // Comercial e Marketing entram em 12/11.
  m4: [
    "Financeiro",
    "Compras",
    "Comercial",
    { nome: "Marketing", pergunta: "Em que parte do marketing?", filhos: MARKETING_PESSOA },
    "Pessoas e RH",
    "Jurídico",
    "Tecnologia",
    "Outros",
  ],
  // 12/11: prestador entra em «Trabalhe conosco» (fornecedor fica à parte).
  // Agência é empresa → fica aqui, e abre «o que a agência oferece».
  prestador: [
    "Manutenção de equipamentos",
    "Elétrica",
    "Hidráulica",
    "Ar-condicionado",
    "Obras e reformas",
    "Limpeza",
    "Segurança",
    {
      nome: "Marketing",
      pergunta: "Que serviço de marketing?",
      filhos: [
        {
          nome: "Agência",
          pergunta: "O que a agência oferece?",
          filhos: MARKETING_PESSOA,
        },
        ...MARKETING_PESSOA,
      ],
    },
    "Outros",
  ],
} as const satisfies Record<string, readonly NoArea[]>;

export type Porta = keyof typeof AREAS;

export const nomeDo = (n: NoArea): string => (typeof n === "string" ? n : n.nome);

/** Todos os caminhos válidos de uma porta, achatados com SEP. */
export function caminhosValidos(porta: Porta): Set<string> {
  const out = new Set<string>();
  const anda = (nos: readonly NoArea[], prefixo: string) => {
    for (const n of nos) {
      const c = prefixo + nomeDo(n);
      out.add(c);
      if (typeof n !== "string") anda(n.filhos, c + SEP);
    }
  };
  anda(AREAS[porta], "");
  return out;
}

/** Um caminho só vale se o pai também estiver marcado (sem sub-item órfão). */
export function areasCoerentes(porta: Porta, areas: readonly string[]): boolean {
  const validos = caminhosValidos(porta);
  const marcadas = new Set(areas);
  return areas.every((a) => {
    if (!validos.has(a)) return false;
    const i = a.lastIndexOf(SEP);
    return i < 0 || marcadas.has(a.slice(0, i));
  });
}

/** Desmarcar um item tira junto tudo que está abaixo dele. */
export function alternarArea(areas: readonly string[], caminho: string): string[] {
  if (areas.includes(caminho))
    return areas.filter((a) => a !== caminho && !a.startsWith(caminho + SEP));
  return [...areas, caminho];
}
