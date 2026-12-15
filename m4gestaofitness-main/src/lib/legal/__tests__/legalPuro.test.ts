import { describe, expect, it } from "vitest";
import { somarPaginasPorContrato, totalPaginasDoContrato } from "../paginas.server";
import { escolherCadeiaPorExtra } from "../contratosQuery";
import {
  ehConflitoOrdem, ehDuplicado, ehViolacaoUnica,
  decidirDepoisDaRemocao, fichaComPendencia, mensagemSePrincipalDuplicado, PERFIL_FICHA,
  blocoEstadoCadeia, textoAreaSoltar, papelPadrao, podeEnviar, podeEnviarArquivo, proximaOrdemDe, linkLeituraValido, expiraEmISO, SEGUNDOS_LINK_LEITURA, SEGUNDOS_LINK_VISUALIZACAO, temPendenciaSemPrincipal, marcaLegal, avisoSemPrincipal, avisoDeDuplicata, caminhoDaCadeia,
  type EstadoContrato,
} from "../upload";
import {
  alvosDoLote, andamentoConferencia, classeConfianca, ordenarCampos,
  procedencia, rotuloBotaoLote, rotuloCampo, temCitacao, textoExtraidoEm, urlComPagina,
  valorExibido,
} from "../ficha";
import { mesDoPagamento, stepsEsperados, frasesDoVeredito, type Faixa } from "../escalonamento";
import { plural, contar } from "../plural";
import { vereditoDoContrato } from "../veredito";
import { compararCampo, CAMPOS_COMPARADOS, SEM_CONTRAPARTE, avisoDeLimites, listarPT, dataPT, numeroDaNotificacao } from "../comparacao";
import { somaValoresMensais, textoDaSoma, conferidosDaCadeia, avisoDeReleitura } from "../contagem";

const erro = (constraint: string) => ({
  code: "23505",
  message: `duplicate key value violates unique constraint "${constraint}"`,
});

describe("somarPaginasPorContrato", () => {
  it("documento sem página conta zero", () => {
    const docs = [{ id: "d1", contrato_id: "c1" }, { id: "d2", contrato_id: "c1" }];
    expect(somarPaginasPorContrato(docs, { d1: 3 })).toEqual({ c1: 3 });
  });

  it("contrato sem documento não aparece no mapa", () => {
    expect(somarPaginasPorContrato([], { d1: 5 })).toEqual({});
  });

  it("soma documentos da mesma cadeia e separa cadeias", () => {
    const docs = [
      { id: "d1", contrato_id: "c1" },
      { id: "d2", contrato_id: "c1" },
      { id: "d3", contrato_id: "c2" },
    ];
    expect(somarPaginasPorContrato(docs, { d1: 2, d2: 4, d3: 7 })).toEqual({ c1: 6, c2: 7 });
  });
});

describe("totalPaginasDoContrato", () => {
  it("documento com paginas nulo deixa o total em null", () => {
    expect(totalPaginasDoContrato([{ paginas: 4 }, { paginas: null }])).toBeNull();
  });

  it("cadeia sem documento é null", () => {
    expect(totalPaginasDoContrato([])).toBeNull();
  });

  it("todos conhecidos somam", () => {
    expect(totalPaginasDoContrato([{ paginas: 4 }, { paginas: 14 }])).toBe(18);
  });
});

describe("reconhecimento de índices únicos", () => {
  it("cada helper reconhece só o seu índice", () => {
    const ordem = erro("legal_documentos_ordem_uq");
    const sha = erro("legal_documentos_sha_uq");
    const principal = erro("legal_documentos_principal_uq");
    const extraVivo = erro("legal_contratos_extra_vivo_uq");

    for (const e of [ordem, sha, principal, extraVivo]) expect(ehViolacaoUnica(e)).toBe(true);

    expect(ehConflitoOrdem(ordem)).toBe(true);
    expect(ehConflitoOrdem(sha)).toBe(false);
    expect(ehConflitoOrdem(principal)).toBe(false);

    expect(ehDuplicado(sha)).toBe(true);
    expect(ehDuplicado(ordem)).toBe(false);
    expect(ehDuplicado(principal)).toBe(false);

    expect(mensagemSePrincipalDuplicado(principal, PERFIL_FICHA.locacao)).toMatch(/Aditivo ou Anexo/);
    expect(mensagemSePrincipalDuplicado(principal, PERFIL_FICHA.iptu)).toMatch(/Boleto, Comprovante ou Anexo/);
    expect(mensagemSePrincipalDuplicado(ordem, PERFIL_FICHA.locacao)).toBeNull();
    expect(mensagemSePrincipalDuplicado(sha, PERFIL_FICHA.locacao)).toBeNull();
  });

  it("erro comum não é violação de único", () => {
    expect(ehViolacaoUnica({ code: "23503", message: "foreign key violation" })).toBe(false);
  });
});

