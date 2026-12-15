import { describe, expect, it } from "vitest";
import { montarAvisoDeAcesso, listarUnidades } from "../avisoDeAcesso";
import { MAIL_M4, MODULES } from "@/lib/modules/registry";

const base = {
  nome: "Rafael",
  concedidoPor: "Gustavo M.",
  moduloNome: "M4 Care",
  papelLabel: "Técnico",
  unidadesLabel: "Aricanduva e Penha",
  linkDoModulo: "https://m4gestaofitness.com.br/care",
};

describe("listarUnidades", () => {
  it("uma unidade sai sozinha", () => {
    expect(listarUnidades(["Aricanduva"])).toBe("Aricanduva");
  });
  it("duas viram «A e B»", () => {
    expect(listarUnidades(["Aricanduva", "Penha"])).toBe("Aricanduva e Penha");
  });
  it("três viram «A, B e C»", () => {
    expect(listarUnidades(["Aricanduva", "Penha", "Itaquera"])).toBe("Aricanduva, Penha e Itaquera");
  });
  it("lista vazia devolve vazio — quem chama decide o que fazer com isso", () => {
    expect(listarUnidades([])).toBe("");
  });
  it("ignora espaço e entrada vazia", () => {
    expect(listarUnidades([" Penha ", "", "  "])).toBe("Penha");
  });
});

describe("montarAvisoDeAcesso — o que ele DIZ", () => {
  const m = montarAvisoDeAcesso(base);

  it("o assunto fala do módulo, não do M4", () => {
    // Quem recebe quer saber o que ganhou; que foi o M4 quem deu está no remetente.
    expect(m.subject).toBe("Você agora entra no M4 Care");
  });

  it("nomeia quem concedeu", () => {
    expect(m.html).toContain("Gustavo M.");
    expect(m.text).toContain("Gustavo M.");
  });

  it("usa o papel em português, nunca o nome do enum", () => {
    expect(m.html).toContain("Técnico");
    expect(m.html).not.toContain("tecnico");
  });

  it("diz que não precisa aceitar nada", () => {
    expect(m.html).toMatch(/não precisa aceitar nada/);
    expect(m.text).toMatch(/não precisa aceitar nada/);
  });

  it("as unidades saem na frase", () => {
    expect(m.html).toContain("Aricanduva e Penha");
  });

  it("sem unidades, a frase não fica capenga", () => {
    const semUn = montarAvisoDeAcesso({ ...base, unidadesLabel: undefined });
    expect(semUn.html).toContain("como <strong");
    expect(semUn.html).not.toContain("das unidades");
    expect(semUn.text).toContain("como Técnico.");
  });
});

describe("montarAvisoDeAcesso — o que ele NÃO é", () => {
  const m = montarAvisoDeAcesso(base);

  it("🔴 não é convite: não manda criar acesso nem aceitar", () => {
    expect(m.html).not.toMatch(/criar (seu |meu )?acesso/i);
    expect(m.html).not.toMatch(/aceitar o convite/i);
    expect(m.html).not.toMatch(/você foi convidad/i);
  });

  it("🔴 troca «pode ignorar» por «fale com quem administra»", () => {
    // Ignorar um convite é inofensivo; ignorar um acesso que você não pediu não é.
    expect(m.html).not.toMatch(/pode ignorar/i);
    expect(m.html).toMatch(/não reconhece este acesso/i);
  });

  it("o botão leva ao módulo, não a uma tela de aceite", () => {
    expect(m.html).toContain("Abrir o M4 Care");
    expect(m.html).toContain(base.linkDoModulo);
  });
});

describe("montarAvisoDeAcesso — o tema é o do M4, não o do módulo", () => {
  const m = montarAvisoDeAcesso(base);

  it("assina como M4 Gestão Fitness", () => {
    expect(m.html).toContain("Gestão Fitness");
    expect(m.text).toContain(MAIL_M4.footerText);
  });

  it("🔴 não usa o vermelho — é a cor do Finance, e o e-mail não é dele", () => {
    // `--brand-red` e `MODULES.finance.color` são o mesmo #B51F14. Um aviso do
    // M4 em vermelho chega na caixa parecendo do Finance.
    expect(MAIL_M4.accent.toLowerCase()).not.toBe(MODULES.finance.color.toLowerCase());
    expect(m.html.toLowerCase()).not.toContain("#b51f14");
  });

  it("é claro, na moldura M4 — como todos os módulos desde o rebranding interno (08/12/2026)", () => {
    expect(MAIL_M4.dark).toBe(false);
    expect(MODULES.care.mail?.dark).toBe(false);
    expect(MODULES.legal.mail?.dark).toBe(false);
    expect(MODULES.finance.mail?.dark).toBe(false);
    // o M4 assina em marinho; cada módulo, na cor dele
    expect(MAIL_M4.accent).toBe("#0F2E3D");
    expect(MAIL_M4.accent).not.toBe(MODULES.finance.mail?.accent);
  });

  it("usa a moldura compartilhada, não um HTML próprio", () => {
    // Se alguém trocar por um template caseiro, estes marcadores somem.
    expect(m.html).toContain("<!doctype html>");
    expect(m.html).toContain(MAIL_M4.logoUrl);
    expect(m.html).toContain(`max-width:${MAIL_M4.width}px`);
  });

  it("aceita outro tema — é assim que o tema é por e-mail, não fixo", () => {
    const comCare = montarAvisoDeAcesso(base, MODULES.care.mail!);
    expect(comCare.html).toContain(MODULES.care.mail!.accent);
    expect(comCare.html).not.toContain(MAIL_M4.logoUrl);
  });
});

describe("montarAvisoDeAcesso — a versão em texto acompanha o HTML", () => {
  it("tem o link, o papel e quem concedeu", () => {
    const m = montarAvisoDeAcesso(base);
    expect(m.text).toContain(base.linkDoModulo);
    expect(m.text).toContain("Técnico");
    expect(m.text).toContain("Gustavo M.");
  });

  it("não deixa marcação HTML vazar para o texto puro", () => {
    const m = montarAvisoDeAcesso(base);
    expect(m.text).not.toMatch(/<[a-z/]/i);
  });
});
