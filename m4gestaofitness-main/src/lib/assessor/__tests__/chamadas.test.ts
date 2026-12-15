import { describe, expect, it } from "vitest";
import {
  apertados,
  botoesDaCompleta,
  chamadaLembrete,
  chamadaPendencia,
  chamadaResumoDia,
  chamadaResumoSemana,
  dataDaOpcao,
  lerBotaoRotina,
  limitarGuardados,
  listaDoPrazo,
  payloadDoBotao,
  templateDaChamada,
  textoDaChamada,
  type ItemAgenda,
} from "../chamadas";
import { instanteDeLocal } from "../tempo";
import type { EventoAgenda, Tarefa } from "../tipos";

const HOJE = "2026-10-07"; // quarta
const ID = "11111111-2222-4333-8444-555555555555";
const t = (o: Partial<Tarefa>): Tarefa => ({
  id: "t",
  telefone: "x",
  texto: "x",
  data: null,
  hora: null,
  recorrencia: null,
  ...o,
});

const evento = (o: Partial<EventoAgenda> = {}): EventoAgenda => ({
  id: "ev",
  quando: "",
  inicio: "2026-10-07T15:00",
  fim: "2026-10-07T16:00",
  diaInteiro: false,
  titulo: "Reunião com contador",
  local: null,
  livre: false,
  criadoEm: null,
  link: null,
  convidados: 0,
  ...o,
});

describe("a lista do que está guardado", () => {
  it("até 3 linhas; mais que isso, a 3ª vira «e mais N itens»", () => {
    expect(limitarGuardados(["a", "b", "c"])).toEqual(["a", "b", "c"]);
    expect(limitarGuardados(["a", "b", "c", "d", "e"])).toEqual(["a", "b", "e mais 3 itens"]);
  });
});

describe("lembrete", () => {
  const cheio = evento({
    link: "https://meet.google.com/abc",
    local: "Rua X, 100",
    convidados: 2,
    respostas: [
      { email: "carlos@x.com", nome: "Carlos", status: "accepted" },
      { email: "ana@x.com", nome: "Ana", status: "needsAction" },
    ],
  });

  it("a chamada diz o que existe — risco primeiro — e nunca o que é", () => {
    const c = chamadaLembrete({
      quando: "em 30 min",
      faixa: "15h–16h",
      titulo: "Reunião com contador",
      evento: cheio,
    });
    expect(c.essencial).toBe("15h–16h Reunião com contador");
    expect(c.guardados).toEqual([
      "1 convidado ainda não confirmou",
      "o link da reunião",
      "e mais 2 itens",
    ]);
    expect(c.guardados.join(" ")).not.toMatch(/meet\.google|Rua X|Ana|Carlos/);
    expect(textoDaChamada(c)).toBe(
      "*Lembrete · em 30 min*\n\n15h–16h Reunião com contador\n\n*Guardei para você:*\n▸ 1 convidado ainda não confirmou\n▸ o link da reunião\n▸ e mais 2 itens\n\n_Veja antes de entrar._",
    );
  });

  it("a completa traz tudo, no esqueleto: título, essencial, rótulos em negrito, ação em itálico", () => {
    const c = chamadaLembrete({
      quando: "em 30 min",
      faixa: "15h–16h",
      titulo: "Reunião com contador",
      evento: cheio,
    });
    expect(c.completa).toBe(
      "*Lembrete · em 30 min*\n\n*15h–16h* Reunião com contador\n*Sem resposta:* Ana\n*Link:* meet.google.com/abc\n*Local:* Rua X, 100\n*Com:* Carlos, Ana\n\n_Precisa remarcar? É só me dizer._",
    );
  });

  it("o template tem o número certo de linhas; sem nada guardado, a simples, sem botão", () => {
    const tres = templateDaChamada(
      chamadaLembrete({ quando: "em 30 min", faixa: "15h–16h", titulo: "Reunião", evento: cheio }),
    );
    expect(tres).toMatchObject({
      nome: "m4_lembrete_3",
      params: [
        "em 30 min",
        "15h–16h Reunião",
        "1 convidado ainda não confirmou",
        "o link da reunião",
        "e mais 2 itens",
      ],
      botoes: ["ver"],
    });
    const um = templateDaChamada(
      chamadaLembrete({
        quando: "em 30 min",
        faixa: "15h–16h",
        titulo: "Reunião",
        evento: evento({ link: "https://x" }),
      }),
    );
    expect(um.nome).toBe("m4_lembrete_1");
    const nada = templateDaChamada(
      chamadaLembrete({ quando: "amanhã", faixa: "9h–10h", titulo: "Dentista", evento: null }),
    );
    expect(nada).toMatchObject({
      nome: "m4_lembrete_compromisso",
      params: ["amanhã", "9h–10h Dentista"],
      botoes: [],
    });
  });
});