describe("marcaLegal", () => {
  const base = { contratoId: "c1", paginasLidas: 0, paginasTotal: null, ocrErro: null, documentos: 2 } as const;

  it("sem cadeia a marca é discreta e a ação é importar", () => {
    const m = marcaLegal(null);
    expect(m.discreta).toBe(true);
    expect(m.badge).toBe(false);
    expect(m.acao).toBe("importar");
    expect(m.opacidade).toBe(0.72);
  });

  describe("degraus não lidos — o selo que não pode mentir", () => {
    const conferido = { ...base, status: "conferido" } as const;
    const tudoConfere = {
      resumo: { confere: 4, diverge: 0, comparaveis: 4 },
      divergencias: [] as string[],
      semRegime: false,
    };

    it("sem aviso, tudo conferindo, o prêmio sai: halo e opacidade cheia", () => {
      const m = marcaLegal({ ...conferido, veredito: tudoConfere });
      expect(m).toMatchObject({ conciliado: true, halo: true, opacidade: 1, badge: false });
    });

    it("com aviso, tudo conferindo, «conciliado» fica indisponível", () => {
      const m = marcaLegal({ ...conferido, faixasAviso: "degraus não ancorados", veredito: tudoConfere });
      expect(m.conciliado).toBe(false);
      expect(m.halo).toBe(false);
      expect(m.opacidade).toBe(0.75);
      expect(m.badge).toBe(true);
      expect(m.badgeTexto).toBe("!");
      expect(m.titulo).toBe("Degraus não lidos — não dá para conciliar");
      expect(m.avisoFaixas).toBeTruthy();
    });

    it("aviso só de espaço em branco não conta", () => {
      expect(marcaLegal({ ...conferido, faixasAviso: "   ", veredito: tudoConfere }).conciliado).toBe(true);
    });

    it("divergência concreta ganha da incerteza", () => {
      const m = marcaLegal({
        ...conferido,
        faixasAviso: "degraus não ancorados",
        veredito: {
          resumo: { confere: 3, diverge: 1, comparaveis: 4 },
          divergencias: ["Aluguel mensal: o contrato diz X, o cadastro tem Y"],
          semRegime: false,
        },
      });
      expect(m.titulo).toBe("Não concilia · 1 divergência");
      expect(m.badgeTexto).toBe("1");
      expect(m.avisoFaixas).toBeTruthy();
    });

    it("antes de conferido o aviso não muda nada", () => {
      const m = marcaLegal({ ...base, status: "lido", faixasAviso: "degraus não ancorados" });
      expect(m.titulo).toBe("Lido, ainda não conferido");
      expect(m.badge).toBe(false);
    });
  });

  describe("a extração falhou — «lido» não quer dizer «com os campos»", () => {
    const TITULO = "Lido, sem os campos";
    const FRASE =
      "Li o documento, mas não consegui preencher os campos. Ninguém foi avisado automaticamente — para tentar de novo, use «Reenviar para leitura» em Documentos, na ficha do contrato. Se a ficha mostrar valores, são de uma leitura anterior.";

    it("lido com a extração em erro troca o texto e acende o badge", () => {
      const m = marcaLegal({ ...base, status: "lido", extracaoStatus: "erro" });
      expect(m.titulo).toBe(TITULO);
      expect(m.frase).toBe(FRASE);
      expect(m.badge).toBe(true);
    });

    it("conferido com a extração em erro diz exatamente a mesma coisa", () => {
      const m = marcaLegal({ ...base, status: "conferido", extracaoStatus: "erro" });
      expect(m.titulo).toBe(TITULO);
      expect(m.frase).toBe(FRASE);
    });

    /**
     * 🔴 ARAME DE TROPEÇO — não trava a redação, trava as duas AFIRMAÇÕES que
     * a frase não pode fazer. Ela já fez as duas, de 06/09 a 07/09:
     *
     *   «Não precisa reenviar — quem cuida disso já foi avisado.»
     *
     * Medido em 07/09: ninguém é avisado. Não existe Resend, e-mail, webhook ou
     * notificação ligada a falha de extração, nem no app nem no worker — o
     * `legal_worker_extrair_concluir` só faz `update` na linha, e o
     * `agenda-leitor.js` escreve em `stdout`.
     *
     * A segunda metade era pior que a primeira: «não precisa reenviar»
     * convencia quem podia curar a cadeia a não fazer nada. Uma afirmação falsa
     * que também SUPRIME a correção.
     *
     * ⚠️ Reescrever a frase é permitido — é o que este arame deixa passar. O
     * que ele não deixa passar é ela voltar a prometer aviso ou a desestimular
     * o reenvio. Se um aviso de verdade for construído um dia, este teste muda
     * junto, e o commit que o mudar tem de apontar o código que avisa.
     */
    it("🔴 a frase NÃO promete que alguém foi avisado", () => {
      const f = marcaLegal({ ...base, status: "lido", extracaoStatus: "erro" }).frase;
      expect(f).not.toMatch(/(já|ja) foi avisad/i);
      expect(f).not.toMatch(/quem cuida disso/i);
      expect(f).not.toMatch(/(estamos|estou) (cuidando|resolvendo)/i);
    });

    it("🔴 a frase NÃO desestimula o reenvio — era ela que suprimia a correção", () => {
      const f = marcaLegal({ ...base, status: "lido", extracaoStatus: "erro" }).frase;
      expect(f).not.toMatch(/n(ã|a)o precisa reenviar/i);
      expect(f).not.toMatch(/n(ã|a)o (é|e) preciso reenviar/i);
    });

    it("⭐ e ela NOMEIA a saída, que é a única coisa que a pessoa pode fazer", () => {
      // `reenviarParaLeitura` só é oferecida em `DocumentosDaCadeia`. Até 14/12 o
      // componente existia apenas na LISTA; desde o desenho de 14/12 mora na FICHA,
      // no bloco «Documentos» (`src/components/legal/DocumentosDaCadeia.tsx`).
      const f = marcaLegal({ ...base, status: "lido", extracaoStatus: "erro" }).frase;
      expect(f).toMatch(/reenviar para leitura/i);
      expect(f).toMatch(/documentos, na ficha do contrato/i);
      expect(f).not.toMatch(/lista de contratos/i);
    });

    it("extração em «ok» não muda uma palavra do texto de sempre", () => {
      const m = marcaLegal({ ...base, status: "lido", extracaoStatus: "ok" });
      expect(m.titulo).toBe("Lido, ainda não conferido");
      expect(m.frase).toBe("O texto foi lido. Nada foi comparado com este cadastro.");
    });

    // O arame do campo opcional: quem monta `EstadoContrato` sem ele — e é a
    // maioria — tem de ver a tela de sempre, nunca a de falha.
    it("sem o campo, o texto é idêntico ao de «ok»", () => {
      const m = marcaLegal({ ...base, status: "lido" });
      expect(m.titulo).toBe("Lido, ainda não conferido");
      expect(m.frase).toBe("O texto foi lido. Nada foi comparado com este cadastro.");
    });

    // O ramo 5 da conciliação diria «Conciliado com o documento» em cima de um
    // veredito calculado com campos de uma leitura anterior — a pior frase que
    // esta tela pode dizer, porque é a única que afirma que está tudo certo.
    it("nem um veredito que conciliaria arranca a conciliação daqui", () => {
      const m = marcaLegal({
        ...base,
        status: "conferido",
        extracaoStatus: "erro",
        veredito: {
          resumo: { confere: 4, diverge: 0, comparaveis: 4 },
          divergencias: [],
          semRegime: false,
        },
      });
      expect(m.titulo).toBe(TITULO);
      expect(m.conciliado).toBe(false);
      expect(m.halo).toBe(false);
    });

    // Em «lendo» a leitura está acontecendo agora, e um erro de extração ali é
    // de um ciclo anterior: o caso não pode vazar para fora de lido/conferido.
    it("em «lendo» o caso não vaza", () => {
      expect(marcaLegal({ ...base, status: "lendo", extracaoStatus: "erro" }).titulo)
        .toBe("Lendo o documento");
    });
  });

  it("os véus sobem com o estado e nenhum chega a 1", () => {
    expect(marcaLegal({ ...base, status: "recebido" }).opacidade).toBe(0.32);
    expect(marcaLegal({ ...base, status: "lendo" }).opacidade).toBe(0.32);
    expect(marcaLegal({ ...base, status: "lido" }).opacidade).toBe(0.5);
    expect(marcaLegal({ ...base, status: "conferido" }).opacidade).toBe(0.75);
    for (const status of ["recebido", "lendo", "lido", "conferido", "arquivado", "erro"] as const) {
      expect(marcaLegal({ ...base, status }).opacidade).toBeLessThan(1);
    }
  });

  it("três coisas acendem o badge: falha de leitura, falta do principal e extração em erro", () => {
    expect(marcaLegal({ ...base, status: "erro", ocrErro: "PDF sem texto" }).badge).toBe(true);
    expect(marcaLegal({ ...base, status: "lido" }).badge).toBe(false);
    expect(marcaLegal({ ...base, status: "lido", semContratoPrincipal: true }).badge).toBe(true);
    expect(marcaLegal({ ...base, status: "lido", extracaoStatus: "erro" }).badge).toBe(true);
  });

  it("arquivado fica discreto e conferido não promete comparação com o cadastro", () => {
    expect(marcaLegal({ ...base, status: "arquivado" }).discreta).toBe(true);
    const c = marcaLegal({ ...base, status: "conferido", paginasTotal: 23 });
    expect(c.frase).toMatch(/ainda não foi comparado com este cadastro/i);
    expect(c.numeros).toBe("2 documentos · 23 páginas");
    expect(c.acao).toBe("ficha");
  });

  it("nenhum estado usa a palavra divergência ou concilia", () => {
    for (const status of ["recebido", "lendo", "lido", "conferido", "arquivado", "erro"] as const) {
      const m = marcaLegal({ ...base, status });
      expect(`${m.titulo} ${m.frase}`).not.toMatch(/concilia|diverg/i);
    }
  });

  it("nenhum texto da marca diz «contrato» — a categoria pode ser IPTU", () => {
    const estados: (EstadoContrato | null)[] = [
      null,
      { contratoId: "c", status: "recebido", paginasLidas: 0, paginasTotal: null, ocrErro: null },
      { contratoId: "c", status: "lendo", paginasLidas: 1, paginasTotal: 9, ocrErro: null },
      { contratoId: "c", status: "lido", paginasLidas: 9, paginasTotal: 9, ocrErro: null },
      { contratoId: "c", status: "erro", paginasLidas: 0, paginasTotal: null, ocrErro: null },
      { contratoId: "c", status: "arquivado", paginasLidas: 9, paginasTotal: 9, ocrErro: null },
      { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null },
      // conferido + veredito: cobre semRegime, divergência e conciliado
      { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null,
        veredito: { resumo: { confere: 1, diverge: 0, comparaveis: 1 }, divergencias: [], semRegime: true } },
      { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null,
        veredito: { resumo: { confere: 0, diverge: 1, comparaveis: 1 }, divergencias: ["aluguel"], semRegime: false } },
      { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null,
        veredito: { resumo: { confere: 1, diverge: 0, comparaveis: 1 }, divergencias: [], semRegime: false } },
    ];

    for (const e of estados) {
      const m = marcaLegal(e);
      expect(`${m.titulo} ${m.frase}`).not.toMatch(/contrato/i);
    }
  });
});

