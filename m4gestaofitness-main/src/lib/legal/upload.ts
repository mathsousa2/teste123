// Regras puras do envio de documento para o M4 Acordo. Nada de rede aqui.
import { placarCadastro } from "./comparacao";
import { avisoFaixasNaoAncoradas } from "./escalonamento";
import { contar } from "./plural";

export const PAPEIS = ["contrato", "cof", "aditivo", "anexo",
                       "notificacao", "boleto", "comprovante"] as const;
export type PapelDoc = (typeof PAPEIS)[number];

export const PAPEL_LABEL: Record<PapelDoc, string> = {
  contrato: "Contrato", cof: "COF", aditivo: "Aditivo", anexo: "Anexo",
  notificacao: "Notificação", boleto: "Boleto", comprovante: "Comprovante",
};

/** As categorias de contrato do M4 Acordo. Fonte única — a mesma lista do
 *  `legal_contratos_perfil_ck`. */
export const PERFIS = ["locacao", "franquia", "iptu"] as const;
export type PerfilContrato = (typeof PERFIS)[number];

export interface FichaCategoria {
  /** O rótulo na árvore, no seletor e no cabeçalho. */
  label: string;
  /** Usa posição na hierarquia da unidade? Só a locação, hoje. */
  usaPosicao: boolean;
  /** Usa o tipo do imóvel? Quem fala de um imóvel usa. */
  usaTipo: boolean;
  /** Como se chama UMA cadeia desta categoria, e várias. */
  substantivo: { um: string; muitos: string };
  /**
   * O `extras.kind` do M4 Contas que corresponde a esta categoria.
   * `null` = esta categoria não nasce de um cadastro do Finance.
   */
  kindDoFinance: string | null;
  /** Os papéis que esta categoria aceita, na ordem em que o seletor os mostra. */
  papeis: readonly PapelDoc[];
  /** O papel que a cadeia exige para não ficar incompleta. */
  papelPrincipal: PapelDoc;
  /**
   * Quando uma unidade normalmente tem só UMA cadeia desta categoria. Não é
   * trava — é aviso: a tela diz que já existe e deixa criar assim mesmo.
   *
   * · locação → `false`: a unidade tem primário, secundário e quantos «extra»
   *   precisar, e o índice `(unit_id, perfil, posicao)` já recusa dois
   *   primários. Avisar aqui seria ruído.
   * · franquia → `true`: uma unidade opera sob um contrato de franquia.
   * · IPTU → `false`: um por exercício, e vários por unidade é o normal.
   */
  esperaUmaPorUnidade: boolean;
}

export const PERFIL_FICHA: Record<PerfilContrato, FichaCategoria> = {
  locacao: { label: "Imóvel", usaPosicao: true, usaTipo: true, kindDoFinance: "locacao", substantivo: { um: "contrato", muitos: "contratos" }, papeis: ["contrato", "aditivo", "anexo"], papelPrincipal: "contrato", esperaUmaPorUnidade: false },
  // A COF vem primeiro no seletor porque a Lei 13.966/2019 a entrega dez dias
  // antes do contrato — mas quem manda na cadeia é o contrato.
  franquia: { label: "Franquia", usaPosicao: false, usaTipo: false, kindDoFinance: null, substantivo: { um: "contrato", muitos: "contratos" }, papeis: ["cof", "contrato", "aditivo", "anexo"], papelPrincipal: "contrato", esperaUmaPorUnidade: true },
  iptu: { label: "IPTU", usaPosicao: false, usaTipo: true, kindDoFinance: "iptu", substantivo: { um: "IPTU", muitos: "IPTUs" }, papeis: ["notificacao", "boleto", "comprovante", "anexo"], papelPrincipal: "notificacao", esperaUmaPorUnidade: false },
};

/** «2 contratos», «1 IPTU» — a contagem com a palavra da categoria. */
export function contagemDaCategoria(perfil: PerfilContrato, n: number): string {
  const s = PERFIL_FICHA[perfil].substantivo;
  return `${n} ${n === 1 ? s.um : s.muitos}`;
}

