// Regra pura de «quem tem acesso a quê no M4». Sem rede, sem Supabase — para
// poder ter teste. Quem busca é `pessoas.functions.ts`.
//
// 🔴 O problema que esta função resolve: os papéis vivem em TRÊS tabelas
// (`user_roles`, `care_user_roles`, `legal_user_roles`) e nenhuma tela hoje
// responde a pergunta inteira. `/contas/usuarios` mostra uma, `/acordo/usuarios`
// mostra outra, e ninguém vê a linha completa de uma pessoa.

/** Os módulos que hoje guardam papel. Human e Supply não foram lançados. */
export const MODULOS_COM_PAPEL = ["finance", "care", "legal"] as const;
export type ModuloComPapel = (typeof MODULOS_COM_PAPEL)[number];

/** Uma linha de `user_roles`: papel do app, sem unidade. */
export interface LinhaPapelGlobal {
  user_id: string;
  role: string;
}

/** Uma linha de `care_user_roles` / `legal_user_roles`: papel POR UNIDADE. */
export interface LinhaPapelPorUnidade {
  user_id: string;
  role: string;
  unit_id: string | null;
}

/** O mínimo de `profiles` que a matriz precisa para nomear a linha. */
export interface LinhaPerfil {
  id: string;
  display_name: string | null;
  email: string | null;
  status?: string | null;
}

/**
 * O que cada consulta devolveu. 🔴 `null` NÃO é lista vazia: é «a consulta
 * falhou». O §3 do CLAUDE.md: «consulta que falha não vira lista vazia».
 */
export interface FontesDePapeis {
  perfis: LinhaPerfil[] | null;
  finance: LinhaPapelGlobal[] | null;
  care: LinhaPapelPorUnidade[] | null;
  legal: LinhaPapelPorUnidade[] | null;
}

/**
 * Uma unidade do papel. 🔴 Guarda o `id` E o nome, e `nome: null` quer dizer
 * «não consegui identificar esta unidade» — não «unidade sem nome».
 *
 * Por que não é `string[]` de nomes: o `unit_id` do Care é um UUID
 * (`374810a6-…`, de `care_units`) e o do Legal é um código curto (`ari`, de
 * `units`). Devolver o id cru põe UUID na tela do usuário — o defeito que o
 * §3.1 do CLAUDE.md registra: «o rótulo virava o nome da coluna do banco».
 * Devolver só o nome apagaria a unidade quando o nome não resolvesse, e aí a
 * pessoa pareceria ter menos acesso do que tem.
 */
export interface Unidade {
  id: string;
  /** `null` = não identificada. A tela DIZ isso, não imprime o id. */
  nome: string | null;
}

/**
 * De onde sai o nome de cada unidade. São DUAS tabelas, não uma:
 *   · Care  → `care_units.id` (uuid) → `care_units.name`
 *   · Legal → `units.id` (código curto) → `units.name`
 *
 * 🔴 `null` aqui é «a consulta de nomes falhou», e NÃO derruba a matriz: nome
 * de unidade é rótulo, não fato de acesso. Quem tem acesso continua verdadeiro
 * mesmo sem o rótulo — e a tela diz «não identificada» em vez de sumir com a
 * unidade ou imprimir o id.
 */
export interface NomesDeUnidade {
  care: Record<string, string> | null;
  legal: Record<string, string> | null;
}

/**
 * Quem tem convite PARADO em cada módulo, por e-mail em minúsculas.
 *
 * 🔴 Por e-mail e não por `user_id`: convite existe antes da conta, então é o
 * e-mail que o identifica. `care_invites` e `legal_invites` guardam o e-mail.
 *
 * ⚠️ O M4 Finance NÃO tem tabela de convite — `convite.functions.ts` mexe em
 * `profiles`, `user_roles` e `finance_emails`, e cria o acesso direto. Por isso
 * ele não aparece aqui: ausência medida, não esquecimento.
 *
 * `null` = a consulta falhou. Como as unidades, isso NÃO derruba a matriz —
 * convite parado muda a AÇÃO oferecida, não o fato de quem tem acesso.
 */
export interface ConvitesPendentes {
  care: Set<string> | null;
  legal: Set<string> | null;
}

export interface PapelEmModulo {
  papel: string;
  /** Vazio no Finance, que vale para a rede inteira. */
  unidades: Unidade[];
}

export interface PessoaComAcesso {
  userId: string;
  nome: string | null;
  email: string | null;
  /**
   * `profiles.status` — o enum `account_status`. 🔴 Conta suspensa ou negada
   * não recebe acesso, e a tela precisa saber disso ANTES de oferecer o botão:
   * o que IMPEDE vem antes do que se quer fazer (ver `conceder.ts`).
   */
  estadoDaConta: string | null;
  /**
   * Convite parado, por módulo. `true` há, `false` não há, `null` não deu para
   * saber — e a tela diz «não conferi» em vez de oferecer uma ação que pode
   * duplicar um convite que já saiu.
   */
  convitePendente: Partial<Record<ModuloComPapel, boolean | null>>;
  /**
   * `user_roles.role = 'admin'` é o admin do APP, não do Finance: o Legal também
   * o consulta, via `has_role(auth.uid(), 'admin')`. Por isso ele aparece numa
   * coluna própria — e o mesmo papel segue valendo como papel do Finance.
   */
  adminM4: boolean;
  modulos: Partial<Record<ModuloComPapel, PapelEmModulo>>;
  /** Em quantos módulos esta pessoa entra. */
  quantosModulos: number;
}