describe("avisoSemPrincipal", () => {
  it("nomeia o papel principal de cada categoria", () => {
    expect(avisoSemPrincipal("locacao").papel).toBe("Contrato");
    expect(avisoSemPrincipal("iptu").papel).toBe("Notificação");
    expect(avisoSemPrincipal("franquia").papel).toBe("Contrato");
  });

  it("sem categoria cai no neutro, e o neutro não nomeia papel nenhum", () => {
    const a = avisoSemPrincipal(undefined);
    expect(a.papel).toBeNull();
    expect(a.aviso).not.toMatch(/contrato|notifica|aditivo|boleto/i);
  });

  // O arame de tropeço: o aviso de uma categoria não pode carregar a palavra de outra.
  it("o aviso do IPTU não diz «contrato» nem «aditivo»", () => {
    expect(avisoSemPrincipal("iptu").aviso).not.toMatch(/contrato|aditivo/i);
  });
});


describe("proximaOrdemDe", () => {
  it("cadeia vazia começa em 1 e ordem 4 vai para 5", () => {
    expect(proximaOrdemDe(null)).toBe(1);
    expect(proximaOrdemDe(undefined)).toBe(1);
    expect(proximaOrdemDe(4)).toBe(5);
  });
});

describe("escolherCadeiaPorExtra", () => {
  it("viva ganha da arquivada e arquivada aparece só sem viva", () => {
    const escolhidas = escolherCadeiaPorExtra(
      [{ id: "viva", extra_id: "e1", status: "recebido" }],
      [
        { id: "velha", extra_id: "e1", status: "arquivado" },
        { id: "so-arquivada", extra_id: "e2", status: "arquivado" },
      ],
    );
    expect(escolhidas.map((c) => c.id)).toEqual(["viva", "so-arquivada"]);
  });
});

describe("papelPadrao", () => {
  it("cadeia nova de locação: contrato, aditivo, aditivo", () => {
    expect([0, 1, 2].map((i) => papelPadrao(i, false, PERFIL_FICHA.locacao))).toEqual(["contrato", "aditivo", "aditivo"]);
  });

  it("cadeia que já existe: tudo acompanhante", () => {
    expect([0, 1].map((i) => papelPadrao(i, true, PERFIL_FICHA.locacao))).toEqual(["aditivo", "aditivo"]);
  });

  it("IPTU nasce como notificação, depois boleto", () => {
    expect([0, 1].map((i) => papelPadrao(i, false, PERFIL_FICHA.iptu))).toEqual(["notificacao", "boleto"]);
  });

  it("franquia continua exigindo o contrato, não a COF", () => {
    expect(papelPadrao(0, false, PERFIL_FICHA.franquia)).toBe("contrato");
    expect(podeEnviar(["cof"], PERFIL_FICHA.franquia.papelPrincipal)).toBe(false);
    expect(podeEnviar(["cof", "contrato"], PERFIL_FICHA.franquia.papelPrincipal)).toBe(true);
  });
});

describe("fichaComPendencia", () => {
  it("liga a pendência preservando o resto da ficha", () => {
    expect(fichaComPendencia({ valor: 10, pendencias: { outra: true } }, true)).toEqual({
      valor: 10,
      pendencias: { outra: true, sem_contrato_principal: true },
    });
  });

  it("desliga a pendência sem apagar as outras", () => {
    expect(fichaComPendencia({ pendencias: { outra: true, sem_contrato_principal: true } }, false)).toEqual({
      pendencias: { outra: true },
    });
  });

  it("ficha nula vira objeto novo e some com pendencias vazio", () => {
    expect(fichaComPendencia(null, true)).toEqual({ pendencias: { sem_contrato_principal: true } });
    expect(fichaComPendencia(null, false)).toEqual({});
  });
});

describe("temPendenciaSemPrincipal", () => {
  it("lê a chave certa", () => {
    expect(temPendenciaSemPrincipal({ pendencias: { sem_contrato_principal: true } })).toBe(true);
    expect(temPendenciaSemPrincipal({ pendencias: {} })).toBe(false);
    expect(temPendenciaSemPrincipal(null)).toBe(false);
  });
});

describe("decidirDepoisDaRemocao", () => {
  it("cadeia vazia é apagada", () => {
    expect(decidirDepoisDaRemocao([], "contrato")).toEqual({ apagarContrato: true, semContratoPrincipal: false });
  });

  it("sobrou só aditivo: liga a pendência", () => {
    expect(decidirDepoisDaRemocao([{ papel: "aditivo" }], "contrato")).toEqual({ apagarContrato: false, semContratoPrincipal: true });
  });

  it("ainda tem principal: nada a marcar", () => {
    expect(decidirDepoisDaRemocao([{ papel: "contrato" }, { papel: "anexo" }], "contrato")).toEqual({
      apagarContrato: false, semContratoPrincipal: false,
    });
  });

  it("no IPTU o principal é a notificação", () => {
    expect(decidirDepoisDaRemocao([{ papel: "boleto" }], "notificacao")).toEqual({
      apagarContrato: false, semContratoPrincipal: true,
    });
    expect(decidirDepoisDaRemocao([{ papel: "notificacao" }], "notificacao")).toEqual({
      apagarContrato: false, semContratoPrincipal: false,
    });
  });
});

describe("link de leitura do worker", () => {
  it("aceita só https", () => {
    expect(linkLeituraValido("https://x/y")).toBe(true);
    expect(linkLeituraValido("http://x/y")).toBe(false);
    expect(linkLeituraValido(undefined)).toBe(false);
    expect(linkLeituraValido(null)).toBe(false);
  });

  it("expira sete dias à frente", () => {
    const agora = new Date("2026-01-01T00:00:00.000Z");
    expect(expiraEmISO(agora)).toBe("2026-01-08T00:00:00.000Z");
    expect(SEGUNDOS_LINK_LEITURA).toBe(604800);
  });

  it("link de visualização é curto e distinto do link do worker", () => {
    expect(SEGUNDOS_LINK_VISUALIZACAO).toBe(60);
    expect(SEGUNDOS_LINK_VISUALIZACAO).not.toBe(SEGUNDOS_LINK_LEITURA);
  });
});