/** A categoria que corresponde a um `extras.kind`. `null` quando não há. */
export function perfilDoKind(kind: string): PerfilContrato | null {
  return PERFIS.find((p) => PERFIL_FICHA[p].kindDoFinance === kind) ?? null;
}

export function ehPerfil(v: unknown): v is PerfilContrato {
  return typeof v === "string" && (PERFIS as readonly string[]).includes(v);
}

/** A posição do contrato dentro da unidade e da categoria. */
export const POSICOES = ["primario", "secundario", "extra"] as const;
export type PosicaoContrato = (typeof POSICOES)[number];
export const POSICAO_LABEL: Record<PosicaoContrato, string> = {
  primario: "Primário",
  secundario: "Secundário",
  extra: "Extra",
};
export function ehPosicao(v: unknown): v is PosicaoContrato {
  return typeof v === "string" && (POSICOES as readonly string[]).includes(v);
}

/** O que é o imóvel — independente da posição. Um primário pode ser estacionamento. */
export const TIPOS_IMOVEL = ["academia", "estacionamento", "outro"] as const;
export type TipoImovel = (typeof TIPOS_IMOVEL)[number];
export const TIPO_IMOVEL_LABEL: Record<TipoImovel, string> = {
  academia: "Academia",
  estacionamento: "Estacionamento",
  outro: "Outro",
};
export function ehTipoImovel(v: unknown): v is TipoImovel {
  return typeof v === "string" && (TIPOS_IMOVEL as readonly string[]).includes(v);
}

/** Como o painel encontra a cadeia onde vai gravar. */
export type CaminhoDaCadeia = "dada" | "por-cadastro" | "nova";

/**
 * Os três caminhos, em ordem de precedência:
 *
 *  · `dada` — quem chamou já sabe qual é a cadeia (a tela da ficha sabe: o id
 *    está na URL). Não procura e NÃO CRIA.
 *  · `por-cadastro` — há `extra_id`: procura a cadeia viva daquele cadastro e
 *    cria se não houver. É o caminho do M4 Contas desde sempre.
 *  · `nova` — sem cadeia dada e sem cadastro: só resta criar. É a porta do M4
 *    Legal, aberta no L81.
 *
 * 🔴 Existe como função pura porque a precedência é a regra inteira, e ela
 * estava implícita num `if` dentro de 640 linhas de componente. Sem o primeiro
 * caminho, a cadeia avulsa criada pela porta nunca podia receber um segundo
 * documento: o painel sempre inseria outra cadeia.
 */
export function caminhoDaCadeia(destino: {
  contratoId?: string | null;
  extraId: string | null;
}): CaminhoDaCadeia {
  if (destino.contratoId) return "dada";
  if (destino.extraId) return "por-cadastro";
  return "nova";
}


export const TIPOS_ACEITOS = ["application/pdf", "image/jpeg", "image/png"] as const;
export const LIMITE_BYTES = 100 * 1024 * 1024; // 100 MB por arquivo

export function tipoAceito(file: { type: string; name: string }): boolean {
  if ((TIPOS_ACEITOS as readonly string[]).includes(file.type)) return true;
  return /\.(pdf|jpe?g|png)$/i.test(file.name);
}

export function recusaDoArquivo(file: { type: string; name: string; size: number }): string | null {
  if (!tipoAceito(file)) return "aceita apenas PDF, JPG e PNG";
  if (file.size > LIMITE_BYTES) return "acima de 100 MB";
  return null;
}

/** Precisa de pelo menos um arquivo com o papel principal da categoria. */
export function podeEnviar(papeis: PapelDoc[], papelPrincipal: PapelDoc): boolean {
  return papeis.some((p) => p === papelPrincipal);
}

