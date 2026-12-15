// Cobertura do MOTOR: `resumoQuitacao` e a regra do título retido (capitalização).
// A tela não aparece aqui — quem apresenta é testado em `telaQuitacao.test.tsx`.
import { describe, it, expect } from "vitest";
import {
  resumoQuitacao,
  capitalizacaoTR,
  notaCapitalizacaoTR,
  TR_MENSAL_PREMISSA,
  simularAmortizacao,
  type SimContrato,
  type SimParcela,
} from "../amortizacaoSim";
import { baseSim as base, comSim as com } from "./fixtures/quitacao";

describe("resumoQuitacao só lê o que o motor devolveu", () => {
  const r = resumoQuitacao({ base, com, aporteMensal: 80_000 });

  it("meses e rótulos vêm dos dois cenários", () => {
    expect(r.fimLabel).toBe("Julho de 2028");
    expect(r.fimSemLabel).toBe("Maio de 2030");
    expect(r.mesesAntes).toBe(22);
    expect(r.mesesAteFim).toBe(24);
    expect(r.contratosAbertos).toBe(3);
  });

  it("os números são diferença de desembolso, não conta nova", () => {
    expect(r.desembolsoSemAporte).toBe(6_303_989.55);
    expect(r.desembolsoComAporte).toBe(5_630_041.75);
    expect(r.jurosEvitados).toBeCloseTo(673_947.8, 2);
    expect(r.aporteTotal).toBe(80_000 * 24);
    expect(r.retornoSobreAporte).toBeCloseTo(673_947.8 / 1_920_000, 6);
  });

  it("a escada segue a ordem de quitação e acumula as parcelas", () => {
    expect(
      r.escada.map((d) => [d.label, d.mesLabel, d.parcelaLiberada, d.acumuladoLiberado]),
    ).toEqual([
      ["CDC Life Fitness", "Janeiro de 2027", 4_100.5, 4_100.5],
      ["CDC X4", "Setembro de 2027", 6_200.25, 10_300.75],
      ["FGI 2 Milhoes", "Julho de 2028", 55_000, 65_300.75],
    ]);
    expect(r.escada.at(-1)!.ultimo).toBe(true);
  });

  it("sem contratos informados, nenhuma linha de capitalização é inventada", () => {
    expect(r.capitalizacaoNaoCorrigida).toBeNull();
    expect(r.economiaLiquida).toBeNull();
    expect(r.notaCapitalizacao).toBeNull();
  });
});

/* ------------------------------------------------------------------ *
 * A regra do título retido:
 *  - resgate antecipado → valor de FACE, sem correção;
 *  - fim do prazo original → corrigido pela TR.
 * ------------------------------------------------------------------ */
const contratos: SimContrato[] = [
  {
    id: "fgi",
    label: "FGI Teste",
    titular: "T",
    taxa_am: 1.42,
    saldo_devedor_em: "2026-08-05",
    capitalizacao: 300_000,
    // TRÊS MESES DIFERENTES: contratação ago/2025, mês base ago/2026,
    // quitação set/2026. Sem isso o teste não distingue "correção desde a
    // contratação" de "correção a partir de hoje".
    inicio: "2025-08-10",
  },
];
const parcelas: SimParcela[] = Array.from({ length: 12 }, (_, i) => ({
  financiamento_id: "fgi",
  nro: i + 1,
  vencimento: `${2026 + Math.floor((8 + i) / 12)}-${String(((8 + i) % 12) + 1).padStart(2, "0")}-17`,
  valor_parcela: 20_000,
  saldo_atual: 19_000,
}));

const rodar = (valorMensal: number) =>
  simularAmortizacao({
    contratos,
    parcelas: parcelas.map((p) => ({ ...p })),
    baseYear: 2026,
    baseMonth: 7,
    valorMensal,
    ordem: "mais_distante",
    reinvestir: false,
  });

