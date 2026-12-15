import type { PermissoesGravadas } from "../permissoes";
import { describe, expect, it, vi } from "vitest";
import type { Despesa } from "../despesas";
import {
  comandoDeAgenda,
  mensagemDeConfirmacao,
  ErroAgenda,
  LIMITE_DIARIO,
  processarMensagem,
  TEXTOS,
  textoDeConexao,
  type DepsAssessor,
  type EntradaConversa,
  type RespostaConversa,
} from "../nucleo";
import type { MensagemRecebida } from "../meta";
import { pedidoDaCobranca } from "../tarefas";
import {
  A_CONFIRMAR,
  linkDeConvite,
  mensagemDoLink,
  TEXTO_CONVITE_DE_OUTRO_NUMERO,
  TEXTO_REUNIAO_CANCELADA,
  TEXTO_REUNIAO_PASSOU,
  type Convite,
  type Externo,
} from "../externos";
import { mesmoTelefone } from "../contatos";
import { conectoresLigados } from "../google-conectores";
import { PREFERENCIAS_PADRAO, type CompromissoAssessor, type PessoaM4, type Pendencia, type Preferencias, type Proposta, type Remetente, type Tarefa } from "../tipos";

// quarta, 07/10/2026, 14:00 em São Paulo
const AGORA = new Date("2026-10-07T17:00:00.000Z");
const GUSTAVO: Remetente = { telefone: "5511999990001", nome: "Gustavo", papel: "dono" };
const ERIC: Remetente = { telefone: "5511999990010", nome: "Eric Souza", papel: "equipe" };
const PERFIL_ERIC = "00000000-0000-4000-8000-0000000000e1";
const PERFIL_LEILA = "00000000-0000-4000-8000-0000000000e2";

let seq = 0;
const msg = (texto: string | null, de = GUSTAVO.telefone): MensagemRecebida => ({
  wamid: `wamid.${++seq}`,
  de,
  tipo: texto == null ? "image" : "text",
  texto,
  midia: null,
  instante: AGORA,
});

/** Uma nota de voz; o que ela «diz» é o que o transcritor falso devolver. */
const audio = (de = GUSTAVO.telefone): MensagemRecebida => ({
  wamid: `wamid.${++seq}`,
  de,
  tipo: "audio",
  texto: null,
  midia: { id: `MEDIA.${seq}`, mimeType: "audio/ogg; codecs=opus" },
  instante: AGORA,
});

const PROPOSTA: Proposta = {
  acao: "criar",
  titulo: "Reunião com contador",
  inicio: "2026-10-08T15:00",
  fim: "2026-10-08T16:00",
  local: null,
  descricao: null,
  lembretesMinutos: null,
};

type Conversa = (e: EntradaConversa) => Promise<RespostaConversa>;

/** Um mundo em memória. `conversa` faz o papel do modelo. */
function mundo(
  conversa: Conversa = async () => ({ texto: "Olá!", recusou: false }),
  prefs: Preferencias = { ...PREFERENCIAS_PADRAO },
) {
  const pendencias: (Pendencia & { estado: string })[] = [];
  /** As permissões gravadas da pessoa; `null` = a leitura falhou. */
  const perms: { valor: PermissoesGravadas | null } = { valor: {} };
  const compromissos: CompromissoAssessor[] = [];
  const enviados: { para: string; texto: string; botoes?: string[]; lista?: string[] }[] = [];
  /** Os avisos das rotinas com a versão completa guardada (o «Ver…» da chamada). */
  const avisos: { id: string; telefone: string; tipo: string; chave: string; completo: string | null }[] = [];
  /** As mensagens anteriores da conversa, como o histórico as devolve. */
  const anteriores: { direcao: "entrada" | "saida"; texto: string }[] = [];
  /** A Meta recusa a mensagem com botões. */
  const falhaBotoes = { on: false };
  const entradas: { wamid: string; estado: string; texto: string | null }[] = [];

  const agenda = {
    listarEventos: vi.fn(async () => []),
    criarEvento: vi.fn(async (_cal: string, e: { inicio: string; fim: string; videochamada: boolean }) => ({
      id: "ev-novo",
      link: e.videochamada ? "https://meet.google.com/abc-defg-hij" : null,
      inicio: new Date(`${e.inicio}:00-03:00`),
      fim: new Date(`${e.fim}:00-03:00`),
    })),
    moverEvento: vi.fn(async (_c: string, _id: string, i: string, f: string) => ({ inicio: new Date(`${i}:00-03:00`), fim: new Date(`${f}:00-03:00`) })),
    cancelarEvento: vi.fn(async () => {}),
    renomearEvento: vi.fn(async () => {}),
    buscarEvento: vi.fn(async () => null),
    trocarLocalEvento: vi.fn(async (_c: string, _id: string, _l: string) => {}),
    virarOnline: vi.fn(async (_c: string, _id: string): Promise<string | null> => "https://meet.google.com/novo"),
  };
  const conversar = vi.fn(conversa);
  /** Quem é de fora do M4 e os convites pelo WhatsApp, em memória. */
  const externos: Externo[] = [];
  /** O cadastro do M4, como a conciliação o vê. */
  const m4: PessoaM4[] = [
    { chave: "numero:5511999990001", nome: "Gustavo Medeiros", telefone: GUSTAVO.telefone, email: null },
    { chave: `perfil:${PERFIL_ERIC}`, nome: "Eric Souza", telefone: "5511999990010", email: "eric@m4.test" },
    { chave: `perfil:${PERFIL_LEILA}`, nome: "Leila Prado", telefone: "5511999990011", email: "leila@m4.test" },
  ];
  const convites: Convite[] = [];
  const botoes: { para: string; corpo: string; ids: string[] }[] = [];
  const aoExterno: { para: string; deNome: string; texto: string; livre?: string }[] = [];
  /** Os convites que o Matheus IV escreveu direto a quem é de fora; `falhaConvite.on` = a Meta recusou. */
  const convitesDiretos: { para: string; corpo: string; params: string[]; ids: string[]; modelo?: string }[] = [];
  const falhaConvite = { on: false };
  /** A agenda própria de quem conectou (por telefone) e o Google dessas contas. */
  const contasProprias = new Map<string, { email: string; calendarId: string }>();
  const agendaPropria = {
    listarEventos: vi.fn(async () => []),
    criarEvento: vi.fn(async (_cal: string, e: { inicio: string; fim: string }) => ({
      id: "ev-proprio",
      link: null,
      inicio: new Date(`${e.inicio}:00-03:00`),
      fim: new Date(`${e.fim}:00-03:00`),
    })),
    moverEvento: vi.fn(async (_cal: string, _id: string, inicio: string, fim: string) => ({
      inicio: new Date(`${inicio}:00-03:00`),
      fim: new Date(`${fim}:00-03:00`),
    })),
    cancelarEvento: vi.fn(async () => {}),
    renomearEvento: vi.fn(async () => {}),
    buscarEvento: vi.fn(async () => null),
  };
  let entradas24h = 0;
  const tarefas: Tarefa[] = [];
  const feitas = new Set<string>();
  const falhaRecado = new Set<string>();
  const numeros = [
    { telefone: GUSTAVO.telefone, nome: "Gustavo Medeiros" },
    { telefone: "5511999990010", nome: "Eric Souza" },
    { telefone: "5511999990011", nome: "Leila Prado" },
  ];
  const transcricoes: string[] = [];
  const reacoes: { para: string; wamid: string; emoji: string }[] = [];
  let maisNova = false;
  const transcreverAudio = vi.fn<DepsAssessor["transcreverAudio"]>(async () => ({ ok: true, texto: "" }));

  const deps: DepsAssessor = {
    agora: () => AGORA,
    buscarRemetente: async (de) =>
      de === GUSTAVO.telefone || de === "551199990001" ? GUSTAVO : de === ERIC.telefone ? ERIC : null,
    registrarEntrada: async (m, _tel, estado, guardar) => {
      if (entradas.some((e) => e.wamid === m.wamid)) return false;
      entradas.push({ wamid: m.wamid, estado, texto: guardar ? m.texto : null });
      return true;
    },
    marcarEntrada: async (wamid, estado) => {
      entradas.find((e) => e.wamid === wamid)!.estado = estado;
    },
    contarEntradas24h: async () => entradas24h || entradas.length,
    config: async () => ({ calendarId: "agenda-m4", calendarNome: "M4", lembretePadraoMinutos: 30, googleConectado: true }),
    historico: async () => [...anteriores],
    pendenciaAguardando: async (tel, agora) =>
      pendencias.find((p) => p.telefone === tel && p.estado === "aguardando" && p.expiraEm > agora) ?? null,
    moverPendencia: async (id, de, para) => {
      const p = pendencias.find((x) => x.id === id && x.estado === de);
      if (!p) return false;
      p.estado = para;
      return true;
    },
    registrarProposta: async (telefone, proposta, resumo, expiraEm) => {
      for (const p of pendencias) if (p.telefone === telefone && p.estado === "aguardando") p.estado = "substituida";
      pendencias.push({ id: `00000000-0000-4000-8000-${String(pendencias.length + 1).padStart(12, "0")}`, telefone, proposta, resumo, expiraEm, estado: "aguardando" });
    },
    permissoes: async () => perms.valor,
    salvarPermissao: async (_tel, chave, modo) => {
      perms.valor = { ...(perms.valor ?? {}), [chave]: modo };
    },
    descartarProposta: async (tel) => {
      const p = pendencias.find((x) => x.telefone === tel && x.estado === "aguardando");
      if (p) p.estado = "descartada";
      return !!p;
    },
    listarCompromissos: async (_i: Date, _f: Date, conta: string | null) =>
      compromissos.filter((c) => (c.contaTelefone ?? null) === conta),
    buscarCompromisso: async (id) => compromissos.find((c) => c.id === id) ?? null,
    buscarCompromissoPorEvento: async (id) => compromissos.find((c) => c.googleEventId === id) ?? null,
    gravarCompromisso: vi.fn(async (c) => {
      compromissos.push({ ...c, id: `c${compromissos.length + 1}`, criadoEm: AGORA });
    }),
    preferencias: async () => prefs,
    salvarPreferencias: vi.fn(async (_tel, parcial) => (prefs = { ...prefs, ...parcial })),
    alterarLembreteCompromisso: vi.fn(async () => {}),
    alterarLembreteGoogle: vi.fn(async () => {}),
    contatos: async () => numeros,
    pessoasComEmail: async () => [
      { nome: "Eric Souza", email: "eric@m4.test" },
      { nome: "Leila Prado", email: "leila@m4.test" },
    ],
    anotarTarefa: vi.fn(async (telefone: string, t: Omit<Tarefa, "id" | "telefone">) => {
      const nova = { ...t, id: `t${tarefas.length + 1}`, telefone };
      tarefas.push(nova);
      return nova;
    }),
    listarTarefas: async (tel) => tarefas.filter((t) => t.telefone === tel),
    buscarTarefa: async (id) => tarefas.find((t) => t.id === id) ?? null,
    atualizarTarefa: vi.fn(async (id: string, campos: Record<string, unknown>) => {
      if (campos.estado) feitas.add(id);
      const t = tarefas.find((x) => x.id === id);
      if (t) {
        const { estado: _e, ...resto } = campos;
        Object.assign(t, resto);
      }
    }),
    enviarRecado: vi.fn(async (para: { telefone: string; nome: string }) => ({ ok: !falhaRecado.has(para.nome) })),
    agendarRecado: vi.fn(async () => {}),
    listarRecados: vi.fn(async () => []),
    combinadosAguardando: async (tel) =>
      tarefas
        .filter((t) => t.aguarda?.telefone === tel && !feitas.has(t.id))
        .map((t) => ({ id: t.id, pedido: pedidoDaCobranca(t), data: t.data, deTelefone: t.telefone, deNome: "Gustavo Medeiros" })),
    cancelarRecado: vi.fn(async () => true),
    remarcarCompromisso: vi.fn(async () => {}),
    cancelarCompromisso: vi.fn(async () => {}),
    agendaDa: vi.fn((conta: string | null) => (conta ? agendaPropria : agenda)),
    contaGoogle: async (tel: string) => contasProprias.get(tel) ?? null,
    conectarAgenda: vi.fn(async (tel: string) => `https://accounts.google.com/o/oauth2/v2/auth?hd=m4gestaofitness.com.br&para=${tel}`),
    desconectarAgenda: vi.fn(async (tel: string) => contasProprias.delete(tel)),
    conversar,
    transcreverAudio,
    guardarTranscricao: async (wamid, texto) => {
      transcricoes.push(texto);
      entradas.find((e) => e.wamid === wamid)!.texto = texto;
    },
    buscarExternos: async (de) => externos.filter((e) => mesmoTelefone(e.telefone, de) || e.waId === de),
    buscarExternoPorId: async (id) => externos.find((e) => e.id === id) ?? null,
    externos: async (criadoPor) => externos.filter((e) => e.criadoPor === criadoPor),
    // Único por DONO e telefone; o que é do telefone (wa_id, «não receber mais») vem das outras linhas.
    salvarExterno: vi.fn(async (e: { nome: string; telefone: string; email?: string | null; criadoPor: string }) => {
      const doTelefone = externos.filter((x) => mesmoTelefone(x.telefone, e.telefone));
      const ja = doTelefone.find((x) => x.criadoPor === e.criadoPor);
      if (ja) return Object.assign(ja, { nome: e.nome, esquecidoEm: null }, e.email !== undefined ? { email: e.email } : {});
      const novo: Externo = {
        id: `e${externos.length + 1}`,
        telefone: e.telefone,
        nome: e.nome,
        criadoPor: e.criadoPor,
        waId: doTelefone.find((x) => x.waId)?.waId ?? null,
        apresentadoEm: null,
        bloqueadoEm: doTelefone.find((x) => x.bloqueadoEm)?.bloqueadoEm ?? null,
        email: e.email ?? null,
        esquecidoEm: null,
        vinculadoA: null,
        naoE: [],
      };
      externos.push(novo);
      return novo;
    }),
    atualizarExterno: vi.fn(async (id: string, campos: { apresentadoEm: Date }) => {
      externos.find((x) => x.id === id)!.apresentadoEm = campos.apresentadoEm;
    }),
    atualizarPorTelefone: vi.fn(async (telefone: string, campos: { waId?: string; bloqueadoEm?: Date | null }) => {
      for (const e of externos.filter((x) => mesmoTelefone(x.telefone, telefone))) {
        if (campos.waId !== undefined) e.waId = campos.waId;
        if (campos.bloqueadoEm !== undefined) e.bloqueadoEm = campos.bloqueadoEm;
      }
    }),
    esquecerExterno: vi.fn(async (id: string) => {
      externos.find((x) => x.id === id)!.esquecidoEm = AGORA;
    }),
    vincularExterno: vi.fn(async (id: string, chave: string) => {
      externos.find((x) => x.id === id)!.vinculadoA = chave;
    }),
    recusarConciliacao: vi.fn(async (id: string, chave: string) => {
      const e = externos.find((x) => x.id === id)!;
      e.naoE = [...(e.naoE ?? []), chave];
    }),
    ultimoConviteCom: async (ids) => [...convites].reverse().find((c) => ids.includes(c.externoId)) ?? null,
    pessoasDoM4: async () => m4,
    criarConvite: vi.fn(async (c: { externoId: string; compromissoId: string; criadoPor: string }) => {
      const novo: Convite = { id: `00000000-0000-4000-8000-00000000000${convites.length + 1}`, codigo: `ABC12${convites.length + 3}`, ...c, estado: "aguardando_contato", linkEnviadoEm: null, cobradoEm: null, criadoEm: AGORA };
      convites.push(novo);
      return novo;
    }),
    buscarConvite: async (id) => convites.find((c) => c.id === id) ?? null,
    buscarConvitePorCodigo: async (codigo) => convites.find((c) => c.codigo === codigo) ?? null,
    convitesDoCompromisso: async (id) => convites.filter((c) => c.compromissoId === id && ["aguardando_contato", "enviado", "confirmado"].includes(c.estado)),
    atualizarConvite: vi.fn(
      async (id: string, campos: { estado: Convite["estado"]; deslocamento?: Convite["deslocamento"]; aguardaEndereco?: boolean; zerarAvisos?: boolean }) => {
        const c = convites.find((x) => x.id === id)!;
        c.estado = campos.estado;
        if (campos.deslocamento !== undefined) c.deslocamento = campos.deslocamento;
        if (campos.aguardaEndereco !== undefined) c.aguardaEndereco = campos.aguardaEndereco;
        if (campos.zerarAvisos) Object.assign(c, { linkEnviadoEm: null, cobradoEm: null });
      },
    ),
    numeroDoTheo: async () => "+55 11 4000-0000",
    enviarLista: vi.fn(async (para: string, corpo: string, lista: { secoes: { linhas: { id: string }[] }[] }) => {
      enviados.push({ para, texto: corpo, lista: lista.secoes.flatMap((x) => x.linhas.map((l) => l.id)) });
      return { ok: true, wamid: `out.${enviados.length}` };
    }),
    buscarAviso: async (id: string) => avisos.find((a) => a.id === id) ?? null,
    enviarBotoes: vi.fn(async (para: string, corpo: string, bs: { id: string; titulo: string }[]) => {
      // A proposta com botões é a mensagem que a pessoa lê: entra em `enviados` (com os botões); `botoes` são os do convite.
      if (bs.some((b) => b.id.startsWith("prop:"))) {
        enviados.push({ para, texto: corpo, botoes: bs.map((b) => b.id) });
        return { ok: !falhaBotoes.on, wamid: `out.${enviados.length}` };
      }
      botoes.push({ para, corpo, ids: bs.map((b) => b.id) });
      return { ok: true };
    }),
    convidarExterno: vi.fn(async (e: Externo, corpo: string, params: string[], bs: { id: string; titulo: string }[], modelo?: string) => {
      if (falhaConvite.on) return { ok: false, erro: "template não aprovado" };
      convitesDiretos.push({ para: e.waId ?? e.telefone, corpo, params, ids: bs.map((b) => b.id), ...(modelo ? { modelo } : {}) });
      return { ok: true };
    }),
    enviarAoExterno: vi.fn(async (e: Externo, deNome: string, texto: string, livre?: string) => {
      aoExterno.push({ para: e.telefone, deNome, texto, livre });
      return { ok: true };
    }),
    enviar: async (para, texto) => {
      enviados.push({ para, texto });
      return { ok: true, wamid: `out.${enviados.length}` };
    },
    registrarSaida: async () => {},
    reagir: async (para, wamid, emoji) => {
      reacoes.push({ para, wamid, emoji });
      return { ok: true };
    },
    temEntradaMaisNova: async () => maisNova,
  };
  /** Faz o próximo áudio «dizer» isto. */
  const falar = (texto: string) => transcreverAudio.mockResolvedValueOnce({ ok: true, texto });
  /** Finge quantas mensagens o número mandou nas últimas 24 h. */
  const jaMandou = (n: number) => (entradas24h = n);
  return { reacoes, comMaisNova: () => (maisNova = true), avisos, anteriores, falhaBotoes, perms, m4, externos, convites, botoes, aoExterno, convitesDiretos, falhaConvite, contasProprias, agendaPropria, deps, agenda, conversar, pendencias, compromissos, enviados, entradas, transcreverAudio, transcricoes, falar, jaMandou, tarefas, falhaRecado };
}

