import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MOTIVO_MIN, type EstadoPedido, type PedidoDeCorrecao } from "./correcaoPedida";

/**
 * O fluxo «o Legal pede, a direção do Finance decide». A regra de o que a tela
 * oferece está em `correcaoPedida.ts`, pura e com teste; as guardas de quem
 * PODE estão no banco (migrations 0034/0035). Aqui só entra a rede.
 *
 * 🔴 A tela nunca é a guarda. Toda função abaixo chama um RPC `security
 * definer` que verifica autoridade no corpo — `legal_pode_conferir` para pedir,
 * `has_role(uid,'diretor')` para decidir.
 */

const ALVOS = ["aluguel", "vigencia", "escalonamento"] as const;

/** ── PEDIR ──────────────────────────────────────────────────────────── */
export const pedirCorrecao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      contratoId: z.string().uuid(),
      alvo: z.enum(ALVOS),
      /**
       * O RETRATO da divergência no momento do pedido — o que cada lado dizia.
       * Não é fonte de verdade: quando o diretor aprova, `aplicarCorrecao` roda
       * do zero e recalcula. Serve para ele DECIDIR vendo o que o Legal viu.
       */
      resumo: z.object({
        campo: z.string(),
        noContrato: z.string(),
        noCadastro: z.string(),
        trecho: z.string(),
        origem: z.string(),
      }),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("legal_correcao_pedir", {
      _contrato_id: data.contratoId,
      _alvo: data.alvo,
      _resumo: data.resumo as never,
    });
    if (error) throw new Error(error.message);
    return { ok: true, pedidoId: id as string };
  });

/** ── DEVOLVER ───────────────────────────────────────────────────────── */
export const devolverCorrecao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      pedidoId: z.string().uuid(),
      // O mesmo mínimo que o `check` do banco exige. Dito aqui para virar
      // mensagem de tela em vez de exceção de banco.
      // ⭐ O MESMO número do `check` do banco e do botão da tela — uma fonte.
      motivo: z.string().trim().min(MOTIVO_MIN, "diga por que está errado — o M4 Acordo conferiu isto olhando o contrato"),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("legal_correcao_devolver", {
      _pedido_id: data.pedidoId,
      _motivo: data.motivo,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** ── APROVAR ────────────────────────────────────────────────────────── */
export const aprovarCorrecao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ pedidoId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    /**
     * 🔴 A AUTORIDADE VEM PRIMEIRO, e por um motivo que só apareceu ao escrever:
     * a aplicação escreve em `extras` ANTES de `marcar_aplicada` rodar. Se a
     * ordem fosse aplicar → verificar, um não-diretor mudaria o cadastro e só
     * então levaria a recusa — deixando o dinheiro alterado e o pedido aberto.
     *
     * `has_role` é função de banco e o `_user_id` sai de `context.userId`, que
     * vem da sessão verificada pelo middleware. O navegador não escolhe de quem
     * é o papel consultado.
     */
    const { data: ehDiretor, error: eRole } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "diretor",
    });
    if (eRole) throw new Error(eRole.message);
    if (!ehDiretor) throw new Error("só a direção do M4 Contas pode aprovar uma correção de cadastro.");

    const { data: pedido, error: ePed } = await context.supabase
      .from("legal_correcoes_pedidas")
      .select("id, contrato_id, alvo, estado")
      .eq("id", data.pedidoId)
      .maybeSingle();
    if (ePed) throw new Error(ePed.message);
    if (!pedido) throw new Error("pedido não encontrado.");
    if (pedido.estado !== "pendente") throw new Error("este pedido não está mais aberto.");

    /**
     * ⚠️ `supabaseAdmin` aqui, e a razão não é conveniência: `aplicarCorrecao`
     * lê `legal_campos` e `legal_faixas` para conferir a PROVA, e o diretor do
     * Finance pode não ter acesso de leitura ao M4 Acordo — as tabelas `legal_*`
     * têm RLS. Com a sessão dele, a conferência voltaria vazia e a função
     * diria «o contrato não tem o campo lido», que é falso.
     *
     * 🔴 O privilégio vem DEPOIS da autoridade, nunca antes: a linha acima já
     * provou que quem chama é diretor. E as guardas de PROVA continuam todas
     * de pé — campo conferido, trecho com ≥12 caracteres, valor não corrigido
     * à mão. Elas rodam do zero agora, sobre o dado de AGORA: se algo mudou
     * desde o pedido, a aplicação recusa em vez de aplicar o que ninguém mais
     * está vendo.
     */
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { aplicarCorrecao } = await import("./correcao.server");
    const r = await aplicarCorrecao(supabaseAdmin as never, {
      contratoId: pedido.contrato_id as string,
      alvo: pedido.alvo as (typeof ALVOS)[number],
      userId: context.userId,
    });

    // Fecha o pedido. A guarda de diretor está no corpo desta função de banco
    // também — a checagem acima é para a ORDEM, não para substituir a do banco.
    const { error: eFechar } = await context.supabase.rpc("legal_correcao_marcar_aplicada", {
      _pedido_id: data.pedidoId,
      _correcao_id: r.correcaoId as never,
    });
    if (eFechar) {
      // O cadastro já mudou. Dizer isso é obrigatório: silenciar deixaria um
      // pedido aberto sobre uma divergência que já não existe.
      throw new Error(
        `o cadastro foi corrigido, mas o pedido não foi fechado: ${eFechar.message}`,
      );
    }
    return { ok: true, correcaoId: r.correcaoId };
  });

