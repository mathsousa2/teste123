import { describe, expect, it } from "vitest";
import { andaresDeCimaParaBaixo, buscarTipos, doImovel, erroDaEscada, escadaNoLugar, lugaresDoImovel, nomeDaEscada, trechoDaEscada, cabeNoLugar, elevadoresNoExtremo, erroDasVagas, erroDoElevador, nomeDoElevador, nomeDoMezanino, paradasDoElevador, resumoDasVagas, tiposDoLugar, rotuloAcessivel, erroDaArea, nomeDaArea, nomeDoAndar, proximoNivel, proximoNumero, resumoDosAndares, sugereOPadrao, tiposPadrao, type AreaTipo } from "./areasUnidade";

const T = (slug: string, nome: string, ordem: number, x: Partial<AreaTipo> = {}): AreaTipo => ({ slug, nome, ordem, padrao: false, varias: false, nomeSugerido: null, prefixoNumero: null, rotuloAcessivel: null, ativo: true, soTerreo: false, temVagas: false, temCobertura: false, usos: ["academia", "outro"], ...x });
const TIPOS: AreaTipo[] = [
  T("entrada_recepcao", "Entrada / Recepção", 10, { padrao: true }),
  T("musculacao", "Musculação", 20, { padrao: true }),
  T("sala_aulas", "Sala de aulas", 40, { varias: true, nomeSugerido: "Sala fitness", prefixoNumero: "Sala" }),
  T("avaliacao_fisica", "Avaliação física", 45),
  T("copa", "Copa", 50),
  T("copa_funcionarios", "Copa para funcionários", 55, { padrao: true }),
  T("vestiario_feminino", "Vestiário feminino", 60, { rotuloAcessivel: "com banheiro acessível/PNE" }),
  T("dml", "DML (depósito de material de limpeza)", 120),
  T("deposito", "Depósito", 125, { varias: true, prefixoNumero: "Depósito" }),
  T("area_externa", "Área externa", 128, { usos: ["academia", "outro", "estacionamento"], varias: true, prefixoNumero: "Área externa", nomeSugerido: "Terraço", temCobertura: true }),
  T("elevador", "Elevador", 130, { ativo: false }),
  T("estacionamento", "Estacionamento", 140, { varias: true, prefixoNumero: "Estacionamento", temVagas: true }),
  T("estacionamento_externo", "Estacionamento externo", 145, { usos: ["academia", "outro", "estacionamento"], varias: true, prefixoNumero: "Estacionamento externo", soTerreo: true, temVagas: true, temCobertura: true }),
];

describe("andares", () => {
  it("dá nome a cada nível", () => {
    expect(nomeDoAndar({ nivel: 0, nome: null })).toBe("Térreo");
    expect(nomeDoAndar({ nivel: 1, nome: null })).toBe("1º andar");
    expect(nomeDoAndar({ nivel: -1, nome: null })).toBe("1º subsolo");
    expect(nomeDoAndar({ nivel: 2, nome: "Mezanino" })).toBe("2º andar · Mezanino");
  });
  it("resume térreo primeiro, depois os de cima, depois os subsolos", () => {
    expect(resumoDosAndares([])).toBe("Andares ainda não informados");
    expect(resumoDosAndares([0])).toBe("1 andar: Térreo");
    expect(resumoDosAndares([-1, 0])).toBe("2 andares: Térreo + 1º subsolo");
    expect(resumoDosAndares([2, -1, 0, 1])).toBe("4 andares: Térreo + 1º andar + 2º andar + 1º subsolo");
  });
  it("ordena de cima para baixo", () => {
    expect(andaresDeCimaParaBaixo([{ nivel: -1 }, { nivel: 1 }, { nivel: 0 }]).map((a) => a.nivel)).toEqual([1, 0, -1]);
  });
  it("acha o próximo nível livre e respeita os limites", () => {
    expect(proximoNivel([], "acima")).toBe(0);
    expect(proximoNivel([0, 1], "acima")).toBe(2);
    expect(proximoNivel([0, 1], "abaixo")).toBe(-1);
    expect(proximoNivel([-5], "abaixo")).toBeNull();
  });
});

