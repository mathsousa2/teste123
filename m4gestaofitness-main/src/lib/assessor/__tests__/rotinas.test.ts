import { describe, expect, it, vi } from "vitest";
import type { NotaPronta } from "../notas";
import { contatoAtivo, type Convite, type Externo } from "../externos";
import { avisoDevido, descreverFalta, executarRotinas, textoDoLembrete, type DepsRotinas, type PessoaRotina, type RecadoAgendado } from "../rotinas";
import { instanteDeLocal } from "../tempo";
import { resumoDoMes } from "../despesas";
import {
  PREFERENCIAS_PADRAO,
  type CompromissoAssessor,
  type ConfigAssessor,
  type EventoAgenda,
  type Pendencia,
  type PessoaM4,
  type Preferencias,
  type Proposta,
  type Tarefa,
} from "../tipos";

// Horários em São Paulo (UTC−3). 07/10/2026 é quarta-feira.
const sp = (local: string) => instanteDeLocal(local)!;

const CFG: ConfigAssessor = { calendarId: "agenda-m4", calendarNome: "M4", lembretePadraoMinutos: 30, googleConectado: true };

const pessoa = (o: Partial<PessoaRotina> & { prefs?: Partial<Preferencias> } = {}): PessoaRotina => {
  const { prefs, ...resto } = o;
  return {
    telefone: "5511999990001",
    nome: "Gustavo Medeiros",
    papel: "dono",
    para: "551199990001",
    preferencias: { ...PREFERENCIAS_PADRAO, ...prefs },
    ultimaEntrada: null,
    // A agenda do M4; vê inteira quem é dono (o padrão até a 0066).
    agenda: { conta: null, calendarId: "agenda-m4", nome: "M4", visaoCompleta: (resto.papel ?? "dono") === "dono" },
    ...resto,
  };
};
const ANA = (prefs: Partial<Preferencias> = {}, o: Partial<PessoaRotina> = {}) =>
  pessoa({ telefone: "5511999990002", nome: "Ana", papel: "equipe", para: "5511999990002", prefs, ...o });

const reuniao = (o: Partial<CompromissoAssessor> = {}): CompromissoAssessor => ({
  id: "c1",
  googleEventId: "ev-reuniao",
  calendarId: "agenda-m4",
  titulo: "Reunião com contador",
  inicio: sp("2026-10-08T15:00"),
  fim: sp("2026-10-08T16:00"),
  local: null,
  criadoPorTelefone: "5511999990002",
  lembretesMinutos: null,
  criadoEm: sp("2026-10-01T10:00"),
  ...o,
});

const evento = (o: Partial<EventoAgenda> & Pick<EventoAgenda, "id" | "inicio" | "fim">): EventoAgenda => ({
  quando: "",
  diaInteiro: false,
  titulo: "Dentista",
  local: null,
  livre: false,
  criadoEm: sp("2026-10-01T10:00"),
  link: null,
  convidados: 0,
  ...o,
});

function mundo(o: {
  agora: string;
  pessoas: PessoaRotina[];
  compromissos?: CompromissoAssessor[];
  eventos?: EventoAgenda[];
  escolhidos?: Record<string, number[] | null>;
  cfg?: ConfigAssessor;
  tarefas?: Tarefa[];
  recados?: RecadoAgendado[];
  /** Telefones do cadastro do M4 que não estão na lista do Matheus IV. */
  doM4?: string[];
  /** As anotações do Gemini prontas; `null` = sem a permissão. */
  notas?: NotaPronta[] | null;
  /** O documento de cada anotação; ausente = a leitura falha. */
  docs?: Record<string, { nome: string; texto: string }>;
  /** O evento do Google de cada compromisso, pelo id do evento. */
  eventoDe?: Record<string, EventoAgenda>;
  /** Os convites pelo WhatsApp abertos, com quem é de fora e o compromisso. */
  convites?: { convite: Convite; externo: Externo; compromisso: CompromissoAssessor }[];
  /** Os contatos de fora de todas as pessoas, e o cadastro do M4. */
  externos?: Externo[];
  m4?: PessoaM4[];
  /** Telefones com uma proposta esperando «sim». */
  comProposta?: string[];
  /** Os modelos aprovados na Meta (cache); ausente = sem `modelosAprovados` (sempre o antigo). */
  aprovados?: string[];
  /** Modelos cujo envio falha (pausado depois do cache, por exemplo). */
  falhamModelos?: string[];
}) {
  let agora = sp(o.agora);
  const avisos = new Map<string, { resultado?: string; erro?: string; completo?: string }>();
  const textos: { para: string; texto: string; botoes?: { id: string; titulo: string }[]; link?: { rotulo: string; url: string } }[] = [];
  const locais: { para: string; endereco: string }[] = [];
  const templates: { para: string; nome: string; params: string[]; payloads?: string[]; sufixos?: string[] }[] = [];
  const compromissos = o.compromissos ?? [];
  const recados = [...(o.recados ?? [])];
  const propostas: { telefone: string; proposta: Proposta; resumo: string; expiraEm: Date; descartada?: boolean }[] = [];
  const deps: DepsRotinas = {
    agora: () => agora,
    config: async () => o.cfg ?? CFG,
    // Agenda do M4 desconectada = quem não tem agenda própria fica sem agenda nenhuma.
    pessoas: async () =>
      o.pessoas.map((p) => (p.agenda && p.agenda.conta == null && !(o.cfg ?? CFG).googleConectado ? { ...p, agenda: null } : p)),
    compromissos: async (de, ate) => compromissos.filter((c) => c.inicio >= de && c.inicio < ate),
    eventos: vi.fn(async (_conta: string | null, _cal: string, de: Date, ate: Date) =>
      (o.eventos ?? []).filter((e) => sp(e.inicio) < ate && sp(e.fim) > de),
    ),
    lembretesGoogle: async () => new Map(Object.entries(o.escolhidos ?? {})),
    reivindicar: async (tel, tipo, chave) => {
      const k = `${tel}|${tipo}|${chave}`;
      if (avisos.has(k)) return false;
      avisos.set(k, {});
      return true;
    },
    concluir: async (tel, tipo, chave, resultado, erro) => {
      const k = `${tel}|${tipo}|${chave}`;
      avisos.set(k, { ...avisos.get(k), resultado, erro });
    },
    enviarTexto: vi.fn(async (para: string, texto: string) => {
      textos.push({ para, texto });
      return { ok: true };
    }),
    enviarTemplate: vi.fn(async (para: string, nome: string, params: string[]) => {
      templates.push({ para, nome, params });
      return (o.falhamModelos ?? []).includes(nome) ? { ok: false, erro: "132015 paused" } : { ok: true };
    }),
    // Como a transição do servidor (07/12): o `_v2`; se não está aprovado, a reserva (o antigo).
    enviarTemplateComLinks: vi.fn(async (para: string, nome: string, params: string[], sufixos: string[], reserva?: { nome: string; params: string[] }) => {
      const tentar = (n: string, ps: string[]) => {
        templates.push({ para, nome: n, params: ps, sufixos });
        return !(o.falhamModelos ?? []).includes(n);
      };
      if (tentar(nome, params) || (reserva && tentar(reserva.nome, reserva.params))) return { ok: true };
      return { ok: false, erro: "132001 does not exist" };
    }),
    enviarTemplateBotoes: vi.fn(async (para: string, nome: string, params: string[], payloads: string[]) => {
      templates.push({ para, nome, params, payloads });
      return (o.falhamModelos ?? []).includes(nome) ? { ok: false, erro: "132015 paused" } : { ok: true };
    }),
    ...(o.aprovados ? { modelosAprovados: vi.fn(async () => new Set(o.aprovados)) } : {}),
    enviarBotoes: vi.fn(async (para: string, texto: string, botoes: { id: string; titulo: string }[]) => {
      textos.push({ para, texto, botoes });
      return { ok: true };
    }),
    enviarLink: vi.fn(async (para: string, texto: string, rotulo: string, url: string) => {
      textos.push({ para, texto, link: { rotulo, url } });
      return { ok: true };
    }),
    enviarLocal: vi.fn(async (para: string, endereco: string) => {
      locais.push({ para, endereco });
      return { ok: true };
    }),
    guardarCompleta: vi.fn(async (tel: string, tipo: string, chave: string, completo: string) => {
      const k = `${tel}|${tipo}|${chave}`;
      if (!avisos.has(k)) return null;
      avisos.set(k, { ...avisos.get(k), completo });
      return `00000000-0000-4000-8000-${String(avisos.size).padStart(12, "0")}`;
    }),
    registrarSaida: async () => {},
    tarefasAbertas: async () => (o.tarefas ?? []).map((t) => ({ ...t })),
    moverTarefa: vi.fn(async () => {}),
    recadosDevidos: async (agoraR: Date) => recados.filter((r) => r.proximaEm <= agoraR),
    notasProntas: vi.fn(async () => (o.notas === undefined ? [] : o.notas)),
    eventoDoCompromisso: vi.fn(async (c: CompromissoAssessor) => o.eventoDe?.[c.googleEventId] ?? null),
    compromissosComConvidados: async (de: Date, ate: Date) =>
      compromissos.filter((c) => c.convidados?.length && c.inicio >= de && c.inicio < ate),
    convitesAbertos: async (de: Date, ate: Date) =>
      (o.convites ?? []).filter((x) => ["aguardando_contato", "enviado", "confirmado"].includes(x.convite.estado) && x.compromisso.inicio >= de && x.compromisso.inicio < ate),
    marcarConvite: vi.fn(async (id: string, campos: { linkEnviadoEm?: Date; cobradoEm?: Date }) => {
      const x = (o.convites ?? []).find((y) => y.convite.id === id)!;
      if (campos.linkEnviadoEm) x.convite.linkEnviadoEm = campos.linkEnviadoEm;
      if (campos.cobradoEm) x.convite.cobradoEm = campos.cobradoEm;
    }),
    enviarAoExterno: vi.fn(async (e: Externo, deNome: string, texto: string, livre?: string) => {
      textos.push({ para: e.telefone, texto: livre ?? `${deNome} pediu para avisar: ${texto}` });
      return { ok: true };
    }),
    textoDaNota: vi.fn(async (_conta: string | null, doc: string) => {
      const d = o.docs?.[doc];
      if (!d) throw new Error("Google: HTTP 404");
      return d;
    }),
    destinoRecado: async (tel: string) => {
      const p = o.pessoas.find((x) => x.telefone === tel);
      if (p) return { para: p.para, janelaAberta: !!p.ultimaEntrada && agora.getTime() - p.ultimaEntrada.getTime() < 24 * 3_600_000, nome: p.nome };
      return (o.doM4 ?? []).includes(tel) ? { para: tel, janelaAberta: false, nome: null } : null;
    },
    externosAtivos: async () => (o.externos ?? []).filter(contatoAtivo),
    pessoasDoM4: async () => o.m4 ?? [],
    pendenciaAguardando: async (tel: string) =>
      (o.comProposta ?? []).includes(tel) || propostas.some((p) => p.telefone === tel && !p.descartada && p.expiraEm > agora)
        ? ({ id: "p-x", telefone: tel, proposta: {} as Proposta, resumo: "", expiraEm: agora } as Pendencia)
        : null,
    registrarProposta: vi.fn(async (telefone: string, proposta: Proposta, resumo: string, expiraEm: Date) => {
      propostas.push({ telefone, proposta, resumo, expiraEm });
    }),
    descartarProposta: vi.fn(async (telefone: string) => {
      const p = propostas.find((x) => x.telefone === telefone && !x.descartada);
      if (p) p.descartada = true;
      return !!p;
    }),
    avancarRecado: vi.fn(async (id: string, proximaEm: Date | null) => {
      const r = recados.find((x) => x.id === id)!;
      if (proximaEm) r.proximaEm = proximaEm;
      else recados.splice(recados.indexOf(r), 1);
    }),
  };
  return {
    deps,
    avisos,
    propostas,
    textos,
    locais,
    templates,
    compromissos,
    rodar: (quando?: string) => {
      if (quando) agora = sp(quando);
      return executarRotinas(deps);
    },
  };
}

