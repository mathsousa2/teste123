// O aviso da tela de Usuários e a lista da tela têm que enxergar as MESMAS
// pessoas. Participação de conta arquivada não some do banco: se o aviso a
// somasse em silêncio, ele pediria uma revisão impossível (foi o defeito real
// da Rio das Pedras, 135%). Aqui a soma continua verdadeira e o arquivado é
// NOMEADO no aviso.
import { avisoParticipacao, somarParticipacoes } from "./participacoes";

export interface SocioDaUnidade {
  id: string;
  name: string;
  pct: number;
  espelhaDe: string | null;
  archived: boolean;
}

export interface UnidadeLite {
  id: string;
  name: string;
}

/** Quem a lista de usuários mostra (arquivado fica de fora). */
export function usuariosVisiveis<T extends { archived?: boolean }>(users: T[]): T[] {
  return users.filter((u) => !u.archived);
}

export function avisosDeParticipacao(
  units: UnidadeLite[],
  sociosPorUnidade: Record<string, SocioDaUnidade[]>,
): string[] {
  return units
    .map((u) => {
      const socios = sociosPorUnidade[u.id] ?? [];
      const linhas = socios.map((s) => ({
        userId: s.id,
        participationPct: s.pct,
        cotaEspelhaDe: s.espelhaDe,
      }));
      const arquivados = socios
        .filter((s) => s.archived && !s.espelhaDe)
        .map((s) => ({ nome: s.name, pct: s.pct }));
      return avisoParticipacao(u.name, somarParticipacoes(linhas), arquivados);
    })
    .filter((x): x is string => x !== null);
}