/** Um arquivo só pode ser enviado com hash calculado e sem ser repetido na cadeia. */
export function podeEnviarArquivo(a: { sha: string | null; duplicado: boolean }): boolean {
  return !!a.sha && !a.duplicado;
}

/** O primeiro papel da ficha que não é o principal — o acompanhante típico. */
export function papelSecundario(ficha: FichaCategoria): PapelDoc {
  return ficha.papeis.find((p) => p !== ficha.papelPrincipal) ?? ficha.papelPrincipal;
}

/**
 * Papel sugerido ao soltar arquivos. Cadeia nova: o primeiro é o principal da
 * categoria e o resto é o acompanhante. Cadeia que já existe: tudo entra como
 * acompanhante.
 */
export function papelPadrao(indice: number, temContratoVivo: boolean, ficha: FichaCategoria): PapelDoc {
  if (temContratoVivo) return papelSecundario(ficha);
  return indice === 0 ? ficha.papelPrincipal : papelSecundario(ficha);
}

/** `ficha.pendencias.sem_contrato_principal`, sem apagar o resto da ficha. */
export function fichaComPendencia(
  ficha: unknown,
  semContratoPrincipal: boolean,
): Record<string, unknown> {
  const base = (ficha && typeof ficha === "object" && !Array.isArray(ficha) ? { ...(ficha as Record<string, unknown>) } : {});
  const pendAtual = base.pendencias;
  const pend = { ...(pendAtual && typeof pendAtual === "object" && !Array.isArray(pendAtual) ? (pendAtual as Record<string, unknown>) : {}) };
  if (semContratoPrincipal) pend.sem_contrato_principal = true;
  else delete pend.sem_contrato_principal;
  if (Object.keys(pend).length) base.pendencias = pend;
  else delete base.pendencias;
  return base;
}

export function temPendenciaSemPrincipal(ficha: unknown): boolean {
  if (!ficha || typeof ficha !== "object") return false;
  const pend = (ficha as { pendencias?: unknown }).pendencias;
  if (!pend || typeof pend !== "object") return false;
  return (pend as { sem_contrato_principal?: unknown }).sem_contrato_principal === true;
}

/** O que fazer com a cadeia depois de apagar um documento dela. */
export function decidirDepoisDaRemocao(
  restantes: Array<{ papel: string }>,
  papelPrincipal: PapelDoc,
): { apagarContrato: boolean; semContratoPrincipal: boolean } {
  if (!restantes.length) return { apagarContrato: true, semContratoPrincipal: false };
  return { apagarContrato: false, semContratoPrincipal: !restantes.some((d) => d.papel === papelPrincipal) };
}

/** Nome seguro para caminho do bucket, sem perder a extensão. */
export function nomeSeguro(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120) || "documento";
}

/** `{contrato_id}/{ordem}-{nome-do-arquivo}` */
export function caminhoDocumento(contratoId: string, ordem: number, nome: string): string {
  return `${contratoId}/${ordem}-${nomeSeguro(nome)}`;
}

/**
 * Leitor v2 (item 4): onde o worker guarda a cópia PESQUISÁVEL do PDF. Fica na pasta do
 * contrato — a primeira pasta do caminho é o que a regra de acesso do balde confere —,
 * numa subpasta própria, com o mesmo nome do original.
 */
export function caminhoPesquisavel(storagePath: string): string {
  const i = storagePath.indexOf("/");
  const pasta = storagePath.slice(0, i), resto = storagePath.slice(i + 1);
  return `${pasta}/pesquisavel/${resto.replace(/\.[^./]+$/, "")}.pdf`;
}

/** SHA-256 em hex minúsculo, calculado no navegador. */
export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Erro de índice único (contrato_id, sha256): arquivo repetido no contrato. */
export function textoErroDb(error: unknown): string {
  if (!error || typeof error !== "object") return String(error ?? "");
  const e = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown; name?: unknown };
  return [e.code, e.message, e.details, e.hint, e.name]
    .filter((v): v is string => typeof v === "string")
    .join(" ");
}

