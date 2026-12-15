import { describe, expect, it } from "vitest";
import { documentoPreenchido, documentosFaltando, documentosObrigatorios, erroDaAdmissao, FORM_VAZIO, paraBanco, sugestaoDoCargo, type CargoAdmissao, type Exigido, type FormAdmissao } from "./admissao";

const EXIGIDOS: Exigido[] = [
  { tipo: "rg_cpf", tiposVinculo: null, soSeCargoExigeCref: false },
  { tipo: "aso_admissional", tiposVinculo: ["clt", "estagio", "jovem_aprendiz"], soSeCargoExigeCref: false },
  { tipo: "cref", tiposVinculo: null, soSeCargoExigeCref: true },
];
const PROF: CargoAdmissao = { id: "c1", empresaId: "x", nome: "Professor", salarioReferencia: 2500, formaPagamento: "mensal", exigeCref: true };
const HORA: CargoAdmissao = { ...PROF, id: "c2", formaPagamento: "hora_aula", salarioReferencia: 30 };
// CPF sintético válido pelos dígitos verificadores (não é de ninguém conhecido; só para o teste).
const OK: FormAdmissao = { ...FORM_VAZIO, unidadeId: "u1", cargoId: "c1", tipoVinculo: "clt", desde: "2026-12-15", cpf: "529.982.247-25", nome: "Pessoa Teste", racaCor: "nao_informado", valor: "2.500,00" };

