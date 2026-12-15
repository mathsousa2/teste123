import { describe, expect, it } from "vitest";
import {
  caixaDa, conferirMes, pontasDoMes, primeiroDia, primeiroDiaDoMesSeguinte, resolverPonta,
  type AnotacaoDeSaldo, type LeituraDeSaldo,
} from "../pontasDoMes";

const leitura = (data: string, disponivel: number, aplicado = 0, bloqueado: number | null = 0): LeituraDeSaldo =>
  ({ data, disponivel, aplicado, bloqueado });

describe("caixaDa", () => {
  it("soma os três bolsos", () => {
    expect(caixaDa(leitura("2026-09-09", 99484.0, 3701.31, 0))).toBeCloseTo(103185.31, 2);
  });

  // 🔴 O caso que o §3 do CLAUDE.md persegue: null é «não sei», não é zero.
  it("IGNORA campo nulo em vez de somar zero", () => {
    expect(caixaDa({ data: "d", disponivel: 100, bloqueado: null, aplicado: null })).toBe(100);
  });

  it("uma leitura toda nula dá zero, e isso é diferente de não ter leitura", () => {
    expect(caixaDa({ data: "d", disponivel: null, bloqueado: null, aplicado: null })).toBe(0);
  });
});

describe("a regra de data", () => {
  it("a abertura do mês é o dia 1 dele", () => {
    expect(primeiroDia(2026, 8)).toBe("2026-08-01");
  });

  it("o fechamento do mês é o dia 1 do mês SEGUINTE", () => {
    expect(primeiroDiaDoMesSeguinte(2026, 8)).toBe("2026-09-01");
  });

  // ⚠️ A virada do ano é onde uma aritmética ingênua produz o mês 13.
  it("dezembro vira 1º de janeiro do ano seguinte", () => {
    expect(primeiroDiaDoMesSeguinte(2026, 12)).toBe("2027-01-01");
  });

  it("um dígito no mês vira dois", () => {
    expect(primeiroDia(2026, 1)).toBe("2026-01-01");
    expect(primeiroDiaDoMesSeguinte(2026, 9)).toBe("2026-10-01");
  });
});

describe("resolverPonta — três estados, nunca dois", () => {
  const lidas = [leitura("2026-10-01", 50000, 1000)];
  const anotadas: AnotacaoDeSaldo[] = [
    { data: "2026-09-01", valor: 107702.98, fonte: "financeiro" },
  ];

  it("o banco vence quando existe", () => {
    const p = resolverPonta("2026-10-01", lidas, anotadas);
    expect(p.estado).toBe("medido");
    expect(p.estado === "medido" && p.valor).toBe(51000);
  });

  it("cai para a anotação quando o banco não tem aquele dia", () => {
    const p = resolverPonta("2026-09-01", lidas, anotadas);
    expect(p.estado).toBe("anotado");
    expect(p.estado === "anotado" && p.fonte).toBe("financeiro");
  });

  // 🔴 O núcleo do §3: sem dado, o estado é «não sei» — nunca zero.
  it("sem banco e sem anotação devolve «não sei», e NÃO zero", () => {
    expect(resolverPonta("2026-01-01", lidas, anotadas)).toEqual({ estado: "nao-sei" });
  });
});

describe("pontasDoMes", () => {
  // ⭐ O caso real de setembro/2026: o coletor começou em 09/09, então 01/09
  //    nunca foi lido e só a anotação do financeiro existe; o fechamento vem
  //    do banco, na leitura de 01/10.
  it("setembro/2026: abertura anotada, fechamento medido", () => {
    const p = pontasDoMes(2026, 9, [leitura("2026-10-01", 90000, 2000)], [
      { data: "2026-09-01", valor: 107702.98, fonte: "financeiro" },
    ]);
    expect(p.abertura.estado).toBe("anotado");
    expect(p.fechamento.estado).toBe("medido");
  });

  it("agosto/2026 sem leitura nenhuma: as duas pontas são anotação", () => {
    const p = pontasDoMes(2026, 8, [], [
      { data: "2026-08-01", valor: 125159.26, fonte: "Gustavo" },
      { data: "2026-09-01", valor: 107702.98, fonte: "financeiro" },
    ]);
    expect(p.abertura.estado).toBe("anotado");
    expect(p.fechamento.estado).toBe("anotado");
  });
});