export function ehViolacaoUnica(error: unknown): boolean {
  const msg = textoErroDb(error);
  return /(^|\s)23505(\s|$)|duplicate key|unique/i.test(msg);
}

export function ehDuplicado(error: unknown): boolean {
  const msg = textoErroDb(error);
  return ehViolacaoUnica(error) && /legal_documentos_sha_uq|sha256|\bsha\b/i.test(msg);
}

export function ehConflitoOrdem(error: unknown): boolean {
  const msg = textoErroDb(error);
  return ehViolacaoUnica(error) && /ordem|documentos_contrato_id_ordem/i.test(msg);
}

/**
 * `legal_documentos_principal_uq` recusa um segundo documento principal na
 * mesma cadeia. A mensagem nomeia os papéis desta categoria.
 */
export function mensagemSePrincipalDuplicado(error: unknown, ficha: FichaCategoria): string | null {
  if (!ehViolacaoUnica(error)) return null;
  if (!/legal_documentos_principal_uq/i.test(textoErroDb(error))) return null;
  const outros = ficha.papeis.filter((p) => p !== ficha.papelPrincipal).map((p) => PAPEL_LABEL[p]);
  const alternativas = outros.length > 1
    ? `${outros.slice(0, -1).join(", ")} ou ${outros[outros.length - 1]}`
    : outros[0] ?? "outro papel";
  return `Esta cadeia já tem ${PAPEL_LABEL[ficha.papelPrincipal]} — marque este arquivo como ${alternativas}.`;
}

/**
 * `legal_contratos_posicao_uq` recusa uma segunda cadeia viva com a mesma
 * posição na mesma unidade e categoria. A mensagem crua do banco não serve.
 */
export function mensagemSePosicaoDuplicada(
  error: unknown,
  posicaoLabel: string,
  perfilLabel: string,
  unidade: string,
): string | null {
  if (!ehViolacaoUnica(error)) return null;
  if (!/legal_contratos_posicao_uq/i.test(textoErroDb(error))) return null;
  return `Já existe um contrato ${posicaoLabel} de ${perfilLabel} em ${unidade}. Arquive o atual ou escolha outra posição.`;
}

/** «aguardando_assinatura» e «aguardando_anexo»: contrato de trabalho aberto pelo Equipe, ainda sem PDF (0303, D-95). */
export type StatusContrato = "recebido" | "lendo" | "lido" | "conferido" | "arquivado" | "erro" | "aguardando_assinatura" | "aguardando_anexo";

export interface EstadoContrato {
  /** Cadeia no M4 Acordo — leva a `/acordo/contratos/$contratoId`. */
  contratoId: string;
  status: StatusContrato;
  paginasLidas: number;
  paginasTotal: number | null;
  ocrErro: string | null;
  /**
   * `legal_contratos.extracao_status`: pendente | rodando | ok | erro.
   * Estado da SEGUNDA máquina — a que lê o texto e preenche a ficha.
   * Independente de `status`, que é do OCR: `legal_worker_extrair_concluir`
   * não encosta nele.
   *
   * Opcional pela mesma razão que `perfil` é: os testes que já existem montam
   * `EstadoContrato` sem ele.
   */
  extracaoStatus?: string;
  /** Documentos na cadeia. */
  documentos?: number;
  /** Cadeia registrada sem o contrato original — só aditivo/anexo. */
  semContratoPrincipal?: boolean;
  /**
   * A categoria da cadeia. Opcional de propósito: `marcaLegal` não precisa dela,
   * e os testes que já existem montam `EstadoContrato` sem ela. Quem precisa é a
   * tela, para nomear o papel principal da categoria certa.
   */
  perfil?: PerfilContrato;
  /**
   * `legal_contratos.faixas_aviso`: o leitor viu escalonamento no contrato e não
   * conseguiu ancorá-lo em meses. Com isso preenchido, «conciliado» fica
   * indisponível.
   */
  faixasAviso?: string | null;
  /**
   * O confronto com o cadastro ligado. Ausente quando não há o que comparar —
   * cadeia sem cadastro, ou status anterior a `conferido`. O cartão não desenha
   * degraus, então o `VereditoEscalonamento` não vem junto.
   */
  veredito?: {
    resumo: { confere: number; diverge: number; comparaveis: number };
    divergencias: string[];
    semRegime: boolean;
  };
}

