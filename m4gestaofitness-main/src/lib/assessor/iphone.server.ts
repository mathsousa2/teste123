// O espelho do iPhone no banco (tabelas da 0168) — só o service_role, e só depois
// de a porta conferir o token da pessoa. As regras do que entra estão em `iphone.ts`.

import { randomUUID } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  CONECTORES_IPHONE,
  lerCalendarios,
  lerContatos,
  lerDadosEscrita,
  lerEventos,
  lerLembretes,
  podeSincronizar,
  type ConectorIphone,
  type ConexoesIphone,
  type ContatoIphone,
  type DadosEscrita,
  type EscritaApp,
  type EventoIphone,
  type LembreteIphone,
  type PortaIphone,
} from "./iphone";

const db = () => supabaseAdmin as any;
const LOTE_INSERCAO = 500;

const TABELA: Record<ConectorIphone, string> = {
  calendario: "assessor_iphone_eventos",
  contatos: "assessor_iphone_contatos",
  lembretes: "assessor_iphone_lembretes",
};

function exigir<T>(r: { data: T; error: { message: string } | null }, onde: string): T {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return r.data;
}

export async function conexoesIphone(telefone: string): Promise<ConexoesIphone> {
  const linhas = exigir(
    await db().from("assessor_iphone_conexoes").select("conector, sincronizado_em, total, calendarios").eq("telefone", telefone),
    "ler conexões do iPhone",
  ) as any[];
  const c: ConexoesIphone = {};
  for (const l of linhas ?? []) {
    if (!CONECTORES_IPHONE.includes(l.conector)) continue;
    c[l.conector as ConectorIphone] = {
      sincronizadoEm: l.sincronizado_em,
      total: l.total ?? 0,
      calendarios: lerCalendarios(l.calendarios),
    };
  }
  return c;
}

export type ResultadoSincronizacao =
  | { ok: true; ignorado: false; total: number; descartados: number; sincronizadoEm: string }
  | { ok: true; ignorado: true; sincronizadoEm: string }
  | { ok: false; erro: string };

/**
 * Troca o espelho de um conector inteiro: o lote novo entra, o velho sai, e só
 * então a conexão aponta para o novo. Se o meio falhar, a leitura continua no lote
 * anterior (as consultas filtram pelo lote da conexão).
 */
export async function sincronizarIphone(
  telefone: string,
  conector: ConectorIphone,
  itensBrutos: unknown,
  calendariosBrutos: unknown,
  agora = new Date(),
): Promise<ResultadoSincronizacao> {
  const atual = exigir(
    await db().from("assessor_iphone_conexoes").select("sincronizado_em").eq("telefone", telefone).eq("conector", conector).maybeSingle(),
    "ler conexão do iPhone",
  ) as { sincronizado_em: string } | null;
  if (atual && !podeSincronizar(atual.sincronizado_em, agora)) {
    return { ok: true, ignorado: true, sincronizadoEm: atual.sincronizado_em };
  }
  const leitura =
    conector === "contatos" ? lerContatos(itensBrutos) : conector === "calendario" ? lerEventos(itensBrutos, agora) : lerLembretes(itensBrutos);
  if (!leitura.ok) return { ok: false, erro: leitura.erro };
  const lote = randomUUID();
  const linhas = (leitura.itens as (ContatoIphone | EventoIphone | LembreteIphone)[]).map((i) => linhaDoItem(conector, telefone, lote, i));
  for (let k = 0; k < linhas.length; k += LOTE_INSERCAO) {
    exigir(await db().from(TABELA[conector]).insert(linhas.slice(k, k + LOTE_INSERCAO)), "gravar espelho do iPhone");
  }
  const sincronizadoEm = agora.toISOString();
  exigir(
    await db()
      .from("assessor_iphone_conexoes")
      .upsert(
        { telefone, conector, sincronizado_em: sincronizadoEm, total: linhas.length, calendarios: lerCalendarios(calendariosBrutos), lote },
        { onConflict: "telefone,conector" },
      ),
    "gravar conexão do iPhone",
  );
  // O lote velho sai depois de a conexão já apontar para o novo.
  exigir(await db().from(TABELA[conector]).delete().eq("telefone", telefone).neq("lote", lote), "trocar espelho do iPhone");
  return { ok: true, ignorado: false, total: linhas.length, descartados: leitura.descartados, sincronizadoEm };
}

function linhaDoItem(conector: ConectorIphone, telefone: string, lote: string, i: ContatoIphone | EventoIphone | LembreteIphone) {
  if (conector === "contatos") {
    const c = i as ContatoIphone;
    return { telefone, lote, id_aparelho: c.idAparelho, nome: c.nome, telefones: c.telefones, emails: c.emails };
  }
  if (conector === "calendario") {
    const e = i as EventoIphone;
    return {
      telefone,
      lote,
      id_aparelho: e.idAparelho,
      calendario: e.calendario,
      titulo: e.titulo,
      inicio: e.inicio,
      fim: e.fim,
      dia_inteiro: e.diaInteiro,
      local: e.local,
    };
  }
  const l = i as LembreteIphone;
  return { telefone, lote, id_aparelho: l.idAparelho, lista: l.lista, titulo: l.titulo, vence_em: l.venceEm, dia_inteiro: l.diaInteiro };
}

/**
 * Desconectar (a pessoa confirmou com «sim» no app): apaga o espelho DELA daquele
 * conector e a conexão. No Calendário e nos Lembretes, as escritas que ainda
 * aguardavam o app são canceladas — nada vai mais para o iPhone.
 */
