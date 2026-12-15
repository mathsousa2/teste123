import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * O SINO DO TRILHO (09/12/2026, proposta 1 escolhida pelo Gustavo): um sino só,
 * na área M4, juntando os avisos de todos os módulos que têm tabela de aviso.
 *
 * As TABELAS continuam por módulo (decisão de 08/09) — só a LEITURA junta.
 * O Care tem formato próprio (`care_notifications`: `title/body/read_at/
 * created_at`, inglês); aqui ele é traduzido para a mesma forma dos outros.
 *
 * 🔴 `TABELA` é um MAPA fechado pelo zod: o navegador nunca escolhe tabela.
 * 🔴 Três estados por módulo: a consulta de um módulo que falha entra em
 * `falhou`, e a tela diz «não consegui ler o Zelo» — nunca «nada por aqui».
 */
const MODULOS = ["finance", "legal", "care"] as const;
export type ModuloDoSino = (typeof MODULOS)[number];

interface Forma {
  tabela: "finance_notifications" | "legal_notificacoes" | "care_notifications";
  colunas: string;
  lida: "lida_em" | "read_at";
  criada: "criada_em" | "created_at";
}

const TABELA: Record<ModuloDoSino, Forma> = {
  finance: {
    tabela: "finance_notifications",
    colunas: "id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id, lida_em, criada_em",
    lida: "lida_em",
    criada: "criada_em",
  },
  legal: {
    tabela: "legal_notificacoes",
    colunas: "id, tipo, titulo, corpo, alvo_tipo, alvo_id, unit_id, lida_em, criada_em",
    lida: "lida_em",
    criada: "criada_em",
  },
  care: {
    tabela: "care_notifications",
    colunas: "id, type, title, body, link_machine_id, link_occurrence_id, unit_id, read_at, created_at",
    lida: "read_at",
    criada: "created_at",
  },
};

export interface AvisoDoSino {
  modulo: ModuloDoSino;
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

export interface Sino {
  avisos: AvisoDoSino[];
  /** Módulos cuja leitura falhou: «não sei», não «nada». */
  falhou: ModuloDoSino[];
}

type Linha = Record<string, string | null>;

function traduzir(modulo: ModuloDoSino, r: Linha): AvisoDoSino {
  if (modulo === "care") {
    return {
      modulo,
      id: r.id as string,
      tipo: r.type as string,
      titulo: r.title as string,
      corpo: r.body,
      alvoTipo: r.link_machine_id ? "maquina" : r.link_occurrence_id ? "ocorrencia" : null,
      alvoId: r.link_machine_id ?? r.link_occurrence_id ?? null,
      unitId: r.unit_id,
      lidaEm: r.read_at,
      criadaEm: r.created_at as string,
    };
  }
  return {
    modulo,
    id: r.id as string,
    tipo: r.tipo as string,
    titulo: r.titulo as string,
    corpo: r.corpo,
    alvoTipo: r.alvo_tipo,
    alvoId: r.alvo_id,
    unitId: r.unit_id,
    lidaEm: r.lida_em,
    criadaEm: r.criada_em as string,
  };
}

/** Os meus avisos de todos os módulos, mais novos primeiro (30 por módulo). */
export const avisosDoSino = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Sino> => {
    const partes = await Promise.all(
      MODULOS.map(async (m) => {
        const f = TABELA[m];
        const { data, error } = await context.supabase
          .from(f.tabela)
          .select(f.colunas)
          .eq("user_id", context.userId)
          .order(f.criada, { ascending: false })
          .limit(30);
        if (error) return { m, linhas: null };
        return { m, linhas: (data ?? []) as unknown as Linha[] };
      }),
    );
    const avisos: AvisoDoSino[] = [];
    const falhou: ModuloDoSino[] = [];
    for (const p of partes) {
      if (p.linhas === null) falhou.push(p.m);
      else avisos.push(...p.linhas.map((r) => traduzir(p.m, r)));
    }
    avisos.sort((a, b) => (a.criadaEm < b.criadaEm ? 1 : -1));
    return { avisos, falhou };
  });

/**
 * Marca como lida. ⚠️ Ler o aviso NÃO resolve o pedido: o contador da caixa
 * (ex.: Correções) é outra pergunta e só apaga quando alguém decide.
 */
export const lerAvisoDoSino = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ modulo: z.enum(MODULOS), id: z.string().uuid() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const f = TABELA[data.modulo];
    const { error } = await context.supabase
      .from(f.tabela)
      .update({ [f.lida]: new Date().toISOString() } as never)
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Marca todos como lidos, em todos os módulos. Falha em um não esconde os outros. */
export const lerTodosDoSino = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const agora = new Date().toISOString();
    const r = await Promise.all(
      MODULOS.map(async (m) => {
        const f = TABELA[m];
        const { error } = await context.supabase
          .from(f.tabela)
          .update({ [f.lida]: agora } as never)
          .eq("user_id", context.userId)
          .is(f.lida, null);
        return error ? m : null;
      }),
    );
    const falhou = r.filter((x): x is ModuloDoSino => !!x);
    if (falhou.length) throw new Error(`Não consegui marcar: ${falhou.join(", ")}`);
    return { ok: true };
  });
