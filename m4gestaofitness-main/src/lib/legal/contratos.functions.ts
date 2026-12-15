import { createServerFn } from "@tanstack/react-start";
import type { PalavraNaPagina, SuspeitaNaPagina } from "./trechoNaPagina";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EstadoContrato, StatusContrato, PerfilContrato, PosicaoContrato, TipoImovel, PapelDoc } from "./upload";
import { ehRegime, type RegimePagamento } from "./regime";
import { contarConferiveis, type CampoLido } from "./contagem";
import { fichaDoPerfil, type CatalogoAcordo, type SubcategoriaAcordo } from "./categorias";



/**
 * Leitura só: quem lê os contratos do M4 Acordo é o admin (RLS das tabelas
 * `legal_*`). Nada aqui escreve — o envio acontece no navegador, porque o
 * arquivo mora lá.
 */
export const listEstadoPorExtra = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ unitId: z.string().nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    const buscar = async (arquivadas: boolean) => {
      let q = context.supabase
        .from("legal_contratos")
        .select("id, extra_id, status, extracao_status, ficha, regime_pagamento, faixas_aviso, perfil")
        .not("extra_id", "is", null);
      q = arquivadas ? q.eq("status", "arquivado") : q.neq("status", "arquivado");
      q = q.order("created_at", { ascending: !arquivadas });
      if (data.unitId) q = q.eq("unit_id", data.unitId);
      const { data: rows, error } = await q;
      if (error) throw new Error(error.message);
      return rows ?? [];
    };

    // Cadeia viva manda; só quando o cadastro não tem nenhuma viva é que a
    // arquivada mais recente aparece ("contrato arquivado no M4 Acordo").
    const [vivas, arquivadas] = await Promise.all([buscar(false), buscar(true)]);
    const { temPendenciaSemPrincipal } = await import("./upload");
    const { escolherCadeiaPorExtra } = await import("./contratosQuery");
    const contratos = escolherCadeiaPorExtra(vivas, arquivadas);
    if (!contratos.length) return {} as Record<string, EstadoContrato>;

    const ids = contratos.map((c) => c.id);
    const { data: docs, error: e2 } = await context.supabase
      .from("legal_documentos")
      .select("id, contrato_id, paginas, ocr_erro")
      .in("contrato_id", ids);
    if (e2) throw new Error(e2.message);

    const { contarPaginasPorDocumento, somarPaginasPorContrato, totalPaginasDoContrato } =
      await import("./paginas.server");
    const paginasPorDocumento = await contarPaginasPorDocumento(context.supabase, (docs ?? []).map((d) => d.id));
    const paginasPorContrato = somarPaginasPorContrato(docs ?? [], paginasPorDocumento);

    // O confronto com o cadastro, em lote: três consultas para a rede inteira,
    // nenhuma por linha. Só as colunas que entram em conta — `trecho` e
    // `observacao` são texto longo e ficam para a ficha.
    const idsConferidos = contratos.filter((c) => c.status === "conferido").map((c) => c.id);
    const extraIds = contratos
      .filter((c) => c.status === "conferido")
      .map((c) => c.extra_id as string);
    /**
     * 🔴 Os RÓTULOS da categoria. Sem eles, `rotuloCampo` cai no nome do campo
     * e a tela do M4 Contas imprime `aluguel_mensal` e `total_a_pagar` onde
     * deveria dizer «Aluguel mensal».
     *
     * ⚠️ O §2.1 do CLAUDE.md permite esse recuo — «sem gabarito, mostre o NOME
     * DO CAMPO; é feio, e é honesto». Mas ele é um RECUO, e aqui virou a norma:
     * esta função nunca preenchia `rotulos`, então o fallback disparava 100%
     * das vezes. Os rótulos existem em `legal_gabaritos.rotulo`, e ninguém os
     * buscava. É o mesmo defeito do `CAMPO_LABEL`, que o §2.1 registra: os
     * rótulos moram no gabarito justamente para não haver segunda cópia.
     *
     * Uma consulta para a tela inteira, não uma por contrato — o gabarito é
     * pequeno e vale para todas as cadeias da mesma categoria.
     */
    const gabaritoRes = await context.supabase
      .from("legal_gabaritos")
      .select("perfil, campo, rotulo")
      .eq("ativo", true);
    // ⚠️ Erro aqui NÃO derruba a tela: rótulo é etiqueta, não fato. Sem ele
    // volta-se ao nome do campo, que é o recuo que o §2.1 já previu — feio,
    // e honesto.
    const rotulosPorPerfil = new Map<string, Map<string, string>>();
    for (const g of (gabaritoRes.error ? [] : (gabaritoRes.data ?? [])) as Array<
      { perfil: string | null; campo: string | null; rotulo: string | null }
    >) {
      if (!g.perfil || !g.campo || !g.rotulo) continue;
      let m = rotulosPorPerfil.get(g.perfil);
      if (!m) { m = new Map(); rotulosPorPerfil.set(g.perfil, m); }
      m.set(g.campo, g.rotulo);
    }

    const [camposRes, faixasRes, extrasRes] = idsConferidos.length
      ? await Promise.all([
          context.supabase
            .from("legal_campos")
            .select(
              "contrato_id, campo, valor_texto, valor_confirmado, valor_num, valor_data, nao_encontrado, conferido_em",
            )
            .in("contrato_id", idsConferidos),
          context.supabase
            .from("legal_faixas")
            .select("id, contrato_id, ordem, valor, vencimento, referencia_ano, referencia_mes, mes_ordinal")
            .in("contrato_id", idsConferidos),
          context.supabase
            .from("extras")
            .select("id, monthly_value, start_year, start_month, end_year, end_month, meta")
            .in("id", extraIds),
        ])
      : [null, null, null];

    const { lerSteps } = await import("./escalonamento");
    const { vereditoDoContrato } = await import("./veredito");
    type LinhaCampo = { contrato_id: string; campo: string; valor_num: number | null; valor_data: string | null; nao_encontrado: boolean | null; valor_texto: string | null; valor_confirmado: string | null };
    type LinhaFaixa = { id: string; contrato_id: string; ordem: number; valor: number; vencimento: string | null; referencia_ano: number | null; referencia_mes: number | null; mes_ordinal: number | null };
    const camposPor = new Map<string, LinhaCampo[]>();
    for (const k of (camposRes?.data ?? []) as LinhaCampo[]) {
      const arr = camposPor.get(k.contrato_id) ?? [];
      arr.push(k);
      camposPor.set(k.contrato_id, arr);
    }
    const faixasPor = new Map<string, LinhaFaixa[]>();
    for (const f of (faixasRes?.data ?? []) as LinhaFaixa[]) {
      const arr = faixasPor.get(f.contrato_id) ?? [];
      arr.push(f);
      faixasPor.set(f.contrato_id, arr);
    }
    const extrasPor = new Map<string, Record<string, unknown>>();
    for (const x of (extrasRes?.data ?? []) as Record<string, unknown>[]) {
      extrasPor.set(x.id as string, x);
    }

    const out: Record<string, EstadoContrato> = {};
    for (const c of contratos) {
      const meus = (docs ?? []).filter((d) => d.contrato_id === c.id);
      out[c.extra_id as string] = {
        contratoId: c.id,
        status: c.status as StatusContrato,
        extracaoStatus: (c as { extracao_status?: string }).extracao_status ?? undefined,

        paginasLidas: paginasPorContrato[c.id] ?? 0,
        paginasTotal: totalPaginasDoContrato(meus),
        ocrErro: meus.find((d) => d.ocr_erro)?.ocr_erro ?? null,
        documentos: meus.length,
        semContratoPrincipal: temPendenciaSemPrincipal((c as { ficha?: unknown }).ficha),
        faixasAviso: (c as { faixas_aviso?: string | null }).faixas_aviso ?? null,
        perfil: (c as { perfil?: string }).perfil as PerfilContrato | undefined,
      };

      if (c.status !== "conferido") continue;
      const x = extrasPor.get(c.extra_id as string);
      if (!x) continue;
      const campos = (camposPor.get(c.id) ?? []).map((k) => ({
        campo: k.campo,
        valorNum: k.valor_num == null ? null : Number(k.valor_num),
        valorData: k.valor_data ?? null,
        naoEncontrado: k.nao_encontrado ?? false,
        valorTexto: k.valor_texto,
        valorConfirmado: k.valor_confirmado,
      }));
      const steps = lerSteps((x.meta as { steps?: unknown } | null)?.steps);
      const meta = (x.meta as { ano?: unknown; totalValue?: unknown; dueDay?: unknown;
                                dueDate?: unknown; nl?: unknown } | null) ?? {};
      const cadastro = {
        monthlyValue: x.monthly_value == null ? null : Number(x.monthly_value),
        startYear: (x.start_year as number | null) ?? null,
        startMonth: (x.start_month as number | null) ?? null,
        endYear: (x.end_year as number | null) ?? null,
        endMonth: (x.end_month as number | null) ?? null,
        faixas: steps.length,
        ano: typeof meta.ano === "number" ? meta.ano : null,
        totalValue: typeof meta.totalValue === "number" ? meta.totalValue : null,
        dueDay: typeof meta.dueDay === "number" ? meta.dueDay : null,
        dueDate: typeof meta.dueDate === "string" && meta.dueDate ? meta.dueDate : null,
        nl: typeof meta.nl === "string" && meta.nl.trim() ? meta.nl : null,
      };
      const faixas = (faixasPor.get(c.id) ?? [])
        .slice()
        .sort((a, b) => a.ordem - b.ordem)
        .map((f) => ({
          id: f.id,
          ordem: f.ordem,
          valor: Number(f.valor),
          vencimento: f.vencimento ?? null,
          referenciaAno: f.referencia_ano ?? null,
          referenciaMes: f.referencia_mes ?? null,
        mesOrdinal: f.mes_ordinal ?? null,
          documentoId: null,
          pagina: 0,
          trecho: "",
          confianca: null,
          observacao: null,
          conferidoEm: null,
        }));
      const v = vereditoDoContrato({
        campos,
        cadastro,
        faixas,
        steps,
        regime: ehRegime(c.regime_pagamento) ? (c.regime_pagamento as RegimePagamento) : null,
        aluguelLido: campos.find((k) => k.campo === "aluguel_mensal")?.valorNum ?? null,
        faixasAviso: (c as { faixas_aviso?: string | null }).faixas_aviso ?? null,
        // O gabarito da CATEGORIA desta cadeia. `undefined` quando a categoria
        // não tem gabarito — e aí o recuo do §2.1 volta a valer, como recuo.
        rotulos: rotulosPorPerfil.get(String((c as { perfil?: string }).perfil ?? "")),
      });
      out[c.extra_id as string]!.veredito = {
        resumo: v.resumo,
        divergencias: v.divergencias,
        semRegime: v.semRegime,
      };
    }
    return out;
  });