/** Um modelo que propõe o compromisso pela ferramenta — e mente dizendo que marcou. */
const modeloQuePropoe: Conversa = async (e) => {
  await e.executar("propor_compromisso", {
    titulo: PROPOSTA.titulo,
    inicio: PROPOSTA.inicio,
    fim: PROPOSTA.fim,
    local: null,
    descricao: null,
    lembretes_minutos: null,
    videochamada: false,
    convidados: [],
  });
  return { texto: "Pronto, já marquei na sua agenda!", recusou: false };
};

describe("🔴 a agenda só muda no ramo do «sim»", () => {
  it("o pedido vira proposta com o resumo do SISTEMA e a pergunta; a agenda não é tocada", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião com o contador amanhã às 15h"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.pendencias).toHaveLength(1);
    const resposta = w.enviados[0].texto;
    // O modelo mente («já marquei»); o sistema põe o cabeçalho, o resumo literal e a pergunta.
    expect(resposta).toContain("Confira antes de eu marcar:\n\n*Reunião com contador*\nquinta, 08/10, das 15h às 16h");
    expect(resposta.endsWith("Posso marcar? Responda *sim* ou *não*.")).toBe(true);
  });

  it("o «sim» executa a proposta GRAVADA, sem passar pelo modelo", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião com o contador amanhã às 15h"), w.deps);
    w.conversar.mockClear();
    await processarMensagem(msg("sim"), w.deps);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.agenda.criarEvento).toHaveBeenCalledOnce();
    expect(w.agenda.criarEvento.mock.calls[0][0]).toBe("agenda-m4");
    expect(w.agenda.criarEvento.mock.calls[0][1]).toMatchObject({
      titulo: "Reunião com contador",
      inicio: "2026-10-08T15:00",
      fim: "2026-10-08T16:00",
      lembretesMinutos: [30],
      descricao: "Marcado pelo assessor do WhatsApp (M4) a pedido de Gustavo.",
    });
    expect(w.compromissos).toHaveLength(1);
    expect(w.compromissos[0]).toMatchObject({ googleEventId: "ev-novo", criadoPorTelefone: GUSTAVO.telefone });
    expect(w.pendencias[0].estado).toBe("confirmada");
    expect(w.enviados[1].texto).toBe("Pronto, marquei: *Reunião com contador*, quinta, 08/10, das 15h às 16h. Mando um lembrete 30 min antes.");
  });

  it.each(["sim, mas às 16h", "cancela", "pode ser às 10?", "ok?? confirma depois"])(
    "com proposta aguardando, «%s» não executa — vai para o modelo",
    async (texto) => {
      const w = mundo(modeloQuePropoe);
      await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
      w.conversar.mockImplementation(async () => ({ texto: "Entendi.", recusou: false }));
      await processarMensagem(msg(texto), w.deps);
      expect(w.agenda.criarEvento).not.toHaveBeenCalled();
      expect(w.conversar).toHaveBeenCalledTimes(2);
      expect(w.pendencias[0].estado).toBe("aguardando");
    },
  );

  it("o modelo não alcança a escrita: só existem ferramentas de ler e de propor", async () => {
    const tentativas = ["criar_evento", "mover_evento", "cancelar_evento", "executar_proposta"];
    const w = mundo(async (e) => {
      for (const t of tentativas) await e.executar(t, {});
      return { texto: "feito", recusou: false };
    });
    await processarMensagem(msg("marca reunião"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.agenda.moverEvento).not.toHaveBeenCalled();
    expect(w.agenda.cancelarEvento).not.toHaveBeenCalled();
  });

  it("«sim» sem proposta aguardando vai para o modelo e não toca a agenda", async () => {
    const w = mundo();
    await processarMensagem(msg("sim"), w.deps);
    expect(w.conversar).toHaveBeenCalledOnce();
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
  });

  it("«não» descarta a proposta e não toca a agenda", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    await processarMensagem(msg("não"), w.deps);
    expect(w.pendencias[0].estado).toBe("descartada");
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.enviados[1].texto).toBe(TEXTOS.descartada);
  });

  it("dois «sim» seguidos criam UM evento", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    await Promise.all([processarMensagem(msg("sim"), w.deps), processarMensagem(msg("pode"), w.deps)]);
    expect(w.agenda.criarEvento).toHaveBeenCalledOnce();
  });

  it("proposta vencida não executa: o «sim» volta para o modelo", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    w.pendencias[0].expiraEm = new Date(AGORA.getTime() - 1);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.conversar).toHaveBeenCalledTimes(2);
  });

  it("evento criado no Google mas não registrado aqui: diz a verdade, não «falhou»", async () => {
    const w = mundo(modeloQuePropoe);
    (w.deps.gravarCompromisso as any).mockRejectedValueOnce(new Error("banco fora"));
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados[1].texto).toContain("Pronto, marquei:");
    expect(w.enviados[1].texto).toContain("use o Google Agenda");
  });

  it("falha do Google na execução: nada alterado, proposta marcada como falhou", async () => {
    const w = mundo(modeloQuePropoe);
    w.agenda.criarEvento.mockRejectedValueOnce(new ErroAgenda("Google Agenda: backend", 503));
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.pendencias[0].estado).toBe("falhou");
    expect(w.compromissos).toHaveLength(0);
    expect(w.enviados[1].texto).toContain("nada foi alterado");
  });
});

describe("quem fala e o que chega", () => {
  it("número fora da lista: registrado sem texto, sem resposta, sem modelo", async () => {
    const w = mundo();
    await processarMensagem(msg("oi", "5521988887777"), w.deps);
    expect(w.entradas).toEqual([{ wamid: expect.any(String), estado: "ignorada", texto: null }]);
    expect(w.enviados).toHaveLength(0);
    expect(w.conversar).not.toHaveBeenCalled();
  });

  it("reentrega da Meta (mesmo wamid) não é processada de novo", async () => {
    const w = mundo();
    const m = msg("oi");
    await processarMensagem(m, w.deps);
    await processarMensagem(m, w.deps);
    expect(w.enviados).toHaveLength(1);
  });

  it("o número sem o nono dígito é a mesma pessoa, e a resposta vai para o from recebido", async () => {
    const w = mundo();
    await processarMensagem(msg("oi", "551199990001"), w.deps);
    expect(w.enviados[0].para).toBe("551199990001");
  });

  it("imagem (nem texto nem áudio) recebe o aviso do que o assessor entende", async () => {
    const w = mundo();
    await processarMensagem(msg(null), w.deps);
    expect(w.enviados[0].texto).toBe(TEXTOS.soTexto);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.transcreverAudio).not.toHaveBeenCalled();
  });

  it("recusa do modelo vira a frase de escopo", async () => {
    const w = mundo(async () => ({ texto: "", recusou: true }));
    await processarMensagem(msg("me ajuda com outra coisa"), w.deps);
    expect(w.enviados[0].texto).toBe(TEXTOS.recusa);
  });

  it("Google desconectado vira o aviso de reconectar, e a entrada fica como erro", async () => {
    const w = mundo(async () => {
      throw new ErroAgenda("refresh recusado: invalid_grant", 400, true);
    });
    await processarMensagem(msg("o que tenho amanhã?"), w.deps);
    expect(w.enviados[0].texto).toBe(TEXTOS.googleDesconectado);
    expect(w.entradas[0].estado).toBe("erro");
  });

  it("o contexto do turno leva o agora em São Paulo, o papel e a proposta aguardando", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    await processarMensagem(msg("muda para 16h"), w.deps);
    const ctx = w.conversar.mock.calls[1][0].contexto;
    expect(ctx).toContain("Agora: quarta-feira, 07/10/2026, 14:00");
    expect(ctx).toContain("Gustavo (papel: dono)");
    expect(ctx).toContain("Proposta aguardando confirmação desta pessoa:\n*Reunião com contador*");
  });
});

describe("mensagem respondida (08/12)", () => {
  it("quem responde citando uma mensagem: a IA recebe qual foi, na frente do pedido", async () => {
    const w = mundo();
    const citada = vi.fn(async () => "Gustavo, Brendon ainda não confirmou *Reunião com Brendon*, quarta, 09/12, das 14h às 15h.");
    w.deps.mensagemCitada = citada;
    await processarMensagem({ ...msg("desmarque"), respondeA: "wamid.saida.9" }, w.deps);
    expect(citada).toHaveBeenCalledWith(GUSTAVO.telefone, "wamid.saida.9");
    expect(w.conversar.mock.calls[0][0].historico.at(-1)).toEqual({
      papel: "user",
      texto: "[Respondendo à mensagem: «Gustavo, Brendon ainda não confirmou *Reunião com Brendon*, quarta, 09/12, das 14h às 15h.»]\ndesmarque",
    });
  });

  it("sem citação, ou citada que não se acha: o texto como veio", async () => {
    const w = mundo();
    w.deps.mensagemCitada = vi.fn(async () => null);
    await processarMensagem({ ...msg("desmarque"), respondeA: "wamid.sumiu" }, w.deps);
    expect(w.conversar.mock.calls[0][0].historico.at(-1)).toEqual({ papel: "user", texto: "desmarque" });
  });
});

describe("áudio", () => {
  it("o áudio transcrito vira o pedido: a proposta vem direto, sem eco «Entendi o áudio», agenda intocada", async () => {
    const w = mundo(modeloQuePropoe);
    w.falar("Marca reunião com o contador amanhã às três da tarde.");
    await processarMensagem(audio(), w.deps);
    expect(w.transcreverAudio).toHaveBeenCalledWith({ id: expect.stringMatching(/^MEDIA\./), mimeType: "audio/ogg; codecs=opus" });
    expect(w.conversar.mock.calls[0][0].historico.at(-1)).toEqual({
      papel: "user",
      texto: "Marca reunião com o contador amanhã às três da tarde.",
    });
    const r = w.enviados[0].texto;
    expect(r).not.toContain("Entendi o áudio");
    expect(r).toContain("*Reunião com contador*");
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
  });

  it("a transcrição fica guardada como o texto da entrada (vira histórico)", async () => {
    const w = mundo();
    w.falar("O que eu tenho amanhã?");
    await processarMensagem(audio(), w.deps);
    expect(w.entradas[0].texto).toBe("O que eu tenho amanhã?");
  });

  it("«Sim.» falado confirma a proposta gravada — pela mesma régua do texto", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    w.conversar.mockClear();
    w.falar("Sim.");
    await processarMensagem(audio(), w.deps);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.agenda.criarEvento).toHaveBeenCalledOnce();
    expect(w.enviados[1].texto).toBe(
      "Pronto, marquei: *Reunião com contador*, quinta, 08/10, das 15h às 16h. Mando um lembrete 30 min antes.",
    );
  });

  it("«Sim, mas às quatro.» falado não executa", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    w.conversar.mockImplementation(async () => ({ texto: "Entendi.", recusou: false }));
    w.falar("Sim, mas às quatro.");
    await processarMensagem(audio(), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
  });

  it.each([
    ["silencio", TEXTOS.audioSilencio],
    ["formato", TEXTOS.audioFormato],
    ["longo", TEXTOS.audioLongo],
  ] as const)("áudio recusado (%s): resposta própria, sem modelo, entrada respondida", async (motivo, texto) => {
    const w = mundo();
    w.transcreverAudio.mockResolvedValueOnce({ ok: false, motivo });
    await processarMensagem(audio(), w.deps);
    expect(w.enviados[0].texto).toBe(texto);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.entradas[0].estado).toBe("respondida");
  });

  it("falha da transcrição: pede para escrever, e a entrada fica como erro", async () => {
    const w = mundo();
    w.transcreverAudio.mockResolvedValueOnce({ ok: false, motivo: "falha", detalhe: "HTTP 500" });
    await processarMensagem(audio(), w.deps);
    expect(w.enviados[0].texto).toBe(TEXTOS.audioFalha);
    expect(w.entradas[0].estado).toBe("erro");
  });

  it("transcrição vazia é tratada como silêncio — nunca vai ao modelo nem confirma", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    w.falar("   ");
    await processarMensagem(audio(), w.deps);
    expect(w.enviados[1].texto).toBe(TEXTOS.audioSilencio);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("número fora da lista: o áudio nem é baixado", async () => {
    const w = mundo();
    await processarMensagem(audio("5521988887777"), w.deps);
    expect(w.transcreverAudio).not.toHaveBeenCalled();
    expect(w.enviados).toHaveLength(0);
  });
});

describe("configuração e lembretes no atendimento", () => {
  it("sem lembrete próprio, o compromisso guarda null (segue a regra) e o Google recebe a regra da pessoa", async () => {
    const w = mundo(modeloQuePropoe, { ...PREFERENCIAS_PADRAO, lembretesMinutos: [1440, 60] });
    await processarMensagem(msg("marca reunião amanhã 15h"), w.deps);
    expect(w.enviados[0].texto).toContain("lembrete 1 dia e 1 h antes");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento.mock.calls[0][1]).toMatchObject({ lembretesMinutos: [1440, 60] });
    expect(w.compromissos[0].lembretesMinutos).toBeNull();
  });

  it("configurar pelo WhatsApp vale direto: sem proposta, sem «sim», sem tocar a agenda", async () => {
    const w = mundo(async (e) => {
      const r = await e.executar("configurar_resumos", { dia: "07:00", noite: null, semana: null, dias: [1, 2, 3, 4, 5] });
      return { texto: r.erro ? "erro" : "Feito: todo dia útil às 7h te mando a agenda.", recusou: false };
    });
    await processarMensagem(msg("todo dia útil às 7h me manda meus compromissos"), w.deps);
    expect(w.deps.salvarPreferencias).toHaveBeenCalledWith(GUSTAVO.telefone, { resumoDia: "07:00", resumoDias: [1, 2, 3, 4, 5] });
    expect(w.pendencias).toHaveLength(0);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.enviados[0].texto).toBe("Feito: todo dia útil às 7h te mando a agenda.");
    expect(w.enviados[0].texto).not.toContain("Responda *sim* ou *não*");
  });

  it("o contexto do turno leva a configuração da pessoa", async () => {
    const w = mundo(undefined, { ...PREFERENCIAS_PADRAO, resumoDia: "07:00" });
    await processarMensagem(msg("oi"), w.deps);
    expect(w.conversar.mock.calls[0][0].contexto).toContain("Configuração desta pessoa:\nResumo do dia: às 07:00, todos os dias.");
  });
});

