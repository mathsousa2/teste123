import { describe, expect, it, vi } from "vitest";
import { MODELOS_META, MODELOS_UTILIDADE, SUBSTITUTO_DE, criarCacheAprovados, escolherModelo, paraApiMeta, estadoDoModelo } from "../modelos";
import { preencher, textoDaChamada, templateDaChamada, type Chamada } from "../chamadas";
import { COMANDOS, QUEBRA_GELOS, corpoDosAtalhos, fraseDoComando } from "../atalhos";
import { TEMPLATES_CHAMADA } from "../constantes";

describe("modelos da Meta", () => {
  it("são 43 (21 antigos + 22 de Utilidade; 08/12 +1, o convite do 1º contato), nomes únicos e válidos", () => {
    expect(MODELOS_META).toHaveLength(43);
    expect(MODELOS_UTILIDADE).toHaveLength(22);
    expect(new Set(MODELOS_META.map((m) => m.nome)).size).toBe(43);
    for (const m of MODELOS_META) expect(m.nome).toMatch(/^[a-z0-9_]{1,512}$/);
  });

  it("um exemplo por variável, sem quebra de linha; corpo não começa nem termina com variável", () => {
    for (const m of MODELOS_META) {
      const vars = new Set(m.corpo.match(/\{\{\d+\}\}/g));
      expect(m.exemplos).toHaveLength(vars.size);
      for (const e of m.exemplos) expect(e).not.toMatch(/\n/);
      expect(m.corpo).not.toMatch(/^\{\{|\}\}$/);
      // Variáveis nunca encostadas uma na outra, e numeradas 1..n sem buraco.
      expect(m.corpo).not.toMatch(/\}\}\s*\{\{/);
      expect([...vars].map((v) => Number(v.slice(2, -2))).sort((a, b) => a - b)).toEqual(Array.from({ length: vars.size }, (_, i) => i + 1));
      // Meta: até 10 respostas rápidas por modelo (passando de 3, o WhatsApp recolhe em «Ver todas as opções»).
      expect(m.botoes.length).toBeLessThanOrEqual(10);
      for (const b of m.botoes) expect(b.length).toBeLessThanOrEqual(25);
      // Meta: até 2 botões de URL; texto ≤ 25; nunca misturado com respostas rápidas aqui.
      expect(m.links?.length ?? 0).toBeLessThanOrEqual(2);
      if (m.links?.length) expect(m.botoes).toHaveLength(0);
      for (const l of m.links ?? []) {
        expect(l.texto.length).toBeLessThanOrEqual(25);
        expect(l.base).toMatch(/^https:\/\/[a-z.]+\//);
        expect(l.exemplo).not.toMatch(/[\s,]/);
      }
    }
  });

  it("o corpo cadastrado, preenchido, é o MESMO texto que a rotina manda", () => {
    const c: Chamada = {
      tipo: "lembrete",
      titulo: "em 30 min",
      essencial: "15h–16h Reunião",
      guardados: ["o link da reunião", "quem vai participar (2 pessoas)"],
      completa: "x",
    };
    const t = templateDaChamada(c);
    const m = MODELOS_META.find((x) => x.nome === t.nome)!;
    let corpo = m.corpo;
    t.params.forEach((p, i) => (corpo = corpo.replace(`{{${i + 1}}}`, p)));
    expect(corpo).toBe(textoDaChamada(c));
    expect(m.botoes).toHaveLength(t.botoes.length);
  });

  it("todos os nomes de TEMPLATES_CHAMADA estão na lista", () => {
    const nomes = MODELOS_META.map((m) => m.nome);
    for (const t of Object.values(TEMPLATES_CHAMADA)) for (const n of [t.simples, ...t.lista]) expect(nomes).toContain(n);
  });

  it("pedido à API: Utilidade, pt_BR, respostas rápidas", () => {
    const b: any = paraApiMeta(MODELOS_META.find((m) => m.nome === "m4_pendencia")!);
    expect(b).toMatchObject({ language: "pt_BR", category: "UTILITY" });
    expect(b.components[1].buttons.map((x: any) => x.type)).toEqual(["QUICK_REPLY", "QUICK_REPLY"]);
  });

  it("aviso a quem é de fora: presencial com 2 botões de URL, online com 1 — corpo, exemplos, pedido à API", () => {
    const pres = MODELOS_META.find((m) => m.nome === "m4_lembrete_convidado")!;
    expect(pres.corpo).toBe(
      "*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n*Local:* {{4}}\n\n_Toque abaixo para abrir o caminho._",
    );
    expect(pres.exemplos).toEqual(["Gabriella", "Gustavo", "10h", "Av. Paulista, 1000 - Bela Vista, São Paulo"]);
    const b: any = paraApiMeta(pres);
    expect(b).toMatchObject({ name: "m4_lembrete_convidado", language: "pt_BR", category: "UTILITY" });
    expect(b.components[1]).toEqual({
      type: "BUTTONS",
      buttons: [
        {
          type: "URL",
          text: "Abrir no Google Maps",
          url: "https://www.google.com/maps/dir/?api=1&destination={{1}}",
          example: ["https://www.google.com/maps/dir/?api=1&destination=Av.%20Paulista%2C%201000%20-%20Bela%20Vista%2C%20S%C3%A3o%20Paulo"],
        },
        {
          type: "URL",
          text: "Abrir no Waze",
          url: "https://waze.com/ul?navigate=yes&q={{1}}",
          example: ["https://waze.com/ul?navigate=yes&q=Av.%20Paulista%2C%201000%20-%20Bela%20Vista%2C%20S%C3%A3o%20Paulo"],
        },
      ],
    });

    const on = MODELOS_META.find((m) => m.nome === "m4_lembrete_convidado_online")!;
    expect(on.corpo).toBe("*Lembrete de reunião*\n\n{{1}}, sua reunião com {{2}} é hoje às {{3}}.\n\n_É online: toque abaixo para entrar._");
    expect((paraApiMeta(on) as any).components[1].buttons).toEqual([
      { type: "URL", text: "Entrar na reunião", url: "https://meet.google.com/{{1}}", example: ["https://meet.google.com/abc-defg-hij"] },
    ]);
  });

  it("Utilidade: os textos exatos aprovados no mockup de 06/12", () => {
    const corpo = (n: string) => MODELOS_META.find((m) => m.nome === n)!;
    expect(corpo("m4_lembrete_v2").corpo).toBe(
      "*Lembrete de compromisso*\n\nSeu compromisso *{{1}}* começa às {{2}} ({{3}}).\n\nPara remarcar ou cancelar, responda esta mensagem.",
    );
    expect(corpo("m4_lembrete_v2_2").corpo).toBe(
      "*Lembrete de compromisso*\n\nSeu compromisso *{{1}}* começa às {{2}} ({{3}}).\n\n*Sobre este compromisso:*\n▸ {{4}}\n▸ {{5}}\n\nPara remarcar ou cancelar, responda esta mensagem.",
    );
    expect(corpo("m4_lembrete_v2").botoes).toEqual([]);
    expect(corpo("m4_lembrete_v2_1").botoes).toEqual(["Ver detalhes"]);
    expect(corpo("m4_resumo_v2_1").corpo).toBe(
      "*Agenda de {{1}}*\n\nCompromissos agendados: {{2}}\nPrimeiro: {{3}}, {{4}}\n\n*Pendências da sua conta:*\n▸ {{5}}\n\nPara alterar algum compromisso, responda esta mensagem.",
    );
    expect(corpo("m4_resumo_v2_1").botoes).toEqual(["Ver agenda"]);
    // v3 (07/12): o resumo de dia vazio só informa e diz por que chegou (a Meta pôs o v2 como Marketing).
    expect(corpo("m4_resumo_v3_vazio").corpo).toBe(
      "*Agenda de {{1}}*\n\nNenhum compromisso na sua agenda.\n\n_Você recebe este resumo no horário que configurou na sua conta._",
    );
    expect(corpo("m4_resumo_v3_vazio_1").corpo).toBe(
      "*Agenda de {{1}}*\n\nNenhum compromisso na sua agenda.\n\n*Pendências da sua conta:*\n▸ {{2}}\n\n_Você recebe este resumo no horário que configurou na sua conta._",
    );
    expect(MODELOS_META.some((m) => m.nome.startsWith("m4_resumo_v2_vazio"))).toBe(false);
    expect(corpo("m4_pendencia_v2").corpo).toBe(
      "*Tarefa agendada · {{1}}*\n\nVocê pediu para ser lembrado de: {{2}}.\n\nMarque como feita, adie ou cancele pelos botões abaixo.",
    );
    expect(corpo("m4_pendencia_v2").botoes).toEqual(["Feito", "Lembrar em 1 h", "Cancelar"]);
    expect(corpo("m4_pendencia_v2_1").corpo).toBe(
      "*Tarefa agendada · {{1}}*\n\nVocê pediu para ser lembrado de: {{2}}.\n\n*Na sua conta:*\n▸ {{3}}\n\nMarque como feita, adie ou cancele pelos botões abaixo.",
    );
    expect(corpo("m4_pendencia_v2_2").botoes).toEqual(["Feito", "Lembrar em 1 h", "Cancelar", "Ver detalhes"]);
    expect(corpo("m4_convite_v2").corpo).toBe(
      "*Confirmação de reunião*\n\n{{1}}, {{2}} (M4 Gestão Fitness) agendou uma reunião com você:\n{{3}}\n\nConfirme sua presença pelos botões abaixo.",
    );
    expect(corpo("m4_convite_v2").botoes).toEqual(["Confirmo", "Não posso"]);
    expect(corpo("m4_recado_v2").corpo).toBe(
      "*Recado interno · M4 Gestão Fitness*\n\n{{1}} deixou um recado de trabalho para você:\n\n{{2}}\n\nPara responder, responda esta mensagem.",
    );
    expect(corpo("m4_recado_v2").botoes).toEqual([]);
    // Pedido à API: Utilidade, e os 4 botões da pendência como respostas rápidas.
    const api: any = paraApiMeta(corpo("m4_pendencia_v2_1"));
    expect(api).toMatchObject({ name: "m4_pendencia_v2_1", category: "UTILITY", language: "pt_BR" });
    expect(api.components[1].buttons).toEqual(["Feito", "Lembrar em 1 h", "Cancelar", "Ver detalhes"].map((text) => ({ type: "QUICK_REPLY", text })));
  });

  it("os 13 que a Meta pôs como Marketing têm substituto _v2; cada _v2 aponta um antigo da lista", () => {
    const marketing = [
      "m4_lembrete_compromisso", "m4_lembrete_1", "m4_lembrete_2", "m4_lembrete_3",
      "m4_resumo_agenda", "m4_resumo_1", "m4_resumo_2", "m4_resumo_3",
      "m4_pendencia", "m4_pendencia_1", "m4_pendencia_2", "m4_recado", "m4_convite_reuniao",
      // 07/12: m4_hora_de_sair (Marketing) e os dois irmãos com o mesmo defeito, reescritos antes da decisão da Meta.
      "m4_hora_de_sair", "m4_lembrete_rota", "m4_como_chegar", "m4_lembrete_convidado",
    ];
    const nomes = new Set(MODELOS_META.map((m) => m.nome));
    for (const n of marketing) {
      const m = MODELOS_META.find((x) => x.nome === n)!;
      expect(m.substituidoPor).toBe(SUBSTITUTO_DE[n]);
      expect(m.substituidoPor).toMatch(/_v2/);
      expect(nomes.has(m.substituidoPor!)).toBe(true);
    }
    // 08/12: o convite do 1º contato é novo, não substitui nenhum.
    for (const m of MODELOS_UTILIDADE.filter((x) => x.nome !== "m4_convite_apresentacao")) {
      expect(m.nome).toMatch(/^m4_[a-z_]+?_(v2|v3_vazio)(_\d)?$/);
      expect(marketing).toContain(m.substitui);
    }
    // Os que seguem em uso em outros avisos dizem onde.
    expect(MODELOS_META.find((x) => x.nome === "m4_lembrete_compromisso")!.aindaUsadoEm).toMatch(/relatório de despesas/);
    // 08/12: o aviso das 9h saiu do resumo antigo.
    expect(MODELOS_META.find((x) => x.nome === "m4_resumo_agenda")!.aindaUsadoEm).toBeUndefined();
    expect(MODELOS_META.find((x) => x.nome === "m4_recado")!.aindaUsadoEm).toMatch(/fora/);
    expect(MODELOS_META.find((x) => x.nome === "m4_lembrete_1")!.aindaUsadoEm).toBeUndefined();
  });

  it("quem vai até quem (07/12): o lembrete sem rota ao convidado e o «Hora de sair» ao dono", () => {
    const visita = MODELOS_META.find((m) => m.nome === "m4_lembrete_convidado_visita")!;
    expect(visita.corpo).toBe(
      "*Lembrete de reunião*\n\n{{1}}, {{2}} vai até você hoje às {{3}} para a reunião.\n\n*Local:* {{4}}\n\n_Se algo mudou, responda esta mensagem._",
    );
    expect(visita.links ?? []).toEqual([]);
    expect(visita.botoes).toEqual([]);
    const saida = MODELOS_META.find((m) => m.nome === "m4_lembrete_rota")!;
    expect(saida.corpo).toBe("*Hora de sair*\n\nSua reunião com {{1}} é às {{2}}.\n\n*Local:* {{3}}\n\n_Toque abaixo para abrir o caminho._");
    expect(saida.links!.map((l) => l.texto)).toEqual(["Abrir no Google Maps", "Abrir no Waze"]);
    expect(saida.substituidoPor).toBe("m4_lembrete_rota_v2");
  });

  it("os _v2 de rota (07/12) seguem o checklist de Utilidade: título que descreve, «seu/sua», nada só de variáveis", () => {
    for (const n of ["m4_hora_de_sair_v2", "m4_lembrete_rota_v2", "m4_como_chegar_v2", "m4_lembrete_convidado_v2"]) {
      const m = MODELOS_META.find((x) => x.nome === n)!;
      expect(m.corpo).toMatch(/^\*(Lembrete de compromisso|Lembrete de reunião|Compromisso marcado)\*\n\n\{\{1\}\}, (seu|sua) /);
      expect(m.corpo).not.toMatch(/Hora de sair|Toque abaixo/);
      expect(m.corpo.endsWith("Use os botões abaixo para ver o trajeto até o local.")).toBe(true);
      expect(m.links!.map((l) => l.texto)).toEqual(["Ver rota no Google Maps", "Ver rota no Waze"]);
      // Mais texto fixo que variável.
      const fixo = m.corpo.replace(/\{\{\d+\}\}/g, "").length;
      expect(fixo).toBeGreaterThan(60);
    }
  });

  it("o corpo de Utilidade, preenchido, é o texto que fica no histórico", () => {
    const c: Chamada = {
      tipo: "pendencia",
      titulo: "agora, 16h",
      essencial: "Ligar para o banco",
      guardados: ["mais 1 pendência para hoje"],
      completa: "x",
      tarefaId: "t1",
      utilidade: { fixos: ["16h", "Ligar para o banco"], guardados: ["mais 1 pendência para hoje"] },
    };
    const t = templateDaChamada(c, new Set(["m4_pendencia_v2_1"]));
    const m = MODELOS_META.find((x) => x.nome === t.nome)!;
    expect(preencher(m.corpo, t.params)).toBe(t.texto);
    expect(t.texto).toBe(
      "*Tarefa agendada · 16h*\n\nVocê pediu para ser lembrado de: Ligar para o banco.\n\n*Na sua conta:*\n▸ mais 1 pendência para hoje\n\nMarque como feita, adie ou cancele pelos botões abaixo.",
    );
    expect(m.botoes).toHaveLength(t.botoes.length);
  });

  it("escolha novo × antigo: o _v2 só quando aprovado", () => {
    expect(escolherModelo("m4_recado_v2", "m4_recado", new Set(["m4_recado_v2"]))).toBe("m4_recado_v2");
    expect(escolherModelo("m4_recado_v2", "m4_recado", new Set(["m4_convite_v2"]))).toBe("m4_recado");
    expect(escolherModelo("m4_recado_v2", "m4_recado", null)).toBe("m4_recado");
  });

  it("cache dos aprovados: uma consulta por validade; falha = vazio por 5 min; alimentar renova sem consultar", async () => {
    let agora = 0;
    const carregar = vi.fn(async () => ["m4_recado_v2"]);
    const cache = criarCacheAprovados({ carregar, agora: () => agora });
    expect([...(await cache.aprovados())]).toEqual(["m4_recado_v2"]);
    agora = 29 * 60_000;
    await cache.aprovados();
    expect(carregar).toHaveBeenCalledTimes(1);
    agora = 31 * 60_000;
    await Promise.all([cache.aprovados(), cache.aprovados()]);
    expect(carregar).toHaveBeenCalledTimes(2); // as duas esperam a mesma consulta

    const falha = vi.fn(async (): Promise<string[]> => {
      throw new Error("Graph 500");
    });
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c2 = criarCacheAprovados({ carregar: falha, agora: () => agora });
    expect((await c2.aprovados()).size).toBe(0);
    agora += 4 * 60_000;
    await c2.aprovados();
    expect(falha).toHaveBeenCalledTimes(1);
    agora += 2 * 60_000;
    await c2.aprovados();
    expect(falha).toHaveBeenCalledTimes(2);
    aviso.mockRestore();

    const c3 = criarCacheAprovados({ carregar, agora: () => agora });
    c3.alimentar(["m4_convite_v2"]);
    expect([...(await c3.aprovados())]).toEqual(["m4_convite_v2"]);
    expect(carregar).toHaveBeenCalledTimes(2);
  });

  it("estado em português", () => {
    expect(estadoDoModelo("APPROVED")).toBe("aprovado");
    expect(estadoDoModelo(undefined)).toBe("nao_cadastrado");
    expect(estadoDoModelo("REJECTED")).toBe("recusado");
  });
});

describe("atalhos", () => {
  it("respeitam os limites da Meta", () => {
    expect(QUEBRA_GELOS.length).toBeLessThanOrEqual(4);
    for (const p of QUEBRA_GELOS) expect(p.length).toBeLessThanOrEqual(80);
    expect(COMANDOS.length).toBeLessThanOrEqual(30);
    for (const c of COMANDOS) {
      expect(c.nome.length).toBeLessThanOrEqual(32);
      expect(c.descricao.length).toBeLessThanOrEqual(256);
    }
    // 08/12: fora da Meta — apareciam para quem não está liberado.
    expect(corpoDosAtalhos()).toEqual({ prompts: [], commands: [] });
  });

  it("comando vira frase; resto vai junto; o resto segue igual", () => {
    expect(fraseDoComando("/agenda")).toBe("Qual minha agenda de hoje?");
    expect(fraseDoComando(" /Pendências")).toBe("Quais são minhas pendências?");
    expect(fraseDoComando("/marcar dentista amanhã 15h")).toBe("Quero marcar um compromisso. dentista amanhã 15h");
    expect(fraseDoComando("/xyz")).toBe("/xyz");
    expect(fraseDoComando("me lembra /agenda")).toBe("me lembra /agenda");
  });
});

describe("convite do 1º contato, com apresentação (08/12)", () => {
  it("está no catálogo, com as 3 variáveis e os 2 botões; nenhuma linha só com variável", async () => {
    const { MODELOS_META, CORPO_CONVITE_APRESENTACAO } = await import("../modelos");
    const m = MODELOS_META.find((x) => x.nome === "m4_convite_apresentacao")!;
    expect(m.corpo).toBe(CORPO_CONVITE_APRESENTACAO);
    expect(m.botoes).toEqual(["Confirmo", "Não posso"]);
    expect(m.exemplos).toHaveLength(3);
    for (const linha of m.corpo.split("\n")) expect(linha.trim()).not.toMatch(/^[▸•\-\s]*\{\{\d+\}\}[.:\s]*$/);
    expect(m.corpo).not.toMatch(/^\{\{|\}\}$/);
  });
  it("os payloads seguem os 2 botões, como o _v2", async () => {
    const { payloadsDoConvite, botoesDoConvite } = await import("../externos");
    const b = botoesDoConvite("00000000-0000-4000-8000-000000000001");
    expect(payloadsDoConvite("m4_convite_apresentacao", b)).toHaveLength(2);
  });
});
