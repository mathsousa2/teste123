// O painel do assessor (M4 → Conta → Assessor do WhatsApp). Só admin.
//
// Lê e grava pelo cliente do USUÁRIO (as policies de admin da 0061 valem);
// o que só o `service_role` alcança — o `state` do OAuth e a lista de agendas
// do Google — passa por import dinâmico dos módulos `.server`.

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CAMINHO_RETORNO_GOOGLE, CAMINHO_WEBHOOK, origemDaRequisicao } from "./origem";
import { COLUNAS_PREFERENCIAS, preferenciasDe, resumoCurto } from "./preferencias";
import { descreverLembretes } from "./tempo";
import { ehChave, ehModo, linhasPermissoes, modoAceito, PERMISSOES, permissoesDe, type LinhaPermissao } from "./permissoes";

async function assertAdmin(supabase: any, userId: string) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("forbidden");
}

/** As variáveis que o assessor precisa — só se EXISTEM, nunca o valor. */
const VARIAVEIS = [
  "META_WA_ASSESSOR_PHONE_NUMBER_ID",
  "META_WA_TOKEN",
  "META_APP_SECRET",
  "META_WA_VERIFY_TOKEN",
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_OAUTH_CLIENT_ID",
  "GOOGLE_OAUTH_CLIENT_SECRET",
  "CRON_SECRET",
] as const;

export type NumeroAssessor = {
  id: string;
  telefone: string;
  nome: string;
  papel: "dono" | "equipe";
  ativo: boolean;
  /** Pode mandar recados e convites a outras pessoas (o dono sempre pode). */
  podeAvisar: boolean;
  /** Contatos e reuniões com quem é de fora do M4 (o dono sempre pode). */
  podeExternos: boolean;
  /** Recebe os avisos do sistema (modelos na Meta e afins). Dono sem eles = «Master». */
  avisosSistema: boolean;
  /** A agenda PRÓPRIA que a pessoa conectou pelo WhatsApp — o e-mail; `null` = usa a do M4. */
  agendaPropria: string | null;
  /** O que a pessoa configurou pelo WhatsApp, em uma linha — `null` se nada. */
  configuracao: string | null;
  /** As permissões do Matheus IV desta pessoa, já com o padrão onde nada foi gravado. */
  permissoes: LinhaPermissao[];
};

export type PainelAssessor = {
  google: {
    conectado: boolean;
    email: string | null;
    conectadoEm: string | null;
    calendarId: string;
    calendarNome: string | null;
    lembretePadraoMinutos: number;
  };
  numeros: NumeroAssessor[];
  /**
   * O WhatsApp do assessor, para o botão «abrir conversa». `configurado` falso =
   * não há número na Vercel; `numero` nulo com `configurado` = a Meta não respondeu
   * («não sei», não «não tem» — §3 do CLAUDE.md).
   */
  whatsapp: { configurado: boolean; numero: string | null };
  variaveis: { nome: string; presente: boolean }[];
  urls: { webhook: string; retornoGoogle: string };
  atividade: {
    mensagens24h: number;
    propostasAguardando: number;
    /** Lembretes e resumos que o assessor mandou sozinho nas últimas 24 h. */
    avisos24h: { enviados: number; falharam: number };
    /** Pendências abertas de todas as pessoas, e recados esperando a hora de sair. */
    tarefasAbertas: number;
    recadosAgendados: number;
    proximos: { titulo: string; inicio: string; fim: string; lembrete: string }[];
    ultimoErro: { quando: string; erro: string } | null;
  };
};

function contar(r: { count: number | null; error: { message: string } | null }, onde: string): number {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return r.count ?? 0;
}