export interface LinhaContrato {
  id: string;
  identificador: string;
  unitId: string;
  extraId: string | null;
  extraLabel: string | null;
  /** O imóvel da unidade a que o contrato está ligado (0207). `null` = não ligado a nenhum. */
  imovelId: string | null;
  documentos: number;
  paginasLidas: number;
  status: StatusContrato;
  semContratoPrincipal: boolean;
  /** Algum documento da cadeia voltou ao gerente e ainda não foi reenviado.
   * `null` quando a consulta falhou e não foi possível saber. */
  temDevolucaoAberta: boolean | null;
  /** O tipo de leitura da cadeia. `null` = guardada sem leitor (subcategoria sem gabarito, 0199). */
  perfil: string | null;
  /** A subcategoria do Acordo (0198) — é ela que vira pasta na tela. */
  subcategoria: string | null;
  /** Posição na hierarquia da unidade. `null` = ninguém classificou ainda. */
  posicao: PosicaoContrato | null;
  /** O que é o imóvel. `null` = ninguém classificou ainda. */
  tipo: TipoImovel | null;
  /** Obrigatória quando `tipo = 'outro'`; nula no resto. */
  descricao: string | null;

  /** Campos e faixas ainda não conferidos. `null` quando não foi possível
   * contar — meia contagem é contagem errada. */
  pendencias: number | null;
  /** Total de campos e faixas conferíveis — o denominador de `pendencias`.
   * Sem ele a tela diz «13 por conferir» sem dizer de quantos, e 13 de 14 é
   * uma notícia bem diferente de 13 de 23. `null` pela mesma razão de
   * `pendencias`: meia contagem é contagem errada.
   *
   * Os campos vêm do GABARITO da categoria (`legal_gabaritos`), não da
   * contagem do que o leitor devolveu — senão leitura pior encolhe o
   * denominador em silêncio. As faixas continuam contadas como vieram: quantos
   * degraus um contrato tem é do contrato, não da categoria. */
  conferiveis: number | null;
  /** Valor mensal do cadastro ligado, em reais. `null` quando não há cadastro
   *  (`extraId` nulo) OU quando a leitura de `extras` falhou. A tela separa os
   *  dois casos olhando o `extraId`. */
  valorMensal: number | null;
  /** Os documentos da cadeia com a data do próprio papel, para a legenda.
   *  `dataDocumento` é `null` quando o leitor não achou o fecho. */
  documentosDetalhe: Array<{ papel: string; dataDocumento: string | null; ordem: number }>;
  createdAt: string;
}

export interface UnidadeDoCracha {
  id: string;
  name: string;
}

/**
 * As unidades que o crachá do M4 Acordo deixa ver — vem da RPC
 * `legal_minhas_unidades()`, que pergunta `legal_pode_unidade` unidade por
 * unidade. NUNCA use `listUnits` do Finance para isto.
 */
export const minhasUnidadesLegal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("legal_minhas_unidades");
    if (error) throw new Error(error.message);
    return ((data ?? []) as Array<{ unit_id: string; unit_name: string }>).map((u) => ({
      id: u.unit_id,
      name: u.unit_name,
    })) satisfies UnidadeDoCracha[];
  });

/** As categorias do Acordo (0198) e quais tipos de leitura têm leitor de verdade (ficha + gabarito ativos). */
export const catalogoAcordo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CatalogoAcordo> => {
    const sb = context.supabase;
    const [c, s, p, g] = await Promise.all([
      sb.from("m4_acordo_categorias" as never).select("key, nome, nome_na_m4, ordem, ordem_academia"),
      sb.from("m4_acordo_subcategorias" as never).select("key, categoria, nome, escopo, perfil, ordem"),
      sb.from("legal_perfis").select("perfil").eq("ativo", true),
      sb.from("legal_gabaritos").select("perfil").eq("ativo", true),
    ]);
    // «não sei» ≠ «não há»: falhou, falha inteira.
    for (const r of [c, s, p, g]) if (r.error) throw new Error(r.error.message);
    const comGabarito = new Set(((g.data ?? []) as { perfil: string }[]).map((x) => x.perfil));
    return {
      categorias: ((c.data ?? []) as { key: string; nome: string; nome_na_m4: string | null; ordem: number; ordem_academia: number | null }[]).map((x) => ({
        key: x.key, nome: x.nome, nomeNaM4: x.nome_na_m4, ordem: x.ordem, ordemAcademia: x.ordem_academia,
      })),
      subcategorias: (s.data ?? []) as SubcategoriaAcordo[],
      perfisComLeitor: ((p.data ?? []) as { perfil: string }[]).map((x) => x.perfil).filter((x) => comGabarito.has(x)),
    };
  });

