/**
 * ORDEM PARA O BANCO — documento de execução, uma página por contrato.
 *
 * REGRA DURA: aqui não entra estudo. Nada de critério, economia, desconto,
 * projeção ou valores de custo. A ordem é POR PARCELA: o valor de cada parcela
 * muda todo dia, então quem apura é quem cobra, na data do efetivo pagamento.
 */
import type { SimMes } from "@/lib/finance/amortizacaoSim";
import { agruparPorContrato } from "@/lib/finance/planoMatriz";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

export interface ContratoOrdem {
  id: string;
  label: string;
  titular?: string | null;
  titular_cnpj?: string | null;
  banco?: string | null;
  agencia?: string | null;
  conta_debito?: string | null;
  nro_contrato?: string | null;
}

export interface LinhaParcelaOrdem {
  /** "12 de 48" ou "—" */
  parcela: string;
  /** dd/mm/aaaa */
  vencimento: string;
}

export interface PaginaOrdem {
  contratoId: string;
  titulo: string;
  identificacao: { rotulo: string; valor: string }[];
  emissao: string;
  pagamento: string;
  pedido: string;
  parcelas: LinhaParcelaOrdem[];
  apuracao: string;
  encargos: string;
  solicitante: string;
  camposSolicitante: string[];
  protocolo: string;
}

export const FRASE_APURACAO =
  "Pedimos que o banco apure o valor devido de cada parcela relacionada na data do efetivo pagamento. " +
  "Esta ordem é por parcela, e não por valor: o que deve ser liquidado é o conjunto de parcelas listado acima.";

export const FRASE_ENCARGOS =
  "Pedimos também a redução dos encargos remuneratórios de forma proporcional à antecipação, " +
  "com o recálculo do saldo devedor e a emissão do cronograma remanescente após a liquidação.";

export const TITULO_PROTOCOLO = "Protocolo / confirmação do banco";

/**
 * SOLICITANTE — linhas EM BRANCO, para assinar à mão. Nome e cargo nunca são
 * deduzidos do perfil logado: quem autoriza a liquidação assina, não o sistema.
 */
export const TITULO_SOLICITANTE = "Solicitante";
export const CAMPOS_SOLICITANTE = [
  "Nome",
  "Cargo / qualificação",
  "Data",
  "Assinatura",
];

const dt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** «Hoje» em São Paulo (era UTC: depois das 21h a ordem saía com a data de amanhã — varredura 12/12/2026). */
export const hojeIso = () => hojeSaoPaulo();


function frasePedido(n: number): string {
  return n === 1
    ? "Solicitamos a liquidação antecipada parcial do contrato acima, mediante o pagamento da parcela relacionada a seguir."
    : `Solicitamos a liquidação antecipada parcial do contrato acima, mediante o pagamento das ${n} parcelas relacionadas a seguir.`;
}

/** Monta uma página por contrato a partir do mês do plano. Nenhum valor monetário sai daqui. */
export function montarOrdemBanco(args: {
  mes: SimMes | null | undefined;
  contratos: ContratoOrdem[];
  /** data de emissão do documento (ISO) — padrão: hoje */
  emissao?: string;
  /** data pretendida do pagamento (ISO) — padrão: hoje */
  pagamento?: string;
}): PaginaOrdem[] {
  const emissao = args.emissao ?? hojeIso();
  const pagamento = args.pagamento ?? emissao;
  const byId = new Map(args.contratos.map((c) => [c.id, c]));

  return agruparPorContrato(args.mes).map((g) => {
    const c = byId.get(g.id);
    const identificacao: { rotulo: string; valor: string }[] = [];
    const push = (rotulo: string, valor: string | null | undefined) => {
      if (valor && String(valor).trim())
        identificacao.push({ rotulo, valor: String(valor).trim() });
    };
    push("Titular", c?.titular);
    push("CNPJ", c?.titular_cnpj);
    push("Banco", c?.banco);
    push("Agência", c?.agencia);
    push("Conta de débito", c?.conta_debito);
    push("Contrato nº", c?.nro_contrato);

    return {
      contratoId: g.id,
      titulo: g.label,
      identificacao,
      emissao: dt(emissao),
      pagamento: dt(pagamento),
      pedido: frasePedido(g.parcelas),
      parcelas: g.compras.map((p) => ({
        parcela: p.nro ? `${p.nro}${p.prazoMeses ? ` de ${p.prazoMeses}` : ""}` : "—",
        vencimento: dt(p.vencimento),
      })),
      apuracao: FRASE_APURACAO,
      encargos: FRASE_ENCARGOS,
      solicitante: TITULO_SOLICITANTE,
      camposSolicitante: [...CAMPOS_SOLICITANTE],
      protocolo: TITULO_PROTOCOLO,

    };
  });
}

/** Serialização em texto da página — é o que a suíte confere. */
export function textoOrdem(p: PaginaOrdem): string {
  return [
    "Ordem de liquidação antecipada parcial",
    p.titulo,
    ...p.identificacao.map((i) => `${i.rotulo}: ${i.valor}`),
    `Emissão: ${p.emissao}`,
    `Pagamento pretendido: ${p.pagamento}`,
    p.pedido,
    "Parcela | Vencimento",
    ...p.parcelas.map((l) => `${l.parcela} | ${l.vencimento}`),
    p.apuracao,
    p.encargos,
    p.solicitante,
    ...p.camposSolicitante,
    p.protocolo,
  ].join("\n");
}

export function nomeArquivoOrdem(unidade: string): string {
  const slug =
    unidade
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Unidade";
  return `M4_Ordem_Banco_${slug}_${hojeIso()}.pdf`;
}
