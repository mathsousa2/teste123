/**
 * Fichas comuns (obra 3, 14/12/2026): bancos e sistemas de gestão vêm do cadastro único
 * (`entidades_juridicas` + categorias «financeira» e «sistema», 0243/0265), não de lista no código.
 * Banco novo ou sistema novo entra pela tela (Configurações › Empresas e marcas › Empresas).
 */
export type BancoComum = { id: string; cod: string; n: string; bg: string; fg: string; logo?: string };
export type SistemaComum = { id: string; n: string; logo?: string };
export type FichasComuns = { bancos: BancoComum[]; sistemas: SistemaComum[] };

export const FICHAS_VAZIAS: FichasComuns = { bancos: [], sistemas: [] };

export function nomeDoBanco(cod: string | null, bancos: BancoComum[]): string {
  return bancos.find((b) => b.cod === cod)?.n ?? (cod ? `Banco ${cod}` : "—");
}

/** Nome comparado sem acento e sem caixa — a mesma regra de `m4_sem_acento` no banco (0265). */
export const semAcento = (t: string | null | undefined): string =>
  (t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

export function bancoPeloNome(nome: string | null | undefined, bancos: BancoComum[]): BancoComum | undefined {
  const k = semAcento(nome);
  return k ? bancos.find((b) => semAcento(b.n) === k) : undefined;
}

export function logoDoSistema(nome: string | null | undefined, sistemas: SistemaComum[]): string | undefined {
  const k = semAcento(nome);
  return k ? sistemas.find((s) => semAcento(s.n) === k)?.logo : undefined;
}