describe("resumo do dia", () => {
  const itens: ItemAgenda[] = [
    {
      inicio: "2026-10-07T09:00",
      fim: "2026-10-07T10:00",
      diaInteiro: false,
      titulo: "Equipe",
      local: null,
      link: "https://meet.google.com/aaa",
    },
    {
      inicio: "2026-10-07T09:30",
      fim: "2026-10-07T10:30",
      diaInteiro: false,
      titulo: "Visita",
      local: null,
    },
    {
      inicio: "2026-10-07T15:00",
      fim: "2026-10-07T16:00",
      diaInteiro: false,
      titulo: "Contador",
      local: null,
      link: "https://meet.google.com/ccc",
      semResposta: ["Ana"],
    },
  ];
  const pend = [
    t({ id: "t1", texto: "Enviar proposta", data: "2026-10-04" }),
    t({ id: "t2", texto: "Ligar para o banco", data: HOJE, hora: "16:00" }),
    t({ id: "t3", texto: "Conferir o caixa", data: HOJE }),
  ];

  it("o essencial é o primeiro compromisso; o atraso vem antes de tudo; o resto vira «e mais»", () => {
    const c = chamadaResumoDia({ qual: "hoje", dia: HOJE, hoje: HOJE, itens, pend });
    expect(c.titulo).toBe("hoje · quarta, 07/10");
    expect(c.essencial).toBe("Primeiro: 9h Equipe");
    expect(c.guardados).toEqual([
      "1 pendência atrasada há 3 dias",
      "1 conflito de horário",
      "e mais 3 itens",
    ]);
    expect(c.guardados.join(" ")).not.toMatch(/Visita|Contador|proposta|banco|caixa/);
    expect(templateDaChamada(c).nome).toBe("m4_resumo_3");
  });

  it("com poucas coisas, cada uma tem a sua linha", () => {
    const c = chamadaResumoDia({
      qual: "hoje",
      dia: HOJE,
      hoje: HOJE,
      itens: [itens[0], itens[2]],
      pend: [pend[1], pend[2]],
    });
    expect(c.guardados).toEqual([
      "1 convidado que ainda não confirmou",
      "mais 1 compromisso, com link",
      "2 pendências para hoje, 1 com hora marcada",
    ]);
  });

  it("a completa: agenda, atenção (conflito e quem não respondeu) e pendências com a atrasada primeiro", () => {
    const c = chamadaResumoDia({ qual: "hoje", dia: HOJE, hoje: HOJE, itens, pend });
    expect(c.completa).toBe(
      [
        "*Agenda de hoje · quarta, 07/10*",
        "*9h–10h* Equipe · meet.google.com/aaa\n*9h30–10h30* Visita\n*15h–16h* Contador · meet.google.com/ccc",
        "*Atenção*\n• Conflito 9h30: Equipe e Visita\n• Sem resposta: Ana (Contador)",
        "*Pendências*\n• Enviar proposta (atrasada, de 04/10)\n• Ligar para o banco (16h)\n• Conferir o caixa",
        "_Quer mudar algo? É só me dizer._",
      ].join("\n\n"),
    );
  });

  it("«me lembra» que passou não é atraso: «ficou de ontem»", () => {
    const c = chamadaResumoDia({
      qual: "hoje",
      dia: HOJE,
      hoje: HOJE,
      itens: [],
      pend: [t({ data: "2026-10-06", modo: "lembrar" })],
    });
    expect(c.guardados).toEqual(["1 pendência que ficou de ontem"]);
    expect(c.completa).toContain("• x (ficou de ontem)");
  });
});

describe("resumo da semana", () => {
  it("a sem prazo parada há 2 semanas ou mais volta; conflito diz o dia", () => {
    const segunda = "2026-10-12";
    const itens: ItemAgenda[] = [
      {
        inicio: "2026-10-13T10:00",
        fim: "2026-10-13T11:00",
        diaInteiro: false,
        titulo: "A",
        local: null,
      },
      {
        inicio: "2026-10-13T10:30",
        fim: "2026-10-13T11:30",
        diaInteiro: false,
        titulo: "B",
        local: null,
      },
    ];
    const parada = t({
      texto: "trocar o letreiro",
      criadaEm: instanteDeLocal("2026-09-20T10:00")!,
    });
    const c = chamadaResumoSemana({ segunda, itens, pend: [parada] });
    expect(c.essencial).toBe("Primeiro: terça, 10h A");
    expect(c.guardados).toEqual([
      "1 conflito de horário na terça",
      "1 pendência parada há 3 semanas",
      "mais 1 compromisso na semana",
    ]);
    expect(c.completa).toContain("• trocar o letreiro (parada há 22 dias)");
  });
});