export interface DocumentoDaCadeia {
  id: string;
  papel: string;
  nomeArquivo: string;
  bytes: number;
  paginas: number;
  ocrStatus: string;
  ocrErro: string | null;
  /** Só a devolução aberta (`resolvido_em is null`); `null` quando não há. */
  devolucao: { motivo: string; devolvidoEm: string } | null;
  /** `true` quando a consulta de devoluções falhou e não foi possível saber. */
  devolucaoDesconhecida: boolean;
  /** Qual leitor atende o documento: «v1» (produção) ou «v2» (leitor novo, em teste). */
  leitor: string;
  /** Leitor v2: há cópia pesquisável GUARDADA (texto selecionável sobre a imagem). */
  pesquisavel: boolean;
  /**
   * Leitor v2: subcategoria do Acordo que o leitor SUGERE pelo texto. É sugestão —
   * não muda a categoria do contrato. `null` = não houve sugestão (v1, ou v2 sem pistas).
   */
  categoriaSugerida: { key: string; nome: string | null; como: string | null; motivo: string | null } | null;
  /**
   * Leitor v2: alguma página guarda a posição das palavras (destaque do trecho na página).
   * `null` = a consulta falhou e não sei — a tela então não oferece «Gravar posições».
   */
  temPosicoes: boolean | null;
}

/** Um trecho achado pela busca em todas as páginas lidas (leitor v2, `legal_buscar`). */
export interface ResultadoBusca {
  contratoId: string;
  documentoId: string;
  nomeArquivo: string;
  pagina: number;
  /** Trecho com o termo entre « » (ts_headline). */
  trecho: string;
}

/** Mínimo de caracteres do motivo — o mesmo do `check` de `legal_devolucoes`. */
export const MOTIVO_DEVOLUCAO_MIN = 10;
export const MOTIVO_DEVOLUCAO_MAX = 1000;

export const listContratos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: contratos, error } = await context.supabase
      .from("legal_contratos")
      .select("id, unit_id, extra_id, identificador, titulo, status, ficha, perfil, subcategoria, posicao, tipo, descricao, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    if (!contratos?.length) return [] as LinhaContrato[];

    const ids = contratos.map((c) => c.id);
    const { data: docs, error: e2 } = await context.supabase
      .from("legal_documentos")
      .select("id, contrato_id, nome_arquivo, papel, ordem, data_documento, principal")
      .in("contrato_id", ids);
    if (e2) throw new Error(e2.message);

    const { temPendenciaSemPrincipal, ehPosicao, ehTipoImovel, PERFIL_FICHA } = await import("./upload");

    const { contarPaginasPorDocumento, somarPaginasPorContrato } = await import("./paginas.server");
    const paginasPorDocumento = await contarPaginasPorDocumento(context.supabase, (docs ?? []).map((d) => d.id));
    const paginasPorContrato = somarPaginasPorContrato(docs ?? [], paginasPorDocumento);

    // O imóvel de cada cadeia (0207). A coluna ainda não está nos tipos gerados, daí o `as never`.
    // Falhou = falha inteira: a Locação é montada por imóvel, e «sem imóvel» não pode ser chute.
    const im = await context.supabase.from("legal_contratos").select("id, imovel_id" as never).in("id", ids);
    if (im.error) throw new Error(im.error.message);
    const imovelDe: Record<string, string | null> = {};
    for (const x of (im.data ?? []) as unknown as { id: string; imovel_id: string | null }[]) imovelDe[x.id] = x.imovel_id;

    const extraIds = contratos.map((c) => c.extra_id).filter((v): v is string => !!v);
    let labels: Record<string, string> = {};
    let valores: Record<string, number | null> = {};
    // O erro desta consulta É lido: a policy `extras_read` exige papel do M4
    // Finance, então um usuário só do M4 Acordo não lê `extras` nenhum — e a
    // tela tem de dizer «não sei», nunca «não tem».
    let extrasErro = false;
    if (extraIds.length) {
      const { data: extras, error: extrasError } = await context.supabase
        .from("extras")
        .select("id, label, monthly_value")
        .in("id", extraIds);
      if (extrasError) extrasErro = true;
      labels = (extras ?? []).reduce<Record<string, string>>((acc, x) => {
        acc[x.id] = x.label;
        return acc;
      }, {});
      valores = (extras ?? []).reduce<Record<string, number | null>>((acc, x) => {
        acc[x.id] = x.monthly_value == null ? null : Number(x.monthly_value);
        return acc;
      }, {});
    }


    // Devoluções abertas da tela inteira em UMA consulta — nunca uma por linha.
    const docIds = (docs ?? []).map((d) => d.id);
    let devolucaoErro = false;
    const contratoComDevolucao = new Set<string>();
    if (docIds.length) {
      const { data: devol, error: devolError } = await context.supabase
        .from("legal_devolucoes")
        .select("documento_id")
        .is("resolvido_em", null)
        .in("documento_id", docIds);
      if (devolError) devolucaoErro = true;
      const contratoPorDoc = new Map((docs ?? []).map((d) => [d.id, d.contrato_id]));
      for (const d of devol ?? []) {
        const cid = contratoPorDoc.get(d.documento_id);
        if (cid) contratoComDevolucao.add(cid);
      }
    }

    // Duas consultas para a tela inteira — nunca uma por contrato, do mesmo jeito
    // que as devoluções logo acima já fazem.
    // Continuam DUAS consultas para a tela inteira — só trazem `conferido_em`
    // junto, para contar o total e o pendente na mesma passada.
    const [campos, faixas, gabaritos] = await Promise.all([
      context.supabase.from("legal_campos").select("contrato_id, campo, conferido_em")
        .in("contrato_id", ids),
      context.supabase.from("legal_faixas").select("contrato_id, conferido_em")
        .in("contrato_id", ids),
      context.supabase.from("legal_gabaritos").select("perfil, campo").eq("ativo", true),
    ]);
    const pendenciaErro = !!campos.error || !!faixas.error || !!gabaritos.error;

    // O gabarito e a leitura respondem perguntas diferentes: `legal_gabaritos`
    // diz o que se DEVIA procurar, `legal_campos` diz o que se ACHOU. O
    // denominador sai do gabarito — se saísse da leitura, um leitor que
    // produzisse menos encolheria o denominador e ninguém perceberia.
    const previstosPorPerfil = new Map<string, Set<string>>();
    for (const g of gabaritos.data ?? []) {
      const set = previstosPorPerfil.get(g.perfil) ?? new Set<string>();
      set.add(g.campo);
      previstosPorPerfil.set(g.perfil, set);
    }

    const camposPorContrato = new Map<string, CampoLido[]>();
    for (const k of campos.data ?? []) {
      const arr = camposPorContrato.get(k.contrato_id) ?? [];
      arr.push({ campo: k.campo, conferido: k.conferido_em != null });
      camposPorContrato.set(k.contrato_id, arr);
    }

    // As faixas NÃO entram no gabarito: quantos degraus um contrato tem é do
    // contrato, não da categoria. Elas continuam contadas como vieram.
    const faixaTotal = new Map<string, number>();
    const faixaPendente = new Map<string, number>();
    for (const f of faixas.data ?? []) {
      faixaTotal.set(f.contrato_id, (faixaTotal.get(f.contrato_id) ?? 0) + 1);
      if (f.conferido_em == null) {
        faixaPendente.set(f.contrato_id, (faixaPendente.get(f.contrato_id) ?? 0) + 1);
      }
    }

    // A regra em si mora em `contagem.ts`, pura e com teste. Aqui só entra o
    // recorte desta cadeia.
    const contagemDaCadeia = (contratoId: string, perfil: string) =>
      contarConferiveis({
        camposLidos: camposPorContrato.get(contratoId) ?? [],
        previstos: previstosPorPerfil.get(perfil),
        faixasTotal: faixaTotal.get(contratoId) ?? 0,
        faixasPendentes: faixaPendente.get(contratoId) ?? 0,
      });

    // A ordem da cadeia: o principal primeiro; depois a ordem dos papéis na
    // ficha da categoria; depois `data_documento` crescente (sem data vai para
    // o fim), e `ordem` só como desempate. Papel desconhecido vai para o fim.
    const pesoPapel = (papel: string, perfil: string | null) => {
      // fichaDoPerfil: contrato sem tipo (guardado, sem leitor) ou de tipo que a tela não conhece não derruba a lista.
      const i = fichaDoPerfil(perfil).papeis.indexOf(papel as PapelDoc);
      return i < 0 ? 99 : i;
    };

    return contratos.map<LinhaContrato>((c) => {
      const perfilDaLinha = (c as { perfil: string | null }).perfil;
      const contagem = contagemDaCadeia(c.id, perfilDaLinha ?? "");
      const meus = (docs ?? []).filter((d) => d.contrato_id === c.id);
      const principal = meus.find((d) => d.principal) ?? meus[0];
      const detalhe = [...meus]
        .sort((a, b) => {
          if (a.principal !== b.principal) return a.principal ? -1 : 1;
          const pp = pesoPapel(a.papel, perfilDaLinha) - pesoPapel(b.papel, perfilDaLinha);
          if (pp !== 0) return pp;
          const da = a.data_documento ?? "";
          const db = b.data_documento ?? "";
          if (da !== db) {
            if (!da) return 1;
            if (!db) return -1;
            return da < db ? -1 : 1;
          }
          return (a.ordem ?? 0) - (b.ordem ?? 0);
        })
        .map((d) => ({ papel: d.papel, dataDocumento: d.data_documento ?? null, ordem: d.ordem ?? 0 }));
      return {
        id: c.id,
        identificador: c.identificador ?? c.titulo ?? principal?.nome_arquivo ?? c.id.slice(0, 8),
        unitId: c.unit_id,
        extraId: c.extra_id,
        imovelId: imovelDe[c.id] ?? null,
        extraLabel: extrasErro ? null : c.extra_id ? labels[c.extra_id] ?? null : null,
        documentos: meus.length,
        paginasLidas: paginasPorContrato[c.id] ?? 0,
        status: c.status as StatusContrato,
        semContratoPrincipal: temPendenciaSemPrincipal((c as { ficha?: unknown }).ficha),
        temDevolucaoAberta: devolucaoErro ? null : contratoComDevolucao.has(c.id),
        perfil: (c as { perfil: string | null }).perfil,
        subcategoria: (c as { subcategoria?: string | null }).subcategoria ?? null,
        posicao: ehPosicao(c.posicao) ? c.posicao : null,
        tipo: ehTipoImovel(c.tipo) ? c.tipo : null,
        descricao: c.descricao ?? null,

        pendencias: pendenciaErro ? null : contagem.pendencias,
        conferiveis: pendenciaErro ? null : contagem.conferiveis,
        valorMensal: extrasErro || !c.extra_id ? null : valores[c.extra_id] ?? null,
        documentosDetalhe: detalhe,
        createdAt: c.created_at,
      };
    });
  });

