/**
 * Unidades e Marcas (Configurações › Unidades / Marcas) — tipos e regras puras.
 * Banco: migration 0188 (m4_unidades + m4_unidade_{contratos,sistemas,contas,agregadores}); a marca é
 * `m4_marca_fichas` e o contrato cliente × marca é `m4_franquias` (0262 — m4_marcas é a tabela legada).
 * Decisões do Gustavo (09/12/2026) em `M4 - Painéis e unidades (padrão M4).html`.
 */
import type { HorarioVersao } from "./horario";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

export const SITUACOES = [
  { k: "em_implantacao", n: "Em implantação" },
  { k: "ativa", n: "Ativa" },
  { k: "encerrada", n: "Encerrada" },
] as const;

export const MODELOS = [
  { k: "franquia", n: "Franquia" },
  { k: "marca_propria", n: "Marca própria" },
] as const;

/* Bancos e sistemas saíram daqui (obra 3, 14/12/2026): vêm do cadastro único — ver src/lib/m4/fichasComuns.ts. */

export const PIX_TIPOS = [
  { k: "cnpj", n: "CNPJ" },
  { k: "email", n: "E-mail" },
  { k: "celular", n: "Celular" },
  { k: "aleatoria", n: "Aleatória" },
] as const;

/**
 * Agregador do catálogo (0196: `m4_agregadores` + `m4_agregador_planos`). Os planos vêm do site de
 * cada um, do menor ao maior; plano fora da lista continua aceito (vem como «outro»).
 */
export interface AgregadorCatalogo {
  key: string;
  nome: string;
  site: string | null;
  logo: string | null;
  planos: string[];
}

/** Módulos que uma unidade pode usar (chaves do registro). */
export const MODULOS_UNIDADE = ["finance", "care", "human", "supply", "legal"] as const;

export type TipoValor = "fixo" | "percentual";

export interface Contrato {
  id: string;
  inicio: string | null;
  ate: string | null;
  royaltiesTipo: TipoValor | null;
  royaltiesValor: number | null;
  royaltiesDia: number | null;
  fundoTipo: TipoValor | null;
  fundoValor: number | null;
  fundoDia: number | null;
  reajusteIndice: string | null;
  reajusteMes: number | null;
  criadoEm: string;
}

export interface SistemaUnidade {
  id: string;
  sistema: string;
  desde: string | null;
  filial: string | null;
  criadoEm: string;
}

export interface ContaUnidade {
  id: string;
  bancoCodigo: string | null;
  agencia: string | null;
  conta: string | null;
  pixTipo: string | null;
  pix: string | null;
  uso: string | null;
  ativa: boolean;
}

export interface AgregadorUnidade {
  agregador: string;
  ativo: boolean;
  plano: string | null;
  codigo: string | null;
  valorCheckin: number | null;
  tetoCheckins: number | null;
  /** 0238: «primeira visita grátis» ligada/desligada; null = ainda não informado. */
  primeiraVisitaGratis: boolean | null;
}

/** Os campos simples da ficha — mesmos nomes do formulário e do servidor. */
export interface CamposUnidade {
  nome: string;
  slug: string | null;
  modelo: string | null;
  situacao: string;
  inauguradaEm: string | null;
  cnpj: string | null;
  razaoSocial: string | null;
  nomeFantasia: string | null;
  inscricaoEstadual: string | null;
  inscricaoMunicipal: string | null;
  regimeTributario: string | null;
  certificadoValidade: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  horario: string | null;
  modulos: string[];
}

/** A empresa da unidade como o M4 Contas já tem (`entidades_juridicas`) — fonte do CNPJ. */
export interface EntidadeContas {
  razaoSocial: string;
  cnpj: string;
  /** Conexões bancárias do Contas (`banco_conexoes`), com a validade do certificado A1. */
  conexoes: { banco: string; certificadoValidoAte: string | null; ultimaSync: string | null; contas: { agencia: string | null; numero: string | null; apelido: string | null }[] }[];
}

export interface UnidadeFicha extends CamposUnidade {
  id: string;
  entidade: EntidadeContas | null;
  empresaId: string;
  empresaNome: string;
  /** A marca da academia (`m4_unidades.marca_id`, 0262) — o primeiro pedaço do endereço /marca/unidade. */
  marcaId: string | null;
  contratos: Contrato[];
  sistemas: SistemaUnidade[];
  contas: ContaUnidade[];
  agregadores: AgregadorUnidade[];
  /** Horário de funcionamento por versão (0197); o texto `horario` antigo fica só de leitura. */
  horarios: HorarioVersao[];
  /** Redes sociais da unidade (0307) — o site e o crachá leem daqui. Rede sem linha ou vazia = não tem. */
  redes: Partial<Record<RedeSocial, string>>;
}

/**
 * Redes sociais da unidade (0307, 15/12/2026). Uma linha por rede em `m4_unidade_redes`; quem lê: o site
 * público («Nossas academias») e o crachá (rodapé com o @). A lista é a do CHECK da migration.
 */