describe("qual aviso é devido", () => {
  const alvo = { inicio: sp("2026-10-08T15:00"), minutos: [1440, 60], criadoEm: sp("2026-10-01T10:00") };

  it("o mais perto do início entre os que já chegaram; nada antes nem depois de começar", () => {
    expect(avisoDevido(alvo, sp("2026-10-07T14:00"))).toBeNull();
    expect(avisoDevido(alvo, sp("2026-10-07T15:05"))).toBe(1440);
    expect(avisoDevido(alvo, sp("2026-10-08T14:02"))).toBe(60);
    expect(avisoDevido(alvo, sp("2026-10-08T15:00"))).toBeNull();
  });

  it("quem marcou 30 min antes não recebe o aviso de 1 h", () => {
    const recente = { inicio: sp("2026-10-08T15:00"), minutos: [60], criadoEm: sp("2026-10-08T14:30") };
    expect(avisoDevido(recente, sp("2026-10-08T14:31"))).toBeNull();
  });

  it("descreve o quanto falta", () => {
    expect(descreverFalta(58 * 60_000)).toBe("em 58 min");
    expect(descreverFalta(23.9 * 3_600_000)).toBe("em 1 dia");
    expect(descreverFalta(3 * 3_600_000 + 10 * 60_000)).toBe("em 3 h");
  });
});

