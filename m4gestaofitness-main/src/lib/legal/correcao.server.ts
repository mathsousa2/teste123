// Escrita da correção do cadastro do M4 Finance a partir do contrato.
// Server-only: recebe o cliente Supabase já autenticado (RLS de quem chamou).
// Não recebe número do cliente — recalcula tudo daqui, de `legal_campos` e de
// `extras`. UPDATE direcionado só nas colunas do alvo: nunca `meta`, nunca
// `label`, nunca `row_id`, e nunca INSERT em `extras`.
//
// A regra de `meta` mudou de propósito e por escrito, na build do escalonamento:
// **`meta` só pela chave `steps`, e só através de `mesclarMeta`. Nunca a coluna
// inteira.** O resto do `meta` — a ficha do financiamento, o rastro da
// reclassificação — passa intacto.
import { mesmaVigencia, novaVigencia, rotuloVigencia } from "./correcao";
import { moeda } from "./comparacao";
import { EXIGE_REGIME, deslocamentoDoRegime, ehRegime } from "./regime";
import { mesclarMeta } from "@/lib/finance/meta";
import { lerSteps, stepsEsperados, type Faixa, type Step } from "./escalonamento";
import type { Database } from "@/integrations/supabase/types";

type LegalCorrecaoInsert = Database["public"]["Tables"]["legal_correcoes"]["Insert"];

export type AlvoCorrecao = "aluguel" | "vigencia" | "escalonamento";

type Cliente = { from: (t: string) => any };

const SUSTENTA: Record<AlvoCorrecao, string[]> = {
  aluguel: ["aluguel_mensal"],
  vigencia: ["inicio_vigencia", "prazo_meses"],
  // A âncora do escalonamento usa o aluguel cheio e o início da vigência.
  escalonamento: ["aluguel_mensal", "inicio_vigencia"],
};

/** Dois conjuntos de degraus são o mesmo quando têm os mesmos meses e valores. */
export function mesmosSteps(a: readonly Step[], b: readonly Step[]): boolean {
  if (a.length !== b.length) return false;
  const chave = (s: Step) => `${s.year * 12 + s.month}:${s.value}`;
  const ma = [...a].map(chave).sort();
  const mb = [...b].map(chave).sort();
  return ma.every((v, i) => v === mb[i]);
}

export interface ItemJustificativa {
  campos: string[];
  trecho: string;
  pagina: number | null;
  documento_id: string | null;
}