describe("blocoEstadoCadeia", () => {
  const base = { contratoId: "c1", paginasLidas: 0, paginasTotal: null, ocrErro: null } as const;

  it("cadeia lida mostra documentos, páginas e link", () => {
    const b = blocoEstadoCadeia({ ...base, status: "lido", paginasLidas: 23, paginasTotal: 23 }, 2);
    expect(b).toEqual({ titulo: "Já tem documento lido", detalhe: "2 documentos, 23 páginas", comLink: true });
  });

  it("lendo mostra progresso e não oferece link", () => {
    const b = blocoEstadoCadeia({ ...base, status: "lendo", paginasLidas: 8, paginasTotal: 23 }, 2);
    expect(b).toEqual({ titulo: "Lendo os documentos", detalhe: "8 de 23 páginas", comLink: false });
  });

  it("recebido conta documentos no singular", () => {
    expect(blocoEstadoCadeia({ ...base, status: "recebido" }, 1)).toEqual({
      titulo: "Na fila de leitura", detalhe: "1 documento", comLink: false,
    });
  });

  it("erro mostra o texto do worker", () => {
    expect(blocoEstadoCadeia({ ...base, status: "erro", ocrErro: "PDF sem texto" }, 2)).toEqual({
      titulo: "Falha ao ler", detalhe: "PDF sem texto", comLink: true,
    });
  });

  it("erro sem texto do worker não repete a frase do título", () => {
    const b = blocoEstadoCadeia({ ...base, status: "erro", ocrErro: null }, 2);
    expect(b).toEqual({ titulo: "Falha ao ler", detalhe: null, comLink: true });
    expect(b?.detalhe).not.toBe(b?.titulo);
  });

  it("lido com a extração em erro avisa no título, sem tirar o link", () => {
    const b = blocoEstadoCadeia({ ...base, status: "lido", extracaoStatus: "erro" }, 2);
    expect(b).toEqual({ titulo: "Lido, sem os campos", detalhe: "2 documentos", comLink: true });
  });

  it("sem cadeia não há bloco", () => {
    expect(blocoEstadoCadeia(null, 0)).toBeNull();
  });
});

describe("podeEnviarArquivo", () => {
  it("aceita só arquivo com hash calculado e sem duplicidade", () => {
    expect(podeEnviarArquivo({ sha: "abc", duplicado: false })).toBe(true);
    expect(podeEnviarArquivo({ sha: "", duplicado: false })).toBe(false);
    expect(podeEnviarArquivo({ sha: null, duplicado: false })).toBe(false);
    expect(podeEnviarArquivo({ sha: "def", duplicado: true })).toBe(false);
  });
});

describe("textoAreaSoltar", () => {
  it("cadeia viva pede outro documento, sem nomear papel", () => {
    expect(textoAreaSoltar(true)).toBe("Solte aqui outro documento desta cadeia");
  });
  it("sem cadeia o texto é neutro de categoria", () => {
    expect(textoAreaSoltar(false)).toBe("Arraste o documento aqui ou clique para escolher");
  });
});

describe("ficha de conferência", () => {
  const base = {
    id: "1", campo: "aluguel_mensal", valorTexto: "R$ 38.000,00", valorConfirmado: null,
    naoEncontrado: false, trecho: "5. VALOR DO ALUGUEL", pagina: 2, documentoId: "d1",
    papelDocumento: "contrato", confianca: "alta" as const, observacao: null, conferidoEm: null,
  };

  it("ordena os oito campos na ordem do módulo", () => {
    const fora = [{ campo: "imovel_matricula" }, { campo: "aluguel_mensal" }, { campo: "prazo_meses" }];
    const ordem = new Map([["aluguel_mensal", 1], ["prazo_meses", 3], ["imovel_matricula", 8]]);
    expect(ordenarCampos(fora, ordem).map((c) => c.campo)).toEqual(
      ["aluguel_mensal", "prazo_meses", "imovel_matricula"],
    );
    // O rótulo agora vem do gabarito. Sem ele, o nome do campo — de propósito.
    expect(rotuloCampo("dia_vencimento")).toBe("dia_vencimento");
    expect(rotuloCampo("dia_vencimento", new Map([["dia_vencimento", "Dia do vencimento"]])))
      .toBe("Dia do vencimento");
  });

  it("sem gabarito, a ordem é alfabética e nada explode", () => {
    const fora = [{ campo: "zeta" }, { campo: "alfa" }];
    expect(ordenarCampos(fora).map((c) => c.campo)).toEqual(["alfa", "zeta"]);
  });

  it("campo fora do gabarito vai para o fim", () => {
    const ordem = new Map([["b", 1]]);
    expect(ordenarCampos([{ campo: "a" }, { campo: "b" }], ordem).map((c) => c.campo))
      .toEqual(["b", "a"]);
  });

  it("sem citação não tem confirmação", () => {
    expect(temCitacao(base)).toBe(true);
    expect(temCitacao({ trecho: null, naoEncontrado: false })).toBe(false);
    expect(temCitacao({ trecho: "  ", naoEncontrado: false })).toBe(false);
    expect(temCitacao({ trecho: "algo", naoEncontrado: true })).toBe(false);
  });

  it("o lote pega só citação + alta + não conferido", () => {
    const campos = [
      base,
      { ...base, id: "2", confianca: "media" as const },
      { ...base, id: "3", confianca: "baixa" as const },
      { ...base, id: "4", naoEncontrado: true, trecho: null },
      { ...base, id: "5", conferidoEm: "2026-08-26T14:00:00Z" },
      { ...base, id: "6" },
    ];
    expect(alvosDoLote(campos).map((c) => c.id)).toEqual(["1", "6"]);
    expect(rotuloBotaoLote(5)).toBe("Confirmar 5 campos de confiança alta");
    expect(rotuloBotaoLote(1)).toBe("Confirmar 1 campo de confiança alta");
  });

  it("andamento conta os conferidos", () => {
    expect(andamentoConferencia([{ conferidoEm: "x" }, { conferidoEm: null }, { conferidoEm: "y" }])).toBe("2 de 3 conferidos");
  });

  it("confiança: alta discreta, media e baixa em âmbar", () => {
    expect(classeConfianca("alta")).toBe("text-muted-foreground");
    expect(classeConfianca("media")).toBe("text-warning");
    expect(classeConfianca("baixa")).toContain("text-warning");
    expect(classeConfianca("baixa")).toContain("font-semibold");
  });

  it("procedência e âncora de página", () => {
    expect(procedencia("contrato", 2)).toBe("Contrato · página 2");
    expect(procedencia(null, null)).toBe("Documento");
    expect(urlComPagina("https://x/a.pdf?token=1", 2)).toBe("https://x/a.pdf?token=1#page=2");
    expect(urlComPagina("https://x/a.pdf", null)).toBe("https://x/a.pdf");
    expect(urlComPagina("https://x/a.pdf", 0)).toBe("https://x/a.pdf");
  });

  it("valor exibido: a correção manda sobre a leitura", () => {
    expect(valorExibido({ valorTexto: "a", valorConfirmado: "b" })).toBe("b");
    expect(valorExibido({ valorTexto: "a", valorConfirmado: null })).toBe("a");
    expect(valorExibido({ valorTexto: null, valorConfirmado: null })).toBe(null);
  });

  it("carimbo de extração", () => {
    expect(textoExtraidoEm("2026-08-26T14:29:00Z", "claude-opus-5")).toContain("por claude-opus-5");
    expect(textoExtraidoEm(null, "m")).toBe(null);
  });
});

// ---------------------------------------------------------------------------
// A terceira forma de degrau: a posição na série (`mes_ordinal`).
// ---------------------------------------------------------------------------
function faixaOrd(p: Partial<Faixa> & Pick<Faixa, "ordem" | "valor">): Faixa {
  return {
    id: `f${p.ordem}`,
    vencimento: null,
    referenciaAno: null,
    referenciaMes: null,
    mesOrdinal: null,
    documentoId: "doc",
    pagina: 1,
    trecho: "cláusula",
    confianca: "alta",
    observacao: null,
    conferidoEm: null,
    ...p,
  };
}

