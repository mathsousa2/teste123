import { describe, expect, it } from "vitest";
import {
  montarMatriz, montarMeuAcesso, papeisComuns, MODULOS_COM_PAPEL,
  type FontesDePapeis, type MinhasFontes,
} from "../pessoas";

const perfil = (id: string, nome: string) => ({ id, display_name: nome, email: `${id}@ex.com` });

/** Fontes completas e vazias — o ponto de partida de quase todo teste daqui. */
const vazias: FontesDePapeis = { perfis: [], finance: [], care: [], legal: [] };

describe("montarMatriz — junta as três tabelas de papel", () => {
  it("uma pessoa com papel nos três módulos vira uma linha só", () => {
    const m = montarMatriz({
      perfis: [perfil("u1", "Ana")],
      finance: [{ user_id: "u1", role: "manager" }],
      care: [{ user_id: "u1", role: "tecnico", unit_id: "aricanduva" }],
      legal: [{ user_id: "u1", role: "advogado", unit_id: null }],
    });
    expect(m?.pessoas).toHaveLength(1);
    expect(m?.pessoas[0].quantosModulos).toBe(3);
    expect(m?.pessoas[0].modulos.finance?.papel).toBe("manager");
    expect(m?.pessoas[0].modulos.care?.papel).toBe("tecnico");
    expect(m?.pessoas[0].modulos.legal?.papel).toBe("advogado");
  });

  it("o papel do Care e do Legal carrega as unidades; o do Finance não", () => {
    const m = montarMatriz({
      perfis: [perfil("u1", "Ana")],
      finance: [{ user_id: "u1", role: "manager" }],
      care: [{ user_id: "u1", role: "tecnico", unit_id: "aricanduva" }],
      legal: [],
    });
    // O Finance vale para a rede inteira — não tem unit_id na tabela.
    expect(m?.pessoas[0].modulos.finance?.unidades).toEqual([]);
    expect(m?.pessoas[0].modulos.care?.unidades)
      .toEqual([{ id: "aricanduva", nome: null }]);
  });

  it("duas linhas do mesmo módulo somam unidades, sem duplicar", () => {
    const m = montarMatriz({
      ...vazias,
      perfis: [perfil("u1", "Diego")],
      care: [
        { user_id: "u1", role: "tecnico", unit_id: "aricanduva" },
        { user_id: "u1", role: "tecnico", unit_id: "penha" },
        { user_id: "u1", role: "tecnico", unit_id: "aricanduva" },
      ],
    });
    expect(m?.pessoas[0].modulos.care?.unidades).toEqual([
      { id: "aricanduva", nome: null },
      { id: "penha", nome: null },
    ]);
  });

  it("`admin` em user_roles é admin do M4 — e continua sendo o papel do Finance", () => {
    const m = montarMatriz({
      ...vazias,
      perfis: [perfil("u1", "Gustavo")],
      finance: [{ user_id: "u1", role: "admin" }],
    });
    expect(m?.pessoas[0].adminM4).toBe(true);
    expect(m?.pessoas[0].modulos.finance?.papel).toBe("admin");
  });

  it("`manager` não é admin do M4", () => {
    const m = montarMatriz({
      ...vazias,
      perfis: [perfil("u1", "Ana")],
      finance: [{ user_id: "u1", role: "manager" }],
    });
    expect(m?.pessoas[0].adminM4).toBe(false);
  });

  it("pessoa sem papel nenhum fica FORA da matriz — ela é da fila, não do inventário", () => {
    const m = montarMatriz({ ...vazias, perfis: [perfil("u1", "Paula")] });
    expect(m?.pessoas).toEqual([]);
  });

  it("admin do M4 vem primeiro; o resto, em ordem alfabética de pt-BR", () => {
    const m = montarMatriz({
      ...vazias,
      perfis: [perfil("u1", "Zeca"), perfil("u2", "Ágata"), perfil("u3", "Bruno")],
      finance: [
        { user_id: "u1", role: "viewer" },
        { user_id: "u2", role: "viewer" },
        { user_id: "u3", role: "admin" },
      ],
    });
    expect(m?.pessoas.map((p) => p.nome)).toEqual(["Bruno", "Ágata", "Zeca"]);
  });
});