export async function aplicarCorrecao(
  supabase: Cliente,
  args: { contratoId: string; alvo: AlvoCorrecao; userId: string },
): Promise<{ ok: true; alvo: AlvoCorrecao; correcaoId: string | null }> {
  const { data: c, error } = await supabase
    .from("legal_contratos")
    .select("id, unit_id, extra_id, regime_pagamento")
    .eq("id", args.contratoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!c) throw new Error("Contrato não encontrado.");
  if (!c.extra_id) throw new Error("Este contrato não está ligado a um cadastro do M4 Contas.");

  const { data: extra, error: e2 } = await supabase
    .from("extras")
    .select("id, label, monthly_value, start_year, start_month, end_year, end_month, meta")
    .eq("id", c.extra_id)
    .maybeSingle();
  if (e2) throw new Error(e2.message);
  if (!extra) throw new Error("Cadastro não encontrado.");

  const necessarios = SUSTENTA[args.alvo];
  const { data: campos, error: e3 } = await supabase
    .from("legal_campos")
    .select(
      "id, campo, valor_texto, valor_confirmado, valor_num, valor_data, trecho, pagina, documento_id, conferido_em",
    )
    .eq("contrato_id", c.id)
    .in("campo", necessarios);
  if (e3) throw new Error(e3.message);

  const porCampo = new Map(
    ((campos ?? []) as Array<Record<string, any>>).map((k) => [k["campo"] as string, k]),
  );
  // Um trecho pode sustentar dois campos — no ACADEMIA a cláusula do prazo diz
  // o prazo e o início na mesma frase. A justificativa guarda o trecho uma vez.
  const porTrecho = new Map<string, ItemJustificativa>();
  for (const nome of necessarios) {
    const k = porCampo.get(nome);
    if (!k) throw new Error(`O contrato não tem o campo "${nome}" lido.`);
    if (!k["conferido_em"]) {
      throw new Error("Confirme os campos que sustentam esta correção antes de corrigir o cadastro.");
    }
    if (k["valor_confirmado"] && k["valor_confirmado"] !== k["valor_texto"]) {
      throw new Error("Campo corrigido à mão — a correção do cadastro usa o valor normalizado que o leitor leu.");
    }
    const trecho = String(k["trecho"] ?? "").trim();
    if (trecho.length < 12) throw new Error("Sem trecho de origem, esta correção não pode ser registrada.");
    const ja = porTrecho.get(trecho);
    if (ja) ja.campos.push(nome);
    else porTrecho.set(trecho, { campos: [nome], trecho, pagina: k["pagina"] ?? null, documento_id: k["documento_id"] ?? null });
  }
  let justificativa: ItemJustificativa[] = [...porTrecho.values()];

  let antes: Record<string, unknown>;
  let depois: Record<string, unknown>;
  let colunas: Record<string, unknown>;

  if (args.alvo === "aluguel") {
    const k = porCampo.get("aluguel_mensal")!;
    if (k["valor_num"] == null) throw new Error("O contrato não tem valor de aluguel lido.");
    const novo = Number(k["valor_num"]);
    const atual = Number(extra.monthly_value ?? 0);
    if (atual === novo) throw new Error("O cadastro já está assim.");
    antes = { monthlyValue: atual };
    depois = { monthlyValue: novo };
    colunas = { monthly_value: novo };
  } else if (args.alvo === "vigencia") {
    const inicio = porCampo.get("inicio_vigencia")!;
    const prazo = porCampo.get("prazo_meses")!;
    // A vigência do cadastro marca os meses do PAGAMENTO. Sem saber quando o
    // contrato paga, o mês de início é chute — e chute aqui move o DRE.
    if (!ehRegime(c.regime_pagamento)) throw new Error(EXIGE_REGIME);
    const nova = novaVigencia({
      valorData: inicio["valor_data"],
      prazoMeses: prazo["valor_num"] == null ? null : Number(prazo["valor_num"]),
      deslocamento: deslocamentoDoRegime(c.regime_pagamento),
    });
    if (!nova) throw new Error("Não consegui calcular a vigência a partir do contrato.");
    const atual = {
      startYear: extra.start_year,
      startMonth: extra.start_month,
      endYear: extra.end_year,
      endMonth: extra.end_month,
    };
    if (mesmaVigencia(atual, nova)) throw new Error("O cadastro já está assim.");
    antes = atual as unknown as Record<string, unknown>;
    depois = nova as unknown as Record<string, unknown>;
    colunas = {
      start_year: nova.startYear,
      start_month: nova.startMonth,
      end_year: nova.endYear!,
      end_month: nova.endMonth!,
    };
  } else {
    // Escalonamento — a primeira correção que toca `meta`, e só pela chave
    // `steps`. Tudo é recalculado aqui: o cliente não manda número nenhum.
    const { data: faixasRows, error: eF } = await supabase
      .from("legal_faixas")
      .select(
        "id, ordem, valor, vencimento, referencia_ano, referencia_mes, mes_ordinal, documento_id, pagina, trecho, conferido_em",
      )
      .eq("contrato_id", c.id)
      .order("ordem", { ascending: true });
    if (eF) throw new Error(eF.message);
    const linhas = (faixasRows ?? []) as Array<Record<string, any>>;
    if (!linhas.length) throw new Error("Este contrato não tem degraus de escalonamento lidos.");

    const faltam = linhas.filter((f) => !f["conferido_em"]).length;
    if (faltam) {
      throw new Error(
        `Confirme os degraus antes de corrigir o cadastro — ${faltam} de ${linhas.length} ainda ` +
          `${faltam === 1 ? "não foi conferido" : "não foram conferidos"}.`,
      );
    }

    const kAluguel = porCampo.get("aluguel_mensal")!;
    if (kAluguel["valor_num"] == null) throw new Error("O contrato não tem valor de aluguel lido.");
    const base = Number(kAluguel["valor_num"]);
    // Uma correção não conserta o alvo da outra pelas costas.
    if (Number(extra.monthly_value ?? 0) !== base) {
      throw new Error("o valor do aluguel diverge — corrija o aluguel primeiro, e depois os degraus");
    }
    if (extra.start_year == null || extra.start_month == null) {
      throw new Error("O cadastro não tem início de vigência.");
    }

    const faixas: Faixa[] = linhas.map((f) => ({
      id: String(f["id"]),
      ordem: Number(f["ordem"]),
      valor: Number(f["valor"]),
      vencimento: (f["vencimento"] as string | null) ?? null,
      referenciaAno: f["referencia_ano"] == null ? null : Number(f["referencia_ano"]),
      referenciaMes: f["referencia_mes"] == null ? null : Number(f["referencia_mes"]),
      mesOrdinal: f["mes_ordinal"] == null ? null : Number(f["mes_ordinal"]),
      documentoId: (f["documento_id"] as string | null) ?? null,
      pagina: Number(f["pagina"] ?? 0),
      trecho: String(f["trecho"] ?? ""),
      confianca: null,
      observacao: null,
      conferidoEm: (f["conferido_em"] as string | null) ?? null,
    }));

    const { steps, problemas } = stepsEsperados({
      faixas,
      aluguelBase: base,
      inicio: { ano: extra.start_year, mes: extra.start_month },
      fim:
        extra.end_year == null || extra.end_month == null
          ? null
          : { ano: extra.end_year, mes: extra.end_month },
      regime: ehRegime(c.regime_pagamento) ? c.regime_pagamento : null,
    });
    if (problemas.length) throw new Error(problemas[0]!);

    const atuais = lerSteps((extra.meta as { steps?: unknown } | null)?.steps ?? null);
    if (mesmosSteps(atuais, steps)) throw new Error("O cadastro já está assim.");

    // A prova de cada degrau é o trecho dele; um trecho pode sustentar vários.
    const porT = new Map<string, ItemJustificativa>();
    for (const f of linhas) {
      const t = String(f["trecho"] ?? "").trim();
      if (t.length < 12) throw new Error("Sem trecho de origem, esta correção não pode ser registrada.");
      const nome = `degrau ${f["ordem"]}`;
      const ja = porT.get(t);
      if (ja) ja.campos.push(nome);
      else porT.set(t, { campos: [nome], trecho: t, pagina: f["pagina"] ?? null, documento_id: f["documento_id"] ?? null });
    }
    justificativa = [...porT.values()];

    antes = { steps: atuais };
    depois = { steps };
    // `monthly_value` não é tocado: a âncora existe para que ele não precise.
    colunas = { meta: mesclarMeta(extra.meta, { steps }, ["steps"]) };
  }

  const upd = await supabase.from("extras").update({ ...colunas, updated_by: args.userId }).eq("id", extra.id);
  if (upd.error) throw new Error(upd.error.message);

  // O objeto inteiro é checado contra `legal_correcoes.Insert`; o `as never`
  // fica só nos três campos que são `Json`.
  const linha: LegalCorrecaoInsert = {
    contrato_id: c.id,
    extra_id: extra.id,
    extra_label: extra.label,
    unit_id: c.unit_id,
    alvo: args.alvo,
    antes: antes as never,
    depois: depois as never,
    justificativa: justificativa as never,
    aplicado_por: args.userId,
  };
  // `.select("id")` para o chamador poder LIGAR o pedido de correção à linha que
  // registra o que aconteceu. Sem o id, fechar o pedido guardaria «foi
  // aplicada» sem dizer QUAL aplicação — e o elo entre o pedido e o rastro é
  // justamente o que faz o pedido valer a pena.
  const ins = await supabase.from("legal_correcoes").insert(linha).select("id").maybeSingle();
  if (ins.error) {
    // Correção sem rastro é pior que correção nenhuma: desfaz o UPDATE.
    const volta =
      args.alvo === "escalonamento"
        ? // O `meta` anterior volta INTEIRO, não só `steps`.
          { meta: (extra as { meta?: unknown }).meta ?? null }
        : args.alvo === "aluguel"
        ? { monthly_value: (antes as { monthlyValue: number }).monthlyValue }
        : {
            start_year: (antes as { startYear: number }).startYear,
            start_month: (antes as { startMonth: number }).startMonth,
            end_year: (antes as { endYear: number | null }).endYear,
            end_month: (antes as { endMonth: number | null }).endMonth,
          };
    const rb = await supabase.from("extras").update(volta).eq("id", extra.id);
    if (rb.error) {
      throw new Error(
        `ATENÇÃO: o cadastro FOI alterado e eu não consegui nem registrar nem desfazer. ` +
          `Cadastro ${extra.id} — devolva à mão para ${JSON.stringify(volta)}. ` +
          `Falha ao registrar: ${ins.error.message}. Falha ao desfazer: ${rb.error.message}`,
      );
    }
    throw new Error(`Não consegui registrar a correção: ${ins.error.message}. O cadastro não foi alterado.`);
  }

  // ⚠️ `correcaoId` pode ser `null` se o `select` não voltar — o insert deu
  // certo (o `ins.error` acima já teria disparado), mas o id não veio. Quem
  // fecha o pedido trata isso; nunca inventa um id.
  return { ok: true, alvo: args.alvo, correcaoId: (ins.data?.id as string | undefined) ?? null };
}