/**
 * O que a marca do M4 Acordo e o balão precisam saber, derivado do estado da
 * cadeia. A marca nunca muda de cor: o que muda é o véu de opacidade. A
 * opacidade cheia fica reservada para o degrau que ainda não existe — o
 * confronto com este cadastro —, então nenhum estado daqui chega a 1.
 */
export interface MarcaLegal {
  titulo: string;
  /** Frase em português direto sobre o que está acontecendo. */
  frase: string;
  /** Documentos/páginas, quando houver. */
  numeros: string | null;
  /** Véu de opacidade da marca em repouso. */
  opacidade: number;
  /** Cinza discreto: sem contrato ou cadeia arquivada. */
  discreta: boolean;
  /** Badge âmbar — a única coisa que grita. */
  badge: boolean;
  /** O que vai escrito no badge: «!» ou o número de divergências («9+» acima de 9). */
  badgeTexto: string;
  /** Halo azul: só no degrau «conciliado com o contrato». É o prêmio. */
  halo: boolean;
  /** Etapa `Conciliado` cumprida na trilha do balão. */
  conciliado: boolean;
  /** Placar pronto (`4 de 4 conferem`), quando há o que comparar. */
  placar: string | null;
  /** Até três frases de divergência; a quarta em diante fica na ficha. */
  divergencias: string[];
  /** Quantas divergências sobraram além das mostradas. */
  maisDivergencias: number;
  /**
   * O texto do `faixas_aviso` como o leitor o escreveu, já formatado por
   * `avisoFaixasNaoAncoradas`. Vai em letra miúda no corpo do balão.
   */
  avisoFaixas: string | null;
  /** Ação principal do rodapé do balão. */
  acao: "importar" | "acompanhar" | "ficha";
}

type BaseMarca = Pick<MarcaLegal, "titulo" | "frase" | "numeros" | "opacidade" | "discreta" | "acao">;

const MARCA_PADRAO = {
  badge: false,
  badgeTexto: "!",
  halo: false,
  conciliado: false,
  placar: null,
  divergencias: [] as string[],
  maisDivergencias: 0,
  avisoFaixas: null as string | null,
} satisfies Omit<MarcaLegal, keyof BaseMarca>;

