import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  camposDa,
  caminhoDoEndereco,
  dentroDa,
  filhasDa,
  lerEnderecoDoInventario,
  compararContagem,
  controleDa,
  enderecoDaPeca,
  qrDaPeca,
  erroDasQuantidades,
  grupoDa,
  proximoNumeroDePeca,
  totalDe,
  trilhaDa,
  valorDoCampo,
  type Categoria,
} from "./inventario";

const c = (slug: string, nome: string, pai: string | null, controle: Categoria["controle"] = null, campos: Categoria["campos"] = []): Categoria => ({ slug, nome, pai, controle, ordem: 0, campos });
const CATS: Categoria[] = [
  c("equipamentos", "Equipamentos", null),
  c("treino", "Treino", "equipamentos"),
  c("treino/musculacao", "Musculação", "treino"),
  c("treino/musculacao/maquinas", "Máquinas", "treino/musculacao", "peca"),
  c("treino/musculacao/peso-livre", "Peso livre", "treino/musculacao", "quantidade"),
  c("climatizacao", "Climatização", "equipamentos", "peca", [
    { chave: "btus", rotulo: "Capacidade", tipo: "numero", unidade: "BTU/h", nivel: "modelo" },
    { chave: "pmoc", rotulo: "No PMOC", tipo: "sim_nao", nivel: "peca" },
  ]),
  c("predial", "Predial", null, "peca"),
  c("moveis", "Móveis", null, "quantidade"),
];

describe("inventário: categorias", () => {
  it("trilha da raiz até a categoria", () => {
    expect(trilhaDa("treino/musculacao/maquinas", CATS)).toBe("Equipamentos › Treino › Musculação › Máquinas");
  });
  it("controle é da categoria e herda do pai", () => {
    expect(controleDa("treino/musculacao/maquinas", CATS)).toBe("peca");
    expect(controleDa("treino/musculacao/peso-livre", CATS)).toBe("quantidade");
    expect(controleDa("treino", CATS)).toBeNull();
    expect(controleDa("moveis", CATS)).toBe("quantidade");
  });
  it("grupo é a raiz", () => {
    expect(grupoDa("treino/musculacao/maquinas", CATS)).toBe("equipamentos");
    expect(grupoDa("predial", CATS)).toBe("predial");
    expect(grupoDa(null, CATS)).toBeNull();
  });
  it("campos por nível", () => {
    expect(camposDa("climatizacao", CATS, "modelo").map((x) => x.chave)).toEqual(["btus"]);
    expect(camposDa("climatizacao", CATS, "peca").map((x) => x.chave)).toEqual(["pmoc"]);
  });
});

describe("inventário: peça", () => {
  it("endereço do QR segue a árvore decidida", () => {
    expect(enderecoDaPeca({ rede: "gavioes", unidade: "riodaspedras", categoria: "treino/musculacao/maquinas", numero: 30 }, CATS)).toBe(
      "/gavioes/riodaspedras/inventario/equipamentos/treino/musculacao/maquinas/30",
    );
    expect(enderecoDaPeca({ rede: "gavioes", unidade: "riodaspedras", categoria: "predial", numero: 3 }, CATS)).toBe("/gavioes/riodaspedras/inventario/predial/3");
    // a M4 é empresa, não unidade
    expect(enderecoDaPeca({ rede: "m4", unidade: null, categoria: "climatizacao", numero: 1 }, CATS)).toBe("/m4/inventario/equipamentos/climatizacao/1");
  });
  it("número novo nunca reaproveita", () => {
    expect(proximoNumeroDePeca([1, 2, 180, null])).toBe(181);
    expect(proximoNumeroDePeca([])).toBe(1);
  });
});

describe("inventário: quantidade e contagem", () => {
  it("total e validação", () => {
    expect(totalDe({ "10 kg": 4, "12 kg": 2 })).toBe(6);
    expect(erroDasQuantidades({ "": 3 })).toBeNull();
    expect(erroDasQuantidades({ a: -1 })).toMatch(/inválida/);
    expect(erroDasQuantidades({ a: 1.5 })).toMatch(/inválida/);
  });
  it("contagem que não bate lista a diferença, sem baixa", () => {
    const r = compararContagem({ "10 kg": 4, "12 kg": 2 }, { "10 kg": 3, "12 kg": 2 });
    expect(r.bate).toBe(false);
    expect(r.diferencas).toEqual([{ variacao: "10 kg", antes: 4, agora: 3 }]);
    expect(compararContagem({ "": 10 }, { "": 10 }).bate).toBe(true);
    expect(compararContagem({}, { novo: 1 }).diferencas).toEqual([{ variacao: "novo", antes: 0, agora: 1 }]);
  });
  it("valor do campo do tipo", () => {
    const n = { chave: "btus", rotulo: "", tipo: "numero" as const, nivel: "modelo" as const };
    expect(valorDoCampo(n, "60.000")).toBe(60000);
    expect(valorDoCampo({ ...n, tipo: "sim_nao" }, "nao")).toBe(false);
    expect(valorDoCampo({ ...n, tipo: "data" }, "2027-01-31")).toBe("2027-01-31");
    expect(valorDoCampo(n, "")).toBeNull();
  });
});