export const getPainelAssessor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PainelAssessor> => {
    await assertAdmin(context.supabase, context.userId);
    const sb = context.supabase as any;
    const agora = new Date();

    const desde24h = new Date(agora.getTime() - 24 * 3_600_000).toISOString();
    const [cfg, nums, msgs, pend, prox, erro, prefs, avisos, tarefas, recados, contas, perms] = await Promise.all([
      sb.from("assessor_config")
        .select("google_email, google_secret_id, conectado_em, calendar_id, calendar_nome, lembrete_padrao_minutos")
        .eq("id", true)
        .single(),
      sb.from("assessor_numeros").select("id, telefone, nome, papel, ativo, pode_avisar, pode_externos, avisos_sistema").order("nome"),
      sb.from("assessor_mensagens")
        .select("id", { count: "exact", head: true })
        .gte("criado_em", desde24h),
      sb.from("assessor_pendencias").select("id", { count: "exact", head: true }).eq("estado", "aguardando"),
      sb.from("assessor_compromissos")
        .select("titulo, inicio, fim, lembretes_minutos")
        .is("cancelado_em", null)
        .gte("fim", agora.toISOString())
        .order("inicio")
        .limit(5),
      sb.from("assessor_mensagens")
        .select("criado_em, erro")
        .not("erro", "is", null)
        .order("criado_em", { ascending: false })
        .limit(1),
      sb.from("assessor_preferencias").select(COLUNAS_PREFERENCIAS),
      sb.from("assessor_avisos").select("resultado").gte("criado_em", desde24h),
      sb.from("assessor_tarefas").select("id", { count: "exact", head: true }).eq("estado", "aberta"),
      sb.from("assessor_recados").select("id", { count: "exact", head: true }).eq("estado", "agendado"),
      // Só as colunas que o admin pode ler — o ponteiro do segredo fica de fora (0066).
      sb.from("assessor_google_contas").select("telefone, email").is("desconectado_em", null),
      sb.from("assessor_permissoes").select("telefone, chave, modo"),
    ]);
    for (const [r, onde] of [
      [cfg, "configuração"],
      [nums, "números"],
      [prox, "compromissos"],
      [erro, "erros"],
      [prefs, "preferências"],
      [avisos, "avisos"],
      [contas, "agendas próprias"],
      [perms, "permissões"],
    ] as const) {
      if (r.error) throw new Error(`${onde}: ${r.error.message}`);
    }

    const origem = origemDaRequisicao(getRequest());
    const phoneNumberId = process.env.META_WA_ASSESSOR_PHONE_NUMBER_ID?.trim() || null;
    let numeroWhatsApp: string | null = null;
    if (phoneNumberId) {
      const { getWhatsAppDisplayNumber } = await import("@/lib/messaging/whatsapp.server");
      numeroWhatsApp = await getWhatsAppDisplayNumber({ phoneNumberId });
    }
    return {
      google: {
        conectado: cfg.data.google_secret_id != null,
        email: cfg.data.google_email ?? null,
        conectadoEm: cfg.data.conectado_em ?? null,
        calendarId: cfg.data.calendar_id,
        calendarNome: cfg.data.calendar_nome ?? null,
        lembretePadraoMinutos: cfg.data.lembrete_padrao_minutos,
      },
      numeros: (nums.data ?? []).map((n: any) => {
        const l = (prefs.data ?? []).find((x: any) => x.telefone === n.telefone) ?? null;
        const propria = (contas.data ?? []).find((g: any) => g.telefone === n.telefone)?.email ?? null;
        return {
          id: n.id,
          telefone: n.telefone,
          nome: n.nome,
          papel: n.papel,
          ativo: n.ativo,
          podeAvisar: n.papel === "dono" || n.pode_avisar === true,
          podeExternos: n.papel === "dono" || n.pode_externos === true,
          avisosSistema: n.avisos_sistema !== false,
          agendaPropria: propria,
          // Com a agenda própria, a pessoa vê a agenda inteira — a configuração dela é a de quem vê tudo.
          configuracao: resumoCurto(preferenciasDe(l), propria ? "dono" : n.papel),
          permissoes: linhasPermissoes(permissoesDe((perms.data ?? []).filter((x: any) => x.telefone === n.telefone))),
        };
      }),
      whatsapp: { configurado: phoneNumberId != null, numero: numeroWhatsApp },
      variaveis: VARIAVEIS.map((nome) => ({ nome, presente: !!process.env[nome]?.trim() })),
      urls: { webhook: `${origem}${CAMINHO_WEBHOOK}`, retornoGoogle: `${origem}${CAMINHO_RETORNO_GOOGLE}` },
      atividade: {
        mensagens24h: contar(msgs, "mensagens"),
        propostasAguardando: contar(pend, "propostas"),
        tarefasAbertas: contar(tarefas, "pendências"),
        recadosAgendados: contar(recados, "recados"),
        avisos24h: {
          enviados: (avisos.data ?? []).filter((a: any) => a.resultado === "enviado").length,
          falharam: (avisos.data ?? []).filter((a: any) => a.resultado === "falhou").length,
        },
        proximos: (prox.data ?? []).map((c: any) => ({
          titulo: c.titulo,
          inicio: c.inicio,
          fim: c.fim,
          lembrete: c.lembretes_minutos == null ? "lembrete pela regra de quem marcou" : `lembrete ${descreverLembretes(c.lembretes_minutos)}`,
        })),
        ultimoErro: erro.data?.[0] ? { quando: erro.data[0].criado_em, erro: erro.data[0].erro } : null,
      },
    };
  });