describe("limite diário", () => {
  it(`a mensagem ${LIMITE_DIARIO + 1} recebe o aviso; as seguintes, silêncio — e o modelo nunca é chamado`, async () => {
    const w = mundo();
    w.jaMandou(LIMITE_DIARIO + 1);
    await processarMensagem(msg("oi"), w.deps);
    expect(w.enviados.map((e) => e.texto)).toEqual([TEXTOS.limite]);
    w.jaMandou(LIMITE_DIARIO + 2);
    await processarMensagem(msg("oi de novo"), w.deps);
    expect(w.enviados).toHaveLength(1);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.entradas.map((e) => e.estado)).toEqual(["ignorada", "ignorada"]);
  });

  it("no limite, nem o áudio é baixado", async () => {
    const w = mundo();
    w.jaMandou(LIMITE_DIARIO + 5);
    await processarMensagem(audio(), w.deps);
    expect(w.transcreverAudio).not.toHaveBeenCalled();
  });

  it(`até ${LIMITE_DIARIO}, responde normalmente`, async () => {
    const w = mundo();
    w.jaMandou(LIMITE_DIARIO);
    await processarMensagem(msg("oi"), w.deps);
    expect(w.conversar).toHaveBeenCalledOnce();
  });
});

describe("recado — só sai no ramo do «sim»", () => {
  const modeloQueManda = (quando: string | null = null): Conversa => async (e) => {
    await e.executar("propor_recado", { para: ["Eric", "Leila"], texto: "Temos reunião às 15h: https://meet.google.com/abc", quando, recorrencia: null, cobrar_em: null });
    return { texto: "", recusou: false };
  };

  it("a proposta mostra quem recebe e o texto; ninguém recebe nada antes do «sim»", async () => {
    const w = mundo(modeloQueManda());
    await processarMensagem(msg("avise o Eric e a Leila que temos reunião às 15h, com o link"), w.deps);
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
    expect(w.enviados[0].texto).toBe(
      "Gustavo, confira antes de eu mandar:\n\n" +
        "Para Eric Souza (final 0010) e Leila Prado (final 0011):\n«Temos reunião às 15h: https://meet.google.com/abc»\nSai assim que você confirmar.\n\n" +
        "Posso mandar? Responda *sim* ou *não*.",
    );
  });

  it("«sim» manda para cada um, com o primeiro nome de quem pediu", async () => {
    const w = mundo(modeloQueManda());
    await processarMensagem(msg("avise o Eric e a Leila"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.deps.enviarRecado).toHaveBeenCalledTimes(2);
    expect((w.deps.enviarRecado as any).mock.calls[0]).toEqual([
      { telefone: "5511999990010", nome: "Eric Souza" },
      "Gustavo",
      "Temos reunião às 15h: https://meet.google.com/abc",
    ]);
    expect(w.enviados[1].texto).toBe("Recado enviado para Eric Souza e Leila Prado.");
  });

  it("«não» descarta e ninguém recebe", async () => {
    const w = mundo(modeloQueManda());
    await processarMensagem(msg("avise o Eric e a Leila"), w.deps);
    await processarMensagem(msg("não"), w.deps);
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
  });

  it("se um não recebe, diz quem recebeu e quem não", async () => {
    const w = mundo(modeloQueManda());
    w.falhaRecado.add("Leila Prado");
    await processarMensagem(msg("avise o Eric e a Leila"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados[1].texto).toBe("Recado enviado para Eric Souza. Não consegui avisar Leila Prado.");
  });

  it("agendado: o «sim» agenda, não manda agora", async () => {
    const w = mundo(modeloQueManda("2026-10-08T14:30"));
    await processarMensagem(msg("amanhã às 14h30 avise o Eric e a Leila"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
    expect(w.deps.agendarRecado).toHaveBeenCalledWith({
      de: GUSTAVO.telefone,
      para: ["5511999990010", "5511999990011"],
      texto: "Temos reunião às 15h: https://meet.google.com/abc",
      proximaEm: new Date("2026-10-08T17:30:00.000Z"),
      recorrencia: null,
    });
    expect(w.enviados[1].texto).toBe("Combinado: aviso Eric Souza e Leila Prado na quinta, 08/10, às 14h30.");
  });
});

describe("pendência — anotada direto, sem «sim»", () => {
  it("o modelo anota e a resposta é a dele; nada fica esperando confirmação", async () => {
    const w = mundo(async (e) => {
      await e.executar("anotar_pendencia", { texto: "falar com o João", data: "2026-10-08", hora: null, recorrencia: null });
      return { texto: "Anotado: falar com o João, amanhã.", recusou: false };
    });
    await processarMensagem(msg("me lembra de falar com o João amanhã"), w.deps);
    expect(w.tarefas).toEqual([
      { id: "t1", telefone: GUSTAVO.telefone, texto: "falar com o João", data: "2026-10-08", hora: null, recorrencia: null, modo: "prazo", aguardaPrazo: false, notas: null, reuniao: null },
    ]);
    expect(w.pendencias).toHaveLength(0);
    expect(w.enviados[0].texto).toBe("Anotado: falar com o João, amanhã.");
  });

  it("concluir a pendência de outro número não acha nada", async () => {
    const w = mundo(async (e) => {
      const r = await e.executar("concluir_pendencia", { id: "t9" });
      return { texto: r.erro ? "não achei" : "feito", recusou: false };
    });
    w.tarefas.push({ id: "t9", telefone: "5511999990010", texto: "do Eric", data: null, hora: null, recorrencia: null });
    await processarMensagem(msg("feito"), w.deps);
    expect(w.deps.atualizarTarefa).not.toHaveBeenCalled();
    expect(w.enviados[0].texto).toBe("não achei");
  });
});

describe("recado agendado — cancelar é só de quem pediu", () => {
  it("a porta leva o telefone de quem fala; o adaptador só cancela o recado desse telefone", async () => {
    const w = mundo(async (e) => {
      const r = await e.executar("cancelar_recado", { id: "r1" });
      return { texto: r.erro ? "não achei" : "cancelado", recusou: false };
    });
    await processarMensagem(msg("cancela o recado de segunda"), w.deps);
    expect(w.deps.cancelarRecado).toHaveBeenCalledWith("r1", GUSTAVO.telefone);
    expect(w.enviados[0].texto).toBe("cancelado");
  });
});

describe("compromisso com Meet e convidados — o convite só sai no «sim»", () => {
  const modeloQueConvida: Conversa = async (e) => {
    await e.executar("propor_compromisso", {
      titulo: "Reunião de gestão",
      inicio: "2026-10-08T15:00",
      fim: "2026-10-08T16:00",
      local: null,
      descricao: null,
      lembretes_minutos: null,
      videochamada: true,
      convidados: ["Eric", "Leila"],
    });
    return { texto: "", recusou: false };
  };

  it("antes do «sim», o Google não é tocado; depois, cria com Meet e os e-mails, e devolve o link", async () => {
    const w = mundo(modeloQueConvida);
    await processarMensagem(msg("marca reunião de gestão amanhã às 15h com o Eric e a Leila, com link"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento.mock.calls[0][1]).toMatchObject({
      videochamada: true,
      convidados: ["eric@m4.test", "leila@m4.test"],
    });
    expect(w.enviados[1].texto).toBe(
      "Pronto, marquei: *Reunião de gestão*, quinta, 08/10, das 15h às 16h. Mando um lembrete 30 min antes.\n" +
        "Link: https://meet.google.com/abc-defg-hij\n" +
        "Convite enviado por e-mail para Eric Souza e Leila Prado.\n" +
        "Quer que eu avise também pelo WhatsApp?",
    );
  });

  it("com lugar e gente do M4 (07/12): «Quem vai até lá?» decide quem recebe o «Hora de sair»", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_compromisso", {
        titulo: "Visita à obra",
        inicio: "2026-10-08T15:00",
        fim: "2026-10-08T16:00",
        local: "Av. Paulista, 1000",
        descricao: null,
        lembretes_minutos: null,
        videochamada: false,
        convidados: ["Eric"],
      });
      return { texto: "", recusou: false };
    });
    await processarMensagem(msg("marca visita à obra amanhã às 15h na Paulista 1000 com o Eric"), w.deps);
    const q = w.botoes.at(-1)!;
    expect(q.corpo).toBe("Em Av. Paulista, 1000. *Quem vai até lá?*");
    const pend = /^etapa:([0-9a-f-]{36}):todos$/.exec(q.ids[0])![1];
    expect(q.ids).toEqual([`etapa:${pend}:todos`, `etapa:${pend}:so_eu`, `etapa:${pend}:ninguem`]);
    await processarMensagem({ ...msg("Todos vamos"), tipo: "interactive", botaoId: `etapa:${pend}:todos` }, w.deps);
    const resumo = w.enviados.at(-1)!.texto;
    expect(resumo).toContain("Todos vão até lá.");
    expect(resumo).toContain("▸ *Eric* e *você*, 1h30 antes: «Hora de sair», com Google Maps e Waze");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.compromissos[0].rotaTelefones).toEqual([GUSTAVO.telefone, "5511999990010"]);
  });

  it("«não» descarta: ninguém é convidado", async () => {
    const w = mundo(modeloQueConvida);
    await processarMensagem(msg("marca reunião com o Eric e a Leila"), w.deps);
    await processarMensagem(msg("não"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
  });
});

describe("o combinado da reunião e a cobrança — do áudio do dono ao «mandei» do Eric", () => {
  // O modelo faz o que as instruções pedem: o que é do dono, anota; o resto, uma lista de recados.
  const modelo: Conversa = async (e) => {
    if (e.contexto.includes("Quem está falando: Eric Souza")) {
      const id = /- id (\S+): de Gustavo/.exec(e.contexto)?.[1];
      if (!id) return { texto: "Não tenho pedido seu aqui.", recusou: false };
      await e.executar("responder_combinado", { id, feito: true, mensagem: null });
      return { texto: "Boa! Avisei o Gustavo.", recusou: false };
    }
    await e.executar("anotar_pendencia", { texto: "revisar o contrato de Taipas", data: null, hora: null, recorrencia: null });
    await e.executar("propor_recados", {
      recados: [
        { para: ["Eric"], texto: "Me manda o orçamento das esteiras até sexta.", quando: null, recorrencia: null, cobrar_em: "2026-10-09" },
        { para: ["Leila"], texto: "Liga pro fornecedor amanhã.", quando: null, recorrencia: null, cobrar_em: null },
      ],
    });
    return { texto: "Anotei para você: revisar o contrato de Taipas.", recusou: false };
  };

  it("o que é do dono vira pendência na hora; os recados esperam o «sim»", async () => {
    const w = mundo(modelo);
    await processarMensagem(msg("ficou combinado: o Eric manda o orçamento até sexta, a Leila liga pro fornecedor amanhã e eu reviso o contrato"), w.deps);
    expect(w.tarefas.map((t) => t.texto)).toEqual(["revisar o contrato de Taipas"]);
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
    expect(w.enviados[0].texto).toContain("Anotei para você: revisar o contrato de Taipas.");
    expect(w.enviados[0].texto).toContain("2 recados:");
  });

  it("«sim»: cada um recebe o seu, e a cobrança do Eric entra na lista do dono", async () => {
    const w = mundo(modelo);
    await processarMensagem(msg("ficou combinado…"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect((w.deps.enviarRecado as any).mock.calls.map((c: any[]) => [c[0].nome, c[2]])).toEqual([
      ["Eric Souza", "Me manda o orçamento das esteiras até sexta."],
      ["Leila Prado", "Liga pro fornecedor amanhã."],
    ]);
    expect(w.tarefas[1]).toMatchObject({
      telefone: GUSTAVO.telefone,
      texto: "Conferir com Eric Souza: Me manda o orçamento das esteiras até sexta.",
      data: "2026-10-09",
      aguarda: { telefone: "5511999990010", nome: "Eric Souza" },
    });
    expect(w.enviados[1].texto).toBe(
      "Recado enviado para Eric Souza. Cobrança anotada para sexta, 09/10: conferir com Eric Souza.\nRecado enviado para Leila Prado.",
    );
  });

  it("o mesmo recado para dois, e um não recebe: só quem recebeu ganha cobrança", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_recado", {
        para: ["Eric", "Leila"],
        texto: "Relatório do mês até sexta.",
        quando: null,
        recorrencia: null,
        cobrar_em: "2026-10-09",
      });
      return { texto: "", recusou: false };
    });
    w.falhaRecado.add("Leila Prado");
    await processarMensagem(msg("pede o relatório pro Eric e pra Leila até sexta"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.tarefas.map((t) => t.aguarda?.nome)).toEqual(["Eric Souza"]);
    expect(w.enviados[1].texto).toBe(
      "Recado enviado para Eric Souza. Não consegui avisar Leila Prado. Cobrança anotada para sexta, 09/10: conferir com Eric Souza.",
    );
  });

  it("quem não recebeu não ganha cobrança", async () => {
    const w = mundo(modelo);
    w.falhaRecado.add("Eric Souza");
    await processarMensagem(msg("ficou combinado…"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.tarefas.filter((t) => t.aguarda)).toHaveLength(0);
    expect(w.enviados[1].texto).toBe("Não consegui avisar Eric Souza.\nRecado enviado para Leila Prado.");
  });

  it("o Eric diz que mandou: a cobrança fecha e o dono recebe o aviso — só ele", async () => {
    const w = mundo(modelo);
    await processarMensagem(msg("ficou combinado…"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    (w.deps.enviarRecado as any).mockClear();
    await processarMensagem(msg("mandei o orçamento agora", ERIC.telefone), w.deps);
    const cobranca = w.tarefas.find((t) => t.aguarda)!;
    expect(w.deps.atualizarTarefa).toHaveBeenCalledWith(cobranca.id, { estado: "feita" });
    expect((w.deps.enviarRecado as any).mock.calls).toEqual([
      [
        { telefone: GUSTAVO.telefone, nome: "Gustavo Medeiros" },
        "Eric",
        "feito — «Me manda o orçamento das esteiras até sexta». Tirei da sua lista de cobranças.",
        // o texto livre (dentro da janela) é a frase inteira, na voz do Matheus IV — sem ponto duplo
        "Gustavo, Eric avisou que já fez o que você pediu: «Me manda o orçamento das esteiras até sexta». Tirei da sua lista de cobranças.",
      ],
    ]);
    // e o pedido some do contexto do Eric
    await processarMensagem(msg("e aí?", ERIC.telefone), w.deps);
    expect(w.enviados[w.enviados.length - 1].texto).toBe("Não tenho pedido seu aqui.");
  });
});

describe("responder o combinado duas vezes no mesmo turno", () => {
  it("avisa quem pediu uma vez só", async () => {
    const w = mundo(async (e) => {
      if (!e.contexto.includes("Quem está falando: Eric Souza")) {
        await e.executar("propor_recado", { para: ["Eric"], texto: "Orçamento até sexta.", quando: null, recorrencia: null, cobrar_em: "2026-10-09" });
        return { texto: "", recusou: false };
      }
      const id = /- id (\S+): de/.exec(e.contexto)![1];
      const a = await e.executar("responder_combinado", { id, feito: true, mensagem: null });
      const b = await e.executar("responder_combinado", { id, feito: true, mensagem: null });
      return { texto: `${a.erro}/${b.erro}`, recusou: false };
    });
    await processarMensagem(msg("pede o orçamento pro Eric até sexta"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    (w.deps.enviarRecado as any).mockClear();
    await processarMensagem(msg("mandei", ERIC.telefone), w.deps);
    expect(w.deps.enviarRecado).toHaveBeenCalledTimes(1);
    expect(w.enviados[w.enviados.length - 1].texto).toBe("false/true");
  });
});

describe("a agenda PRÓPRIA de cada pessoa", () => {
  it("«conectar minha agenda» devolve o link de uso único, sem passar pelo modelo — mesmo sem agenda nenhuma", async () => {
    const w = mundo(async () => ({ texto: "não devia", recusou: false }));
    w.deps.config = async () => ({ calendarId: "agenda-m4", calendarNome: "M4", lembretePadraoMinutos: 30, googleConectado: false });
    await processarMensagem(msg("Conectar minha agenda!", ERIC.telefone), w.deps);
    expect(w.deps.conectarAgenda).toHaveBeenCalledWith(ERIC.telefone);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.enviados[0].texto).toBe(textoDeConexao(`https://accounts.google.com/o/oauth2/v2/auth?hd=m4gestaofitness.com.br&para=${ERIC.telefone}`));
  });

  it("08/12: «conectar meu gmail» e «meus conectores» pelo WhatsApp, sem passar pelo modelo", async () => {
    const w = mundo(async () => ({ texto: "não devia", recusou: false }));
    w.deps.linkDoGoogle = vi.fn(async () => ({ url: "https://accounts.google.com/x", cliente: "interno" as const }));
    await processarMensagem(msg("conectar meu gmail", ERIC.telefone), w.deps);
    expect(w.deps.linkDoGoogle).toHaveBeenCalledWith(ERIC.telefone, "gmail");
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.enviados.at(-1)!.texto).toMatch(/^Para conectar o \*Gmail\*[\s\S]*https:\/\/accounts\.google\.com\/x/);
    await processarMensagem(msg("meus conectores", ERIC.telefone), w.deps);
    expect(w.enviados.at(-1)!.texto).toMatch(/^\*Seus conectores do Google\*/);
    expect(w.conversar).not.toHaveBeenCalled();
  });

  it("os comandos são só estes — o resto é conversa", () => {
    expect(comandoDeAgenda("conectar minha agenda")).toBe("conectar");
    expect(comandoDeAgenda("Quero conectar a minha agenda do Google.")).toBe("conectar");
    expect(comandoDeAgenda("desconecta minha agenda")).toBe("desconectar");
    expect(comandoDeAgenda("como eu conecto minha agenda?")).toBeNull();
    expect(comandoDeAgenda("conectar minha agenda amanhã às 10h")).toBeNull();
  });

  it("quem conectou a própria marca NA PRÓPRIA (a conta e a agenda dela), não na do M4 — e vê a agenda inteira", async () => {
    const contextos: string[] = [];
    const w = mundo(async (e) => {
      contextos.push(e.contexto);
      await e.executar("propor_compromisso", {
        titulo: "Dentista",
        inicio: "2026-10-08T15:00",
        fim: "2026-10-08T16:00",
        local: null,
        descricao: null,
        lembretes_minutos: null,
        videochamada: false,
        convidados: [],
      });
      return { texto: "", recusou: false };
    });
    w.contasProprias.set(ERIC.telefone, { email: "eric@m4gestaofitness.com.br", calendarId: "eric@m4gestaofitness.com.br" });
    await processarMensagem(msg("marca dentista amanhã às 15h", ERIC.telefone), w.deps);
    expect(contextos[0]).toContain("Agenda: a PRÓPRIA desta pessoa (eric@m4gestaofitness.com.br)");
    expect(contextos[0]).toContain("Pode mandar recados e convites a outras pessoas: não");
    await processarMensagem(msg("sim", ERIC.telefone), w.deps);
    expect(w.agendaPropria.criarEvento.mock.calls[0][0]).toBe("eric@m4gestaofitness.com.br");
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.deps.agendaDa).toHaveBeenCalledWith(ERIC.telefone);
    expect(w.compromissos[0]).toMatchObject({ calendarId: "eric@m4gestaofitness.com.br", contaTelefone: ERIC.telefone, criadoPorTelefone: ERIC.telefone });
  });

  it("remarcar usa a conta em que o compromisso foi criado", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_remarcacao", { compromisso_id: "11111111-1111-4111-8111-111111111111", novo_inicio: "2026-10-09T15:00", novo_fim: "2026-10-09T16:00" });
      return { texto: "", recusou: false };
    });
    w.contasProprias.set(ERIC.telefone, { email: "eric@m4gestaofitness.com.br", calendarId: "eric@m4gestaofitness.com.br" });
    w.compromissos.push({
      id: "11111111-1111-4111-8111-111111111111",
      googleEventId: "ev-dentista",
      calendarId: "eric@m4gestaofitness.com.br",
      contaTelefone: ERIC.telefone,
      titulo: "Dentista",
      inicio: new Date("2026-10-08T18:00:00.000Z"),
      fim: new Date("2026-10-08T19:00:00.000Z"),
      local: null,
      criadoPorTelefone: ERIC.telefone,
      lembretesMinutos: null,
      criadoEm: AGORA,
    });
    await processarMensagem(msg("passa o dentista para sexta", ERIC.telefone), w.deps);
    await processarMensagem(msg("sim", ERIC.telefone), w.deps);
    expect(w.agendaPropria.moverEvento).toHaveBeenCalledWith("eric@m4gestaofitness.com.br", "ev-dentista", "2026-10-09T15:00", "2026-10-09T16:00");
    expect(w.agenda.moverEvento).not.toHaveBeenCalled();
  });

  it("o dono, na agenda do M4, não vê nem mexe nos compromissos da agenda própria de ninguém", async () => {
    let lista = "";
    const w = mundo(async (e) => {
      lista = (await e.executar("listar_compromissos_do_assessor", { inicio: "2026-10-08T00:00", fim: "2026-10-10T00:00" })).conteudo;
      return { texto: "", recusou: false };
    });
    w.compromissos.push({
      id: "c-eric",
      googleEventId: "ev-dentista",
      calendarId: "eric@m4gestaofitness.com.br",
      contaTelefone: ERIC.telefone,
      titulo: "Dentista",
      inicio: new Date("2026-10-08T18:00:00.000Z"),
      fim: new Date("2026-10-08T19:00:00.000Z"),
      local: null,
      criadoPorTelefone: ERIC.telefone,
      lembretesMinutos: null,
      criadoEm: AGORA,
    });
    await processarMensagem(msg("o que o assessor marcou?"), w.deps);
    expect(lista).not.toContain("Dentista");
  });

  it("quem tem a própria lista os compromissos DA PRÓPRIA — não os da agenda do M4", async () => {
    let lista = "";
    const w = mundo(async (e) => {
      lista = (await e.executar("listar_compromissos_do_assessor", { inicio: "2026-10-08T00:00", fim: "2026-10-10T00:00" })).conteudo;
      return { texto: "", recusou: false };
    });
    w.contasProprias.set(ERIC.telefone, { email: "eric@m4gestaofitness.com.br", calendarId: "eric@m4gestaofitness.com.br" });
    const base = {
      inicio: new Date("2026-10-08T18:00:00.000Z"),
      fim: new Date("2026-10-08T19:00:00.000Z"),
      local: null,
      criadoPorTelefone: ERIC.telefone,
      lembretesMinutos: null,
      criadoEm: AGORA,
    };
    w.compromissos.push(
      { ...base, id: "c-m4", googleEventId: "ev-m4", calendarId: "agenda-m4", contaTelefone: null, titulo: "Na do M4" },
      { ...base, id: "c-eric", googleEventId: "ev-eric", calendarId: "eric@m4gestaofitness.com.br", contaTelefone: ERIC.telefone, titulo: "Na própria" },
    );
    await processarMensagem(msg("o que o assessor marcou?", ERIC.telefone), w.deps);
    expect(lista).toContain("Na própria");
    expect(lista).not.toContain("Na do M4");
  });

  it("«desconectar minha agenda»: desliga, e quem não tinha ouve isso", async () => {
    const w = mundo(async () => ({ texto: "", recusou: false }));
    w.contasProprias.set(ERIC.telefone, { email: "eric@m4gestaofitness.com.br", calendarId: "eric@m4gestaofitness.com.br" });
    await processarMensagem(msg("desconectar minha agenda", ERIC.telefone), w.deps);
    expect(w.enviados[0].texto).toBe(TEXTOS.agendaDesconectada);
    await processarMensagem(msg("desconectar minha agenda", ERIC.telefone), w.deps);
    expect(w.enviados[1].texto).toBe(TEXTOS.semAgendaPropria);
  });
});