/**
 * Só desfaz quando o cadastro ainda está no estado `depois` que esta correção
 * deixou — histórico que mente sobre o cadastro não serve para nada. Marca a
 * linha ANTES de escrever, para duas chamadas simultâneas não restaurarem duas
 * vezes: zero linhas marcadas quer dizer que outra ganhou.
 */
export async function reverterCorrecao(
  supabase: Cliente,
  args: { correcaoId: string; userId: string },
): Promise<{ ok: true }> {
  const { data: cor, error } = await supabase
    .from("legal_correcoes")
    .select("id, extra_id, alvo, antes, depois, desfeito_em")
    .eq("id", args.correcaoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!cor) throw new Error("Correção não encontrada.");
  if (cor.desfeito_em) throw new Error("Esta correção já foi desfeita.");
  if (!cor.extra_id) throw new Error("O cadastro desta correção não existe mais.");

  const { data: extra, error: eX } = await supabase
    .from("extras")
    .select("id, monthly_value, start_year, start_month, end_year, end_month, meta")
    .eq("id", cor.extra_id)
    .maybeSingle();
  if (eX) throw new Error(eX.message);
  if (!extra) throw new Error("Cadastro não encontrado.");

  const antes = (cor.antes ?? {}) as Record<string, number | null>;
  const depois = (cor.depois ?? {}) as Record<string, number | null>;

  const stepsAntes = lerSteps((cor.antes as { steps?: unknown } | null)?.steps ?? null);
  const stepsDepois = lerSteps((cor.depois as { steps?: unknown } | null)?.steps ?? null);

  if (cor.alvo === "escalonamento") {
    // O DRE ignora a ordem dos degraus; a comparação aqui também.
    const hoje = lerSteps(((extra as { meta?: { steps?: unknown } | null }).meta ?? null)?.steps ?? null);
    if (!mesmosSteps(hoje, stepsDepois)) {
      const quantos = hoje.length === 0 ? "sem degraus" : `${hoje.length} ${hoje.length === 1 ? "degrau" : "degraus"}`;
      throw new Error(
        `este cadastro mudou depois desta correção (hoje está ${quantos}). ` +
          `Desfaça a correção mais recente primeiro.`,
      );
    }
  } else if (cor.alvo === "aluguel") {
    const atual = extra.monthly_value == null ? null : Number(extra.monthly_value);
    if (atual !== (depois["monthlyValue"] ?? null)) {
      throw new Error(
        `este cadastro mudou depois desta correção (hoje está ${atual == null ? "—" : moeda(atual)}). ` +
          `Desfaça a correção mais recente primeiro.`,
      );
    }
  } else {
    const atual = {
      startYear: extra.start_year ?? 0,
      startMonth: extra.start_month ?? 0,
      endYear: extra.end_year ?? null,
      endMonth: extra.end_month ?? null,
    };
    const esperado = {
      startYear: depois["startYear"] ?? 0,
      startMonth: depois["startMonth"] ?? 0,
      endYear: depois["endYear"] ?? null,
      endMonth: depois["endMonth"] ?? null,
    };
    if (!mesmaVigencia(atual, esperado)) {
      throw new Error(
        `este cadastro mudou depois desta correção (hoje está ${rotuloVigencia(atual)}). ` +
          `Desfaça a correção mais recente primeiro.`,
      );
    }
  }

  const marca = await supabase
    .from("legal_correcoes")
    .update({ desfeito_em: new Date().toISOString(), desfeito_por: args.userId })
    .eq("id", cor.id)
    .is("desfeito_em", null)
    .select("id");
  if (marca.error) throw new Error(marca.error.message);
  if (!marca.data?.length) throw new Error("Esta correção já foi desfeita.");

  const volta =
    cor.alvo === "escalonamento"
      ? // Lista vazia apaga a chave `steps` em vez de gravar `[]`: chave vazia
        // é sujeira e mente para quem lê o banco.
        {
          meta: mesclarMeta(
            (extra as { meta?: unknown }).meta,
            stepsAntes.length ? { steps: stepsAntes } : {},
            ["steps"],
          ),
        }
      : cor.alvo === "aluguel"
      ? { monthly_value: antes["monthlyValue"] ?? 0 }
      : {
          start_year: antes["startYear"],
          start_month: antes["startMonth"],
          end_year: antes["endYear"],
          end_month: antes["endMonth"],
        };

  const upd = await supabase.from("extras").update({ ...volta, updated_by: args.userId }).eq("id", cor.extra_id);
  if (upd.error) {
    throw new Error(
      `A correção foi marcada como desfeita, mas o cadastro ${cor.extra_id} não voltou: ${upd.error.message}. ` +
        `Devolva à mão para ${JSON.stringify(volta)}.`,
    );
  }
  return { ok: true };
}