describe("áreas", () => {
  it("tipo comum só uma vez por andar", () => {
    expect(erroDaArea({ tipo: "copa", nome: null }, [], TIPOS)).toBeNull();
    expect(erroDaArea({ tipo: "copa", nome: null }, [{ tipo: "copa" }], TIPOS)).toBe("Este andar já tem Copa.");
  });
  it("sala e depósito repetem: o número diferencia, nome é opcional", () => {
    expect(erroDaArea({ tipo: "sala_aulas", nome: null }, [{ tipo: "sala_aulas" }], TIPOS)).toBeNull();
    expect(erroDaArea({ tipo: "deposito", nome: null }, [{ tipo: "deposito" }], TIPOS)).toBeNull();
  });
  it("número nunca é reaproveitado", () => {
    expect(proximoNumero([])).toBe(1);
    expect(proximoNumero([1, null, 3])).toBe(4);
  });
  it("recusa tipo desconhecido", () => {
    expect(erroDaArea({ tipo: "piscina", nome: null }, [], TIPOS)).toBe("Tipo de área desconhecido.");
  });
  it("nome próprio vence o nome do tipo", () => {
    expect(nomeDaArea({ tipo: "sala_aulas", nome: "Sala de pilates", numero: 2 }, TIPOS)).toBe("Sala 2 · Sala de pilates");
    expect(nomeDaArea({ tipo: "deposito", nome: null, numero: 1 }, TIPOS)).toBe("Depósito 1");
    expect(nomeDaArea({ tipo: "copa", nome: null, numero: null }, TIPOS)).toBe("Copa");
  });
  it("padrão na ordem do catálogo", () => {
    expect(tiposPadrao(TIPOS).map((t) => t.slug)).toEqual(["entrada_recepcao", "musculacao", "copa_funcionarios"]);
  });
  it("busca sem acento e por pedaço", () => {
    expect(buscarTipos(TIPOS, "avaliacao").map((t) => t.slug)).toEqual(["avaliacao_fisica"]);
    expect(buscarTipos(TIPOS, "limpeza").map((t) => t.slug)).toEqual(["dml"]);
    expect(buscarTipos(TIPOS, "COPA").map((t) => t.slug)).toEqual(["copa", "copa_funcionarios"]);
    expect(buscarTipos(TIPOS, "").length).toBe(TIPOS.length);
  });
  it("sugere o padrão só com um andar e vazio", () => {
    const t = { id: "a", nivel: 0, nome: null, imovelId: null };
    expect(sugereOPadrao([t], [])).toBe(true);
    expect(sugereOPadrao([t], [{ andarId: "a" }])).toBe(false);
    expect(sugereOPadrao([t, { id: "b", nivel: -1, nome: null, imovelId: null }], [])).toBe(false);
  });
  it("acessível/PNE só onde o tipo aceita, com o rótulo do tipo", () => {
    expect(rotuloAcessivel({ tipo: "vestiario_feminino", acessivel: true }, TIPOS)).toBe("com banheiro acessível/PNE");
    expect(rotuloAcessivel({ tipo: "vestiario_feminino", acessivel: false }, TIPOS)).toBeNull();
    expect(rotuloAcessivel({ tipo: "copa", acessivel: true }, TIPOS)).toBeNull();
  });
});

describe("0228: lugar, vagas, mezanino e elevador", () => {
  const V = (x: Partial<Record<"carro" | "pne" | "idoso" | "moto" | "bicicleta", number | null>> = {}) => ({ carro: null, pne: null, idoso: null, moto: null, bicicleta: null, ...x });
  it("estacionamento externo só no Térreo e fora de mezanino; elevador sai da lista", () => {
    const ext = TIPOS.find((t) => t.slug === "estacionamento_externo")!;
    expect(cabeNoLugar(ext, { nivel: 0, noMezanino: false })).toBe(true);
    expect(cabeNoLugar(ext, { nivel: -1, noMezanino: false })).toBe(false);
    expect(cabeNoLugar(ext, { nivel: 0, noMezanino: true })).toBe(false);
    const sub = tiposDoLugar(TIPOS, { nivel: -1, noMezanino: false }).map((t) => t.slug);
    expect(sub).toContain("estacionamento");
    expect(sub).not.toContain("estacionamento_externo");
    expect(sub).not.toContain("elevador");
    expect(erroDaArea({ tipo: "estacionamento_externo", nome: null }, [], TIPOS, { nivel: 1, noMezanino: false })).toMatch(/só entra no Térreo/);
    expect(erroDaArea({ tipo: "copa", nome: null }, [{ tipo: "copa" }], TIPOS, { nivel: 0, noMezanino: true })).toBe("Este mezanino já tem Copa.");
  });
  it("busca acha a área externa por «terraço»", () => {
    expect(buscarTipos(TIPOS, "terraco").map((t) => t.slug)).toEqual(["area_externa"]);
  });
  it("vagas: PNE e idoso são «das quais»", () => {
    expect(erroDasVagas(V({ carro: 28, pne: 1, idoso: 1 }))).toBeNull();
    expect(erroDasVagas(V({ carro: 1, pne: 1, idoso: 1 }))).toMatch(/passa do total/);
    expect(erroDasVagas(V({ pne: 1 }))).toMatch(/total de carros antes/);
    expect(erroDasVagas(V({ carro: -1 }))).toMatch(/inválido/);
    expect(resumoDasVagas(V({ carro: 28, pne: 1, idoso: 1, moto: 0 }))).toBe("28 vagas de carro · 1 PNE · 1 idoso · 0 motos");
    expect(resumoDasVagas(V())).toBe("");
  });
  it("nomes de mezanino e elevador", () => {
    expect(nomeDoMezanino({ numero: 1, nome: "Lutas" })).toBe("Mezanino 1 · Lutas");
    expect(nomeDoMezanino({ numero: 2, nome: null })).toBe("Mezanino 2");
    expect(nomeDoElevador({ tipo: "elevador", numero: 1, nome: "Social" })).toBe("Elevador 1 · Social");
    expect(nomeDoElevador({ tipo: "plataforma", numero: 2, nome: null })).toBe("Plataforma 2");
  });
  it("paradas, trecho e o andar que não pode sair", () => {
    const e = { id: "e", tipo: "elevador" as const, numero: 1, lado: "interno" as const, nivelDe: -1, nivelAte: 2, semParada: [1], nome: null, imovelId: null };
    expect(paradasDoElevador(e, [2, 1, 0, -1, -2])).toEqual([2, 0, -1]);
    expect(erroDoElevador({ nivelDe: 0, nivelAte: 0 }, [0, 1])).toMatch(/acima do/);
    expect(erroDoElevador({ nivelDe: 0, nivelAte: 3 }, [0, 1])).toMatch(/já existem/);
    expect(erroDoElevador({ nivelDe: -1, nivelAte: 1 }, [-1, 0, 1])).toBeNull();
    expect(elevadoresNoExtremo(2, [e]).length).toBe(1);
    expect(elevadoresNoExtremo(0, [e]).length).toBe(0);
  });
});