/** Documentos de uma cadeia, para a linha que expande em `/acordo/contratos`. */
export const listDocumentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ contratoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: docs, error } = await context.supabase
      .from("legal_documentos")
      .select("id, papel, nome_arquivo, bytes, ocr_status, ocr_erro, ordem, leitor, categoria_sugerida, categoria_sugerida_como, categoria_sugerida_motivo, pesquisavel_em")
      .eq("contrato_id", data.contratoId)
      .order("ordem", { ascending: true });
    if (error) throw new Error(error.message);
    if (!docs?.length) return [] as DocumentoDaCadeia[];

    const { contarPaginasPorDocumento } = await import("./paginas.server");
    const chavesSugeridas = [...new Set(docs.map((d) => d.categoria_sugerida).filter((k): k is string => !!k))];
    const [paginas, devolucoes, subcats, comPosicoes] = await Promise.all([
      contarPaginasPorDocumento(context.supabase, docs.map((d) => d.id)),
      context.supabase
        .from("legal_devolucoes")
        .select("documento_id, motivo, devolvido_em")
        .is("resolvido_em", null)
        .in("documento_id", docs.map((d) => d.id)),
      chavesSugeridas.length
        ? // tabela das subcategorias do Acordo (criada pelo ramo de configurações; ainda fora dos tipos do main)
          (context.supabase as unknown as {
            from: (t: string) => { select: (c: string) => { in: (c: string, v: string[]) => PromiseLike<{ data: Array<{ key: string; nome: string }> | null; error: { message: string } | null }> } };
          }).from("m4_acordo_subcategorias").select("key, nome").in("key", chavesSugeridas)
        : Promise.resolve({ data: [] as Array<{ key: string; nome: string }>, error: null }),
      // páginas com posição das palavras (leitor v2) — só o id do documento, nunca o JSON das palavras
      context.supabase
        .from("legal_paginas")
        .select("documento_id")
        .in("documento_id", docs.map((d) => d.id))
        .not("palavras", "is", null),
    ]);
    const posicoesDesconhecidas = !!comPosicoes.error;
    const docsComPosicoes = new Set((comPosicoes.data ?? []).map((x) => x.documento_id));
    // Sem o nome (consulta falhou), a tela mostra a CHAVE — nunca some com a sugestão.
    const nomeSub = new Map<string, string>((subcats.data ?? []).map((x) => [x.key, x.nome]));
    const devolucaoErro = !!devolucoes.error;
    const abertaPorDoc = new Map<string, { motivo: string; devolvidoEm: string }>();
    for (const d of devolucoes.data ?? []) {
      abertaPorDoc.set(d.documento_id, { motivo: d.motivo, devolvidoEm: d.devolvido_em });
    }
    return docs.map<DocumentoDaCadeia>((d) => ({
      id: d.id,
      papel: d.papel,
      nomeArquivo: d.nome_arquivo,
      bytes: Number(d.bytes ?? 0),
      paginas: paginas[d.id] ?? 0,
      ocrStatus: d.ocr_status,
      ocrErro: d.ocr_erro,
      devolucao: abertaPorDoc.get(d.id) ?? null,
      devolucaoDesconhecida: devolucaoErro,
      leitor: d.leitor ?? "v1",
      pesquisavel: !!d.pesquisavel_em,
      categoriaSugerida: d.categoria_sugerida
        ? {
            key: d.categoria_sugerida,
            nome: nomeSub.get(d.categoria_sugerida) ?? null,
            como: d.categoria_sugerida_como ?? null,
            motivo: d.categoria_sugerida_motivo ?? null,
          }
        : null,
      temPosicoes: posicoesDesconhecidas ? null : docsComPosicoes.has(d.id),
    }));
  });

/**
 * Leitor v2: posição das palavras e os números duvidosos de UMA página, para a tela
 * pintar o trecho citado sobre a página. `palavras: null` = página lida pelo leitor
 * antigo (não guardava posição) — «não tem», não «falhou». Falha da consulta vira erro.
 */
export const paginaParaConferir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ documentoId: z.string().uuid(), pagina: z.number().int().positive() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: linha, error } = await context.supabase
      .from("legal_paginas")
      .select("palavras, suspeitas, origem")
      .eq("documento_id", data.documentoId)
      .eq("pagina", data.pagina)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!linha) throw new Error("Página não encontrada nas páginas lidas deste documento.");
    return {
      origem: linha.origem ?? null,
      palavras: Array.isArray(linha.palavras) ? (linha.palavras as unknown as PalavraNaPagina[]) : null,
      suspeitas: Array.isArray(linha.suspeitas) ? (linha.suspeitas as unknown as SuspeitaNaPagina[]) : [],
    };
  });

/**
 * Busca por palavra em todas as páginas lidas (índice em português do Postgres,
 * `legal_buscar`). SECURITY INVOKER: cada um só acha página de contrato que já
 * pode ver — as mesmas policies da tela. Falha vira erro, nunca lista vazia.
 */
export const buscarNoAcervo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ q: z.string().trim().min(2).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: linhas, error } = await context.supabase.rpc("legal_buscar", { _q: data.q, _limite: 30 });
    if (error) throw new Error(error.message);
    return (linhas ?? []).map<ResultadoBusca>((l) => ({
      contratoId: l.contrato_id,
      documentoId: l.documento_id,
      nomeArquivo: l.nome_arquivo,
      pagina: l.pagina,
      trecho: l.trecho,
    }));
  });

