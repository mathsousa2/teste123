import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { acumular, FONTES, INDICES, ultimos12, type Indice, type MesIndice } from "@/lib/indices/indices";

/**
 * Configurações › Índices oficiais (T1). Lê com a sessão da pessoa: o RLS da 0280 só deixa quem tem conta
 * aprovada ler. Ninguém escreve por aqui — só a rotina do servidor.
 * 🔴 Leitura que falha é erro na tela, nunca lista vazia (§3).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

export interface PainelIndice {
  indice: Indice;
  nome: string;
  fonte: string;
  fonteUrl: string;
  /** Os últimos 12 meses gravados, do mais novo ao mais velho. */
  meses: MesIndice[];
  totalMeses: number;
  /** Acumulado nos 12 meses que terminam no último mês gravado; null quando falta algum mês. */
  acumulado12: { de: string; ate: string; percentual: number } | null;
  ultimaLeituraOk: string | null;
  ultimaTentativa: { em: string; ok: boolean; erro: string | null } | null;
}

export const listarIndices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PainelIndice[]> => {
    const sb = context.supabase as Qualquer;
    const [val, lei] = await Promise.all([
      sb.from("m4_indices").select("indice, mes, valor").order("mes", { ascending: false }).limit(2000),
      sb.from("m4_indices_leituras").select("indice, em, ok, erro").order("em", { ascending: false }).limit(200),
    ]);
    if (val.error) throw new Error("Não consegui ler os índices: " + val.error.message);
    if (lei.error) throw new Error("Não consegui ler as leituras: " + lei.error.message);
    const valores = (val.data ?? []) as { indice: Indice; mes: string; valor: string | number }[];
    const leituras = (lei.data ?? []) as { indice: Indice; em: string; ok: boolean; erro: string | null }[];
    return INDICES.map((i) => {
      const meses = valores.filter((v) => v.indice === i).map((v) => ({ mes: v.mes, valor: Number(v.valor) }));
      let acumulado12: PainelIndice["acumulado12"] = null;
      if (meses.length) {
        // (14/12: antes contava os meses desde 1900, e o `mesesEntre` para em 1.200 — o início saía errado e a tela
        // dizia «falta algum mês» com os 83 meses gravados.)
        const { de, ate } = ultimos12(meses[0].mes.slice(0, 7));
        const r = acumular(meses, de, ate);
        if (r.ok) acumulado12 = { de, ate, percentual: r.percentual };
      }
      const minhas = leituras.filter((l) => l.indice === i);
      const t = minhas[0];
      return {
        indice: i,
        nome: FONTES[i].nome,
        fonte: FONTES[i].fonte,
        fonteUrl: FONTES[i].fonteUrl,
        meses: meses.slice(0, 12),
        totalMeses: meses.length,
        acumulado12,
        ultimaLeituraOk: minhas.find((l) => l.ok)?.em ?? null,
        ultimaTentativa: t ? { em: t.em, ok: t.ok, erro: t.erro } : null,
      };
    });
  });