describe("0229: áreas por imóvel", () => {
  it("o imóvel de estacionamento só oferece os tipos dele", () => {
    const est = tiposDoLugar(TIPOS, { nivel: 0, noMezanino: false, uso: "estacionamento" }).map((t) => t.slug);
    expect(est).toEqual(["area_externa", "estacionamento_externo"]);
    expect(erroDaArea({ tipo: "musculacao", nome: null }, [], TIPOS, { nivel: 0, noMezanino: false, uso: "estacionamento" })).toBe("Musculação não entra neste tipo de imóvel.");
    expect(tiposDoLugar(TIPOS, { nivel: 0, noMezanino: false, uso: "academia" }).length).toBe(TIPOS.filter((t) => t.ativo).length);
  });
  it("separa andares, áreas, mezaninos e elevadores do imóvel", () => {
    const d = {
      tipos: TIPOS,
      imoveis: [],
      andares: [{ id: "a1", nivel: 0, nome: null, imovelId: "i1" }, { id: "a2", nivel: 0, nome: null, imovelId: "i2" }],
      areas: [{ id: "x", andarId: "a2", mezaninoId: null, tipo: "copa", nome: null, numero: null, acessivel: false, cobertura: null, vagas: { carro: null, pne: null, idoso: null, moto: null, bicicleta: null } }],
      mezaninos: [{ id: "m", andarId: "a1", numero: 1, nome: null, sobre: [] }],
      escadas: [],
      elevadores: [{ id: "e", tipo: "elevador" as const, numero: 1, lado: "interno" as const, nivelDe: 0, nivelAte: 1, semParada: [], nome: null, imovelId: "i2" }],
    };
    const v = doImovel(d, "i1");
    expect(v.andares.map((a) => a.id)).toEqual(["a1"]);
    expect(v.areas).toEqual([]);
    expect(v.mezaninos.length).toBe(1);
    expect(v.elevadores).toEqual([]);
    expect(doImovel(d, "i2").areas.length).toBe(1);
  });
});

describe("0230: escadas", () => {
  const d = {
    andares: [
      { id: "t", nivel: 0, nome: null, imovelId: null },
      { id: "s1", nivel: -1, nome: null, imovelId: null },
      { id: "s2", nivel: -2, nome: null, imovelId: null },
    ],
    mezaninos: [{ id: "m1", andarId: "t", numero: 1, nome: null, sobre: [] }],
  };
  const L = lugaresDoImovel(d);
  it("lista andares e mezaninos de cima para baixo", () => {
    expect(L.map((l) => l.nome)).toEqual(["Mezanino 1 (Térreo)", "Térreo", "1º subsolo", "2º subsolo"]);
  });
  it("liga térreo ao mezanino, ou térreo a subsolo, e diz onde passa", () => {
    const tm = { de: { andarId: "t", mezaninoId: null }, ate: { andarId: "t", mezaninoId: "m1" } };
    expect(erroDaEscada(tm, L)).toBeNull();
    expect(trechoDaEscada(tm, L)).toBe("Térreo ↔ Mezanino 1 (Térreo)");
    const ts = { de: { andarId: "t", mezaninoId: null }, ate: { andarId: "s2", mezaninoId: null } };
    expect(escadaNoLugar(ts, L, "a:s1")).toBe("passa");
    expect(escadaNoLugar(ts, L, "a:t")).toBe("chega");
    expect(escadaNoLugar(ts, L, "m:m1")).toBeNull();
    expect(erroDaEscada({ de: ts.de, ate: ts.de }, L)).toBe("A escada liga dois lugares diferentes.");
    expect(erroDaEscada({ de: ts.de, ate: { andarId: "x", mezaninoId: null } }, L)).toBe("Escolha lugares que já existem neste imóvel.");
    expect(nomeDaEscada({ numero: 2, nome: "Central" })).toBe("Escada 2 · Central");
  });
});