describe("mesDoPagamento com mes_ordinal", () => {
  // ESTACIONAMENTO de Rio das Pedras: vigência Mar/2026 → Fev/2036.
  const inicio = { ano: 2026, mes: 2 };

  it("ordinal 1 é o próprio mês de início — sem deslocamento de regime", () => {
    const f = faixaOrd({ ordem: 1, valor: 12000, mesOrdinal: 1 });
    expect(mesDoPagamento(f, "mes_seguinte", inicio)).toEqual({ ano: 2026, mes: 2 });
  });

  it("ordinal 4 vira Jun/2026", () => {
    const f = faixaOrd({ ordem: 2, valor: 13000, mesOrdinal: 4 });
    expect(mesDoPagamento(f, "mes_seguinte", inicio)).toEqual({ ano: 2026, mes: 5 });
  });

  it("ordinal 13 vira Mar/2027, virando o ano", () => {
    const f = faixaOrd({ ordem: 3, valor: 14000, mesOrdinal: 13 });
    expect(mesDoPagamento(f, "mes_seguinte", inicio)).toEqual({ ano: 2027, mes: 2 });
  });

  it("regime nenhum muda a forma ordinal", () => {
    const f = faixaOrd({ ordem: 1, valor: 1, mesOrdinal: 13 });
    for (const r of ["mes_anterior", "mes_de_uso", "mes_seguinte", null] as const) {
      expect(mesDoPagamento(f, r, inicio)).toEqual({ ano: 2027, mes: 2 });
    }
  });

  it("sem início da vigência a forma ordinal não converte", () => {
    const f = faixaOrd({ ordem: 1, valor: 1, mesOrdinal: 13 });
    expect(mesDoPagamento(f, "mes_seguinte", null)).toBeNull();
    expect(mesDoPagamento(f, "mes_seguinte")).toBeNull();
  });

  it("as duas formas antigas ignoram o parâmetro novo", () => {
    const porVencimento = faixaOrd({ ordem: 1, valor: 1, vencimento: "2025-05-11" });
    expect(mesDoPagamento(porVencimento, "mes_seguinte", inicio)).toEqual({ ano: 2025, mes: 4 });
    expect(mesDoPagamento(porVencimento, "mes_seguinte")).toEqual({ ano: 2025, mes: 4 });

    const porReferencia = faixaOrd({ ordem: 2, valor: 1, referenciaAno: 2025, referenciaMes: 4 });
    expect(mesDoPagamento(porReferencia, "mes_seguinte", inicio)).toEqual({ ano: 2025, mes: 5 });
    expect(mesDoPagamento(porReferencia, "mes_seguinte")).toEqual({ ano: 2025, mes: 5 });
  });

  it("stepsEsperados converte a série inteira a partir do início", () => {
    const { steps, problemas } = stepsEsperados({
      faixas: [
        faixaOrd({ ordem: 1, valor: 12000, mesOrdinal: 1 }),
        faixaOrd({ ordem: 2, valor: 13000, mesOrdinal: 4 }),
        faixaOrd({ ordem: 3, valor: 14000, mesOrdinal: 13 }),
      ],
      aluguelBase: 12000,
      inicio,
      fim: { ano: 2036, mes: 1 },
      regime: "mes_seguinte",
    });
    expect(problemas).toEqual([]);
    expect(steps).toEqual([
      { year: 2026, month: 2, value: 12000 },
      { year: 2026, month: 5, value: 13000 },
      { year: 2027, month: 2, value: 14000 },
    ]);
  });
});

describe("trava da âncora: ordinal exige início que confere", () => {
  const CADASTRO = {
    monthlyValue: 7000,
    startYear: 2026,
    startMonth: 2,
    endYear: 2036,
    endMonth: 1,
    faixas: 0,
  };
  const faixas = [faixaOrd({ ordem: 1, valor: 12000, mesOrdinal: 1 })];
  const steps = [{ year: 2026, month: 2, value: 12000 }];

  it("início que confere deixa o escalonamento comparar", () => {
    const v = vereditoDoContrato({
      campos: [
        { campo: "aluguel_mensal", valorNum: 12000 },
        { campo: "inicio_vigencia", valorData: "2026-03-01" },
      ],
      cadastro: CADASTRO,
      faixas,
      steps,
      regime: "mes_de_uso",
      aluguelLido: 12000,
    });
    expect(v.escalonamento.tipo).toBe("confere");
  });

  it("início que diverge trava o escalonamento em incompleto", () => {
    const v = vereditoDoContrato({
      campos: [
        { campo: "aluguel_mensal", valorNum: 12000 },
        { campo: "inicio_vigencia", valorData: "2026-01-01" },
      ],
      cadastro: CADASTRO,
      faixas,
      steps,
      regime: "mes_de_uso",
      aluguelLido: 12000,
    });
    expect(v.escalonamento.tipo).toBe("incompleto");
    if (v.escalonamento.tipo === "incompleto") {
      expect(v.escalonamento.problemas.join(" ")).toContain("corrija o início primeiro");
    }
  });

  it("sem faixa ordinal a trava não dispara", () => {
    const v = vereditoDoContrato({
      campos: [
        { campo: "aluguel_mensal", valorNum: 12000 },
        { campo: "inicio_vigencia", valorData: "2026-01-01" },
      ],
      cadastro: CADASTRO,
      faixas: [faixaOrd({ ordem: 1, valor: 12000, vencimento: "2026-03-11" })],
      steps,
      regime: "mes_de_uso",
      aluguelLido: 12000,
    });
    expect(v.escalonamento.tipo).toBe("confere");
  });

  it("degrau no mês de início cala o aluguel mensal", () => {
    const v = vereditoDoContrato({
      campos: [
        { campo: "aluguel_mensal", valorNum: 12000 },
        { campo: "inicio_vigencia", valorData: "2026-03-01" },
      ],
      cadastro: CADASTRO,
      faixas,
      steps,
      regime: "mes_de_uso",
      aluguelLido: 12000,
    });
    expect(v.degrauNoInicio).toBe(true);
    // R$ 12.000 lido contra base de R$ 7.000 não vira divergência.
    expect(v.divergencias).toEqual([]);
    expect(
      compararCampo({ campo: "aluguel_mensal", valorNum: 12000 }, CADASTRO, "mes_de_uso", true).tipo,
    ).toBe("sem_contraparte");
  });

  it("sem degrau no mês de início o aluguel continua sendo comparado", () => {
    const v = compararCampo({ campo: "aluguel_mensal", valorNum: 12000 }, CADASTRO, "mes_de_uso", false);
    expect(v.tipo).toBe("diverge");
  });
});

describe("ACADEMIA: âncora inventada não cala o aluguel", () => {
  it("quatro faixas por vencimento, nenhuma no mês de início — 4 de 4 conferem", () => {
    const v = vereditoDoContrato({
      campos: [
        { campo: "aluguel_mensal", valorNum: 38000 },
        { campo: "inicio_vigencia", valorData: "2024-12-01" },
        { campo: "prazo_meses", valorNum: 60 },
      ],
      cadastro: {
        monthlyValue: 38000,
        startYear: 2024,
        startMonth: 11,
        endYear: 2029,
        endMonth: 10,
        faixas: 5,
      },
      faixas: [
        faixaOrd({ ordem: 1, valor: 12000, vencimento: "2025-05-11" }),
        faixaOrd({ ordem: 2, valor: 30000, vencimento: "2025-06-11" }),
        faixaOrd({ ordem: 3, valor: 34000, vencimento: "2025-07-11" }),
        faixaOrd({ ordem: 4, valor: 38000, vencimento: "2025-08-11" }),
      ],
      steps: [
        { year: 2024, month: 11, value: 38000 },
        { year: 2025, month: 4, value: 12000 },
        { year: 2025, month: 5, value: 30000 },
        { year: 2025, month: 6, value: 34000 },
        { year: 2025, month: 7, value: 38000 },
      ],
      regime: "mes_de_uso",
      aluguelLido: 38000,
    });
    expect(v.degrauNoInicio).toBe(false);
    expect(v.escalonamento.tipo).toBe("confere");
    expect(v.resumo).toEqual({ confere: 4, diverge: 0, comparaveis: 4 });
  });
});

