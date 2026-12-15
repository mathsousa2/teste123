import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  pontasDoMes, primeiroDia, primeiroDiaDoMesSeguinte,
  type LeituraDeSaldo, type PontasDoMes,
} from "./pontasDoMes";

const alvo = z.object({
  unitId: z.string().min(1),
  ano: z.number().int().min(2020).max(2100),
  /** 1 a 12. ⚠️ NÃO é o mês do JavaScript, que começa em 0. */
  mes: z.number().int().min(1).max(12),
});

/**
 * As duas pontas do mês, lidas de `banco_saldos`.
 *
 * 🔴 LÊ EXATAMENTE DOIS DIAS, e a regra está em `pontasDoMes.ts`:
 * a abertura do mês é a leitura do dia 1 dele, e o fechamento é a leitura do
 * dia 1 do mês SEGUINTE — porque o worker lê às 06:10, antes do movimento do
 * dia.
 *
 * ⚠️ Uma unidade pode ter mais de uma conta. Aqui os saldos das contas da
 * unidade são SOMADOS por dia: o caixa da unidade é o de todas as contas dela.
 * Se uma conta tiver leitura naquele dia e outra não, o total fica menor sem
 * avisar — por isso `contasComLeitura` volta junto, para a tela poder comparar
 * com quantas contas a unidade tem.
 *
 * ⚠️ `error` é lido e vira exceção. Consulta que falha NÃO pode virar «não
 * sei» silencioso aqui: quem chama trataria como ausência de saldo, e ausência
 * de saldo é uma afirmação (§3 do CLAUDE.md).
 */
export const pontasDoMesDaUnidade = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => alvo.parse(i))
  .handler(async ({ data, context }): Promise<{
    pontas: PontasDoMes;
    contasDaUnidade: number;
    contasComLeitura: { abertura: number; fechamento: number };
  }> => {
    const dias = [primeiroDia(data.ano, data.mes), primeiroDiaDoMesSeguinte(data.ano, data.mes)];

    const { data: contas, error: erroContas } = await context.supabase
      .from("banco_contas")
      .select("id")
      .eq("unit_id", data.unitId)
      .eq("ativa", true);
    if (erroContas) throw new Error(erroContas.message);
    const ids = (contas ?? []).map((c) => c.id);
    if (ids.length === 0) {
      return {
        pontas: { abertura: { estado: "nao-sei" }, fechamento: { estado: "nao-sei" } },
        contasDaUnidade: 0,
        contasComLeitura: { abertura: 0, fechamento: 0 },
      };
    }

    const { data: linhas, error } = await context.supabase
      .from("banco_saldos")
      .select("data, disponivel, bloqueado, aplicado, conta_id")
      .in("conta_id", ids)
      .in("data", dias);
    if (error) throw new Error(error.message);

    // Soma por dia, mantendo null como null (não vira zero).
    const porDia = new Map<string, LeituraDeSaldo>();
    const contagem = new Map<string, number>();
    for (const l of linhas ?? []) {
      const soma = (a: number | null, b: number | null) =>
        a === null && b === null ? null : (a ?? 0) + (b ?? 0);
      const atual = porDia.get(l.data);
      porDia.set(l.data, atual
        ? {
            data: l.data,
            disponivel: soma(atual.disponivel, l.disponivel),
            bloqueado: soma(atual.bloqueado, l.bloqueado),
            aplicado: soma(atual.aplicado, l.aplicado),
          }
        : { data: l.data, disponivel: l.disponivel, bloqueado: l.bloqueado, aplicado: l.aplicado });
      contagem.set(l.data, (contagem.get(l.data) ?? 0) + 1);
    }

    return {
      pontas: pontasDoMes(data.ano, data.mes, [...porDia.values()]),
      contasDaUnidade: ids.length,
      contasComLeitura: {
        abertura: contagem.get(dias[0]) ?? 0,
        fechamento: contagem.get(dias[1]) ?? 0,
      },
    };
  });
