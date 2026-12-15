import { describe, expect, it } from "vitest";
import {
  decidirCaminho, mudaAcesso, CAMINHOS_QUE_ESCREVEM, CONCEDE_DIRETO,
  type SituacaoDaPessoa, type EstadoDaConta,
} from "../conceder";
import { MODULOS_COM_PAPEL } from "../pessoas";

const base: SituacaoDaPessoa = {
  conta: { userId: "u1", status: "approved" },
  papelAtual: null,
  convitePendente: false,
};

describe("decidirCaminho — os dois caminhos que o Gustavo escolheu", () => {
  it("sem conta → convite, com e-mail", () => {
    const d = decidirCaminho({ ...base, conta: null }, "care");
    expect(d.caminho).toBe("convidar");
    expect(d.avisaPorEmail).toBe(true);
  });

  it("com conta ativa e sem papel no módulo → concessão direta, com aviso", () => {
    const d = decidirCaminho(base, "care");
    expect(d.caminho).toBe("conceder");
    expect(d.avisaPorEmail).toBe(true);
    expect(d.acao).toBe("Dar acesso ao M4 Zelo");
  });

  it("a concessão direta diz que não é preciso aceitar nada", () => {
    // É o ponto da opção 3: quem já usa o M4 não clica em link para entrar
    // onde já entra.
    // ⚠️ Este teste usava "legal" e quebrou quando a regra aprendeu que o
    // Legal exige aceite — ele estava travando uma suposição minha errada, a
    // de que os três módulos concediam igual. Agora usa um que concede.
    expect(decidirCaminho(base, "care").motivo).toMatch(/não precisa aceitar/i);
  });
});

describe("decidirCaminho — o que IMPEDE vem antes do que se quer fazer", () => {
  it("conta suspensa não recebe acesso, mesmo sem papel no módulo", () => {
    const d = decidirCaminho({ ...base, conta: { userId: "u1", status: "suspended" } }, "care");
    expect(d.caminho).toBe("conta_bloqueada");
    expect(d.avisaPorEmail).toBe(false);
  });

  it("conta negada também não", () => {
    const d = decidirCaminho({ ...base, conta: { userId: "u1", status: "denied" } }, "care");
    expect(d.caminho).toBe("conta_bloqueada");
  });

  it("conta pendente manda aprovar primeiro", () => {
    const d = decidirCaminho({ ...base, conta: { userId: "u1", status: "pending" } }, "legal");
    expect(d.caminho).toBe("aprovar_conta_antes");
    expect(d.motivo).toMatch(/aprovação/i);
  });

  it("🔴 conta bloqueada ganha de tudo — inclusive de já ter papel e convite", () => {
    // Se a ordem das perguntas se inverter, a função oferece «trocar papel»
    // para uma conta suspensa. É o teste que trava a ordem.
    const d = decidirCaminho(
      { conta: { userId: "u1", status: "suspended" }, papelAtual: "tecnico", convitePendente: true },
      "care",
    );
    expect(d.caminho).toBe("conta_bloqueada");
  });

  it("🔴 conta pendente ganha de papel e de convite", () => {
    const d = decidirCaminho(
      { conta: { userId: "u1", status: "pending" }, papelAtual: "tecnico", convitePendente: true },
      "care",
    );
    expect(d.caminho).toBe("aprovar_conta_antes");
  });
});

describe("decidirCaminho — o que já está em andamento", () => {
  it("quem já tem papel no módulo cai em troca, não em concessão", () => {
    const d = decidirCaminho({ ...base, papelAtual: "tecnico" }, "care");
    expect(d.caminho).toBe("trocar_papel");
    expect(d.motivo).toContain("tecnico");
  });

  it("convite parado não vira um segundo convite", () => {
    const d = decidirCaminho({ ...base, convitePendente: true }, "legal");
    expect(d.caminho).toBe("convite_ja_existe");
    expect(d.acao).toBe("Reenviar ou cancelar");
  });

  it("papel existente ganha de convite pendente — quem já entra, entra", () => {
    const d = decidirCaminho({ ...base, papelAtual: "advogado", convitePendente: true }, "legal");
    expect(d.caminho).toBe("trocar_papel");
  });
});

