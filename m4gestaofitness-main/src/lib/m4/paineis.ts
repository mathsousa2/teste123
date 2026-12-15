/**
 * Painéis do hub (09/12/2026): «m4» (gestão interna) ou «<marca>/<unidade>» (ex.: «gavioes/aricanduva»).
 * O endereço é só nome: os dados apontam para o id da unidade.
 */
export interface Painel {
  chave: string;
  /** O cliente dono da unidade (os dados). */
  empresaId: string;
  /** A marca (0262): o primeiro pedaço do endereço e o grupo no seletor. «m4» no painel interno. */
  marcaId: string;
  unidadeId: string | null;
  nome: string;
  detalhe: string | null;
  sistema?: string | null;
  /** Ícone do sistema, da ficha comum (obra 3). */
  logoSistema?: string | null;
  /** Id da unidade no Contas e no Acordo (`ari`); null no painel da M4. */
  codigo?: string | null;
  /** Id da unidade no Zelo (`care_units`), achado pelo código. */
  zeloId?: string | null;
}

export interface MarcaDoPainel {
  /** Id da marca (`m4_marca_fichas.id`, = `Painel.marcaId`); «m4» no grupo interno. */
  id: string;
  nome: string;
  simbolo: string | null;
  sub: string;
}

export interface MeusPaineis {
  marcas: MarcaDoPainel[];
  paineis: Painel[];
}

const CHAVE_LOCAL = "m4.painel";

export function lembrarPainel(chave: string) {
  try {
    localStorage.setItem(CHAVE_LOCAL, chave);
  } catch {
    /* modo privado: só não lembra */
  }
}

export function ultimoPainel(): string | null {
  try {
    return localStorage.getItem(CHAVE_LOCAL);
  } catch {
    return null;
  }
}

/** Painel aberto: o do endereço; senão o último escolhido; senão o primeiro da lista. */
export function painelAtual(lista: Painel[], doEndereco: string | null, lembrado: string | null): Painel | null {
  if (doEndereco) return lista.find((p) => p.chave === doEndereco) ?? null;
  return lista.find((p) => p.chave === lembrado) ?? lista.find((p) => p.empresaId !== "m4") ?? lista[0] ?? null;
}

/** Módulo do hub → pedaço do endereço do painel (`/gavioes/aricanduva/contas`). */
export const MODULO_NO_ENDERECO: Record<string, string> = { finance: "contas", care: "zelo", human: "equipe", legal: "acordo" };

type FichaDoPainel = { id: string; nome: string; simbolo: string | null };
type FranquiaDoPainel = { empresa_id: string; marca_id: string; relacao: string };

/**
 * A lista «marcas × unidades» do seletor: um grupo por marca que tem painel (pela ficha da marca, 0262) e o grupo
 * «m4» primeiro. «Franqueado · » quando algum cliente dono dos painéis daquela marca é franqueado dela.
 */
export function marcasDosPaineis(paineis: Painel[], fichas: FichaDoPainel[], franquias: FranquiaDoPainel[], nomeM4 = "M4"): MarcaDoPainel[] {
  const ids = [...new Set(paineis.map((p) => p.marcaId))];
  return ids
    .map((id) => {
      const dela = paineis.filter((p) => p.marcaId === id);
      if (id === "m4") return { id, nome: nomeM4, simbolo: null, sub: "Gestão interna" };
      const n = dela.length;
      const f = fichas.find((x) => x.id === id);
      const clientes = new Set(dela.map((p) => p.empresaId));
      const franqueado = franquias.some((q) => q.marca_id === id && clientes.has(q.empresa_id) && q.relacao === "franqueadora");
      return {
        id,
        nome: f?.nome ?? id,
        simbolo: f?.simbolo ?? null,
        sub: `${franqueado ? "Franqueado · " : ""}${n} ${n === 1 ? "unidade" : "unidades"}`,
      };
    })
    .sort((a, b) => (a.id === "m4" ? -1 : b.id === "m4" ? 1 : a.nome.localeCompare(b.nome, "pt-BR")));
}