describe("lembretes", () => {
  it("regra da pessoa com dois avisos: cada um sai uma vez, na hora; fora da janela vai a chamada simples (nada guardado)", async () => {
    const w = mundo({ agora: "2026-10-07T15:05", pessoas: [ANA({ lembretesMinutos: [1440, 60] })], compromissos: [reuniao()] });
    expect((await w.rodar()).lembretes).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates).toEqual([
      { para: "5511999990002", nome: "m4_lembrete_compromisso", params: ["amanhã", "15h–16h Reunião com contador"] },
    ]);
    expect((await w.rodar("2026-10-07T15:10")).lembretes.enviado).toBe(0);
    expect((await w.rodar("2026-10-08T14:02")).lembretes.enviado).toBe(1);
    expect(w.templates).toHaveLength(2);
  });

  it("dentro da janela de 24 h vai a versão completa, no esqueleto, com quanto falta", async () => {
    const w = mundo({
      agora: "2026-10-08T14:02",
      pessoas: [ANA({ lembretesMinutos: [60] }, { ultimaEntrada: sp("2026-10-08T09:00") })],
      compromissos: [reuniao()],
    });
    await w.rodar();
    expect(w.textos).toEqual([
      { para: "5511999990002", texto: "*Lembrete · em 58 min*\n\n*15h–16h* Reunião com contador\n\n_Precisa remarcar? É só me dizer._" },
    ]);
  });

  it("dentro da janela: online leva o botão «Entrar na reunião»; presencial leva a rota e o pino do mapa", async () => {
    const ana = () => ANA({ lembretesMinutos: [60] }, { ultimaEntrada: sp("2026-10-08T09:00") });
    const online = mundo({
      agora: "2026-10-08T14:02", pessoas: [ana()], compromissos: [reuniao()],
      eventoDe: { "ev-reuniao": evento({ id: "ev-reuniao", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", link: "https://meet.google.com/abc" }) },
    });
    await online.rodar();
    expect(online.textos[0].link).toEqual({ rotulo: "Entrar na reunião", url: "https://meet.google.com/abc" });
    expect(online.locais).toHaveLength(0);

    const presencial = mundo({
      agora: "2026-10-08T14:02", pessoas: [ana()], compromissos: [reuniao()],
      eventoDe: { "ev-reuniao": evento({ id: "ev-reuniao", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", local: "Av. Paulista, 1000" }) },
    });
    await presencial.rodar();
    // 07/12: sem link escrito no lembrete — o local e o pino (a rota com botões é o «Hora de sair»).
    expect(presencial.textos[0].texto).toContain("*Local:* Av. Paulista, 1000");
    expect(presencial.textos[0].texto).not.toContain("Google Maps");
    expect(presencial.locais).toEqual([{ para: expect.any(String), endereco: "Av. Paulista, 1000" }]);
  });

  it("«Hora de sair» (07/12): compromisso com lugar, 1h30 antes, com os botões — uma vez; online ou com convite de fora, não", async () => {
    const augusta = "Rua Augusta, 500";
    const w = mundo({ agora: "2026-10-08T13:29", pessoas: [ANA()], compromissos: [reuniao({ local: augusta })] });
    await w.rodar();
    expect(w.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toHaveLength(0);
    await w.rodar("2026-10-08T13:30");
    const q = "Rua%20Augusta,%20500";
    expect(w.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toEqual([
      { para: expect.any(String), nome: "m4_hora_de_sair_v2", params: ["Ana", "Reunião com contador", "15h", augusta], sufixos: [q, q] },
    ]);
    await w.rodar("2026-10-08T13:45");
    expect(w.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toHaveLength(1);

    // Modelo ainda não aprovado, dentro da janela: o texto com o link curto e o pino.
    const naJanela = mundo({
      agora: "2026-10-08T13:30", pessoas: [ANA({}, { ultimaEntrada: sp("2026-10-08T09:00") })], compromissos: [reuniao({ local: augusta })],
      falhamModelos: ["m4_hora_de_sair_v2", "m4_hora_de_sair"],
    });
    await naJanela.rodar();
    expect(naJanela.textos.at(-1)!.texto).toBe(
      `*Lembrete de compromisso*\n\nAna, seu compromisso *Reunião com contador* é hoje às 15h.\n\n*Local:* ${augusta}\n\nGoogle Maps: https://www.google.com/maps/dir/?api=1&destination=${q}\nWaze: https://waze.com/ul?q=${q}&navigate=yes`,
    );
    expect(naJanela.locais.at(-1)).toMatchObject({ endereco: augusta });

    const online = mundo({
      agora: "2026-10-08T13:30", pessoas: [ANA()], compromissos: [reuniao({ local: augusta })],
      eventoDe: { "ev-reuniao": evento({ id: "ev-reuniao", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", local: augusta, link: "https://meet.google.com/abc" }) },
    });
    await online.rodar();
    expect(online.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toHaveLength(0);
  });

  it("«Hora de sair» nos eventos com endereço do Google (0174): só para quem ligou; sem endereço, com Meet ou do assessor, não", async () => {
    const augusta = "Rua Augusta, 500";
    const ev = (id: string, o: Partial<EventoAgenda> = {}) => evento({ id, inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", titulo: "Dentista", local: augusta, ...o });
    const eventos = [ev("ev-dentista"), ev("ev-sem-local", { local: null }), ev("ev-meet", { link: "https://meet.google.com/x" })];
    const desligado = mundo({ agora: "2026-10-08T13:30", pessoas: [pessoa()], eventos });
    await desligado.rodar();
    expect(desligado.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toHaveLength(0);
    const ligado = mundo({ agora: "2026-10-08T13:30", pessoas: [pessoa({ prefs: { horaDeSairAgendaToda: true } })], eventos });
    await ligado.rodar();
    await ligado.rodar("2026-10-08T13:45");
    const q = "Rua%20Augusta,%20500";
    expect(ligado.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toEqual([
      { para: expect.any(String), nome: "m4_hora_de_sair_v2", params: ["Gustavo", "Dentista", "15h", augusta], sufixos: [q, q] },
    ]);
    // Ligar a hora de sair não liga os lembretes comuns da agenda inteira.
    expect(ligado.templates.filter((t) => !t.nome.startsWith("m4_hora_de_sair"))).toHaveLength(0);
  });

  it("«Quem vai até lá?» (0173): «Hora de sair» a cada telefone da lista; lista vazia = ninguém", async () => {
    const augusta = "Rua Augusta, 500";
    const ERIC = pessoa({ telefone: "5511999990010", nome: "Eric Souza", papel: "equipe", para: "5511999990010" });
    const todos = mundo({
      agora: "2026-10-08T13:30", pessoas: [ANA(), ERIC, pessoa()],
      compromissos: [reuniao({ local: augusta, rotaTelefones: ["5511999990002", "5511999990010"] })],
    });
    await todos.rodar();
    expect(todos.templates.filter((t) => t.nome === "m4_hora_de_sair_v2").map((t) => t.para).sort()).toEqual(["5511999990002", "5511999990010"]);
    await todos.rodar("2026-10-08T13:45");
    expect(todos.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toHaveLength(2);

    const ninguem = mundo({ agora: "2026-10-08T13:30", pessoas: [ANA(), ERIC], compromissos: [reuniao({ local: augusta, rotaTelefones: [] })] });
    await ninguem.rodar();
    expect(ninguem.templates.filter((t) => t.nome === "m4_hora_de_sair_v2")).toHaveLength(0);
  });

  it("a pendência ligada à reunião vai no lembrete dela (Etapa 2)", async () => {
    const r = reuniao();
    const tarefa = {
      id: "t9", telefone: "5511999990002", texto: "levar o balancete", data: "2026-10-08", hora: null, recorrencia: null,
      notas: "de novembro", reuniao: { eventoId: r.googleEventId, titulo: r.titulo, inicio: "2026-10-08T15:00" },
    };
    const w = mundo({
      agora: "2026-10-08T14:02",
      pessoas: [ANA({ lembretesMinutos: [60] }, { ultimaEntrada: sp("2026-10-08T09:00") })],
      compromissos: [r],
      tarefas: [tarefa],
    });
    await w.rodar();
    expect(w.textos[0].texto).toContain("*Para esta reunião*\n• levar o balancete — de novembro");
  });

  it("sem regra, vale o padrão; lembrete próprio vence a regra; [] é nenhum", async () => {
    const padrao = mundo({ agora: "2026-10-08T14:31", pessoas: [ANA()], compromissos: [reuniao()] });
    expect((await padrao.rodar()).lembretes.enviado).toBe(1);

    const proprio = mundo({ agora: "2026-10-08T12:59", pessoas: [ANA({ lembretesMinutos: [30] })], compromissos: [reuniao({ lembretesMinutos: [120] })] });
    expect((await proprio.rodar()).lembretes.enviado).toBe(0);
    expect((await proprio.rodar("2026-10-08T13:00")).lembretes.enviado).toBe(1);

    const nenhum = mundo({ agora: "2026-10-08T14:59", pessoas: [ANA({ lembretesMinutos: [1440, 60, 5] })], compromissos: [reuniao({ lembretesMinutos: [] })] });
    expect((await nenhum.rodar()).lembretes.enviado).toBe(0);
  });

  it("remarcar muda a chave: o horário novo ganha aviso novo", async () => {
    const w = mundo({ agora: "2026-10-08T14:01", pessoas: [ANA({ lembretesMinutos: [60] })], compromissos: [reuniao()] });
    await w.rodar();
    w.compromissos[0] = reuniao({ inicio: sp("2026-10-08T16:00"), fim: sp("2026-10-08T17:00") });
    expect((await w.rodar("2026-10-08T15:01")).lembretes.enviado).toBe(1);
    expect(w.templates[1].params).toEqual(["em 59 min", "16h–17h Reunião com contador"]);
  });

  it("número desativado (fora da lista de pessoas) não recebe nada", async () => {
    const w = mundo({ agora: "2026-10-08T14:31", pessoas: [pessoa()], compromissos: [reuniao()] });
    expect((await w.rodar()).lembretes.enviado).toBe(0);
  });

  it("dono com a agenda inteira: lembra o que foi criado direto no Google, pelo lembrete escolhido; dia inteiro e o que é do assessor ficam de fora", async () => {
    const dono = pessoa({ prefs: { lembrarAgendaToda: true, lembretesMinutos: [60] } });
    const w = mundo({
      agora: "2026-10-08T08:01",
      pessoas: [dono, ANA()],
      compromissos: [reuniao()],
      eventos: [
        evento({ id: "ev-dentista", inicio: "2026-10-08T10:00", fim: "2026-10-08T11:00" }),
        evento({ id: "ev-feriado", inicio: "2026-10-08T00:00", fim: "2026-10-09T00:00", diaInteiro: true, titulo: "Feriado" }),
        evento({ id: "ev-reuniao", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", titulo: "Reunião com contador" }),
      ],
      escolhidos: { "ev-dentista": [120] },
    });
    expect((await w.rodar()).lembretes.enviado).toBe(1);
    expect(w.templates).toEqual([
      { para: "551199990001", nome: "m4_lembrete_compromisso", params: ["em 119 min", "10h–11h Dentista"] },
    ]);
    // às 14:31, a reunião (do assessor, marcada pela Ana) avisa só a Ana — o dono não recebe duplicado
    await w.rodar("2026-10-08T14:31");
    expect(w.templates.map((t) => t.para)).toEqual(["551199990001", "5511999990002"]);
  });

  it("dono sem a agenda inteira: o Google nem é consultado para lembretes", async () => {
    const w = mundo({ agora: "2026-10-08T09:01", pessoas: [pessoa()], eventos: [evento({ id: "x", inicio: "2026-10-08T10:00", fim: "2026-10-08T11:00" })] });
    await w.rodar();
    expect(w.deps.eventos).not.toHaveBeenCalled();
  });

  it("Google fora do ar: os lembretes do que o assessor marcou continuam saindo", async () => {
    const w = mundo({
      agora: "2026-10-08T14:31",
      pessoas: [pessoa({ prefs: { lembrarAgendaToda: true } }), ANA()],
      compromissos: [reuniao()],
    });
    (w.deps.eventos as any).mockRejectedValueOnce(new Error("Google 503"));
    expect((await w.rodar()).lembretes.enviado).toBe(1);
  });
});

describe("resumos", () => {
  const agendaDeQuarta = [
    evento({ id: "a", inicio: "2026-10-07T09:00", fim: "2026-10-07T10:00", titulo: "Reunião com contador", local: "Escritório" }),
    evento({ id: "b", inicio: "2026-10-07T00:00", fim: "2026-10-08T00:00", diaInteiro: true, titulo: "Aniversário da Ana" }),
  ];

  it("resumo do dia: sai uma vez, dentro da hora; texto com a lista quando a janela está aberta", async () => {
    const dono = pessoa({ prefs: { resumoDia: "07:00", resumoDias: [1, 2, 3, 4, 5] }, ultimaEntrada: sp("2026-10-07T06:00") });
    const w = mundo({ agora: "2026-10-07T07:03", pessoas: [dono], eventos: agendaDeQuarta });
    expect((await w.rodar()).resumos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.textos[0].texto).toBe(
      "Bom dia, Gustavo!\n*Agenda de hoje · quarta, 07/10*\n\n*dia inteiro* Aniversário da Ana\n*9h–10h* Reunião com contador · Escritório\n\n_Quer mudar algo? É só me dizer._",
    );
    expect((await w.rodar("2026-10-07T07:08")).resumos.enviado).toBe(0);
  });

  it("fora da janela de 24 h: a chamada — o primeiro compromisso e o que está guardado; o «Ver agenda» leva à completa", async () => {
    const w = mundo({ agora: "2026-10-07T07:03", pessoas: [pessoa({ prefs: { resumoDia: "07:00" } })], eventos: agendaDeQuarta });
    await w.rodar();
    expect(w.templates).toHaveLength(1);
    const t = w.templates[0];
    expect(t.nome).toBe("m4_resumo_1");
    expect(t.params).toEqual(["hoje · quarta, 07/10", "Primeiro: 9h Reunião com contador", "mais 1 compromisso"]);
    expect(t.payloads).toHaveLength(1);
    expect(t.payloads![0]).toMatch(/^ver:[0-9a-f-]{36}$/);
    // Variável de template não aceita quebra de linha.
    expect(t.params.join("")).not.toMatch(/\n/);
    // A completa ficou guardada no aviso, para o botão.
    expect(w.avisos.get("5511999990001|resumo_dia|2026-10-07")?.completo).toContain("*Agenda de hoje · quarta, 07/10*");
  });

  it("antes da hora, mais de 1 h depois, ou em dia não escolhido: nada", async () => {
    const prefs = { resumoDia: "07:00", resumoDias: [1, 2, 3, 4, 5] };
    expect((await mundo({ agora: "2026-10-07T06:58", pessoas: [pessoa({ prefs })] }).rodar()).resumos.enviado).toBe(0);
    expect((await mundo({ agora: "2026-10-07T08:01", pessoas: [pessoa({ prefs })] }).rodar()).resumos.enviado).toBe(0);
    // 10/10/2026 é sábado
    expect((await mundo({ agora: "2026-10-10T07:03", pessoas: [pessoa({ prefs })] }).rodar()).resumos.enviado).toBe(0);
  });

  it("resumo da noite fala de AMANHÃ: domingo à noite sai (segunda é dia útil), sexta à noite não", async () => {
    const prefs = { resumoNoite: "21:00", resumoDias: [1, 2, 3, 4, 5] };
    const domingo = mundo({ agora: "2026-10-11T21:02", pessoas: [pessoa({ prefs, ultimaEntrada: sp("2026-10-11T20:00") })] });
    await domingo.rodar();
    expect(domingo.textos[0].texto).toBe(
      "Boa noite, Gustavo!\n*Agenda de amanhã · segunda, 12/10*\n\nNenhum compromisso amanhã.\n\n_Quer mudar algo? É só me dizer._",
    );
    expect((await mundo({ agora: "2026-10-09T21:02", pessoas: [pessoa({ prefs })] }).rodar()).resumos.enviado).toBe(0);
  });

  it("resumo da semana: só na segunda, com os dias agrupados", async () => {
    const prefs = { resumoSemana: "08:00" };
    const eventos = [
      evento({ id: "s1", inicio: "2026-10-12T09:00", fim: "2026-10-12T10:00", titulo: "Reunião de equipe" }),
      evento({ id: "s2", inicio: "2026-10-15T14:00", fim: "2026-10-15T15:00", titulo: "Visita à obra" }),
    ];
    const seg = mundo({ agora: "2026-10-12T08:05", pessoas: [pessoa({ prefs, ultimaEntrada: sp("2026-10-12T07:00") })], eventos });
    await seg.rodar();
    expect(seg.textos[0].texto).toBe(
      "Bom dia, Gustavo!\n*Agenda da semana · 12/10 a 18/10*\n\n*segunda, 12/10*\n• 9h–10h Reunião de equipe\n\n*quinta, 15/10*\n• 14h–15h Visita à obra\n\n_Quer mudar algo? É só me dizer._",
    );
    const semTexto = mundo({ agora: "2026-10-12T08:05", pessoas: [pessoa({ prefs })], eventos });
    await semTexto.rodar();
    expect(semTexto.templates[0].nome).toBe("m4_resumo_1");
    expect(semTexto.templates[0].params).toEqual(["12/10 a 18/10", "Primeiro: segunda, 9h Reunião de equipe", "mais 1 compromisso na semana"]);
    expect((await mundo({ agora: "2026-10-13T08:05", pessoas: [pessoa({ prefs })], eventos }).rodar()).resumos.enviado).toBe(0);
  });

  it("equipe recebe só o que ela marcou — nem a agenda do dono, nem o de outra pessoa", async () => {
    const w = mundo({
      agora: "2026-10-08T07:01",
      pessoas: [ANA({ resumoDia: "07:00" }, { ultimaEntrada: sp("2026-10-08T06:00") })],
      compromissos: [reuniao(), reuniao({ id: "c2", titulo: "Do outro", criadoPorTelefone: "5511999990003" })],
      eventos: [evento({ id: "g", inicio: "2026-10-08T10:00", fim: "2026-10-08T11:00", titulo: "Particular do dono" })],
    });
    await w.rodar();
    expect(w.textos[0].texto).toBe(
      "Bom dia, Ana!\n*Agenda de hoje · quinta, 08/10*\n\n*15h–16h* Reunião com contador\n\n_Quer mudar algo? É só me dizer._",
    );
    expect(w.deps.eventos).not.toHaveBeenCalled();
  });

  it("Google fora do ar no resumo: fica «falhou» com o motivo, não «não sei»", async () => {
    const w = mundo({ agora: "2026-10-07T07:03", pessoas: [pessoa({ prefs: { resumoDia: "07:00" } })] });
    (w.deps.eventos as any).mockRejectedValueOnce(new Error("Google 503"));
    expect((await w.rodar()).resumos).toEqual({ enviado: 0, falhou: 1 });
    expect(w.avisos.get("5511999990001|resumo_dia|2026-10-07")).toEqual({ resultado: "falhou", erro: "Google 503" });
  });

  it("sem Google conectado, nenhum resumo", async () => {
    const w = mundo({ agora: "2026-10-07T07:03", pessoas: [pessoa({ prefs: { resumoDia: "07:00" } })], cfg: { ...CFG, googleConectado: false } });
    expect((await w.rodar()).resumos.enviado).toBe(0);
  });
});

describe("pendências nas rotinas", () => {
  const tarefa = (o: Partial<Tarefa>): Tarefa => ({ id: "t1", telefone: "5511999990001", texto: "falar com o João", data: "2026-10-07", hora: null, recorrencia: null, ...o });

  it("com hora: o aviso sai na hora, uma vez", async () => {
    const w = mundo({ agora: "2026-10-07T15:02", pessoas: [pessoa()], tarefas: [tarefa({ hora: "15:00" })] });
    expect((await w.rodar()).tarefas).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates[0]).toEqual({ para: "551199990001", nome: "m4_pendencia", params: ["agora, 15h", "falar com o João"], payloads: ["pf:t1", "p1h:t1"] });
    expect((await w.rodar("2026-10-07T15:07")).tarefas.enviado).toBe(0);
  });

  it("às 9h, quem não tem resumo do dia recebe as sem hora e as atrasadas, numa mensagem só", async () => {
    const w = mundo({
      agora: "2026-10-07T09:03",
      pessoas: [pessoa({ ultimaEntrada: sp("2026-10-07T08:00") })],
      tarefas: [tarefa({}), tarefa({ id: "t2", texto: "pagar a guia", data: "2026-10-05" }), tarefa({ id: "t3", texto: "amanhã", data: "2026-10-08" })],
    });
    await w.rodar();
    expect(w.textos).toEqual([
      {
        para: "551199990001",
        texto:
          "Bom dia, Gustavo!\n*Pendências de hoje · quarta, 07/10*\n\n*Pendências*\n• pagar a guia (atrasada, de 05/10)\n• falar com o João\n\n_Já fez alguma? É só me dizer._",
      },
    ]);
    expect((await w.rodar("2026-10-07T09:10")).tarefas.enviado).toBe(0);
  });

  it("08/12 — o aviso das 9h fora da janela vai no «Tarefa agendada» (Utilidade): a primeira com os botões dela, as outras na lista", async () => {
    const w = mundo({
      agora: "2026-10-07T09:03",
      pessoas: [pessoa()],
      aprovados: ["m4_pendencia_v2", "m4_pendencia_v2_1", "m4_pendencia_v2_2"],
      tarefas: [tarefa({}), tarefa({ id: "t2", texto: "pagar a guia", data: "2026-10-05" })],
    });
    await w.rodar();
    expect(w.templates).toHaveLength(1);
    const t = w.templates[0] as { nome: string; params: string[]; payloads: string[] };
    expect(t.nome).toBe("m4_pendencia_v2_1");
    expect(t.params).toEqual(["hoje", "pagar a guia (atrasada, de 05/10)", "falar com o João"]);
    expect(t.payloads.slice(0, 3)).toEqual(["pf:t2", "p1h:t2", "pc:t2"]);
    expect(t.payloads[3]).toMatch(/^ver:/);

    const uma = mundo({ agora: "2026-10-07T09:03", pessoas: [pessoa()], aprovados: ["m4_pendencia_v2"], tarefas: [tarefa({})] });
    await uma.rodar();
    expect(uma.templates[0]).toMatchObject({ nome: "m4_pendencia_v2", params: ["hoje", "falar com o João"] });
  });

  it("quem tem resumo do dia não recebe o aviso das 9h — as pendências vão no resumo, junto com a agenda", async () => {
    const dono = pessoa({ prefs: { resumoDia: "07:00" }, ultimaEntrada: sp("2026-10-07T06:00") });
    const nove = mundo({ agora: "2026-10-07T09:03", pessoas: [dono], tarefas: [tarefa({})] });
    expect((await nove.rodar()).tarefas.enviado).toBe(0);

    const sete = mundo({
      agora: "2026-10-07T07:01",
      pessoas: [dono],
      tarefas: [tarefa({})],
      eventos: [evento({ id: "a", inicio: "2026-10-07T10:00", fim: "2026-10-07T11:00", titulo: "Reunião" })],
    });
    await sete.rodar();
    expect(sete.textos[0].texto).toBe(
      "Bom dia, Gustavo!\n*Agenda de hoje · quarta, 07/10*\n\n*10h–11h* Reunião\n\n*Pendências*\n• falar com o João\n\n_Quer mudar algo? É só me dizer._",
    );
  });

  it("na chamada do resumo, a pendência aparece como «guardada» — o que existe, não o que é", async () => {
    const w = mundo({ agora: "2026-10-07T07:01", pessoas: [pessoa({ prefs: { resumoDia: "07:00" } })], tarefas: [tarefa({})] });
    await w.rodar();
    expect(w.templates[0].nome).toBe("m4_resumo_1");
    expect(w.templates[0].params).toEqual(["hoje · quarta, 07/10", "Nenhum compromisso hoje.", "1 pendência para hoje"]);
    expect(w.templates[0].params.join(" ")).not.toContain("João");
  });

  it("recorrente cujo dia passou anda para a próxima ocorrência antes de tudo", async () => {
    const w = mundo({ agora: "2026-10-07T07:01", pessoas: [pessoa()], tarefas: [tarefa({ data: "2026-10-05", recorrencia: "semanal" })] });
    await w.rodar();
    expect(w.deps.moverTarefa).toHaveBeenCalledWith("t1", "2026-10-12");
  });

  it("equipe também recebe as próprias pendências — e só as próprias", async () => {
    const w = mundo({
      agora: "2026-10-07T09:01",
      pessoas: [pessoa(), ANA({}, { ultimaEntrada: sp("2026-10-07T08:00") })],
      tarefas: [tarefa({ telefone: "5511999990002", texto: "da Ana" }), tarefa({ id: "t2", texto: "do Gustavo" })],
    });
    await w.rodar();
    const daAna = w.textos.find((t) => t.para === "5511999990002")!;
    expect(daAna.texto).toContain("da Ana");
    expect(daAna.texto).not.toContain("do Gustavo");
  });
});

describe("recados agendados", () => {
  const recado = (o: Partial<RecadoAgendado> = {}): RecadoAgendado => ({
    id: "r1",
    deTelefone: "5511999990001",
    para: ["5511999990002"],
    texto: "Reunião de equipe às 10h.",
    proximaEm: sp("2026-10-09T09:00"),
    recorrencia: null,
    ...o,
  });

  it("na hora, sai para cada um com o nome de quem pediu; o simples conclui", async () => {
    const w = mundo({ agora: "2026-10-09T09:02", pessoas: [pessoa(), ANA()], recados: [recado()] });
    expect((await w.rodar()).recados).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates[0]).toEqual({ para: "5511999990002", nome: "m4_recado", params: ["Gustavo", "Reunião de equipe às 10h."] });
    expect(w.deps.avancarRecado).toHaveBeenCalledWith("r1", null);
  });

  it("mais de 1 h atrasado (cron fora do ar), não sai: falha dita e a recorrente anda", async () => {
    const w = mundo({ agora: "2026-10-09T10:05", pessoas: [pessoa(), ANA()], recados: [recado({ recorrencia: "diaria" })] });
    expect((await w.rodar()).recados).toEqual({ enviado: 0, falhou: 1 });
    expect(w.templates).toHaveLength(0);
    expect(w.avisos.get("5511999990002|recado|r1|" + sp("2026-10-09T09:00").toISOString())?.resultado).toBe("falhou");
    expect(w.deps.avancarRecado).toHaveBeenCalledWith("r1", sp("2026-10-10T09:00"));
  });

  it("antes da hora, nada", async () => {
    const w = mundo({ agora: "2026-10-09T08:58", pessoas: [pessoa(), ANA()], recados: [recado()] });
    expect((await w.rodar()).recados.enviado).toBe(0);
  });

  it("recorrente de dias úteis: sexta → segunda, mesma hora", async () => {
    const w = mundo({ agora: "2026-10-09T09:01", pessoas: [pessoa(), ANA()], recados: [recado({ recorrencia: "dias_uteis" })] });
    await w.rodar();
    expect(w.deps.avancarRecado).toHaveBeenCalledWith("r1", sp("2026-10-12T09:00"));
  });

  it("quem está só no cadastro do M4 (não fala com o Matheus IV) recebe pelo template", async () => {
    const w = mundo({ agora: "2026-10-09T09:01", pessoas: [pessoa()], doM4: ["5511999990030"], recados: [recado({ para: ["5511999990030"] })] });
    expect((await w.rodar()).recados).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates).toEqual([{ para: "5511999990030", nome: "m4_recado", params: ["Gustavo", "Reunião de equipe às 10h."] }]);
  });

  it("destinatário desativado não recebe, e conta como falha", async () => {
    const w = mundo({ agora: "2026-10-09T09:01", pessoas: [pessoa()], recados: [recado()] });
    expect((await w.rodar()).recados).toEqual({ enviado: 0, falhou: 1 });
    expect(w.avisos.get("5511999990002|recado|r1|" + sp("2026-10-09T09:00").toISOString())).toEqual({ resultado: "numero_inativo", erro: undefined });
  });

  it("texto livre quando a janela de 24 h do destinatário está aberta", async () => {
    const w = mundo({ agora: "2026-10-09T09:01", pessoas: [pessoa(), ANA({}, { ultimaEntrada: sp("2026-10-09T08:00") })], recados: [recado()] });
    await w.rodar();
    expect(w.textos).toEqual([{ para: "5511999990002", texto: "Olá, Ana! Gustavo pediu para avisar: Reunião de equipe às 10h." }]);
  });
});

describe("anotações do Gemini: os próximos passos chegam ao dono, uma vez", () => {
  const NOTA: NotaPronta = { id: "conferenceRecords/r1/smartNotes/n1", documento: "doc1", link: "https://docs.google.com/document/d/doc1/view" };
  const DOC = {
    nome: "Reunião de gestão – 2026/10/09 10:00 GMT-03:00 – Anotações do Gemini",
    texto: "Resumo\nRevisamos o orçamento.\n\nPróximas etapas sugeridas\n* [Eric Souza] Mandar o orçamento das esteiras até sexta.\n* [Gustavo Medeiros] Revisar o contrato de Taipas.\n\nVocê deve revisar as anotações do Gemini.",
  };

  it("o dono recebe os passos e a pergunta; a equipe não; na segunda rodada, nada", async () => {
    const w = mundo({
      agora: "2026-10-09T11:00",
      pessoas: [pessoa({ ultimaEntrada: sp("2026-10-09T09:00") }), ANA({}, { ultimaEntrada: sp("2026-10-09T09:00") })],
      notas: [NOTA],
      docs: { doc1: DOC },
    });
    expect((await w.rodar()).notas).toEqual({ enviado: 1, falhou: 0 });
    expect(w.textos).toEqual([
      {
        para: "551199990001",
        texto:
          "A *Reunião de gestão* terminou. Próximos passos anotados pelo Gemini:\n" +
          "• Eric — Mandar o orçamento das esteiras até sexta.\n" +
          "• você — Revisar o contrato de Taipas.\n\n" +
          "Quer que eu anote os seus e avise os outros?\n" +
          "Anotações: https://docs.google.com/document/d/doc1/view",
      },
    ]);
    expect((await w.rodar("2026-10-09T11:05")).notas.enviado).toBe(0);
    expect(w.deps.textoDaNota).toHaveBeenCalledTimes(1);
  });

  it("fora da janela de 24 h vai pelo template, com os passos numa linha", async () => {
    const w = mundo({ agora: "2026-10-09T11:00", pessoas: [pessoa()], notas: [NOTA], docs: { doc1: DOC } });
    await w.rodar();
    expect(w.templates).toEqual([
      {
        para: "551199990001",
        nome: "m4_notas_reuniao",
        params: [
          "Reunião de gestão",
          "[Eric Souza] Mandar o orçamento das esteiras até sexta.; [Gustavo Medeiros] Revisar o contrato de Taipas.",
        ],
      },
    ]);
  });

  it("sem a permissão das anotações (null), nada acontece e não é erro", async () => {
    const w = mundo({ agora: "2026-10-09T11:00", pessoas: [pessoa()], notas: null });
    expect((await w.rodar()).notas).toEqual({ enviado: 0, falhou: 0 });
    expect(w.textos).toHaveLength(0);
  });

  it("documento que não se lê: falha dita, e não tenta de novo a cada 5 min", async () => {
    const w = mundo({ agora: "2026-10-09T11:00", pessoas: [pessoa()], notas: [NOTA], docs: {} });
    expect((await w.rodar()).notas).toEqual({ enviado: 0, falhou: 1 });
    expect(w.avisos.get(`5511999990001|notas|${NOTA.id}`)?.resultado).toBe("falhou");
    expect((await w.rodar("2026-10-09T11:05")).notas).toEqual({ enviado: 0, falhou: 0 });
  });

  it("Google desconectado: nem consulta", async () => {
    const w = mundo({ agora: "2026-10-09T11:00", pessoas: [pessoa()], notas: [NOTA], docs: { doc1: DOC }, cfg: { ...CFG, googleConectado: false } });
    await w.rodar();
    expect(w.deps.notasProntas).not.toHaveBeenCalled();
  });
});

describe("rotinas com a agenda de cada pessoa", () => {
  const ANA_PROPRIA = { conta: "5511999990002", calendarId: "ana@m4gestaofitness.com.br", nome: "ana@m4gestaofitness.com.br", visaoCompleta: true };

  it("o resumo de quem conectou a própria vem DA PRÓPRIA (a conta e a agenda dela)", async () => {
    const w = mundo({
      agora: "2026-10-07T07:01",
      pessoas: [ANA({ resumoDia: "07:00" }, { agenda: ANA_PROPRIA })],
      eventos: [evento({ id: "x", inicio: "2026-10-07T10:00", fim: "2026-10-07T11:00", titulo: "Dentista" })],
    });
    await w.rodar();
    expect(w.deps.eventos).toHaveBeenCalledWith("5511999990002", "ana@m4gestaofitness.com.br", expect.any(Date), expect.any(Date));
    expect(w.templates[0].params[1]).toContain("Dentista");
  });

  it("«lembrar a agenda toda» de quem tem a própria lê a dela; o do dono, a do M4", async () => {
    const w = mundo({
      agora: "2026-10-08T14:00",
      pessoas: [pessoa({ prefs: { lembrarAgendaToda: true } }), ANA({ lembrarAgendaToda: true }, { agenda: ANA_PROPRIA })],
    });
    await w.rodar();
    const chamadas = (w.deps.eventos as any).mock.calls.map((c: any[]) => [c[0], c[1]]);
    expect(chamadas).toContainEqual([null, "agenda-m4"]);
    expect(chamadas).toContainEqual(["5511999990002", "ana@m4gestaofitness.com.br"]);
  });

  it("as anotações do Gemini de cada conta vão a quem é dela — nunca cruzam", async () => {
    const w = mundo({
      agora: "2026-10-09T11:00",
      pessoas: [pessoa({ ultimaEntrada: sp("2026-10-09T09:00") }), ANA({}, { agenda: ANA_PROPRIA, ultimaEntrada: sp("2026-10-09T09:00") })],
      docs: {
        "doc-m4": { nome: "Reunião do M4 – Anotações do Gemini", texto: "Next steps\n* passo do M4" },
        "doc-ana": { nome: "Reunião da Ana – Anotações do Gemini", texto: "Next steps\n* passo da Ana" },
      },
    });
    w.deps.notasProntas = vi.fn(async (conta: string | null) =>
      conta === null
        ? [{ id: "n-m4", documento: "doc-m4", link: "https://docs/m4" }]
        : [{ id: "n-ana", documento: "doc-ana", link: "https://docs/ana" }],
    );
    expect((await w.rodar()).notas).toEqual({ enviado: 2, falhou: 0 });
    const para = (tel: string) => w.textos.filter((t) => t.para === tel).map((t) => t.texto).join("\n");
    expect(para("551199990001")).toContain("passo do M4");
    expect(para("551199990001")).not.toContain("passo da Ana");
    expect(para("5511999990002")).toContain("passo da Ana");
    expect(para("5511999990002")).not.toContain("passo do M4");
  });

  it("na agenda do M4, o resumo de quem é da equipe não traz o que foi marcado na agenda própria de alguém", async () => {
    const w = mundo({
      agora: "2026-10-08T07:01",
      pessoas: [ANA({ resumoDia: "07:00" })],
      compromissos: [
        reuniao({ id: "c1", titulo: "Na do M4", inicio: sp("2026-10-08T15:00"), fim: sp("2026-10-08T16:00"), criadoPorTelefone: "5511999990002" }),
        reuniao({ id: "c2", titulo: "Na própria", inicio: sp("2026-10-08T17:00"), fim: sp("2026-10-08T18:00"), criadoPorTelefone: "5511999990002", contaTelefone: "5511999990002" }),
      ],
    });
    await w.rodar();
    expect(w.templates[0].params[1]).toContain("Na do M4");
    expect(w.templates[0].params[1]).not.toContain("Na própria");
  });
});

describe("o lembrete na voz do Matheus IV", () => {
  const a = (inicio: string, fim: string) => ({ pessoa: pessoa(), titulo: "Reunião com contador", inicio: sp(inicio), fim: sp(fim) });
  it("no mesmo dia, quanto falta; amanhã, «amanhã»; mais longe, o dia", () => {
    expect(textoDoLembrete(a("2026-10-08T15:00", "2026-10-08T16:00"), sp("2026-10-08T14:30"))).toBe("Gustavo, em 30 min: *Reunião com contador*, das 15h às 16h.");
    expect(textoDoLembrete(a("2026-10-08T15:00", "2026-10-08T16:00"), sp("2026-10-07T15:00"))).toBe("Gustavo, amanhã: *Reunião com contador*, das 15h às 16h.");
    expect(textoDoLembrete(a("2026-10-12T15:30", "2026-10-12T16:00"), sp("2026-10-08T15:00"))).toBe("Gustavo, segunda, 12/10: *Reunião com contador*, das 15h30 às 16h.");
  });
});

describe("reuniões com quem é de fora, nas rotinas", () => {
  const GUSTAVO = "5511999990001";
  const comJoao = (o: Partial<CompromissoAssessor> = {}) =>
    reuniao({
      id: "c9",
      googleEventId: "ev-joao",
      titulo: "Reunião com João Silva",
      inicio: sp("2026-10-08T10:00"),
      fim: sp("2026-10-08T11:00"),
      criadoPorTelefone: GUSTAVO,
      ...o,
    });
  const joao = (o: Partial<Externo> = {}): Externo => ({
    id: "e1",
    telefone: "5511988887777",
    nome: "João Silva",
    criadoPor: GUSTAVO,
    waId: "5511988887777",
    apresentadoEm: sp("2026-10-06T12:00"),
    bloqueadoEm: null,
    ...o,
  });
  const convite = (o: Partial<Convite> = {}): Convite => ({
    id: "k1",
    codigo: "ABC123",
    externoId: "e1",
    compromissoId: "c9",
    criadoPor: GUSTAVO,
    estado: "confirmado",
    linkEnviadoEm: null,
    cobradoEm: null,
    criadoEm: sp("2026-10-06T10:00"),
    ...o,
  });
  const comMeet = { "ev-joao": evento({ id: "ev-joao", inicio: "2026-10-08T10:00", fim: "2026-10-08T11:00", link: "https://meet.google.com/abc-defg-hij" }) };

  it("confirmou: o link vai para a pessoa 30 min antes, uma vez — e não antes disso", async () => {
    const w = mundo({ agora: "2026-10-08T09:25", pessoas: [pessoa()], eventoDe: comMeet, convites: [{ convite: convite(), externo: joao(), compromisso: comJoao() }] });
    expect((await w.rodar()).externos).toEqual({ enviado: 0, falhou: 0 });
    expect((await w.rodar("2026-10-08T09:31")).externos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.textos).toEqual([
      { para: "5511988887777", texto: "João, a reunião com Gustavo é hoje às 10h. Link: https://meet.google.com/abc-defg-hij" },
    ]);
    expect(w.deps.marcarConvite).toHaveBeenCalledWith("k1", { linkEnviadoEm: sp("2026-10-08T09:31") });
    expect(w.deps.enviarAoExterno).toHaveBeenCalledWith(
      expect.anything(), "Gustavo", "a reunião é hoje às 10h. Link: https://meet.google.com/abc-defg-hij", expect.any(String),
      {
        acao: { rotulo: "Entrar na reunião", url: "https://meet.google.com/abc-defg-hij" },
        modelo: {
          nome: "m4_lembrete_convidado_online",
          params: ["João", "Gustavo", "10h"],
          sufixos: ["abc-defg-hij"],
          texto: "*Lembrete de reunião*\n\nJoão, sua reunião com Gustavo é hoje às 10h.\n\n_É online: toque abaixo para entrar._",
        },
      },
    );
    expect((await w.rodar("2026-10-08T09:36")).externos.enviado).toBe(0);
    expect(w.textos).toHaveLength(1);
  });

  it("presencial vai com o local; quem pediu para não receber mais, nada; quem não confirmou não recebe link", async () => {
    const presencial = mundo({
      agora: "2026-10-08T09:31",
      pessoas: [pessoa()],
      convites: [{ convite: convite(), externo: joao(), compromisso: comJoao({ local: "Av. Paulista, 1000" }) }],
    });
    await presencial.rodar();
    expect(presencial.textos[0].texto).toBe(
      "João, a reunião com Gustavo é hoje às 10h. Local: Av. Paulista, 1000.\n\n*Como chegar:*\nGoogle Maps: https://www.google.com/maps/dir/?api=1&destination=Av.%20Paulista,%201000\nWaze: https://waze.com/ul?q=Av.%20Paulista,%201000&navigate=yes",
    );
    // O pino (dentro da janela) segue junto: o endereço e o nome da reunião; fora dela, o modelo presencial.
    expect(presencial.deps.enviarAoExterno).toHaveBeenCalledWith(
      expect.anything(), "Gustavo", expect.any(String), expect.any(String),
      {
        endereco: "Av. Paulista, 1000",
        nomeDoLocal: expect.any(String),
        modelo: expect.objectContaining({ nome: "m4_lembrete_convidado_v2", params: ["João", "Gustavo", "10h", "Av. Paulista, 1000"] }),
      },
    );

    const bloqueado = mundo({
      agora: "2026-10-08T09:31",
      pessoas: [pessoa()],
      eventoDe: comMeet,
      convites: [{ convite: convite(), externo: joao({ bloqueadoEm: sp("2026-10-07T12:00") }), compromisso: comJoao() }],
    });
    expect((await bloqueado.rodar()).externos.enviado).toBe(0);
    expect(bloqueado.textos).toHaveLength(0);

    const semResposta = mundo({
      agora: "2026-10-08T09:31",
      pessoas: [pessoa()],
      eventoDe: comMeet,
      convites: [{ convite: convite({ estado: "enviado", cobradoEm: sp("2026-10-07T10:05") }), externo: joao(), compromisso: comJoao() }],
    });
    await semResposta.rodar();
    expect(semResposta.textos.filter((t) => t.para === "5511988887777")).toHaveLength(0);
  });

  it("quem vai até quem (07/12): «eu vou até ele» — o convidado sem rota 1 h antes; o dono, «Hora de sair» 1h30 antes", async () => {
    const tuiuti = "R. Tuiuti, 1200 - Tatuapé";
    const w = mundo({
      agora: "2026-10-08T08:30",
      pessoas: [pessoa()],
      convites: [{ convite: convite({ deslocamento: "dono_vai" }), externo: joao(), compromisso: comJoao({ local: tuiuti }) }],
    });
    // 8h30: só o dono (fora da janela: o modelo com Maps e Waze); o convidado ainda não.
    expect((await w.rodar()).externos).toEqual({ enviado: 1, falhou: 0 });
    const q = encodeURIComponent(tuiuti).replace(/%2C/g, ","); // o link curto (07/12)
    expect(w.templates).toEqual([
      { para: "551199990001", nome: "m4_lembrete_rota_v2", params: ["Gustavo", "João Silva", "10h", tuiuti], sufixos: [q, q] },
    ]);
    expect(w.textos.filter((t) => t.para === "5511988887777")).toHaveLength(0);
    expect((await w.rodar("2026-10-08T08:59")).externos.enviado).toBe(0);
    // 9h: o convidado, sem rota nem pino — o modelo «visita».
    expect((await w.rodar("2026-10-08T09:00")).externos.enviado).toBe(1);
    expect(w.textos[0]).toEqual({ para: "5511988887777", texto: `João, Gustavo vai até você hoje às 10h para a reunião. Local: ${tuiuti}.` });
    expect(w.deps.enviarAoExterno).toHaveBeenLastCalledWith(expect.anything(), "Gustavo", expect.any(String), expect.any(String), {
      modelo: expect.objectContaining({ nome: "m4_lembrete_convidado_visita", params: ["João", "Gustavo", "10h", tuiuti], sufixos: [] }),
    });
    // Nada em dobro.
    expect((await w.rodar("2026-10-08T09:30")).externos.enviado).toBe(0);
  });

  it("«nos encontramos lá»: os dois recebem a rota, 1h30 antes; o modelo do dono ainda não aprovado cai no lembrete de sempre", async () => {
    const w = mundo({
      agora: "2026-10-08T08:30",
      pessoas: [pessoa()],
      falhamModelos: ["m4_lembrete_rota_v2", "m4_lembrete_rota"],
      convites: [{ convite: convite({ deslocamento: "encontro" }), externo: joao(), compromisso: comJoao({ local: "Café Lema, R. Augusta, 2100" }) }],
    });
    expect((await w.rodar()).externos).toEqual({ enviado: 2, falhou: 0 });
    expect(w.textos[0].texto).toContain("*Como chegar:*");
    expect(w.templates.map((t) => t.nome)).toEqual(["m4_lembrete_rota_v2", "m4_lembrete_rota", "m4_lembrete_compromisso"]);
    expect(w.templates[2].params[0]).toBe("hora de sair, às 10h");
  });

  it("«ele vem até mim» (ou convite de antes): como sempre — rota só ao convidado, nada ao dono", async () => {
    const w = mundo({
      agora: "2026-10-08T08:30",
      pessoas: [pessoa()],
      convites: [{ convite: convite({ deslocamento: "convidado_vem" }), externo: joao(), compromisso: comJoao({ local: "Av. Paulista, 1000" }) }],
    });
    expect((await w.rodar()).externos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates).toHaveLength(0);
    expect(w.textos[0].texto).toContain("*Como chegar:*");
  });

  it("«Pergunte a ele» e o endereço não veio: o dono é avisado na véspera, uma vez; o convidado não recebe aviso vazio", async () => {
    const w = mundo({
      agora: "2026-10-07T12:00",
      pessoas: [pessoa()],
      convites: [{ convite: convite({ deslocamento: "dono_vai", aguardaEndereco: true }), externo: joao(), compromisso: comJoao({ local: null }) }],
    });
    expect((await w.rodar()).externos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates[0]).toMatchObject({ nome: "m4_lembrete_compromisso", params: ["João Silva ainda não mandou o endereço", expect.any(String)] });
    expect((await w.rodar("2026-10-08T09:30")).externos.enviado).toBe(0);
    expect(w.textos.filter((t) => t.para === "5511988887777")).toHaveLength(0);
  });

  it("antecedência: presencial às 10h avisa às 8h30; online às 10h, às 9h30; local + Meet conta como online", async () => {
    const pres = () => [{ convite: convite(), externo: joao(), compromisso: comJoao({ local: "Rua Augusta, 500" }) }];
    const p1 = mundo({ agora: "2026-10-08T08:29", pessoas: [pessoa()], convites: pres() });
    expect((await p1.rodar()).externos.enviado).toBe(0);
    expect((await p1.rodar("2026-10-08T08:30")).externos.enviado).toBe(1);
    expect(p1.textos[0].texto).toMatch(/^João, a reunião com Gustavo é hoje às 10h\. Local: Rua Augusta, 500\./);

    const o1 = mundo({ agora: "2026-10-08T09:00", pessoas: [pessoa()], eventoDe: comMeet, convites: [{ convite: convite(), externo: joao(), compromisso: comJoao() }] });
    expect((await o1.rodar()).externos.enviado).toBe(0);
    expect((await o1.rodar("2026-10-08T09:29")).externos.enviado).toBe(0);
    expect((await o1.rodar("2026-10-08T09:30")).externos.enviado).toBe(1);

    const ambos = mundo({
      agora: "2026-10-08T08:30", pessoas: [pessoa()], eventoDe: comMeet,
      convites: [{ convite: convite(), externo: joao(), compromisso: comJoao({ local: "Rua Augusta, 500" }) }],
    });
    expect((await ambos.rodar()).externos.enviado).toBe(0);
    expect((await ambos.rodar("2026-10-08T09:30")).externos.enviado).toBe(1);
    expect(ambos.textos[0].texto).toContain("Link: https://meet.google.com/abc-defg-hij");
  });

  it("marcada em cima da hora: confirmou 20 min antes → o aviso sai na rodada seguinte, com a hora certa; depois do início, nada", async () => {
    const w = mundo({ agora: "2026-10-08T09:40", pessoas: [pessoa()], convites: [{ convite: convite(), externo: joao(), compromisso: comJoao({ local: "Rua Augusta, 500" }) }] });
    expect((await w.rodar()).externos.enviado).toBe(1);
    expect(w.textos[0].texto).toContain("é hoje às 10h");

    const tarde = mundo({ agora: "2026-10-08T10:00", pessoas: [pessoa()], convites: [{ convite: convite(), externo: joao(), compromisso: comJoao({ local: "Rua Augusta, 500" }) }] });
    expect((await tarde.rodar()).externos.enviado).toBe(0);
  });

  it("link que não é Meet: sem modelo (vai o recado fora da janela)", async () => {
    const zoom = { "ev-joao": evento({ id: "ev-joao", inicio: "2026-10-08T10:00", fim: "2026-10-08T11:00", link: "https://zoom.us/j/123" }) };
    const w = mundo({ agora: "2026-10-08T09:31", pessoas: [pessoa()], eventoDe: zoom, convites: [{ convite: convite(), externo: joao(), compromisso: comJoao() }] });
    await w.rodar();
    expect(w.deps.enviarAoExterno).toHaveBeenCalledWith(
      expect.anything(), "Gustavo", expect.any(String), expect.any(String), { acao: { rotulo: "Entrar na reunião", url: "https://zoom.us/j/123" } },
    );
  });

  it("sem resposta um dia antes: o dono é avisado uma vez (template fora da janela); link nunca usado ganha a dica", async () => {
    const w = mundo({
      agora: "2026-10-07T10:05",
      pessoas: [pessoa()],
      convites: [{ convite: convite({ estado: "aguardando_contato" }), externo: joao({ apresentadoEm: null, waId: null }), compromisso: comJoao() }],
    });
    expect((await w.rodar()).externos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates).toEqual([
      { para: "551199990001", nome: "m4_lembrete_compromisso", params: ["João Silva ainda não confirmou", "Reunião com João Silva, quinta, 08/10, das 10h às 11h"] },
    ]);
    expect(w.deps.marcarConvite).toHaveBeenCalledWith("k1", { cobradoEm: sp("2026-10-07T10:05") });
    expect((await w.rodar("2026-10-07T10:10")).externos.enviado).toBe(0);

    const naJanela = mundo({
      agora: "2026-10-07T10:05",
      pessoas: [pessoa({ ultimaEntrada: sp("2026-10-07T09:00") })],
      convites: [{ convite: convite({ estado: "aguardando_contato" }), externo: joao(), compromisso: comJoao() }],
    });
    await naJanela.rodar();
    expect(naJanela.textos).toEqual([
      {
        para: "551199990001",
        texto: "Gustavo, João Silva ainda não confirmou *Reunião com João Silva*, quinta, 08/10, das 10h às 11h. O link do convite ainda não foi usado; vale reenviar.",
      },
    ]);
  });

  it("08/12 — sem resposta, fora da janela, com o «Lembrete de compromisso» aprovado: vai ele (Utilidade), com «Ver detalhes»", async () => {
    const w = mundo({
      agora: "2026-10-07T10:05",
      pessoas: [pessoa()],
      aprovados: ["m4_lembrete_v2_1"],
      convites: [{ convite: convite({ estado: "aguardando_contato" }), externo: joao({ apresentadoEm: null, waId: null }), compromisso: comJoao() }],
    });
    expect((await w.rodar()).externos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates).toHaveLength(1);
    const t = w.templates[0] as { nome: string; params: string[]; payloads: string[] };
    expect(t.nome).toBe("m4_lembrete_v2_1");
    expect(t.params[0]).toBe("Reunião com João Silva");
    expect(t.params[1]).toBe("10h");
    expect(t.params[3]).toBe("João Silva ainda não confirmou presença.");
    expect(t.payloads).toHaveLength(1);
    expect(t.payloads[0]).toMatch(/^ver:[0-9a-f-]{36}$/);
  });

  it("08/12 — o «Lembrete de compromisso» falha: vai o antigo, como antes", async () => {
    const w = mundo({
      agora: "2026-10-07T10:05",
      pessoas: [pessoa()],
      aprovados: ["m4_lembrete_v2_1"],
      falhamModelos: ["m4_lembrete_v2_1"],
      convites: [{ convite: convite({ estado: "aguardando_contato" }), externo: joao({ apresentadoEm: null, waId: null }), compromisso: comJoao() }],
    });
    expect((await w.rodar()).externos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates.map((t) => t.nome)).toEqual(["m4_lembrete_v2_1", "m4_lembrete_compromisso"]);
  });

  it("marcou hoje para hoje: não cobra antes de 2 h do convite", async () => {
    const w = mundo({
      agora: "2026-10-08T08:05",
      pessoas: [pessoa()],
      convites: [
        {
          convite: convite({ estado: "aguardando_contato", criadoEm: sp("2026-10-08T08:00") }),
          externo: joao(),
          compromisso: comJoao({ inicio: sp("2026-10-08T14:00"), fim: sp("2026-10-08T15:00") }),
        },
      ],
    });
    expect((await w.rodar()).externos.enviado).toBe(0);
    expect((await w.rodar("2026-10-08T09:55")).externos.enviado).toBe(0);
    expect((await w.rodar("2026-10-08T10:01")).externos.enviado).toBe(1);
  });

  it("A — quem foi convidado por e-mail respondeu: quem marcou é avisado, uma vez por resposta", async () => {
    const respostas: NonNullable<EventoAgenda["respostas"]> = [
      { email: "eric@m4.test", nome: null, status: "accepted" },
      { email: "fulano@empresa.test", nome: "Fulano", status: "needsAction" },
    ];
    const w = mundo({
      agora: "2026-10-07T15:00",
      pessoas: [pessoa()],
      compromissos: [
        reuniao({
          id: "c5",
          googleEventId: "ev-gestao",
          titulo: "Reunião de gestão",
          criadoPorTelefone: GUSTAVO,
          convidados: [
            { nome: "Eric Souza", email: "eric@m4.test" },
            { nome: "Fulano de Tal", email: "fulano@empresa.test" },
          ],
        }),
      ],
      eventoDe: { "ev-gestao": evento({ id: "ev-gestao", inicio: "2026-10-08T15:00", fim: "2026-10-08T16:00", respostas }) },
    });
    expect((await w.rodar()).respostas).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates).toEqual([
      { para: "551199990001", nome: "m4_lembrete_compromisso", params: ["Eric Souza confirmou presença", "Reunião de gestão, quinta, 08/10, das 15h às 16h"] },
    ]);
    expect((await w.rodar("2026-10-07T15:05")).respostas.enviado).toBe(0);
    // mudou de ideia, e o outro respondeu «talvez»: dois avisos novos
    respostas[0].status = "declined";
    respostas[1].status = "tentative";
    expect((await w.rodar("2026-10-07T15:10")).respostas.enviado).toBe(2);
    expect(w.templates.slice(1).map((t) => t.params[0])).toEqual(["Eric Souza recusou o convite", "Fulano de Tal respondeu talvez"]);
  });
});

describe("a rotina pergunta se pode juntar um contato de fora ao cadastro do M4", () => {
  const M4: PessoaM4[] = [{ chave: "perfil:00000000-0000-4000-8000-0000000000e2", nome: "João da Silva Santos", telefone: "5511988887777", email: null }];
  const joao = (o: Partial<Externo> = {}): Externo => ({
    id: "x2",
    telefone: "5511988887777",
    nome: "João Silva",
    criadoPor: "5511999990001",
    waId: null,
    apresentadoEm: null,
    bloqueadoEm: null,
    naoE: [],
    ...o,
  });
  // a última mensagem dele foi às 10h: a janela de 24 h está aberta
  const gustavo = (o: Partial<PessoaRotina> = {}) => pessoa({ ultimaEntrada: sp("2026-10-07T10:00"), ...o });

  it("dentro da janela, sem conversa em andamento: pergunta UMA vez, como proposta que espera o «sim»", async () => {
    const w = mundo({ agora: "2026-10-07T11:00", pessoas: [gustavo()], externos: [joao()], m4: M4 });
    expect((await w.rodar()).conciliacoes).toEqual({ enviado: 1, falhou: 0 });
    expect(w.textos).toEqual([
      {
        para: "551199990001",
        texto:
          "Gustavo, conferindo os seus contatos de fora, achei dois cadastros que podem ser a mesma pessoa:\n\n" +
          "*João Silva* (contato de fora, final 7777)\n" +
          "e *João da Silva Santos*, do M4, têm o mesmo telefone.\n" +
          "Juntando, vale o cadastro do M4: o contato sai da sua lista de fora. Os convites já feitos continuam valendo.\n\n" +
          "Posso juntar? Responda *sim* ou *não*.",
      },
    ]);
    expect(w.propostas).toEqual([
      expect.objectContaining({ telefone: "5511999990001", proposta: expect.objectContaining({ acao: "conciliar", motivo: "telefone" }), expiraEm: sp("2026-10-07T12:00") }),
    ]);
    // a proposta expirou sem resposta: não pergunta de novo
    expect((await w.rodar("2026-10-07T13:00")).conciliacoes.enviado).toBe(0);
    expect(w.templates).toHaveLength(0);
  });

  it("não pergunta: fora da janela (nunca por template), conversa há menos de 10 min, à noite, ou com outra proposta esperando", async () => {
    const casos = [
      mundo({ agora: "2026-10-07T11:00", pessoas: [pessoa()], externos: [joao()], m4: M4 }),
      // escreveu há dois dias: a janela fechou, e pergunta não vai por template
      mundo({ agora: "2026-10-07T11:00", pessoas: [gustavo({ ultimaEntrada: sp("2026-10-05T10:00") })], externos: [joao()], m4: M4 }),
      mundo({ agora: "2026-10-07T10:05", pessoas: [gustavo()], externos: [joao()], m4: M4 }),
      mundo({ agora: "2026-10-07T21:00", pessoas: [gustavo()], externos: [joao()], m4: M4 }),
      mundo({ agora: "2026-10-07T11:00", pessoas: [gustavo()], externos: [joao()], m4: M4, comProposta: ["5511999990001"] }),
    ];
    for (const w of casos) {
      expect((await w.rodar()).conciliacoes.enviado).toBe(0);
      expect(w.textos).toHaveLength(0);
      expect(w.templates).toHaveLength(0);
      expect(w.propostas).toHaveLength(0);
    }
    // a que tinha outra proposta esperando pergunta depois, quando ela se resolve
    const depois = mundo({ agora: "2026-10-07T11:00", pessoas: [gustavo()], externos: [joao()], m4: M4 });
    expect((await depois.rodar()).conciliacoes.enviado).toBe(1);
  });

  it("só para quem tem a chave, só sobre os contatos DELE, e nunca sobre quem o dono disse que não é", async () => {
    const ana = ANA({}, { ultimaEntrada: sp("2026-10-07T10:00") });
    const semChave = mundo({ agora: "2026-10-07T11:00", pessoas: [ana], externos: [joao({ criadoPor: ana.telefone })], m4: M4 });
    expect((await semChave.rodar()).conciliacoes.enviado).toBe(0);
    const comChave = mundo({ agora: "2026-10-07T11:00", pessoas: [{ ...ana, podeExternos: true }], externos: [joao({ criadoPor: ana.telefone })], m4: M4 });
    expect((await comChave.rodar()).conciliacoes.enviado).toBe(1);
    expect(comChave.textos[0].para).toBe("5511999990002");
    const recusado = mundo({ agora: "2026-10-07T11:00", pessoas: [gustavo()], externos: [joao({ naoE: [M4[0].chave] })], m4: M4 });
    expect((await recusado.rodar()).conciliacoes.enviado).toBe(0);
  });

  it("a pergunta que não chegou não fica esperando um «sim»", async () => {
    const w = mundo({ agora: "2026-10-07T11:00", pessoas: [gustavo()], externos: [joao()], m4: M4 });
    vi.mocked(w.deps.enviarTexto).mockResolvedValueOnce({ ok: false, erro: "Meta: HTTP 500" });
    expect((await w.rodar()).conciliacoes).toEqual({ enviado: 0, falhou: 1 });
    expect(w.propostas[0].descartada).toBe(true);
  });
});

describe("vigia dos modelos na Meta", () => {
  const lista = (cat: string) => [
    { nome: "m4_lembrete", status: "APPROVED", categoria: cat },
    { nome: "m4_notas_reuniao", status: "APPROVED", categoria: "UTILITY" },
  ];
  const avisosDosModelos = (w: ReturnType<typeof mundo>) => w.textos.filter((t) => t.texto.includes("Modelos do Matheus IV"));

  it("o Master (dono sem avisos do sistema) não recebe o aviso dos modelos", async () => {
    const dono = pessoa({ ultimaEntrada: sp("2026-10-07T09:30") });
    const master = pessoa({ telefone: "5511999990009", para: "551199990009", nome: "Lucilene", avisosSistema: false, ultimaEntrada: sp("2026-10-07T09:30") });
    const w = mundo({ agora: "2026-10-07T10:02", pessoas: [dono, master] });
    w.deps.modelosNaMeta = async () => lista("MARKETING");
    expect((await w.rodar()).modelos).toEqual({ enviado: 1, falhou: 0 });
    expect(avisosDosModelos(w).map((t) => t.para)).toEqual([dono.para]);
  });

  it("avisa o dono uma vez por retrato, e de novo quando a categoria muda", async () => {
    const dono = pessoa({ ultimaEntrada: sp("2026-10-07T09:30") });
    const w = mundo({ agora: "2026-10-07T10:02", pessoas: [dono, ANA({}, { ultimaEntrada: sp("2026-10-07T09:30") })] });
    let atual = lista("MARKETING");
    w.deps.modelosNaMeta = async () => atual;

    expect((await w.rodar()).modelos).toEqual({ enviado: 1, falhou: 0 });
    expect(avisosDosModelos(w)).toHaveLength(1);
    expect(avisosDosModelos(w)[0].para).toBe(dono.para);
    expect(avisosDosModelos(w)[0].texto).toContain("⚠️ Como Marketing (envio ~9× mais caro): m4_lembrete");

    // Mesmo retrato na hora seguinte: nada.
    await w.rodar("2026-10-07T11:01");
    expect(avisosDosModelos(w)).toHaveLength(1);

    // A Meta reverteu para Utilidade: aviso novo.
    atual = lista("UTILITY");
    await w.rodar("2026-10-07T12:03");
    expect(avisosDosModelos(w)).toHaveLength(2);
    expect(avisosDosModelos(w)[1].texto).toContain("✅ Aprovados como Utilidade: 2 de 2");
    expect(avisosDosModelos(w)[1].texto).not.toContain("Marketing");
  });

  it("consulta só na primeira execução de cada hora, e não de madrugada", async () => {
    const w = mundo({ agora: "2026-10-07T10:07", pessoas: [pessoa()] });
    const consulta = vi.fn(async () => lista("MARKETING"));
    w.deps.modelosNaMeta = consulta;
    await w.rodar();
    await w.rodar("2026-10-07T23:01");
    expect(consulta).not.toHaveBeenCalled();
  });

  it("Meta fora do ar não derruba as outras rotinas", async () => {
    const w = mundo({ agora: "2026-10-07T10:01", pessoas: [pessoa()] });
    w.deps.modelosNaMeta = async () => {
      throw new Error("Graph 500");
    };
    expect((await w.rodar()).modelos).toEqual({ enviado: 0, falhou: 0 });
  });
});

describe("aviso de renovação das convenções coletivas", () => {
  const sinpe = { id: "c1", uf: "SP", nome: "Sinpefesp × SEEAATESP 2026/2027", sindicatoLaboral: "Sinpefesp", desde: "2026-03-01", ate: "2027-02-28", dataBaseMes: 3 };
  const avisos = (w: ReturnType<typeof mundo>) => w.textos.filter((t) => t.texto.includes("Sinpefesp"));

  it("em fevereiro avisa o dono uma vez (não o Master, não a equipe) e não repete no dia seguinte", async () => {
    const dono = pessoa({ ultimaEntrada: sp("2027-02-01T09:30") });
    const master = pessoa({ telefone: "5511999990009", para: "551199990009", nome: "Lucilene", avisosSistema: false, ultimaEntrada: sp("2027-02-01T09:30") });
    const w = mundo({ agora: "2027-02-01T10:02", pessoas: [dono, master, ANA({}, { ultimaEntrada: sp("2027-02-01T09:30") })] });
    w.deps.convencoes = async () => [sinpe];
    expect((await w.rodar()).convencoes).toEqual({ enviado: 1, falhou: 0 });
    expect(avisos(w).map((t) => t.para)).toEqual([dono.para]);
    expect(avisos(w)[0].texto).toContain("vence em 28/02/2027");
    await w.rodar("2027-02-02T10:02");
    expect(avisos(w)).toHaveLength(1);
  });

  it("fora da janela e de madrugada, nada; banco fora do ar não derruba as outras rotinas", async () => {
    const w = mundo({ agora: "2026-12-14T10:02", pessoas: [pessoa()] });
    w.deps.convencoes = async () => [sinpe];
    expect((await w.rodar()).convencoes).toEqual({ enviado: 0, falhou: 0 });
    const consulta = vi.fn(async () => [sinpe]);
    w.deps.convencoes = consulta;
    await w.rodar("2027-02-01T06:00");
    expect(consulta).not.toHaveBeenCalled();
    w.deps.convencoes = async () => {
      throw new Error("PGRST 500");
    };
    expect((await w.rodar("2027-02-01T10:00")).convencoes).toEqual({ enviado: 0, falhou: 0 });
  });
});

describe("o relatório de gastos do dia 1", () => {
  const resumo = resumoDoMes(
    [
      { valorCentavos: 15000, categoria: "Casa", data: "2026-11-10", descricao: "luz" },
      { valorCentavos: 5000, categoria: "Alimentação", data: "2026-11-11", descricao: "almoço" },
    ],
    "2026-11",
  );
  const comGastos = (w: ReturnType<typeof mundo>, telefones: string[]) => {
    const relatorios: { para: string; mes: string }[] = [];
    w.deps.gastos = {
      telefones: async () => telefones,
      resumos: async () => ({ atual: resumo, anterior: null }),
      enviarRelatorio: async (p, mes) => {
        relatorios.push({ para: p.para, mes });
        return { ok: true };
      },
    };
    return relatorios;
  };

  it("dia 1 depois das 8h, na janela: o resumo e depois a planilha — uma vez só", async () => {
    const w = mundo({ agora: "2026-12-01T09:05", pessoas: [pessoa({ ultimaEntrada: sp("2026-11-30T20:00") })] });
    const rel = comGastos(w, ["5511999990001"]);
    expect((await w.rodar()).gastos).toEqual({ enviado: 1, falhou: 0 });
    expect(w.textos.at(-1)?.texto).toBe(
      "Bom dia, Gustavo! Seu relatório de *novembro* está pronto.\n\nTotal: *R$ 200,00* em 2 lançamentos.\nCasa foi o maior gasto (R$ 150,00, 75%), seguida de Alimentação (R$ 50,00).\n\nO gráfico e a planilha vão aqui embaixo.",
    );
    expect(rel).toEqual([{ para: "551199990001", mes: "2026-11" }]);
    expect((await w.rodar("2026-12-01T09:10")).gastos.enviado).toBe(0);
    expect(rel).toHaveLength(1);
  });

  it("fora da janela: o template com o total e o convite a responder «relatório»; sem anexo", async () => {
    const w = mundo({ agora: "2026-12-01T10:00", pessoas: [pessoa()] });
    const rel = comGastos(w, ["5511999990001"]);
    await w.rodar();
    expect(w.templates.at(-1)).toMatchObject({
      nome: "m4_lembrete_compromisso",
      params: ["Seu relatório de despesas de novembro de 2026", "R$ 200,00 em 2 lançamentos. Responda «relatório» que eu mando o gráfico e a planilha."],
    });
    expect(rel).toHaveLength(0);
  });

  it("antes das 8h, noutro dia, ou sem gasto no mês: nada", async () => {
    for (const agora of ["2026-12-01T07:55", "2026-12-02T10:00"]) {
      const w = mundo({ agora, pessoas: [pessoa({ ultimaEntrada: sp("2026-11-30T20:00") })] });
      comGastos(w, ["5511999990001"]);
      expect((await w.rodar()).gastos.enviado, agora).toBe(0);
    }
    const w = mundo({ agora: "2026-12-01T09:05", pessoas: [pessoa(), ANA()] });
    comGastos(w, ["5511999990002"]);
    expect((await w.rodar()).gastos.enviado).toBe(1);
    expect(w.templates.at(-1)?.para).toBe("5511999990002");
  });
});

describe("transição para os modelos de Utilidade (_v2, 06/12)", () => {
  const tarefa = (o: Partial<Tarefa>): Tarefa => ({ id: "t1", telefone: "5511999990001", texto: "falar com o João", data: "2026-10-07", hora: null, recorrencia: null, ...o });

  it("pendência: com o _v2 aprovado, vai ele, com Cancelar; sem, o antigo de antes", async () => {
    const w = mundo({ agora: "2026-10-07T15:02", pessoas: [pessoa()], tarefas: [tarefa({ hora: "15:00" })], aprovados: ["m4_pendencia_v2"] });
    await w.rodar();
    expect(w.templates).toEqual([
      { para: "551199990001", nome: "m4_pendencia_v2", params: ["15h", "falar com o João"], payloads: ["pf:t1", "p1h:t1", "pc:t1"] },
    ]);
    expect(w.deps.modelosAprovados).toHaveBeenCalled();

    const antigo = mundo({ agora: "2026-10-07T15:02", pessoas: [pessoa()], tarefas: [tarefa({ hora: "15:00" })], aprovados: ["m4_pendencia_v2_1"] });
    await antigo.rodar();
    expect(antigo.templates[0]).toMatchObject({ nome: "m4_pendencia", params: ["agora, 15h", "falar com o João"], payloads: ["pf:t1", "p1h:t1"] });
  });

  it("o _v2 aprovado falha no envio: vai o antigo na mesma hora, e o aviso fica enviado", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const w = mundo({
      agora: "2026-10-07T15:02",
      pessoas: [pessoa()],
      tarefas: [tarefa({ hora: "15:00" })],
      aprovados: ["m4_pendencia_v2"],
      falhamModelos: ["m4_pendencia_v2"],
    });
    expect((await w.rodar()).tarefas).toEqual({ enviado: 1, falhou: 0 });
    expect(w.templates.map((t) => t.nome)).toEqual(["m4_pendencia_v2", "m4_pendencia"]);
    expect(w.templates[1].payloads).toEqual(["pf:t1", "p1h:t1"]);
    aviso.mockRestore();
  });

  it("lembrete: hora e quanto falta separados no _v2", async () => {
    const w = mundo({ agora: "2026-10-07T15:05", pessoas: [ANA({ lembretesMinutos: [1440] })], compromissos: [reuniao()], aprovados: ["m4_lembrete_v2"] });
    await w.rodar();
    expect(w.templates[0]).toEqual({ para: "5511999990002", nome: "m4_lembrete_v2", params: ["Reunião com contador", "15h", "amanhã"] });
  });

  it("resumo do dia vazio: o modelo «vazio» quando aprovado", async () => {
    const w = mundo({ agora: "2026-10-07T07:03", pessoas: [pessoa({ prefs: { resumoDia: "07:00" } })], aprovados: ["m4_resumo_v3_vazio"] });
    await w.rodar();
    expect(w.templates[0]).toEqual({ para: "551199990001", nome: "m4_resumo_v3_vazio", params: ["quarta, 07/10"] });
  });

  it("recado agendado (interno): m4_recado_v2 se aprovado, com as mesmas variáveis; falhou, o m4_recado", async () => {
    const recado = (id: string): RecadoAgendado => ({
      id,
      deTelefone: "5511999990001",
      para: ["5511999990002"],
      texto: "mande o relatório",
      proximaEm: sp("2026-10-07T10:00"),
      recorrencia: null,
    });
    const w = mundo({ agora: "2026-10-07T10:02", pessoas: [pessoa(), ANA()], recados: [recado("r1")], aprovados: ["m4_recado_v2"] });
    await w.rodar();
    expect(w.templates).toEqual([{ para: "5511999990002", nome: "m4_recado_v2", params: ["Gustavo", "mande o relatório"] }]);

    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const f = mundo({ agora: "2026-10-07T10:02", pessoas: [pessoa(), ANA()], recados: [recado("r2")], aprovados: ["m4_recado_v2"], falhamModelos: ["m4_recado_v2"] });
    await f.rodar();
    expect(f.templates.map((t) => t.nome)).toEqual(["m4_recado_v2", "m4_recado"]);
    aviso.mockRestore();
  });
});
