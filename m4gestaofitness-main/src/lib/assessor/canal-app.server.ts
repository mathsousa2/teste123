// O servidor do app do Matheus IV: login → pessoa da lista → o mesmo núcleo do
// WhatsApp, com a saída capturada em vez de enviada. Só o service_role, e só
// depois de conferir o token da pessoa.

import { randomUUID } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  canalDoWamid,
  juntarResumos,
  preferenciasDoApp,
  PREFIXO_APP,
  tarefaParaApp,
  telefoneDoCadastro,
  TIPOS_RESUMO,
  gastosParaApp,
  type EstadoApp,
  type GastosApp,
  type PreferenciasApp,
  type RespostaApp,
} from "./canal-app";
import { proximaDepoisDeHoje } from "./tarefas";
import { mesValido, nomeMes } from "./despesas";
import { gerarRelatorioGastos, mesesComGastos, portasGastos, resumosDoMes } from "./despesas.server";
import { localDeInstante } from "./tempo";
import { clienteParaLigar, criarDepsAssessor, emailDoCadastro, googleDaPessoa, linkDoConector } from "./deps.server";
import { clienteDoEmail, ehClienteGoogle, ehConectorGoogle } from "./google-conectores";
import { clientePronto } from "./google.server";
import { ehConector } from "./iphone";
import {
  conexoesIphone,
  desconectarIphone,
  escritasAguardando,
  marcarEscritaIphone,
  sincronizarIphone,
} from "./iphone.server";
import type { ListaWhats } from "./chamadas";
import { variantesTelefone, type MensagemRecebida } from "./meta";
import { botoesDaPendencia, processarMensagem, type Envio } from "./nucleo";
import { ehChave, ehModo, linhasPermissoes, modoAceito, PERMISSOES, permissoesDe } from "./permissoes";

const db = () => supabaseAdmin as any;

