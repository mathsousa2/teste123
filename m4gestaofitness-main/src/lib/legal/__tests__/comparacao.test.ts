import { describe, expect, it } from "vitest";
import {
  CAMPOS_COMPARADOS,
  compararCampo,
  deYm,
  mesDaData,
  prazoDoCadastro,
  resumoComparacao,
  rotuloMes,
  SEM_CONTRAPARTE,
  ym,
  type CadastroDoExtra,
} from "../comparacao";

// ACADEMIA: aluguel 38.000, início 11/11/2024, prazo 60 meses no contrato;
// cadastro em Out/2024 (start_month 9) → Set/2029 (end_month 8).
const ACADEMIA: CadastroDoExtra = {
  monthlyValue: 38000,
  startYear: 2024,
  startMonth: 9,
  endYear: 2029,
  endMonth: 8,
  faixas: 0,
};

describe("aritmética de mês 0-indexed", () => {
  it("janeiro é 0 e dezembro é 11", () => {
    expect(rotuloMes(2024, 0)).toBe("Jan/2024");
    expect(rotuloMes(2024, 11)).toBe("Dez/2024");
    expect(rotuloMes(2024, 9)).toBe("Out/2024");
  });
  it("ym/deYm são inversos", () => {
    expect(deYm(ym(2024, 9))).toEqual({ ano: 2024, mes: 9 });
  });
  it("mesDaData converte data 1-indexed em mês 0-indexed", () => {
    expect(mesDaData("2024-11-11")).toEqual({ ano: 2024, mes: 10 });
    expect(mesDaData("2025-01-05")).toEqual({ ano: 2025, mes: 0 });
  });
  it("prazo derivado conta os dois extremos", () => {
    expect(prazoDoCadastro(ACADEMIA)).toBe(60);
  });
});

describe("ACADEMIA — os três campos com contraparte", () => {
  it("aluguel confere até o centavo", () => {
    const v = compararCampo({ campo: "aluguel_mensal", valorNum: 38000, valorData: null }, ACADEMIA);
    expect(v).toMatchObject({ tipo: "confere" });
  });
  it("início diverge: cadastro Out/2024, contrato Nov/2024", () => {
    const v = compararCampo({ campo: "inicio_vigencia", valorNum: null, valorData: "2024-11-11" }, ACADEMIA);
    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "Out/2024", noContrato: "Nov/2024" });
  });
  it("prazo confere em 60", () => {
    const v = compararCampo({ campo: "prazo_meses", valorNum: 60, valorData: null }, ACADEMIA);
    expect(v).toMatchObject({ tipo: "confere", noCadastro: "60 meses" });
  });
  it("placar: 1 de 3 divergem", () => {
    const r = resumoComparacao(
      [
        { campo: "aluguel_mensal", valorNum: 38000, valorData: null },
        { campo: "inicio_vigencia", valorNum: null, valorData: "2024-11-11" },
        { campo: "prazo_meses", valorNum: 60, valorData: null },
        { campo: "locador", valorNum: null, valorData: null },
      ],
      ACADEMIA,
    );
    expect(r).toEqual({ confere: 2, diverge: 1, comparaveis: 3 });
  });
  it("centavo diferente diverge, sem tolerância", () => {
    const v = compararCampo({ campo: "aluguel_mensal", valorNum: 38000.01, valorData: null }, ACADEMIA);
    expect(v.tipo).toBe("diverge");
  });
});

describe("casos de borda", () => {
  /**
   * A lista é congelada DE PROPÓSITO: acrescentar um campo aqui é dizer «o
   * Finance não guarda isto», e essa é uma decisão que merece uma segunda
   * leitura. Quando ela crescer legitimamente, atualize a lista — e leia o
   * nome novo antes de atualizar.
   *
   * ⚠️ Este teste NÃO pega campo esquecido. Quando a categoria IPTU entrou,
   * `SEM_CONTRAPARTE` não mudou — e era esse o defeito: onze campos caíam no
   * fim de `compararCampo` e a tela afirmava uma ausência falsa. Quem pega
   * isso é o `todo campo do gabarito tem contraparte declarada`, no
   * `legalPuro.test.ts`. Os dois são necessários.
   *
   * ⭐ 05/09/2026 — ele disparou pela primeira vez, e para o lado que este
   * comentário não previa: a lista ENCOLHEU. `notificacao_numero` saiu porque
   * o cadastro do IPTU passou a guardar o NL em `meta.nl`. Tirar um nome daqui
   * é dizer «o Finance passou a guardar isto» — afirmação tão grande quanto a
   * inversa, e que merece a mesma segunda leitura. **O congelamento vale nos
   * dois sentidos.**
   */
  it("os doze campos sem contraparte", () => {
    expect([...SEM_CONTRAPARTE].sort()).toEqual([
      "area_construida",
      "area_terreno",
      "cadastro_imovel",
      "contribuinte",
      "dia_vencimento",
      "endereco_imovel",
      "imovel_endereco",
      "imovel_matricula",
      "indice_reajuste",
      "locador",
      "solicitante",
      "uso",
    ]);
    for (const campo of SEM_CONTRAPARTE) {
      expect(compararCampo({ campo, valorNum: 1, valorData: null }, ACADEMIA).tipo).toBe("sem_contraparte");
    }
  });

  // Invariante que nenhum dos dois testes cobria: um campo não pode estar nos
  // DOIS conjuntos. Se estivesse, `compararCampo` cairia no `SEM_CONTRAPARTE`
  // logo na primeira linha e a comparação escrita para ele nunca rodaria — e o
  // sintoma seria de novo uma tela dizendo «não guarda» sobre um dado guardado.
  it("nenhum campo está comparado E declarado sem contraparte", () => {
    const nos_dois = [...CAMPOS_COMPARADOS].filter((c) => SEM_CONTRAPARTE.has(c));
    expect(nos_dois).toEqual([]);
  });
  it("fim de vigência nulo é cadastro_sem_fim, não divergência", () => {
    const aberto = { ...ACADEMIA, endYear: null, endMonth: null };
    expect(compararCampo({ campo: "prazo_meses", valorNum: 60, valorData: null }, aberto).tipo).toBe(
      "cadastro_sem_fim",
    );
  });
  it("campo não encontrado é sem_valor", () => {
    expect(
      compararCampo({ campo: "aluguel_mensal", valorNum: null, valorData: null, naoEncontrado: true }, ACADEMIA).tipo,
    ).toBe("sem_valor");
  });
  it("cadeia sem cadastro ligado é sem_cadastro", () => {
    expect(compararCampo({ campo: "aluguel_mensal", valorNum: 38000, valorData: null }, null).tipo).toBe(
      "sem_cadastro",
    );
  });
  it("correção à mão continua comparada pelo valor lido, com marca", () => {
    const v = compararCampo(
      {
        campo: "aluguel_mensal",
        valorNum: 38000,
        valorData: null,
        valorTexto: "R$ 38.000,00",
        valorConfirmado: "R$ 40.000,00",
      },
      ACADEMIA,
    );
    expect(v).toMatchObject({ tipo: "confere", corrigidoAMao: true });
  });
});
