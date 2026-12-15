import { describe, expect, it, vi } from "vitest";
import {
  candidatosNoM4,
  guardarContato,
  lerCartao,
  perguntaDaConciliacao,
  propostaDeConciliar,
  resumoDaConciliacao,
  type PortasContato,
} from "../contatos";
import type { Externo } from "../externos";
import { lerCartoes, textoDoCartao } from "../meta";
import type { PessoaM4 } from "../tipos";

const DONO = "5511999990001";
const M4: PessoaM4[] = [
  { chave: "perfil:00000000-0000-4000-8000-0000000000e1", nome: "Eric Souza", telefone: "5511999990010", email: "eric@m4.test" },
  { chave: "perfil:00000000-0000-4000-8000-0000000000e2", nome: "João da Silva Santos", telefone: "5511988887777", email: null },
  { chave: "numero:5511999990013", nome: "Ana", telefone: "5511999990013", email: null },
];
const externo = (o: Partial<Externo> = {}): Externo => ({
  id: "x1",
  telefone: "5511977775555",
  nome: "Carlos Mendes",
  criadoPor: DONO,
  waId: null,
  apresentadoEm: null,
  bloqueadoEm: null,
  email: null,
  esquecidoEm: null,
  vinculadoA: null,
  naoE: [],
  ...o,
});

describe("o cartão de contato", () => {
  it("guarda só nome, o primeiro telefone que serve e o primeiro e-mail (minúsculo)", () => {
    const [c] = lerCartoes([
      {
        name: { formatted_name: " Carlos Mendes " },
        phones: [{ phone: "ramal 12" }, { phone: "+55 11 97777-5555" }],
        emails: [{ email: "nao-e-email" }, { email: "Carlos@Empresa.COM" }],
        addresses: [{ street: "Rua X" }],
        birthday: "1980-01-01",
      },
    ]);
    expect(c).toEqual({ nome: "Carlos Mendes", telefones: ["ramal 12", "+55 11 97777-5555"], emails: ["nao-e-email", "Carlos@Empresa.COM"] });
    expect(lerCartao(c)).toEqual({ nome: "Carlos Mendes", telefone: "5511977775555", email: "carlos@empresa.com" });
    expect(textoDoCartao([{ name: { formatted_name: "Carlos Mendes" }, phones: [{ phone: "+55 11 97777-5555" }], emails: [{ email: "carlos@empresa.com" }] }])).toBe(
      "Cartão de contato: Carlos Mendes, telefone +55 11 97777-5555, e-mail carlos@empresa.com",
    );
  });
});

describe("quem do M4 pode ser o mesmo contato", () => {
  it("o mesmo telefone (com ou sem o nono dígito) ou o mesmo e-mail — nunca só o nome", () => {
    expect(candidatosNoM4({ nome: "João Silva", telefone: "551188887777" }, M4)).toEqual([
      { pessoa: M4[1], motivo: "telefone", mesmoNome: true },
    ]);
    expect(candidatosNoM4({ nome: "E. Souza", telefone: "5521900000000", email: "ERIC@m4.test" }, M4)).toEqual([
      { pessoa: M4[0], motivo: "email", mesmoNome: false },
    ]);
    // o nome igual, sozinho, não é candidato
    expect(candidatosNoM4({ nome: "Eric Souza", telefone: "5521900000000" }, M4)).toEqual([]);
  });

  it("quem o dono disse que não é fica de fora", () => {
    expect(candidatosNoM4({ nome: "João", telefone: "5511988887777", naoE: [M4[1].chave] }, M4)).toEqual([]);
  });

  it("o resumo diz o que bateu, avisa quando os nomes são diferentes e o que muda", () => {
    const [c] = candidatosNoM4({ nome: "Zeca", telefone: "5511988887777" }, M4);
    const resumo = resumoDaConciliacao(propostaDeConciliar(externo({ nome: "Zeca", telefone: "5511988887777" }), c));
    expect(resumo).toBe(
      "*Zeca* (contato de fora, final 7777)\n" +
        "e *João da Silva Santos*, do M4, têm o mesmo telefone.\n" +
        "Atenção: os nomes são diferentes. Pode ser um número que a operadora passou para outra pessoa.\n" +
        "Juntando, vale o cadastro do M4: o contato sai da sua lista de fora. Os convites já feitos continuam valendo.",
    );
    expect(resumoDaConciliacao(propostaDeConciliar(externo(), { pessoa: M4[0], motivo: "dito" }))).toContain(
      "e *Eric Souza*, do M4 — você disse que são a mesma pessoa.",
    );
    expect(perguntaDaConciliacao("Gustavo Medeiros", "R")).toBe(
      "Gustavo, conferindo os seus contatos de fora, achei dois cadastros que podem ser a mesma pessoa:\n\nR\n\nPosso juntar? Responda *sim* ou *não*.",
    );
  });
});

