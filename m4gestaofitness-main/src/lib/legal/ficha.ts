// Regras puras da ficha de conferência do M4 Legal. Nada de rede aqui.
import { PAPEL_LABEL, type PapelDoc } from "./upload";


export type Confianca = "alta" | "media" | "baixa";

export interface CampoFicha {
  id: string;
  campo: string;
  valorTexto: string | null;
  valorConfirmado: string | null;
  valorNum?: number | null;
  valorData?: string | null;

  naoEncontrado: boolean;
  trecho: string | null;
  pagina: number | null;
  documentoId: string | null;
  papelDocumento: string | null;
  confianca: Confianca | null;
  observacao: string | null;
  conferidoEm: string | null;
}

/**
 * O rótulo do campo, para a tela.
 *
 * Sai do GABARITO da categoria (`legal_gabaritos.rotulo`) — a mesma tabela que
 * o leitor lê desde o L73. Antes era um `Record` em código com os oito nomes
 * da locação, e o resultado era a ficha do IPTU mostrando `TOTAL_A_PAGAR` à
 * pessoa que ia conferir.
 *
 * 🔴 As duas fontes já tinham divergido em três de oito rótulos — «Prazo» vs
 * «Prazo em meses», «Dia de vencimento» vs «Dia do vencimento», «Matrícula» vs
 * «Matrícula do imóvel». Uma delas era cópia, e cópia diverge.
 *
 * ⭐ Sem gabarito devolve o NOME DO CAMPO. É feio, e é honesto: a tela mostra
 * o que sabe em vez de inventar um rótulo bonito.
 */
export function rotuloCampo(campo: string, rotulos?: ReadonlyMap<string, string>): string {
  return rotulos?.get(campo) ?? campo;
}

/**
 * Ordena pela ORDEM do gabarito da categoria. Campo fora do gabarito cai no
 * fim, em ordem alfabética — igual ao que a versão anterior fazia com campo
 * desconhecido.
 */
export function ordenarCampos<T extends { campo: string }>(
  campos: readonly T[],
  ordem?: ReadonlyMap<string, number>,
): T[] {
  const pos = (c: string) => ordem?.get(c) ?? Number.MAX_SAFE_INTEGER;
  return [...campos].sort((a, b) => pos(a.campo) - pos(b.campo) || a.campo.localeCompare(b.campo));
}


/** Um campo só pode ser confirmado com citação de origem. Sem trecho, não grava. */
export function temCitacao(c: Pick<CampoFicha, "trecho" | "naoEncontrado">): boolean {
  return !c.naoEncontrado && !!c.trecho && c.trecho.trim().length > 0;
}

/** Lote confirma só o que tem citação E confiança `alta` E ainda não foi conferido. */
export function alvosDoLote<T extends Pick<CampoFicha, "trecho" | "naoEncontrado" | "confianca" | "conferidoEm">>(
  campos: readonly T[],
): T[] {
  return campos.filter((c) => temCitacao(c) && c.confianca === "alta" && !c.conferidoEm);
}

export function rotuloBotaoLote(quantos: number): string {
  if (quantos === 1) return "Confirmar 1 campo de confiança alta";
  return `Confirmar ${quantos} campos de confiança alta`;
}

export function andamentoConferencia(campos: readonly Pick<CampoFicha, "conferidoEm">[]): string {
  const feitos = campos.filter((c) => !!c.conferidoEm).length;
  return `${feitos} de ${campos.length} conferidos`;
}

/** `alta` discreta; `media` âmbar; `baixa` âmbar com mais peso. */
export function classeConfianca(c: Confianca | null): string {
  if (c === "baixa") return "text-warning font-semibold";
  if (c === "media") return "text-warning";
  return "text-muted-foreground";
}

/** `Contrato · página 2` — a procedência da citação, em uma linha. */
export function procedencia(papel: string | null, pagina: number | null): string {
  const nome = papel ? PAPEL_LABEL[papel as PapelDoc] ?? papel : "Documento";
  return pagina != null ? `${nome} · página ${pagina}` : nome;
}

/** O leitor de PDF do navegador entende `#page=N`. Sem página, a URL vai crua. */
export function urlComPagina(url: string, pagina: number | null | undefined): string {
  if (pagina == null || !Number.isFinite(pagina) || pagina < 1) return url;
  return `${url}#page=${Math.trunc(pagina)}`;
}

/** Por que um campo sem citação não entra no lote — a tela precisa dizer isso. */
export const MOTIVO_SEM_CITACAO =
  "Sem trecho de origem, este valor não pode ser confirmado em lote — só digitado.";

/** Valor que a ficha mostra: a correção de uma pessoa manda sobre a leitura. */
export function valorExibido(c: Pick<CampoFicha, "valorTexto" | "valorConfirmado">): string | null {
  return c.valorConfirmado ?? c.valorTexto ?? null;
}

export function textoExtraidoEm(extraidoEm: string | null, modelo: string | null): string | null {
  if (!extraidoEm) return null;
  const d = new Date(extraidoEm);
  if (Number.isNaN(d.getTime())) return null;
  const quando = d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return modelo ? `extraído em ${quando} por ${modelo}` : `extraído em ${quando}`;
}