describe("somaValoresMensais", () => {
  it("soma o que tem cadastro", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: "b", valorMensal: 50 }]))
      .toEqual({ tipo: "valor", total: 150 });
  });
  it("cadeia SEM cadastro sai da conta e não apaga o total", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: null, valorMensal: null }]))
      .toEqual({ tipo: "valor", total: 100 });
  });
  it("cadastro com valor desconhecido apaga o total inteiro", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: "b", valorMensal: null }]))
      .toEqual({ tipo: "nao_sei" });
  });
  // 🔴 O caso da Aricanduva, e o que este prompt conserta: antes isto devolvia
  // `0` e a tela imprimia «R$ 0,00/mês» numa unidade sem valor mensal nenhum.
  it("só avulsas é NADA A SOMAR, não zero", () => {
    expect(somaValoresMensais([{ extraId: null, valorMensal: null }]))
      .toEqual({ tipo: "nada_a_somar" });
  });
});

describe("textoDaSoma", () => {
  it("com valor, imprime o total por mês", () => {
    expect(textoDaSoma({ tipo: "valor", total: 38000 })).toMatch(/38\.000,00\/mês$/);
  });
  it("sem saber, diz que não sabe", () => {
    expect(textoDaSoma({ tipo: "nao_sei" })).toBe("valor não sei");
  });
  // ⭐ `null` = a legenda OMITE o pedaço. Nunca «R$ 0,00».
  it("nada a somar não vira texto nenhum", () => {
    expect(textoDaSoma({ tipo: "nada_a_somar" })).toBeNull();
  });
});

describe("avisoDeDuplicata", () => {
  it("avisa na franquia quando já existe", () => {
    expect(avisoDeDuplicata("franquia", 1)).toMatch(/já tem/);
  });
  it("não avisa na franquia quando não existe nenhuma", () => {
    expect(avisoDeDuplicata("franquia", 0)).toBeNull();
  });
  it("nunca avisa em locação nem em IPTU", () => {
    expect(avisoDeDuplicata("locacao", 3)).toBeNull();
    expect(avisoDeDuplicata("iptu", 3)).toBeNull();
  });
});

const CAD_IPTU = {
  monthlyValue: 11857.57, startYear: 2026, startMonth: 0, endYear: null, endMonth: null,
  faixas: 0, ano: 2026, totalValue: 118575.7, dueDay: 20,
};

const campo = (c: string, extra: Record<string, unknown>) => ({ campo: c, ...extra });

describe("comparação do IPTU", () => {
  it("exercício que bate confere", () => {
    expect(compararCampo(campo("exercicio", { valorNum: 2026 }), CAD_IPTU).tipo).toBe("confere");
  });
  it("exercício diferente diverge", () => {
    expect(compararCampo(campo("exercicio", { valorNum: 2025 }), CAD_IPTU).tipo).toBe("diverge");
  });
  it("total a pagar compara em centavos", () => {
    expect(compararCampo(campo("total_a_pagar", { valorNum: 118575.7 }), CAD_IPTU).tipo).toBe("confere");
    expect(compararCampo(campo("total_a_pagar", { valorNum: 122953.84 }), CAD_IPTU).tipo).toBe("diverge");
  });
  // 🔴 O caso real de 04/09: cadastro diz dia 20, a Notificação diz 22/02/2026.
  it("vencimento: o dia do cadastro contra o dia da notificação", () => {
    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), CAD_IPTU);
    expect(v.tipo).toBe("diverge");
    expect(v).toMatchObject({ noCadastro: "dia 20", noContrato: "dia 22" });
  });
  it("mesmo dia confere, e a linha continua avisando que é só o dia", () => {
    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-20" }), CAD_IPTU);
    expect(v.tipo).toBe("confere");
    expect((v as { explicacao?: string }).explicacao).toMatch(/só o dia/);
  });
  it("cadastro sem o dado é «não sei», nunca «não há»", () => {
    const semMeta = { ...CAD_IPTU, ano: null, totalValue: null, dueDay: null, dueDate: null, nl: null };
    expect(compararCampo(campo("exercicio", { valorNum: 2026 }), semMeta).tipo).toBe("sem_valor");
    expect(compararCampo(campo("total_a_pagar", { valorNum: 1 }), semMeta).tipo).toBe("sem_valor");
    expect(compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), semMeta).tipo).toBe("sem_valor");
    expect(compararCampo(campo("notificacao_numero", { valorTexto: "01" }), semMeta).tipo).toBe("sem_valor");
  });
  it("os sete de identidade do imóvel são sem contraparte, declarados", () => {
    for (const c of ["cadastro_imovel","endereco_imovel","contribuinte",
                     "solicitante","uso","area_construida","area_terreno"]) {
      expect(compararCampo(campo(c, { valorTexto: "x" }), CAD_IPTU).tipo).toBe("sem_contraparte");
    }
  });
});

// 🔴 ARAME DE TROPEÇO. Campo do gabarito que não esteja nem comparado nem
// declarado sem contraparte cai no fim de `compararCampo`, e a tela imprime
// «o cadastro do Finance não guarda esse dado» — que pode ser mentira.
describe("todo campo do gabarito tem contraparte declarada", () => {
  const GABARITO_04_09_2026 = [
    "aluguel_mensal","inicio_vigencia","prazo_meses","indice_reajuste",
    "dia_vencimento","locador","imovel_endereco","imovel_matricula",
    "exercicio","total_a_pagar","vencimento_primeira","cadastro_imovel",
    "notificacao_numero","endereco_imovel","contribuinte","solicitante",
    "uso","area_construida","area_terreno",
  ];

  it("nenhum campo órfão", () => {
    const orfaos = GABARITO_04_09_2026.filter(
      (c) => !CAMPOS_COMPARADOS.has(c) && !SEM_CONTRAPARTE.has(c),
    );
    expect(orfaos).toEqual([]);
  });

  it("a lista tem os 19 do gabarito", () => {
    expect(GABARITO_04_09_2026).toHaveLength(19);
  });
});

const GAB_LOCACAO = [
  { campo: "aluguel_mensal", rotulo: "Aluguel mensal" },
  { campo: "inicio_vigencia", rotulo: "Início da vigência" },
  { campo: "prazo_meses", rotulo: "Prazo em meses" },
  { campo: "indice_reajuste", rotulo: "Índice de reajuste" },
  { campo: "dia_vencimento", rotulo: "Dia do vencimento" },
  { campo: "locador", rotulo: "Locador" },
  { campo: "imovel_endereco", rotulo: "Endereço do imóvel" },
  { campo: "imovel_matricula", rotulo: "Matrícula do imóvel" },
];
describe("dataPT e numeroDaNotificacao", () => {
  it("a data sai em português, sem passar por new Date", () => {
    expect(dataPT("2026-02-22")).toBe("22/02/2026");
    expect(dataPT("2026-02-22T00:00:00Z")).toBe("22/02/2026");
  });
  // «01» e «1» são o mesmo NL; o que não é número não se compara.
  it("o NL normaliza zero à esquerda e recusa o que não é número", () => {
    expect(numeroDaNotificacao("01")).toBe(1);
    expect(numeroDaNotificacao(" 2 ")).toBe(2);
    expect(numeroDaNotificacao("")).toBeNull();
    expect(numeroDaNotificacao(null)).toBeNull();
    expect(numeroDaNotificacao("2/A")).toBeNull();
  });
});