export interface MatrizDeAcesso {
  pessoas: PessoaComAcesso[];
  /**
   * As unidades de cada módulo, para a tela poder OFERECER escolha ao conceder.
   * Sai dos mesmos mapas que nomeiam as unidades — uma fonte, não duas.
   *
   * ⚠️ Lista vazia quer dizer «não deu para saber quais são», e a tela não pode
   * oferecer concessão por unidade sem elas: o servidor recusaria, e a pessoa
   * levaria um erro em vez de uma explicação.
   */
  unidadesPorModulo: { care: Unidade[]; legal: Unidade[] };
  /** Quantas pessoas entram em cada módulo — o número dos chips de filtro. */
  porModulo: Record<ModuloComPapel, number>;
  adminsM4: number;
  /** Acesso a exatamente um módulo: estreito, de propósito ou por esquecimento. */
  emUmModuloSo: number;
}

/** Agrupa papéis por pessoa, juntando unidades quando a mesma se repete. */
function agrupar(
  linhas: LinhaPapelPorUnidade[],
  nomes: Record<string, string> | null | undefined,
): Map<string, PapelEmModulo> {
  // `nomes` ausente ou `null` → não houve como identificar nenhuma. Não é o
  // mesmo que «não tem unidade»: a unidade continua na lista, sem nome.
  const nomeDe = (id: string): string | null => nomes?.[id] ?? null;

  const fora = new Map<string, PapelEmModulo>();
  for (const l of linhas) {
    const atual = fora.get(l.user_id);
    if (!atual) {
      fora.set(l.user_id, {
        papel: l.role,
        unidades: l.unit_id ? [{ id: l.unit_id, nome: nomeDe(l.unit_id) }] : [],
      });
      continue;
    }
    // Mesma pessoa com mais de uma linha no módulo: as unidades somam. O papel
    // mostrado é o da primeira linha — a tela de detalhe é que abre o resto.
    if (l.unit_id && !atual.unidades.some((u) => u.id === l.unit_id)) {
      atual.unidades.push({ id: l.unit_id, nome: nomeDe(l.unit_id) });
    }
  }
  return fora;
}

/**
 * Monta a matriz pessoa × módulo.
 *
 * 🔴 Devolve `null` se QUALQUER fonte falhou. Uma matriz montada com uma
 * consulta a menos não é uma matriz incompleta — é uma matriz que MENTE: a
 * célula vazia diria «esta pessoa não tem acesso ao Care» quando a verdade é
 * «não deu para saber». Numa tela de controle de acesso, essa diferença é a
 * própria razão da tela existir.
 *
 * Pessoa sem papel nenhum fica de fora: ela pertence à fila de pendências, não
 * ao inventário de quem entra.
 */