/**
 * Devolver um documento ao gerente, com motivo. Quem pode devolver é a policy
 * `legal_devolucoes_devolver` — nenhuma verificação de papel em TypeScript.
 */
export const devolverDocumento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        documentoId: z.string(),
        motivo: z.string().trim().min(MOTIVO_DEVOLUCAO_MIN).max(MOTIVO_DEVOLUCAO_MAX),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const ins = await context.supabase.from("legal_devolucoes").insert({
      documento_id: data.documentoId,
      motivo: data.motivo,
      devolvido_por: context.userId,
    } as never);
    if (ins.error) {
      // Índice único cru não diz nada a quem está na tela.
      if (ins.error.message.includes("legal_devolucoes_uma_aberta")) {
        throw new Error("este documento já está devolvido");
      }
      throw new Error(ins.error.message);
    }
    return { ok: true };
  });


/**
 * Link curto (60s) para uma pessoa abrir ou baixar o documento. Nunca reusa
 * `url_leitura`: aquele é credencial do worker e vale 7 dias.
 */
export const linkDoDocumento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ documentoId: z.string(), baixar: z.boolean().optional(), pesquisavel: z.boolean().optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: doc, error } = await context.supabase
      .from("legal_documentos")
      .select("id, storage_path, nome_arquivo, caminho_pesquisavel, pesquisavel_em")
      .eq("id", data.documentoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Documento não encontrado.");

    const { SEGUNDOS_LINK_VISUALIZACAO, linkLeituraValido } = await import("./upload");
    // Leitor v2: a cópia pesquisável só existe depois que o leitor a GUARDOU (pesquisavel_em).
    if (data.pesquisavel && !(doc.caminho_pesquisavel && doc.pesquisavel_em)) {
      throw new Error("Este documento ainda não tem cópia pesquisável.");
    }
    const caminho = data.pesquisavel ? doc.caminho_pesquisavel! : doc.storage_path;
    const nome = data.pesquisavel ? doc.nome_arquivo.replace(/\.[^.]+$/, "") + " (pesquisável).pdf" : doc.nome_arquivo;
    const opcoes = data.baixar ? { download: nome } : undefined;
    const { data: assinado, error: erroUrl } = await context.supabase.storage
      .from("legal-contratos")
      .createSignedUrl(caminho, SEGUNDOS_LINK_VISUALIZACAO, opcoes);
    if (erroUrl || !linkLeituraValido(assinado?.signedUrl)) {
      throw new Error("não consegui abrir o documento");
    }
    return { url: assinado!.signedUrl };
  });

/**

 * Apaga um documento da cadeia: primeiro o objeto no bucket, depois a linha.
 * Arquivo órfão é ruim; linha apontando para arquivo que não existe é pior.
 */
export const removerDocumento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: doc, error } = await context.supabase
      .from("legal_documentos")
      .select("id, contrato_id, storage_path, ocr_status, nome_arquivo, caminho_pesquisavel")
      .eq("id", data.documentoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Documento não encontrado.");
    if (doc.ocr_status === "rodando") throw new Error("aguarde a leitura terminar");

    // A categoria da cadeia decide qual papel é o principal. Ela é lida ANTES
    // de qualquer remoção: se a consulta falhar, nada foi apagado ainda.
    const { decidirDepoisDaRemocao, fichaComPendencia, PERFIL_FICHA, ehPerfil } = await import("./upload");
    const { data: cadeia, error: erroPerfil } = await context.supabase
      .from("legal_contratos")
      .select("perfil")
      .eq("id", doc.contrato_id)
      .maybeSingle();
    if (erroPerfil) throw new Error(`Não consegui ler a categoria da cadeia: ${erroPerfil.message}. Nada foi removido.`);
    if (!cadeia) throw new Error("Cadeia não encontrada. Nada foi removido.");
    const fichaDaCadeia = fichaDoPerfil(cadeia.perfil);

    // 14/12: o REGISTRO sai primeiro, numa transação no banco (0293) que também apaga os campos citados
    // deste documento e devolve a cadeia à extração. Antes o site apagava os arquivos primeiro e, quando o
    // banco recusava (legal_campos_citacao_ck), o PDF sumia e o contrato ficava. Recusa = nada apagado.
    const del = await (context.supabase as never as { rpc: (f: string, a: unknown) => Promise<{ error: { message: string } | null }> })
      .rpc("legal_remover_documento", { _documento_id: doc.id });
    if (del.error) throw new Error(del.error.message);

    // Arquivos só depois. Se falhar aqui, o cadastro já saiu: sobra arquivo solto no balde, que não
    // aparece em tela nenhuma — o erro inverso (contrato sem arquivo) é o que não pode acontecer.
    const rm = await context.supabase.storage
      .from("legal-contratos")
      .remove([doc.storage_path, ...(doc.caminho_pesquisavel ? [doc.caminho_pesquisavel] : [])]);
    if (rm.error) console.error(`[removerDocumento] arquivo não apagado (${doc.storage_path}): ${rm.error.message}`);

    const { data: restantes, error: e2 } = await context.supabase
      .from("legal_documentos")
      .select("papel")
      .eq("contrato_id", doc.contrato_id);
    if (e2) throw new Error(e2.message);

    const decisao = decidirDepoisDaRemocao(restantes ?? [], fichaDaCadeia.papelPrincipal);
    if (decisao.apagarContrato) {
      const delC = await context.supabase.from("legal_contratos").delete().eq("id", doc.contrato_id);
      if (delC.error) throw new Error(delC.error.message);
      return { contratoRemovido: true, semContratoPrincipal: false };
    }

    const { data: contrato } = await context.supabase
      .from("legal_contratos")
      .select("ficha")
      .eq("id", doc.contrato_id)
      .maybeSingle();
    const ficha = fichaComPendencia((contrato as { ficha?: unknown } | null)?.ficha, decisao.semContratoPrincipal);
    const upd = await context.supabase
      .from("legal_contratos")
      .update({ ficha: ficha as never })
      .eq("id", doc.contrato_id);
    if (upd.error) throw new Error(upd.error.message);
    return { contratoRemovido: false, semContratoPrincipal: decisao.semContratoPrincipal };
  });

/**
 * Leitor v2 — «Gravar posições» (proposta E / migration 0306, 14/12/2026): o leitor novo relê o
 * documento e grava SÓ a posição das palavras (o destaque do trecho na página), as notas e as
 * suspeitas. O texto citado, a ficha, as faixas e as conferências NÃO mudam, e a cadeia não volta
 * para a extração — quem garante é o banco (`legal_marcar_releitura_posicoes` e as funções do
 * worker com `releitura_modo = 'posicoes'`), não esta função. Se a leitura falhar, o documento
 * volta a «lido» com o texto de antes.
 */
export const gravarPosicoes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: doc, error } = await context.supabase
      .from("legal_documentos")
      .select("id, storage_path, ocr_status")
      .eq("id", data.documentoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Documento não encontrado.");
    if (doc.ocr_status !== "ok") throw new Error("Só um documento já lido pode ganhar posições.");

    const { SEGUNDOS_LINK_LEITURA, linkLeituraValido, expiraEmISO, caminhoPesquisavel } = await import("./upload");
    const { data: assinado, error: erroUrl } = await context.supabase.storage
      .from("legal-contratos")
      .createSignedUrl(doc.storage_path, SEGUNDOS_LINK_LEITURA);
    if (erroUrl || !linkLeituraValido(assinado?.signedUrl)) {
      throw new Error("não consegui gerar o link de leitura");
    }
    const destinoPesq = caminhoPesquisavel(doc.storage_path);
    const envio = await context.supabase.storage
      .from("legal-contratos")
      .createSignedUploadUrl(destinoPesq, { upsert: true });

    // a função ainda não está nos tipos gerados (migration 0306)
    const marcar = await (context.supabase.rpc as unknown as (
      f: string, a: Record<string, unknown>,
    ) => PromiseLike<{ error: { message: string } | null }>)("legal_marcar_releitura_posicoes", {
      _documento_id: doc.id,
      _url_leitura: assinado!.signedUrl,
      _url_expira_em: expiraEmISO(),
      _url_envio_pesquisavel: envio.data?.signedUrl ?? null,
      _caminho_pesquisavel: envio.data?.signedUrl ? destinoPesq : null,
    });
    if (marcar.error) throw new Error(marcar.error.message);
    return { ok: true as const };
  });