describe("vencimento da 1ª: a data inteira manda", () => {
  const comData = { ...CAD_IPTU, dueDate: "2026-02-22" };
  it("data igual confere, e a linha NÃO fala mais em dia", () => {
    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), comData);
    expect(v.tipo).toBe("confere");
    expect(v).toMatchObject({ noCadastro: "22/02/2026" });
    expect((v as { explicacao?: string }).explicacao).toBeUndefined();
  });
  it("data diferente diverge mostrando as duas datas inteiras", () => {
    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-20" }), comData);
    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "22/02/2026", noContrato: "20/02/2026" });
  });
  // 🔴 O estado das DUAS linhas que estão no ar hoje: dia sim, data não.
  it("cadastro só com o dia continua fazendo a meia comparação, e dizendo que é meia", () => {
    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), CAD_IPTU);
    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "dia 20", noContrato: "dia 22" });
    expect((v as { explicacao: string }).explicacao).toMatch(/só o dia/);
  });
  it("sem data e sem dia é «não sei»", () => {
    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }),
      { ...CAD_IPTU, dueDay: null, dueDate: null });
    expect(v.tipo).toBe("sem_valor");
  });
});

describe("o NL diz qual valor vale", () => {
  it("NL igual confere, ignorando o zero à esquerda", () => {
    const v = compararCampo(campo("notificacao_numero", { valorTexto: "01" }), { ...CAD_IPTU, nl: "1" });
    expect(v).toMatchObject({ tipo: "confere", noCadastro: "NL 1" });
  });
  // ⭐ A explicação tem de dizer de que LADO está o papel vigente.
  it("NL lido MAIOR: o cadastro está apoiado em notificação cancelada", () => {
    const v = compararCampo(campo("notificacao_numero", { valorTexto: "02" }), { ...CAD_IPTU, nl: "01" });
    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "NL 01", noContrato: "NL 02" });
    expect((v as { explicacao: string }).explicacao).toMatch(/cancelada e substituída/);
  });
  it("NL lido MENOR: este documento não é o vigente", () => {
    const v = compararCampo(campo("notificacao_numero", { valorTexto: "01" }), { ...CAD_IPTU, nl: "02" });
    expect((v as { explicacao: string }).explicacao).toMatch(/não é o vigente/);
  });
  // 🔴 Ele saiu do SEM_CONTRAPARTE: nunca mais pode dizer «não guarda esse dado».
  it("cadastro sem NL é «não sei», e o campo NÃO é mais sem contraparte", () => {
    expect(compararCampo(campo("notificacao_numero", { valorTexto: "01" }), CAD_IPTU).tipo)
      .toBe("sem_valor");
    expect(SEM_CONTRAPARTE.has("notificacao_numero")).toBe(false);
    expect(CAMPOS_COMPARADOS.has("notificacao_numero")).toBe(true);
  });
});

const GAB_IPTU = [
  { campo: "exercicio", rotulo: "Exercício" },
  { campo: "total_a_pagar", rotulo: "Total a pagar" },
  { campo: "vencimento_primeira", rotulo: "Vencimento da 1ª" },
  { campo: "cadastro_imovel", rotulo: "Cadastro do imóvel" },
  { campo: "notificacao_numero", rotulo: "Número da notificação" },
  { campo: "endereco_imovel", rotulo: "Endereço do imóvel" },
  { campo: "contribuinte", rotulo: "Contribuinte" },
  { campo: "solicitante", rotulo: "Solicitante" },
  { campo: "uso", rotulo: "Uso do imóvel" },
  { campo: "area_construida", rotulo: "Área construída" },
  { campo: "area_terreno", rotulo: "Área do terreno" },
];

describe("listarPT", () => {
  it("um, dois e três itens", () => {
    expect(listarPT([])).toBe("");
    expect(listarPT(["A"])).toBe("A");
    expect(listarPT(["A", "B"])).toBe("A e B");
    expect(listarPT(["A", "B", "C"])).toBe("A, B e C");
  });
});

describe("avisoDeLimites", () => {
  it("na locação nomeia os três e conta os cinco de fora", () => {
    const s = avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true, documentos: 2, temCadastro: true });
    expect(s).toContain("Aluguel mensal, Início da vigência e Prazo em meses");
    expect(s).toContain("e os degraus de valor");
    expect(s).toContain("os outros 5 campos lidos");
    expect(s).toContain("vigências que se sobrepõem");
  });

  // 🔴 O defeito de 04/09: a frase da locação impressa na ficha do IPTU.
  it("no IPTU não fala de aluguel, carência nem aditivo", () => {
    const s = avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1, temCadastro: true });
    expect(s).toContain("Exercício, Total a pagar, Vencimento da 1ª e Número da notificação");
    expect(s).toContain("os outros 7 campos lidos");
    expect(s).not.toMatch(/aluguel|carência|escalonamento|aditivo|mês de início|degraus/i);
  });

  it("cadeia de um documento não fala de sobreposição", () => {
    expect(avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1, temCadastro: true }))
      .not.toContain("se sobrepõem");
  });

  it("um campo de fora vai no singular", () => {
    const gab = [
      { campo: "exercicio", rotulo: "Exercício" },
      { campo: "uso", rotulo: "Uso do imóvel" },
    ];
    expect(avisoDeLimites({ gabarito: gab, temDegraus: false, documentos: 1, temCadastro: true }))
      .toContain("o outro campo lido");
  });

  it("categoria sem nenhum campo comparado não inventa lista", () => {
    const gab = [{ campo: "uso", rotulo: "Uso do imóvel" }];
    const s = avisoDeLimites({ gabarito: gab, temDegraus: false, documentos: 1, temCadastro: true });
    expect(s).toContain("não olha nenhum campo desta categoria");
  });

  // ⭐ «Não sei» tem de sair como «não sei», nunca como uma lista chutada.
  it("sem gabarito, diz que não sabe", () => {
    const s = avisoDeLimites({ gabarito: null, temDegraus: true, documentos: 3, temCadastro: true });
    expect(s).toMatch(/não sei dizer/i);
    expect(s).not.toMatch(/olha [A-ZÁ]/);
  });

  // 🔴 O defeito medido na tela da Aricanduva em 05/09: sem cadastro ligado não
  // há comparação acontecendo, e o presente do indicativo afirmava que havia.
  it("sem cadastro ligado, diz que nada está sendo comparado e fala no futuro", () => {
    const s = avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1, temCadastro: false });
    expect(s).toContain("não tem cadastro do M4 Contas ligado");
    expect(s).toContain("nada está sendo comparado");
    expect(s).toContain("Quando tiver, a comparação vai olhar Exercício, Total a pagar, Vencimento da 1ª e Número da notificação");
    expect(s).toContain("Não vai olhar os outros 7 campos lidos");
  });

  // ⭐ O arame: a frase do presente não pode sobrar em lugar nenhum do texto.
  it("sem cadastro, o texto NÃO contém «Esta comparação olha»", () => {
    const s = avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true, documentos: 2, temCadastro: false });
    expect(s).not.toContain("Esta comparação olha");
    expect(s).not.toMatch(/Não olha /);
    expect(s).toContain("E não vai olhar documentos com vigências que se sobrepõem");
  });

  // 🔴 E o inverso: COM cadastro, palavra por palavra o texto de hoje.
  it("com cadastro, o texto continua idêntico ao de hoje", () => {
    const s = avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true, documentos: 2, temCadastro: true });
    expect(s).toBe(
      "Esta comparação olha Aluguel mensal, Início da vigência e Prazo em meses — e os degraus de valor."
      + " Não olha os outros 5 campos lidos, que o cadastro do M4 Contas não guarda."
      + " E não olha documentos com vigências que se sobrepõem.",
    );
  });
});

describe("caminhoDaCadeia", () => {
  it("cadeia dada ganha de tudo", () => {
    expect(caminhoDaCadeia({ contratoId: "c1", extraId: "e1" })).toBe("dada");
    expect(caminhoDaCadeia({ contratoId: "c1", extraId: null })).toBe("dada");
  });
  it("sem cadeia dada, o cadastro manda", () => {
    expect(caminhoDaCadeia({ extraId: "e1" })).toBe("por-cadastro");
    expect(caminhoDaCadeia({ contratoId: null, extraId: "e1" })).toBe("por-cadastro");
  });
  // 🔴 O caso da porta do L81: sem os dois, só resta criar.
  it("sem cadeia e sem cadastro, cria", () => {
    expect(caminhoDaCadeia({ extraId: null })).toBe("nova");
    expect(caminhoDaCadeia({ contratoId: null, extraId: null })).toBe("nova");
  });
});