describe("pendência na hora", () => {
  it("botões Feito / Ver detalhes / Lembrar em 1 h; sem nada guardado, Feito e Lembrar em 1 h", () => {
    const tarefa = t({ id: ID, texto: "Ligar para o banco", data: HOJE, hora: "16:00" });
    const com = chamadaPendencia({ tarefa, outras: [t({ data: "2026-10-04" })], hoje: HOJE });
    expect(com.guardados).toEqual(["1 pendência atrasada há 3 dias"]);
    expect(templateDaChamada(com)).toMatchObject({
      nome: "m4_pendencia_1",
      params: ["agora, 16h", "Ligar para o banco", "1 pendência atrasada há 3 dias"],
      botoes: ["feito", "ver", "1h"],
    });
    const sem = chamadaPendencia({ tarefa, outras: [], hoje: HOJE });
    expect(templateDaChamada(sem)).toMatchObject({
      nome: "m4_pendencia",
      params: ["agora, 16h", "Ligar para o banco"],
      botoes: ["feito", "1h"],
    });
    expect(botoesDaCompleta(sem)).toEqual([
      { id: `pf:${ID}`, titulo: "Feito" },
      { id: `p1h:${ID}`, titulo: "Lembrar em 1 h" },
      { id: `pc:${ID}`, titulo: "Cancelar" },
    ]);
  });
});

describe("botões e «Para quando?»", () => {
  it("lê o id de cada botão; qualquer outro id não é das rotinas", () => {
    expect(lerBotaoRotina(`ver:${ID}`)).toEqual({ acao: "ver", avisoId: ID });
    expect(lerBotaoRotina(`pf:${ID}`)).toEqual({ acao: "feito", tarefaId: ID });
    expect(lerBotaoRotina(`p1h:${ID}`)).toEqual({ acao: "1h", tarefaId: ID });
    expect(lerBotaoRotina(`prazo:semana:${ID}`)).toEqual({
      acao: "prazo",
      opcao: "semana",
      tarefaId: ID,
    });
    expect(lerBotaoRotina(`prop:${ID}:sim`)).toBeNull();
    expect(lerBotaoRotina("ver:qualquer")).toBeNull();
    expect(lerBotaoRotina(null)).toBeNull();
  });

  it("a lista cabe nos limites da Meta e «Esta semana» diz até quando (sábado = a sexta seguinte)", () => {
    const l = listaDoPrazo(ID, "2026-10-10");
    const linhas = l.secoes[0].linhas;
    expect(linhas.map((x) => x.titulo)).toEqual([
      "Hoje",
      "Amanhã",
      "Esta semana",
      "Sem prazo",
      "Outra data",
    ]);
    expect(linhas[2].descricao).toBe("até sexta, 16/10");
    expect(linhas[4].descricao).toBe("por mensagem ou áudio");
    for (const x of linhas) {
      expect(x.titulo.length).toBeLessThanOrEqual(24);
      expect((x.descricao ?? "").length).toBeLessThanOrEqual(72);
    }
    expect(l.botao.length).toBeLessThanOrEqual(20);
  });

  it("a data de cada opção; «Outra data» pergunta", () => {
    expect(dataDaOpcao("hoje", HOJE)).toBe(HOJE);
    expect(dataDaOpcao("amanha", HOJE)).toBe("2026-10-08");
    expect(dataDaOpcao("semana", HOJE)).toBe("2026-10-09");
    expect(dataDaOpcao("sem", HOJE)).toBeNull();
    expect(dataDaOpcao("outra", HOJE)).toBeUndefined();
  });
});