/**
 * Volta o documento para a fila de leitura: link novo e estado do OCR zerado.
 * As páginas velhas FICAM: `legal_worker_pagina` sobrescreve uma a uma, então
 * uma releitura que falha no meio deixa o texto anterior de pé em vez de zerar
 * o documento. A sobra — páginas além da contagem nova — é apagada pelo
 * `legal_worker_concluir`, que roda do lado do worker e só quando deu certo.
 */
export const reenviarParaLeitura = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ documentoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: doc, error } = await context.supabase
      .from("legal_documentos")
      .select("id, contrato_id, storage_path, ocr_status")
      .eq("id", data.documentoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Documento não encontrado.");
    if (doc.ocr_status === "rodando") throw new Error("aguarde a leitura terminar");

    const { SEGUNDOS_LINK_LEITURA, linkLeituraValido, expiraEmISO } = await import("./upload");
    const { data: assinado, error: erroUrl } = await context.supabase.storage
      .from("legal-contratos")
      .createSignedUrl(doc.storage_path, SEGUNDOS_LINK_LEITURA);
    if (erroUrl || !linkLeituraValido(assinado?.signedUrl)) {
      throw new Error("não consegui gerar o link de leitura");
    }

    // Leitor v2: link novo de envio da cópia pesquisável (o anterior vale só 2 h).
    const { caminhoPesquisavel } = await import("./upload");
    const destinoPesq = caminhoPesquisavel(doc.storage_path);
    const envio = await context.supabase.storage
      .from("legal-contratos")
      .createSignedUploadUrl(destinoPesq, { upsert: true });

    const upd = await context.supabase
      .from("legal_documentos")
      .update({
        url_leitura: assinado!.signedUrl,
        url_expira_em: expiraEmISO(),
        url_envio_pesquisavel: envio.data?.signedUrl ?? null,
        caminho_pesquisavel: envio.data?.signedUrl ? destinoPesq : null,
        ocr_status: "pendente",
        ocr_erro: null,
        ocr_inicio: null,
        ocr_fim: null,
        ocr_heartbeat: null,
        paginas: null,
      } as never)
      .eq("id", doc.id);
    if (upd.error) throw new Error(upd.error.message);

    // Reenviar o documento é a resposta à devolução: quem sobe de novo está
    // dizendo que atendeu o motivo. Fecha a devolução aberta, se houver.
    const devol = await context.supabase.rpc("legal_devolucao_resolver", {
      _documento_id: doc.id,
    });
    if (devol.error) throw new Error(devol.error.message);

    const { data: contrato } = await context.supabase
      .from("legal_contratos")
      .select("status")
      .eq("id", doc.contrato_id)
      .maybeSingle();
    const st = (contrato as { status?: string } | null)?.status;
    if (st === "erro" || st === "lido") {
      const updC = await context.supabase
        .from("legal_contratos")
        .update({ status: "recebido" } as never)
        .eq("id", doc.contrato_id);
      if (updC.error) throw new Error(updC.error.message);
    }
    return { ok: true };
  });

export interface FichaDaCadeia {
  contrato: {
    id: string;
    identificador: string;
    unitId: string;
    extraId: string | null;
    extraLabel: string | null;
    status: StatusContrato;
    documentos: number;
    paginas: number;
    modelo: string | null;
    extraidoEm: string | null;
    /**
     * Em que mês este contrato paga, em relação ao mês de uso. `null` = ninguém
     * respondeu ainda — e sem resposta a correção da vigência é recusada.
     */
    regimePagamento: RegimePagamento | null;
    regimeDefinidoEm: string | null;
    regimeDefinidoPor: string | null;
  };

  /** Só leitura do cadastro ligado; `null` quando não há `extra_id`. */
  cadastro: {
    monthlyValue: number | null;
    startYear: number | null;
    startMonth: number | null;
    endYear: number | null;
    endMonth: number | null;
    faixas: number;
    /** `meta.steps` normalizado; o que não for degrau é descartado sem lançar. */
    steps: Array<{ year: number; month: number; value: number }>;
    /** `meta.ano`/`meta.totalValue`/`meta.dueDay`/`meta.dueDate`/`meta.nl` do cadastro do IPTU. */
    ano: number | null;
    totalValue: number | null;
    dueDay: number | null;
    dueDate: string | null;
    nl: string | null;
  } | null;
  /** A categoria da cadeia — de onde sai o gabarito abaixo. */
  perfil: string | null;
  /** A subcategoria do Acordo (0198). */
  subcategoria: string | null;
  /**
   * Rótulo e ordem de cada campo da categoria. `null` = a consulta falhou;
   * gabarito vazio e gabarito que não consegui ler não são a mesma coisa.
   */
  gabarito: Array<{ campo: string; rotulo: string; ordem: number }> | null;
  campos: Array<{
    id: string;
    campo: string;
    valorTexto: string | null;
    valorConfirmado: string | null;
    valorNum: number | null;
    valorData: string | null;
    naoEncontrado: boolean;
    trecho: string | null;
    pagina: number | null;
    documentoId: string | null;
    papelDocumento: string | null;
    confianca: "alta" | "media" | "baixa" | null;
    observacao: string | null;
    conferidoEm: string | null;
  }>;
  /**
   * Meses já fechados da unidade do contrato — aviso, nunca bloqueio.
   * `null` quando a consulta falhou: "não há" e "não sei" não são a mesma coisa.
   */
  mesesFechados: Array<{ ano: number; mes: number }> | null;
  /** `null` quando a consulta do histórico falhou. */
  correcoes: CorrecaoAplicada[] | null;
  /**
   * Devoluções abertas dos documentos da cadeia. `null` quando a consulta
   * falhou — a tela diz "não sei", nunca "não há".
   */
  devolucoesAbertas: Array<{
    documentoId: string;
    papelDocumento: string | null;
    motivo: string;
    devolvidoEm: string;
  }> | null;

  /** Degraus de valor lidos do contrato, na ordem em que o documento os traz. */
  faixas: FaixaDaFicha[];
  /** Por que NENHUMA faixa foi gravada, quando a leitura viu escalonamento. */
  faixasAviso: string | null;

}

export interface FaixaDaFicha {
  id: string;
  ordem: number;
  valor: number;
  vencimento: string | null;
  referenciaAno: number | null;
  referenciaMes: number | null;
  /** Posição na série, contada de 1 a partir do início da vigência. */
  mesOrdinal: number | null;
  documentoId: string | null;
  papelDocumento: string | null;
  pagina: number;
  trecho: string;
  confianca: string | null;
  observacao: string | null;
  conferidoEm: string | null;
}

export interface CorrecaoAplicada {
  id: string;
  alvo: "aluguel" | "vigencia" | "escalonamento";
  resumo: string;
  /** DS-28: «<detalhe> de <de> para <para>» — a linha começa pelo que mudou. */
  mudanca: { detalhe: string | null; de: string; para: string };
  /** Nome de quem aplicou; `null` = não consegui ler (não é «ninguém»). */
  aplicadoPor: string | null;
  /** O primeiro trecho da justificativa gravada, para «ver trecho»; `null` se não houver. */
  fonte: { documentoId: string; pagina: number; trecho: string | null } | null;
  aplicadoEm: string;
  desfeitoEm: string | null;
}