describe("a voz do Matheus IV nas mensagens do sistema", () => {
  const criar: Proposta = { ...PROPOSTA };
  it("o cabeçalho chama pelo nome quando a IA não escreveu nada; o resumo e a pergunta são literais", () => {
    expect(mensagemDeConfirmacao("Gustavo Medeiros", "", criar, "*Reunião com contador*\nquinta, 08/10, das 15h às 16h")).toBe(
      "Gustavo, confira antes de eu marcar:\n\n*Reunião com contador*\nquinta, 08/10, das 15h às 16h\n\nPosso marcar? Responda *sim* ou *não*.",
    );
    expect(mensagemDeConfirmacao("Gustavo", "Combinado.", criar, "x")).toBe("Combinado.\n\nConfira antes de eu marcar:\n\nx\n\nPosso marcar? Responda *sim* ou *não*.");
    const cancelar: Proposta = { acao: "cancelar", compromissoId: "c1", titulo: "X", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00" };
    expect(mensagemDeConfirmacao("Gustavo", "", cancelar, "x")).toContain("Posso cancelar? Responda *sim* ou *não*.");
    // 08/12: a frase da IA que só repete o pedido de confirmação sai; a que acrescenta, fica.
    expect(mensagemDeConfirmacao("Gustavo Medeiros", "O cancelamento da reunião com o Brendon está aguardando o seu «sim».", cancelar, "x")).toBe(
      "Gustavo, confira antes de eu cancelar:\n\nx\n\nPosso cancelar? Responda *sim* ou *não*.",
    );
    expect(mensagemDeConfirmacao("Gustavo", "Confirma pra mim?", cancelar, "x")).toMatch(/^Gustavo, confira/);
    expect(mensagemDeConfirmacao("Gustavo", "A Simone já tinha pedido isso.", cancelar, "x")).toMatch(/^A Simone já tinha pedido isso\.\n\nConfira/);
  });

  it("o que a IA escreve passa pelo conversor antes de sair", async () => {
    const w = mundo(async () => ({ texto: "## Amanhã\n- **banco** às 10h", recusou: false }));
    await processarMensagem(msg("o que tenho amanhã?"), w.deps);
    expect(w.enviados[0].texto).toBe("Amanhã\n• *banco* às 10h");
  });

  it("depois do «sim» de um compromisso sem lembrete, não promete lembrete", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_compromisso", {
        titulo: "Reunião com contador",
        inicio: "2026-10-08T15:00",
        fim: "2026-10-08T16:00",
        local: null,
        descricao: null,
        lembretes_minutos: [],
        videochamada: false,
        convidados: [],
      });
      return { texto: "", recusou: false };
    });
    await processarMensagem(msg("marca sem lembrete"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados[1].texto).toBe("Pronto, marquei: *Reunião com contador*, quinta, 08/10, das 15h às 16h.");
  });
});