/** Papel do painel: «Master» = dono sem os avisos do sistema (07/12). */
const PAPEL_PAINEL = z.enum(["dono", "master", "equipe"]);
const colunasDoPapel = (p: z.infer<typeof PAPEL_PAINEL>) =>
  p === "equipe" ? { papel: "equipe", avisos_sistema: true } : { papel: "dono", avisos_sistema: p === "dono" };

export const salvarNumeroAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        telefone: z.string().transform((t) => t.replace(/\D+/g, "")).pipe(z.string().regex(/^[0-9]{10,15}$/, "Telefone com DDI e DDD, só números (ex.: 5511999998888).")),
        nome: z.string().trim().min(1, "Informe o nome.").max(80),
        papel: PAPEL_PAINEL,
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any)
      .from("assessor_numeros")
      .upsert(
        { telefone: data.telefone, nome: data.nome, ...colunasDoPapel(data.papel), ativo: true, criado_por: context.userId },
        { onConflict: "telefone" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** A chave «pode mandar recados e convites» de um número. O dono sempre pode — a chave não vale para ele. */
export const alternarAvisoAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), podeAvisar: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any)
      .from("assessor_numeros")
      .update({ pode_avisar: data.podeAvisar })
      .eq("id", data.id)
      .eq("papel", "equipe");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * A chave «contatos e reuniões com quem é de fora» de um número: guardar
 * cartões de contato, juntá-los ao cadastro do M4 e marcar reunião com quem é
 * de fora. O dono sempre pode — a chave não vale para ele.
 */
export const alternarExternosAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), podeExternos: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any)
      .from("assessor_numeros")
      .update({ pode_externos: data.podeExternos })
      .eq("id", data.id)
      .eq("papel", "equipe");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Alguém precisa continuar recebendo os avisos do sistema: um Dono ativo, fora o número mexido. */
async function sobraDonoComAvisos(sb: any, menosId: string) {
  const { data, error } = await sb
    .from("assessor_numeros")
    .select("id")
    .eq("papel", "dono")
    .eq("ativo", true)
    .eq("avisos_sistema", true)
    .neq("id", menosId)
    .limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** Troca o papel de um número: Dono, Master ou Equipe. */
export const mudarPapelAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), papel: PAPEL_PAINEL }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const sb = context.supabase as any;
    if (data.papel !== "dono" && !(await sobraDonoComAvisos(sb, data.id))) {
      throw new Error("Precisa ficar ao menos um Dono (com os avisos do sistema). Torne outra pessoa Dono antes.");
    }
    const { error } = await sb.from("assessor_numeros").update(colunasDoPapel(data.papel)).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Exclui um número da lista do Matheus IV (a pessoa deixa de conversar com ele).
 * Só a linha da lista: conversas, pendências e agenda conectada ficam guardadas.
 */
export const excluirNumeroAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!(await sobraDonoComAvisos(context.supabase as any, data.id))) {
      throw new Error("Não dá para excluir o único Dono. Torne outra pessoa Dono antes.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("assessor_numeros").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Uma permissão do Matheus IV de um número. Voltar ao padrão apaga a linha
 * (sem linha, vale o padrão do código); o código confere se a ação aceita o modo.
 */
export const salvarPermissaoAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        telefone: z.string().regex(/^[0-9]{10,15}$/),
        chave: z.string().refine(ehChave, "permissão desconhecida"),
        modo: z.string().refine(ehModo, "modo desconhecido"),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const chave = data.chave as keyof typeof PERMISSOES;
    const modo = data.modo as "permitir" | "perguntar" | "nunca";
    if (!modoAceito(chave, modo)) throw new Error(`«${PERMISSOES[chave].rotulo}» não aceita esse modo.`);
    const sb = context.supabase as any;
    const r =
      modo === PERMISSOES[chave].padrao
        ? await sb.from("assessor_permissoes").delete().eq("telefone", data.telefone).eq("chave", chave)
        : await sb.from("assessor_permissoes").upsert(
            { telefone: data.telefone, chave, modo, atualizado_em: new Date().toISOString(), atualizado_por: context.userId },
            { onConflict: "telefone,chave" },
          );
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });

/**
 * O admin desliga a agenda PRÓPRIA de uma pessoa (quem saiu, número trocado):
 * o mesmo caminho do «desconectar minha agenda» — revoga no Google e marca.
 * A pessoa pode conectar de novo pelo WhatsApp, se continuar na lista.
 */
