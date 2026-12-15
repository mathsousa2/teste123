import { describe, expect, it } from "vitest";
import { etapasDoContrato, resumoDoContrato, valorParaTela, ROTULO_ESTADO } from "./trabalho";
import type { ContratoTrabalho, LinhaConferencia } from "./colaborador.functions";

const linha = (campo: string, estado: LinhaConferencia["estado"], modo: LinhaConferencia["modo"] = "texto"): LinhaConferencia =>
  ({ campo, rotulo: campo, modo, lido: "x", esperado: "y", estado, origem: null, pagina: null });
const contrato = (o: Partial<ContratoTrabalho>): ContratoTrabalho =>
  ({ id: "c", status: "recebido", abertoEm: "2027-01-02T10:00:00Z", documentos: 0, lidoEm: null, leitura: "pendente", linhas: [], ...o });

describe("contrato de trabalho na ficha", () => {
  it("sem PDF: espera a assinatura, nada em âmbar", () => {
    const c = contrato({ status: "aguardando_assinatura" });
    expect(resumoDoContrato(c)).toEqual({ texto: "aguardando assinatura", tom: "neutro" });
    expect(etapasDoContrato(c).map((e) => e.estado)).toEqual(["feita", "agora", "falta", "falta", "falta"]);
  });
  it("anexado e não lido: espera a leitura", () => {
    const c = contrato({ documentos: 1 });
    expect(resumoDoContrato(c).tom).toBe("neutro");
    expect(etapasDoContrato(c)[2].estado).toBe("agora");
  });
  it("lido com 1 diferença: aviso e a etapa de conferir diz quantos", () => {
    const c = contrato({ documentos: 1, leitura: "ok", lidoEm: "2027-01-05T00:00:00Z", linhas: [linha("salario", "diverge", "numero"), linha("cargo", "confere")] });
    expect(resumoDoContrato(c)).toEqual({ texto: "1 diferença com esta ficha", tom: "aviso" });
    const e = etapasDoContrato(c);
    expect(e[3]).toMatchObject({ estado: "agora", nome: "Conferir · 1 ponto não bate" });
  });
  it("lido sem diferença: tudo confere; conferido fecha a régua", () => {
    expect(resumoDoContrato(contrato({ documentos: 1, leitura: "ok", linhas: [linha("cargo", "confere")] })).texto).toBe("tudo confere");
    expect(etapasDoContrato(contrato({ status: "conferido", documentos: 1, leitura: "ok" })).every((x) => x.estado === "feita")).toBe(true);
  });
  it("valores na tela: salário em reais, data em dd/mm/aaaa, lido como está no papel", () => {
    expect(valorParaTela({ campo: "salario", modo: "numero" }, "2000.00", "esperado")).toBe("R$ 2.000,00");
    expect(valorParaTela({ campo: "salario", modo: "numero" }, "R$ 1.800,00", "lido")).toBe("R$ 1.800,00");
    expect(valorParaTela({ campo: "data_inicio", modo: "data" }, "2027-01-02", "lido")).toBe("02/01/2027");
    expect(valorParaTela({ campo: "pis", modo: "digitos" }, null, "esperado")).toBeNull();
    expect(valorParaTela({ campo: "pessoa_cpf", modo: "digitos" }, "12345678901", "esperado")).toBe("123.456.789-01");
    expect(valorParaTela({ campo: "empresa_cnpj", modo: "digitos" }, "12345678000190", "esperado")).toBe("12.345.678/0001-90");
  });
  it("nenhum estado se escreve como «—»", () => {
    expect(Object.values(ROTULO_ESTADO).some((t) => t.includes("—"))).toBe(false);
  });
});