describe("conferidosDaCadeia", () => {
  it("conferidos é o que dá para conferir menos o que falta", () => {
    expect(conferidosDaCadeia({ conferiveis: 8, pendencias: 2 })).toBe(6);
    expect(conferidosDaCadeia({ conferiveis: 8, pendencias: 8 })).toBe(0);
  });
  // 🔴 «não sei» não pode virar zero: zero diria «não há nada em jogo».
  it("qualquer null devolve null, nunca zero", () => {
    expect(conferidosDaCadeia({ conferiveis: null, pendencias: 2 })).toBeNull();
    expect(conferidosDaCadeia({ conferiveis: 8, pendencias: null })).toBeNull();
  });
});

describe("avisoDeReleitura", () => {
  it("sem nada conferido não pergunta nada", () => {
    expect(avisoDeReleitura(0)).toBeNull();
  });
  it("com conferências, diz quantas e o que se perde", () => {
    const s = avisoDeReleitura(6)!;
    expect(s).toContain("6 itens conferidos");
    expect(s).toMatch(/PERDE a conferência/);
    expect(s).toMatch(/voltar igual mantém/);
  });
  it("uma só vai no singular", () => {
    expect(avisoDeReleitura(1)).toContain("1 item conferido");
  });
  // ⚠️ Calar porque não se sabe é o mesmo defeito de afirmar que não há.
  it("sem saber, pergunta assim mesmo e diz que não sabe", () => {
    const s = avisoDeReleitura(null)!;
    expect(s).toMatch(/não consegui saber/i);
    expect(s).toMatch(/Continuar\?$/);
  });
});

describe("plural e contar", () => {
  // Em português só o UM é singular. `n > 1` daria «0 documento».
  it("um é singular; zero e mais de um são plural", () => {
    expect(plural(1, "documento", "documentos")).toBe("documento");
    expect(plural(0, "documento", "documentos")).toBe("documentos");
    expect(plural(2, "documento", "documentos")).toBe("documentos");
  });
  it("contar junta o número à palavra", () => {
    expect(contar(1, "página", "páginas")).toBe("1 página");
    expect(contar(8, "página", "páginas")).toBe("8 páginas");
    expect(contar(0, "página", "páginas")).toBe("0 páginas");
  });
});

describe("concordância nos textos do M4 Acordo", () => {
  it("um degrau que confere não diz «1 degraus»", () => {
    const f = frasesDoVeredito({ tipo: "confere", degraus: 1 })!;
    expect(f.principal).toBe("no cadastro: 1 degrau · confere");
  });
  it("um mês de prazo não diz «1 meses»", () => {
    const v = compararCampo(
      { campo: "prazo_meses", valorNum: 1 },
      { monthlyValue: null, startYear: 2026, startMonth: 0, endYear: 2026, endMonth: 0, faixas: 0 },
    );
    expect(v.tipo).toBe("confere");
    expect((v as { noCadastro: string }).noCadastro).toBe("1 mês");
  });
  it("uma página não diz «1 páginas» no bloco de estado", () => {
    const b = blocoEstadoCadeia(
      { contratoId: "c", status: "lido", paginasLidas: 1, paginasTotal: 1, ocrErro: null },
      1,
    )!;
    expect(b.detalhe).toBe("1 documento, 1 página");
  });
  it("uma página não diz «1 páginas» na marca", () => {
    const m = marcaLegal({
      contratoId: "c", status: "lido", paginasLidas: 1, paginasTotal: 1,
      ocrErro: null, documentos: 1,
    });
    expect(m.numeros).toBe("1 documento · 1 página");
  });
  // 🔴 O caso do um é o que muda; o resto tem de sair PALAVRA POR PALAVRA igual.
  it("os textos com mais de um continuam idênticos", () => {
    const m = marcaLegal({
      contratoId: "c", status: "lido", paginasLidas: 8, paginasTotal: 8,
      ocrErro: null, documentos: 2,
    });
    expect(m.numeros).toBe("2 documentos · 8 páginas");
    const f = frasesDoVeredito({ tipo: "confere", degraus: 3 })!;
    expect(f.principal).toBe("no cadastro: 3 degraus · confere");
  });
});

describe("a frase de divergência nomeia o CAMPO, não a coluna do banco", () => {
  /**
   * 🔴 Achado em 08/09 pelo verificador da Lovable, e medido: a frase JÁ usava
   * `rotuloCampo(c.campo, e.rotulos)` — mas `listEstadoPorExtra` nunca
   * preenchia `rotulos`. O recuo do §2.1 («sem gabarito, mostre o nome do
   * campo — é feio, e é honesto») disparava 100% das vezes, então não era
   * recuo: era a norma. Quem abria o balão do M4 Acordo no cadastro do Finance
   * lia `aluguel_mensal`.
   */
  // ⚠️ `endYear`/`endMonth` são OBRIGATÓRIOS em `CadastroDoExtra`. Eu os omiti
  // na primeira escrita: o `vitest` passou (o objeto funciona em runtime) e o
  // `tsc` não — e eu commitei sem rodar o `tsc`. O `build` do vite não checa
  // tipo, então «test 0 · build 0» não substitui os três do aceite.
  const CADASTRO = {
    monthlyValue: 9000, startYear: 2026, startMonth: 0,
    endYear: null, endMonth: null, faixas: 0,
  };
  const campos = [{ campo: "aluguel_mensal", valorNum: 12000 }];

  it("com o gabarito, a frase diz «Aluguel mensal»", () => {
    const v = vereditoDoContrato({
      campos, cadastro: CADASTRO, faixas: [], steps: [], regime: "mes_de_uso",
      aluguelLido: 12000,
      rotulos: new Map([["aluguel_mensal", "Aluguel mensal"]]),
    });
    expect(v.divergencias[0]).toMatch(/^Aluguel mensal:/);
    expect(v.divergencias[0]).not.toContain("aluguel_mensal");
  });

  it("⚠️ sem o gabarito, o recuo do §2.1 continua valendo — como recuo", () => {
    // Não é para consertar isto inventando rótulo: o §2.1 diz, com todas as
    // letras, que mostrar o nome do campo é melhor que inventar.
    const v = vereditoDoContrato({
      campos, cadastro: CADASTRO, faixas: [], steps: [], regime: "mes_de_uso",
      aluguelLido: 12000,
    });
    expect(v.divergencias[0]).toMatch(/^aluguel_mensal:/);
  });

  it("campo fora do gabarito cai no recuo, sem derrubar os que estão dentro", () => {
    const v = vereditoDoContrato({
      campos: [
        { campo: "aluguel_mensal", valorNum: 12000 },
        { campo: "prazo_meses", valorNum: 60 },
      ],
      // Jan/2026 → Dez/2029 = 48 meses no cadastro, contra 60 no contrato.
      // Sem `endYear`/`endMonth` o veredito é `cadastro_sem_fim`, não `diverge`
      // — foi assim que este teste falhou na primeira escrita.
      cadastro: { ...CADASTRO, endYear: 2029, endMonth: 11 },
      faixas: [], steps: [], regime: "mes_de_uso", aluguelLido: 12000,
      rotulos: new Map([["aluguel_mensal", "Aluguel mensal"]]),
    });
    const juntas = v.divergencias.join(" | ");
    expect(juntas).toContain("Aluguel mensal:");
    expect(juntas).toContain("prazo_meses:");
  });
});