describe("reunião com quem é de fora — do «sim» do dono ao botão de quem foi convidado", () => {
  const JOAO = "5511988887777";
  const CONVITE = "00000000-0000-4000-8000-000000000001";
  /** O modelo faz o que as instruções pedem; o que ele chama é o próximo da fila. */
  function mundoDoConvite() {
    const fila: [string, unknown][] = [];
    const w = mundo(async (e) => {
      const [nome, entrada] = fila.shift() ?? ["propor_reuniao_externa", reuniao()];
      await e.executar(nome, entrada);
      return { texto: "", recusou: false };
    });
    return { ...w, fila };
  }
  const reuniao = (o: Record<string, unknown> = {}) => ({
    pessoa: "João Silva",
    telefone: "(11) 98888-7777",
    titulo: null,
    inicio: "2026-10-08T10:00",
    fim: "2026-10-08T11:00",
    local: null,
    descricao: null,
    videochamada: true,
    ...o,
  });
  const botao = (acao: "sim" | "nao" | "parar", de = JOAO): MensagemRecebida => ({
    ...msg(acao === "sim" ? "Confirmo" : acao === "nao" ? "Não posso" : "Não receber mais", de),
    tipo: "interactive",
    botaoId: `conv:${CONVITE}:${acao}`,
  });
  /** O dono pede, diz «sim», o envio direto falha (vai o link) e o João toca no link. */
  async function convidado() {
    const w = mundoDoConvite();
    w.falhaConvite.on = true;
    await processarMensagem(msg("marca com o João Silva amanhã às 10h, online"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    await processarMensagem(msg(mensagemDoLink("ABC123"), JOAO), w.deps);
    return w;
  }

  it("antes do «sim», nada; no «sim», o evento [a confirmar] e o Matheus IV escreve direto ao João, com os botões", async () => {
    const w = mundoDoConvite();
    await processarMensagem(msg("marca com o João Silva amanhã às 10h, online"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.convites).toHaveLength(0);
    expect(w.enviados[0].texto).toContain("Posso marcar e chamar João para confirmar? Responda *sim* ou *não*.");
    expect(w.convitesDiretos).toHaveLength(0);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento.mock.calls[0][1]).toMatchObject({ titulo: `${A_CONFIRMAR}Reunião com João Silva`, videochamada: true, convidados: [] });
    expect(w.compromissos[0]).toMatchObject({ titulo: "Reunião com João Silva", criadoPorTelefone: GUSTAVO.telefone });
    expect(w.convitesDiretos).toEqual([
      {
        para: JOAO,
        corpo:
          "Olá, João! Prazer, eu sou o Matheus IV e cuido da agenda de Gustavo, da M4 Gestão Fitness.\n\n" +
          "Gustavo gostaria de confirmar uma reunião com você para quinta, 08/10, das 10h às 11h, online. Você confirma?",
        params: ["João", "Gustavo", "quinta, 08/10, das 10h às 11h, online"],
        ids: [`conv:${CONVITE}:sim`, `conv:${CONVITE}:nao`, `conv:${CONVITE}:parar`],
      },
    ]);
    expect(w.convites[0]).toMatchObject({ codigo: "ABC123", compromissoId: "c1", estado: "enviado" });
    expect(w.externos[0]).toMatchObject({ telefone: JOAO, apresentadoEm: AGORA });
    expect(w.enviados[1]).toEqual({
      para: GUSTAVO.telefone,
      texto:
        "Pronto, marquei como *a confirmar*: *Reunião com João Silva*, quinta, 08/10, das 10h às 11h.\n" +
        "Já mandei o convite para João pelo WhatsApp, com os botões para confirmar. Te aviso quando responder.",
    });
    // O João toca em «Confirmo» no convite (payload do template): confirma, e o número dele fica guardado.
    await processarMensagem(botao("sim"), w.deps);
    expect(w.convites[0].estado).toBe("confirmado");
    expect(w.externos[0].waId).toBe(JOAO);
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("alguém da equipe SEM e-mail (08/12): convite pelo WhatsApp sem a apresentação, e o «Confirmo» dele vale", async () => {
    const w = mundoDoConvite();
    w.m4[1].email = null;
    w.fila.push(["propor_reuniao_externa", reuniao({ pessoa: "Eric", telefone: null })]);
    await processarMensagem(msg("marca com o Eric amanhã às 10h, online"), w.deps);
    expect(w.enviados[0].texto).toContain("com Eric Souza (final 0010), do M4 sem e-mail no cadastro — convite pelo WhatsApp");
    expect(w.enviados[0].texto).not.toContain("se apresenta");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.convitesDiretos).toHaveLength(1);
    expect(w.convitesDiretos[0].para).toBe(ERIC.telefone);
    expect(w.convitesDiretos[0].corpo).not.toContain("Prazer");
    // O Eric fala com o Matheus IV, mas o botão do convite responde como a quem é de fora.
    await processarMensagem(botao("sim", ERIC.telefone), w.deps);
    expect(w.convites[0].estado).toBe("confirmado");
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("passo a passo (07/12): online ou presencial → qual lugar → quem vai até quem, com botões; depois o resumo e o «sim»", async () => {
    const w = mundoDoConvite();
    w.fila.push(["propor_reuniao_externa", reuniao({ videochamada: null, deslocamento: null })]);
    await processarMensagem(msg("marca com o João Silva amanhã às 10h"), w.deps);
    const modo = w.botoes.at(-1)!;
    expect(modo.corpo).toBe("A reunião com João é online ou presencial?");
    const pend = /^etapa:([0-9a-f-]{36}):online$/.exec(modo.ids[0])![1];
    expect(modo.ids).toEqual([`etapa:${pend}:online`, `etapa:${pend}:presencial`]);
    // «sim» antes de responder não marca nada.
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados.at(-1)!.texto).toBe("Antes do «sim», falta responder a pergunta acima.");
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    await processarMensagem({ ...msg("Presencial"), tipo: "interactive", botaoId: `etapa:${pend}:presencial` }, w.deps);
    expect(w.enviados.at(-1)!.texto).toBe("*Qual lugar?*\n_Escreva o endereço ou mande a localização pelo 📎._");
    await processarMensagem(
      { ...msg("📍 Localização: Café Lema"), tipo: "location", localizacao: { latitude: -23.5, longitude: -46.6, nome: "Café Lema", endereco: "R. Augusta, 2100" } },
      w.deps,
    );
    const quem = w.botoes.at(-1)!;
    expect(quem.corpo).toBe("Em Café Lema — R. Augusta, 2100. Quem vai até quem?");
    const pend2 = /^etapa:([0-9a-f-]{36}):eu_vou$/.exec(quem.ids[0])![1];
    expect(quem.ids).toEqual([`etapa:${pend2}:eu_vou`, `etapa:${pend2}:ele_vem`, `etapa:${pend2}:encontro`]);
    await processarMensagem({ ...msg("Nos encontramos lá"), tipo: "interactive", botaoId: `etapa:${pend2}:encontro` }, w.deps);
    const resumo = w.enviados.at(-1)!.texto;
    expect(resumo).toContain("local: Café Lema — R. Augusta, 2100\nVocês se encontram lá.");
    expect(resumo).toContain("▸ *João*, 1h30 antes: lembrete com Google Maps e Waze");
    expect(resumo).toContain("▸ *Você*, 1h30 antes: «Hora de sair», com Google Maps e Waze");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento.mock.calls[0][1]).toMatchObject({ local: "Café Lema — R. Augusta, 2100", videochamada: false });
    expect(w.convites[0]).toMatchObject({ deslocamento: "encontro", aguardaEndereco: false });
    // Botão de etapa velho, depois do «sim»: não faz nada.
    const antes = w.enviados.length;
    await processarMensagem({ ...msg("Eu vou até ele"), tipo: "interactive", botaoId: `etapa:${pend2}:eu_vou` }, w.deps);
    expect(w.enviados.length).toBe(antes + 1);
    expect(w.convites).toHaveLength(1);
  });

  it("«no escritório dele» sem endereço → «Pergunte a ele»: o convite diz que o dono vai, e o endereço do João vira o local", async () => {
    const w = mundoDoConvite();
    const gravarEnderecoDoConvite = vi.fn(async () => {});
    w.deps.gravarEnderecoDoConvite = gravarEnderecoDoConvite;
    w.fila.push(["propor_reuniao_externa", reuniao({ videochamada: false, deslocamento: "eu_vou" })]);
    await processarMensagem(msg("marca com o João Silva amanhã às 10h no escritório dele"), w.deps);
    const end = w.botoes.at(-1)!;
    expect(end.corpo).toContain("Qual o endereço de João?");
    const pend = /^etapa:([0-9a-f-]{36}):mando$/.exec(end.ids[0])![1];
    expect(end.ids).toEqual([`etapa:${pend}:mando`, `etapa:${pend}:pedir`]);
    await processarMensagem({ ...msg("Pergunte a ele"), tipo: "interactive", botaoId: `etapa:${pend}:pedir` }, w.deps);
    const resumo = w.enviados.at(-1)!.texto;
    expect(resumo).toContain("local: o endereço de João (eu pergunto a João)\nVocê vai até João.");
    expect(resumo).toContain("depois do «Confirmo», eu peço o endereço");
    expect(resumo).toContain("▸ *João*, 1 h antes: lembrete, sem rota");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.convites[0]).toMatchObject({ deslocamento: "dono_vai", aguardaEndereco: true });
    expect(w.convitesDiretos[0].params[2]).toBe("quinta, 08/10, das 10h às 11h, presencial (Gustavo vai até você)");
    // O João confirma: além do obrigado, o pedido do endereço — sem prometer link de reunião online.
    await processarMensagem(botao("sim"), w.deps);
    expect(w.enviados.slice(-2)).toEqual([
      { para: JOAO, texto: "Obrigado, João! Vou avisar Gustavo." },
      { para: JOAO, texto: "João, para Gustavo chegar até você: me manda a localização pelo 📎 (Localização), ou escreve o endereço." },
    ]);
    // «Ok» não é endereço: vai ao dono como sempre. O endereço, sim.
    await processarMensagem(msg("Ok, combinado", JOAO), w.deps);
    expect(gravarEnderecoDoConvite).not.toHaveBeenCalled();
    await processarMensagem(msg("Rua Tuiuti, 1200 - Tatuapé", JOAO), w.deps);
    expect(gravarEnderecoDoConvite).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: CONVITE }), "c1", "Rua Tuiuti, 1200 - Tatuapé");
    expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: "Recebi, João! Vou avisar Gustavo." });
    expect(w.deps.enviarRecado).toHaveBeenLastCalledWith(
      { telefone: GUSTAVO.telefone, nome: "Gustavo" },
      "João Silva",
      "mandou o endereço: Rua Tuiuti, 1200 - Tatuapé",
      "Gustavo, João Silva mandou o endereço para *Reunião com João Silva*, quinta, 08/10, das 10h às 11h: Rua Tuiuti, 1200 - Tatuapé. Ficou na agenda; a rota sai 1h30 antes.",
      true,
    );
  });

  it("o envio direto falha (template não aprovado): o dono recebe o link, como antes", async () => {
    const w = mundoDoConvite();
    w.falhaConvite.on = true;
    await processarMensagem(msg("marca com o João Silva amanhã às 10h, online"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.convites[0].estado).toBe("aguardando_contato");
    expect(w.externos[0].apresentadoEm).toBeNull();
    expect(w.enviados[1].texto).toBe(
      "Pronto, marquei como *a confirmar*: *Reunião com João Silva*, quinta, 08/10, das 10h às 11h.\n" +
        "Não consegui mandar o convite direto para João agora.\n" +
        `Mande este link para João, do seu WhatsApp:\n${linkDeConvite("+55 11 4000-0000", "ABC123")}\n` +
        "Quando João tocar no link e enviar a mensagem, eu peço a confirmação. Te aviso quando responder.",
    );
    expect(w.enviados.filter((e) => e.para === JOAO)).toHaveLength(0);
  });

  it("quem pediu «não receber mais» não recebe o convite direto: o dono recebe o link", async () => {
    const w = mundoDoConvite();
    await processarMensagem(msg("marca com o João Silva amanhã às 10h, online"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    await processarMensagem(botao("parar"), w.deps);
    w.fila.push(["propor_reuniao_externa", reuniao({ inicio: "2026-10-09T10:00", fim: "2026-10-09T11:00" })]);
    await processarMensagem(msg("marca outra com o João sexta"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.convitesDiretos).toHaveLength(1);
    expect(w.enviados.at(-1)?.texto).toContain("João pediu para não receber mensagens do Matheus IV, então não escrevi.");
    expect(w.enviados.at(-1)?.texto).toContain("Mande este link para João");
  });

  it("o João toca no link: o Matheus IV se apresenta (só na primeira vez) e manda os botões — sem passar pela IA", async () => {
    const w = await convidado();
    expect(w.conversar).toHaveBeenCalledOnce(); // só o pedido do dono
    expect(w.botoes).toEqual([
      {
        para: JOAO,
        corpo:
          "Olá, João! Prazer, eu sou o Matheus IV e cuido da agenda de Gustavo, da M4 Gestão Fitness.\n\n" +
          "Gustavo gostaria de confirmar uma reunião com você para quinta, 08/10, das 10h às 11h, online. Você confirma?",
        ids: [`conv:${CONVITE}:sim`, `conv:${CONVITE}:nao`, `conv:${CONVITE}:parar`],
      },
    ]);
    expect(w.convites[0].estado).toBe("enviado");
    expect(w.externos[0]).toMatchObject({ waId: JOAO, apresentadoEm: AGORA });
    // tocou de novo no link: os botões voltam, sem a apresentação
    await processarMensagem(msg(mensagemDoLink("ABC123"), JOAO), w.deps);
    expect(w.botoes[1].corpo).not.toContain("Sou o Matheus IV");
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("o número sem o nono dígito é o João: os botões vão para o número de onde veio", async () => {
    const w = mundoDoConvite();
    await processarMensagem(msg("marca com o João"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    await processarMensagem(msg(mensagemDoLink("ABC123"), "551188887777"), w.deps);
    expect(w.botoes[0].para).toBe("551188887777");
    expect(w.externos[0].waId).toBe("551188887777");
  });

  it("«Confirmo»: o convite fica confirmado, o título perde o [a confirmar] e o dono é avisado — uma vez só", async () => {
    const w = await convidado();
    await processarMensagem(botao("sim"), w.deps);
    expect(w.convites[0].estado).toBe("confirmado");
    expect(w.agenda.renomearEvento).toHaveBeenCalledExactlyOnceWith("agenda-m4", "ev-novo", "Reunião com João Silva");
    expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: "Obrigado, João! Vou avisar Gustavo. Mando o link da reunião meia hora antes." });
    expect(w.deps.enviarRecado).toHaveBeenCalledExactlyOnceWith(
      { telefone: GUSTAVO.telefone, nome: "Gustavo" },
      "João Silva",
      "confirmou presença em Reunião com João Silva.",
      "Gustavo, João Silva confirmou presença em *Reunião com João Silva*, quinta, 08/10, das 10h às 11h.",
      true,
    );
    // tocou duas vezes: responde de novo, mas o dono não recebe outro aviso
    await processarMensagem(botao("sim"), w.deps);
    expect(w.deps.enviarRecado).toHaveBeenCalledOnce();
    expect(w.agenda.renomearEvento).toHaveBeenCalledOnce();
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("confirmou e depois «Não posso»: o [a confirmar] volta ao título e o dono é avisado", async () => {
    const w = await convidado();
    await processarMensagem(botao("sim"), w.deps);
    await processarMensagem(botao("nao"), w.deps);
    expect(w.convites[0].estado).toBe("recusado");
    expect(w.agenda.renomearEvento).toHaveBeenLastCalledWith("agenda-m4", "ev-novo", `${A_CONFIRMAR}Reunião com João Silva`);
    expect(vi.mocked(w.deps.enviarRecado).mock.calls.at(-1)?.[3]).toBe(
      "Gustavo, João Silva não pode em *Reunião com João Silva*, quinta, 08/10, das 10h às 11h. A reunião continua na sua agenda como a confirmar; quer remarcar ou cancelar?",
    );
  });

  it("o link encaminhado para outro número não vale; botão do convite de outra pessoa não faz nada", async () => {
    const w = await convidado();
    await processarMensagem(msg(mensagemDoLink("ABC123"), "5521977776666"), w.deps);
    expect(w.enviados.at(-1)).toEqual({ para: "5521977776666", texto: TEXTO_CONVITE_DE_OUTRO_NUMERO });
    expect(w.botoes).toHaveLength(1);
    // a Marta é contato de fora, mas o convite é do João
    w.externos.push({ id: "e9", telefone: "5521977776666", nome: "Marta Lins", criadoPor: GUSTAVO.telefone, waId: null, apresentadoEm: AGORA, bloqueadoEm: null });
    await processarMensagem(botao("sim", "5521977776666"), w.deps);
    expect(w.convites[0].estado).toBe("enviado");
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("texto livre do João vai para o dono, nunca para a IA; número desconhecido sem código fica sem resposta", async () => {
    const w = await convidado();
    await processarMensagem(msg("Posso levar meu sócio?", JOAO), w.deps);
    expect(w.deps.enviarRecado).toHaveBeenCalledExactlyOnceWith(
      { telefone: GUSTAVO.telefone, nome: "Gustavo" },
      "João Silva",
      "mandou: Posso levar meu sócio?",
      "Gustavo, João Silva mandou: «Posso levar meu sócio?»",
      true,
    );
    expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: "Recebi, João. Vou repassar a Gustavo." });
    const antes = w.enviados.length;
    await processarMensagem(msg("me marca uma reunião com o Gustavo", "5531966665555"), w.deps);
    expect(w.entradas.at(-1)).toMatchObject({ estado: "ignorada", texto: null });
    expect(w.enviados).toHaveLength(antes);
    expect(w.conversar).toHaveBeenCalledOnce();
  });

  it("«Não receber mais»: bloqueia, e daí só o link traz a pessoa de volta", async () => {
    const w = await convidado();
    await processarMensagem(botao("parar"), w.deps);
    expect(w.externos[0].bloqueadoEm).toEqual(AGORA);
    expect(w.convites[0].estado).toBe("recusado");
    expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: "Certo, não vou mais enviar mensagens para este número." });
    expect(vi.mocked(w.deps.enviarRecado).mock.calls[0][3]).toContain("pediu para não receber mais mensagens do Matheus IV");
    // bloqueado: texto e botão ficam sem resposta, e o texto não é guardado
    const antes = w.enviados.length;
    await processarMensagem(msg("oi?", JOAO), w.deps);
    await processarMensagem(botao("sim"), w.deps);
    expect(w.enviados).toHaveLength(antes);
    expect(w.entradas.slice(-2)).toEqual([
      expect.objectContaining({ estado: "ignorada", texto: null }),
      expect.objectContaining({ estado: "ignorada", texto: null }),
    ]);
    expect(w.convites[0].estado).toBe("recusado");
    expect(w.deps.enviarRecado).toHaveBeenCalledOnce();
    // tocou no link de novo: aceitou falar com o Matheus IV outra vez
    await processarMensagem(msg(mensagemDoLink("ABC123"), JOAO), w.deps);
    expect(w.externos[0].bloqueadoEm).toBeNull();
    expect(w.botoes).toHaveLength(2);
  });

  it("«parar», «sair», «não quero mais», «pare» por TEXTO bloqueiam como o botão (o modelo _v2 não tem «Não receber mais»)", async () => {
    for (const texto of ["parar", "Sair", "Não quero mais.", "PARE!", "pare de me mandar mensagens"]) {
      const w = await convidado();
      await processarMensagem(msg(texto, JOAO), w.deps);
      expect(w.externos[0].bloqueadoEm).toEqual(AGORA);
      expect(w.convites[0].estado).toBe("recusado");
      expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: "Certo, não vou mais enviar mensagens para este número." });
      expect(vi.mocked(w.deps.enviarRecado).mock.calls[0][3]).toContain("pediu para não receber mais mensagens do Matheus IV");
      expect(vi.mocked(w.deps.enviarRecado).mock.calls[0][4]).toBe(true);
      expect(w.conversar).toHaveBeenCalledOnce(); // nunca vai para a IA
      // bloqueado: o texto seguinte fica sem resposta
      const antes = w.enviados.length;
      await processarMensagem(msg("oi?", JOAO), w.deps);
      expect(w.enviados).toHaveLength(antes);
    }
  });

  it("frase que só contém «sair» ou «parar» no meio não bloqueia: vai para o dono", async () => {
    const w = await convidado();
    await processarMensagem(msg("Não posso, vou sair mais cedo", JOAO), w.deps);
    expect(w.externos[0].bloqueadoEm).toBeNull();
    expect(vi.mocked(w.deps.enviarRecado).mock.calls[0][2]).toBe("mandou: Não posso, vou sair mais cedo");
  });

  it("cancelar avisa quem já falou com o Matheus IV; o convite fica cancelado e o link deixa de valer", async () => {
    const w = await convidado();
    await processarMensagem(botao("sim"), w.deps);
    w.fila.push(["propor_cancelamento", { compromisso_id: "c1" }]);
    await processarMensagem(msg("cancela a reunião com o João"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.aoExterno).toEqual([
      {
        para: JOAO,
        deNome: "Gustavo",
        texto: "precisou cancelar a reunião de quinta, 08/10, das 10h às 11h.",
        livre: "João, Gustavo precisou cancelar a reunião de quinta, 08/10, das 10h às 11h.",
      },
    ]);
    expect(w.enviados.at(-1)?.texto).toBe("Pronto, cancelei: *Reunião com João Silva*, que era quinta, 08/10, das 10h às 11h. Avisei João Silva.");
    expect(w.convites[0].estado).toBe("cancelado");
    await processarMensagem(msg(mensagemDoLink("ABC123"), JOAO), w.deps);
    expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: TEXTO_REUNIAO_CANCELADA });
    await processarMensagem(botao("sim"), w.deps);
    expect(w.convites[0].estado).toBe("cancelado");
  });

  it("remarcar online com o João, que já falou com o Matheus IV (07/12): volta a «a confirmar» e ele reconfirma o horário novo", async () => {
    const w = await convidado();
    w.falhaConvite.on = false;
    w.fila.push(["propor_remarcacao", { compromisso_id: "c1", novo_inicio: "2026-10-09T15:00", novo_fim: "2026-10-09T16:00", novo_local: "" }]);
    await processarMensagem(msg("passa a reunião com o João para sexta às 15h"), w.deps);
    const resumo = w.enviados.at(-1)!.texto;
    expect(resumo).toContain("com link do Google Meet");
    expect(resumo).toContain("▸ *João*, agora: horário novo, com Confirmo / Não posso");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.convitesDiretos.at(-1)).toMatchObject({
      para: JOAO,
      modelo: "m4_reuniao_remarcada",
      corpo: "*Reunião remarcada*\n\nJoão, Gustavo precisou mudar a reunião para sexta, 09/10, das 15h às 16h, online.\n\nVocê confirma o novo horário?",
      ids: [`conv:${CONVITE}:sim`, `conv:${CONVITE}:nao`],
    });
    expect(w.agenda.renomearEvento).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), `${A_CONFIRMAR}Reunião com João Silva`);
    expect(w.convites[0]).toMatchObject({ estado: "enviado", linkEnviadoEm: null, cobradoEm: null });
    expect(w.enviados.at(-1)!.texto).toBe(
      "Pronto, remarquei como *a confirmar*: *Reunião com João Silva*, agora sexta, 09/10, das 15h às 16h. Mandei para João confirmar o horário novo.",
    );
    expect(w.aoExterno).toHaveLength(0);
  });

  it("remarcar presencial: «Continua assim?» → Outro lugar → Qual lugar → quem vai até quem; o local novo vai ao evento", async () => {
    const w = mundoDoConvite();
    w.fila.push(["propor_reuniao_externa", reuniao({ videochamada: false, local: "R. Augusta, 2100", deslocamento: "ele_vem" })]);
    await processarMensagem(msg("marca com o João Silva amanhã às 10h aqui na Augusta"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    await processarMensagem(botao("sim"), w.deps); // ele confirma
    w.deps.trocarLocalDoCompromisso = vi.fn(async () => {});
    w.fila.push(["propor_remarcacao", { compromisso_id: "c1", novo_inicio: "2026-10-09T15:00", novo_fim: "2026-10-09T16:00", novo_local: "" }]);
    await processarMensagem(msg("passa para sexta às 15h"), w.deps);
    const cont = w.botoes.at(-1)!;
    expect(cont.corpo).toBe("A reunião com João é em R. Augusta, 2100 (João vem até você). *Continua assim?*");
    const pend = /^etapa:([0-9a-f-]{36}):mesmo$/.exec(cont.ids[0])![1];
    expect(cont.ids).toEqual([`etapa:${pend}:mesmo`, `etapa:${pend}:outro`, `etapa:${pend}:virou_online`]);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados.at(-1)!.texto).toBe("Antes do «sim», falta responder a pergunta acima.");
    await processarMensagem({ ...msg("Outro lugar"), tipo: "interactive", botaoId: `etapa:${pend}:outro` }, w.deps);
    expect(w.enviados.at(-1)!.texto).toBe("*Qual lugar?*\n_Escreva o endereço ou mande a localização pelo 📎._");
    await processarMensagem(
      { ...msg("📍 Localização: Café Lema"), tipo: "location", localizacao: { latitude: -23.5, longitude: -46.6, nome: "Café Lema", endereco: "R. Augusta, 900" } },
      w.deps,
    );
    const quem = w.botoes.at(-1)!;
    expect(quem.corpo).toBe("Em Café Lema — R. Augusta, 900. Quem vai até quem?");
    const pend2 = /^etapa:([0-9a-f-]{36}):eu_vou$/.exec(quem.ids[0])![1];
    await processarMensagem({ ...msg("Nos encontramos lá"), tipo: "interactive", botaoId: `etapa:${pend2}:encontro` }, w.deps);
    const resumo = w.enviados.at(-1)!.texto;
    expect(resumo).toContain("local: Café Lema — R. Augusta, 900\nVocês se encontram lá.");
    expect(resumo).toContain("▸ *João*, agora: horário novo, com Confirmo / Não posso");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.trocarLocalEvento).toHaveBeenCalledWith(expect.anything(), expect.anything(), "Café Lema — R. Augusta, 900");
    expect(w.deps.trocarLocalDoCompromisso).toHaveBeenCalledWith("c1", "Café Lema — R. Augusta, 900");
    expect(w.convites[0]).toMatchObject({ estado: "enviado", deslocamento: "encontro" });
    expect(w.convitesDiretos.at(-1)!.corpo).toContain("para sexta, 09/10, das 15h às 16h, em Café Lema — R. Augusta, 900.");
  });

  it("cancelar com o João: «Sim, sem avisar» cancela e não manda nada a ele", async () => {
    const w = await convidado();
    await processarMensagem(botao("sim"), w.deps);
    w.fila.push(["propor_cancelamento", { compromisso_id: "c1" }]);
    await processarMensagem(msg("cancela a reunião com o João"), w.deps);
    const cartao = w.enviados.at(-1)!;
    expect(cartao.texto).toContain("▸ *João*, agora: o aviso de que a reunião foi cancelada");
    const pend = /^prop:([0-9a-f-]{36}):sim$/.exec(cartao.botoes![0])![1];
    expect(cartao.botoes).toEqual([`prop:${pend}:sim`, `etapa:${pend}:semaviso`, `prop:${pend}:nao`]);
    await processarMensagem({ ...msg("Sim, sem avisar"), tipo: "interactive", botaoId: `etapa:${pend}:semaviso` }, w.deps);
    expect(w.aoExterno).toHaveLength(0);
    expect(w.convites[0].estado).toBe("cancelado");
    expect(w.enviados.at(-1)!.texto).toBe("Pronto, cancelei: *Reunião com João Silva*, que era quinta, 08/10, das 10h às 11h. Não avisei João.");
  });

  it("quem nunca tocou no link não recebe a desmarcação (seria a mensagem a frio)", async () => {
    const w = mundoDoConvite();
    w.falhaConvite.on = true;
    await processarMensagem(msg("marca com o João"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    w.fila.push(["propor_cancelamento", { compromisso_id: "c1" }]);
    await processarMensagem(msg("cancela"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.aoExterno).toHaveLength(0);
    expect(w.convites[0].estado).toBe("cancelado");
    expect(w.enviados.at(-1)?.texto).toBe("Pronto, cancelei: *Reunião com João Silva*, que era quinta, 08/10, das 10h às 11h.");
  });

  it("o Google falha ao trocar o título: a confirmação vale, e a pessoa e o dono ficam sabendo", async () => {
    const w = await convidado();
    w.agenda.renomearEvento.mockRejectedValueOnce(new Error("Google: HTTP 503"));
    await processarMensagem(botao("sim"), w.deps);
    expect(w.convites[0].estado).toBe("confirmado");
    expect(w.enviados.at(-1)?.para).toBe(JOAO);
    expect(w.deps.enviarRecado).toHaveBeenCalledOnce();
    expect(w.entradas.at(-1)?.estado).toBe("respondida");
  });

  it("a reunião que já passou não se confirma", async () => {
    const w = await convidado();
    w.deps.agora = () => new Date("2026-10-08T15:00:00.000Z");
    await processarMensagem(botao("sim"), w.deps);
    expect(w.enviados.at(-1)).toEqual({ para: JOAO, texto: TEXTO_REUNIAO_PASSOU });
    expect(w.convites[0].estado).toBe("enviado");
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
  });

  it("o evento foi criado mas o convite falhou: diz a verdade, não «nada foi alterado»", async () => {
    const w = mundoDoConvite();
    w.deps.criarConvite = vi.fn(async () => {
      throw new Error("falhou");
    });
    await processarMensagem(msg("marca com o João"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento).toHaveBeenCalledOnce();
    expect(w.enviados.at(-1)?.texto).toBe(
      "Pronto, marquei como *a confirmar*: *Reunião com João Silva*, quinta, 08/10, das 10h às 11h.\n" +
        "Mas não consegui criar o convite, e sem ele não há link: avise a pessoa por conta própria.",
    );
  });
});

describe("o cartão de contato, guardado pelo sistema — e juntar ao cadastro do M4", () => {
  const cartao = (nome: string, telefone: string, email: string | null = null, de = GUSTAVO.telefone): MensagemRecebida => ({
    ...msg(`Cartão de contato: ${nome}, telefone ${telefone}${email ? `, e-mail ${email}` : ""}`, de),
    tipo: "contacts",
    cartoes: [{ nome, telefones: [telefone], emails: email ? [email] : [] }],
  });

  it("o dono manda o cartão: o sistema guarda, diz o que fez antes da IA, e conta à IA", async () => {
    const w = mundo(async () => ({ texto: "Quer marcar algo com ele?", recusou: false }));
    await processarMensagem(cartao("Carlos Mendes", "+55 11 97777-5555", "carlos@empresa.com"), w.deps);
    expect(w.externos).toEqual([
      expect.objectContaining({ nome: "Carlos Mendes", telefone: "5511977775555", email: "carlos@empresa.com", criadoPor: GUSTAVO.telefone }),
    ]);
    expect(w.enviados[0].texto).toBe("Guardei o contato de *Carlos Mendes* (final 5555, carlos@empresa.com).\n\nQuer marcar algo com ele?");
    expect(w.conversar.mock.calls[0][0].contexto).toContain("O SISTEMA já tratou o cartão de contato desta mensagem");
  });

  it("cartão de alguém do M4 não vira contato de fora; sem a chave, o cartão não é guardado", async () => {
    const w = mundo(async () => ({ texto: "", recusou: false }));
    await processarMensagem(cartao("Leila", "+55 11 99999-0011"), w.deps);
    expect(w.externos).toHaveLength(0);
    expect(w.enviados[0].texto).toBe("*Leila Prado* já está no M4 (final 0011): uso o cadastro do M4.");
    await processarMensagem(cartao("Carlos Mendes", "+55 11 97777-5555", null, ERIC.telefone), w.deps);
    expect(w.externos).toHaveLength(0);
    expect(w.conversar.mock.calls[1][0].contexto).toContain("Contatos e reuniões com quem é de fora do M4: não");
  });

  it("juntar: a IA propõe, o «sim» junta — e daí o contato sai das buscas de fora", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_conciliacao", { id: "e1", pessoa: null });
      return { texto: "", recusou: false };
    });
    w.externos.push({ id: "e1", telefone: "5521955554444", nome: "E. Souza", criadoPor: GUSTAVO.telefone, waId: null, apresentadoEm: null, bloqueadoEm: null, email: "eric@m4.test", naoE: [] });
    await processarMensagem(msg("o E. Souza dos meus contatos é o Eric daqui"), w.deps);
    expect(w.enviados[0].texto).toContain("e *Eric Souza*, do M4, têm o mesmo e-mail.");
    expect(w.enviados[0].texto).toContain("Posso juntar? Responda *sim* ou *não*.");
    expect(w.deps.vincularExterno).not.toHaveBeenCalled();
    await processarMensagem(msg("sim"), w.deps);
    expect(w.deps.vincularExterno).toHaveBeenCalledWith("e1", `perfil:${PERFIL_ERIC}`);
    expect(w.enviados[1].texto).toBe("Pronto, juntei: *E. Souza* agora é *Eric Souza*, do M4. Daqui em diante uso o cadastro do M4.");
  });

  it("«não» a juntar fica guardado: não são a mesma pessoa, e não se pergunta de novo", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_conciliacao", { id: "e1", pessoa: null });
      return { texto: "", recusou: false };
    });
    w.externos.push({ id: "e1", telefone: "5521955554444", nome: "E. Souza", criadoPor: GUSTAVO.telefone, waId: null, apresentadoEm: null, bloqueadoEm: null, email: "eric@m4.test", naoE: [] });
    await processarMensagem(msg("junta o E. Souza"), w.deps);
    await processarMensagem(msg("não"), w.deps);
    expect(w.deps.recusarConciliacao).toHaveBeenCalledWith("e1", `perfil:${PERFIL_ERIC}`);
    expect(w.enviados[1].texto).toBe(TEXTOS.naoConcilia);
    expect(w.deps.vincularExterno).not.toHaveBeenCalled();
  });

  it("a pergunta de juntar vale só para a resposta seguinte: mudou de assunto, o «sim» depois não junta", async () => {
    const w = mundo();
    w.pendencias.push({
      id: "p1",
      telefone: GUSTAVO.telefone,
      proposta: {
        acao: "conciliar",
        externo: { id: "e1", nome: "E. Souza", telefone: "5521955554444" },
        pessoa: { chave: `perfil:${PERFIL_ERIC}`, nome: "Eric Souza" },
        motivo: "email",
        mesmoNome: false,
      },
      resumo: "R",
      expiraEm: new Date(AGORA.getTime() + 3_600_000),
      estado: "aguardando",
    });
    await processarMensagem(msg("anota: ligar para o banco"), w.deps);
    expect(w.pendencias[0].estado).toBe("descartada");
    expect(w.conversar.mock.calls[0][0].contexto).toContain("Nenhuma proposta aguardando confirmação.");
    await processarMensagem(msg("sim"), w.deps);
    expect(w.deps.vincularExterno).not.toHaveBeenCalled();
  });
});

