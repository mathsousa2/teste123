// Painel de uso do Orion — leitura das perguntas registradas e do vocabulário.
// Tudo roda com a sessão do usuário (RLS): só admin enxerga as perguntas dos outros.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface OrionUso {
  totalPerguntas: number;
  falhas: { pergunta: string; erro: string | null; vezes: number; ultima: string }[];
  alvosNaoResolvidos: { termo: string; vezes: number; ultima: string }[];
  ferramentas: { nome: string; vezes: number }[];
  porDia: { dia: string; total: number }[];
  porUsuario: { usuario: string; total: number }[];
  invariantes: { chave: string; vezes: number }[];
  sinonimos: { id: string; termo: string; alvo_id: string; created_at: string }[];
}

const TODAS_FERRAMENTAS = [
  "resumoDoMes", "linhaDoMes", "compararMeses", "compararUnidades", "serieHistorica",
  "posicaoDivida", "simularAmortizacao", "listarContratos", "listarExtrasDoMes",
];

/**
 * O painel do Orion é da PLATAFORMA: as perguntas de todos os usuários (sem cliente gravado na linha)
 * e o vocabulário (`finance_ia_sinonimos`) é um só para todos os clientes. Só quem administra o M4.
 */
async function exigirAdmin(sb: unknown, userId: string) {
  const { exigirAdminM4 } = await import("@/lib/m4/acessoCliente.server");
  await exigirAdminM4(sb, userId);
}

export const getOrionUso = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OrionUso> => {
    const sb = context.supabase;
    await exigirAdmin(sb as never, context.userId);

    const desde = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const [{ data: perguntas }, { data: sinonimos }, { data: perfis }] = await Promise.all([
      sb.from("finance_ia_perguntas")
        .select("pergunta, ferramenta, ok, erro, alvo_falho, invariante, user_id, created_at")
        .gte("created_at", desde)
        .order("created_at", { ascending: false })
        .limit(5000),
      sb.from("finance_ia_sinonimos").select("id, termo, alvo_id, created_at").order("created_at", { ascending: false }),
      sb.from("profiles").select("id, display_name, email"),
    ]);

    const nomeDe = new Map((perfis ?? []).map((p) => [p.id, p.display_name || p.email || p.id]));
    const rows = perguntas ?? [];

    const cont = <T,>(lista: T[], chave: (x: T) => string | null) => {
      const m = new Map<string, number>();
      for (const x of lista) {
        const k = chave(x);
        if (!k) continue;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      return m;
    };

    const falhasBrutas = rows.filter((r) => !r.ok && r.erro !== "saudacao");
    const agrupadas = new Map<string, { pergunta: string; erro: string | null; vezes: number; ultima: string }>();
    for (const r of falhasBrutas) {
      const k = String(r.pergunta).toLowerCase().trim();
      const atual = agrupadas.get(k);
      if (atual) atual.vezes += 1;
      else agrupadas.set(k, { pergunta: r.pergunta, erro: r.erro, vezes: 1, ultima: r.created_at });
    }

    const alvos = new Map<string, { termo: string; vezes: number; ultima: string }>();
    for (const r of rows) {
      const t = (r as { alvo_falho?: string | null }).alvo_falho;
      if (!t) continue;
      const k = t.toLowerCase().trim();
      const atual = alvos.get(k);
      if (atual) atual.vezes += 1;
      else alvos.set(k, { termo: t, vezes: 1, ultima: r.created_at });
    }

    const usoFerr = cont(rows, (r) => r.ferramenta);
    const dias = cont(rows, (r) => String(r.created_at).slice(0, 10));
    const usuarios = cont(rows, (r) => nomeDe.get(r.user_id) ?? r.user_id);
    const invs = cont(rows, (r) => (r as { invariante?: string | null }).invariante ?? null);

    return {
      totalPerguntas: rows.length,
      falhas: [...agrupadas.values()].sort((a, b) => b.vezes - a.vezes).slice(0, 50),
      alvosNaoResolvidos: [...alvos.values()].sort((a, b) => b.vezes - a.vezes).slice(0, 50),
      ferramentas: TODAS_FERRAMENTAS
        .map((nome) => ({ nome, vezes: usoFerr.get(nome) ?? 0 }))
        .sort((a, b) => b.vezes - a.vezes),
      porDia: [...dias.entries()].map(([dia, total]) => ({ dia, total })).sort((a, b) => (a.dia < b.dia ? 1 : -1)).slice(0, 30),
      porUsuario: [...usuarios.entries()].map(([usuario, total]) => ({ usuario, total })).sort((a, b) => b.total - a.total),
      invariantes: [...invs.entries()].map(([chave, vezes]) => ({ chave, vezes })).sort((a, b) => b.vezes - a.vezes),
      sinonimos: (sinonimos ?? []) as OrionUso["sinonimos"],
    };
  });

export const salvarSinonimo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ termo: z.string().min(2).max(80), alvoId: z.string().min(1).max(80) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    await exigirAdmin(sb as never, context.userId);
    const { error } = await sb.from("finance_ia_sinonimos").insert({
      termo: data.termo.trim(),
      alvo_id: data.alvoId.trim(),
      criado_por: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removerSinonimo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    await exigirAdmin(sb as never, context.userId);
    const { error } = await sb.from("finance_ia_sinonimos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