describe("montarMatriz — «não sei» não pode virar «não tem»", () => {
  it.each(["perfis", "finance", "care", "legal"] as const)(
    "se a consulta de %s falhou, a matriz inteira é null",
    (qual) => {
      const fontes: FontesDePapeis = {
        perfis: [perfil("u1", "Ana")],
        finance: [{ user_id: "u1", role: "manager" }],
        care: [],
        legal: [],
      };
      expect(montarMatriz({ ...fontes, [qual]: null })).toBeNull();
    },
  );

  it("mas fonte VAZIA sem erro é «ninguém tem esse acesso», não «não sei»", () => {
    const m = montarMatriz({
      ...vazias,
      perfis: [perfil("u1", "Ana")],
      finance: [{ user_id: "u1", role: "manager" }],
    });
    expect(m).not.toBeNull();
    expect(m?.porModulo.care).toBe(0);
    expect(m?.porModulo.legal).toBe(0);
  });
});

describe("montarMatriz — os números do topo saem das MESMAS linhas", () => {
  const m = montarMatriz({
    perfis: [perfil("u1", "Gustavo"), perfil("u2", "Ana"), perfil("u3", "Diego"), perfil("u4", "Paula")],
    finance: [
      { user_id: "u1", role: "admin" },
      { user_id: "u2", role: "manager" },
    ],
    care: [
      { user_id: "u1", role: "gerente_geral", unit_id: null },
      { user_id: "u3", role: "tecnico", unit_id: "penha" },
    ],
    legal: [{ user_id: "u1", role: "admin", unit_id: null }],
  });

  it("conta por módulo", () => {
    expect(m?.porModulo).toEqual({ finance: 2, care: 2, legal: 1 });
  });

  it("conta admins do M4", () => {
    expect(m?.adminsM4).toBe(1);
  });

  it("conta quem entra em um módulo só", () => {
    // Ana (só Finance) e Diego (só Care). Gustavo tem três; Paula não entra.
    expect(m?.emUmModuloSo).toBe(2);
  });

  it("o total da lista bate com quem tem papel — Paula não entra", () => {
    expect(m?.pessoas).toHaveLength(3);
  });
});

describe("papeisComuns — o filtro sem módulo escolhido", () => {
  it("devolve só os papéis que existem em mais de um módulo", () => {
    expect(papeisComuns({
      finance: ["admin", "manager", "viewer", "socio_investidor"],
      care: ["gerente_geral", "gerente_unidade", "lider", "tecnico", "professor", "estagiario"],
      legal: ["admin", "diretor", "gerente_geral", "gerente", "advogado", "socio_investidor"],
    })).toEqual(["admin", "gerente_geral", "socio_investidor"]);
  });

  it("papel que só existe num módulo fica de fora", () => {
    const r = papeisComuns({ finance: ["viewer"], care: ["tecnico"], legal: ["advogado"] });
    expect(r).toEqual([]);
  });

  it("não conta duas vezes o papel repetido dentro do mesmo módulo", () => {
    const r = papeisComuns({ finance: ["admin", "admin"], care: [], legal: [] });
    expect(r).toEqual([]);
  });
});

describe("MODULOS_COM_PAPEL", () => {
  it("são três: Human e Supply não guardam papel porque não foram lançados", () => {
    expect(MODULOS_COM_PAPEL).toEqual(["finance", "care", "legal"]);
  });
});