describe("decidirCaminho — o texto fala do módulo certo", () => {
  it.each([
    ["finance", "M4 Contas"],
    ["care", "M4 Zelo"],
  ] as const)("%s concede direto e diz «Dar acesso ao %s»", (mod, nome) => {
    expect(decidirCaminho(base, mod).acao).toBe(`Dar acesso ao ${nome}`);
  });

  it("nenhum caminho devolve texto vazio, em nenhum módulo", () => {
    const estados: EstadoDaConta[] = ["pending", "approved", "denied", "suspended"];
    for (const m of MODULOS_COM_PAPEL) {
      for (const st of estados) {
        for (const papel of [null, "tecnico"]) {
          for (const conv of [true, false]) {
            const d = decidirCaminho({ conta: { userId: "u", status: st }, papelAtual: papel, convitePendente: conv }, m);
            expect(d.acao.length).toBeGreaterThan(0);
            expect(d.motivo.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe("o Legal passou a conceder — e o caminho de exceção continua existindo", () => {
  it("🔴 hoje os três concedem: a migration 0031 fechou a assimetria", () => {
    // Até 06/09 o Legal era `false`: `legal_convite_aceitar()` tem
    // `Args: never` e só agia sobre quem estava logado. A causa foi medida — o
    // Legal nasceu de uma função do Finance e cresceu sem planejamento — então
    // era herança, não proteção.
    expect(CONCEDE_DIRETO).toEqual({ finance: true, care: true, legal: true });
  });

  it("no Legal, quem já tem conta agora recebe o acesso direto", () => {
    const d = decidirCaminho(base, "legal");
    expect(d.caminho).toBe("conceder");
    expect(d.avisaPorEmail).toBe(true);
  });

  it("🔴 mas o caminho de exceção continua vivo, para o módulo que um dia disser não", () => {
    // A constante não é decoração: se um módulo novo exigir aceite, a tela
    // precisa saber sozinha, sem alguém lembrar de escrever um `if`.
    const d = decidirCaminho(base, "care", { care: false });
    expect(d.caminho).toBe("convidar_mesmo_com_conta");
    expect(d.motivo).toMatch(/nasce quando a pessoa aceita/i);
  });

  it("🔴 só `false` explícito bloqueia — ausente na tabela é concede", () => {
    // Achado por ensaio: trocar `=== false` por `!` passava em todos os testes,
    // e mudava o sentido — um módulo AUSENTE da tabela passaria a bloquear.
    // Numa tabela de capacidade, o silêncio não pode virar proibição.
    const d = decidirCaminho(base, "care", { finance: true });
    expect(d.caminho).toBe("conceder");
  });

  it("mas o que IMPEDE continua ganhando, também no Legal", () => {
    const suspensa = decidirCaminho(
      { ...base, conta: { userId: "u1", status: "suspended" } }, "legal");
    expect(suspensa.caminho).toBe("conta_bloqueada");
    const pendente = decidirCaminho(
      { ...base, conta: { userId: "u1", status: "pending" } }, "legal");
    expect(pendente.caminho).toBe("aprovar_conta_antes");
  });

  it("e quem já tem papel no Legal troca, não recebe de novo", () => {
    const d = decidirCaminho({ ...base, papelAtual: "advogado" }, "legal");
    expect(d.caminho).toBe("trocar_papel");
  });

  it("convite parado no Legal também não vira um segundo convite", () => {
    const d = decidirCaminho({ ...base, convitePendente: true }, "legal");
    expect(d.caminho).toBe("convite_ja_existe");
  });
});

describe("mudaAcesso — o que a tela pode oferecer como botão de escrita", () => {
  it("convidar, conceder e trocar papel escrevem", () => {
    expect(CAMINHOS_QUE_ESCREVEM).toEqual(
      ["convidar", "conceder", "trocar_papel", "convidar_mesmo_com_conta"]);
  });

  it("os caminhos de impedimento não escrevem", () => {
    expect(mudaAcesso("conta_bloqueada")).toBe(false);
    expect(mudaAcesso("aprovar_conta_antes")).toBe(false);
    expect(mudaAcesso("convite_ja_existe")).toBe(false);
  });

  it("só quem escreve manda e-mail — e nem todos que escrevem mandam", () => {
    // Trocar papel não avisa: a pessoa já entra no módulo, e um e-mail a cada
    // ajuste de papel vira ruído que ninguém lê.
    expect(decidirCaminho({ ...base, papelAtual: "tecnico" }, "care").avisaPorEmail).toBe(false);
    expect(decidirCaminho(base, "care").avisaPorEmail).toBe(true);
    expect(decidirCaminho({ ...base, conta: null }, "care").avisaPorEmail).toBe(true);
  });
});