export async function desconectarIphone(telefone: string, conector: ConectorIphone): Promise<{ apagados: number }> {
  const r = await db().from(TABELA[conector]).delete({ count: "exact" }).eq("telefone", telefone);
  if (r.error) throw new Error(`apagar espelho do iPhone: ${r.error.message}`);
  exigir(await db().from("assessor_iphone_conexoes").delete().eq("telefone", telefone).eq("conector", conector), "apagar conexão do iPhone");
  if (conector !== "contatos") {
    exigir(
      await db()
        .from("assessor_iphone_escritas")
        .update({ estado: "cancelada", resolvida_em: new Date().toISOString(), erro: "conector desconectado" })
        .eq("telefone", telefone)
        .eq("tipo", conector === "calendario" ? "evento" : "lembrete")
        .eq("estado", "aguardando"),
      "cancelar escritas do iPhone",
    );
  }
  return { apagados: r.count ?? 0 };
}

async function loteAtual(telefone: string, conector: ConectorIphone): Promise<string | null> {
  const l = exigir(
    await db().from("assessor_iphone_conexoes").select("lote").eq("telefone", telefone).eq("conector", conector).maybeSingle(),
    "ler lote do iPhone",
  ) as { lote: string } | null;
  return l?.lote ?? null;
}

/** O espelho desta pessoa para as ferramentas do assessor. */
export function portaIphone(telefone: string): PortaIphone {
  let conexoes: Promise<ConexoesIphone> | null = null;
  return {
    conexoes: () => (conexoes ??= conexoesIphone(telefone)),
    async eventos(inicio, fim) {
      const lote = await loteAtual(telefone, "calendario");
      if (!lote) return [];
      const linhas = exigir(
        await db()
          .from("assessor_iphone_eventos")
          .select("id_aparelho, calendario, titulo, inicio, fim, dia_inteiro, local")
          .eq("telefone", telefone)
          .eq("lote", lote)
          .lt("inicio", fim.toISOString())
          .gt("fim", inicio.toISOString())
          .order("inicio")
          .limit(300),
        "ler eventos do iPhone",
      ) as any[];
      return linhas.map((l) => ({
        idAparelho: l.id_aparelho,
        calendario: l.calendario,
        titulo: l.titulo,
        inicio: new Date(l.inicio).toISOString(),
        fim: new Date(l.fim).toISOString(),
        diaInteiro: l.dia_inteiro,
        local: l.local,
      }));
    },
    async contatos() {
      const lote = await loteAtual(telefone, "contatos");
      if (!lote) return [];
      const todos: ContatoIphone[] = [];
      for (let k = 0; ; k += 1000) {
        const linhas = exigir(
          await db()
            .from("assessor_iphone_contatos")
            .select("id_aparelho, nome, telefones, emails")
            .eq("telefone", telefone)
            .eq("lote", lote)
            .order("nome")
            .range(k, k + 999),
          "ler contatos do iPhone",
        ) as any[];
        for (const l of linhas) todos.push({ idAparelho: l.id_aparelho, nome: l.nome, telefones: l.telefones ?? [], emails: l.emails ?? [] });
        if (linhas.length < 1000) break;
      }
      return todos;
    },
    async lembretes() {
      const lote = await loteAtual(telefone, "lembretes");
      if (!lote) return [];
      const linhas = exigir(
        await db()
          .from("assessor_iphone_lembretes")
          .select("id_aparelho, lista, titulo, vence_em, dia_inteiro")
          .eq("telefone", telefone)
          .eq("lote", lote)
          .limit(300),
        "ler lembretes do iPhone",
      ) as any[];
      return linhas.map((l) => ({
        idAparelho: l.id_aparelho,
        lista: l.lista,
        titulo: l.titulo,
        venceEm: l.vence_em ? new Date(l.vence_em).toISOString() : null,
        diaInteiro: l.dia_inteiro,
      }));
    },
  };
}

// ── A fila do que vai para o iPhone ─────────────────────────────────────

export async function enfileirarEscritaIphone(telefone: string, pendenciaId: string, dados: DadosEscrita): Promise<void> {
  exigir(
    await db()
      .from("assessor_iphone_escritas")
      .upsert({ telefone, pendencia_id: pendenciaId, tipo: dados.tipo, dados }, { onConflict: "pendencia_id", ignoreDuplicates: true }),
    "pôr escrita do iPhone na fila",
  );
}

/** O que o app tem de gravar agora (as mais antigas primeiro). */
export async function escritasAguardando(telefone: string): Promise<EscritaApp[]> {
  const linhas = exigir(
    await db()
      .from("assessor_iphone_escritas")
      .select("id, dados, criado_em")
      .eq("telefone", telefone)
      .eq("estado", "aguardando")
      .order("criado_em")
      .limit(20),
    "ler escritas do iPhone",
  ) as any[];
  const lista: EscritaApp[] = [];
  for (const l of linhas) {
    const d = lerDadosEscrita(l.dados);
    if (d) lista.push({ ...d, id: l.id, criadaEm: l.criado_em });
  }
  return lista;
}

/** O app conta o que aconteceu. Só a escrita DESTA pessoa e ainda aguardando muda. */
export async function marcarEscritaIphone(telefone: string, id: string, ok: boolean, erro: string | null): Promise<boolean> {
  const r = exigir(
    await db()
      .from("assessor_iphone_escritas")
      .update({ estado: ok ? "gravada" : "falhou", resolvida_em: new Date().toISOString(), erro: ok ? null : (erro ?? "").slice(0, 500) || null })
      .eq("id", id)
      .eq("telefone", telefone)
      .eq("estado", "aguardando")
      .select("id"),
    "marcar escrita do iPhone",
  ) as any[];
  return (r?.length ?? 0) > 0;
}