export const desconectarAgendaDaPessoa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ telefone: z.string().regex(/^[0-9]{10,15}$/) }).parse(i))
  .handler(async ({ data, context }): Promise<{ desligou: boolean }> => {
    await assertAdmin(context.supabase, context.userId);
    const { desconectarAgendaPropria } = await import("./deps.server");
    const desligou = await desconectarAgendaPropria(data.telefone);
    // Quem desligou fica no log da função; o telefone, não.
    console.info("[assessor] admin desconectou uma agenda própria", { por: context.userId, desligou });
    return { desligou };
  });

export const alternarNumeroAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any)
      .from("assessor_numeros")
      .update({ ativo: data.ativo })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Começa a conexão com o Google: grava o HASH do state e devolve a URL de consentimento. */
export const iniciarConexaoGoogle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ url: string }> => {
    await assertAdmin(context.supabase, context.userId);
    const { randomBytes, createHash } = await import("crypto");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { urlDeConsentimento } = await import("./google.server");

    const state = randomBytes(32).toString("base64url");
    const { error } = await (supabaseAdmin as any).from("assessor_oauth_estados").insert({
      estado_hash: createHash("sha256").update(state).digest("hex"),
      user_id: context.userId,
      expira_em: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
    if (error) throw new Error(error.message);
    const origem = origemDaRequisicao(getRequest());
    return { url: urlDeConsentimento(`${origem}${CAMINHO_RETORNO_GOOGLE}`, state) };
  });

export const listarAgendasGoogle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { listarAgendas } = await import("./google.server");
    return listarAgendas();
  });

export const salvarAgendaAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        calendarId: z.string().trim().min(1),
        calendarNome: z.string().trim().max(200).nullable(),
        lembretePadraoMinutos: z.number().int().min(5).max(10_080),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any)
      .from("assessor_config")
      .update({
        calendar_id: data.calendarId,
        calendar_nome: data.calendarNome,
        lembrete_padrao_minutos: data.lembretePadraoMinutos,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", true);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ── Modelos na Meta ────────────────────────────────────────────────────────

export type LinhaModeloMeta = {
  nome: string;
  descricao: string;
  estado: import("./modelos").EstadoModelo;
  /** O motivo da recusa, quando a Meta dá. */
  motivo: string | null;
  /** UTILITY, MARKETING… como a Meta classificou (pode ter mudado o que pedimos). */
  categoria: string | null;
  /** No `_v2` (Utilidade, 06/12): o antigo que ele substitui. */
  substitui: string | null;
  /** No antigo: o `_v2` que o substitui. */
  substituidoPor: string | null;
  /** No antigo: onde ele continua em uso depois da troca. */
  aindaUsadoEm: string | null;
};

export type PainelModelosMeta =
  | { wabaId: null }
  | { wabaId: string; erro: string; modelos: null }
  | { wabaId: string; erro: null; modelos: LinhaModeloMeta[] };

async function lerWaba(supabase: any): Promise<string | null> {
  const { data, error } = await supabase.from("assessor_config").select("waba_id").eq("id", true).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.waba_id ?? null;
}

/** Os 14 modelos da lista oficial e o estado de cada um na Meta. */
export const getModelosMeta = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PainelModelosMeta> => {
    await assertAdmin(context.supabase, context.userId);
    const wabaId = await lerWaba(context.supabase);
    if (!wabaId) return { wabaId: null };
    const { MODELOS_META, estadoDoModelo } = await import("./modelos");
    const { listarModelosNaMeta } = await import("./modelos.server");
    try {
      const naMeta = await listarModelosNaMeta(wabaId);
      return {
        wabaId,
        erro: null,
        modelos: MODELOS_META.map((m) => {
          const x = naMeta.get(m.nome);
          return {
            nome: m.nome,
            descricao: m.descricao,
            estado: estadoDoModelo(x?.status),
            motivo: x?.motivo ?? null,
            categoria: x?.categoria ?? null,
            substitui: m.substitui ?? null,
            substituidoPor: m.substituidoPor ?? null,
            aindaUsadoEm: m.aindaUsadoEm ?? null,
          };
        }),
      };
    } catch (e) {
      // «Não sei» ≠ «não cadastrado»: com a Meta fora, a lista não finge estado.
      return { wabaId, erro: e instanceof Error ? e.message : String(e), modelos: null };
    }
  });

export const salvarWabaAssessor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ wabaId: z.string().trim().regex(/^\d{8,25}$/, "Só números (8 a 25 dígitos).") }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any)
      .from("assessor_config")
      .update({ waba_id: data.wabaId, atualizado_em: new Date().toISOString() })
      .eq("id", true);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Manda para aprovação os modelos da lista oficial que ainda não existem na conta. */
