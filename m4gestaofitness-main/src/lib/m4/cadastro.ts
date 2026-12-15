/**
 * Pessoas e acessos — o que é puro (sem rede, sem banco), para a tela e o servidor.
 */

/** Mesma lista do CHECK `tipo_vinculo` de `m4_cadastros` e `m4_vinculos` (0187). */
export const TIPOS_VINCULO = [
  { key: "clt", nome: "CLT" },
  { key: "pj", nome: "PJ" },
  { key: "mei", nome: "MEI" },
  { key: "estagio", nome: "Estágio" },
  { key: "jovem_aprendiz", nome: "Jovem aprendiz" },
  { key: "autonomo", nome: "Autônomo (RPA)" },
  { key: "terceirizado", nome: "Terceirizado" },
] as const;

export type TipoVinculo = (typeof TIPOS_VINCULO)[number]["key"];

export const nomeDoTipo = (k: string | null | undefined): string =>
  TIPOS_VINCULO.find((t) => t.key === k)?.nome ?? "—";

/** Países do seletor do celular: DDI e tamanho do número nacional (sem DDI). */
export const PAISES = [
  { key: "BR", nome: "Brasil", ddi: "55", min: 10, max: 11 },
  { key: "PT", nome: "Portugal", ddi: "351", min: 9, max: 9 },
  { key: "US", nome: "Estados Unidos", ddi: "1", min: 10, max: 10 },
  { key: "AR", nome: "Argentina", ddi: "54", min: 10, max: 11 },
  { key: "PY", nome: "Paraguai", ddi: "595", min: 9, max: 9 },
  { key: "VE", nome: "Venezuela", ddi: "58", min: 10, max: 10 },
] as const;

export const soDigitos = (s: string): string => String(s ?? "").replace(/\D/g, "");

/** CPF pelos dois dígitos verificadores. Rejeita os repetidos (000…, 111…). */
export function cpfValido(cpf: string): boolean {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function formatarCpf(cpf: string): string {
  const d = soDigitos(cpf).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

/** Celular em E.164 (`+5511…`) ou null se o tamanho não bate com o país. */
export function celularE164(pais: string, numero: string): string | null {
  const p = PAISES.find((x) => x.key === pais);
  if (!p) return null;
  const n = soDigitos(numero);
  if (n.length < p.min || n.length > p.max) return null;
  return `+${p.ddi}${n}`;
}

/** SHA-256 em hex — só o hash do token do convite vai para o banco. */
export async function hashDoToken(token: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** O link que circula: um parâmetro só, que WhatsApp e Outlook não cortam. */
export function linkDoConvite(origem: string, token: string): string {
  return `${origem.replace(/\/+$/, "")}/convite?t=${encodeURIComponent(token)}`;
}

/** Texto pronto para o WhatsApp (link wa.me que quem cadastra abre e envia). */
export function linkWhatsApp(celularE164Valor: string, nome: string, link: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  const texto = `Olá, ${primeiro}! Este é o seu convite para acessar a M4: ${link}\nNo link você confirma o seu CPF e cria e-mail e senha. Ele vale por 7 dias.`;
  return `https://wa.me/${soDigitos(celularE164Valor)}?text=${encodeURIComponent(texto)}`;
}

export interface EmpresaM4 { id: string; nome: string; tipo: string }
export interface UnidadeM4 { id: string; empresaId: string; nome: string }
export interface CargoM4 { key: string; nome: string; escopo: string }

export interface Contratante { empresaId: string; unidadeId: string | null; tipo: string | null }

export interface ColaboradorLinha {
  userId: string;
  nome: string;
  email: string | null;
  celular: string | null;
  contratante: Contratante | null;
  atuacoes: { empresaId: string; cargo: string; todas: boolean; unidades: string[] }[];
}

export interface CadastroPendente {
  id: string;
  /** `aguardando_rh` = ficha aberta nas Configurações, sem convite ainda (0192). */
  status: "convite_enviado" | "aguardando_rh";
  origem: "equipe" | "configuracoes";
  nome: string;
  cpf: string;
  pais: string;
  inicio: string | null;
  enviadoRhEm: string | null;
  whatsapp: "enviado" | "falhou" | null;
  whatsappErro: string | null;
  celular: string | null;
  email: string | null;
  contratante: Contratante;
  empresaId: string;
  cargo: string;
  todas: boolean;
  unidades: string[];
  expiraEm: string | null;
  porEmail: boolean;
  criadoEm: string;
}

export interface DadosPessoas {
  empresas: EmpresaM4[];
  unidades: UnidadeM4[];
  cargos: CargoM4[];
  colaboradores: ColaboradorLinha[];
  pendentes: CadastroPendente[];
  /** Administra o M4 (vê e cadastra tudo); senão, só as unidades que cobre no Equipe. */
  podeTudo: boolean;
}

/** «Onde atua» em texto: «Todas as unidades», «Sede», «Aricanduva, Taipas». */
export function textoDasUnidades(todas: boolean, ids: string[], unidades: UnidadeM4[], escopoEmpresa = false): string {
  if (todas || escopoEmpresa) return "Todas as unidades";
  const n = ids.map((id) => unidades.find((u) => u.id === id)?.nome).filter((x): x is string => !!x);
  return n.length ? n.sort((a, b) => a.localeCompare(b, "pt-BR")).join(", ") : "—";
}

/**
 * As frentes da camada 2 (`m4_cargo_niveis.frente`), na ordem da tela.
 * `modulo` = chave do registro quando o módulo existe; Alcance ainda não tem ficha.
 */
export const FRENTES: { k: string; nome: string; modulo: string | null }[] = [
  { k: "contas", nome: "Contas", modulo: "finance" },
  { k: "zelo_equipamentos", nome: "Zelo · Equipamentos", modulo: "care" },
  { k: "zelo_estrutura", nome: "Zelo · Estrutura", modulo: "care" },
  { k: "equipe", nome: "Equipe", modulo: "human" },
  { k: "insumo", nome: "Insumo", modulo: "supply" },
  { k: "acordo", nome: "Acordo", modulo: "legal" },
  { k: "alcance_comercial", nome: "Alcance · Comercial", modulo: "alcance" },
  { k: "alcance_marketing", nome: "Alcance · Marketing", modulo: "alcance" },
];

export const NOME_NIVEL: Record<string, string> = { editar: "Edita", ver: "Vê", proprio: "Só o próprio" };

export interface MinhaAtuacao {
  empresa: string;
  cargo: string;
  unidades: string;
  /** frente → nível, só as que o cargo alcança. */
  niveis: Record<string, string>;
}