describe("admissão", () => {
  it("documentos obrigatórios seguem o vínculo e o cargo", () => {
    expect(documentosObrigatorios(EXIGIDOS, "clt", true).sort()).toEqual(["aso_admissional", "cref", "rg_cpf"]);
    expect(documentosObrigatorios(EXIGIDOS, "pj", false)).toEqual(["rg_cpf"]);
  });
  it("o que falta = o DADO que falta (D-76); o arquivo é opcional", () => {
    const ob = documentosObrigatorios([...EXIGIDOS, { tipo: "pis", tiposVinculo: ["clt"], soSeCargoExigeCref: false }, { tipo: "ctps", tiposVinculo: ["clt"], soSeCargoExigeCref: false }], "clt", true);
    expect(documentosFaltando(ob, { ...OK, rgNumero: "123" }).sort()).toEqual(["aso_admissional", "cref", "ctps", "pis"]);
    const cheio = { ...OK, rgNumero: "123", pis: "123.45678.90-1", ctpsDigital: true, asoData: "2026-12-10", asoResultado: "inapto" as const, crefNumero: "000001-G/SP", crefValidade: "2027-06-30" };
    expect(documentosFaltando(ob, cheio)).toEqual([]);
    expect(documentoPreenchido("pis", { ...OK, pis: "1234567890" })).toBe(false);
    expect(documentoPreenchido("ctps", { ...OK, ctpsNumero: "1234567" })).toBe(true);
    expect(documentoPreenchido("cref", { ...OK, crefNumero: "1" })).toBe(false);
  });
  it("endereço completo e conta/Pix (D-79/D-80)", () => {
    const end = { ...OK, cep: "01001-000", logradouro: "Praça da Sé", numero: "1", cidade: "São Paulo", uf: "sp" };
    expect(documentoPreenchido("comprovante_residencia", end)).toBe(true);
    expect(documentoPreenchido("comprovante_residencia", { ...end, numero: "" })).toBe(false);
    expect(erroDaAdmissao({ ...OK, bancoId: "b1" }, PROF)).toBe("Para TED, informe agência e conta.");
    expect(erroDaAdmissao({ ...OK, chavesPix: [{ tipo: "", chave: "x" }] }, PROF)).toBe("Escolha o tipo da chave Pix.");
    expect(erroDaAdmissao({ ...OK, chavesPix: [{ tipo: "email", chave: "sem-arroba" }] }, PROF)).toBe("Chave Pix: e-mail inválido.");
    expect(paraBanco(OK, PROF).conta_bancaria).toBeNull();
    expect(documentoPreenchido("conta_bancaria", OK)).toBe(false);
    expect(documentoPreenchido("conta_bancaria", { ...OK, chavesPix: [{ tipo: "aleatoria", chave: "k" }] })).toBe(true);
    expect(documentoPreenchido("conta_bancaria", { ...OK, bancoId: "b1", agencia: "1", conta: "2" })).toBe(true);
    const duas = paraBanco({ ...OK, chavesPix: [{ tipo: "aleatoria", chave: " abc " }, { tipo: "email", chave: "a@b.co" }, { tipo: "", chave: "" }] }, PROF);
    expect(duas.conta_bancaria).toBeNull();
    expect(duas.chaves_pix).toEqual([{ pix_tipo: "aleatoria", pix_chave: "abc" }, { pix_tipo: "email", pix_chave: "a@b.co" }]);
    expect(erroDaAdmissao({ ...OK, chavesPix: [{ tipo: "aleatoria", chave: "K1" }, { tipo: "aleatoria", chave: "k1" }] }, PROF)).toBe("A mesma chave Pix está repetida.");
    expect(paraBanco({ ...OK, bancoId: "b1", agencia: "1234", conta: "567" }, PROF).conta_bancaria).toMatchObject({ banco_entidade_id: "b1", agencia: "1234", });
  });
  it("matrícula que já tem na folha (D-85)", () => {
    expect(paraBanco(OK, PROF).matricula).toBeNull();
    expect(paraBanco({ ...OK, matricula: " 120 " }, PROF).matricula).toBe("120");
    expect(erroDaAdmissao({ ...OK, matricula: "012" }, PROF)).toBe("A matrícula é um número inteiro a partir de 1.");
  });
  it("quem já trabalha (D-87): matrícula obrigatória, data no passado, raça/cor pode ficar pendente", () => {
    expect(erroDaAdmissao({ ...OK, racaCor: "" }, PROF, "existente")).toBe("Informe a matrícula que a pessoa já tem na folha.");
    expect(erroDaAdmissao({ ...OK, racaCor: "", matricula: "50", desde: "2099-01-01" }, PROF, "existente")).toBe("Colaborador já registrado tem a data de admissão no passado.");
    expect(erroDaAdmissao({ ...OK, racaCor: "", matricula: "50", desde: "2024-03-01" }, PROF, "existente")).toBeNull();
    expect(paraBanco(OK, PROF, "existente").origem).toBe("cadastro_existente");
    expect(paraBanco(OK, PROF).origem).toBe("admissao");
  });
  it("raça/cor é obrigatória (D-84)", () => {
    expect(erroDaAdmissao({ ...OK, racaCor: "" }, PROF)).toBe("Informe a raça/cor declarada pela pessoa.");
    expect(paraBanco({ ...OK, racaCor: "parda" }, PROF).raca_cor).toBe("parda");
  });
  it("manda os dados de ASO e CREF para o banco", () => {
    const p = paraBanco({ ...OK, asoData: "2026-12-10", asoResultado: "apto", crefNumero: " 1-G/SP ", crefUf: "sp", crefValidade: "2027-01-01", ctpsDigital: true, ctpsNumero: "999" }, PROF);
    expect(p.documentos.map((d) => d.tipo)).toEqual(["aso_admissional", "cref"]);
    expect(p.documentos[1]).toMatchObject({ numero: "1-G/SP", uf: "SP" });
    expect(p.ctps_numero).toBeNull();
    expect(paraBanco(OK, PROF).documentos).toEqual([]);
  });
  it("valida", () => {
    expect(erroDaAdmissao(OK, PROF)).toBeNull();
    expect(erroDaAdmissao({ ...OK, cpf: "111.111.111-11" }, PROF)).toBe("CPF inválido.");
    expect(erroDaAdmissao({ ...OK, valor: "" }, PROF)).toBe("Informe o salário.");
    expect(erroDaAdmissao({ ...OK, valor: "" }, HORA)).toBe("Informe o valor da hora.");
    expect(erroDaAdmissao({ ...OK, experienciaAte: "2026-12-01" }, PROF)).toMatch(/experiência/);
    expect(erroDaAdmissao(OK, undefined)).toBe("Escolha o cargo.");
  });
  it("monta o pacote do banco", () => {
    const p = paraBanco({ ...OK, cargaSemanalHoras: "44", valeTransporte: true }, PROF);
    expect(p.cpf).toBe("52998224725");
    expect(p.salario).toBe(2500);
    expect(p.valor_hora).toBeNull();
    expect(p.carga_semanal_min).toBe(2640);
    expect(paraBanco({ ...OK, valor: "30" }, HORA).valor_hora).toBe(30);
  });
  it("sugere pelo cargo", () => {
    expect(sugestaoDoCargo(HORA).escala).toBe("sem_jornada_fixa");
    expect(sugestaoDoCargo({ ...PROF, formaPagamento: "nota" }).tipoVinculo).toBe("pj");
  });
});

describe("crachá: nome e iniciais", () => {
  it("usa primeiro e último nome e as iniciais deles", async () => {
    const { nomeDoCracha, iniciais } = await import("./admissao");
    expect(nomeDoCracha("  Maria da Silva Souza ")).toBe("Maria Souza");
    expect(nomeDoCracha("Ana")).toBe("Ana");
    expect(nomeDoCracha("")).toBe("");
    expect(iniciais("maria da silva souza")).toBe("MS");
    expect(iniciais("Ana")).toBe("A");
  });
});
