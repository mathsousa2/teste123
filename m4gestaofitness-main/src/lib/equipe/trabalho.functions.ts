import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
const DATA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Alteração de salário (linha nova, com data e motivo) ou correção do salário da admissão (0305). Permissão: o banco confere. */
export const registrarRemuneracao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    vinculoId: z.string().uuid(),
    corrigirAdmissao: z.boolean(),
    desde: DATA.nullable(),
    salario: z.number().nonnegative().nullable(),
    valorHora: z.number().nonnegative().nullable(),
    motivo: z.enum(["dissidio", "promocao", "merito", "ajuste", "outro"]).nullable(),
    observacao: z.string().max(500).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as Qualquer).rpc("m4_registrar_remuneracao", {
      _vinculo: data.vinculoId, _desde: data.desde, _salario: data.salario, _valor_hora: data.valorHora,
      _motivo: data.motivo, _observacao: data.observacao, _corrigir_admissao: data.corrigirAdmissao,
    });
    if (r.error) throw new Error(r.error.message);
    return { id: r.data as string };
  });

export const registrarJornada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    vinculoId: z.string().uuid(),
    corrigirAdmissao: z.boolean(),
    desde: DATA.nullable(),
    cargaSemanalMin: z.number().int().min(0).max(4400).nullable(),
    escala: z.enum(["5x2", "6x1", "12x36", "outra", "sem_jornada_fixa"]).nullable(),
    intervaloMin: z.number().int().min(0).max(240).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const r = await (context.supabase as Qualquer).rpc("m4_registrar_jornada", {
      _vinculo: data.vinculoId, _desde: data.desde, _carga_semanal_min: data.cargaSemanalMin, _escala: data.escala,
      _intervalo_min: data.intervaloMin, _corrigir_admissao: data.corrigirAdmissao,
    });
    if (r.error) throw new Error(r.error.message);
    return { id: r.data as string };
  });
