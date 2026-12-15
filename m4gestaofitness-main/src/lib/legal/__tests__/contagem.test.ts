import { describe, it, expect } from "vitest";
import { contarConferiveis, type CampoLido } from "../contagem";

const lidos = (...pares: Array<[string, boolean]>): CampoLido[] =>
  pares.map(([campo, conferido]) => ({ campo, conferido }));

const GABARITO_LOCACAO = new Set([
  "aluguel_mensal", "inicio_vigencia", "prazo_meses", "indice_reajuste",
  "dia_vencimento", "locador", "imovel_endereco", "imovel_matricula",
]);

describe("contarConferiveis — com gabarito", () => {
  it("as duas cadeias reais de hoje continuam dando 11 e 2 de 12 e 11", () => {
    // ACADEMIA: 8 campos previstos, 1 conferido, 4 faixas todas pendentes.
    expect(contarConferiveis({
      camposLidos: lidos(
        ["aluguel_mensal", true], ["inicio_vigencia", false], ["prazo_meses", false],
        ["indice_reajuste", false], ["dia_vencimento", false], ["locador", false],
        ["imovel_endereco", false], ["imovel_matricula", false],
      ),
      previstos: GABARITO_LOCACAO, faixasTotal: 4, faixasPendentes: 4,
    })).toEqual({ conferiveis: 12, pendencias: 11 });

    // ESTACIONAMENTO: 6 conferidos, 3 faixas, nenhuma pendente.
    expect(contarConferiveis({
      camposLidos: lidos(
        ["aluguel_mensal", true], ["inicio_vigencia", true], ["prazo_meses", true],
        ["indice_reajuste", true], ["dia_vencimento", true], ["locador", true],
        ["imovel_endereco", false], ["imovel_matricula", false],
      ),
      previstos: GABARITO_LOCACAO, faixasTotal: 3, faixasPendentes: 0,
    })).toEqual({ conferiveis: 11, pendencias: 2 });
  });

  it("⭐ campo previsto que o leitor NÃO devolveu continua contando como pendência", () => {
    // O ponto da mudança: o leitor devolveu 2 dos 8 e conferiu os 2. Antes isto
    // dava «0 de 2»; agora diz a verdade.
    expect(contarConferiveis({
      camposLidos: lidos(["aluguel_mensal", true], ["locador", true]),
      previstos: GABARITO_LOCACAO, faixasTotal: 0, faixasPendentes: 0,
    })).toEqual({ conferiveis: 8, pendencias: 6 });
  });

  it("cadeia sem leitura nenhuma mostra o gabarito inteiro por conferir", () => {
    expect(contarConferiveis({
      camposLidos: [], previstos: GABARITO_LOCACAO, faixasTotal: 0, faixasPendentes: 0,
    })).toEqual({ conferiveis: 8, pendencias: 8 });
  });

  it("campo fora do gabarito não entra na conta, nem conferido", () => {
    expect(contarConferiveis({
      camposLidos: lidos(["aluguel_mensal", true], ["campo_que_ninguem_previu", true]),
      previstos: GABARITO_LOCACAO, faixasTotal: 0, faixasPendentes: 0,
    })).toEqual({ conferiveis: 8, pendencias: 7 });
  });

  it("gabarito que encolheu depois da leitura não gera pendência negativa", () => {
    expect(contarConferiveis({
      camposLidos: lidos(["a", true], ["b", true], ["c", true]),
      previstos: new Set(["a"]), faixasTotal: 0, faixasPendentes: 0,
    })).toEqual({ conferiveis: 1, pendencias: 0 });
  });

  it("as faixas entram inteiras dos dois lados, e não passam pelo gabarito", () => {
    expect(contarConferiveis({
      camposLidos: [], previstos: new Set(["a"]), faixasTotal: 9, faixasPendentes: 5,
    })).toEqual({ conferiveis: 10, pendencias: 6 });
  });
});

describe("contarConferiveis — sem gabarito para a categoria", () => {
  it("⭐ conta o que a leitura produziu — nunca «0 conferíveis» com campos lidos", () => {
    const entrada = {
      camposLidos: lidos(["royalties", true], ["prazo", false], ["taxa", false]),
      faixasTotal: 1, faixasPendentes: 1,
    };
    expect(contarConferiveis({ ...entrada, previstos: undefined }))
      .toEqual({ conferiveis: 4, pendencias: 3 });
    // Conjunto vazio é o mesmo caso que ausente: gabarito que não existe.
    expect(contarConferiveis({ ...entrada, previstos: new Set<string>() }))
      .toEqual({ conferiveis: 4, pendencias: 3 });
  });

  it("cadeia vazia dá zero dos dois lados", () => {
    expect(contarConferiveis({
      camposLidos: [], previstos: undefined, faixasTotal: 0, faixasPendentes: 0,
    })).toEqual({ conferiveis: 0, pendencias: 0 });
  });
});
