/**
 * Imóveis da academia (0207, ficha completa 0211). Gustavo 10/12/2026: «assim o imóvel é cadastrado da página
 * da unidade e já reflete no contas». Um imóvel por linha em `m4_unidade_imoveis`; o aluguel e o IPTU do Contas
 * (`extras.imovel_id`) e os contratos do Acordo (`legal_contratos.imovel_id`) apontam para ele.
 *
 * - A CATEGORIA é o principal; o complemento do nome só distingue dois da mesma categoria. O nome é derivado.
 * - O imóvel PRINCIPAL tem o endereço da unidade (mora em `m4_unidades`, que site e apontamentos leem) e é
 *   editado aqui; os outros têm endereço próprio.
 */

export const USOS_IMOVEL = [
  { k: "academia", n: "Academia" },
  { k: "estacionamento", n: "Estacionamento" },
  { k: "deposito", n: "Depósito" },
  { k: "outro", n: "Outro" },
] as const;
export type UsoImovel = (typeof USOS_IMOVEL)[number]["k"];

export const REGIMES_IMOVEL = [
  { k: "aluguel", n: "Aluguel" },
  { k: "bts", n: "Built to suit (BTS)" },
  { k: "proprio", n: "Próprio" },
  { k: "comodato", n: "Comodato" },
  { k: "sublocacao", n: "Sublocação" },
] as const;
export type RegimeImovel = (typeof REGIMES_IMOVEL)[number]["k"];

export const STATUS_IMOVEL = [
  { k: "em_estudo", n: "Em estudo" },
  { k: "negociacao", n: "Negociação" },
  { k: "obra", n: "Obra" },
  { k: "operando", n: "Operando" },
  { k: "encerrado", n: "Encerrado" },
] as const;
export type StatusImovel = (typeof STATUS_IMOVEL)[number]["k"];

export const nomeDoUso = (u: string) => USOS_IMOVEL.find((x) => x.k === u)?.n ?? u;
export const nomeDoRegime = (r: string | null) => (r ? (REGIMES_IMOVEL.find((x) => x.k === r)?.n ?? r) : null);
export const nomeDoStatus = (s: string | null) => (s ? (STATUS_IMOVEL.find((x) => x.k === s)?.n ?? s) : null);

/** O nome que o Contas mostra: «Academia», «Estacionamento · Fundos». */
export function nomeDoImovel(uso: UsoImovel, complemento: string | null | undefined): string {
  const c = complemento?.trim();
  return c ? `${nomeDoUso(uso)} · ${c}` : nomeDoUso(uso);
}

/** De onde veio o valor de um campo. Sem entrada em `origens` = digitado (se tem valor) ou vazio. */
export interface OrigemCampo {
  fonte: "digitado" | "lido" | "conferido";
  contratoId?: string;
  documento?: string;
}

export interface VinculoContas {
  id: string;
  kind: "locacao" | "iptu";
  /** Ano do IPTU (meta.ano) ou ano de início da locação. */
  ano: number;
}

export interface EnderecoImovel {
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
}

export interface ImovelFicha extends EnderecoImovel {
  id: string;
  unidadeId: string;
  nome: string;
  uso: UsoImovel;
  complementoNome: string | null;
  /** Imóvel principal: o endereço é o da unidade. */
  principal: boolean;
  regime: RegimeImovel | null;
  status: StatusImovel | null;
  proprietario: string | null;
  matricula: string | null;
  cartorio: string | null;
  iptuSql: string | null;
  areaTerrenoM2: number | null;
  areaConstruidaM2: number | null;
  areaUtilM2: number | null;
  vagas: number | null;
  situacao: "ativo" | "encerrado";
  origens: Record<string, OrigemCampo>;
  /** O que o Contas tem ligado a este imóvel. */
  contas: VinculoContas[];
  /** Subcategorias dos contratos do Acordo ligados (ex.: imovel_locacao, imovel_iptu). */
  acordo: string[];
  /** Pedidos ao M4 Acordo ainda abertos para este imóvel (0213). */
  pedidos: { subcategoria: string; pedidoEm: string }[];
}

/**
 * O que um imóvel precisa ter no M4 Acordo (passo 5, Gustavo 10/12): o documento da posse depende do regime
 * (próprio não tem contrato de posse; sem regime, não se sabe qual pedir), e todo imóvel tem IPTU e seguro.
 */
export function documentosEsperados(regime: RegimeImovel | null): string[] {
  const posse: Record<RegimeImovel, string | null> = {
    aluguel: "imovel_locacao",
    sublocacao: "imovel_locacao",
    bts: "imovel_bts",
    comodato: "imovel_comodato",
    proprio: null,
  };
  const p = regime ? posse[regime] : null;
  return [...(p ? [p] : []), "imovel_iptu", "imovel_seguro"];
}

/** O que falta na ficha do imóvel — só o que se pode exigir de todo imóvel. */
export function faltandoImovel(
  i: Pick<ImovelFicha, "logradouro" | "regime" | "areaConstruidaM2" | "iptuSql" | "proprietario" | "matricula">,
): string[] {
  const f: string[] = [];
  if (!i.logradouro) f.push("endereço");
  if (!i.regime) f.push("regime");
  if (i.areaConstruidaM2 == null) f.push("área construída");
  if (!i.iptuSql) f.push("inscrição do IPTU");
  if (!i.matricula) f.push("matrícula");
  if (!i.proprietario && i.regime !== "proprio") f.push("proprietário");
  return f;
}

/** A situação da lista acompanha o status: «Encerrado» sai da lista ativa e do Contas. */
export function situacaoDoStatus(status: StatusImovel | null, atual: "ativo" | "encerrado"): "ativo" | "encerrado" {
  if (status === "encerrado") return "encerrado";
  if (status) return "ativo";
  return atual;
}

/** SQL do IPTU de São Paulo: 000.000.0000-0. Outros formatos passam como digitados. */
export function formatarSqlIptu(v: string): string {
  const d = v.replace(/\D/g, "");
  if (d.length !== 11) return v.trim();
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 10)}-${d.slice(10)}`;
}

export function enderecoEmLinha(e: EnderecoImovel): string | null {
  const rua = [e.logradouro, e.numero].filter(Boolean).join(", ");
  const s = [rua, e.complemento, e.bairro].filter(Boolean).join(" · ");
  return s || null;
}

/** Coluna do banco de cada campo da ficha — é a chave de `origens` (campo mudado à mão perde o selo). */
export const COLUNA_DO_CAMPO: Record<string, string> = {
  proprietario: "proprietario",
  matricula: "matricula",
  cartorio: "cartorio",
  iptuSql: "iptu_sql",
  areaTerrenoM2: "area_terreno_m2",
  areaConstruidaM2: "area_construida_m2",
  areaUtilM2: "area_util_m2",
  vagas: "vagas",
  regime: "regime",
  cep: "cep",
  logradouro: "logradouro",
  numero: "numero",
  complemento: "complemento",
  bairro: "bairro",
  cidade: "cidade",
  uf: "uf",
};
