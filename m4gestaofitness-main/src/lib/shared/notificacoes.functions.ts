import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * O sino, para os módulos que têm tabela própria.
 *
 * ⭐ As TABELAS são por módulo (decisão do Gustavo em 08/09) — o código que as
 * lê não precisa ser. As duas nasceram com a mesma forma justamente para isto:
 * uma leitura, um componente, dois donos.
 *
 * 🔴 `TABELA` é um MAPA, e o nome nunca é montado por concatenação. Um
 * `from("${modulo}_notificacoes")` transformaria o parâmetro numa escolha de
 * tabela feita pelo navegador. Aqui o zod fecha os valores e o mapa fecha os
 * destinos.
 *
 * ⚠️ O M4 Care tem o sino dele (`care_notifications`) com outro formato, e ele
 * NÃO entra aqui. Unificar exigiria mexer numa tela que funciona; o preço não
 * se paga hoje. O M4 ganha o dele mais adiante.
 */
const MODULOS = ["finance", "legal"] as const;
export type ModuloComSino = (typeof MODULOS)[number];

const TABELA: Record<ModuloComSino, "finance_notifications" | "legal_notificacoes"> = {
  finance: "finance_notifications",
  legal: "legal_notificacoes",
};

export interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  corpo: string | null;
  alvoTipo: string | null;
  alvoId: string | null;
  unitId: string | null;
  lidaEm: string | null;
  criadaEm: string;
}

/**
 * As minhas notificações deste módulo. 🔴 `null` quando a consulta falha — o
 * sino então não mostra «nenhuma», que seria afirmar o que não se sabe. A RLS
 * já limita a quem pergunta; o `.eq("user_id", …)` é cinto sobre suspensório.
 */
export const minhasNotificacoes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ modulo: z.enum(MODULOS) }).parse(i))
  .handler(async ({ data, context }): Promise<Notificacao[] | null> => {
    const { data: rows, error } = await context.supabase
      .from(TABELA[data.modulo])
      .select("id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id, lida_em, criada_em")
      .eq("user_id", context.userId)
      .order("criada_em", { ascending: false })
      .limit(30);
    if (error) return null;
    return ((rows ?? []) as unknown as Array<Record<string, string | null>>).map((r) => ({
      id: r.id as string,
      tipo: r.tipo as string,
      titulo: r.titulo as string,
      corpo: r.corpo,
      alvoTipo: r.alvo_tipo,
      alvoId: r.alvo_id,
      unitId: r.unit_id,
      lidaEm: r.lida_em,
      criadaEm: r.criada_em as string,
    }));
  });

/**
 * Marca como lida. ⚠️ Marcar lida NÃO resolve nada: o pedido continua pendente
 * na caixa da direção depois de o sino apagar. São perguntas diferentes — «me
 * avisaram?» e «alguém decidiu?» — e por isso a caixa tem contador próprio.
 */
export const marcarNotificacaoLida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ modulo: z.enum(MODULOS), id: z.string().uuid() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from(TABELA[data.modulo])
      .update({ lida_em: new Date().toISOString() } as never)
      .eq("id", data.id)
      // A policy de UPDATE já exige `user_id = auth.uid()`. Repetir aqui faz a
      // intenção aparecer no código, não só no banco.
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const marcarTodasLidas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ modulo: z.enum(MODULOS) }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from(TABELA[data.modulo])
      .update({ lida_em: new Date().toISOString() } as never)
      .eq("user_id", context.userId)
      .is("lida_em", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
