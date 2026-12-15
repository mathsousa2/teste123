import { describe, expect, it } from "vitest";
import { canalDoWamid, juntarResumos, preferenciasDoApp, telefoneDoCadastro } from "../canal-app";

describe("app do Matheus IV — o canal", () => {
  it("o telefone do cadastro vira dígitos com o 55", () => {
    expect(telefoneDoCadastro("(11) 93072-9028")).toBe("5511930729028");
    expect(telefoneDoCadastro("+55 11 3072-9028")).toBe("551130729028");
    expect(telefoneDoCadastro("5511930729028")).toBe("5511930729028");
    expect(telefoneDoCadastro("")).toBeNull();
    expect(telefoneDoCadastro(null)).toBeNull();
    expect(telefoneDoCadastro("123")).toBeNull();
    expect(telefoneDoCadastro("+1 415 555 0100")).toBeNull();
  });

  it("a conversa é uma só: o wamid diz de que canal veio", () => {
    expect(canalDoWamid("app.123")).toBe("app");
    expect(canalDoWamid("app.out.123")).toBe("app");
    expect(canalDoWamid("wamid.HBgN")).toBe("whatsapp");
    expect(canalDoWamid(null)).toBe("whatsapp");
  });
});

describe("app do Matheus IV — abas (Resumos, Metas, Quando eu falo)", () => {
  it("o resumo pega o texto da saída gravada até 5 min depois do aviso", () => {
    const r = juntarResumos(
      [
        { id: "a", tipo: "resumo_dia", criado_em: "2026-12-05T10:00:00.000Z", completo: null },
        { id: "b", tipo: "resumo_noite", criado_em: "2026-12-04T23:00:00.000Z", completo: "Versão completa" },
        { id: "c", tipo: "resumo_semana", criado_em: "2026-12-01T11:00:00.000Z", completo: null },
      ],
      [
        { texto: "Bom dia! Hoje você tem…", criado_em: "2026-12-05T10:00:03.000Z" },
        { texto: "outra", criado_em: "2026-12-04T23:00:10.000Z" },
        { texto: "muito depois", criado_em: "2026-12-01T11:06:00.000Z" },
      ],
    );
    expect(r.map((x) => x.texto)).toEqual(["Bom dia! Hoje você tem…", "Versão completa", null]);
  });

  it("preferências: só formatos válidos passam; um campo ruim recusa tudo", () => {
    expect(preferenciasDoApp({ resumoDia: "07:00", resumoNoite: null })).toEqual({ resumoDia: "07:00", resumoNoite: null });
    expect(preferenciasDoApp({ resumoDias: [5, 1, 1, 3] })).toEqual({ resumoDias: [1, 3, 5] });
    expect(preferenciasDoApp({ lembretesMinutos: [10, 60, 10] })).toEqual({ lembretesMinutos: [60, 10] });
    expect(preferenciasDoApp({ resumoDia: "7h" })).toBeNull();
    expect(preferenciasDoApp({ resumoDia: "07:00", resumoDias: [0] })).toBeNull();
    expect(preferenciasDoApp({ resumoDias: [] })).toBeNull();
    expect(preferenciasDoApp({ lembrarAgendaToda: "sim" })).toBeNull();
    expect(preferenciasDoApp({ outra: 1 })).toBeNull();
    expect(preferenciasDoApp(null)).toBeNull();
  });
});
