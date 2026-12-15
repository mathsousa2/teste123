import { describe, expect, it } from "vitest";
import { agruparPecas, areaTemPne, erroDoEspaco, espacoNovo, faixaDePortas, pecasDoEspaco, proximoNumeroDoEspaco, tiposDaArea, type Espaco, type EspacoTipo } from "./espacos";

const L = "predial/loucas-e-metais";
const banho: EspacoTipo = {
  slug: "banho", nome: "Cabine de banho (box)", prefixo: "Cabine de banho", forma: "kit", aceitaPne: true,
  kit: [{ item: "Registro", categoria: L }, { item: "Ralo", categoria: L }], kitPne: [{ item: "Banco articulado", categoria: "predial" }],
  escolha: { chave: "aquecimento", rotulo: "Aquecimento", da_area: true, opcoes: [{ nome: "eletrico", peca: "Chuveiro elétrico", categoria: L }, { nome: "central_gas", peca: "Chuveiro (ducha)", categoria: L }] },
  variantes: [], areas: ["vestiario_masculino"], ordem: 10,
};
const sanit: EspacoTipo = {
  slug: "sanitaria", nome: "Cabine sanitária", prefixo: "Cabine sanitária", forma: "kit", aceitaPne: true,
  kit: [{ item: "Vaso sanitário", categoria: L }], kitPne: [{ item: "Barras de apoio", categoria: L }],
  escolha: { chave: "descarga", rotulo: "Descarga", opcoes: [{ nome: "Caixa acoplada (no vaso)", peca: null }, { nome: "Válvula de parede", peca: "Válvula de descarga", categoria: L }] },
  variantes: [], areas: ["vestiario_masculino", "banheiro_misto"], ordem: 20,
};
const bancada: EspacoTipo = { slug: "bancada", nome: "Bancada de lavatório", prefixo: "Bancada", forma: "bancada", aceitaPne: true, kit: [], kitPne: [{ item: "Barra de apoio", categoria: L }], escolha: null, variantes: [], areas: ["vestiario_masculino", "banheiro_misto"], ordem: 40 };
const arm: EspacoTipo = { slug: "armarios", nome: "Bloco de armários", prefixo: "Bloco de armários", forma: "armarios", aceitaPne: false, kit: [], kitPne: [], escolha: null, variantes: [], areas: ["vestiario_masculino"], ordem: 50 };
const tipos = [arm, bancada, sanit, banho];
const esp = (t: EspacoTipo, numero: number, p: Partial<Espaco> = {}): Espaco => ({ id: `${t.slug}-${numero}`, ...espacoNovo(t, "a", numero), ...p });

describe("espaços do vestiário e do banheiro (0246, 12/12)", () => {
  it("banheiro não tem box nem armários; vestiário tem", () => {
    expect(tiposDaArea("banheiro_misto", tipos).map((t) => t.slug)).toEqual(["sanitaria", "bancada"]);
    expect(tiposDaArea("vestiario_masculino", tipos).map((t) => t.slug)).toEqual(["banho", "sanitaria", "bancada", "armarios"]);
  });
  it("box herda o aquecimento da instalação: elétrico = chuveiro elétrico, central = ducha", () => {
    const e = esp(banho, 1);
    expect(pecasDoEspaco(e, banho, [e], "eletrico").map((p) => p.item)).toEqual(["Registro", "Ralo", "Chuveiro elétrico"]);
    expect(pecasDoEspaco(e, banho, [e], "central_gas").map((p) => p.item)).toContain("Chuveiro (ducha)");
    expect(pecasDoEspaco(e, banho, [e], null).map((p) => p.item)).toEqual(["Registro", "Ralo"]);
  });
  it("descarga de parede acrescenta a válvula; PNE acrescenta as barras; posição = o espaço", () => {
    const e = esp(sanit, 3, { escolha: "Válvula de parede", pne: true });
    const ps = pecasDoEspaco(e, sanit, [e], null);
    expect(ps.map((p) => p.item)).toEqual(["Vaso sanitário", "Válvula de descarga", "Barras de apoio"]);
    expect(new Set(ps.map((p) => p.posicao))).toEqual(new Set(["Cabine sanitária 3"]));
  });
  it("bancada individual: 4 peças por cuba com a posição; calha: torneiras e ralos", () => {
    const e = esp(bancada, 1, { cubas: 2, extras: {} });
    const ps = pecasDoEspaco(e, bancada, [e], null);
    expect(ps).toHaveLength(8);
    expect(ps[4].posicao).toBe("Bancada 1 · cuba 2");
    const c = esp(bancada, 2, { formato: "coletiva", cubas: 3, ralos: 2, extras: { Lixeira: 1 } });
    expect(agruparPecas(pecasDoEspaco(c, bancada, [c], null)).map((g) => `${g.item}×${g.qtd}`)).toEqual(["Cuba coletiva (calha)×1", "Torneira×3", "Válvula e sifão×2", "Lixeira×1"]);
  });
  it("armários contínuos de um bloco ao outro; «começa em» manda e o seguinte continua dele", () => {
    const b1 = esp(arm, 1, { portas: 40 });
    const b2 = esp(arm, 2, { portas: 24 });
    expect(faixaDePortas(b2, [b1, b2])).toEqual([41, 64]);
    const b2b = { ...b2, comecaEm: 101 };
    const b3 = esp(arm, 3, { portas: 5 });
    expect(faixaDePortas(b2b, [b1, b2b, b3])).toEqual([101, 124]);
    expect(faixaDePortas(b3, [b1, b2b, b3])).toEqual([125, 129]);
    const f = esp(arm, 4, { portas: 2, fechadura: "eletronica", acessos: ["Senha"] });
    expect(pecasDoEspaco(f, arm, [f], null).map((p) => p.item)).toEqual(["Estrutura do bloco", "Porta", "Fechadura eletrônica (senha)", "Porta", "Fechadura eletrônica (senha)"]);
  });
  it("número nunca volta: conta os que saíram; PNE da área é calculado", () => {
    expect(proximoNumeroDoEspaco("sanitaria", [{ tipo: "sanitaria", numero: 1 }, { tipo: "sanitaria", numero: 4 }, { tipo: "banho", numero: 9 }])).toBe(5);
    expect(areaTemPne([{ pne: false }, { pne: true }])).toBe(true);
    expect(areaTemPne([])).toBe(false);
  });
  it("recusa box em banheiro, PNE em armário e acesso sem fechadura eletrônica", () => {
    expect(erroDoEspaco(esp(banho, 1), banho, "banheiro_misto")).toMatch(/não entra/);
    expect(erroDoEspaco(esp(arm, 1, { pne: true }), arm, "vestiario_masculino")).toMatch(/PNE/);
    expect(erroDoEspaco(esp(arm, 1, { acessos: ["Senha"] }), arm, "vestiario_masculino")).toMatch(/eletrônica/);
    expect(erroDoEspaco(esp(sanit, 1), sanit, "banheiro_misto")).toBeNull();
  });
});