export class ErroApp extends Error {
  constructor(
    readonly status: number,
    readonly codigo: "sem_login" | "login_invalido" | "nao_aprovado" | "sem_telefone" | "fora_da_lista" | "entrada_invalida",
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export type PessoaApp = { telefone: string; nome: string; papel: "dono" | "equipe" };

/** O token do M4 → a pessoa na lista ativa do Matheus IV. Cada recusa diz o porquê. */
export async function autenticar(request: Request): Promise<PessoaApp> {
  const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) throw new ErroApp(401, "sem_login", "Entre com a sua conta do M4.");
  const { data: u, error } = await db().auth.getUser(token);
  if (error || !u?.user) throw new ErroApp(401, "login_invalido", "Sua sessão venceu. Entre de novo.");
  return pessoaDoUsuario(u.user.id);
}

/** A pessoa do Matheus IV de um usuário do M4 (perfil aprovado → celular do cadastro → lista). App e site (08/12). */
export async function pessoaDoUsuario(userId: string): Promise<PessoaApp> {
  const { data: perfil, error: e2 } = await db()
    .from("profiles")
    .select("phone, status, archived_at")
    .eq("id", userId)
    .maybeSingle();
  if (e2) throw new Error(`ler perfil: ${e2.message}`);
  if (!perfil || perfil.status !== "approved" || perfil.archived_at) {
    throw new ErroApp(403, "nao_aprovado", "Sua conta do M4 ainda não foi aprovada.");
  }
  const tel = telefoneDoCadastro(perfil.phone);
  if (!tel) throw new ErroApp(403, "sem_telefone", "Falta o seu celular no cadastro do M4 (Conta → Perfil).");
  const { data: nums, error: e3 } = await db()
    .from("assessor_numeros")
    .select("telefone, nome, papel")
    .in("telefone", variantesTelefone(tel))
    .eq("ativo", true)
    .limit(1);
  if (e3) throw new Error(`ler lista do assessor: ${e3.message}`);
  const n = nums?.[0];
  if (!n) throw new ErroApp(403, "fora_da_lista", "Seu número não está liberado para o Matheus IV. Peça a quem administra o M4.");
  return { telefone: n.telefone, nome: n.nome, papel: n.papel };
}

/** Uma mensagem (ou um toque de botão) pelo app: o núcleo de sempre, a resposta volta aqui. */
export async function conversarPeloApp(
  p: PessoaApp,
  entrada: { texto?: string | null; botaoId?: string | null; titulo?: string | null },
  origem: string,
): Promise<RespostaApp> {
  const texto = (entrada.botaoId ? entrada.titulo : entrada.texto)?.trim().slice(0, 4000) ?? "";
  if (!texto) throw new ErroApp(400, "entrada_invalida", "Mensagem vazia.");
  let saida: RespostaApp | null = null;
  const capturar = (t: string, botoes: RespostaApp["botoes"]): Envio => {
    // Mais de uma saída numa mensagem (raro): a conversa mostra a última.
    saida = { texto: t, botoes };
    return { ok: true, wamid: `${PREFIXO_APP}out.${randomUUID()}` };
  };
  const base = criarDepsAssessor(origem);
  const deps = {
    ...base,
    // Só a resposta a QUEM ESTÁ NO APP é capturada; recado e convite a outras pessoas seguem pelo WhatsApp.
    enviar: async (para: string, t: string) => (para === p.telefone ? capturar(t, null) : base.enviar(para, t)),
    enviarBotoes: async (para: string, corpo: string, botoes: { id: string; titulo: string }[]) =>
      para === p.telefone ? capturar(corpo, botoes) : base.enviarBotoes(para, corpo, botoes),
    // No app não há pino do mapa: a rota já vai no texto.
    enviarLocal: async (para: string, endereco: string, nome: string): Promise<Envio> =>
      para === p.telefone ? { ok: false, erro: "app sem pino" } : base.enviarLocal!(para, endereco, nome),
    // No app não há reação: sai o texto de confirmação.
    reagir: async (para: string, wamid: string, emoji: string): Promise<Envio> =>
      para === p.telefone ? { ok: false, erro: "app sem reação" } : base.reagir(para, wamid, emoji),
    // O «Para quando?»: no app, as linhas da lista viram botões (o app desenha quantos vierem).
    // No app, o relatório não vem como anexo: fica em Resumos › Despesas, pronto para baixar.
    enviarRelatorioGastos: async (para: string, telefone: string, nome: string, mes: string): Promise<Envio> => {
      if (para !== p.telefone) return base.enviarRelatorioGastos!(para, telefone, nome, mes);
      const antes: RespostaApp | null = saida;
      const nota = `O relatório de ${nomeMes(mes)} está em Resumos › Despesas: toque em «Baixar».`;
      return capturar(antes ? `${(antes as RespostaApp).texto}\n\n${nota}` : nota, antes ? (antes as RespostaApp).botoes : null);
    },
    enviarLista: async (para: string, corpo: string, lista: ListaWhats) =>
      para === p.telefone
        ? capturar(corpo, lista.secoes.flatMap((s) => s.linhas.map((l) => ({ id: l.id, titulo: l.titulo }))))
        : base.enviarLista(para, corpo, lista),
  };
  const m: MensagemRecebida = {
    wamid: `${PREFIXO_APP}${randomUUID()}`,
    de: p.telefone,
    tipo: entrada.botaoId ? "interactive" : "text",
    texto,
    midia: null,
    instante: new Date(),
    botaoId: entrada.botaoId ?? null,
  };
  await processarMensagem(m, deps);
  return saida ?? { texto: "", botoes: null };
}

/** Tudo o que o app mostra: a conversa (WhatsApp e app juntos), o cartão aberto, os pedidos e as permissões. */
export async function estadoDoApp(p: PessoaApp, origem: string): Promise<EstadoApp> {
  const deps = criarDepsAssessor(origem);
  const agora = new Date();
  const mes = localDeInstante(agora).slice(0, 7);
  const [msgs, peds, perms, pend, propria, cfg, tarefas, prefs, avisos, doMes, meses, google] = await Promise.all([
    db()
      .from("assessor_mensagens")
      .select("id, wamid, direcao, texto, estado, criado_em")
      .eq("telefone", p.telefone)
      .not("texto", "is", null)
      .order("criado_em", { ascending: false })
      .limit(60),
    db()
      .from("assessor_pendencias")
      .select("id, acao, resumo, estado, criado_em, resolvida_em")
      .eq("telefone", p.telefone)
      .order("criado_em", { ascending: false })
      .limit(40),
    db().from("assessor_permissoes").select("chave, modo").eq("telefone", p.telefone),
    deps.pendenciaAguardando(p.telefone, agora),
    deps.contaGoogle(p.telefone),
    deps.config(),
    deps.listarTarefas(p.telefone),
    deps.preferencias(p.telefone),
    db()
      .from("assessor_avisos")
      .select("id, tipo, criado_em, completo")
      .eq("telefone", p.telefone)
      .in("tipo", TIPOS_RESUMO)
      .eq("resultado", "enviado")
      .order("criado_em", { ascending: false })
      .limit(20),
    resumosDoMes(p.telefone, mes),
    mesesComGastos(p.telefone),
    googleDaPessoa(p.telefone),
  ]);
  // Sem conta ligada: o login que o app sugere sai do e-mail do cadastro (falhou = o da M4).
  const sugerido = google ? google.tipo : clienteDoEmail(await emailDoCadastro(p.telefone).catch(() => null));
  for (const [r, onde] of [
    [msgs, "mensagens"],
    [peds, "pedidos"],
    [perms, "permissões"],
    [avisos, "resumos"],
  ] as const) {
    if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  }
  // O texto de cada resumo é a saída gravada logo depois do aviso (até 5 min).
  const listaAvisos = (avisos.data as any[]) ?? [];
  let saidas: { texto: string; criado_em: string }[] = [];
  if (listaAvisos.length) {
    const desde = listaAvisos[listaAvisos.length - 1].criado_em;
    const r = await db()
      .from("assessor_mensagens")
      .select("texto, criado_em")
      .eq("telefone", p.telefone)
      .eq("direcao", "saida")
      .eq("estado", "enviada")
      .not("texto", "is", null)
      .gte("criado_em", new Date(Date.parse(desde) - 1000).toISOString())
      .order("criado_em", { ascending: false })
      .limit(400);
    if (r.error) throw new Error(`texto dos resumos: ${r.error.message}`);
    saidas = r.data as any[];
  }
  const preferencias: PreferenciasApp = { ...prefs, lembretePadraoMinutos: cfg.lembretePadraoMinutos };
  // O iPhone não derruba o resto: sem as tabelas (migration ainda não aplicada) ou com
  // falha, vai `null` — «não sei» — e o app não grava nada nem mostra como desconectado.
  const iphone = await Promise.all([conexoesIphone(p.telefone), escritasAguardando(p.telefone)])
    .then(([conexoes, escritas]) => ({ conexoes, escritas }))
    .catch((e) => {
      console.error("[assessor-app] iphone", { erro: e instanceof Error ? e.message : String(e) });
      return null;
    });
  const gravadas = permissoesDe(perms.data);
  return {
    pessoa: { nome: p.nome, papel: p.papel },
    mensagens: (msgs.data as any[])
      .filter((l) => l.direcao === "entrada" || l.estado === "enviada")
      .reverse()
      .map((l) => ({ id: l.id, direcao: l.direcao, texto: l.texto, em: l.criado_em, canal: canalDoWamid(l.wamid) })),
    pendente: pend ? { id: pend.id, resumo: pend.resumo, botoes: botoesDaPendencia(pend, gravadas) } : null,
    pedidos: (peds.data as any[]).map((l) => ({
      id: l.id,
      acao: l.acao,
      resumo: l.resumo,
      estado: l.estado,
      em: l.criado_em,
      resolvidoEm: l.resolvida_em ?? null,
    })),
    permissoes: linhasPermissoes(gravadas),
    conectores: {
      agendaPropria: propria?.email ?? null,
      agendaM4: cfg.googleConectado,
      google: google ? { email: google.email ?? "", tipo: google.tipo, ligados: google.ligados } : null,
      googlePublicoPronto: clientePronto("publico"),
      // Liga quando o Google aprovar a verificação do cliente PÚBLICO (variável na Vercel; até lá, o app avisa).
      googleVerificado: process.env.GOOGLE_OAUTH_VERIFICADO === "1",
      googleSugerido: google ? google.tipo : sugerido,
      googlePronto: googlePronto(),
      iaPronta: !!process.env.ANTHROPIC_API_KEY?.trim(),
    },
    tarefas: tarefas.map(tarefaParaApp),
    preferencias,
    resumos: juntarResumos(listaAvisos, saidas),
    gastos: gastosParaApp(mes, doMes.despesas, meses, doMes.anterior?.totalCentavos ?? null, doMes),
    iphone,
  };
}

// ── iPhone: o app lê no aparelho e manda; o M4 nunca fala com o iCloud ──

/** O app manda um conector inteiro (troca o espelho). Freio: 1 por minuto por conector. */
export async function sincronizarIphonePeloApp(p: PessoaApp, corpo: any) {
  if (!ehConector(corpo?.conector)) throw new ErroApp(400, "entrada_invalida", "Conector inválido.");
  const r = await sincronizarIphone(p.telefone, corpo.conector, corpo.itens, corpo.calendarios);
  if (!r.ok) throw new ErroApp(400, "entrada_invalida", r.erro);
  return r;
}

/** Desconectar: o app só chama depois do «sim» da pessoa. Apaga o que tinha sido mandado. */
export async function desconectarIphonePeloApp(p: PessoaApp, corpo: any) {
  if (!ehConector(corpo?.conector)) throw new ErroApp(400, "entrada_invalida", "Conector inválido.");
  if (corpo?.confirmado !== true) throw new ErroApp(400, "entrada_invalida", "Falta a confirmação da pessoa.");
  return { ok: true, ...(await desconectarIphone(p.telefone, corpo.conector)) };
}

/** O app conta se gravou (ou não) o que estava na fila. */
export async function escritaIphonePeloApp(p: PessoaApp, corpo: any) {
  if (typeof corpo?.id !== "string") throw new ErroApp(400, "entrada_invalida", "Escrita inválida.");
  const mudou = await marcarEscritaIphone(p.telefone, corpo.id, corpo.ok === true, typeof corpo.erro === "string" ? corpo.erro : null);
  return { ok: true, mudou };
}

/**
 * «Feito» numa pendência pela aba Metas — a mesma regra do botão do WhatsApp:
 * a recorrente pula para a próxima vez; a outra sai da lista. Só a da própria pessoa.
 */
export async function concluirTarefaPeloApp(p: PessoaApp, id: unknown, origem: string): Promise<{ texto: string }> {
  const deps = criarDepsAssessor(origem);
  const t = typeof id === "string" ? await deps.buscarTarefa(id) : null;
  if (!t || t.telefone !== p.telefone) throw new ErroApp(404, "entrada_invalida", "Essa pendência já foi fechada.");
  if (t.recorrencia) {
    const hoje = localDeInstante(new Date()).slice(0, 10);
    const proxima = proximaDepoisDeHoje(t, hoje);
    await deps.atualizarTarefa(t.id, { data: proxima });
    return { texto: "Feito por hoje. Volta na próxima vez." };
  }
  await deps.atualizarTarefa(t.id, { estado: "feita" });
  return { texto: "Feito. Saiu da sua lista." };
}

/** Resumos e lembretes, mudados pela própria pessoa (Quando eu falo / Ideias). */
export async function salvarPreferenciasPeloApp(p: PessoaApp, corpo: unknown, origem: string): Promise<{ ok: true }> {
  const parcial = preferenciasDoApp(corpo);
  if (!parcial) throw new ErroApp(400, "entrada_invalida", "Preferência inválida.");
  // «Agenda inteira» só vale para o dono (lembra também o que foi criado direto no Google).
  if ("lembrarAgendaToda" in parcial && p.papel !== "dono") delete parcial.lembrarAgendaToda;
  await criarDepsAssessor(origem).salvarPreferencias(p.telefone, parcial);
  return { ok: true };
}

function googlePronto(): boolean {
  return !!process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() && !!process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
}

/**
 * «Conectar» do Google Agenda no app: o mesmo link de consentimento do
 * «conectar minha agenda» (state de uso único, 10 min); o app abre dentro dele.
 */
export async function conectarAgendaPeloApp(p: PessoaApp, origem: string): Promise<{ url: string }> {
  if (!googlePronto()) {
    throw new ErroApp(503, "entrada_invalida", "A conexão com o Google ainda não foi configurada no M4. Avise quem administra.");
  }
  return { url: await criarDepsAssessor(origem).conectarAgenda(p.telefone) };
}

/**
 * «Conectar» de um conector do Google no app (Contatos, Tarefas, Gmail, Drive,
 * Planilhas, ou o degrau de escrita): o link pede só os escopos dele.
 */
export async function conectarGooglePeloApp(
  p: PessoaApp,
  conector: unknown,
  tipo: unknown,
  origem: string,
): Promise<{ url: string }> {
  if (!ehConectorGoogle(conector)) throw new ErroApp(400, "entrada_invalida", "Conector desconhecido.");
  const cliente = await clienteParaLigar(p.telefone, ehClienteGoogle(tipo) ? tipo : null);
  if (!clientePronto(cliente)) {
    throw new ErroApp(
      503,
      "entrada_invalida",
      cliente === "publico"
        ? "Conectar conta Google de fora da M4 chega em breve. Por enquanto, use a sua conta @m4gestaofitness.com.br."
        : "A conexão com o Google ainda não foi configurada no M4. Avise quem administra.",
    );
  }
  return { url: await linkDoConector(p.telefone, conector, cliente, origem) };
}

/** Desliga a conta Google inteira (todos os conectores dela): o Google não revoga um escopo só. */
export async function desconectarGooglePeloApp(p: PessoaApp, origem: string): Promise<{ desligou: boolean }> {
  return { desligou: await criarDepsAssessor(origem).desconectarAgenda(p.telefone) };
}

export async function desconectarAgendaPeloApp(p: PessoaApp, origem: string): Promise<{ desligou: boolean }> {
  return { desligou: await criarDepsAssessor(origem).desconectarAgenda(p.telefone) };
}

/** A própria pessoa muda uma permissão dela. Voltar ao padrão apaga a linha. */
export async function salvarPermissaoPeloApp(p: PessoaApp, chave: unknown, modo: unknown): Promise<void> {
  if (!ehChave(chave) || !ehModo(modo) || !modoAceito(chave, modo)) {
    throw new ErroApp(400, "entrada_invalida", "Essa permissão não aceita esse modo.");
  }
  const r =
    modo === PERMISSOES[chave].padrao
      ? await db().from("assessor_permissoes").delete().eq("telefone", p.telefone).eq("chave", chave)
      : await db()
          .from("assessor_permissoes")
          .upsert(
            { telefone: p.telefone, chave, modo, atualizado_em: new Date().toISOString(), atualizado_por: `app:${p.telefone}` },
            { onConflict: "telefone,chave" },
          );
  if (r.error) throw new Error(`gravar permissão: ${r.error.message}`);
}

/**
 * «Apagar» num gasto pela tela de Gastos: o mesmo «tirar da conta» do WhatsApp (a linha fica, marcada). Só o da própria pessoa.
 * Compra parcelada: `parcelas` = "todas" (padrão) ou "futuras" (só as que vencem depois de hoje).
 */
export async function apagarGastoPeloApp(p: PessoaApp, id: unknown, parcelas?: unknown): Promise<{ texto: string }> {
  const g = portasGastos(p.telefone);
  const d = typeof id === "string" ? await g.buscar(id) : null;
  if (!d) throw new ErroApp(404, "entrada_invalida", "Esse gasto já saiu da conta.");
  if (!d.parcela) {
    await g.apagar(d.id);
    return { texto: "Tirei da conta." };
  }
  const hoje = localDeInstante(new Date()).slice(0, 10);
  const grupo = await g.grupo(d.parcela.grupo);
  const alvo = parcelas === "futuras" ? grupo.filter((x) => x.data > hoje) : grupo;
  if (!alvo.length) return { texto: "Não há parcelas futuras para tirar." };
  for (const x of alvo) await g.apagar(x.id);
  return { texto: parcelas === "futuras" ? `Tirei ${alvo.length === 1 ? "a parcela futura" : `as ${alvo.length} parcelas futuras`}.` : `Tirei as ${alvo.length} parcelas.` };
}

/** Outro mês na tela de Despesas (os chips Novembro · Outubro · Setembro). */
export async function gastosDoMesPeloApp(p: PessoaApp, mes: unknown): Promise<GastosApp> {
  if (!mesValido(mes)) throw new ErroApp(400, "entrada_invalida", "Mês inválido.");
  const [r, meses] = await Promise.all([resumosDoMes(p.telefone, mes), mesesComGastos(p.telefone)]);
  return gastosParaApp(mes, r.despesas, meses, r.anterior?.totalCentavos ?? null, r);
}

/** «Baixar»: gera o relatório do mês e devolve links assinados de 1 h (planilha e gráfico). */
export async function relatorioGastosPeloApp(p: PessoaApp, mes: unknown): Promise<{ url: string; imagem: string; nome: string }> {
  if (!mesValido(mes)) throw new ErroApp(400, "entrada_invalida", "Mês inválido.");
  const rel = await gerarRelatorioGastos(p.telefone, p.nome, mes);
  if (!rel) throw new ErroApp(404, "entrada_invalida", `Nenhum gasto anotado em ${nomeMes(mes)}.`);
  return { url: rel.xlsx, imagem: rel.png, nome: rel.nomeArquivo };
}