describe("guardar um contato", () => {
  function portas(meus: Externo[] = []): PortasContato & { salvarExterno: ReturnType<typeof vi.fn> } {
    return {
      pessoasDoM4: async () => M4,
      externos: async () => meus,
      salvarExterno: vi.fn(async (e: { nome: string; telefone: string; email: string | null }) => externo({ id: "x-novo", ...e })),
    };
  }

  it("contato novo: guarda e diz o final; o mesmo telefone de novo: atualiza", async () => {
    const p = portas();
    const r = await guardarContato({ nome: "Carlos Mendes", telefone: "5511977775555", email: "carlos@empresa.com" }, p);
    expect(r.nota).toBe("Guardei o contato de *Carlos Mendes* (final 5555, carlos@empresa.com).");
    expect(p.salvarExterno).toHaveBeenCalledWith({ nome: "Carlos Mendes", telefone: "5511977775555", email: "carlos@empresa.com" });
    const ja = portas([externo({ email: "antigo@empresa.com" })]);
    const de = await guardarContato({ nome: "Carlos M.", telefone: "551177775555", email: null }, ja);
    // o telefone guardado é o de antes (a unicidade é por dono e telefone), e o e-mail antigo fica
    expect(ja.salvarExterno).toHaveBeenCalledWith({ nome: "Carlos M.", telefone: "5511977775555", email: "antigo@empresa.com" });
    expect(de.nota).toContain("Atualizei o contato de *Carlos M.*");
  });

  it("um esquecido volta como «guardei»; um juntado ao M4 não é guardado de novo", async () => {
    const esquecido = await guardarContato({ nome: "Carlos", telefone: "5511977775555", email: null }, portas([externo({ esquecidoEm: new Date() })]));
    expect(esquecido.nota).toContain("Guardei o contato de");
    const p = portas([externo({ vinculadoA: M4[0].chave })]);
    const juntado = await guardarContato({ nome: "Carlos", telefone: "5511977775555", email: null }, p);
    expect(juntado).toEqual({ externo: null, nota: "Carlos Mendes já foi juntado a *Eric Souza*, do M4: uso o cadastro do M4." });
    expect(p.salvarExterno).not.toHaveBeenCalled();
  });

  it("telefone de alguém do M4: não guarda — vale o cadastro; nome diferente é dito", async () => {
    const p = portas();
    expect((await guardarContato({ nome: "João Silva", telefone: "5511988887777", email: null }, p)).nota).toBe(
      "*João da Silva Santos* já está no M4 (final 7777): uso o cadastro do M4.",
    );
    expect((await guardarContato({ nome: "Zeca", telefone: "5511988887777", email: null }, p)).nota).toBe(
      "Esse telefone está no M4 como *João da Silva Santos* (final 7777): uso o cadastro do M4 e não guardei como contato de fora.",
    );
    expect(p.salvarExterno).not.toHaveBeenCalled();
  });

  it("e-mail de alguém do M4 com outro telefone: guarda e pergunta, sem adivinhar", async () => {
    const r = await guardarContato({ nome: "Eric", telefone: "5521900000000", email: "eric@m4.test" }, portas());
    expect(r.externo).not.toBeNull();
    expect(r.nota).toContain("O e-mail é o de *Eric Souza*, do M4, que tem outro telefone no cadastro. Se for a mesma pessoa, me diga que eu junto os dois.");
  });

  it("sem telefone que sirva, ou sem nome: não guarda e diz por quê", async () => {
    const p = portas();
    expect((await guardarContato({ nome: "Carlos", telefone: null, email: "c@x.com" }, p)).nota).toBe(
      "O cartão de Carlos não tem um telefone que eu consiga usar; não guardei.",
    );
    expect((await guardarContato({ nome: "", telefone: "5511977775555", email: null }, p)).nota).toBe(
      "O cartão não tem nome; me diga como chamo a pessoa que eu guardo.",
    );
    expect(p.salvarExterno).not.toHaveBeenCalled();
  });
});
