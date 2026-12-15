/**
 * O aviso de renovação da convenção no SINO dos diretores (14/12/2026, pedido do Gustavo: «avisa nas notificações
 * também dos diretores»). Puro: quem grava é `convencaoSino.server.ts`, chamado pela rotina diária dos índices.
 * - Destino: `legal_notificacoes` (o sino do M4 Acordo — convenção é acordo coletivo), alvo «convencao».
 * - Diretores = quem tem atuação com cargo `diretor…` (diretor, diretor financeiro, diretor de operações).
 * - Não repete: um aviso por pessoa, por convenção e por motivo (o `tipo` carrega o motivo, inclusive o ano da data-base).
 */
import type { AvisoConvencao } from "@/lib/folha/convencaoRenovacao";

export interface NotificacaoNova {
  user_id: string;
  tipo: string;
  titulo: string;
  corpo: string;
  alvo_tipo: "convencao";
  alvo_id: string;
}

/** `convencao|<id>|vence` → `convencao_vence`; `…|database-2027` → `convencao_database_2027`. */
export const tipoDoAviso = (a: AvisoConvencao) => `convencao_${a.chave.split("|")[2].replace(/-/g, "_")}`;

export function notificacoesParaCriar(avisos: AvisoConvencao[], diretores: string[], existentes: { user_id: string; tipo: string; alvo_id: string | null }[]): NotificacaoNova[] {
  const ja = new Set(existentes.map((e) => `${e.user_id}|${e.tipo}|${e.alvo_id}`));
  const out: NotificacaoNova[] = [];
  for (const a of avisos)
    for (const u of [...new Set(diretores)]) {
      const tipo = tipoDoAviso(a);
      if (ja.has(`${u}|${tipo}|${a.convencaoId}`)) continue;
      out.push({ user_id: u, tipo, titulo: a.titulo.slice(0, 200), corpo: a.texto, alvo_tipo: "convencao", alvo_id: a.convencaoId });
    }
  return out;
}