export function montarMatriz(
  fontes: FontesDePapeis,
  nomes?: NomesDeUnidade,
  convites?: ConvitesPendentes,
): MatrizDeAcesso | null {
  const { perfis, finance, care, legal } = fontes;
  if (!perfis || !finance || !care || !legal) return null;

  const porPessoaFinance = new Map<string, string>();
  for (const l of finance) if (!porPessoaFinance.has(l.user_id)) porPessoaFinance.set(l.user_id, l.role);
  // ⚠️ Os nomes NÃO entram na guarda acima de propósito: rótulo que falha não
  // pode esconder fato de acesso.
  const porPessoaCare = agrupar(care, nomes?.care);
  const porPessoaLegal = agrupar(legal, nomes?.legal);

  const pessoas: PessoaComAcesso[] = [];
  for (const p of perfis) {
    const modulos: PessoaComAcesso["modulos"] = {};
    const papelFinance = porPessoaFinance.get(p.id);
    if (papelFinance) modulos.finance = { papel: papelFinance, unidades: [] };
    const c = porPessoaCare.get(p.id);
    if (c) modulos.care = c;
    const l = porPessoaLegal.get(p.id);
    if (l) modulos.legal = l;

    const quantosModulos = MODULOS_COM_PAPEL.filter((m) => modulos[m]).length;
    if (quantosModulos === 0) continue;

    // ⚠️ `convites` ausente e `convites.care` `null` dizem coisas diferentes:
    // «ninguém perguntou» e «perguntei e não deu». As duas viram `null` na
    // pessoa, porque para a tela as duas significam «não conferi» — o que ela
    // NÃO pode fazer é transformar qualquer uma delas em «não há convite».
    const emailNormalizado = (p.email ?? "").trim().toLowerCase();
    const temConvite = (lista: Set<string> | null | undefined): boolean | null =>
      lista == null ? null : emailNormalizado !== "" && lista.has(emailNormalizado);

    pessoas.push({
      userId: p.id,
      nome: p.display_name,
      email: p.email,
      estadoDaConta: p.status ?? null,
      convitePendente: {
        // O Finance não tem convite: `false` aqui é medido, não suposto.
        finance: false,
        care: temConvite(convites?.care),
        legal: temConvite(convites?.legal),
      },
      adminM4: papelFinance === "admin",
      modulos,
      quantosModulos,
    });
  }

  // Admin do M4 primeiro, depois alfabético: numa tela de acesso, quem pode
  // tudo é a informação que muda o que a pessoa faz depois de ler.
  pessoas.sort((a, b) => {
    if (a.adminM4 !== b.adminM4) return a.adminM4 ? -1 : 1;
    return (a.nome ?? a.email ?? "").localeCompare(b.nome ?? b.email ?? "", "pt-BR");
  });

  const lista = (r: Record<string, string> | null | undefined): Unidade[] =>
    r == null
      ? []
      : Object.entries(r)
          .map(([id, nome]) => ({ id, nome }))
          .sort((a, b) => (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR"));

  return {
    pessoas,
    unidadesPorModulo: { care: lista(nomes?.care), legal: lista(nomes?.legal) },
    porModulo: {
      finance: pessoas.filter((p) => p.modulos.finance).length,
      care: pessoas.filter((p) => p.modulos.care).length,
      legal: pessoas.filter((p) => p.modulos.legal).length,
    },
    adminsM4: pessoas.filter((p) => p.adminM4).length,
    emUmModuloSo: pessoas.filter((p) => p.quantosModulos === 1).length,
  };
}

/**
 * O acesso de UMA pessoa — a dela mesma, na tela «Meus módulos».
 *
 * 🔴 Por que não é `montarMatriz` filtrada: a matriz lê `profiles` inteiro, e
 * quem não administra o M4 pode não ter permissão para isso. Ler as próprias
 * linhas é outra pergunta, e é a única que toda pessoa pode fazer sobre si.
 */
export interface MeuAcesso {
  adminM4: boolean;
  modulos: Partial<Record<ModuloComPapel, PapelEmModulo>>;
  /** Em quantos módulos eu entro. */
  quantosModulos: number;
}

/** O que as consultas do próprio acesso devolveram. `null` = a consulta falhou. */
export interface MinhasFontes {
  finance: LinhaPapelGlobal[] | null;
  care: LinhaPapelPorUnidade[] | null;
  legal: LinhaPapelPorUnidade[] | null;
}

/**
 * 🔴 Mesma disciplina da matriz: se qualquer consulta falhou, devolve `null`.
 * A tela então diz «não consegui ler» — porque a alternativa é mostrar «você
 * não entra no M4 Care» para alguém que entra, e essa frase, na tela da própria
 * pessoa, faz ela parar de tentar.
 */
export function montarMeuAcesso(
  fontes: MinhasFontes,
  nomes?: NomesDeUnidade,
): MeuAcesso | null {
  const { finance, care, legal } = fontes;
  if (!finance || !care || !legal) return null;

  // As linhas já vêm filtradas pela pessoa; o `user_id` é o mesmo em todas e
  // serve só para reusar `agrupar`, que trabalha por pessoa.
  const eu = finance[0]?.user_id ?? care[0]?.user_id ?? legal[0]?.user_id ?? "eu";
  const comDono = (l: LinhaPapelPorUnidade[]) => l.map((x) => ({ ...x, user_id: eu }));

  const modulos: MeuAcesso["modulos"] = {};
  const papelFinance = finance[0]?.role;
  if (papelFinance) modulos.finance = { papel: papelFinance, unidades: [] };
  const c = agrupar(comDono(care), nomes?.care).get(eu);
  if (c) modulos.care = c;
  const l = agrupar(comDono(legal), nomes?.legal).get(eu);
  if (l) modulos.legal = l;

  return {
    adminM4: papelFinance === "admin",
    modulos,
    quantosModulos: MODULOS_COM_PAPEL.filter((m) => modulos[m]).length,
  };
}

/**
 * Os papéis que existem em MAIS DE UM módulo — os únicos que fazem sentido
 * filtrar sem escolher módulo antes. Sai dos enums, não de lista escrita à mão:
 * enum novo entra aqui sozinho.
 */
export function papeisComuns(porModulo: Record<ModuloComPapel, readonly string[]>): string[] {
  const conta = new Map<string, number>();
  for (const m of MODULOS_COM_PAPEL) {
    for (const papel of new Set(porModulo[m])) {
      conta.set(papel, (conta.get(papel) ?? 0) + 1);
    }
  }
  return [...conta.entries()].filter(([, n]) => n > 1).map(([papel]) => papel).sort();
}