describe("Etapa 2 — horários apertados, reunião e anotações", () => {
  const it2 = (inicio: string, fim: string, titulo: string, local: string | null, link: string | null = null): ItemAgenda => ({
    inicio, fim, diaInteiro: false, titulo, local, link,
  });

  it("apertado = menos de 30 min entre dois presenciais em locais diferentes", () => {
    const a = it2("2026-12-08T10:00", "2026-12-08T11:00", "Visita Mercês", "R. das Mercês, 100");
    const b = it2("2026-12-08T11:15", "2026-12-08T12:00", "Contador", "Av. Paulista, 1000");
    expect(apertados([a, b])).toEqual([{ a, b, minutos: 15 }]);
    // mesmo local, online, ou intervalo folgado: não
    expect(apertados([a, { ...b, local: "r. das mercês 100" }])).toEqual([]);
    expect(apertados([a, { ...b, link: "https://meet.google.com/x" }])).toEqual([]);
    expect(apertados([a, { ...b, inicio: "2026-12-08T11:30" }])).toEqual([]);
    // sobreposto é conflito, não apertado
    expect(apertados([a, { ...b, inicio: "2026-12-08T10:30" }])).toEqual([]);
  });

  it("o resumo guarda e a completa explica", () => {
    const itens = [
      it2("2026-12-08T10:00", "2026-12-08T11:00", "Visita Mercês", "R. das Mercês, 100"),
      it2("2026-12-08T11:15", "2026-12-08T12:00", "Contador", "Av. Paulista, 1000"),
    ];
    const c = chamadaResumoDia({ qual: "hoje", dia: "2026-12-08", hoje: "2026-12-08", itens, pend: [] });
    expect(c.guardados).toContain("1 horário apertado");
    expect(c.completa).toContain("• Apertado 11h→11h15: 15 min entre Visita Mercês e Contador, em outro local");
    const s = chamadaResumoSemana({ segunda: "2026-12-07", itens, pend: [] });
    expect(s.guardados).toContain("1 horário apertado na terça");
  });

  it("lembrete lista as pendências da reunião primeiro", () => {
    const t: Tarefa = { id: "t1", telefone: "x", texto: "levar o balancete", data: "2026-12-08", hora: null, recorrencia: null, notas: "de novembro" };
    const c = chamadaLembrete({ quando: "em 30 min", faixa: "15h–16h", titulo: "Contador", evento: null, pendencias: [t] });
    expect(c.guardados[0]).toBe("1 pendência para esta reunião");
    expect(c.completa).toContain("*Para esta reunião*\n• levar o balancete — de novembro");
  });

  it("pendência com anotações e reunião", () => {
    const t: Tarefa = {
      id: "t1", telefone: "x", texto: "ligar para o banco", data: "2026-12-08", hora: "16:00", recorrencia: null,
      notas: "11 3333-4444 · renegociar a parcela",
    };
    const c = chamadaPendencia({ tarefa: t, outras: [], hoje: "2026-12-08" });
    expect(c.guardados).toEqual(["o que você anotou junto"]);
    expect(c.completa).toContain("ligar para o banco\n*Anotado:* 11 3333-4444 · renegociar a parcela");
  });
});

describe("o dado no lugar do aviso, e o local curto (08/12)", () => {
  it("local: o nome do Google até o primeiro « - », o endereço sem CEP; sem « — », só tira o CEP", async () => {
    const { localCurto, listaNomes } = await import("../chamadas");
    expect(
      localCurto(
        "VetGo Centro Veterinário - Veterinária Tatuapé e Anália Franco, Felinos, Vacinação, Nutricionista Veterinária, Cirurgias — R. Cantagalo, 619 - Vila Gomes Cardim, São Paulo - SP, 03319-000",
      ),
    ).toBe("VetGo Centro Veterinário — R. Cantagalo, 619 - Vila Gomes Cardim, São Paulo - SP");
    expect(localCurto("Av. Paulista, 1000, 01310-100")).toBe("Av. Paulista, 1000");
    expect(localCurto("Escritório — Matriz")).toBe("Escritório — Matriz");
    expect(listaNomes(["Ana"])).toBe("Ana");
    expect(listaNomes(["Ana", "João", "Carla"])).toBe("Ana, João e Carla");
    expect(listaNomes(["Ana", "João", "Carla", "Bia"])).toBe("Ana, João e mais 2");
  });

  it("lembrete presencial: «Local: …» no item; o antigo segue com «o endereço»", () => {
    const c = chamadaLembrete({
      quando: "em 30 min", faixa: "11h–12h", hora: "11h", titulo: "Consulta",
      evento: evento({ local: "VetGo Centro Veterinário - Felinos — R. Cantagalo, 619 - São Paulo - SP, 03319-000" }),
    });
    expect(c.utilidade!.guardados).toEqual(["Local: VetGo Centro Veterinário — R. Cantagalo, 619 - São Paulo - SP"]);
    expect(c.guardados).toEqual(["o endereço"]);
  });
});