describe("conferirMes", () => {
  const agosto = pontasDoMes(2026, 8, [], [
    { data: "2026-08-01", valor: 125159.26, fonte: "Gustavo" },
    { data: "2026-09-01", valor: 107702.98, fonte: "financeiro" },
  ]);

  // ⭐ O caso medido em 09/09/2026, com as 384 linhas reais de agosto.
  it("agosto de Rio das Pedras fecha com R$ 8,06", () => {
    const v = conferirMes(agosto, -17464.34);
    expect(v.tipo).toBe("fecha");
    expect(v.tipo === "fecha" && v.diferenca).toBeCloseTo(-8.06, 2);
  });

  it("uma diferença acima da tolerância NÃO fecha", () => {
    const v = conferirMes(agosto, -17464.34 - 5000);
    expect(v.tipo).toBe("nao-fecha");
  });

  // 🔴 «Não dá para conferir» NÃO é «não fecha».
  it("faltando o fechamento, o veredicto é incompleto — nunca «não fecha»", () => {
    const p = pontasDoMes(2026, 8, [], [{ data: "2026-08-01", valor: 125159.26, fonte: "G" }]);
    const v = conferirMes(p, -17464.34);
    expect(v.tipo).toBe("incompleto");
    expect(v.tipo === "incompleto" && v.falta).toBe("fechamento");
  });

  it("faltando a abertura, diz que falta a abertura", () => {
    const p = pontasDoMes(2026, 8, [], [{ data: "2026-09-01", valor: 107702.98, fonte: "f" }]);
    expect(conferirMes(p, 0)).toEqual({ tipo: "incompleto", falta: "abertura" });
  });

  // ⭐ A régua de 13/12/2026: as duas pontas do banco → fecha no centavo; uma anotada → até R$ 50.
  it("com as duas pontas lidas do banco, R$ 8,06 de diferença NÃO fecha (régua de R$ 0,01)", () => {
    const medidas = {
      abertura: { estado: "medido" as const, valor: 125159.26, data: "2026-08-01" },
      fechamento: { estado: "medido" as const, valor: 107702.98, data: "2026-09-01" },
    };
    expect(conferirMes(medidas, -17464.34).tipo).toBe("nao-fecha");
    expect(conferirMes(medidas, -17456.28).tipo).toBe("fecha");
  });

  it("com uma ponta anotada, a folga continua R$ 50", () => {
    const mista = {
      abertura: { estado: "medido" as const, valor: 125159.26, data: "2026-08-01" },
      fechamento: { estado: "anotado" as const, valor: 107702.98, data: "2026-09-01", fonte: "financeiro" },
    };
    expect(conferirMes(mista, -17464.34).tipo).toBe("fecha");
  });

  it("sem ponta nenhuma, diz que faltam as duas", () => {
    expect(conferirMes(pontasDoMes(2026, 8, []), 0)).toEqual({ tipo: "incompleto", falta: "as duas" });
  });

  // ⚠️ Um mês sem movimento e com as pontas iguais fecha em zero — e isso
  //    tem de ser «fecha», não «incompleto».
  it("mês parado com pontas iguais fecha em zero", () => {
    const p = pontasDoMes(2026, 8, [leitura("2026-08-01", 10), leitura("2026-09-01", 10)]);
    const v = conferirMes(p, 0);
    expect(v.tipo).toBe("fecha");
    expect(v.tipo === "fecha" && v.diferenca).toBe(0);
  });

  it("com as duas pontas medidas dá para apertar a tolerância para zero", () => {
    const p = pontasDoMes(2026, 8, [leitura("2026-08-01", 100), leitura("2026-09-01", 90)]);
    expect(conferirMes(p, -9, 0).tipo).toBe("nao-fecha");
    expect(conferirMes(p, -10, 0).tipo).toBe("fecha");
  });
});