describe("o nome da unidade — porque UUID na tela é defeito, não detalhe", () => {
  /**
   * 🔴 Achado NA TELA em 06/09, depois de `/configuracoes` ir ao ar com dado
   * real: as linhas do Care mostravam `374810a6-8c97-49e4-9a81-d00dec7764ba` e
   * as do Legal mostravam `ari, rdp, tai`. São DUAS tabelas — `care_units` (id
   * uuid) e `units` (id é o código curto) — e eu não resolvia nenhuma.
   */
  const fontes: FontesDePapeis = {
    perfis: [perfil("u1", "Eric")],
    finance: [],
    care: [{ user_id: "u1", role: "gerente_unidade", unit_id: "uuid-1" }],
    legal: [{ user_id: "u1", role: "gerente", unit_id: "ari" }],
  };

  it("cada módulo resolve na SUA tabela — care_units e units não se misturam", () => {
    const m = montarMatriz(fontes, {
      care: { "uuid-1": "Aricanduva" },
      legal: { ari: "Aricanduva", rdp: "Rio das Pedras" },
    });
    expect(m?.pessoas[0].modulos.care?.unidades).toEqual([{ id: "uuid-1", nome: "Aricanduva" }]);
    expect(m?.pessoas[0].modulos.legal?.unidades).toEqual([{ id: "ari", nome: "Aricanduva" }]);
  });

  it("🔴 id que não resolve vira `nome: null` — não some, e não vira o id", () => {
    // As duas metades importam. Sumir faria a pessoa parecer ter menos acesso
    // do que tem; devolver o id põe UUID na tela, que é o defeito original.
    const m = montarMatriz(fontes, { care: {}, legal: {} });
    expect(m?.pessoas[0].modulos.care?.unidades).toEqual([{ id: "uuid-1", nome: null }]);
    expect(m?.pessoas[0].modulos.legal?.unidades).toEqual([{ id: "ari", nome: null }]);
  });

  it("🔴 a consulta de nomes falhar NÃO derruba a matriz", () => {
    // Nome de unidade é rótulo, não fato de acesso. Se `null` aqui derrubasse a
    // matriz como derruba em `fontes`, um rótulo indisponível esconderia a
    // resposta que a tela existe para dar.
    const m = montarMatriz(fontes, { care: null, legal: null });
    expect(m).not.toBeNull();
    expect(m?.pessoas).toHaveLength(1);
    expect(m?.pessoas[0].modulos.care?.unidades).toEqual([{ id: "uuid-1", nome: null }]);
  });

  it("sem o segundo argumento, a matriz continua montando", () => {
    // A resolução é opcional de propósito: quem só quer saber QUEM tem acesso
    // não precisa pagar duas consultas a mais.
    expect(montarMatriz(fontes)?.pessoas[0].modulos.care?.unidades)
      .toEqual([{ id: "uuid-1", nome: null }]);
  });

  it("o mapa do Care não resolve id do Legal, nem o contrário", () => {
    // Trocar os dois mapas de lugar é o erro fácil, e ele passaria despercebido
    // se ambos usassem a mesma chave. Aqui não resolve nada — e é isso que trava.
    const m = montarMatriz(fontes, {
      care: { ari: "Aricanduva" },
      legal: { "uuid-1": "Aricanduva" },
    });
    expect(m?.pessoas[0].modulos.care?.unidades[0].nome).toBeNull();
    expect(m?.pessoas[0].modulos.legal?.unidades[0].nome).toBeNull();
  });
});

describe("montarMeuAcesso — a pergunta que a pessoa faz sobre si mesma", () => {
  const minhas: MinhasFontes = {
    finance: [{ user_id: "u1", role: "manager" }],
    care: [
      { user_id: "u1", role: "tecnico", unit_id: "uuid-1" },
      { user_id: "u1", role: "tecnico", unit_id: "uuid-2" },
    ],
    legal: [],
  };

  it("junta os módulos em que eu entro, com as unidades nomeadas", () => {
    const m = montarMeuAcesso(minhas, {
      care: { "uuid-1": "Aricanduva", "uuid-2": "Penha" },
      legal: {},
    });
    expect(m?.quantosModulos).toBe(2);
    expect(m?.modulos.finance?.papel).toBe("manager");
    expect(m?.modulos.care?.unidades).toEqual([
      { id: "uuid-1", nome: "Aricanduva" },
      { id: "uuid-2", nome: "Penha" },
    ]);
    expect(m?.modulos.legal).toBeUndefined();
  });

  it("🔴 consulta que falha vira null — não «você não entra nesse módulo»", () => {
    // Na tela da PRÓPRIA pessoa esta frase é pior que na matriz: quem lê
    // «você não entra no M4 Care» sobre si mesmo para de tentar.
    expect(montarMeuAcesso({ ...minhas, care: null })).toBeNull();
    expect(montarMeuAcesso({ ...minhas, finance: null })).toBeNull();
    expect(montarMeuAcesso({ ...minhas, legal: null })).toBeNull();
  });

  it("quem não entra em nada devolve zero módulos — e não null", () => {
    // «Não entro em nenhum» é uma resposta legítima e diferente de «não sei».
    const m = montarMeuAcesso({ finance: [], care: [], legal: [] });
    expect(m).not.toBeNull();
    expect(m?.quantosModulos).toBe(0);
    expect(m?.adminM4).toBe(false);
  });

  it("`admin` no user_roles é admin do M4", () => {
    const m = montarMeuAcesso({ finance: [{ user_id: "u1", role: "admin" }], care: [], legal: [] });
    expect(m?.adminM4).toBe(true);
    expect(m?.modulos.finance?.papel).toBe("admin");
  });

  it("unidade sem nome não vira o id, nem some", () => {
    const m = montarMeuAcesso(minhas, { care: null, legal: null });
    expect(m?.modulos.care?.unidades).toEqual([
      { id: "uuid-1", nome: null },
      { id: "uuid-2", nome: null },
    ]);
  });
});