describe("a mesma pessoa de fora na agenda de duas pessoas do M4", () => {
  const JOAO = "5511988887777";
  const CONV_G = "00000000-0000-4000-8000-0000000000a1";
  const CONV_E = "00000000-0000-4000-8000-0000000000a2";
  function mundoDeDois() {
    const w = mundo();
    const linha = (id: string, criadoPor: string): Externo => ({ id, telefone: JOAO, nome: "João Silva", criadoPor, waId: JOAO, apresentadoEm: AGORA, bloqueadoEm: null });
    w.externos.push(linha("eg", GUSTAVO.telefone), linha("ee", ERIC.telefone));
    const reuniao = (id: string, por: string, titulo: string): CompromissoAssessor => ({
      id,
      googleEventId: `ev-${id}`,
      calendarId: "agenda-m4",
      titulo,
      inicio: new Date("2026-10-09T13:00:00.000Z"),
      fim: new Date("2026-10-09T14:00:00.000Z"),
      local: null,
      criadoPorTelefone: por,
      lembretesMinutos: null,
      criadoEm: AGORA,
      contaTelefone: null,
    });
    w.compromissos.push(reuniao("cg", GUSTAVO.telefone, "Com o Gustavo"), reuniao("ce", ERIC.telefone, "Com o Eric"));
    const convite = (id: string, externoId: string, compromissoId: string, criadoPor: string): Convite => ({
      id,
      codigo: id === CONV_G ? "GGG222" : "EEE333",
      externoId,
      compromissoId,
      criadoPor,
      estado: "enviado",
      linkEnviadoEm: null,
      cobradoEm: null,
      criadoEm: AGORA,
    });
    // o do Eric é o mais recente
    w.convites.push(convite(CONV_G, "eg", "cg", GUSTAVO.telefone), convite(CONV_E, "ee", "ce", ERIC.telefone));
    return w;
  }
  const botao = (conv: string, acao: "sim" | "nao" | "parar"): MensagemRecebida => ({ ...msg("x", JOAO), tipo: "interactive", botaoId: `conv:${conv}:${acao}` });

  it("o botão vale para o convite dele: confirma o do Eric e avisa o Eric — não o Gustavo", async () => {
    const w = mundoDeDois();
    await processarMensagem(botao(CONV_E, "sim"), w.deps);
    expect(w.convites.find((c) => c.id === CONV_E)?.estado).toBe("confirmado");
    expect(w.convites.find((c) => c.id === CONV_G)?.estado).toBe("enviado");
    expect(vi.mocked(w.deps.enviarRecado).mock.calls.map((c) => c[0].telefone)).toEqual([ERIC.telefone]);
  });

  it("o texto livre vai para quem convidou por último", async () => {
    const w = mundoDeDois();
    await processarMensagem(msg("Vou chegar 10 min atrasado", JOAO), w.deps);
    expect(vi.mocked(w.deps.enviarRecado).mock.calls.map((c) => c[0].telefone)).toEqual([ERIC.telefone]);
    expect(w.conversar).not.toHaveBeenCalled();
  });

  it("«não receber mais» é do telefone: vale nas duas agendas, e um contato novo do mesmo número já nasce bloqueado", async () => {
    const w = mundoDeDois();
    await processarMensagem(botao(CONV_G, "parar"), w.deps);
    expect(w.externos.map((e) => e.bloqueadoEm)).toEqual([AGORA, AGORA]);
    // o convite do Eric também não é mais atendido
    await processarMensagem(botao(CONV_E, "sim"), w.deps);
    expect(w.convites.find((c) => c.id === CONV_E)?.estado).toBe("enviado");
    const novo = await w.deps.salvarExterno({ nome: "João S.", telefone: JOAO, criadoPor: "5511999990011" });
    expect(novo.bloqueadoEm).toEqual(AGORA);
  });

  it("sem convite, guardar o cartão de alguém não abre conversa com ele", async () => {
    const w = mundo();
    w.externos.push({ id: "e1", telefone: JOAO, nome: "João Silva", criadoPor: GUSTAVO.telefone, waId: null, apresentadoEm: null, bloqueadoEm: null });
    await processarMensagem(msg("Oi, quem é?", JOAO), w.deps);
    expect(w.entradas.at(-1)).toMatchObject({ estado: "ignorada", texto: null });
    expect(w.enviados).toHaveLength(0);
    expect(w.deps.enviarRecado).not.toHaveBeenCalled();
  });
});