/** A ficha campo a campo de uma cadeia: cabeçalho + os oito campos lidos. */
export const fichaDoContrato = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ contratoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: c, error } = await context.supabase
      .from("legal_contratos")
      .select(
        "id, unit_id, extra_id, identificador, titulo, status, perfil, subcategoria, faixas_aviso, regime_pagamento, regime_definido_em, regime_definido_por",
      )
      .eq("id", data.contratoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!c) throw new Error("Contrato não encontrado.");

    const [
      { data: docs, error: e2 },
      { data: campos, error: e3 },
      { data: faixasRows, error: eF },
      gabaritoRes,
    ] =
      await Promise.all([
      context.supabase
        .from("legal_documentos")
        .select("id, papel, nome_arquivo, paginas")
        .eq("contrato_id", c.id),
      context.supabase
        .from("legal_campos")
        .select(
          "id, campo, valor_texto, valor_confirmado, valor_num, valor_data, nao_encontrado, trecho, pagina, documento_id, confianca, observacao, conferido_em, modelo, extraido_em",
        )

        .eq("contrato_id", c.id),
      context.supabase
        .from("legal_faixas")
        .select(
          "id, ordem, valor, vencimento, referencia_ano, referencia_mes, mes_ordinal, documento_id, pagina, trecho, confianca, observacao, conferido_em",
        )
        .eq("contrato_id", c.id)
        .order("ordem", { ascending: true }),
      context.supabase
        .from("legal_gabaritos")
        .select("campo, rotulo, ordem")
        .eq("perfil", (c as { perfil: string | null }).perfil ?? "")
        .eq("ativo", true),
    ]);
    if (e2) throw new Error(e2.message);
    if (e3) throw new Error(e3.message);
    if (eF) throw new Error(eF.message);

    // 🔴 Consulta que falha não vira `[]`. Gabarito vazio e gabarito que não
    // consegui ler são coisas diferentes: com `[]` a tela mostraria o nome cru
    // do campo como se o gabarito não tivesse rótulo, quando na verdade eu não
    // sei. Com `null` ela mostra o nome cru também — mas por «não sei», e o
    // resto do sistema pode passar a distinguir os dois sem mudar de contrato.
    const gabarito = gabaritoRes.error
      ? null
      : (gabaritoRes.data ?? []).map((g) => ({
          campo: g.campo as string,
          rotulo: (g.rotulo as string | null) ?? (g.campo as string),
          ordem: (g.ordem as number | null) ?? Number.MAX_SAFE_INTEGER,
        }));

    const { totalPaginasDoContrato } = await import("./paginas.server");
    const papelPorDoc = (docs ?? []).reduce<Record<string, string>>((acc, d) => {
      acc[d.id] = d.papel;
      return acc;
    }, {});

    const { lerSteps } = await import("./escalonamento");
    let extraLabel: string | null = null;
    let cadastro: FichaDaCadeia["cadastro"] = null;
    if (c.extra_id) {
      const { data: extra } = await context.supabase
        .from("extras")
        .select("label, monthly_value, start_year, start_month, end_year, end_month, meta")
        .eq("id", c.extra_id)
        .maybeSingle();
      const x = extra as {
        label?: string;
        monthly_value?: number | null;
        start_year?: number | null;
        start_month?: number | null;
        end_year?: number | null;
        end_month?: number | null;
        meta?: unknown;
      } | null;
      extraLabel = x?.label ?? null;
      if (x) {
        const steps = (x.meta as { steps?: unknown } | null)?.steps;
        const meta = (x.meta as { ano?: unknown; totalValue?: unknown; dueDay?: unknown;
                                  dueDate?: unknown; nl?: unknown } | null) ?? {};
        cadastro = {
          monthlyValue: x.monthly_value == null ? null : Number(x.monthly_value),
          startYear: x.start_year ?? null,
          startMonth: x.start_month ?? null,
          endYear: x.end_year ?? null,
          endMonth: x.end_month ?? null,
          faixas: Array.isArray(steps) ? steps.length : 0,
          steps: lerSteps(steps),
          ano: typeof meta.ano === "number" ? meta.ano : null,
          totalValue: typeof meta.totalValue === "number" ? meta.totalValue : null,
          dueDay: typeof meta.dueDay === "number" ? meta.dueDay : null,
          dueDate: typeof meta.dueDate === "string" && meta.dueDate ? meta.dueDate : null,
          nl: typeof meta.nl === "string" && meta.nl.trim() ? meta.nl : null,
        };
      }
    }

    const ultimo = (campos ?? []).reduce<{ modelo: string | null; extraidoEm: string | null }>(
      (acc, k) => (!acc.extraidoEm || (k.extraido_em && k.extraido_em > acc.extraidoEm)
        ? { modelo: k.modelo ?? null, extraidoEm: k.extraido_em ?? null }
        : acc),
      { modelo: null, extraidoEm: null },
    );

    // Estas duas leituras são AVISO, não conteúdo: falhar nelas não derruba a
    // ficha. Mas silêncio não é resposta — o erro vira `null`, e a tela diz
    // "não sei" em vez de "não há".
    const [congelados, correcoes, devolucoes] = await Promise.all([
      context.supabase
        .from("resultado_congelado")
        .select("ano, mes")
        .eq("unit_id", c.unit_id)
        .eq("fechado", true)
        .eq("ativo", true),
      context.supabase
        .from("legal_correcoes")
        .select("id, alvo, antes, depois, justificativa, aplicado_por, aplicado_em, desfeito_em")
        .eq("contrato_id", c.id)
        .order("aplicado_em", { ascending: false }),
      // Aqui o `null` importa mais que nos outros dois: dizer "não há devolução"
      // quando a consulta falhou é oferecer um lançamento que o banco recusa.
      (docs ?? []).length
        ? context.supabase
            .from("legal_devolucoes")
            .select("documento_id, motivo, devolvido_em")
            .is("resolvido_em", null)
            .in("documento_id", (docs ?? []).map((d) => d.id))
            .order("devolvido_em", { ascending: false })
        : Promise.resolve({ data: [], error: null } as const),
    ]);

    const { resumoDaCorrecao, mudancaDaCorrecao } = await import("./correcao");
    // Nomes de quem aplicou: uma consulta só. Falhou → `null` por linha (a tela não afirma ninguém).
    const idsAplic = [...new Set((correcoes.data ?? []).map((r) => r.aplicado_por).filter(Boolean))] as string[];
    const nomes = idsAplic.length
      ? await context.supabase.from("profiles").select("id, display_name").in("id", idsAplic)
      : { data: [] as { id: string; display_name: string | null }[], error: null };
    const nomePor = new Map((nomes.error ? [] : nomes.data ?? []).map((p) => [p.id, p.display_name]));
    const fonteDa = (j: unknown): CorrecaoAplicada["fonte"] => {
      const x = Array.isArray(j) ? (j[0] as { documento_id?: string; pagina?: number; trecho?: string } | undefined) : undefined;
      return x?.documento_id && typeof x.pagina === "number" ? { documentoId: x.documento_id, pagina: x.pagina, trecho: x.trecho ?? null } : null;
    };

    const ficha: FichaDaCadeia = {
      mesesFechados: congelados.error
        ? null
        : (congelados.data ?? []).map((r) => ({ ano: r.ano, mes: r.mes })),
      devolucoesAbertas: devolucoes.error
        ? null
        : (devolucoes.data ?? []).map((r) => ({
            documentoId: r.documento_id,
            papelDocumento: papelPorDoc[r.documento_id] ?? null,
            motivo: r.motivo,
            devolvidoEm: r.devolvido_em,
          })),
      correcoes: correcoes.error
        ? null
        : (correcoes.data ?? []).map((r) => ({
            id: r.id,
            alvo: r.alvo as "aluguel" | "vigencia" | "escalonamento",
            resumo: resumoDaCorrecao(r.alvo as "aluguel" | "vigencia" | "escalonamento", r.antes as never, r.depois as never),
            mudanca: mudancaDaCorrecao(r.alvo as "aluguel" | "vigencia" | "escalonamento", r.antes as never, r.depois as never),
            aplicadoPor: r.aplicado_por ? nomePor.get(r.aplicado_por) ?? null : null,
            fonte: fonteDa(r.justificativa),
            aplicadoEm: r.aplicado_em,
            desfeitoEm: r.desfeito_em,
          })),


      faixas: (faixasRows ?? []).map((f) => ({
        id: f.id,
        ordem: f.ordem,
        valor: Number(f.valor),
        vencimento: f.vencimento ?? null,
        referenciaAno: f.referencia_ano ?? null,
        referenciaMes: f.referencia_mes ?? null,
        mesOrdinal: f.mes_ordinal ?? null,
        documentoId: f.documento_id ?? null,
        papelDocumento: f.documento_id ? papelPorDoc[f.documento_id] ?? null : null,
        pagina: f.pagina,
        trecho: f.trecho,
        confianca: f.confianca ?? null,
        observacao: f.observacao ?? null,
        conferidoEm: f.conferido_em ?? null,
      })),
      faixasAviso: (c as { faixas_aviso?: string | null }).faixas_aviso ?? null,

      contrato: {
        id: c.id,
        identificador: c.identificador ?? c.titulo ?? c.id.slice(0, 8),
        unitId: c.unit_id,
        extraId: c.extra_id ?? null,
        extraLabel,
        status: c.status as StatusContrato,
        documentos: (docs ?? []).length,
        paginas: totalPaginasDoContrato(docs ?? []) ?? 0,
        modelo: ultimo.modelo,
        extraidoEm: ultimo.extraidoEm,
        regimePagamento: ehRegime(c.regime_pagamento) ? c.regime_pagamento : null,
        regimeDefinidoEm: c.regime_definido_em ?? null,
        regimeDefinidoPor: c.regime_definido_por ?? null,
      },
      cadastro,
      perfil: (c as { perfil: string | null }).perfil,
      subcategoria: (c as { subcategoria?: string | null }).subcategoria ?? null,
      gabarito,
      campos: (campos ?? []).map((k) => ({
        id: k.id,
        campo: k.campo,
        valorTexto: k.valor_texto,
        valorConfirmado: k.valor_confirmado,
        valorNum: k.valor_num == null ? null : Number(k.valor_num),
        valorData: k.valor_data ?? null,
        naoEncontrado: k.nao_encontrado,
        trecho: k.trecho,
        pagina: k.pagina,
        documentoId: k.documento_id,
        papelDocumento: k.documento_id ? papelPorDoc[k.documento_id] ?? null : null,
        confianca: (k.confianca as "alta" | "media" | "baixa" | null) ?? null,
        observacao: k.observacao,
        conferidoEm: k.conferido_em,
      })),
    };

    return ficha;
  });

