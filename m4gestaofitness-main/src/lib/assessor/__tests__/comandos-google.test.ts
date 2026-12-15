import { describe, expect, it } from "vitest";
import {
  comandoDeConector,
  textoDoLinkGoogle,
  textoDosConectores,
  textoGoogleConectado,
  textoJaLigado,
} from "../comandos-google";
import { conectorDoState, escopoEssencial, escoposDoPedido, ligadosDe, nomesCurtos, stateComConector } from "../google-conectores";

const G = "https://www.googleapis.com/auth/";
const ALEATORIO = "a".repeat(43);

describe("conectores do Google pelo WhatsApp (08/12)", () => {
  it("os comandos", () => {
    expect(comandoDeConector("conectar meu gmail")).toEqual({ tipo: "conectar", pedido: "gmail" });
    expect(comandoDeConector("Conectar meus contatos.")).toEqual({ tipo: "conectar", pedido: "contatos" });
    expect(comandoDeConector("conectar minhas tarefas")).toEqual({ tipo: "conectar", pedido: "tarefas" });
    expect(comandoDeConector("ligar o meu drive")).toEqual({ tipo: "conectar", pedido: "drive" });
    expect(comandoDeConector("conecta minhas planilhas")).toEqual({ tipo: "conectar", pedido: "planilhas" });
    expect(comandoDeConector("conectar tudo do google")).toEqual({ tipo: "conectar", pedido: "todos" });
    expect(comandoDeConector("meus conectores")).toEqual({ tipo: "lista" });
    expect(comandoDeConector("Quais conectores?")).toEqual({ tipo: "lista" });
    expect(comandoDeConector("desconectar o google")).toEqual({ tipo: "desconectar" });
    // O resto é conversa — inclusive a agenda, que tem o comando dela.
    expect(comandoDeConector("conectar minha agenda")).toBeNull();
    expect(comandoDeConector("conectar o João com a Ana")).toBeNull();
    expect(comandoDeConector("manda um e-mail pro contador")).toBeNull();
  });

  it("o link diz o que passa a fazer; conta de fora não lê e-mail", () => {
    const t = textoDoLinkGoogle("gmail", "interno", "https://x/y");
    expect(t).toBe(
      "Para conectar o *Gmail*, abra este link e entre com a sua conta @m4gestaofitness.com.br:\nhttps://x/y\n\nCom ele eu procuro e leio e-mails para você e escrevo e-mails, que só saem depois do seu «sim».\n\n_O link vale por 10 minutos e só funciona uma vez._",
    );
    expect(textoDoLinkGoogle("gmail", "publico", "u")).toMatch(/entre com a sua conta Google:[\s\S]*não deixa eu ler/);
    expect(textoDoLinkGoogle("todos", "interno", "u")).toContain("permissões de: Agenda, Gmail, Contatos, Tarefas, Drive e Planilhas");
    expect(textoDoLinkGoogle("planilhas", "interno", "u")).toContain("Para conectar as *Planilhas Google*");
  });

  it("já ligado, lista e confirmação", () => {
    expect(textoJaLigado("contatos", "g@m4gestaofitness.com.br")).toBe(
      "Os *Contatos do Google* já estão conectados (g@m4gestaofitness.com.br). Para ver todos, mande _meus conectores_.",
    );
    const ligados = { agenda: true, gmail: true, contatos: false, tarefas: false, drive: false, planilhas: false };
    const l = textoDosConectores({ email: "g@m4gestaofitness.com.br", ligados });
    expect(l).toContain("*Seus conectores do Google* (g@m4gestaofitness.com.br)");
    expect(l).toContain("✓ Gmail: ler e escrever e-mails");
    expect(l).toContain("✗ Drive: achar e ler arquivos");
    expect(l).toContain("Para ligar, mande _conectar meus contatos_, _conectar minhas tarefas_, _conectar meu drive_, _conectar minhas planilhas_ ou _conectar tudo do google_.");
    expect(l).toContain("_desconectar o google_");
    expect(textoDosConectores(null)).toContain("Nenhuma conta Google conectada.");
    expect(textoGoogleConectado("gmail", ["gmail"])).toBe("Pronto, o *Gmail* está conectado. Experimente: _quais e-mails do contador chegaram esta semana?_");
    expect(textoGoogleConectado("todos", ["agenda", "gmail", "drive"])).toBe("Pronto. Conectados: *Agenda, Gmail e Drive*.");
    expect(nomesCurtos(["drive"])).toBe("Drive");
  });

  it("«todos»: os escopos dos seis, sem repetir, nada essencial além do openid; o state marca o WhatsApp", () => {
    const e = escoposDoPedido("todos", "interno");
    expect(new Set(e).size).toBe(e.length);
    expect(e).toEqual(expect.arrayContaining([`${G}calendar.events`, `${G}gmail.readonly`, `${G}drive.readonly`, `${G}tasks`]));
    expect(escoposDoPedido("todos", "publico")).not.toContain(`${G}gmail.readonly`);
    expect(escopoEssencial("todos", "interno")).toBe("openid");
    expect(conectorDoState(stateComConector("todos", "interno", ALEATORIO, true))).toEqual({ conector: "todos", cliente: "interno", peloWhatsapp: true });
    expect(conectorDoState(stateComConector("gmail", "interno", ALEATORIO))).toEqual({ conector: "gmail", cliente: "interno" });
    expect(ligadosDe([`${G}gmail.send`, `${G}tasks`])).toEqual(["gmail", "tarefas"]);
  });
});