describe("🔴 as permissões de cada pessoa (assessor_permissoes)", () => {
  const comConvidado: Conversa = async (e) => {
    await e.executar("propor_compromisso", {
      titulo: PROPOSTA.titulo,
      inicio: PROPOSTA.inicio,
      fim: PROPOSTA.fim,
      local: null,
      descricao: null,
      lembretes_minutos: null,
      videochamada: false,
      convidados: ["Eric"],
    });
    return { texto: "", recusou: false };
  };

  it("sem nada gravado, tudo continua pedindo «sim»", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg("marca reunião com o contador amanhã às 15h"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.enviados[0].texto.endsWith("Posso marcar? Responda *sim* ou *não*.")).toBe(true);
  });

  it("«permitir» em marcar compromisso sem convidado: marca direto e avisa que foi pela permissão", async () => {
    const w = mundo(modeloQuePropoe);
    w.perms.valor = { agenda_criar: "permitir" };
    await processarMensagem(msg("marca reunião com o contador amanhã às 15h"), w.deps);
    expect(w.agenda.criarEvento).toHaveBeenCalledTimes(1);
    const resposta = w.enviados[0].texto;
    expect(resposta).not.toContain("Responda *sim*");
    expect(resposta).toContain("permissões");
    // A pendência existe e já foi resolvida: o registro fica.
    expect(w.pendencias).toHaveLength(1);
    expect(w.pendencias[0].estado).toBe("confirmada");
  });

  it("«permitir» não vale para compromisso COM convidado: o convite alcança outra pessoa", async () => {
    const w = mundo(comConvidado);
    w.perms.valor = { agenda_criar: "permitir" };
    await processarMensagem(msg("marca reunião com o Eric amanhã às 15h"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
  });

  it("«nunca»: a proposta não é gravada e o modelo recebe o aviso de ação desligada", async () => {
    let devolvido = "";
    const w = mundo(async (e) => {
      const r = await e.executar("propor_compromisso", {
        titulo: PROPOSTA.titulo,
        inicio: PROPOSTA.inicio,
        fim: PROPOSTA.fim,
        local: null,
        descricao: null,
        lembretes_minutos: null,
        videochamada: false,
        convidados: [],
      });
      devolvido = r.conteudo;
      return { texto: "Essa ação está desligada nas suas permissões.", recusou: false };
    });
    w.perms.valor = { agenda_criar: "nunca" };
    await processarMensagem(msg("marca reunião com o contador amanhã às 15h"), w.deps);
    expect(w.pendencias).toHaveLength(0);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(devolvido).toContain("desligou nas permissões");
    expect(w.enviados[0].texto).not.toContain("Responda *sim*");
  });

  it("leitura que falhou (`null`) vale o padrão: pede «sim»", async () => {
    const w = mundo(modeloQuePropoe);
    w.perms.valor = null;
    await processarMensagem(msg("marca reunião com o contador amanhã às 15h"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.pendencias[0].estado).toBe("aguardando");
  });
});

describe("🔴 os botões da proposta (o cartão do Muse, no WhatsApp)", () => {
  const ID1 = "00000000-0000-4000-8000-000000000001";
  const ID2 = "00000000-0000-4000-8000-000000000002";
  const toque = (id: string, titulo: string): MensagemRecebida => ({ ...msg(titulo), tipo: "interactive", botaoId: id });
  const pedido = "marca reunião com o contador amanhã às 15h";

  it("a proposta vai com Sim, Sim sempre e Não — os ids levam a pendência; o texto continua pedindo «sim»", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg(pedido), w.deps);
    expect(w.enviados[0].botoes).toEqual([`prop:${ID1}:sim`, `prop:${ID1}:sempre`, `prop:${ID1}:nao`]);
    expect(w.enviados[0].texto.endsWith("Responda *sim* ou *não*.")).toBe(true);
  });

  it("com convidado não há «Sim, sempre»: o convite alcança outra pessoa", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_compromisso", {
        titulo: PROPOSTA.titulo, inicio: PROPOSTA.inicio, fim: PROPOSTA.fim, local: null, descricao: null,
        lembretes_minutos: null, videochamada: false, convidados: ["Eric"],
      });
      return { texto: "", recusou: false };
    });
    await processarMensagem(msg("marca reunião com o Eric amanhã às 15h"), w.deps);
    const ultimo = w.enviados.at(-1)!;
    expect(w.pendencias[0]?.proposta).toMatchObject({ acao: "criar", convidados: [{ nome: expect.any(String) }] });
    expect(ultimo.botoes).toEqual([`prop:${ID1}:sim`, `prop:${ID1}:nao`]);
  });

  it("tocar no Sim executa a proposta gravada, sem passar pelo modelo", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg(pedido), w.deps);
    w.conversar.mockClear();
    await processarMensagem(toque(`prop:${ID1}:sim`, "Sim"), w.deps);
    expect(w.conversar).not.toHaveBeenCalled();
    expect(w.agenda.criarEvento).toHaveBeenCalledTimes(1);
  });

  it("tocar no Não descarta", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg(pedido), w.deps);
    await processarMensagem(toque(`prop:${ID1}:nao`, "Não"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.pendencias[0].estado).toBe("descartada");
  });

  it("o Sim de um cartão ANTIGO não confirma a proposta de agora (o título «Sim» não vale como texto)", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg(pedido), w.deps);
    await processarMensagem(msg(pedido), w.deps); // a segunda substitui a primeira
    await processarMensagem(toque(`prop:${ID1}:sim`, "Sim"), w.deps);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();
    expect(w.enviados.at(-1)!.texto).toBe(TEXTOS.botaoVencido);
    expect(w.pendencias.find((p) => p.id === ID2)?.estado).toBe("aguardando");
  });

  it("«Sim, sempre» marca, grava a permissão e o próximo compromisso sai direto", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg(pedido), w.deps);
    await processarMensagem(toque(`prop:${ID1}:sempre`, "Sim, sempre"), w.deps);
    expect(w.agenda.criarEvento).toHaveBeenCalledTimes(1);
    expect(w.perms.valor).toEqual({ agenda_criar: "permitir" });
    expect(w.enviados.at(-1)!.texto).toContain(TEXTOS.sempreGravado);
    await processarMensagem(msg(pedido), w.deps);
    expect(w.agenda.criarEvento).toHaveBeenCalledTimes(2);
    expect(w.enviados.at(-1)!.botoes).toBeUndefined();
  });

  it("«Sim, sempre» forjado numa ação que não aceita «permitir» não grava permissão — vale só como o «sim» daquela vez", async () => {
    const w = mundo(modeloQuePropoe);
    await processarMensagem(msg(pedido), w.deps);
    w.pendencias[0].proposta = { acao: "recado", para: { telefone: "5511900000000", nome: "Ana" }, texto: "oi" } as any;
    await processarMensagem(toque(`prop:${ID1}:sempre`, "Sim, sempre"), w.deps);
    expect(w.perms.valor).toEqual({});
  });

  it("a Meta recusou os botões: a mesma mensagem vai em texto", async () => {
    const w = mundo(modeloQuePropoe);
    w.falhaBotoes.on = true;
    await processarMensagem(msg(pedido), w.deps);
    expect(w.enviados).toHaveLength(2);
    expect(w.enviados[1].botoes).toBeUndefined();
    expect(w.enviados[1].texto).toBe(w.enviados[0].texto);
  });
});

describe("chamadas e «Para quando?» (05/12) — botões que não passam pela IA", () => {
  const ID = "11111111-2222-4333-8444-555555555555";
  const AVISO = "aaaaaaaa-2222-4333-8444-555555555555";
  const toque = (botaoId: string, titulo: string, de = GUSTAVO.telefone): MensagemRecebida => ({ ...msg(titulo, de), tipo: "interactive", botaoId });
  const pendencia = (o: Partial<Tarefa> = {}): Tarefa => ({
    id: ID,
    telefone: GUSTAVO.telefone,
    texto: "ligar para o banco",
    data: null,
    hora: null,
    recorrencia: null,
    ...o,
  });
  const naoChama: Conversa = async () => {
    throw new Error("a IA não devia ser chamada");
  };

  it("«já liguei pro banco» pela IA: 👍 na mensagem e nenhum texto; com mais coisa no turno, sai o texto também", async () => {
    const w = mundo(async (e) => {
      await e.executar("concluir_pendencia", { id: ID });
      return { texto: "Feito: ligar para o banco.", recusou: false };
    });
    w.tarefas.push(pendencia());
    await processarMensagem(msg("já liguei pro banco"), w.deps);
    expect(w.reacoes.map((r) => r.emoji)).toEqual(["👍"]);
    expect(w.enviados).toHaveLength(0);

    const misto = mundo(async (e) => {
      await e.executar("concluir_pendencia", { id: ID });
      await e.executar("listar_pendencias", {});
      return { texto: "Feito. Ainda falta: mandar a proposta.", recusou: false };
    });
    misto.tarefas.push(pendencia());
    await processarMensagem(msg("já liguei, o que falta?"), misto.deps);
    expect(misto.reacoes).toHaveLength(1);
    expect(misto.enviados[0].texto).toBe("Feito. Ainda falta: mandar a proposta.");
  });

  it("chegou outra mensagem dela antes da resposta: a resposta cita a que responde", async () => {
    const w = mundo(async () => ({ texto: "Sua agenda de hoje está livre.", recusou: false }));
    const enviar = vi.spyOn(w.deps, "enviar");
    w.comMaisNova();
    const m = msg("tenho algo hoje?");
    await processarMensagem(m, w.deps);
    expect(enviar).toHaveBeenCalledWith(GUSTAVO.telefone, "Sua agenda de hoje está livre.", m.wamid);
  });

  it("pendência sem data: anota, e o SISTEMA manda «Para quando?» com a lista das 5 opções", async () => {
    const w = mundo(async (e) => {
      await e.executar("anotar_pendencia", { texto: "ligar para o banco", data: null, hora: null, recorrencia: null, modo: "lembrar", perguntar_prazo: true });
      return { texto: "Anotei: ligar para o banco.", recusou: false };
    });
    await processarMensagem(msg("me lembra de ligar para o banco"), w.deps);
    expect(w.tarefas[0]).toMatchObject({ data: null, aguardaPrazo: true, modo: "lembrar" });
    expect(w.enviados[0].texto).toBe("Anotei: ligar para o banco.\n\n*Para quando?*\n_Escolha abaixo ou mande uma mensagem ou áudio com a data._");
    expect(w.enviados[0].lista).toEqual(["prazo:hoje:t1", "prazo:amanha:t1", "prazo:semana:t1", "prazo:sem:t1", "prazo:outra:t1"]);
  });

  it("com a data dita, não pergunta — mesmo que o modelo peça", async () => {
    const w = mundo(async (e) => {
      await e.executar("anotar_pendencia", { texto: "x", data: "2026-10-08", hora: null, recorrencia: null, modo: "prazo", perguntar_prazo: true });
      return { texto: "Anotado.", recusou: false };
    });
    await processarMensagem(msg("até amanhã mandar x"), w.deps);
    expect(w.tarefas[0]).toMatchObject({ data: "2026-10-08", aguardaPrazo: false });
    expect(w.enviados[0]).toEqual({ para: GUSTAVO.telefone, texto: "Anotado." });
  });

  it("«Esta semana» grava até sexta; «Hoje» e «Sem prazo» também — sem chamar a IA", async () => {
    const w = mundo(naoChama);
    w.tarefas.push(pendencia({ aguardaPrazo: true }));
    await processarMensagem(toque(`prazo:semana:${ID}`, "Esta semana"), w.deps);
    expect(w.tarefas[0]).toMatchObject({ data: "2026-10-09", aguardaPrazo: false });
    expect(w.enviados[0].texto).toBe("ligar para o banco\n*Prazo:* até sexta, 09/10.");
    await processarMensagem(toque(`prazo:sem:${ID}`, "Sem prazo"), w.deps);
    expect(w.tarefas[0].data).toBeNull();
    expect(w.enviados[1].texto).toBe("ligar para o banco\n*Sem prazo.* _Aparece no resumo da semana._");
    w.tarefas[0].modo = "lembrar";
    await processarMensagem(toque(`prazo:amanha:${ID}`, "Amanhã"), w.deps);
    expect(w.enviados[2].texto).toBe("ligar para o banco\n*Te lembro:* amanhã.");
    expect(w.conversar).not.toHaveBeenCalled();
  });

  it("«Outra data» pergunta; a resposta seguinte (texto ou áudio) chega à IA com a pendência no contexto", async () => {
    const w = mundo(async () => ({ texto: "Remarcada.", recusou: false }));
    w.tarefas.push(pendencia({ aguardaPrazo: true }));
    await processarMensagem(toque(`prazo:outra:${ID}`, "Outra data"), w.deps);
    expect(w.enviados[0].texto).toBe("*Qual a data?*\n_Pode escrever ou mandar um áudio, por exemplo: «até dia 20» ou «15 de janeiro»._");
    w.anteriores.push({ direcao: "saida", texto: w.enviados[0].texto });
    await processarMensagem(msg("até dia 20"), w.deps);
    const ctx = w.conversar.mock.calls[0][0].contexto;
    expect(ctx).toContain(`Pendência esperando a data`);
    expect(ctx).toContain(`id ${ID} — «ligar para o banco»`);
  });

  it("sem a pergunta logo antes, a pendência sem data não entra no contexto", async () => {
    const w = mundo(async () => ({ texto: "Oi.", recusou: false }));
    w.tarefas.push(pendencia({ aguardaPrazo: true }));
    w.anteriores.push({ direcao: "saida", texto: "Bom dia!" });
    await processarMensagem(msg("até dia 20"), w.deps);
    expect(w.conversar.mock.calls[0][0].contexto).not.toContain("Pendência esperando a data");
  });

  it("«Feito» fecha; «Lembrar em 1 h» remarca para daqui a 1 h; pendência de outra pessoa não muda", async () => {
    const w = mundo(naoChama);
    w.tarefas.push(pendencia({ data: "2026-10-07", hora: "14:00" }));
    await processarMensagem(toque(`p1h:${ID}`, "Lembrar em 1 h"), w.deps);
    expect(w.tarefas[0]).toMatchObject({ data: "2026-10-07", hora: "15:00" });
    expect(w.enviados[0].texto).toBe("*Combinado.* Te lembro às 15h:\nligar para o banco");
    await processarMensagem(toque(`pf:${ID}`, "Feito"), w.deps);
    expect(w.deps.atualizarTarefa).toHaveBeenLastCalledWith(ID, { estado: "feita" });
    // «Feito» vira 👍 no próprio toque, sem texto (decisão de 05/12).
    expect(w.reacoes).toEqual([{ para: GUSTAVO.telefone, wamid: expect.any(String), emoji: "👍" }]);
    expect(w.enviados).toHaveLength(1);

    const outro = mundo(naoChama);
    outro.tarefas.push(pendencia({ telefone: ERIC.telefone }));
    await processarMensagem(toque(`pf:${ID}`, "Feito"), outro.deps);
    expect(outro.deps.atualizarTarefa).not.toHaveBeenCalled();
    expect(outro.enviados[0].texto).toBe(TEXTOS.pendenciaFechada);
  });

  it("«Cancelar» (modelo _v2, 06/12): a pendência fica 'cancelada' (a linha não some), sem IA; recorrente avisa que as próximas também", async () => {
    const w = mundo(naoChama);
    w.tarefas.push(pendencia({ data: "2026-10-07", hora: "14:00" }));
    await processarMensagem(toque(`pc:${ID}`, "Cancelar"), w.deps);
    expect(w.deps.atualizarTarefa).toHaveBeenCalledExactlyOnceWith(ID, { estado: "cancelada" });
    expect(w.tarefas).toHaveLength(1);
    expect(w.enviados[0].texto).toBe("*Cancelei:* ligar para o banco");
    expect(w.conversar).not.toHaveBeenCalled();

    const r = mundo(naoChama);
    r.tarefas.push(pendencia({ data: "2026-10-07", hora: "14:00", recorrencia: "diaria" }));
    await processarMensagem(toque(`pc:${ID}`, "Cancelar"), r.deps);
    expect(r.deps.atualizarTarefa).toHaveBeenCalledExactlyOnceWith(ID, { estado: "cancelada" });
    expect(r.enviados[0].texto).toBe("*Cancelei:* ligar para o banco\n_As próximas vezes também._");

    const outro = mundo(naoChama);
    outro.tarefas.push(pendencia({ telefone: ERIC.telefone }));
    await processarMensagem(toque(`pc:${ID}`, "Cancelar"), outro.deps);
    expect(outro.deps.atualizarTarefa).not.toHaveBeenCalled();
    expect(outro.enviados[0].texto).toBe(TEXTOS.pendenciaFechada);
  });

  it("«Ver…» devolve a completa guardada — só a da própria pessoa; a da pendência volta com Feito e Lembrar em 1 h", async () => {
    const w = mundo(naoChama);
    w.avisos.push({ id: AVISO, telefone: GUSTAVO.telefone, tipo: "resumo_dia", chave: "2026-10-07", completo: "*Agenda de hoje · quarta, 07/10*\n\nNenhum compromisso hoje." });
    await processarMensagem(toque(`ver:${AVISO}`, "Ver agenda"), w.deps);
    expect(w.enviados[0].texto).toBe("*Agenda de hoje · quarta, 07/10*\n\nNenhum compromisso hoje.");

    const eric = mundo(naoChama);
    eric.avisos.push({ id: AVISO, telefone: GUSTAVO.telefone, tipo: "resumo_dia", chave: "2026-10-07", completo: "segredo" });
    await processarMensagem(toque(`ver:${AVISO}`, "Ver agenda", ERIC.telefone), eric.deps);
    expect(eric.enviados[0].texto).toBe(TEXTOS.avisoVencido);

    const p = mundo(naoChama);
    p.tarefas.push(pendencia({ data: "2026-10-07", hora: "14:00" }));
    p.avisos.push({ id: AVISO, telefone: GUSTAVO.telefone, tipo: "tarefa", chave: `${ID}|2026-10-07T14:00`, completo: "*Pendência · agora, 14h*\n\nligar para o banco" });
    await processarMensagem(toque(`ver:${AVISO}`, "Ver detalhes"), p.deps);
    expect(p.botoes[0]).toEqual({ para: GUSTAVO.telefone, corpo: "*Pendência · agora, 14h*\n\nligar para o banco", ids: [`pf:${ID}`, `p1h:${ID}`, `pc:${ID}`] });
  });
});