describe("modelos de Utilidade (_v2, 06/12): novo só quando aprovado", () => {
  const TODOS = new Set([
    "m4_lembrete_v2", "m4_lembrete_v2_1", "m4_lembrete_v2_2", "m4_lembrete_v2_3",
    "m4_resumo_v2", "m4_resumo_v2_1", "m4_resumo_v2_2", "m4_resumo_v2_3",
    "m4_resumo_v3_vazio", "m4_resumo_v3_vazio_1", "m4_resumo_v3_vazio_2", "m4_resumo_v3_vazio_3",
    "m4_pendencia_v2", "m4_pendencia_v2_1", "m4_pendencia_v2_2",
  ]);

  it("lembrete: título, hora e quanto falta em variáveis separadas; sem a hora, só a forma antiga", () => {
    const c = chamadaLembrete({ quando: "em 30 min", faixa: "15h–16h", hora: "15h", titulo: "Reunião com contador", evento: evento({ link: "https://x" }) });
    // 08/12: o item diz o dado («Link: …»), não onde ele está guardado («o link da reunião»).
    expect(templateDaChamada(c, TODOS)).toEqual({
      nome: "m4_lembrete_v2_1",
      params: ["Reunião com contador", "15h", "em 30 min", "Link: x"],
      botoes: ["ver"],
      texto:
        "*Lembrete de compromisso*\n\nSeu compromisso *Reunião com contador* começa às 15h (em 30 min).\n\n*Sobre este compromisso:*\n▸ Link: x\n\nPara remarcar ou cancelar, responda esta mensagem.",
    });
    // Não aprovado ainda: o antigo, igual a antes.
    expect(templateDaChamada(c, new Set())).toMatchObject({ nome: "m4_lembrete_1", params: ["em 30 min", "15h–16h Reunião com contador", "o link da reunião"] });
    expect(templateDaChamada(c)).toMatchObject({ nome: "m4_lembrete_1" });
    const semHora = chamadaLembrete({ quando: "em 30 min", faixa: "15h–16h", titulo: "X", evento: null });
    expect(semHora.utilidade).toBeUndefined();
    expect(templateDaChamada(semHora, TODOS).nome).toBe("m4_lembrete_compromisso");
    const nada = chamadaLembrete({ quando: "amanhã", faixa: "9h–10h", hora: "9h", titulo: "Dentista", evento: null });
    expect(templateDaChamada(nada, TODOS)).toMatchObject({ nome: "m4_lembrete_v2", params: ["Dentista", "9h", "amanhã"], botoes: [] });
  });

  it("resumo do dia: quantos, hora e título do primeiro; «mais N compromissos» sai (o total já está lá)", () => {
    const itens: ItemAgenda[] = [
      { inicio: "2026-10-07T09:00", fim: "2026-10-07T10:00", diaInteiro: false, titulo: "Equipe", local: null },
      { inicio: "2026-10-07T15:00", fim: "2026-10-07T16:00", diaInteiro: false, titulo: "Contador", local: null, link: "https://meet.google.com/c" },
    ];
    const pend = [t({ id: "t1", texto: "Enviar proposta", data: "2026-10-04" })];
    const c = chamadaResumoDia({ qual: "hoje", dia: HOJE, hoje: HOJE, itens, pend });
    expect(c.guardados).toEqual(["1 pendência atrasada há 3 dias", "mais 1 compromisso, com link"]);
    expect(templateDaChamada(c, TODOS)).toEqual({
      nome: "m4_resumo_v2_1",
      params: ["quarta, 07/10", "2", "9h", "Equipe", "1 pendência atrasada há 3 dias"],
      botoes: ["ver"],
      texto:
        "*Agenda de quarta, 07/10*\n\nCompromissos agendados: 2\nPrimeiro: 9h, Equipe\n\n*Pendências da sua conta:*\n▸ 1 pendência atrasada há 3 dias\n\nPara alterar algum compromisso, responda esta mensagem.",
    });
  });

  it("resumo sem compromisso: a família «vazio», sem inventar quantos nem primeiro", () => {
    const vazio = chamadaResumoDia({ qual: "amanhã", dia: "2026-10-08", hoje: HOJE, itens: [], pend: [] });
    expect(templateDaChamada(vazio, TODOS)).toEqual({
      nome: "m4_resumo_v3_vazio",
      params: ["quinta, 08/10"],
      botoes: [],
      texto: "*Agenda de quinta, 08/10*\n\nNenhum compromisso na sua agenda.\n\n_Você recebe este resumo no horário que configurou na sua conta._",
    });
    const comPend = chamadaResumoDia({ qual: "hoje", dia: HOJE, hoje: HOJE, itens: [], pend: [t({ data: HOJE })] });
    expect(templateDaChamada(comPend, TODOS)).toMatchObject({ nome: "m4_resumo_v3_vazio_1", params: ["quarta, 07/10", "1 pendência para hoje"], botoes: ["ver"] });
    const semana = chamadaResumoSemana({ segunda: "2026-10-12", itens: [], pend: [] });
    expect(templateDaChamada(semana, TODOS)).toMatchObject({ nome: "m4_resumo_v3_vazio", params: ["12/10 a 18/10"] });
    // 08/12: a Meta pôs os `_vazio_2/_3` como Marketing; com 2 ou mais linhas, vão numa só, no `_vazio_1` (Utilidade).
    const duas = chamadaResumoDia({ qual: "hoje", dia: HOJE, hoje: HOJE, itens: [], pend: [t({ data: HOJE }), t({ id: "t9", texto: "Pagar a guia", data: "2026-10-04" })] });
    expect(duas.utilidade!.guardados.length).toBeGreaterThan(1);
    const r = templateDaChamada(duas, TODOS);
    expect(r.nome).toBe("m4_resumo_v3_vazio_1");
    expect(r.params).toEqual(["quarta, 07/10", duas.utilidade!.guardados.join(" · ")]);
    expect(r.texto).not.toContain("\n▸ " + duas.utilidade!.guardados[1]);
  });

  it("resumo da semana: o período e o primeiro com o dia", () => {
    const itens: ItemAgenda[] = [
      { inicio: "2026-10-13T10:00", fim: "2026-10-13T11:00", diaInteiro: false, titulo: "A", local: null },
      { inicio: "2026-10-15T14:00", fim: "2026-10-15T15:00", diaInteiro: false, titulo: "B", local: null },
    ];
    const c = chamadaResumoSemana({ segunda: "2026-10-12", itens, pend: [] });
    expect(templateDaChamada(c, TODOS)).toMatchObject({ nome: "m4_resumo_v2", params: ["12/10 a 18/10", "2", "terça, 10h", "A"], botoes: [] });
    expect(templateDaChamada(c, new Set())).toMatchObject({ nome: "m4_resumo_1" });
  });

  it("pendência: hora e tarefa (sem o ponto final duplicado); botões Feito, Lembrar em 1 h, Cancelar e, com item, Ver detalhes", () => {
    const tarefa = t({ id: ID, texto: "Ligar para o banco.", data: HOJE, hora: "16:00" });
    const sem = chamadaPendencia({ tarefa, outras: [], hoje: HOJE });
    expect(templateDaChamada(sem, TODOS)).toEqual({
      nome: "m4_pendencia_v2",
      params: ["16h", "Ligar para o banco"],
      botoes: ["feito", "1h", "cancelar"],
      texto: "*Tarefa agendada · 16h*\n\nVocê pediu para ser lembrado de: Ligar para o banco.\n\nMarque como feita, adie ou cancele pelos botões abaixo.",
    });
    expect(templateDaChamada(sem, TODOS).botoes.map((b) => payloadDoBotao(b, sem, null))).toEqual([`pf:${ID}`, `p1h:${ID}`, `pc:${ID}`]);
    const com = chamadaPendencia({ tarefa, outras: [t({ data: "2026-10-04" })], hoje: HOJE });
    const tc = templateDaChamada(com, TODOS);
    expect(tc).toMatchObject({ nome: "m4_pendencia_v2_1", params: ["16h", "Ligar para o banco", "1 pendência atrasada há 3 dias"], botoes: ["feito", "1h", "cancelar", "ver"] });
    expect(tc.botoes.map((b) => payloadDoBotao(b, com, "aviso-1"))).toEqual([`pf:${ID}`, `p1h:${ID}`, `pc:${ID}`, "ver:aviso-1"]);
    // Aprovado só o simples: com item, vai o antigo (não um _v2 com o número errado de linhas).
    expect(templateDaChamada(com, new Set(["m4_pendencia_v2"])).nome).toBe("m4_pendencia_1");
  });

  it("«Cancelar» é lido do botão", () => {
    expect(lerBotaoRotina(`pc:${ID}`)).toEqual({ acao: "cancelar", tarefaId: ID });
  });
});
