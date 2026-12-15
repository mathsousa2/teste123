// Contrapartida pelo potencial construtivo acima do coeficiente básico (São Paulo), para os
// projetos (Jabaquara, Mercês e quem mais tiver os dados do lote). Duas regras, conforme o lote:
//
// 1. Outorga onerosa do Plano Diretor (Lei 16.050/2014, art. 117), fora de operação urbana:
//      C = (At / Ac) × V × Fs × Fp   → R$ por m² de potencial adicional;  total = C × (Ac − At × CAbás)
//    - V: Cadastro de Valor de Terreno para fins de Outorga Onerosa (Quadro 14), por face de quadra
//      (setor + quadra + codlog), atualizado todo ano. Os valores aqui vêm da aba «v» da planilha
//      oficial da SMUL (oodc-prot-v1-1-0.xlsm, baixada em 07/10/2026), data-base 01/01/2026
//      (Decreto 64.884/2025 e Portaria SMUL/G 8/2026: +7,18% sobre 2025).
//    - Fs (Quadro 5): academia é «outras atividades» → 1 (aba «fs» da mesma planilha).
//    - Fp (Quadro 6): pela macroárea e o uso; não residencial («nR») vai de 0 a 1,3. Lido no
//      GeoSampa (camada pde_fator_planejamento_nao_residencial) pelo ponto do lote.
//    - §3º: com mais de um lote, vale o maior V entre eles.
// 2. Operação Urbana Consorciada (art. 117 §4º: valem as regras da operação): o potencial adicional
//    se compra em CEPAC. Água Espraiada (Lei 13.260/2001; Decreto 53.364/2012, Anexo I):
//      Aca = At × Cproj − At × CB;  Qad = (Aca − I1 − I2) ÷ F1   → CEPACs, número inteiro
//    - F1 (art. 11 da Lei 13.260): m² de área adicional por CEPAC, por setor (Jabaquara 3, Brooklin 1,
//      Berrini 1, Marginal Pinheiros 2, Chucri Zaidan 1).
//    - I1 (remembramento) e I2 (doação de calçada) ficam em zero aqui; Qmp (mudança de uso ou de
//      parâmetros) também — academia é permitida na zona e a altura fica dentro do gabarito.
//    - Preço: o do último leilão público da operação (o CEPAC também é negociado no mercado
//      secundário, a preço livre).
//
// Tudo isto é ESTIMATIVA de estudo: a área computável real depende do projeto aprovado (o que a lei
// deixa fora do cômputo) e o valor final é o da guia emitida pela Prefeitura.

export type RegraOutorga =
  | {
      tipo: "oodc";
      /** R$/m² do Cadastro de Valor de Terreno (Quadro 14) */
      v: number;
      /** de onde veio o V: setor-quadra, logradouro e data-base */
      vFonte: string;
      fs: number;
      fp: number;
      /** macroárea / setor que deu o Fp */
      fpFonte: string;
    }
  | {
      tipo: "cepac";
      operacao: string;
      setor: string;
      /** m² de área adicional computável por CEPAC (F1) */
      f1: number;
      /** R$ por CEPAC usado na estimativa */
      preco: number;
      precoFonte: string;
    };

export type ResultadoOutorga = {
  /** potencial adicional: Ac − At × CA básico (zero quando não passa do básico) */
  excedente: number;
  /** R$ por m² adicional (outorga) ou por CEPAC */
  unitario: number;
  /** CEPACs (só na operação urbana) */
  cepacs?: number;
  total: number;
};

/** Contrapartida pelo que passa do coeficiente básico. `at`: terreno; `ac`: área computável. */
export function calcularOutorga(
  at: number,
  ac: number,
  caBasico: number,
  regra: RegraOutorga,
): ResultadoOutorga {
  const excedente = Math.max(0, ac - at * caBasico);
  if (regra.tipo === "oodc") {
    const unitario = ac > 0 ? (at / ac) * regra.v * regra.fs * regra.fp : 0;
    return { excedente, unitario, total: unitario * excedente };
  }
  // CEPAC: quatro casas nos cálculos parciais e número inteiro no resultado (Anexo I do decreto);
  // título não se compra fracionado, então arredonda para cima
  const parcial = Math.round((excedente / regra.f1) * 10000) / 10000;
  const cepacs = Math.ceil(parcial);
  return { excedente, unitario: regra.preco, cepacs, total: cepacs * regra.preco };
}

export const reais = (v: number) =>
  "R$ " + Math.round(v).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const reaisCentavos = (v: number) =>
  "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
const fator = (f: number) => f.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/** Linha curta para «Números». */
export function linhaNumeros(r: ResultadoOutorga, regra: RegraOutorga): [string, string] {
  const nome = regra.tipo === "oodc" ? "Outorga onerosa (est.)" : "CEPAC (est.)";
  return [nome, r.excedente === 0 ? "não precisa" : reais(r.total)];
}

/** Linhas para a caixa «Recuos e índices» das medidas: [rótulo, valor, detalhe]. */
export function linhasMedidas(
  at: number,
  ac: number,
  caBasico: number,
  regra: RegraOutorga,
): [string, string, string][] {
  const r = calcularOutorga(at, ac, caBasico, regra);
  if (r.excedente === 0)
    return [
      [
        regra.tipo === "oodc" ? "Outorga onerosa" : "CEPAC",
        "não precisa",
        `${m2(ac)} computáveis cabem no básico (${m2(at * caBasico)})`,
      ],
    ];
  if (regra.tipo === "oodc")
    return [
      [
        "Outorga onerosa (est.)",
        reais(r.total),
        `${m2(r.excedente)} acima do básico × ${reaisCentavos(r.unitario)}/m²`,
      ],
      [
        "· fórmula",
        "",
        `C = (At ÷ Ac) × V × Fs × Fp = (${m2(at)} ÷ ${m2(ac)}) × ${reaisCentavos(regra.v)} × ${fator(regra.fs)} × ${fator(regra.fp)} (PDE, art. 117)`,
      ],
      ["· V", reaisCentavos(regra.v) + "/m²", regra.vFonte],
      [
        "· Fs · Fp",
        `${fator(regra.fs)} · ${fator(regra.fp)}`,
        `academia = outras atividades · ${regra.fpFonte}`,
      ],
    ];
  return [
    [
      "CEPAC (est.)",
      reais(r.total),
      `${regra.operacao}, setor ${regra.setor}: o adicional se compra em CEPAC, não em outorga do PDE`,
    ],
    [
      "· quantidade",
      `${r.cepacs} CEPACs`,
      `${m2(r.excedente)} acima do básico ÷ ${fator(regra.f1)} m² por CEPAC (Decreto 53.364/2012, Anexo I)`,
    ],
    ["· preço", reaisCentavos(regra.preco), regra.precoFonte],
  ];
}