export function marcaLegal(e: EstadoContrato | null | undefined): MarcaLegal {
  if (!e) {
    return {
      ...MARCA_PADRAO,
      titulo: "Sem documento no M4 Acordo",
      frase: "Este cadastro ainda não tem documento guardado.",
      numeros: null,
      opacidade: 0.72,
      discreta: true,
      acao: "importar",
    };
  }
  const n = e.documentos ?? 0;
  const docs = contar(n, "documento", "documentos");
  const docsComPaginas =
    e.paginasTotal != null ? `${docs} · ${contar(e.paginasTotal, "página", "páginas")}` : docs;
  const pend = e.semContratoPrincipal === true;

  const base = ((): BaseMarca => {
    switch (e.status) {
      case "recebido":
        return {
          titulo: "Na fila de leitura",
          frase: "A leitura começa em instantes.",
          numeros: docs,
          opacidade: 0.32,
          discreta: false,
          acao: "acompanhar",
        };
      case "lendo":
        return {
          titulo: "Lendo o documento",
          frase: "As páginas estão sendo lidas agora.",
          numeros: e.paginasTotal != null
            ? `${e.paginasLidas} de ${contar(e.paginasTotal, "página", "páginas")}`
            : docs,
          opacidade: 0.32,
          discreta: false,
          acao: "acompanhar",
        };
      case "lido":
        return {
          titulo: "Lido, ainda não conferido",
          frase: "O texto foi lido. Nada foi comparado com este cadastro.",
          numeros: docsComPaginas,
          opacidade: 0.5,
          discreta: false,
          acao: "ficha",
        };
      case "conferido":
        return {
          titulo: "Conferido campo a campo",
          frase: "Os campos foram conferidos contra o documento. Ainda não foi comparado com este cadastro.",
          numeros: docsComPaginas,
          opacidade: 0.75,
          discreta: false,
          acao: "ficha",
        };
      case "erro":
        return {
          titulo: "Falha ao ler",
          frase: e.ocrErro ?? "A leitura falhou.",
          numeros: docs,
          opacidade: 0.75,
          discreta: false,
          acao: "ficha",
        };
      case "arquivado":
      default:
        return {
          titulo: "Arquivado no M4 Acordo",
          frase: "A cadeia está arquivada.",
          numeros: docs,
          opacidade: 0.72,
          discreta: true,
          acao: "ficha",
        };
    }
  })();

  // A leitura deu certo e a extração não. `status` não sabe disso —
  // `legal_worker_extrair_concluir` grava só `extracao_status` —, então sem este
  // ramo a marca diria «Lido, ainda não conferido» e ofereceria uma ficha que
  // não foi montada, ou que guarda valores de uma leitura anterior.
  //
  // Só sobre `lido` e `conferido`: em `recebido` e `lendo` a leitura está
  // acontecendo agora, e um `erro` ali é de um ciclo anterior; em `erro` e
  // `arquivado` o texto de hoje já está certo.
  const extracaoFalhou =
    e.extracaoStatus === "erro" && (e.status === "lido" || e.status === "conferido");

  const gritaPorLeitura = e.status === "erro" || pend || extracaoFalhou;
  const m: MarcaLegal = {
    ...MARCA_PADRAO,
    ...base,
    // Só o texto muda: números, opacidade, discreta e ação seguem do estado.
    //
    // 🔴 A frase MENTIA, e a mentira desligava a pessoa da saída. Ela dizia
    // «não precisa reenviar — quem cuida disso já foi avisado». Medido em
    // 07/09: NINGUÉM é avisado. `legal_worker_extrair_concluir` só faz `update`
    // na linha; `agenda-leitor.js` e `leitor-extrai.js` escrevem em `stdout` e
    // mais nada; zero ocorrências de Resend, e-mail, webhook ou notificação
    // ligadas a falha de extração — no app e no worker.
    //
    // Era o §3 na forma mais cara: a tela afirmando o que não sabe E suprimindo
    // a correção. «Não precisa reenviar» convencia quem podia curar a cadeia a
    // não fazer nada, e a cadeia ficava em «Lido, sem os campos» para sempre.
    //
    // ⚠️ A frase nomeia o lugar do botão, e não o balão: `reenviarParaLeitura`
    // só é oferecida em `DocumentosDaCadeia`. Até 14/12 ela existia só na LISTA;
    // desde o desenho de 14/12 mora na FICHA (`/acordo/contratos/$contratoId`),
    // no bloco «Documentos», e a lista não tem mais os arquivos. A frase acompanhou.
    ...(extracaoFalhou
      ? {
          titulo: "Lido, sem os campos",
          frase: "Li o documento, mas não consegui preencher os campos. Ninguém foi avisado automaticamente — para tentar de novo, use «Reenviar para leitura» em Documentos, na ficha do contrato. Se a ficha mostrar valores, são de uma leitura anterior.",
        }
      : {}),
    badge: gritaPorLeitura,
  };

  // A conciliação só existe em cima de `conferido`: antes disso não há o que
  // comparar, e os degraus de leitura valem palavra por palavra.
  const v = e.veredito;
  if (e.status !== "conferido" || !v) return m;

  // Com a extração em erro, o veredito abaixo foi calculado sobre campos de
  // uma leitura anterior. Nenhuma frase de conciliação pode ser dita em cima
  // disso.
  if (extracaoFalhou) return m;

  // O contrato declarou degraus que ninguém conseguiu ler. Não muda nenhuma
  // conta — só tira «conciliado» de cima da mesa.
  const aviso = avisoFaixasNaoAncoradas(e.faixasAviso);
  const degrausNaoLidos = aviso != null;
  const comAviso = { ...m, avisoFaixas: aviso };

  // 1 — regime não respondido.
  if (v.semRegime) {
    return {
      ...comAviso,
      titulo: "Falta responder quando este documento paga",
      frase:
        "Ninguém respondeu em que mês este documento paga. Sem isso, as datas não podem ser comparadas com o cadastro.",
      opacidade: 0.75,
      badge: true,
      badgeTexto: "!",
    };
  }

  // 2 — divergência concreta vem antes da incerteza: é mais acionável.
  if (v.resumo.diverge > 0) {
    const n = v.resumo.diverge;
    return {
      ...comAviso,
      titulo: `Não concilia · ${n} ${n === 1 ? "divergência" : "divergências"}`,
      frase: v.divergencias[0] ?? "O cadastro não bate com o documento.",
      placar: placarCadastro(v.resumo).texto,
      divergencias: v.divergencias.slice(0, 3),
      maisDivergencias: Math.max(0, v.divergencias.length - 3),
      opacidade: 0.75,
      badge: true,
      badgeTexto: gritaPorLeitura ? "!" : n > 9 ? "9+" : String(n),
    };
  }

  // 3 — degraus não lidos: «conciliado» fica indisponível.
  if (degrausNaoLidos) {
    return {
      ...comAviso,
      titulo: "Degraus não lidos — não dá para conciliar",
      frase:
        "O contrato tem degraus que a leitura não conseguiu converter em meses. Enquanto isso não for resolvido, o cadastro não pode ser dado como conciliado.",
      placar: v.resumo.comparaveis > 0 ? placarCadastro(v.resumo).texto : null,
      opacidade: 0.75,
      badge: true,
      badgeTexto: "!",
    };
  }

  // 4 — nada comparável.
  if (v.resumo.comparaveis === 0) return comAviso;

  // 5 — tudo confere.
  return {
    ...comAviso,
    titulo: "Conciliado com o documento",
    frase: "O cadastro bate com o papel.",
    placar: placarCadastro(v.resumo).texto,
    opacidade: 1,
    halo: !gritaPorLeitura,
    conciliado: true,
  };
}


