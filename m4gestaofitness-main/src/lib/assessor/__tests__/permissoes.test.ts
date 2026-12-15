import { describe, expect, it } from "vitest";
import {
  decisaoDaProposta,
  linhasPermissoes,
  modoAceito,
  modoDaAcao,
  ORDEM_PERMISSOES,
  PERMISSOES,
  permissoesDe,
} from "../permissoes";
import type { Proposta } from "../tipos";

const criar = (convidados: { nome: string; email: string }[] = []): Proposta => ({
  acao: "criar",
  titulo: "Reunião",
  inicio: "2026-12-05T10:00",
  fim: "2026-12-05T11:00",
  local: null,
  descricao: null,
  lembretesMinutos: null,
  convidados,
});

describe("permissões do Matheus IV", () => {
  it("nenhum padrão dispensa o «sim»", () => {
    for (const c of ORDEM_PERMISSOES) expect(PERMISSOES[c].padrao).not.toBe("permitir");
  });

  it("todo padrão está entre as opções da própria ação", () => {
    for (const c of ORDEM_PERMISSOES) expect(PERMISSOES[c].opcoes).toContain(PERMISSOES[c].padrao);
  });

  it("só marcar compromisso aceita «permitir»", () => {
    const comPermitir = ORDEM_PERMISSOES.filter((c) => modoAceito(c, "permitir"));
    expect(comPermitir).toEqual(["agenda_criar"]);
  });

  it("linha estranha do banco é ignorada", () => {
    expect(permissoesDe([{ chave: "agenda_criar", modo: "nunca" }, { chave: "outra", modo: "permitir" }, { chave: "recado", modo: "talvez" }])).toEqual({
      agenda_criar: "nunca",
    });
  });

  it("valor gravado fora das opções volta ao padrão", () => {
    expect(modoDaAcao("recado", { recado: "permitir" })).toBe("perguntar");
    expect(modoDaAcao("recados", { recado: "nunca" })).toBe("nunca");
  });

  it("decisão: direto só sem convidado; leitura nula pergunta", () => {
    expect(decisaoDaProposta(criar(), { agenda_criar: "permitir" })).toBe("direto");
    expect(decisaoDaProposta(criar([{ nome: "Eric", email: "e@x.com" }]), { agenda_criar: "permitir" })).toBe("perguntar");
    expect(decisaoDaProposta(criar(), null)).toBe("perguntar");
    expect(decisaoDaProposta(criar(), { agenda_criar: "nunca" })).toBe("nunca");
  });

  it("a lista do painel marca o personalizado e a ação fixa", () => {
    const l = linhasPermissoes({ agenda_criar: "permitir" });
    expect(l.find((x) => x.chave === "agenda_criar")).toMatchObject({ modo: "permitir", personalizado: true });
    expect(l.find((x) => x.chave === "recado")).toMatchObject({ modo: "perguntar", personalizado: false });
    expect(l.find((x) => x.chave === "conciliar")?.fixa).toBe(true);
  });
});