describe("inventário: migrações", () => {
  it("o dono é empresa ou unidade (a M4 não é unidade)", () => {
    const sql = readFileSync("drizzle/migrations/0237_m4_inventario_dono_compra_e_conjuntos.sql", "utf8");
    expect(sql).toContain("care_machines_tem_dono");
    expect(sql).toMatch(/unidade_id uuid references public\.m4_unidades\(id\),\s+-- null = inventário da própria empresa/);
  });
  it("tabelas novas têm RLS", () => {
    for (const f of ["0236_m4_catalogo_marcas_e_itens", "0237_m4_inventario_dono_compra_e_conjuntos"]) {
      const sql = readFileSync(`drizzle/migrations/${f}.sql`, "utf8");
      const criadas = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]);
      for (const t of criadas) expect(sql).toContain(`alter table public.${t} enable row level security`);
    }
  });
});

describe("endereço do inventário (12/12)", () => {
  it("desce a árvore e lê o número da peça no fim", () => {
    expect(lerEnderecoDoInventario(["equipamentos", "treino", "musculacao", "maquinas", "30"], CATS)).toEqual({ categoria: "treino/musculacao/maquinas", numero: 30 });
    expect(lerEnderecoDoInventario(["equipamentos", "treino"], CATS)).toEqual({ categoria: "treino", numero: null });
    expect(lerEnderecoDoInventario([], CATS)).toEqual({ categoria: null, numero: null });
    expect(lerEnderecoDoInventario(["predial", "3"], CATS)).toEqual({ categoria: "predial", numero: 3 });
  });
  it("pedaço fora da árvore ou fora de ordem é endereço que não existe", () => {
    expect(lerEnderecoDoInventario(["treino"], CATS)).toBeNull();
    expect(lerEnderecoDoInventario(["equipamentos", "musculacao"], CATS)).toBeNull();
    // número sozinho (vem do QR /i/, 13/12): peça sem categoria — a página acha pelo número
    expect(lerEnderecoDoInventario(["7"], CATS)).toEqual({ categoria: null, numero: 7 });
  });
  it("forma curta do QR: só a categoria-folha e o número (D-24)", () => {
    expect(lerEnderecoDoInventario(["maquinas", "30"], CATS)).toEqual({ categoria: "treino/musculacao/maquinas", numero: 30 });
    expect(lerEnderecoDoInventario(["climatizacao"], CATS)).toEqual({ categoria: "climatizacao", numero: null });
    expect(lerEnderecoDoInventario(["musculacao", "3"], CATS)).toBeNull(); // categoria com filhas não vale na forma curta
    // raiz continua pelo caminho normal; folha inexistente não existe
    expect(lerEnderecoDoInventario(["predial", "3"], CATS)).toEqual({ categoria: "predial", numero: 3 });
    expect(lerEnderecoDoInventario(["nada", "3"], CATS)).toBeNull();
    expect(qrDaPeca({ rede: "gavioes", unidade: "riodaspedras", categoria: "treino/musculacao/maquinas", numero: 30 })).toBe(
      "/gavioes/riodaspedras/inventario/maquinas/30",
    );
    expect(qrDaPeca({ rede: "m4", unidade: null, categoria: "climatizacao", numero: 1 })).toBe("/m4/inventario/climatizacao/1");
    // o QR curto volta para a mesma peça
    const lido = lerEnderecoDoInventario(["maquinas", "30"], CATS);
    expect(lido?.categoria).toBe("treino/musculacao/maquinas");
  });
  it("o caminho volta igual ao que o QR usa", () => {
    expect(caminhoDoEndereco("treino/musculacao/maquinas", CATS)).toBe("equipamentos/treino/musculacao/maquinas");
    expect(filhasDa(null, CATS).map((c) => c.slug)).toEqual(["equipamentos", "moveis", "predial"]);
    expect(dentroDa("treino/musculacao/maquinas", "treino", CATS)).toBe(true);
    expect(dentroDa("climatizacao", "treino", CATS)).toBe(false);
    expect(dentroDa(null, null, CATS)).toBe(true);
  });
});