/** `max(ordem) + 1` — cadeia vazia começa em 1. */
export function proximaOrdemDe(ultimaOrdem: number | null | undefined): number {
  return (ultimaOrdem ?? 0) + 1;
}

/** Link de leitura entregue ao worker do OCR: 7 dias. */
export const SEGUNDOS_LINK_LEITURA = 60 * 60 * 24 * 7;

/** Link de visualização para uma pessoa: vive o tempo de um clique. */
export const SEGUNDOS_LINK_VISUALIZACAO = 60;

/** Só serve link https — qualquer outra coisa é documento que nunca será lido. */
export function linkLeituraValido(url: string | null | undefined): boolean {
  return typeof url === "string" && url.startsWith("https://");
}

/** Agora + 7 dias, em ISO. */
export function expiraEmISO(agora: Date = new Date()): string {
  return new Date(agora.getTime() + SEGUNDOS_LINK_LEITURA * 1000).toISOString();
}

/** Bloco de estado mostrado no topo do painel de importar. */
export interface BlocoEstadoCadeia {
  titulo: string;
  detalhe: string | null;
  comLink: boolean;
}

export function blocoEstadoCadeia(
  e: EstadoContrato | null | undefined,
  documentos: number,
): BlocoEstadoCadeia | null {
  if (!e) return null;
  const docs = contar(documentos, "documento", "documentos");
  switch (e.status) {
    case "lido":
    case "conferido":
      return {
        // A mesma distinção da marca: lido não quer dizer com os campos preenchidos.
        titulo: e.extracaoStatus === "erro" ? "Lido, sem os campos" : "Já tem documento lido",
        detalhe: e.paginasTotal != null
          ? `${docs}, ${contar(e.paginasTotal, "página", "páginas")}`
          : docs,
        comLink: true,
      };
    case "lendo":
      return {
        titulo: "Lendo os documentos",
        detalhe: e.paginasTotal != null
          ? `${e.paginasLidas} de ${contar(e.paginasTotal, "página", "páginas")}`
          : docs,
        comLink: false,
      };
    case "recebido":
      return { titulo: "Na fila de leitura", detalhe: docs, comLink: false };
    case "erro":
      // Sem `ocr_erro` o detalhe fica vazio: repetir "falha ao ler o contrato"
      // logo abaixo do título só dobra a mesma frase.
      return { titulo: "Falha ao ler", detalhe: e.ocrErro ?? null, comLink: true };
    default:
      return null;
  }
}