describe("estado da conta e convite parado — o que a tela precisa ANTES de oferecer o botão", () => {
  const fontes: FontesDePapeis = {
    perfis: [
      { id: "u1", display_name: "Ana", email: "Ana@Ex.com", status: "approved" },
      { id: "u2", display_name: "Bia", email: "bia@ex.com", status: "suspended" },
    ],
    finance: [{ user_id: "u1", role: "manager" }, { user_id: "u2", role: "viewer" }],
    care: [],
    legal: [],
  };

  it("o estado da conta atravessa a matriz — sem ele a tela oferece acesso a conta suspensa", () => {
    const m = montarMatriz(fontes);
    expect(m?.pessoas.find((p) => p.nome === "Ana")?.estadoDaConta).toBe("approved");
    expect(m?.pessoas.find((p) => p.nome === "Bia")?.estadoDaConta).toBe("suspended");
  });

  it("🔴 convite casa por e-mail e ignora maiúsculas — `Ana@Ex.com` acha `ana@ex.com`", () => {
    // O e-mail vem do convite digitado por uma pessoa e do perfil por outra.
    // Comparar sem normalizar erra em silêncio, e o erro é oferecer «conceder»
    // a quem já tem convite parado.
    const m = montarMatriz(fontes, undefined, {
      care: new Set(["ana@ex.com"]),
      legal: new Set(),
    });
    const ana = m?.pessoas.find((p) => p.nome === "Ana");
    expect(ana?.convitePendente.care).toBe(true);
    expect(ana?.convitePendente.legal).toBe(false);
  });

  it("🔴 `null` é «não conferi», e não «não há»", () => {
    const m = montarMatriz(fontes, undefined, { care: null, legal: null });
    const ana = m?.pessoas.find((p) => p.nome === "Ana");
    expect(ana?.convitePendente.care).toBeNull();
    expect(ana?.convitePendente.legal).toBeNull();
  });

  it("sem perguntar nada, também é `null` — ninguém pode ler isso como «não há»", () => {
    const ana = montarMatriz(fontes)?.pessoas.find((p) => p.nome === "Ana");
    expect(ana?.convitePendente.care).toBeNull();
  });

  it("⚠️ o Finance é sempre `false`, e isso é medido: ele não tem tabela de convite", () => {
    // `finance/convite.functions.ts` mexe em profiles, user_roles e
    // finance_emails — cria o acesso direto, sem quadro de convite.
    const m = montarMatriz(fontes, undefined, { care: null, legal: null });
    expect(m?.pessoas[0].convitePendente.finance).toBe(false);
  });

  it("convite que falha NÃO derruba a matriz — é ação, não fato de acesso", () => {
    const m = montarMatriz(fontes, undefined, { care: null, legal: null });
    expect(m).not.toBeNull();
    expect(m?.pessoas).toHaveLength(2);
  });

  it("perfil sem e-mail não casa com convite nenhum", () => {
    const m = montarMatriz(
      { ...fontes, perfis: [{ id: "u1", display_name: "Ana", email: null, status: "approved" }] },
      undefined,
      { care: new Set([""]), legal: new Set() },
    );
    expect(m?.pessoas[0].convitePendente.care).toBe(false);
  });
});