export const enviarModelosMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const wabaId = await lerWaba(context.supabase);
    if (!wabaId) throw new Error("Salve o ID da conta do WhatsApp Business primeiro.");
    const { enviarModelosQueFaltam } = await import("./modelos.server");
    return enviarModelosQueFaltam(wabaId);
  });

// ── Atalhos do WhatsApp (quebra-gelos + comandos) ─────────────────────────

export type EstadoAtalhos = { erro: string | null; emDia: boolean | null };

/** Se os atalhos na Meta batem com a lista do código. */
export const getAtalhosWhats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EstadoAtalhos> => {
    await assertAdmin(context.supabase, context.userId);
    const { corpoDosAtalhos } = await import("./atalhos");
    const { lerAtalhos } = await import("./modelos.server");
    try {
      const a = await lerAtalhos();
      const esperado = corpoDosAtalhos();
      const emDia =
        JSON.stringify(a.prompts) === JSON.stringify(esperado.prompts) &&
        JSON.stringify([...a.commands].sort()) === JSON.stringify(esperado.commands.map((c) => c.command_name).sort());
      return { erro: null, emDia };
    } catch (e) {
      return { erro: e instanceof Error ? e.message : String(e), emDia: null };
    }
  });

export const aplicarAtalhosWhats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { aplicarAtalhos } = await import("./modelos.server");
    await aplicarAtalhos();
    return { ok: true };
  });

// ── Gasto da IA ────────────────────────────────────────────────────────────

export type GastoIaPeriodo = { custoUsd: number; respostas: number; chamadas: number };
export type GastoIa = {
  /** `false` = a tabela 0167 ainda não existe (migration não aplicada). */
  disponivel: boolean;
  hoje: GastoIaPeriodo;
  dias7: GastoIaPeriodo;
  dias30: GastoIaPeriodo;
  porPessoa: { nome: string; custoUsd: number; respostas: number }[];
  desde: string | null;
};

/** O gasto da IA nos últimos 30 dias (tokens × tabela do modelo, gravado a cada chamada). */
export const getGastoIa = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GastoIa> => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const agora = Date.now();
    const vazio = (): GastoIaPeriodo => ({ custoUsd: 0, respostas: 0, chamadas: 0 });
    const out: GastoIa = { disponivel: true, hoje: vazio(), dias7: vazio(), dias30: vazio(), porPessoa: [], desde: null };
    const desde30 = new Date(agora - 30 * 86_400_000).toISOString();
    const linhas: any[] = [];
    for (let de = 0; de < 50_000; de += 1000) {
      const { data, error } = await sb
        .from("assessor_uso_ia")
        .select("telefone, rodada, custo_usd, criado_em")
        .gte("criado_em", desde30)
        .order("id")
        .range(de, de + 999);
      if (error) {
        if (/assessor_uso_ia/.test(error.message)) return { ...out, disponivel: false };
        throw new Error(error.message);
      }
      linhas.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    const { data: nums } = await sb.from("assessor_numeros").select("telefone, nome");
    const nomes = new Map<string, string>((nums ?? []).map((n: any) => [n.telefone, n.nome]));
    // «Hoje» no horário de São Paulo (UTC−3, sem horário de verão).
    const hojeSp = new Date(agora - 3 * 3_600_000).toISOString().slice(0, 10);
    const pessoas = new Map<string, { nome: string; custoUsd: number; respostas: number }>();
    for (const l of linhas) {
      const t = new Date(l.criado_em).getTime();
      const custo = Number(l.custo_usd ?? 0);
      const resposta = l.rodada === 0 ? 1 : 0;
      const somar = (p: GastoIaPeriodo) => {
        p.custoUsd += custo;
        p.chamadas += 1;
        p.respostas += resposta;
      };
      somar(out.dias30);
      if (agora - t <= 7 * 86_400_000) somar(out.dias7);
      if (new Date(t - 3 * 3_600_000).toISOString().slice(0, 10) === hojeSp) somar(out.hoje);
      const chave = l.telefone ?? "—";
      const p = pessoas.get(chave) ?? { nome: nomes.get(chave) ?? chave, custoUsd: 0, respostas: 0 };
      p.custoUsd += custo;
      p.respostas += resposta;
      pessoas.set(chave, p);
      if (!out.desde || l.criado_em < out.desde) out.desde = l.criado_em;
    }
    out.porPessoa = [...pessoas.values()].sort((a, b) => b.custoUsd - a.custoUsd);
    return out;
  });