/**
 * Texto da área de soltar arquivo. Neutro de propósito: em português o gênero
 * muda com a palavra, e concordância errada é pior que texto genérico.
 */
export function textoAreaSoltar(temContratoVivo: boolean): string {
  return temContratoVivo
    ? "Solte aqui outro documento desta cadeia"
    : "Arraste o documento aqui ou clique para escolher";
}

/**
 * As duas frases do balão quando a cadeia está sem o documento principal.
 *
 * Função pura para poder ser testada — o componente só imprime o que ela devolve.
 * É o mesmo caminho do `contagem.ts`: a regra sai do JSX e ganha teste.
 *
 * Sem `perfil`, cai no texto neutro. Genérico é pior que específico, mas é
 * MUITO melhor que mentiroso: dizer «Contrato» para um IPTU manda a pessoa
 * procurar um papel que não existe naquele seletor.
 *
 * A frase não leva artigo antes do nome do papel — «o Contrato» e «a Notificação»
 * mudam o artigo, e template com concordância erra em silêncio. É a mesma forma
 * que `mensagemSePrincipalDuplicado` já usa.
 */
export function avisoSemPrincipal(perfil: PerfilContrato | undefined): {
  aviso: string;
  /** O rótulo do papel principal, ou `null` quando a categoria não veio. */
  papel: string | null;
} {
  const ficha = perfil ? PERFIL_FICHA[perfil] : null;
  if (!ficha) {
    return { aviso: "Falta o documento principal desta cadeia.", papel: null };
  }
  const papel = PAPEL_LABEL[ficha.papelPrincipal];
  return { aviso: `Falta o principal desta cadeia: ${papel}.`, papel };
}

/**
 * O aviso de que a unidade já tem cadeia desta categoria — ou `null` quando não
 * há nada a dizer.
 *
 * Função pura para poder ser testada: a tela só imprime o que ela devolve. E é
 * a ficha da categoria que decide, não um `if (perfil === "franquia")` — do
 * mesmo jeito que `usaPosicao` e `usaTipo` já decidem o resto.
 *
 * 🔴 Aviso, nunca trava: o sistema não sabe quantos contratos de franquia uma
 * unidade pode legitimamente ter. Ele mostra o que existe; quem decide é quem
 * está criando.
 */
export function avisoDeDuplicata(perfil: PerfilContrato, quantasJaExistem: number): string | null {
  if (!PERFIL_FICHA[perfil].esperaUmaPorUnidade) return null;
  if (quantasJaExistem <= 0) return null;
  return `Esta unidade já tem ${contagemDaCategoria(perfil, quantasJaExistem)} nesta categoria. `
       + `Criar outra é permitido — confira se é isso mesmo.`;
}