export const REDES_SOCIAIS = [
  { k: "instagram", n: "Instagram", dica: "usuário, sem o @", prefixo: "@" },
  { k: "facebook", n: "Facebook", dica: "nome da página (facebook.com/…)", prefixo: "" },
  { k: "tiktok", n: "TikTok", dica: "usuário, sem o @", prefixo: "@" },
  { k: "youtube", n: "YouTube", dica: "nome do canal, sem o @", prefixo: "@" },
  { k: "whatsapp", n: "WhatsApp", dica: "número com DDD, só dígitos", prefixo: "" },
  { k: "site", n: "Site", dica: "endereço, ex.: academiagavioes.com.br", prefixo: "" },
] as const;
export type RedeSocial = (typeof REDES_SOCIAIS)[number]["k"];

/**
 * Normaliza o que a pessoa digita para o que se grava: tira espaços, o «@» da frente e, se colou o link inteiro
 * (instagram.com/fulano/), fica só com o usuário. WhatsApp vira só dígitos; site perde o https:// e a barra final.
 * Vazio → null (a unidade não tem essa rede).
 */
export function normalizarRede(rede: RedeSocial, valor: string | null | undefined): string | null {
  let v = (valor ?? "").trim();
  if (!v) return null;
  if (rede === "whatsapp") {
    const d = v.replace(/\D/g, "");
    return d || null;
  }
  v = v.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  if (rede === "site") return v.replace(/\/+$/, "") || null;
  const dominios: Record<string, RegExp> = {
    instagram: /^instagram\.com\//i,
    facebook: /^(m\.)?facebook\.com\//i,
    tiktok: /^tiktok\.com\//i,
    youtube: /^youtube\.com\//i,
  };
  v = v.replace(dominios[rede], "");
  v = v.split(/[/?#]/)[0].replace(/^@/, "").trim();
  return v || null;
}

/** O link público da rede (o que o site abre). */
export function linkDaRede(rede: RedeSocial, usuario: string): string {
  switch (rede) {
    case "instagram":
      return `https://www.instagram.com/${usuario}/`;
    case "facebook":
      return `https://www.facebook.com/${usuario}`;
    case "tiktok":
      return `https://www.tiktok.com/@${usuario}`;
    case "youtube":
      return `https://www.youtube.com/@${usuario}`;
    case "whatsapp":
      return `https://wa.me/${usuario.length <= 11 ? "55" + usuario : usuario}`;
    case "site":
      return `https://${usuario}`;
  }
}

export interface ManualMarca {
  versao?: string;
  cores?: { nome: string; hex: string; grupo: string }[];
  fontes?: { nome: string; uso: string }[];
  slogans?: string[];
  regras?: string[];
  contato?: string;
}

/**
 * Um item por franquia (cliente × marca, `m4_franquias`) e um por ficha sem franquia ainda (marca recém-criada,
 * só para quem administra a plataforma: `empresaId` null). Ficha comum = `m4_marca_fichas`; relação, royalties
 * e fundo = da franquia.
 */
export interface MarcaFicha {
  /** O cliente da franquia; null = marca ainda sem cliente. */
  empresaId: string | null;
  /** A ficha da marca (`m4_marca_fichas.id`, o slug do endereço). */
  marcaId: string;
  nome: string;
  cor: string | null;
  /** Da franquia; null quando a marca ainda não tem cliente. */
  relacao: "franqueadora" | "propria" | null;
  razaoSocial: string | null;
  cnpj: string | null;
  site: string | null;
  /** Texto livre antigo (até 0202): fica só de leitura, como histórico. */
  contato: string | null;
  /** Sede da franqueadora / dona da marca (0202). */
  sedeCep: string | null;
  sedeLogradouro: string | null;
  sedeNumero: string | null;
  sedeComplemento: string | null;
  sedeBairro: string | null;
  sedeCidade: string | null;
  sedeUf: string | null;
  /** Empresa matriz do grupo, quando não é a própria franqueadora (0202). */
  matrizRazaoSocial: string | null;
  matrizCnpj: string | null;
  /** Contato com a franqueadora (0202). */
  contatoNome: string | null;
  contatoEmail: string | null;
  contatoTelefone: string | null;
  padraoAConferir: boolean;
  slogan: string | null;
  /** Resumo do manual de identidade (0191). */
  manual: ManualMarca | null;
  /** Há PDF do manual no balde privado `marcas-manuais`. */
  temManualPdf: boolean;
  /** Caminho da imagem do símbolo (0190). */
  simbolo: string | null;
  unidades: number;
}

export interface DadosUnidades {
  unidades: UnidadeFicha[];
  marcas: MarcaFicha[];
  agregadores: AgregadorCatalogo[];
}

/** Onde a academia mora no endereço /marca/unidade: a marca (0262); sem marca ligada, o cliente (o caso antigo). */
export function marcaDaUnidade(u: Pick<UnidadeFicha, "marcaId" | "empresaId">): string {
  return u.marcaId ?? u.empresaId;
}

export interface GrupoDeMarca {
  /** Id da marca (m4_marca_fichas.id), ou do cliente para academia ainda sem marca ligada. */
  id: string;
  /** Os itens da marca: um por franquia (cliente) e/ou o item sem cliente. */
  fichas: MarcaFicha[];
  /** A ficha que representa o grupo no cabeçalho (a primeira com franquia; senão a sem cliente). */
  marca: MarcaFicha | undefined;
  nome: string;
  unidades: UnidadeFicha[];
  /** Os clientes que já têm franquia desta marca (Nova academia usa o único, ou pergunta). */
  clientes: string[];
}

/**
 * Academias agrupadas pela MARCA (0262), não pelo cliente. A M4, gestora, fica de fora (tem bloco próprio).
 * Marca recém-criada (ainda sem academia) também aparece, para dar para abrir a primeira academia dela.
 */
export function gruposPorMarca(d: { unidades: UnidadeFicha[]; marcas: MarcaFicha[] }): GrupoDeMarca[] {
  const ids = [...new Set([...d.marcas.map((m) => m.marcaId), ...d.unidades.map(marcaDaUnidade)].filter((id) => id !== "m4"))];
  return ids.map((id) => {
    const unidades = d.unidades.filter((x) => marcaDaUnidade(x) === id);
    const fichas = d.marcas.filter((m) => m.marcaId === id);
    const marca = fichas.find((m) => m.empresaId) ?? fichas[0];
    const clientes = [...new Set(fichas.map((m) => m.empresaId).filter((c): c is string => !!c))];
    return { id, fichas, marca, nome: marca?.nome ?? unidades[0]?.empresaNome ?? id, unidades, clientes };
  });
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** «5% do faturamento» · «R$ 2.000,00/mês» · «—». */
export function textoValor(tipo: TipoValor | null, valor: number | null): string {
  if (valor == null || !tipo) return "—";
  return tipo === "percentual" ? `${valor.toLocaleString("pt-BR")}% do faturamento` : `${BRL.format(valor)}/mês`;
}

/** O endereço vira nome de pasta: «Rio das Pedras» → «riodaspedras» (como no mockup e no slug gravado). */
export function slugDe(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/** O endereço da marca (/<marca>/…) sai do nome: «Gaviões» → «gavioes» (até 40 letras). Não muda depois. */
export function idDaMarca(nome: string): string {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40);
}

export function formatarCnpj(d: string | null): string {
  const s = (d ?? "").replace(/\D/g, "");
  if (s.length !== 14) return s;
  return s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}

/** Dígitos verificadores do CNPJ. */
export function cnpjValido(v: string): boolean {
  const d = v.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((t, p, i) => t + p * Number(d[i]), 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

/** O sistema que vale HOJE: o de «desde» mais recente que já começou; sem data conta como antigo. */
export function sistemaAtual(lista: SistemaUnidade[], hoje = hojeSaoPaulo()): SistemaUnidade | null {
  const ja = lista.filter((s) => !s.desde || s.desde <= hoje);
  ja.sort((a, b) => (a.desde ?? "").localeCompare(b.desde ?? "") || a.criadoEm.localeCompare(b.criadoEm));
  return ja.at(-1) ?? null;
}

/** O contrato que vale: o mais recente criado (renovar = contrato novo; o anterior fica no histórico). */
export function contratoAtual(lista: Contrato[]): Contrato | null {
  return [...lista].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)).at(-1) ?? null;
}

/** O que falta preencher na ficha — a lista vira o aviso «faltam N» do cartão. */
export function faltando(u: UnidadeFicha): string[] {
  const f: string[] = [];
  if (!u.cnpj && !u.entidade) f.push("CNPJ");
  if (!u.cep || !u.logradouro) f.push("Endereço");
  if (u.modelo === "franquia" && !u.contratos.length) f.push("Contrato de franquia");
  if (!u.contas.length && !u.entidade?.conexoes.length) f.push("Conta bancária");
  // Sistema de academia só para academia; a Sede da M4 é escritório.
  if (u.empresaId !== "m4" && !u.sistemas.length) f.push("Sistema de gestão");
  // O Equipe monta a escala pelo horário (0197): academia sem horário não tem escala.
  if (u.empresaId !== "m4" && !u.horarios.length) f.push("Horário de funcionamento");
  return f;
}

/** Iniciais do selo do banco: «Banco do Brasil» → «BB», «C6 Bank» → «CB». */
export function iniciaisBanco(nome: string): string {
  const w = nome.replace(/^Banco (do )?/, "").split(/\s+/).filter(Boolean);
  return (nome.startsWith("Banco do ") ? "B" + w[0][0] : w.map((x) => x[0]).join("")).slice(0, 2).toUpperCase();
}