/** ── LER ────────────────────────────────────────────────────────────── */

interface LinhaPedido {
  id: string; contrato_id: string; unit_id: string; alvo: string; estado: string;
  resumo: unknown; pedido_por: string; pedido_em: string;
  decidido_por: string | null; decidido_em: string | null; motivo: string | null;
}

/** Nome de quem pediu/decidiu. `null` quando não deu para saber — nunca vazio. */
async function nomes(
  sb: { from: (t: string) => any },
  ids: (string | null)[],
): Promise<Map<string, string>> {
  const uniq = [...new Set(ids.filter((x): x is string => !!x))];
  if (!uniq.length) return new Map();
  const { data, error } = await sb.from("profiles").select("id, display_name, email").in("id", uniq);
  if (error) return new Map();
  return new Map(
    ((data ?? []) as Array<{ id: string; display_name: string | null; email: string | null }>)
      .map((p) => [p.id, (p.display_name?.trim() || p.email || "").trim()] as const)
      .filter(([, n]) => !!n),
  );
}

function paraPedido(l: LinhaPedido, quem: Map<string, string>): PedidoDeCorrecao {
  return {
    id: l.id,
    alvo: l.alvo as PedidoDeCorrecao["alvo"],
    estado: l.estado as EstadoPedido,
    pedidoPorNome: quem.get(l.pedido_por) ?? null,
    pedidoEm: l.pedido_em,
    decididoPorNome: l.decidido_por ? (quem.get(l.decidido_por) ?? null) : null,
    decididoEm: l.decidido_em,
    motivo: l.motivo,
  };
}

/**
 * A caixa da direção do Finance. 🔴 Devolve `null` se a consulta falhar — a
 * lista vazia diria «nada esperando», que numa caixa de pendências é a
 * afirmação mais cara que a tela pode fazer errada.
 */
export const listarPedidosPendentes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("legal_correcoes_pedidas")
      .select("id, contrato_id, unit_id, alvo, estado, resumo, pedido_por, pedido_em, decidido_por, decidido_em, motivo")
      .eq("estado", "pendente")
      .order("pedido_em", { ascending: true });
    if (error) return null;

    const linhas = (data ?? []) as unknown as LinhaPedido[];
    const quem = await nomes(context.supabase as never, linhas.map((l) => l.pedido_por));
    return linhas.map((l) => ({
      ...paraPedido(l, quem),
      contratoId: l.contrato_id,
      unitId: l.unit_id,
      resumo: l.resumo as Record<string, string> | null,
    }));
  });

/**
 * O pedido MAIS RECENTE de cada alvo desta cadeia, para a tela do Legal saber o
 * que oferecer. `null` = não deu para saber, e `oQueOferecer` trata isso.
 */
export const pedidosDoContrato = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ contratoId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("legal_correcoes_pedidas")
      .select("id, contrato_id, unit_id, alvo, estado, resumo, pedido_por, pedido_em, decidido_por, decidido_em, motivo")
      .eq("contrato_id", data.contratoId)
      .order("pedido_em", { ascending: false });
    if (error) return null;

    const linhas = (rows ?? []) as unknown as LinhaPedido[];
    const quem = await nomes(
      context.supabase as never,
      linhas.flatMap((l) => [l.pedido_por, l.decidido_por]),
    );
    // O mais recente por alvo: a lista vem ordenada do mais novo para o mais
    // velho, então o primeiro de cada alvo é o que vale.
    const porAlvo: Partial<Record<string, PedidoDeCorrecao>> = {};
    for (const l of linhas) if (!porAlvo[l.alvo]) porAlvo[l.alvo] = paraPedido(l, quem);
    return porAlvo;
  });

/**
 * Só o NÚMERO de pedidos abertos, para o contador da aba.
 *
 * ⭐ Separada de `listarPedidosPendentes` de propósito: o `AppShell` desenha em
 * toda página do M4 Contas, e puxar a lista inteira (com resumo e trecho de
 * contrato) para mostrar um número seria pagar caro por um dígito.
 *
 * 🔴 `null` quando a consulta falha — e o contador NÃO desenha nada nesse caso.
 * Um «0» ali seria a tela afirmando «não há nada esperando», que é exatamente o
 * que faz alguém deixar de olhar.
 */
export const contarPedidosPendentes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { count, error } = await context.supabase
      .from("legal_correcoes_pedidas")
      .select("id", { count: "exact", head: true })
      .eq("estado", "pendente");
    if (error) return null;
    return count ?? 0;
  });
