import { describe, expect, it, vi } from "vitest";
import { acharDestinatarios, executarFerramenta, FERRAMENTAS, lerLembretes, type PortasFerramentas } from "../ferramentas";
import type { Externo } from "../externos";
import type { PessoaM4 } from "../tipos";
import { PREFERENCIAS_PADRAO, type CompromissoAssessor, type EventoAgenda, type Preferencias, type Remetente, type Tarefa } from "../tipos";

// quarta, 07/10/2026, 14:00 em São Paulo
const AGORA = new Date("2026-10-07T17:00:00.000Z");
const DONO: Remetente = { telefone: "5511999990001", nome: "Gustavo", papel: "dono" };
const EQUIPE: Remetente = { telefone: "5511999990002", nome: "Ana", papel: "equipe" };

const evento = (p: Partial<EventoAgenda> & Pick<EventoAgenda, "inicio" | "fim">): EventoAgenda => ({
  id: "ev-x",
  quando: `${p.inicio}–${p.fim}`,
  diaInteiro: false,
  titulo: "Dentista",
  local: null,
  livre: false,
  criadoEm: null,
  link: null,
  convidados: 0,
  ...p,
});

const compromisso = (p: Partial<CompromissoAssessor> = {}): CompromissoAssessor => ({
  id: "11111111-1111-4111-8111-111111111111",
  googleEventId: "ev-meu",
  calendarId: "agenda-m4",
  titulo: "Reunião com contador",
  inicio: new Date("2026-10-08T18:00:00.000Z"),
  fim: new Date("2026-10-08T19:00:00.000Z"),
  local: null,
  criadoPorTelefone: EQUIPE.telefone,
  lembretesMinutos: null,
  criadoEm: new Date("2026-10-01T12:00:00.000Z"),
  ...p,
});

function portas(o: Partial<PortasFerramentas> = {}) {
  const registrarProposta = vi.fn(async () => {});
  const alterarLembreteCompromisso = vi.fn(async () => {});
  const alterarLembreteGoogle = vi.fn(async () => {});
  const anotarTarefa = vi.fn(async (t: Omit<Tarefa, "id" | "telefone">): Promise<Tarefa> => ({ ...t, id: "t-nova", telefone: "x" }));
  const atualizarTarefa = vi.fn(async () => {});
  const cancelarRecado = vi.fn(async (id: string) => id === "r1");
  const responderCombinado = vi.fn(async (id: string) => (id === "k1" ? { avisou: true, deNome: "Gustavo Medeiros" } : null));
  let prefs: Preferencias = { ...PREFERENCIAS_PADRAO };
  const salvarPreferencias = vi.fn(async (parcial: Partial<Preferencias>) => (prefs = { ...prefs, ...parcial }));
  const p: PortasFerramentas = {
    agora: () => AGORA,
    config: { calendarId: "agenda-m4", calendarNome: "M4", lembretePadraoMinutos: 30, googleConectado: true },
    remetente: DONO,
    preferencias: prefs,
    listarEventos: async () => [],
    buscarEventoGoogle: async () => null,
    listarCompromissos: async () => [],
    buscarCompromisso: async () => null,
    buscarCompromissoPorEvento: async () => null,
    registrarProposta,
    descartarProposta: async () => false,
    decisao: () => "perguntar",
    salvarPreferencias,
    alterarLembreteCompromisso,
    alterarLembreteGoogle,
    contatos: async () => [],
    anotarTarefa: anotarTarefa,
    listarTarefas: async () => [],
    buscarTarefa: async () => null,
    atualizarTarefa,
    listarRecados: async () => [],
    cancelarRecado,
    pessoasComEmail: async () => [],
    externos: async () => [],
    pessoasDoM4: async () => [],
    salvarExterno: vi.fn(async (e: { nome: string; telefone: string; email: string | null }): Promise<Externo> => ({
      id: "x-novo",
      ...e,
      criadoPor: (o.remetente ?? DONO).telefone,
      waId: null,
      apresentadoEm: null,
      bloqueadoEm: null,
    })),
    esquecerExterno: vi.fn(async () => {}),
    combinadosAguardando: async () => [],
    responderCombinado,
    // Até a 0066 as duas eram «é o dono?»: o padrão dos testes continua sendo esse.
    visaoCompleta: (o.remetente ?? DONO).papel === "dono",
    podeAvisar: (o.remetente ?? DONO).papel === "dono",
    podeExternos: (o.remetente ?? DONO).papel === "dono",
    ...o,
  };
  return {
    p,
    registrarProposta,
    salvarPreferencias,
    alterarLembreteCompromisso,
    alterarLembreteGoogle,
    anotarTarefa,
    atualizarTarefa,
    cancelarRecado,
    responderCombinado,
  };
}

const criar = (o: Record<string, unknown> = {}) => ({
  titulo: "Reunião com contador",
  inicio: "2026-10-08T15:00",
  fim: "2026-10-08T16:00",
  local: null,
  descricao: null,
  lembretes_minutos: null,
  videochamada: false,
  convidados: [],
  ...o,
});

describe("as ferramentas do modelo", () => {
  it("são exatamente estas — nenhuma escreve na agenda nem manda mensagem a ninguém", () => {
    expect(FERRAMENTAS.map((f) => f.name).sort()).toEqual([
      "alterar_lembrete",
      "anotar_gasto",
      "anotar_na_pendencia",
      "anotar_pendencia",
      "apagar_gasto",
      "buscar_arquivos_drive",
      "buscar_contato",
      "buscar_contatos_google",
      "buscar_emails",
      "cancelar_pendencia",
      "cancelar_recado",
      "concluir_pendencia",
      "configurar_lembretes",
      "configurar_resumos",
      "consultar_agenda",
      "consultar_calendario_iphone",
      "corrigir_gasto",
      "descartar_proposta",
      "enviar_relatorio_gastos",
      "esquecer_contato",
      "guardar_contato",
      "ler_arquivo_drive",
      "ler_email",
      "ler_planilha",
      "listar_compromissos_do_assessor",
      "listar_contatos",
      "listar_gastos",
      "listar_lembretes_iphone",
      "listar_pendencias",
      "listar_recados",
      "listar_tarefas_google",
      "preparar_uber",
      "propor_cancelamento",
      "propor_compromisso",
      "propor_conciliacao",
      "propor_email",
      "propor_evento_iphone",
      "propor_lembrete_iphone",
      "propor_planilha",
      "propor_recado",
      "propor_recados",
      "propor_remarcacao",
      "propor_reuniao_externa",
      "propor_tarefa_google",
      "remarcar_pendencia",
      "responder_combinado",
      "resumo_gastos",
      "ver_preferencias",
    ]);
  });

  // Limites da API para ferramentas ESTRITAS (gramática compilada): passar de um recusa a chamada INTEIRA
  // com 400 — em produção 04/12: «Too many strict tools (25)», depois «28 parameters with union types».
  // Estritas ficam as que PROPÕEM (agenda, recado, reunião, conciliação); as demais validam com zod.
  // 08/12, em produção: «tools.19.custom: Invalid schema: Enum value 'eu_vou' does not match declared type ['string', 'null']».
  it("nenhum enum junto de type em lista (o nulo vai no anyOf)", () => {
    const ruins: string[] = [];
    const ver = (s: any, onde: string) => {
      if (!s || typeof s !== "object") return;
      if (Array.isArray(s.type) && s.enum) ruins.push(onde);
      for (const [k, v] of Object.entries(s.properties ?? {})) ver(v, `${onde}.${k}`);
      if (s.items) ver(s.items, `${onde}[]`);
      for (const x of s.anyOf ?? []) ver(x, `${onde}|`);
    };
    for (const f of FERRAMENTAS) ver(f.input_schema, f.name);
    expect(ruins).toEqual([]);
  });

  it("estritas dentro dos limites da API: ≤ 20 ferramentas, ≤ 16 parâmetros com união, ≤ 24 opcionais", () => {
    const conta = (s: any, obrigatorio = true): { u: number; o: number } => {
      if (!s || typeof s !== "object") return { u: 0, o: 0 };
      let u = (Array.isArray(s.type) && s.type.length > 1) || s.anyOf || s.oneOf ? 1 : 0;
      let o = obrigatorio ? 0 : 1;
      const req = new Set<string>(s.required ?? []);
      for (const [k, v] of Object.entries(s.properties ?? {})) {
        const c = conta(v, req.has(k));
        u += c.u;
        o += c.o;
      }
      if (s.items) {
        const c = conta(s.items);
        u += c.u;
        o += c.o;
      }
      return { u, o };
    };
    const estritas = FERRAMENTAS.filter((f) => f.strict === true);
    const total = estritas.map((f) => conta(f.input_schema)).reduce((a, b) => ({ u: a.u + b.u, o: a.o + b.o }), { u: 0, o: 0 });
    expect(estritas.length).toBeLessThanOrEqual(20);
    expect(total.u).toBeLessThanOrEqual(16);
    expect(total.o).toBeLessThanOrEqual(24);
    for (const nome of ["propor_compromisso", "propor_remarcacao", "propor_cancelamento", "propor_recado", "propor_recados", "propor_reuniao_externa", "propor_conciliacao"]) {
      expect(estritas.some((f) => f.name === nome), nome).toBe(true);
    }
    for (const f of FERRAMENTAS) expect((f.input_schema as any).additionalProperties, f.name).toBe(false);
  });
});