describe("«Qual destes?» — o lugar conferido no Google (05/12)", () => {
  const MARTIN = { nome: "Martin Bar", endereco: "R. Exemplo A, 120 - Tatuapé, São Paulo - SP" };
  const MARTINS = { nome: "Martin's Bar & Petiscos", endereco: "Av. Exemplo B, 2300 - Tatuapé, São Paulo - SP" };
  const propoeNoBar: Conversa = async (e) => {
    await e.executar("propor_compromisso", {
      titulo: "Aniversário da prima Emilly",
      inicio: PROPOSTA.inicio,
      fim: PROPOSTA.fim,
      local: "Martin Bar, Tatuapé",
      descricao: null,
      lembretes_minutos: null,
      videochamada: false,
      convidados: [],
    });
    return { texto: "", recusou: false };
  };
  const listaDe = (w: ReturnType<typeof mundo>) => w.enviados.at(-1)!.lista!;
  const toqueLista = (id: string, titulo: string): MensagemRecebida => ({ ...msg(titulo), tipo: "interactive", botaoId: id });

  it("dois lugares parecidos: vem a lista; escolher mostra o resumo com o endereço e o «sim»; o «sim» marca, manda a rota e o pino", async () => {
    const w = mundo(propoeNoBar);
    w.deps.buscarLugares = async () => [MARTIN, MARTINS];
    const locais: string[] = [];
    w.deps.enviarLocal = async (_p, endereco) => {
      locais.push(endereco);
      return { ok: true };
    };
    await processarMensagem(msg("aniversário da Emilly no Martin Bar, Tatuapé"), w.deps);
    expect(w.enviados[0].texto).toContain("*Qual destes?*");
    const ids = listaDe(w);
    expect(ids).toHaveLength(3);
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();

    // «sim» escrito antes de escolher não marca.
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados[1].texto).toContain("falta o lugar");
    expect(w.agenda.criarEvento).not.toHaveBeenCalled();

    await processarMensagem(toqueLista(ids[1], "Martin's Bar & Petiscos"), w.deps);
    expect(w.enviados[2].texto).toContain("local: Martin's Bar & Petiscos — Av. Exemplo B, 2300 - Tatuapé, São Paulo - SP");
    expect(w.enviados[2].botoes?.[0]).toMatch(/:sim$/);

    await processarMensagem(msg("sim"), w.deps);
    expect(w.agenda.criarEvento).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ local: "Martin's Bar & Petiscos — Av. Exemplo B, 2300 - Tatuapé, São Paulo - SP" }));
    // 07/12: o «Pronto, marquei» sem link; a rota vem depois — aqui sem o modelo (o fake não tem), o link curto.
    expect(w.enviados[3].texto).not.toContain("Google Maps");
    expect(w.enviados[4].texto).toContain("Google Maps: https://www.google.com/maps/dir/?api=1&destination=Av.%20Exemplo%20B,%202300");
    expect(locais).toEqual(["Martin's Bar & Petiscos — Av. Exemplo B, 2300 - Tatuapé, São Paulo - SP"]);
  });

  it("com o modelo aprovado (07/12): o «Pronto, marquei» sem link e, logo depois, o «Como chegar» com os botões — sem link escrito nem pino", async () => {
    const w = mundo(propoeNoBar);
    w.deps.buscarLugares = async () => [MARTINS];
    const locais: string[] = [];
    w.deps.enviarLocal = async (_p, endereco) => {
      locais.push(endereco);
      return { ok: true };
    };
    const modelos: { nome: string; params: string[]; sufixos: string[] }[] = [];
    w.deps.enviarTemplateComLinks = async (_para, nome, params, sufixos) => {
      modelos.push({ nome, params, sufixos });
      return { ok: true };
    };
    await processarMensagem(msg("aniversário no Martin's Bar"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    const local = "Martin's Bar & Petiscos — Av. Exemplo B, 2300 - Tatuapé, São Paulo - SP";
    const q = "Av.%20Exemplo%20B,%202300%20-%20Tatuap%C3%A9,%20S%C3%A3o%20Paulo%20-%20SP";
    expect(modelos).toEqual([
      { nome: "m4_como_chegar_v2", params: ["Gustavo", "Aniversário da prima Emilly", expect.stringMatching(/^[a-zçá]+, \d\d\/\d\d, às \d+h(\d\d)?$/), local], sufixos: [q, q] },
    ]);
    expect(w.enviados.at(-1)!.texto).toContain("Pronto, marquei");
    expect(w.enviados.at(-1)!.texto).not.toContain("Google Maps");
    expect(locais).toEqual([]);
  });

  it("um só achado: o resumo já vem com o endereço do Google, sem lista", async () => {
    const w = mundo(propoeNoBar);
    w.deps.buscarLugares = async () => [MARTIN];
    await processarMensagem(msg("aniversário no Martin Bar"), w.deps);
    expect(w.enviados[0].lista).toBeUndefined();
    expect(w.enviados[0].texto).toContain("local: Martin Bar — R. Exemplo A, 120 - Tatuapé, São Paulo - SP");
  });

  it("«Outro lugar…» pede a localização; a localização do 📎 fecha o lugar e volta o «sim»", async () => {
    const w = mundo(propoeNoBar);
    w.deps.buscarLugares = async () => [MARTIN, MARTINS];
    await processarMensagem(msg("aniversário no Martin Bar"), w.deps);
    const ids = listaDe(w);
    await processarMensagem(toqueLista(ids[2], "Outro lugar…"), w.deps);
    expect(w.enviados[1].texto).toContain("*Onde vai ser?*");
    const loc: MensagemRecebida = {
      ...msg("📍 Localização: R. Exemplo C, 45"),
      tipo: "location",
      localizacao: { latitude: -23.54, longitude: -46.57, nome: null, endereco: "R. Exemplo C, 45" },
    };
    await processarMensagem(loc, w.deps);
    expect(w.enviados[2].texto).toContain("local: R. Exemplo C, 45");
    expect(w.enviados[2].botoes?.[0]).toMatch(/:sim$/);
  });

  it("toque numa lista antiga não vale", async () => {
    const w = mundo(propoeNoBar);
    w.deps.buscarLugares = async () => [MARTIN, MARTINS];
    await processarMensagem(msg("aniversário no Martin Bar"), w.deps);
    const ids = listaDe(w);
    await processarMensagem(msg("não"), w.deps);
    await processarMensagem(toqueLista(ids[0], "Martin Bar"), w.deps);
    expect(w.enviados.at(-1)!.texto).toBe(TEXTOS.botaoVencido);
  });
});

describe("gastos — anotados direto, a resposta é a do sistema", () => {
  const comCarteira = (w: ReturnType<typeof mundo>) => {
    const lista: Despesa[] = [];
    const pedidos: { telefone: string }[] = [];
    w.deps.gastos = (telefone: string) => {
      pedidos.push({ telefone });
      return {
        anotar: async (e) => {
          const d = { id: `g${lista.length + 1}`, telefone, criadaEm: "", ...e };
          lista.push(d);
          return d;
        },
        anotarParcelas: async (es) => es.map((e, i) => ({ id: `p${i + 1}`, telefone, criadaEm: "", ...e })),
        grupo: async () => [],
        listar: async () => lista,
        ultimo: async () => lista.at(-1) ?? null,
        buscar: async (id) => lista.find((d) => d.id === id) ?? null,
        atualizar: async () => {},
        apagar: async () => {},
      };
    };
    return { lista, pedidos };
  };

  it("«gastei 20 em sorvete»: anota e responde com a confirmação exata, mesmo que o modelo escreva outra coisa", async () => {
    const w = mundo(async (e) => {
      await e.executar("anotar_gasto", { frase: "gastei 20 em sorvete", valor: null, descricao: null, categoria: null, data: null, forma: null });
      return { texto: "Pronto! Anotei seu sorvete 🍦", recusou: false };
    });
    const { lista, pedidos } = comCarteira(w);
    await processarMensagem(msg("gastei 20 em sorvete"), w.deps);
    expect(pedidos).toEqual([{ telefone: GUSTAVO.telefone }]);
    expect(lista[0]).toMatchObject({ valorCentavos: 2000, descricao: "sorvete", categoria: "Alimentação" });
    expect(w.enviados[0].texto).toMatch(/^Anotei: R\$ 20,00 · sorvete · Alimentação · hoje$/);
  });

  it("«manda o relatório»: o texto do modelo e, depois, a planilha e o gráfico", async () => {
    const w = mundo(async (e) => {
      await e.executar("anotar_gasto", { frase: "uber 30", valor: null, descricao: null, categoria: null, data: null, forma: null });
      await e.executar("enviar_relatorio_gastos", { mes: null });
      return { texto: "Mandando a planilha e o gráfico.", recusou: false };
    });
    comCarteira(w);
    const relatorio = vi.fn(async () => ({ ok: true as const, wamid: "w" }));
    w.deps.enviarRelatorioGastos = relatorio;
    await processarMensagem(msg("anota uber 30 e manda o relatório"), w.deps);
    expect(w.enviados[0].texto).toBe("Mandando a planilha e o gráfico.");
    expect(relatorio).toHaveBeenCalledWith(GUSTAVO.telefone, GUSTAVO.telefone, GUSTAVO.nome, expect.stringMatching(/^\d{4}-\d{2}$/));
  });
});

describe("conectores do Google: o «sim» executa na conta da própria pessoa (06/12)", () => {
  const G = "https://www.googleapis.com/auth/";
  const modeloQuePropoeEmail: Conversa = async (e) => {
    await e.executar("propor_email", { para: ["ana@exemplo.com"], cc: null, assunto: "Proposta", corpo: "Segue a proposta.", responder_a: null });
    return { texto: "", recusou: false };
  };
  function comGoogle(escopos: string[]) {
    const w = mundo(modeloQuePropoeEmail);
    const enviarEmail = vi.fn(async () => ({ id: "x" }));
    const servicos = { enviarEmail } as any;
    (w.deps as any).googleDaPessoa = async () => ({ email: "eu@gmail.com", ligados: conectoresLigados(escopos), servicos });
    return { w, enviarEmail };
  }

  it("propõe com o texto inteiro, e só manda depois do «sim»", async () => {
    const { w, enviarEmail } = comGoogle([`${G}gmail.readonly`, `${G}gmail.send`]);
    await processarMensagem(msg("manda um e-mail para a Ana com a proposta"), w.deps);
    expect(w.enviados.at(-1)!.texto).toContain("Segue a proposta.");
    expect(w.enviados.at(-1)!.texto).toContain("Posso mandar?");
    expect(enviarEmail).not.toHaveBeenCalled();
    await processarMensagem(msg("sim"), w.deps);
    expect(enviarEmail).toHaveBeenCalledWith({ para: ["ana@exemplo.com"], cc: [], assunto: "Proposta", corpo: "Segue a proposta.", responderA: null });
    expect(w.enviados.at(-1)!.texto).toContain("Pronto, mandei pelo seu Gmail");
  });

  it("«não» descarta e nada sai", async () => {
    const { w, enviarEmail } = comGoogle([`${G}gmail.readonly`, `${G}gmail.send`]);
    await processarMensagem(msg("manda um e-mail para a Ana"), w.deps);
    await processarMensagem(msg("não"), w.deps);
    expect(enviarEmail).not.toHaveBeenCalled();
  });
});

describe("🔴 iPhone: o «sim» põe na fila — quem grava é o app (06/12)", () => {
  it("propõe, pede «sim», e depois do «sim» enfileira e diz que sem o app aberto não grava", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_lembrete_iphone", { titulo: "Comprar pão", quando: null, lista: null });
      return { texto: "", recusou: false };
    });
    const fila: { telefone: string; pendenciaId: string; dados: unknown }[] = [];
    w.deps.iphone = () => ({
      conexoes: async () => ({ lembretes: { sincronizadoEm: AGORA.toISOString(), total: 0, calendarios: [] } }),
      eventos: async () => [],
      contatos: async () => [],
      lembretes: async () => [],
    });
    w.deps.enfileirarEscritaIphone = async (telefone, pendenciaId, dados) => {
      fila.push({ telefone, pendenciaId, dados });
    };
    await processarMensagem(msg("me lembra de comprar pão"), w.deps);
    expect(w.enviados[0].texto).toContain("Posso gravar no seu iPhone? Responda *sim* ou *não*.");
    expect(fila).toHaveLength(0);
    await processarMensagem(msg("sim"), w.deps);
    expect(fila).toEqual([{ telefone: GUSTAVO.telefone, pendenciaId: expect.any(String), dados: { tipo: "lembrete", titulo: "Comprar pão", quando: null, lista: null } }]);
    expect(w.enviados.at(-1)!.texto).toContain("Sem o app aberto não consigo gravar no iPhone.");
  });

  it("sem a fila (deps antigas): falha honesta, nada gravado", async () => {
    const w = mundo(async (e) => {
      await e.executar("propor_lembrete_iphone", { titulo: "Comprar pão", quando: null, lista: null });
      return { texto: "", recusou: false };
    });
    w.deps.iphone = () => ({
      conexoes: async () => ({ lembretes: { sincronizadoEm: AGORA.toISOString(), total: 0, calendarios: [] } }),
      eventos: async () => [],
      contatos: async () => [],
      lembretes: async () => [],
    });
    await processarMensagem(msg("me lembra de comprar pão"), w.deps);
    await processarMensagem(msg("sim"), w.deps);
    expect(w.enviados.at(-1)!.texto).toContain("nada foi gravado");
    expect(w.pendencias.at(-1)!.estado).toBe("falhou");
  });
});
