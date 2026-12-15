import { describe, expect, it } from "vitest";
import {
  acharContatosIphone,
  descreverSincronizado,
  escritaDaProposta,
  lerContatos,
  lerDadosEscrita,
  lerEventos,
  lerLembretes,
  linhasEventos,
  podeSincronizar,
  resumoIphone,
  textoDepoisDoSim,
} from "../iphone";

const AGORA = new Date("2026-10-07T17:00:00.000Z");

describe("🔴 o que o app manda: só os campos permitidos passam", () => {
  it("contato: só nome, telefones e e-mails — foto, endereço e notas ficam de fora", () => {
    const r = lerContatos([
      {
        idAparelho: "c1",
        nome: "  Diego   Alves ",
        telefones: ["+55 (11) 98888-7777", "11 98888-7777", "abc"],
        emails: ["Diego@Exemplo.com", "não é e-mail"],
        foto: "data:image/png;base64,AAAA",
        endereco: "Rua X, 1",
        notas: "segredo",
      },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.itens).toEqual([{ idAparelho: "c1", nome: "Diego Alves", telefones: ["+5511988887777", "11988887777"], emails: ["diego@exemplo.com"] }]);
    expect(Object.keys(r.itens[0]).sort()).toEqual(["emails", "idAparelho", "nome", "telefones"]);
  });

  it("contato sem nome ou sem telefone/e-mail não entra", () => {
    const r = lerContatos([{ idAparelho: "a", nome: "", telefones: ["11999998888"] }, { idAparelho: "b", nome: "Só Nome", telefones: [] }]);
    expect(r.ok && r.itens.length).toBe(0);
    expect(r.ok && r.descartados).toBe(2);
  });

  it("lista grande demais é recusada inteira (não corta pela metade)", () => {
    expect(lerContatos(Array.from({ length: 5001 }, (_, i) => ({ idAparelho: `${i}`, nome: "X", telefones: ["11999998888"] }))).ok).toBe(false);
    expect(lerContatos("não é lista").ok).toBe(false);
  });

  it("evento: só a janela de −7 a +60 dias; sem notas nem participantes", () => {
    const dia = 86_400_000;
    const ev = (d: number, extra: object = {}) => ({
      idAparelho: `e${d}`,
      titulo: "Dentista",
      inicio: new Date(AGORA.getTime() + d * dia).toISOString(),
      fim: new Date(AGORA.getTime() + d * dia + 3_600_000).toISOString(),
      ...extra,
    });
    const r = lerEventos([ev(-10), ev(-7), ev(1, { notas: "x", participantes: ["a"] }), ev(60), ev(70)], AGORA);
    expect(r.ok && r.itens.map((e) => e.idAparelho)).toEqual(["e-7", "e1", "e60"]);
    expect(r.ok && Object.keys(r.itens[1]).sort()).toEqual(["calendario", "diaInteiro", "fim", "idAparelho", "inicio", "local", "titulo"]);
  });

  it("lembrete concluído não entra (só os em aberto)", () => {
    const r = lerLembretes([
      { idAparelho: "l1", titulo: "Comprar pão", lista: "Mercado", concluido: false },
      { idAparelho: "l2", titulo: "Feito", concluido: true },
    ]);
    expect(r.ok && r.itens).toEqual([{ idAparelho: "l1", titulo: "Comprar pão", lista: "Mercado", venceEm: null, diaInteiro: false }]);
  });
});

describe("sincronização", () => {
  it("freio: no máximo uma por minuto por conector", () => {
    expect(podeSincronizar(null, AGORA)).toBe(true);
    expect(podeSincronizar(new Date(AGORA.getTime() - 30_000).toISOString(), AGORA)).toBe(false);
    expect(podeSincronizar(new Date(AGORA.getTime() - 61_000).toISOString(), AGORA)).toBe(true);
  });

  it("«sincronizado há X»", () => {
    const ha = (ms: number) => new Date(AGORA.getTime() - ms).toISOString();
    expect(descreverSincronizado(ha(20_000), AGORA)).toBe("agora há pouco");
    expect(descreverSincronizado(ha(12 * 60_000), AGORA)).toBe("há 12 min");
    expect(descreverSincronizado(ha(3 * 3_600_000), AGORA)).toBe("há 3 h");
    expect(descreverSincronizado(ha(26 * 3_600_000), AGORA)).toBe("há 1 dia");
    expect(descreverSincronizado(null, AGORA)).toBe("nunca");
  });
});

describe("leitura para o assessor", () => {
  it("acha o contato pelo nome, sem acento e com sobrenome", () => {
    const contatos = [
      { idAparelho: "1", nome: "Diego Alves", telefones: ["11988887777"], emails: [] },
      { idAparelho: "2", nome: "Diego Souza", telefones: ["11977776666"], emails: [] },
      { idAparelho: "3", nome: "Débora", telefones: ["11966665555"], emails: [] },
    ];
    expect(acharContatosIphone("diego", contatos).map((c) => c.idAparelho)).toEqual(["1", "2"]);
    expect(acharContatosIphone("Diego Souza", contatos).map((c) => c.idAparelho)).toEqual(["2"]);
    expect(acharContatosIphone("debora", contatos).map((c) => c.idAparelho)).toEqual(["3"]);
  });

  it("eventos em ordem, com o horário de São Paulo", () => {
    const linhas = linhasEventos([
      { idAparelho: "b", calendario: "Casa", titulo: "Jantar", inicio: "2026-10-08T22:00:00.000Z", fim: "2026-10-08T23:00:00.000Z", diaInteiro: false, local: null },
      { idAparelho: "a", calendario: null, titulo: "Dentista", inicio: "2026-10-08T12:00:00.000Z", fim: "2026-10-08T13:00:00.000Z", diaInteiro: false, local: "Rua Y" },
    ]);
    expect(linhas[0]).toContain("Dentista — Rua Y");
    expect(linhas[0]).toContain("9");
    expect(linhas[1]).toContain("Jantar");
    expect(linhas[1]).toContain("[Casa]");
  });
});

describe("🔴 escrever no iPhone: proposta, «sim» e o app", () => {
  const lembrete = { acao: "iphone_lembrete" as const, titulo: "Comprar pão", quando: "2026-10-08T08:00", lista: null };
  const evento = { acao: "iphone_evento" as const, titulo: "Dentista", inicio: "2026-10-08T09:00", fim: "2026-10-08T10:00", local: null };

  it("o resumo diz que quem grava é o app, e que ele precisa estar aberto", () => {
    expect(resumoIphone(lembrete)).toContain("nos Lembretes do seu iPhone (lista padrão)");
    expect(resumoIphone(lembrete)).toContain("precisa estar aberto");
    expect(resumoIphone(evento)).toContain("no Calendário do seu iPhone");
  });

  it("a resposta ao «sim» não diz que gravou", () => {
    const t = textoDepoisDoSim(lembrete);
    expect(t).toContain("Sem o app aberto não consigo gravar no iPhone.");
    expect(t).not.toMatch(/\bgravei\b/i);
  });

  it("a escrita que vai ao app leva instantes (as horas de São Paulo viram UTC)", () => {
    expect(escritaDaProposta(evento)).toEqual({ tipo: "evento", titulo: "Dentista", inicio: "2026-10-08T12:00:00.000Z", fim: "2026-10-08T13:00:00.000Z", local: null });
    expect(escritaDaProposta(lembrete)).toEqual({ tipo: "lembrete", titulo: "Comprar pão", quando: "2026-10-08T11:00:00.000Z", lista: null });
    expect(escritaDaProposta({ ...lembrete, quando: null })).toMatchObject({ quando: null });
  });

  it("dados da fila em formato desconhecido não vão ao app", () => {
    expect(lerDadosEscrita({ tipo: "apagar_tudo" })).toBeNull();
    expect(lerDadosEscrita({ tipo: "evento", titulo: "X", inicio: "lixo", fim: "lixo" })).toBeNull();
    expect(lerDadosEscrita(escritaDaProposta(evento))).toEqual(escritaDaProposta(evento));
  });
});