describe("lista de lembretes", () => {
  it("valida, tira zero e repetido, ordena do maior para o menor", () => {
    expect(lerLembretes(null)).toEqual({ ok: true, minutos: null });
    expect(lerLembretes([])).toEqual({ ok: true, minutos: [] });
    expect(lerLembretes([0])).toEqual({ ok: true, minutos: [] });
    expect(lerLembretes([60, 1440, 60])).toEqual({ ok: true, minutos: [1440, 60] });
    expect(lerLembretes([3]).ok).toBe(false);
    expect(lerLembretes([20_000]).ok).toBe(false);
    expect(lerLembretes([5, 10, 15, 20, 25, 30]).ok).toBe(false);
  });
});

describe("propor_compromisso", () => {
  it("sem lembrete próprio: guarda null (a regra da pessoa) e o resumo mostra o que vale", async () => {
    const { p, registrarProposta } = portas();
    const r = await executarFerramenta("propor_compromisso", criar(), p);
    expect(r.erro).toBe(false);
    expect(registrarProposta).toHaveBeenCalledOnce();
    expect(r.proposta?.proposta).toEqual({
      acao: "criar",
      titulo: "Reunião com contador",
      inicio: "2026-10-08T15:00",
      fim: "2026-10-08T16:00",
      local: null,
      descricao: null,
      lembretesMinutos: null,
      videochamada: false,
      convidados: [],
    });
    expect(r.proposta?.resumo).toBe(
      "*Reunião com contador*\nquinta, 08/10, das 15h às 16h\nlembrete 30 min antes",
    );
  });

  it("a regra da pessoa aparece no resumo; [] é sem lembrete; lista inválida é recusada", async () => {
    const comRegra = portas({ preferencias: { ...PREFERENCIAS_PADRAO, lembretesMinutos: [1440, 60] } }).p;
    expect((await executarFerramenta("propor_compromisso", criar(), comRegra)).proposta?.resumo).toContain(
      "lembrete 1 dia e 1 h antes",
    );
    const { p } = portas();
    const sem = await executarFerramenta("propor_compromisso", criar({ lembretes_minutos: [] }), p);
    expect(sem.proposta?.proposta).toMatchObject({ lembretesMinutos: [] });
    expect(sem.proposta?.resumo).toContain("sem lembrete");
    expect((await executarFerramenta("propor_compromisso", criar({ lembretes_minutos: [3] }), p)).erro).toBe(true);
  });

  it("recusa horário passado, fim antes do início, mais de 24 h e data inválida — sem registrar", async () => {
    const { p, registrarProposta } = portas();
    for (const e of [
      criar({ inicio: "2026-10-07T13:00", fim: "2026-10-07T13:30" }),
      criar({ inicio: "2026-10-08T16:00", fim: "2026-10-08T15:00" }),
      criar({ inicio: "2026-10-08T15:00", fim: "2026-10-09T16:00" }),
      criar({ inicio: "2026-02-30T15:00" }),
      criar({ titulo: "   " }),
      { titulo: "sem o resto" },
    ]) {
      expect((await executarFerramenta("propor_compromisso", e, p)).erro).toBe(true);
    }
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("aceita quem pede às 14:02 uma reunião às 14:00 (tolerância de 5 min)", async () => {
    const { p } = portas({ agora: () => new Date("2026-10-07T17:02:00.000Z") });
    expect((await executarFerramenta("propor_compromisso", criar({ inicio: "2026-10-07T14:00", fim: "2026-10-07T15:00" }), p)).erro).toBe(false);
  });

  it("conflito: o dono vê o título; a equipe vê «um compromisso»; evento livre não conflita", async () => {
    const eventos = [
      evento({ inicio: "2026-10-08T15:30", fim: "2026-10-08T16:30", titulo: "Dentista", quando: "quinta, 08/10, das 15:30 às 16:30" }),
      evento({ id: "ev-livre", inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00", titulo: "Feriado", livre: true }),
    ];
    const dono = await executarFerramenta("propor_compromisso", criar(), portas({ listarEventos: async () => eventos }).p);
    expect(dono.proposta?.resumo).toContain("Atenção: nesse horário já há Dentista (quinta, 08/10, das 15:30 às 16:30).");
    expect(dono.proposta?.resumo).not.toContain("Feriado");

    const eq = await executarFerramenta("propor_compromisso", criar(), portas({ remetente: EQUIPE, listarEventos: async () => eventos }).p);
    expect(eq.proposta?.resumo).toContain("um compromisso (quinta, 08/10, das 15:30 às 16:30)");
    expect(eq.proposta?.resumo).not.toContain("Dentista");
  });

  it("se a agenda não responde, a proposta sai com o aviso de que o conflito não foi conferido", async () => {
    const r = await executarFerramenta("propor_compromisso", criar(), portas({ listarEventos: async () => { throw new Error("rede"); } }).p);
    expect(r.erro).toBe(false);
    expect(r.proposta?.resumo).toContain("Não consegui conferir conflitos");
  });
});

describe("consultar_agenda", () => {
  const eventos = [evento({ id: "abc123", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", titulo: "Dentista", quando: "quinta, 08/10, das 15:00 às 16:00" })];

  it("dono vê os títulos e o id google:…; equipe só ocupado/livre, sem id", async () => {
    const dono = await executarFerramenta("consultar_agenda", { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" }, portas({ listarEventos: async () => eventos }).p);
    expect(dono.conteudo).toContain("Dentista");
    expect(dono.conteudo).toContain("(id google:abc123)");
    const eq = await executarFerramenta("consultar_agenda", { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" }, portas({ remetente: EQUIPE, listarEventos: async () => eventos }).p);
    expect(eq.conteudo).not.toContain("Dentista");
    expect(eq.conteudo).not.toContain("google:");
    expect(eq.conteudo).toContain("quinta, 08/10, das 15:00 às 16:00: ocupado");
  });

  it("recusa intervalo de mais de 31 dias", async () => {
    const r = await executarFerramenta("consultar_agenda", { inicio: "2026-10-01T00:00", fim: "2026-11-15T00:00" }, portas().p);
    expect(r.erro).toBe(true);
  });
});

describe("remarcar e cancelar", () => {
  const meu = compromisso();
  const deOutro = compromisso({ criadoPorTelefone: "5511999990003" });

  it("equipe não mexe no compromisso de outra pessoa; dono mexe", async () => {
    const entrada = { compromisso_id: meu.id };
    const eq = await executarFerramenta("propor_cancelamento", entrada, portas({ remetente: EQUIPE, buscarCompromisso: async () => deOutro }).p);
    expect(eq.erro).toBe(true);
    const dono = await executarFerramenta("propor_cancelamento", entrada, portas({ buscarCompromisso: async () => deOutro }).p);
    expect(dono.erro).toBe(false);
    expect(dono.proposta?.proposta).toMatchObject({ acao: "cancelar", compromissoId: meu.id, titulo: "Reunião com contador" });
  });

  it("equipe reconhece o próprio compromisso mesmo se a Meta entregou o número sem o nono dígito", async () => {
    const semNove = { ...EQUIPE, telefone: "551199990002" };
    const r = await executarFerramenta("propor_cancelamento", { compromisso_id: meu.id }, portas({ remetente: semNove, buscarCompromisso: async () => meu }).p);
    expect(r.erro).toBe(false);
  });

  it("remarcação: resumo De/Para; o próprio evento não conflita consigo", async () => {
    const r = await executarFerramenta(
      "propor_remarcacao",
      { compromisso_id: meu.id, novo_inicio: "2026-10-08T15:30", novo_fim: "2026-10-08T16:30" },
      portas({
        remetente: EQUIPE,
        buscarCompromisso: async () => meu,
        listarEventos: async () => [evento({ id: "ev-meu", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", titulo: "Reunião com contador" })],
      }).p,
    );
    expect(r.erro).toBe(false);
    expect(r.proposta?.resumo).toBe(
      "*Reunião com contador*\nde: quinta, 08/10, das 15h às 16h\npara: quinta, 08/10, das 15h30 às 16h30",
    );
  });

  it("id que não é do assessor vira erro explicado, sem proposta", async () => {
    const { p, registrarProposta } = portas();
    const r = await executarFerramenta("propor_cancelamento", { compromisso_id: "qualquer" }, p);
    expect(r.erro).toBe(true);
    expect(r.conteudo).toContain("Google Agenda");
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("listar mostra à equipe só o que ela marcou, com o lembrete que vale", async () => {
    const r = await executarFerramenta(
      "listar_compromissos_do_assessor",
      { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" },
      portas({
        remetente: EQUIPE,
        preferencias: { ...PREFERENCIAS_PADRAO, lembretesMinutos: [60] },
        listarCompromissos: async () => [meu, { ...deOutro, id: "22222222-2222-4222-8222-222222222222", titulo: "Outra" }],
      }).p,
    );
    expect(r.conteudo).toContain(meu.id);
    expect(r.conteudo).toContain("lembrete: a regra desta pessoa (1 h antes)");
    expect(r.conteudo).not.toContain("Outra");
  });
});

describe("configurar_resumos — vale na hora, sem «sim»", () => {
  it("liga o do dia às 07:00 nos dias úteis e desliga o da noite; null não mexe", async () => {
    const { p, salvarPreferencias } = portas();
    const r = await executarFerramenta("configurar_resumos", { dia: "07:00", noite: "desligar", semana: null, dias: [5, 1, 2, 3, 4, 4] }, p);
    expect(r.erro).toBe(false);
    expect(salvarPreferencias).toHaveBeenCalledWith({ resumoDia: "07:00", resumoNoite: null, resumoDias: [1, 2, 3, 4, 5] });
    expect(r.conteudo).toContain("Resumo do dia: às 07:00, de segunda a sexta.");
    expect(r.conteudo).toContain("Resumo da noite: desligado.");
  });

  it("horário fora do formato, dia fora de 1..7 ou nada a mudar viram erro, sem salvar", async () => {
    const { p, salvarPreferencias } = portas();
    for (const e of [
      { dia: "7h", noite: null, semana: null, dias: null },
      { dia: "25:00", noite: null, semana: null, dias: null },
      { dia: null, noite: null, semana: null, dias: [0] },
      { dia: null, noite: null, semana: null, dias: [] },
      { dia: null, noite: null, semana: null, dias: null },
    ]) {
      expect((await executarFerramenta("configurar_resumos", e, p)).erro).toBe(true);
    }
    expect(salvarPreferencias).not.toHaveBeenCalled();
  });
});

describe("configurar_lembretes", () => {
  it("grava a regra da pessoa", async () => {
    const { p, salvarPreferencias } = portas({ remetente: EQUIPE });
    const r = await executarFerramenta("configurar_lembretes", { minutos: [60, 1440], agenda_toda: null }, p);
    expect(r.erro).toBe(false);
    expect(salvarPreferencias).toHaveBeenCalledWith({ lembretesMinutos: [1440, 60] });
    expect(r.conteudo).toContain("Lembretes: 1 dia e 1 h antes.");
  });

  it("só o dono liga os lembretes da agenda inteira", async () => {
    const eq = portas({ remetente: EQUIPE });
    expect((await executarFerramenta("configurar_lembretes", { minutos: null, agenda_toda: true }, eq.p)).erro).toBe(true);
    expect(eq.salvarPreferencias).not.toHaveBeenCalled();
    const dono = portas();
    const r = await executarFerramenta("configurar_lembretes", { minutos: null, agenda_toda: true }, dono.p);
    expect(dono.salvarPreferencias).toHaveBeenCalledWith({ lembrarAgendaToda: true });
    expect(r.conteudo).toContain("valem também para o que foi criado direto no Google");
  });
});

describe("alterar_lembrete — vale na hora, sem «sim»", () => {
  const meu = compromisso();

  it("compromisso do assessor pelo id: grava a lista; null volta para a regra", async () => {
    const { p, alterarLembreteCompromisso } = portas({ remetente: EQUIPE, buscarCompromisso: async () => meu });
    const r = await executarFerramenta("alterar_lembrete", { id: meu.id, minutos: [120] }, p);
    expect(r.erro).toBe(false);
    expect(alterarLembreteCompromisso).toHaveBeenCalledWith(meu.id, [120]);
    expect(r.conteudo).toContain("2 h antes");
    await executarFerramenta("alterar_lembrete", { id: meu.id, minutos: null }, p);
    expect(alterarLembreteCompromisso).toHaveBeenLastCalledWith(meu.id, null);
  });

  it("equipe não muda o lembrete do compromisso de outra pessoa", async () => {
    const { p, alterarLembreteCompromisso } = portas({
      remetente: EQUIPE,
      buscarCompromisso: async () => compromisso({ criadoPorTelefone: "5511999990003" }),
    });
    expect((await executarFerramenta("alterar_lembrete", { id: meu.id, minutos: [60] }, p)).erro).toBe(true);
    expect(alterarLembreteCompromisso).not.toHaveBeenCalled();
  });

  it("evento criado direto no Google: só o dono, e o evento tem de existir", async () => {
    const dentista = evento({ id: "abc123", inicio: "2026-10-09T10:00", fim: "2026-10-09T11:00", quando: "sexta, 09/10, das 10:00 às 11:00" });
    const dono = portas({
      preferencias: { ...PREFERENCIAS_PADRAO, lembrarAgendaToda: true },
      buscarEventoGoogle: async (id) => (id === "abc123" ? dentista : null),
    });
    const r = await executarFerramenta("alterar_lembrete", { id: "google:abc123", minutos: [1440] }, dono.p);
    expect(r.erro).toBe(false);
    expect(dono.alterarLembreteGoogle).toHaveBeenCalledWith("abc123", [1440]);
    expect(r.conteudo).toContain("Dentista, sexta, 09/10, das 10:00 às 11:00: 1 dia antes");
    expect(r.conteudo).not.toContain("Atenção");

    expect((await executarFerramenta("alterar_lembrete", { id: "google:nao-existe", minutos: [60] }, dono.p)).erro).toBe(true);

    const eq = portas({ remetente: EQUIPE, buscarEventoGoogle: async () => dentista });
    expect((await executarFerramenta("alterar_lembrete", { id: "google:abc123", minutos: [60] }, eq.p)).erro).toBe(true);
    expect(eq.alterarLembreteGoogle).not.toHaveBeenCalled();
  });

  it("evento do Google com os lembretes da agenda inteira desligados: salva e avisa que não vai valer", async () => {
    const { p } = portas({ buscarEventoGoogle: async () => evento({ id: "abc", inicio: "2026-10-09T10:00", fim: "2026-10-09T11:00" }) });
    const r = await executarFerramenta("alterar_lembrete", { id: "google:abc", minutos: [60] }, p);
    expect(r.conteudo).toContain("Atenção");
  });

  it("id google:… de um evento que o assessor criou mexe no compromisso, não no Google", async () => {
    const { p, alterarLembreteCompromisso, alterarLembreteGoogle } = portas({ buscarCompromissoPorEvento: async () => meu });
    await executarFerramenta("alterar_lembrete", { id: "google:ev-meu", minutos: [30] }, p);
    expect(alterarLembreteCompromisso).toHaveBeenCalledWith(meu.id, [30]);
    expect(alterarLembreteGoogle).not.toHaveBeenCalled();
  });
});

it("ver_preferencias descreve o que vale, inclusive o padrão", async () => {
  const r = await executarFerramenta("ver_preferencias", {}, portas().p);
  expect(r.conteudo).toBe(
    [
      "Resumo do dia: desligado.",
      "Resumo da noite: desligado.",
      "Resumo da semana: desligado.",
      "Lembretes: o padrão do assessor (30 min antes).",
      "Os lembretes valem só para o que foi marcado pelo assessor.",
      "«Hora de sair» só nos compromissos marcados pelo assessor.",
    ].join("\n"),
  );
});

it("ferramenta desconhecida é erro", async () => {
  expect((await executarFerramenta("criar_evento", {}, portas().p)).erro).toBe(true);
});

describe("pendências — valem na hora, sem «sim»", () => {
  it("anotar grava direto e responde o que entendeu; sem resumo do dia, avisa das 9h", async () => {
    const { p, anotarTarefa, registrarProposta } = portas({ remetente: EQUIPE });
    const r = await executarFerramenta("anotar_pendencia", { texto: "falar com o João", data: "2026-10-08", hora: null, recorrencia: null }, p);
    expect(r.erro).toBe(false);
    expect(anotarTarefa).toHaveBeenCalledWith({
      texto: "falar com o João",
      data: "2026-10-08",
      hora: null,
      recorrencia: null,
      modo: "prazo",
      aguardaPrazo: false,
      notas: null,
      reuniao: null,
    });
    expect(registrarProposta).not.toHaveBeenCalled();
    expect(r.conteudo).toContain("Anotado — falar com o João (amanhã)");
    expect(r.conteudo).toContain("às 9h");
  });

  it("com resumo do dia ligado, não fala das 9h", async () => {
    const { p } = portas({ preferencias: { ...PREFERENCIAS_PADRAO, resumoDia: "07:00" } });
    const r = await executarFerramenta("anotar_pendencia", { texto: "x", data: "2026-10-08", hora: null, recorrencia: null }, p);
    expect(r.conteudo).not.toContain("às 9h");
  });

  it("recorrência inválida ou data passada é recusada sem gravar", async () => {
    const { p, anotarTarefa } = portas();
    expect((await executarFerramenta("anotar_pendencia", { texto: "x", data: "2026-10-01", hora: null, recorrencia: null }, p)).erro).toBe(true);
    expect((await executarFerramenta("anotar_pendencia", { texto: "x", data: null, hora: null, recorrencia: "anual" }, p)).erro).toBe(true);
    expect(anotarTarefa).not.toHaveBeenCalled();
  });

  const minha: Tarefa = { id: "t1", telefone: DONO.telefone, texto: "conferir o caixa", data: "2026-10-07", hora: null, recorrencia: "dias_uteis" };

  it("concluir a recorrente leva para a próxima; concluir a simples fecha; cancelar tira", async () => {
    const rec = portas({ buscarTarefa: async () => minha });
    const r1 = await executarFerramenta("concluir_pendencia", { id: "t1" }, rec.p);
    expect(rec.atualizarTarefa).toHaveBeenCalledWith("t1", { data: "2026-10-08" });
    expect(r1.conteudo).toContain("Volta");

    const simples = portas({ buscarTarefa: async () => ({ ...minha, recorrencia: null }) });
    await executarFerramenta("concluir_pendencia", { id: "t1" }, simples.p);
    expect(simples.atualizarTarefa).toHaveBeenCalledWith("t1", { estado: "feita" });
    await executarFerramenta("cancelar_pendencia", { id: "t1" }, simples.p);
    expect(simples.atualizarTarefa).toHaveBeenLastCalledWith("t1", { estado: "cancelada" });
  });

  it("pendência que não é da pessoa é como se não existisse", async () => {
    const { p, atualizarTarefa } = portas({ buscarTarefa: async () => null });
    expect((await executarFerramenta("concluir_pendencia", { id: "de-outro" }, p)).erro).toBe(true);
    expect(atualizarTarefa).not.toHaveBeenCalled();
  });

  it("listar marca a atrasada", async () => {
    const { p } = portas({ listarTarefas: async () => [{ ...minha, recorrencia: null, data: "2026-10-05" }] });
    const r = await executarFerramenta("listar_pendencias", {}, p);
    expect(r.conteudo).toContain("id t1: conferir o caixa — atrasada, era de segunda, 05/10 [ATRASADA]");
  });
});

describe("recado para outras pessoas — só o dono, e só com «sim»", () => {
  const numeros = [
    { telefone: "5511999990010", nome: "Eric Souza" },
    { telefone: "5511999990011", nome: "Leila Prado" },
    { telefone: "5511999990012", nome: "Eric Lima" },
    { telefone: "5511999990013", nome: "Ana" },
  ];
  const recado = (o: Record<string, unknown> = {}) => ({
    para: ["Leila", "Ana"],
    texto: "Temos reunião às 15h.",
    quando: null,
    recorrencia: null,
    cobrar_em: null,
    ...o,
  });

  it("vira PROPOSTA com quem recebe e o texto exato — nada é enviado aqui", async () => {
    const { p, registrarProposta } = portas({ contatos: async () => numeros });
    const r = await executarFerramenta("propor_recado", recado(), p);
    expect(r.erro).toBe(false);
    expect(registrarProposta).toHaveBeenCalledOnce();
    expect(r.proposta?.proposta).toEqual({
      acao: "recado",
      para: [{ telefone: "5511999990011", nome: "Leila Prado" }, { telefone: "5511999990013", nome: "Ana" }],
      texto: "Temos reunião às 15h.",
      quando: null,
      recorrencia: null,
      cobrarEm: null,
    });
    // o final do telefone vai no resumo: é no «sim» que se vê se o cadastro aponta para a pessoa certa
    expect(r.proposta?.resumo).toBe(
      "Para Leila Prado (final 0011) e Ana (final 0013):\n«Temos reunião às 15h.»\nSai assim que você confirmar.",
    );
  });

  it("equipe não pede recado", async () => {
    const { p, registrarProposta } = portas({ remetente: EQUIPE, contatos: async () => numeros });
    expect((await executarFerramenta("propor_recado", recado(), p)).erro).toBe(true);
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("dois com o mesmo primeiro nome: pede o SOBRENOME, não escolhe; nome que não existe diz o que falta", async () => {
    const { p, registrarProposta } = portas({ contatos: async () => numeros });
    const amb = await executarFerramenta("propor_recado", recado({ para: ["Eric"] }), p);
    expect(amb.erro).toBe(true);
    expect(amb.conteudo).toContain("tenho 2 pessoas que podem ser «Eric»: Eric Souza e Eric Lima. Pergunte o sobrenome");
    expect(registrarProposta).not.toHaveBeenCalled();
    const falta = await executarFerramenta("propor_recado", recado({ para: ["Zé"] }), p);
    expect(falta.conteudo).toContain("não achei «Zé» entre as pessoas do M4 com telefone no cadastro");
    // com o sobrenome, resolve
    const r = await executarFerramenta("propor_recado", recado({ para: ["Eric Lima"] }), p);
    expect(r.proposta?.proposta).toMatchObject({ para: [{ telefone: "5511999990012", nome: "Eric Lima" }] });
    // nome inteiro, maiúsculas e o primeiro nome resolvem
    expect((await executarFerramenta("propor_recado", recado({ para: ["eric lima", "LEILA"] }), p)).erro).toBe(false);
  });

  it("agendado e recorrente: o resumo diz quando; recorrente sem quando e horário passado são recusados", async () => {
    const { p } = portas({ contatos: async () => numeros });
    const r = await executarFerramenta("propor_recado", recado({ quando: "2026-10-12T09:00", recorrencia: "semanal" }), p);
    expect(r.proposta?.resumo).toContain("Quando: toda segunda às 9h (a primeira: segunda, 12/10)");
    expect((await executarFerramenta("propor_recado", recado({ recorrencia: "semanal" }), p)).erro).toBe(true);
    expect((await executarFerramenta("propor_recado", recado({ quando: "2026-10-07T13:00" }), p)).erro).toBe(true);
  });
});

describe("recados agendados — o dono lista e cancela", () => {
  const agendado = {
    id: "r1",
    deTelefone: DONO.telefone,
    para: ["5511999990010", "5511999990099"],
    texto: "Reunião de equipe às 10h.",
    proximaEm: new Date("2026-10-12T12:00:00.000Z"),
    recorrencia: "semanal" as const,
  };

  it("listar mostra para quem, a próxima vez e o texto; número que saiu da lista aparece como desativado", async () => {
    const { p } = portas({
      listarRecados: async () => [agendado],
      contatos: async () => [{ telefone: "5511999990010", nome: "Eric Souza" }],
    });
    const r = await executarFerramenta("listar_recados", {}, p);
    expect(r.conteudo).toBe(
      "- id r1: para Eric Souza e um número desativado — toda segunda às 9h (a próxima: segunda, 12/10) — «Reunião de equipe às 10h.»",
    );
  });

  it("cancelar vale na hora, sem proposta; id que não é dele dá erro", async () => {
    const { p, cancelarRecado, registrarProposta } = portas();
    expect((await executarFerramenta("cancelar_recado", { id: "r1" }, p)).erro).toBe(false);
    expect(cancelarRecado).toHaveBeenCalledWith("r1");
    expect(registrarProposta).not.toHaveBeenCalled();
    expect((await executarFerramenta("cancelar_recado", { id: "outro" }, p)).erro).toBe(true);
  });

  it("listar e cancelar os PRÓPRIOS recados não pede a chave — quem perdeu a permissão ainda cancela o que agendou", async () => {
    // A porta só devolve os recados de quem fala (o adaptador filtra por de_telefone).
    const { p, cancelarRecado } = portas({ remetente: EQUIPE, podeAvisar: false, listarRecados: async () => [agendado] });
    expect((await executarFerramenta("listar_recados", {}, p)).erro).toBe(false);
    expect((await executarFerramenta("cancelar_recado", { id: "r1" }, p)).erro).toBe(false);
    expect(cancelarRecado).toHaveBeenCalledWith("r1");
  });
});

describe("achar a pessoa pelo nome — o cadastro do M4 como agenda de contatos", () => {
  const contatos = [
    { telefone: "5511999990020", nome: "Leila Prado da Silva" },
    { telefone: "5511999990021", nome: "Leila Souza" },
    { telefone: "5511999990022", nome: "José Antônio" },
    { telefone: "5511999990023", nome: "Eric Souza" },
    { telefone: "5511999990099", nome: "Eric Souza" },
  ];
  const achar = (para: string[]) => acharDestinatarios(para, contatos);

  it("o sobrenome desempata, inclusive pulando o do meio e sem acento", () => {
    expect(achar(["Leila"]).ok).toBe(false);
    expect(achar(["Leila Silva"])).toEqual({ ok: true, para: [contatos[0]] });
    expect(achar(["leila souza"])).toEqual({ ok: true, para: [contatos[1]] });
    expect(achar(["Jose"])).toEqual({ ok: true, para: [contatos[2]] });
    expect(achar(["Leila Costa"]).ok).toBe(false);
  });

  it("dois cadastros de nome igual: pede o final do telefone, e o final resolve", () => {
    const r = achar(["Eric Souza"]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.erro).toContain("há 2 cadastros com o mesmo nome, «Eric Souza» (telefones com final 0023 e 0099)");
    expect(achar(["Eric Souza 0099"])).toEqual({ ok: true, para: [contatos[4]] });
  });

  it("a mesma pessoa dita duas vezes vai uma vez só", () => {
    expect(achar(["Leila Souza", "leila souza"])).toEqual({ ok: true, para: [contatos[1]] });
  });
});

describe("compromisso com link do Meet e convidados", () => {
  const pessoas = [
    { nome: "Eric Souza", email: "eric@m4.test" },
    { nome: "Leila Prado", email: "leila@m4.test" },
    { nome: "Leila Costa", email: "leila.costa@m4.test" },
  ];

  it("o dono convida pelo nome (o e-mail sai do cadastro) ou pelo e-mail; o resumo mostra os e-mails e o Meet", async () => {
    const { p } = portas({ pessoasComEmail: async () => pessoas });
    const r = await executarFerramenta(
      "propor_compromisso",
      criar({ videochamada: true, convidados: ["Eric", "Leila Prado", "Contador@Escritorio.com.br"] }),
      p,
    );
    expect(r.erro).toBe(false);
    expect(r.proposta?.proposta).toMatchObject({
      videochamada: true,
      convidados: [
        { nome: "Eric Souza", email: "eric@m4.test" },
        { nome: "Leila Prado", email: "leila@m4.test" },
        { nome: "contador@escritorio.com.br", email: "contador@escritorio.com.br" },
      ],
    });
    expect(r.proposta?.resumo).toContain("com link do Google Meet");
    expect(r.proposta?.resumo).toContain(
      "convidados (recebem o convite por e-mail): Eric Souza <eric@m4.test>, Leila Prado <leila@m4.test>, contador@escritorio.com.br",
    );
  });

  it("dois que podem ser: pede o sobrenome; nome sem e-mail: pede o e-mail; e-mail torto é recusado", async () => {
    const { p, registrarProposta } = portas({ pessoasComEmail: async () => pessoas });
    const amb = await executarFerramenta("propor_compromisso", criar({ convidados: ["Leila"] }), p);
    expect(amb.conteudo).toContain("tenho 2 pessoas que podem ser «Leila»: Leila Prado e Leila Costa. Pergunte o sobrenome");
    const falta = await executarFerramenta("propor_compromisso", criar({ convidados: ["Zé"] }), p);
    expect(falta.conteudo).toContain("Se é alguém do M4 sem e-mail, use propor_reuniao_externa");
    expect((await executarFerramenta("propor_compromisso", criar({ convidados: ["eric@"] }), p)).erro).toBe(true);
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("equipe pode pedir o Meet, mas não convida ninguém", async () => {
    const { p } = portas({ remetente: EQUIPE, pessoasComEmail: async () => pessoas });
    expect((await executarFerramenta("propor_compromisso", criar({ videochamada: true }), p)).erro).toBe(false);
    const r = await executarFerramenta("propor_compromisso", criar({ convidados: ["Eric"] }), p);
    expect(r.erro).toBe(true);
    expect(r.conteudo).toContain("ainda não está liberado para você");
  });

  it("remarcar e cancelar dizem, antes do «sim», que os convidados recebem a mudança por e-mail", async () => {
    const meu = compromisso({ criadoPorTelefone: DONO.telefone });
    const comConvidados = portas({
      buscarCompromisso: async () => meu,
      buscarEventoGoogle: async () => evento({ id: "ev-meu", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", convidados: 2 }),
    });
    const rem = await executarFerramenta(
      "propor_remarcacao",
      { compromisso_id: meu.id, novo_inicio: "2026-10-09T15:00", novo_fim: "2026-10-09T16:00" },
      comConvidados.p,
    );
    expect(rem.proposta?.resumo).toContain("Os 2 convidados recebem a mudança por e-mail.");
    const can = await executarFerramenta("propor_cancelamento", { compromisso_id: meu.id }, comConvidados.p);
    expect(can.proposta?.resumo).toContain("Os 2 convidados recebem a desmarcação por e-mail.");

    const sozinho = portas({ buscarCompromisso: async () => meu });
    const r = await executarFerramenta("propor_cancelamento", { compromisso_id: meu.id }, sozinho.p);
    expect(r.proposta?.resumo).not.toContain("convidad");
  });
});

describe("o combinado da reunião: vários recados com um «sim», e a cobrança", () => {
  const numeros = [
    { telefone: "5511999990010", nome: "Eric Souza" },
    { telefone: "5511999990011", nome: "Leila Prado" },
  ];
  const item = (o: Record<string, unknown> = {}) => ({
    para: ["Eric"],
    texto: "Me manda o orçamento das esteiras até sexta.",
    quando: null,
    recorrencia: null,
    cobrar_em: null,
    ...o,
  });

  it("vira UMA proposta com um recado por pessoa; a cobrança aparece no resumo", async () => {
    const { p, registrarProposta } = portas({ contatos: async () => numeros });
    const r = await executarFerramenta(
      "propor_recados",
      { recados: [item({ cobrar_em: "2026-10-09" }), item({ para: ["Leila"], texto: "Liga pro fornecedor amanhã." })] },
      p,
    );
    expect(r.erro).toBe(false);
    expect(registrarProposta).toHaveBeenCalledOnce();
    expect(r.proposta?.proposta).toMatchObject({
      acao: "recados",
      itens: [
        { para: [{ nome: "Eric Souza" }], cobrarEm: "2026-10-09" },
        { para: [{ nome: "Leila Prado" }], cobrarEm: null },
      ],
    });
    expect(r.proposta?.resumo).toBe(
      "2 recados:\n\n" +
        "1. Para Eric Souza (final 0010):\n«Me manda o orçamento das esteiras até sexta.»\nSai assim que você confirmar.\n" +
        "Cobrança: sexta, 09/10 entra na sua lista «conferir com Eric Souza».\n\n" +
        "2. Para Leila Prado (final 0011):\n«Liga pro fornecedor amanhã.»\nSai assim que você confirmar.",
    );
  });

  it("um recado com problema recusa a lista inteira, dizendo qual", async () => {
    const { p, registrarProposta } = portas({ contatos: async () => numeros });
    const r = await executarFerramenta("propor_recados", { recados: [item(), item({ para: ["Zé"] })] }, p);
    expect(r.conteudo).toContain("recado 2: não achei «Zé»");
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("cobrança com data passada, data torta ou em recado que se repete é recusada", async () => {
    const { p } = portas({ contatos: async () => numeros });
    expect((await executarFerramenta("propor_recado", item({ cobrar_em: "2026-10-06" }), p)).conteudo).toContain("já passou");
    expect((await executarFerramenta("propor_recado", item({ cobrar_em: "09/10" }), p)).erro).toBe(true);
    const rep = await executarFerramenta("propor_recado", item({ quando: "2026-10-12T09:00", recorrencia: "semanal", cobrar_em: "2026-10-12" }), p);
    expect(rep.conteudo).toContain("cobrança só em recado que não se repete");
  });

  it("equipe não manda a lista de recados", async () => {
    const { p, registrarProposta } = portas({ remetente: EQUIPE, contatos: async () => numeros });
    expect((await executarFerramenta("propor_recados", { recados: [item()] }, p)).erro).toBe(true);
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("responder_combinado: «feito» fecha e avisa; sem «feito» precisa da mensagem; pedido de outro não existe", async () => {
    const { p, responderCombinado } = portas({ remetente: EQUIPE });
    const feito = await executarFerramenta("responder_combinado", { id: "k1", feito: true, mensagem: null }, p);
    expect(responderCombinado).toHaveBeenCalledWith("k1", true, null);
    expect(feito.conteudo).toContain("Avisei Gustavo que está feito");
    expect((await executarFerramenta("responder_combinado", { id: "k1", feito: false, mensagem: null }, p)).erro).toBe(true);
    expect((await executarFerramenta("responder_combinado", { id: "de-outro", feito: true, mensagem: null }, p)).erro).toBe(true);
  });
});

describe("ver a agenda inteira e avisar os outros são duas chaves", () => {
  it("equipe com a agenda própria vê os títulos (visaoCompleta), sem precisar ser dono", async () => {
    const eventos = [evento({ inicio: "2026-10-08T10:00", fim: "2026-10-08T11:00", titulo: "Dentista" })];
    const propria = portas({ remetente: EQUIPE, visaoCompleta: true, listarEventos: async () => eventos });
    const r = await executarFerramenta("consultar_agenda", { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" }, propria.p);
    expect(r.conteudo).toContain("Dentista");
    const doM4 = portas({ remetente: EQUIPE, listarEventos: async () => eventos });
    expect((await executarFerramenta("consultar_agenda", { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" }, doM4.p)).conteudo).not.toContain("Dentista");
  });

  it("equipe com a chave ligada manda recado; com ela desligada, ouve que o painel libera", async () => {
    const numeros = [{ telefone: "5511999990011", nome: "Leila Prado" }];
    const recado = { para: ["Leila"], texto: "Reunião às 15h.", quando: null, recorrencia: null, cobrar_em: null };
    const liberada = portas({ remetente: EQUIPE, podeAvisar: true, contatos: async () => numeros });
    expect((await executarFerramenta("propor_recado", recado, liberada.p)).erro).toBe(false);
    const desligada = portas({ remetente: EQUIPE, contatos: async () => numeros });
    const r = await executarFerramenta("propor_recado", recado, desligada.p);
    expect(r.conteudo).toContain("quem administra o M4 libera no painel");
    expect(desligada.registrarProposta).not.toHaveBeenCalled();
  });
});

describe("reunião com pessoa de fora do M4 — só o dono, e só com «sim»", () => {
  const doM4 = [
    { telefone: "5511999990011", nome: "Leila Prado" },
    { telefone: "5511999990013", nome: "Ana" },
  ];
  const conhecidos: Externo[] = [
    { id: "x1", telefone: "5511988887777", nome: "João Silva", criadoPor: DONO.telefone, waId: null, apresentadoEm: new Date(), bloqueadoEm: null },
    { id: "x2", telefone: "5511988886666", nome: "João Pereira", criadoPor: DONO.telefone, waId: null, apresentadoEm: null, bloqueadoEm: null },
    { id: "x3", telefone: "5521977776666", nome: "Marta Lins", criadoPor: DONO.telefone, waId: null, apresentadoEm: null, bloqueadoEm: null },
  ];
  const reuniao = (o: Record<string, unknown> = {}) => ({
    pessoa: "Carlos Mendes",
    telefone: "(11) 97777-5555",
    titulo: null,
    inicio: "2026-10-09T10:00",
    fim: "2026-10-09T11:00",
    local: null,
    descricao: null,
    videochamada: true,
    ...o,
  });
  const comContatos = (o: Partial<PortasFerramentas> = {}) =>
    portas({ contatos: async () => doM4, externos: async () => conhecidos, ...o });

  it("telefone novo: vira PROPOSTA de contato novo, e o resumo diz que o convite sai depois do «sim»", async () => {
    const { p, registrarProposta } = comContatos();
    const r = await executarFerramenta("propor_reuniao_externa", reuniao(), p);
    expect(r.erro).toBe(false);
    expect(registrarProposta).toHaveBeenCalledOnce();
    expect(r.proposta?.proposta).toMatchObject({
      acao: "reuniao_externa",
      titulo: "Reunião com Carlos Mendes",
      externo: { id: null, nome: "Carlos Mendes", telefone: "5511977775555" },
    });
    expect(r.proposta?.resumo).toContain("com Carlos Mendes (final 5555), de fora do M4 — convite pelo WhatsApp");
    expect(r.proposta?.resumo).toContain("contato novo: no primeiro contato, o Matheus IV se apresenta");
    // Online: o resumo já mostra as mensagens que vão sair (07/12).
    expect(r.proposta?.resumo).toContain("*Mensagens:*\n▸ *Carlos*, agora: convite para confirmar\n▸ *Carlos*, 30 min antes: lembrete com o botão do Meet");
  });

  it("é por pessoa: sem a chave de contatos de fora, nem com as outras duas; com ela, a equipe também marca", async () => {
    const semChave = comContatos({ remetente: EQUIPE, visaoCompleta: true, podeAvisar: true });
    const r = await executarFerramenta("propor_reuniao_externa", reuniao(), semChave.p);
    expect(r.erro).toBe(true);
    expect(r.conteudo).toContain("esta pessoa ainda não tem a chave — quem administra o M4 libera no painel");
    expect(semChave.registrarProposta).not.toHaveBeenCalled();
    const comChave = comContatos({ remetente: EQUIPE, podeExternos: true });
    expect((await executarFerramenta("propor_reuniao_externa", reuniao(), comChave.p)).erro).toBe(false);
    expect(comChave.registrarProposta).toHaveBeenCalledOnce();
  });

  it("telefone de alguém do M4 (mesmo sem o nono dígito) não é externo", async () => {
    const { p, registrarProposta } = comContatos();
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ pessoa: "Leila", telefone: "+55 11 9999-0011" }), p);
    expect(r.erro).toBe(true);
    expect(r.conteudo).toContain("esse número é de Leila Prado, do M4");
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("o telefone de quem já é contato de fora reaproveita o cadastro (id e nome guardados)", async () => {
    const { p } = comContatos();
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ pessoa: "Joãozinho", telefone: "11 98888-7777" }), p);
    expect(r.proposta?.proposta).toMatchObject({ externo: { id: "x1", nome: "João Silva", telefone: "5511988887777" } });
    expect(r.proposta?.resumo).not.toContain("contato novo");
  });

  it("sem telefone: acha pelo nome; dois que podem ser pede o sobrenome ou o cartão; desconhecido pede o cartão", async () => {
    const { p, registrarProposta } = comContatos();
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ pessoa: "Marta", telefone: null }), p);
    expect(r.proposta?.proposta).toMatchObject({ externo: { id: "x3", nome: "Marta Lins", telefone: "5521977776666" } });

    const amb = await executarFerramenta("propor_reuniao_externa", reuniao({ pessoa: "João", telefone: null }), p);
    expect(amb.erro).toBe(true);
    expect(amb.conteudo).toContain(
      "há 2 contatos de fora que podem ser «João»: João Silva e João Pereira. Pergunte o sobrenome, ou peça o cartão de contato.",
    );

    const novo = await executarFerramenta("propor_reuniao_externa", reuniao({ pessoa: "Carlos", telefone: null }), p);
    expect(novo.conteudo).toContain("não conheço «Carlos» de fora do M4. Peça para compartilhar aqui o cartão de contato");
    expect(registrarProposta).toHaveBeenCalledOnce();
  });

  it("o nome de alguém do M4, sem telefone, manda para os fluxos de dentro; telefone torto é recusado", async () => {
    const { p, registrarProposta } = comContatos();
    const m4 = await executarFerramenta("propor_reuniao_externa", reuniao({ pessoa: "Leila", telefone: null }), p);
    expect(m4.conteudo).toContain("«Leila» pode ser Leila Prado, do M4");
    const torto = await executarFerramenta("propor_reuniao_externa", reuniao({ telefone: "1234" }), p);
    expect(torto.conteudo).toContain("«1234» não parece um telefone");
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("presencial com local; presencial sem endereço e horário passado são recusados", async () => {
    const { p } = comContatos();
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ videochamada: false, local: "Av. Paulista, 1000" }), p);
    expect(r.proposta?.resumo).toContain("local: Av. Paulista, 1000");
    // Presencial sem lugar (07/12): não é mais recusada — o sistema pergunta «Qual lugar?».
    const semLocal = await executarFerramenta("propor_reuniao_externa", reuniao({ videochamada: false, local: null }), p);
    expect(semLocal.erro).toBe(false);
    expect(semLocal.proposta?.proposta).toMatchObject({ videochamada: false, local: null, aguardaLocal: true });
    expect(semLocal.conteudo).toContain("o sistema já vai perguntar, com botões");
    const passado = await executarFerramenta("propor_reuniao_externa", reuniao({ inicio: "2026-10-06T10:00", fim: "2026-10-06T11:00" }), p);
    expect(passado.erro).toBe(true);
  });
});

describe("marcar reunião com alguém de fora, passo a passo (07/12)", () => {
  const doM4 = [{ telefone: "5511999990011", nome: "Leila Prado" }];
  const reuniao = (o: Record<string, unknown> = {}) => ({
    pessoa: "Carlos Mendes",
    telefone: "(11) 97777-5555",
    titulo: null,
    inicio: "2026-10-09T10:00",
    fim: "2026-10-09T11:00",
    local: null,
    descricao: null,
    videochamada: null,
    deslocamento: null,
    ...o,
  });
  const p = () => portas({ contatos: async () => doM4, externos: async () => [] }).p;

  it("nada dito: online ou presencial fica em aberto; nada de «sim» ainda", async () => {
    const r = await executarFerramenta("propor_reuniao_externa", reuniao(), p());
    expect(r.erro).toBe(false);
    expect(r.proposta?.proposta).toMatchObject({ modoEmAberto: true, videochamada: false, local: null });
    expect(r.escolherLugar).toBe(true);
    expect(r.proposta?.resumo).not.toContain("*Mensagens:*");
  });

  it("lugar dito = presencial; falta só quem vai até quem", async () => {
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ local: "R. Augusta, 2100" }), p());
    expect(r.proposta?.proposta).toMatchObject({ videochamada: false, local: "R. Augusta, 2100" });
    expect(r.proposta?.proposta).not.toHaveProperty("modoEmAberto");
    expect(r.proposta?.proposta).not.toHaveProperty("deslocamento");
    expect(r.escolherLugar).toBe(true);
  });

  it("«no escritório dele» sem endereço: eu_vou, e o endereço fica para a pergunta com botões", async () => {
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ deslocamento: "eu_vou" }), p());
    expect(r.proposta?.proposta).toMatchObject({ videochamada: false, local: null, deslocamento: "dono_vai" });
    expect(r.proposta?.proposta).not.toHaveProperty("aguardaLocal");
    expect(r.escolherLugar).toBe(true);
  });

  it("tudo dito (vou até ele, com endereço): o resumo com quem vai e as mensagens; rota só para o dono", async () => {
    const r = await executarFerramenta("propor_reuniao_externa", reuniao({ local: "R. Tuiuti, 1200", deslocamento: "eu_vou", videochamada: false }), p());
    expect(r.escolherLugar).toBeUndefined();
    expect(r.proposta?.resumo).toContain("local: R. Tuiuti, 1200\nVocê vai até Carlos.");
    expect(r.proposta?.resumo).toContain("▸ *Carlos*, 1 h antes: lembrete, sem rota");
    expect(r.proposta?.resumo).toContain("▸ *Você*, 1h30 antes: «Hora de sair», com Google Maps e Waze");
    const encontro = await executarFerramenta("propor_reuniao_externa", reuniao({ local: "Café Lema, R. Augusta, 2100", deslocamento: "nos_encontramos" }), p());
    expect(encontro.proposta?.resumo).toContain("Vocês se encontram lá.");
    expect(encontro.proposta?.resumo).toContain("▸ *Carlos*, 1h30 antes: lembrete com Google Maps e Waze");
    expect(encontro.proposta?.resumo).toContain("▸ *Você*, 1h30 antes: «Hora de sair»");
  });
});

describe("a agenda de contatos de fora de cada pessoa, e juntar ao cadastro do M4", () => {
  const m4: PessoaM4[] = [
    { chave: "perfil:00000000-0000-4000-8000-0000000000e1", nome: "Eric Souza", telefone: "5511999990010", email: "eric@m4.test" },
    { chave: "perfil:00000000-0000-4000-8000-0000000000e2", nome: "João da Silva Santos", telefone: "5511988887777", email: null },
    { chave: "perfil:00000000-0000-4000-8000-0000000000e3", nome: "João Pereira Lima", telefone: null, email: "jpl@m4.test" },
  ];
  const ext = (o: Partial<Externo>): Externo => ({
    id: "x1",
    telefone: "5511977775555",
    nome: "Carlos Mendes",
    criadoPor: DONO.telefone,
    waId: null,
    apresentadoEm: null,
    bloqueadoEm: null,
    email: null,
    esquecidoEm: null,
    vinculadoA: null,
    naoE: [],
    ...o,
  });
  const meus = [
    ext({}),
    ext({ id: "x2", nome: "João Silva", telefone: "5511988887777" }),
    ext({ id: "x3", nome: "Marta Lins", telefone: "5521977776666", esquecidoEm: new Date() }),
    ext({ id: "x4", nome: "Paula Reis", telefone: "5521966665555", vinculadoA: "perfil:00000000-0000-4000-8000-0000000000e1" }),
  ];
  const comLista = (o: Partial<PortasFerramentas> = {}) =>
    portas({ externos: async () => meus, pessoasDoM4: async () => m4, contatos: async () => [{ telefone: "5511988887777", nome: "João da Silva Santos" }], ...o });

  it("as quatro ferramentas e a reunião pedem a chave: equipe sem ela não usa nenhuma", async () => {
    const { p, registrarProposta } = comLista({ remetente: EQUIPE });
    for (const [nome, entrada] of [
      ["listar_contatos", {}],
      ["guardar_contato", { nome: "Carlos", telefone: "11 97777-5555", email: null }],
      ["esquecer_contato", { id: "x1" }],
      ["propor_conciliacao", { id: "x2", pessoa: null }],
    ] as const) {
      const r = await executarFerramenta(nome, entrada, p);
      expect(r.erro, nome).toBe(true);
      expect(r.conteudo, nome).toContain("ainda não tem a chave");
    }
    expect(registrarProposta).not.toHaveBeenCalled();
    expect((await executarFerramenta("listar_contatos", {}, comLista({ remetente: EQUIPE, podeExternos: true }).p)).erro).toBe(false);
  });

  it("listar mostra só os ativos — sem o esquecido e sem o juntado — e quem do M4 pode ser o mesmo", async () => {
    const r = await executarFerramenta("listar_contatos", {}, comLista().p);
    expect(r.conteudo).toBe(
      "• Carlos Mendes — final 5555 [id x1]\n" +
        "• João Silva — final 7777 — pode ser João da Silva Santos, do M4 (o mesmo telefone) [id x2]",
    );
  });

  it("guardar o que foi digitado vale na hora; telefone do M4 não é guardado; e-mail torto é recusado", async () => {
    const { p } = comLista();
    const r = await executarFerramenta("guardar_contato", { nome: "Bia Costa", telefone: "(21) 95555-4444", email: "Bia@Costa.com" }, p);
    expect(r.erro).toBe(false);
    expect(p.salvarExterno).toHaveBeenCalledWith({ nome: "Bia Costa", telefone: "5521955554444", email: "bia@costa.com" });
    const doM4 = await executarFerramenta("guardar_contato", { nome: "Eric", telefone: "11 99999-0010", email: null }, p);
    expect(doM4.conteudo).toContain("*Eric Souza* já está no M4 (final 0010)");
    expect((await executarFerramenta("guardar_contato", { nome: "Bia", telefone: "21 95555-4444", email: "bia@" }, p)).conteudo).toContain(
      "«bia@» não parece um e-mail",
    );
    expect(p.salvarExterno).toHaveBeenCalledOnce();
  });

  it("esquecer só o que é da lista desta pessoa — e vale na hora", async () => {
    const { p } = comLista();
    expect((await executarFerramenta("esquecer_contato", { id: "x1" }, p)).conteudo).toContain("Carlos Mendes saiu da lista de contatos de fora");
    expect(p.esquecerExterno).toHaveBeenCalledWith("x1");
    expect((await executarFerramenta("esquecer_contato", { id: "x3" }, p)).erro).toBe(true);
    expect((await executarFerramenta("esquecer_contato", { id: "de-outra-pessoa" }, p)).erro).toBe(true);
    expect(p.esquecerExterno).toHaveBeenCalledOnce();
  });

  it("juntar: pelo que bateu, ou pelo nome que a pessoa disse — sempre como PROPOSTA", async () => {
    const { p, registrarProposta } = comLista();
    const r = await executarFerramenta("propor_conciliacao", { id: "x2", pessoa: null }, p);
    expect(r.proposta?.proposta).toEqual({
      acao: "conciliar",
      externo: { id: "x2", nome: "João Silva", telefone: "5511988887777" },
      pessoa: { chave: "perfil:00000000-0000-4000-8000-0000000000e2", nome: "João da Silva Santos" },
      motivo: "telefone",
      mesmoNome: true,
    });
    expect(r.proposta?.resumo).toContain("e *João da Silva Santos*, do M4, têm o mesmo telefone.");
    // nada bate com o Carlos: sem o nome, não junta
    expect((await executarFerramenta("propor_conciliacao", { id: "x1", pessoa: null }, p)).conteudo).toContain(
      "ninguém no cadastro do M4 tem o telefone ou o e-mail de Carlos Mendes",
    );
    // a pessoa disse quem é
    const dito = await executarFerramenta("propor_conciliacao", { id: "x1", pessoa: "Eric" }, p);
    expect(dito.proposta?.proposta).toMatchObject({ motivo: "dito", pessoa: { nome: "Eric Souza" } });
    // dois Joões no M4: pergunta o sobrenome
    expect((await executarFerramenta("propor_conciliacao", { id: "x1", pessoa: "João" }, p)).conteudo).toContain(
      "há 2 pessoas no M4 que podem ser «João»: João da Silva Santos e João Pereira Lima. Pergunte o sobrenome.",
    );
    expect(registrarProposta).toHaveBeenCalledTimes(2);
  });

  it("reunião: o contato de fora que entrou no M4, e o nome que é dos dois lados, perguntam em vez de escolher", async () => {
    const reuniao = { telefone: null, titulo: null, inicio: "2026-10-09T10:00", fim: "2026-10-09T11:00", local: null, descricao: null, videochamada: true };
    const { p, registrarProposta } = comLista();
    const entrou = await executarFerramenta("propor_reuniao_externa", { ...reuniao, pessoa: "João Silva" }, p);
    expect(entrou.conteudo).toContain("«João Silva», dos contatos de fora, tem o telefone de João da Silva Santos, do M4");
    expect(entrou.conteudo).toContain("propor_conciliacao junta os dois");
    const dosDois = comLista({
      externos: async () => [ext({ nome: "Eric Lima" })],
      contatos: async () => [{ telefone: "5511999990010", nome: "Eric Souza" }],
    });
    const r = await executarFerramenta("propor_reuniao_externa", { ...reuniao, pessoa: "Eric" }, dosDois.p);
    expect(r.conteudo).toContain("«Eric» pode ser Eric Lima, dos contatos de fora, ou Eric Souza, do M4. Pergunte qual");
    // o esquecido não é achado pelo nome
    expect((await executarFerramenta("propor_reuniao_externa", { ...reuniao, pessoa: "Marta" }, p)).conteudo).toContain("não conheço «Marta»");
    expect(registrarProposta).not.toHaveBeenCalled();
    expect(dosDois.registrarProposta).not.toHaveBeenCalled();
  });
});

describe("Etapa 2 — reunião e anotações na pendência", () => {
  const contador = () => evento({ id: "ev-cont", inicio: "2026-10-09T10:00", fim: "2026-10-09T11:00", titulo: "Reunião com contador" });

  it("pendência para uma reunião fica com o dia dela, sem perguntar o prazo, e guarda as notas", async () => {
    const { p, anotarTarefa } = portas({ listarEventos: async () => [contador()] });
    const r = await executarFerramenta(
      "anotar_pendencia",
      { texto: "levar o balancete", data: null, hora: null, recorrencia: null, modo: "lembrar", perguntar_prazo: true, notas: " de novembro ", reuniao_id: "google:ev-cont" },
      p,
    );
    expect(r.erro).toBe(false);
    expect(r.perguntarPrazo).toBeUndefined();
    expect(anotarTarefa).toHaveBeenCalledWith(
      expect.objectContaining({
        data: "2026-10-09",
        modo: "prazo",
        aguardaPrazo: false,
        notas: "de novembro",
        reuniao: { eventoId: "ev-cont", titulo: "Reunião com contador", inicio: "2026-10-09T10:00" },
      }),
    );
    expect(r.conteudo).toContain("aparece no lembrete dela");
  });

  it("reunião que não está na agenda é erro e nada é gravado", async () => {
    const { p, anotarTarefa } = portas({ listarEventos: async () => [contador()] });
    const r = await executarFerramenta(
      "anotar_pendencia",
      { texto: "x", data: null, hora: null, recorrencia: null, modo: "prazo", perguntar_prazo: false, notas: null, reuniao_id: "google:outra" },
      p,
    );
    expect(r.erro).toBe(true);
    expect(anotarTarefa).not.toHaveBeenCalled();
  });

  it("anotar_na_pendencia acrescenta ao que já havia", async () => {
    const t: Tarefa = { id: "t1", telefone: "x", texto: "ligar para o banco", data: null, hora: null, recorrencia: null, notas: "11 3333-4444" };
    const { p, atualizarTarefa } = portas({ buscarTarefa: async () => t });
    const r = await executarFerramenta("anotar_na_pendencia", { id: "t1", nota: "renegociar a parcela" }, p);
    expect(r.erro).toBe(false);
    expect(atualizarTarefa).toHaveBeenCalledWith("t1", { notas: "11 3333-4444 · renegociar a parcela" });
  });

  it("listar mostra a reunião e as anotações", async () => {
    const t: Tarefa = {
      id: "t1", telefone: "x", texto: "levar o balancete", data: "2026-10-09", hora: null, recorrencia: null,
      notas: "de novembro", reuniao: { eventoId: "ev-cont", titulo: "Reunião com contador", inicio: "2026-10-09T10:00" },
    };
    const r = await executarFerramenta("listar_pendencias", {}, portas({ listarTarefas: async () => [t] }).p);
    expect(r.conteudo).toContain("para a reunião «Reunião com contador»");
    expect(r.conteudo).toContain("anotações: de novembro");
  });
});

describe("preparar_uber (fase 1: link, nunca pede o carro)", () => {
  const CGH = { nome: "Aeroporto de Congonhas", endereco: "Av. Washington Luís, s/n - Vila Congonhas, São Paulo - SP", lat: -23.6261, lng: -46.6564 };
  const SHOP_A = { nome: "Shopping Eldorado", endereco: "Av. Rebouças, 3970 - Pinheiros, São Paulo - SP", lat: -23.5726, lng: -46.6965 };
  const SHOP_B = { nome: "Shopping Ibirapuera", endereco: "Av. Ibirapuera, 3103 - Indianópolis, São Paulo - SP", lat: -23.6106, lng: -46.6665 };

  it("destino claro: devolve a corrida com o link da Uber e não registra proposta", async () => {
    const { p, registrarProposta } = portas({ buscarDestinos: async () => [CGH] });
    const r = await executarFerramenta("preparar_uber", { destino: "aeroporto de congonhas", origem: null }, p);
    expect(r.erro).toBe(false);
    expect(r.corrida).toContain("https://m.uber.com/ul/?action=setPickup&pickup=my_location");
    expect(r.corrida).toContain("dropoff%5Blatitude%5D=-23.626100");
    expect(r.corrida).toContain("Corrida pronta para confirmar");
    expect(registrarProposta).not.toHaveBeenCalled();
  });
  it("ambíguo: pede para perguntar qual, sem corrida", async () => {
    const { p } = portas({ buscarDestinos: async () => [SHOP_A, SHOP_B] });
    const r = await executarFerramenta("preparar_uber", { destino: "shopping", origem: null }, p);
    expect(r.corrida).toBeUndefined();
    expect(r.conteudo).toContain("Shopping Eldorado");
    expect(r.conteudo).toContain("Shopping Ibirapuera");
  });
  it("«casa» sem endereço: pergunta, não busca", async () => {
    const buscarDestinos = vi.fn(async () => [CGH]);
    const { p } = portas({ buscarDestinos });
    const r = await executarFerramenta("preparar_uber", { destino: "minha casa", origem: null }, p);
    expect(r.erro).toBe(true);
    expect(buscarDestinos).not.toHaveBeenCalled();
  });
  it("com origem dita, a partida vai preenchida", async () => {
    const { p } = portas({ buscarDestinos: async (t: string) => (t.includes("Eldorado") ? [SHOP_A] : [CGH]) });
    const r = await executarFerramenta("preparar_uber", { destino: "Congonhas", origem: "Shopping Eldorado" }, p);
    expect(r.corrida).toContain("pickup%5Blatitude%5D=-23.572600");
    expect(r.corrida).toContain("Saindo de: Shopping Eldorado");
  });
  it("sem busca configurada: erro claro", async () => {
    const { p } = portas();
    const r = await executarFerramenta("preparar_uber", { destino: "Congonhas", origem: null }, p);
    expect(r.erro).toBe(true);
  });
});

describe("iPhone — Calendário, Contatos e Lembretes (06/12)", () => {
  const SINC = new Date(AGORA.getTime() - 12 * 60_000).toISOString();
  const conexao = { sincronizadoEm: SINC, total: 1, calendarios: [] };
  const iphone = (conectados: ("calendario" | "contatos" | "lembretes")[]) => ({
    conexoes: async () => Object.fromEntries(conectados.map((c) => [c, conexao])),
    eventos: vi.fn(async () => [
      { idAparelho: "e1", calendario: "Pessoal", titulo: "Dentista", inicio: "2026-10-08T12:00:00.000Z", fim: "2026-10-08T13:00:00.000Z", diaInteiro: false, local: null },
    ]),
    contatos: async () => [{ idAparelho: "c1", nome: "Diego Alves", telefones: ["+5511988887777"], emails: ["diego@exemplo.com"] }],
    lembretes: async () => [{ idAparelho: "l1", lista: "Mercado", titulo: "Leite", venceEm: null, diaInteiro: false }],
  });

  it("calendário não conectado: diz onde conectar (no app), sem inventar nada", async () => {
    const { p } = portas();
    const r = await executarFerramenta("consultar_calendario_iphone", { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" }, p);
    expect(r.erro).toBe(false);
    expect(r.conteudo).toContain("não está conectado");
    expect(r.conteudo).toContain("Configurações → Conectores → Calendário");
  });

  it("«o que tenho no calendário do iPhone amanhã»: lê o espelho e diz há quanto sincronizou", async () => {
    const io = iphone(["calendario"]);
    const { p } = portas({ iphone: io });
    const r = await executarFerramenta("consultar_calendario_iphone", { inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00" }, p);
    expect(r.conteudo).toContain("Calendário do iPhone — sincronizado há 12 min");
    expect(r.conteudo).toContain("Dentista [Pessoal]");
    expect(io.eventos).toHaveBeenCalledWith(new Date("2026-10-08T03:00:00.000Z"), new Date("2026-10-09T03:00:00.000Z"));
  });

  it("«qual o telefone do Diego»: acha nos Contatos do iPhone", async () => {
    const { p } = portas({ iphone: iphone(["contatos"]) });
    const r = await executarFerramenta("buscar_contato", { nome: "diego" }, p);
    expect(r.conteudo).toContain("Diego Alves: tel. +5511988887777 · e-mail diego@exemplo.com (Contatos do iPhone)");
    expect(r.conteudo).toContain("sincronizado há 12 min");
  });

  it("buscar_contato também olha os contatos de fora; sem iPhone, avisa que não está conectado", async () => {
    const ext = { id: "x1", nome: "Diego Prado", telefone: "5521955554444", criadoPor: DONO.telefone, waId: null, apresentadoEm: null, bloqueadoEm: null, email: null } as Externo;
    const { p } = portas({ externos: async () => [ext] });
    const r = await executarFerramenta("buscar_contato", { nome: "Diego" }, p);
    expect(r.conteudo).toContain("Diego Prado: tel. +5521955554444 (contatos de fora)");
    expect(r.conteudo).toContain("Contatos do iPhone não está conectado");
  });

  it("lembretes em aberto, por lista", async () => {
    const { p } = portas({ iphone: iphone(["lembretes"]) });
    const r = await executarFerramenta("listar_lembretes_iphone", {}, p);
    expect(r.conteudo).toContain("Lista «Mercado»:\n- Leite (sem data)");
  });

  it("🔴 «me lembra de comprar pão»: só PROPÕE — o resumo diz que o app grava e precisa estar aberto", async () => {
    const { p, registrarProposta } = portas({ iphone: iphone(["lembretes"]) });
    const r = await executarFerramenta("propor_lembrete_iphone", { titulo: "Comprar pão", quando: null, lista: null }, p);
    expect(r.proposta?.proposta).toEqual({ acao: "iphone_lembrete", titulo: "Comprar pão", quando: null, lista: null });
    expect(registrarProposta).toHaveBeenCalledOnce();
    expect(r.proposta?.resumo).toContain("precisa estar aberto");
    expect(r.proposta?.direto).toBeUndefined();
  });

  it("propor no iPhone sem o conector: não registra nada", async () => {
    const { p, registrarProposta } = portas({ iphone: iphone(["contatos"]) });
    const r = await executarFerramenta("propor_evento_iphone", { titulo: "Dentista", inicio: "2026-10-08T09:00", fim: "2026-10-08T10:00", local: null }, p);
    expect(r.conteudo).toContain("Calendário do iPhone não está conectado");
    expect(registrarProposta).not.toHaveBeenCalled();
  });

  it("evento no passado é recusado", async () => {
    const { p } = portas({ iphone: iphone(["calendario"]) });
    const r = await executarFerramenta("propor_evento_iphone", { titulo: "X", inicio: "2026-10-06T09:00", fim: "2026-10-06T10:00", local: null }, p);
    expect(r.erro).toBe(true);
  });
});
