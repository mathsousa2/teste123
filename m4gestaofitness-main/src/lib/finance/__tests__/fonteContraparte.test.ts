import { describe, expect, it } from "vitest";
import {
  lerContraparte, normalizar, porqueDaContraparte, soDigitos,
  type Contraparte,
} from "../reconhecimento/fonteContraparte";

const cp = (p: Partial<Contraparte> & { documento: string; nome: string }): Contraparte => ({
  documento: p.documento, nome: p.nome, apelido: p.apelido ?? null,
  tipo: p.tipo ?? "fornecedor", rowId: p.rowId ?? null,
  competenciaOffsetMeses: p.competenciaOffsetMeses ?? 0,
});

// As nove contrapartes de produção, medidas em 09/09/2026.
const CADASTRO: Contraparte[] = [
  cp({ documento: "15664649000184", nome: "GPBR PARTICIPACOES LTDA.", apelido: "Wellhub", tipo: "agregador", rowId: "gympass", competenciaOffsetMeses: -1 }),
  cp({ documento: "27059627000174", nome: "TOTAL PASS PARTICIPACOES LTDA", apelido: "TotalPass", tipo: "agregador", rowId: "totalpass", competenciaOffsetMeses: -1 }),
  cp({ documento: "44669367000178", nome: "ACADEMIA ARICANDUVA LTDA", apelido: "Aricanduva", tipo: "grupo" }),
  cp({ documento: "31652586000100", nome: "LEPADA", apelido: "LEPADA", tipo: "grupo" }),
  cp({ documento: "10573521000191", nome: "MERCADO PAGO INSTITUICAO DE PAGAMENTO LTDA", apelido: "Mercado Pago" }),
];

const linha = (complemento: string, historico = "PIX ENVIADO") => ({ complemento, historico });

describe("o CNPJ, que é prova", () => {
  it("o TotalPass casa pelo documento embutido no complemento", () => {
    const l = lerContraparte(linha("TED 27.059.627/0001-74 TOTAL PASS"), CADASTRO);
    expect(l.situacao).toBe("casou");
    expect(l.situacao === "casou" && l.contraparte.apelido).toBe("TotalPass");
    expect(l.situacao === "casou" && l.comoCasou).toBe("documento");
    expect(l.situacao === "casou" && l.forca).toBe("prova");
  });

  it("a pontuação do CNPJ não atrapalha — só os dígitos importam", () => {
    const a = lerContraparte(linha("15.664.649/0001-84"), CADASTRO);
    const b = lerContraparte(linha("15664649000184"), CADASTRO);
    expect(a.situacao === "casou" && a.contraparte.apelido).toBe("Wellhub");
    expect(b.situacao === "casou" && b.contraparte.apelido).toBe("Wellhub");
  });

  it("traz o destino e o deslocamento de competência que o cadastro guarda", () => {
    const l = lerContraparte(linha("15664649000184"), CADASTRO);
    expect(l.situacao === "casou" && l.contraparte.rowId).toBe("gympass");
    // 🔴 Wellhub paga em M o que foi consumido em M−1.
    expect(l.situacao === "casou" && l.contraparte.competenciaOffsetMeses).toBe(-1);
  });
});

// ════════════════════════════════════════════════════════════════════════
// 🔴 O CAMINHO QUE QUASE NÃO EXISTIU. Medido: o complemento da LEPADA é
//    literalmente «lepada», ZERO dígitos, em 90 linhas e R$ 864.342,28.
//    Uma fonte só-por-CNPJ não veria nada disso.
// ════════════════════════════════════════════════════════════════════════
describe("o nome, que é pista", () => {
  it("a LEPADA casa pelo nome, e a leitura sai como PISTA", () => {
    const l = lerContraparte(linha("lepada"), CADASTRO);
    expect(l.situacao).toBe("casou");
    expect(l.situacao === "casou" && l.contraparte.apelido).toBe("LEPADA");
    expect(l.situacao === "casou" && l.comoCasou).toBe("nome");
    // 🔴 Isto é o que impede o casamento por substring de ir para lote.
    expect(l.situacao === "casou" && l.forca).toBe("pista");
  });

  it("a frase avisa que foi pelo nome, não pelo documento", () => {
    const nome = lerContraparte(linha("lepada"), CADASTRO);
    const doc = lerContraparte(linha("27059627000174"), CADASTRO);
    expect(porqueDaContraparte(nome)).toContain("é o nome, não o documento");
    expect(porqueDaContraparte(doc)).toContain("mandou o documento");
  });

  it("maiúscula e acento não atrapalham", () => {
    expect(lerContraparte(linha("PIX LEPADA LTDA"), CADASTRO).situacao).toBe("casou");
    expect(lerContraparte(linha("Mercádo Págo"), CADASTRO).situacao).toBe("casou");
  });

  // 🔴 Dentro da fonte, prova ganha de pista: a Aricanduva casa dos DOIS
  //    jeitos (medido: 23 por documento, 53 por nome) e o documento vence.
  it("quando os dois caminhos servem, o documento vence", () => {
    const l = lerContraparte(linha("ACADEMIA ARICANDUVA 44.669.367/0001-78"), CADASTRO);
    expect(l.situacao === "casou" && l.comoCasou).toBe("documento");
    expect(l.situacao === "casou" && l.forca).toBe("prova");
  });
});

describe("o que a fonte se recusa a fazer", () => {
  it("duas contrapartes no mesmo texto viram pergunta, não escolha", () => {
    const l = lerContraparte(linha("lepada para academia aricanduva"), CADASTRO);
    expect(l.situacao).toBe("varios");
    expect(porqueDaContraparte(l)).toContain("Só você sabe qual é");
  });

  // 🔴 Substring em nome já enganou uma vez: «ACADEMIA GAVIOES FRANQUEA»
  //    virou empresa do grupo e sumiu R$ 25.666,39. O piso é o freio.
  it("apelido curto demais não casa com nada", () => {
    const curto = [cp({ documento: "99999999999999", nome: "X4", apelido: "X4" })];
    expect(lerContraparte(linha("PIX PARA X4 COMERCIO"), curto).situacao).toBe("nada");
  });

  it("texto que não cita ninguém não inventa contraparte", () => {
    expect(lerContraparte(linha("PAGAMENTO DARF"), CADASTRO).situacao).toBe("nada");
    expect(porqueDaContraparte({ situacao: "nada" })).toBe(null);
  });

  it("cadastro vazio devolve nada, não erro", () => {
    expect(lerContraparte(linha("lepada"), []).situacao).toBe("nada");
  });
});

// ⚠️ Medido em 09/09/2026: o campo `documento` da transação deu ZERO para as
//    nove contrapartes. Quem carrega o CNPJ é sempre o `complemento`.
//    Procurar no campo com o nome certo teria dado «nada» nas nove.
describe("de onde o CNPJ vem", () => {
  it("a fonte lê o complemento — o campo `documento` da transação não entra", () => {
    const l = lerContraparte({ complemento: "sem documento aqui", historico: "27059627000174" }, CADASTRO);
    expect(l.situacao).toBe("nada");
  });
});

describe("as duas normalizações", () => {
  it("normalizar tira acento, caixa e pontuação", () => {
    expect(normalizar("Panificação ROSA-de/Ouro!")).toBe("panificacao rosa de ouro");
  });
  it("soDigitos deixa só número", () => {
    expect(soDigitos("15.664.649/0001-84")).toBe("15664649000184");
  });
});