/**
 * Conferência de um campo. Sem `valor` é confirmação do que o leitor leu; com
 * `valor` é correção — e `valor_texto` fica intocado, para dar para medir
 * acerto do leitor depois.
 */
export const conferirCampo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ campoId: z.string(), valor: z.string().trim().min(1).optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: contratoId, error } = await (context.supabase as never as any).rpc(
      "legal_conferir_campo",
      { _campo_id: data.campoId, _valor: data.valor ?? null },
    );
    if (error) throw new Error(error.message);
    // `null` = não gravou: o campo já estava conferido e não veio valor novo.
    if (!contratoId) return { ok: true, status: null };

    const { acertarStatusDaCadeia } = await import("./conferencia.server");
    const status = await acertarStatusDaCadeia(context.supabase as never, contratoId as string);
    return { ok: true, status };
  });

/** Um segundo para desfazer: zera a conferência e devolve a cadeia para `lido`. */
export const desfazerConferencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ campoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: contratoId, error } = await (context.supabase as never as any).rpc(
      "legal_desfazer_campo",
      { _campo_id: data.campoId },
    );
    if (error) throw new Error(error.message);

    const { acertarStatusDaCadeia } = await import("./conferencia.server");
    const status = await acertarStatusDaCadeia(context.supabase as never, contratoId as string);
    return { ok: true, status };
  });



/**
 * A resposta de "quando este contrato paga". Grava só as três colunas do
 * regime em `legal_contratos` — nenhum número do cadastro muda por isto.
 */
export const definirRegimePagamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        contratoId: z.string(),
        regime: z.enum(["mes_anterior", "mes_de_uso", "mes_seguinte"]),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const upd = await context.supabase
      .from("legal_contratos")
      .update({
        regime_pagamento: data.regime,
        regime_definido_em: new Date().toISOString(),
        regime_definido_por: context.userId,
      } as never)
      .eq("id", data.contratoId);
    if (upd.error) throw new Error(upd.error.message);
    return { ok: true, regime: data.regime as RegimePagamento };
  });


/**
 * 🔴 `corrigirCadastro` FOI REMOVIDA em 08/09, e a remoção é a parte que
 * importa do fluxo novo.
 *
 * Ela corrigia o cadastro do M4 Contas direto, com uma única guarda:
 * `requireSupabaseAuth`. Nenhuma checagem de papel — quem estivesse logado e
 * conhecesse o endpoint reescrevia dado financeiro de qualquer cadeia.
 *
 * ⚠️ Server function É ENDPOINT HTTP. Deixá-la exportada «porque ninguém mais
 * chama» manteria a porta antiga aberta ao lado da nova, e o fluxo de
 * aprovação viraria teatro: bastaria chamar a antiga.
 *
 * Quem aplica agora é `aprovarCorrecao` (`correcaoPedida.functions.ts`), e ela
 * verifica `has_role(uid,'diretor')` ANTES de escrever.
 *
 * ⚠️ PORTA QUE CONTINUA ABERTA, e que eu não fechei aqui: `desfazerCorrecao`,
 * logo abaixo, também não checa papel. Quem desfaz derruba uma correção que a
 * direção aprovou. Fica anotado — é conserto de outra leva, e fingir que este
 * commit fechou tudo seria pior que dizer o que sobrou.
 */

/**
 * Grava o `antes` de volta no cadastro e carimba a linha como desfeita.
 *
 * 🔴 A guarda de PAPEL entrou em 08/09, e ela fecha a metade que faltava.
 * Desde o fluxo novo, corrigir o cadastro exige a direção do M4 Contas — mas
 * DESFAZER não exigia nada além de estar logado. O fluxo ficava guardado de um
 * lado e aberto do outro: quem não pôde corrigir podia derrubar a correção que
 * a direção aprovou, e o resultado no cadastro é o mesmo.
 *
 * ⚠️ É guarda de SERVIDOR, não de banco, e a diferença importa: ela roda onde o
 * navegador não alcança — `context.userId` vem da sessão verificada pelo
 * middleware —, mas NÃO protege uma chamada direta ao PostgREST sobre `extras`
 * ou `legal_correcoes`. Uma guarda de banco exigiria mover a reversão inteira
 * para SQL, o que é reescrever código que funciona. Fica dito, para quem vier
 * saber o que este commit fez e o que não fez.
 *
 * ⚠️ CUSTO, medido e aceito: correções aplicadas ANTES deste fluxo foram feitas
 * por quem conferia no M4 Acordo. A partir daqui essas pessoas não conseguem
 * desfazer as próprias — pedem à direção, como pedem a correção. O cadastro do
 * Finance é do Finance, e isso vale nos dois sentidos.
 */
export const desfazerCorrecao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ correcaoId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: ehDiretor, error: eRole } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "diretor",
    });
    if (eRole) throw new Error(eRole.message);
    if (!ehDiretor) {
      throw new Error(
        "só a direção do M4 Contas pode desfazer uma correção de cadastro.",
      );
    }
    const { reverterCorrecao } = await import("./correcao.server");
    return reverterCorrecao(context.supabase as never, {
      correcaoId: data.correcaoId,
      userId: context.userId,
    });
  });




/**
 * Conferir um degrau é dizer "o leitor leu certo". Nada de valor digitado à
 * mão nesta build: corrigir um degrau é outra conversa e tem outro risco.
 */
export const conferirFaixa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ faixaId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as never as any).rpc("legal_conferir_faixa", {
      _faixa_id: data.faixaId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const desfazerConferenciaFaixa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ faixaId: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as never as any).rpc("legal_desfazer_faixa", {
      _faixa_id: data.faixaId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