describe("capitalização e TR", () => {
  const semA = rodar(0);
  const comA = rodar(120_000);
  const tr = capitalizacaoTR({
    com: comA,
    sem: semA,
    contratos,
    parcelas,
    baseYear: 2026,
    baseMonth: 7,
  })!;

  it("a TR é premissa nomeada, não número solto", () => {
    expect(TR_MENSAL_PREMISSA).toBeCloseTo(0.0017, 6);
  });

  // O título rende TR desde a CONTRATAÇÃO. Resgatar antes devolve o face seco,
  // então o que se perde é a correção da VIDA INTEIRA do título — não só a do
  // trecho que ainda falta a partir do mês base.
  it("a correção perdida corre da CONTRATAÇÃO até o VENCIMENTO ORIGINAL", () => {
    const item = tr.itens[0]!;
    expect(item.face).toBe(300_000);
    expect(item.mesesAteVencimento).toBe(12); // agosto/2026 → agosto/2027
    expect(item.mesesCorrecao).toBe(24); // agosto/2025 → agosto/2027
    expect(item.mesesAntes).toBeGreaterThan(0);
    expect(item.correcaoPerdida).toBeCloseTo(
      300_000 * (Math.pow(1 + TR_MENSAL_PREMISSA, 24) - 1),
      6,
    );
    // e NUNCA a fórmula antiga, contada só a partir do mês base
    expect(item.correcaoPerdida).not.toBeCloseTo(
      300_000 * (Math.pow(1 + TR_MENSAL_PREMISSA, 12) - 1),
      2,
    );
    expect(tr.correcaoPerdida).toBeCloseTo(item.correcaoPerdida, 6);
  });

  it("sem data de contratação, a correção cai para o mês base", () => {
    const semData = capitalizacaoTR({
      com: comA,
      sem: semA,
      contratos: [{ ...contratos[0]!, inicio: null }],
      parcelas,
      baseYear: 2026,
      baseMonth: 7,
    })!;
    expect(semData.itens[0]!.mesesCorrecao).toBe(12);
  });

  it("em valor presente, receber antes vale mais que a correção projetada", () => {
    expect(tr.vantagemVPNoMesBase).toBeGreaterThan(0);
  });

  // TRAVA DA BASE: quitação (setembro/2026) e mês base (agosto/2026) são meses
  // DIFERENTES. Os dois valores presentes são trazidos ao MÊS BASE. Se alguém
  // trocar a base para o mês da quitação, os números abaixo mudam e o teste cai.
  it("os valores presentes estão na base do MÊS BASE, não na do mês de quitação", () => {
    const item = tr.itens[0]!;
    const d = item.taxaDesconto;

    expect(tr.baseYear).toBe(2026);
    expect(tr.baseMonth).toBe(7);
    expect(tr.baseLabel).toBe("Agosto de 2026");
    // quitação em setembro/2026: um mês depois da base
    expect([item.comYear, item.comMonth]).toEqual([2026, 8]);

    // face descontado 1 mês (quitação → base), não zero mês
    expect(item.vpAntecipado).toBeCloseTo(300_000 / (1 + d), 6);
    expect(item.vpAntecipado).toBeCloseTo(295_799.65, 2);
    // corrigido descontado 12 meses (vencimento original → base)
    expect(item.vpNoVencimento).toBeCloseTo(
      (300_000 + item.correcaoPerdida) / Math.pow(1 + d, 12),
      6,
    );
    expect(item.vpNoVencimento).toBeCloseTo(263_840.92, 2);
    expect(tr.vantagemVPNoMesBase).toBeCloseTo(31_958.73, 2);

    // a mesma rodada em outra base dá outro número — a base faz parte da conta
    const outraBase = capitalizacaoTR({
      com: comA,
      sem: semA,
      contratos,
      parcelas,
      baseYear: 2026,
      baseMonth: 8,
    })!;
    expect(outraBase.baseLabel).toBe("Setembro de 2026");
    expect(outraBase.vantagemVPNoMesBase).not.toBeCloseTo(tr.vantagemVPNoMesBase, 2);
  });

  it("a nota diz a data da base por extenso", () => {
    const nota = notaCapitalizacaoTR(tr);
    expect(nota.replace(/\u00a0/g, " ")).toContain(
      "Em valor presente de agosto de 2026, quitar ainda sai R$ 31.958,73 na frente",
    );
  });

  // Extenso ao lado de algarismo na mesma frase ("quatorze e 22 meses") é o
  // defeito que não pode voltar: meses SEMPRE em algarismo.
  it("os meses da nota saem em algarismo, nunca por extenso", () => {
    const nota = notaCapitalizacaoTR(tr);
    expect(nota).toMatch(/\d+ meses antes/);
    for (const p of ["quatorze", "doze", "vinte e dois", "dezessete"]) {
      expect(nota.toLowerCase()).not.toContain(p);
    }
  });

  it("no resumo vira linha negativa e economia líquida", () => {
    const r = resumoQuitacao({
      base: semA,
      com: comA,
      aporteMensal: 120_000,
      contratos,
      parcelas,
      baseYear: 2026,
      baseMonth: 7,
    });
    expect(r.capitalizacaoNaoCorrigida).toBeCloseTo(-tr.correcaoPerdida, 6);
    expect(r.economiaLiquida).toBeCloseTo(r.jurosEvitados - tr.correcaoPerdida, 6);
    expect(r.vantagemVPNoMesBase).toBeCloseTo(tr.vantagemVPNoMesBase, 6);
    expect(r.notaCapitalizacao).toContain("Nominalmente");
    expect(r.notaCapitalizacao).toContain("Em valor presente de agosto de 2026");
    // O retorno fala do MESMO número que está em destaque: economia líquida.
    expect(r.retornoSobreAporte).toBeCloseTo(r.economiaLiquida! / r.aporteTotal, 10);
    expect(r.retornoSobreAporte).not.toBeCloseTo(r.jurosEvitados / r.aporteTotal, 6);
  });

  it("sem título retido não existe linha nenhuma", () => {
    const semCap: SimContrato[] = [{ ...contratos[0]!, capitalizacao: 0 }];
    const s = simularAmortizacao({
      contratos: semCap,
      parcelas: parcelas.map((p) => ({ ...p })),
      baseYear: 2026,
      baseMonth: 7,
      valorMensal: 0,
      ordem: "mais_distante",
      reinvestir: false,
    });
    const c = simularAmortizacao({
      contratos: semCap,
      parcelas: parcelas.map((p) => ({ ...p })),
      baseYear: 2026,
      baseMonth: 7,
      valorMensal: 120_000,
      ordem: "mais_distante",
      reinvestir: false,
    });
    expect(
      capitalizacaoTR({
        com: c,
        sem: s,
        contratos: semCap,
        parcelas,
        baseYear: 2026,
        baseMonth: 7,
      }),
    ).toBeNull();
  });
});
