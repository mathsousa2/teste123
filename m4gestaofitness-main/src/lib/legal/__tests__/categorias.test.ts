import { describe, expect, it } from "vitest";
import { arvore, daAcademia, filtrarArvore, FICHA_GENERICA, fichaDaSubcategoria, fichaDoPerfil, perfilDoEnvio, subcategoriaDoPerfil, temLeitor, type SubcategoriaAcordo } from "../categorias";
import { PERFIL_FICHA } from "../upload";

const sub = (key: string, categoria: string, escopo: SubcategoriaAcordo["escopo"], perfil: string | null, ordem = 1): SubcategoriaAcordo =>
  ({ key, categoria, nome: key, escopo, perfil, ordem });

describe("categorias do Acordo", () => {
  it("ficha: tipo conhecido usa a dele; nulo e desconhecido (CLT) usam a genérica, sem quebrar", () => {
    expect(fichaDoPerfil("locacao")).toBe(PERFIL_FICHA.locacao);
    expect(fichaDoPerfil(null)).toBe(FICHA_GENERICA);
    expect(fichaDoPerfil("trabalhista_clt")).toBe(FICHA_GENERICA);
    expect(fichaDaSubcategoria(sub("imovel_condominio", "imovel", "ambos", null)).label).toBe("imovel_condominio");
    expect(fichaDaSubcategoria(sub("rede_franquia", "rede_marca", "academia", "franquia")).papeis[0]).toBe("cof");
  });
  it("envio grava só tipo que o envio conhece; o resto vai sem tipo", () => {
    expect(perfilDoEnvio(sub("imovel_iptu", "imovel", "ambos", "iptu"))).toBe("iptu");
    expect(perfilDoEnvio(sub("lic_avcb", "licencas", "academia", null))).toBeNull();
    expect(perfilDoEnvio(sub("trabalho_clt", "trabalho", "ambos", "trabalhista_clt"))).toBeNull();
  });
  it("lê só com ficha + gabarito (a franquia sem gabarito NÃO lê)", () => {
    const com = ["locacao", "iptu"];
    expect(temLeitor(sub("imovel_locacao", "imovel", "ambos", "locacao"), com)).toBe(true);
    expect(temLeitor(sub("rede_franquia", "rede_marca", "academia", "franquia"), com)).toBe(false);
    expect(temLeitor(sub("lic_avcb", "licencas", "academia", null), com)).toBe(false);
  });
  it("academia não vê o que é só da M4; árvore na ordem e sem categoria vazia", () => {
    const subs = [sub("b", "x", "academia", null, 2), sub("a", "x", "ambos", null, 1), sub("m", "y", "m4", null)];
    const ac = daAcademia(subs);
    expect(ac.map((s) => s.key)).toEqual(["b", "a"]);
    const t = arvore([{ key: "y", nome: "Y", nomeNaM4: null, ordem: 1, ordemAcademia: null }, { key: "x", nome: "X", nomeNaM4: null, ordem: 2, ordemAcademia: 1 }], ac);
    expect(t.map((g) => g.categoria.key)).toEqual(["x"]);
    expect(t[0]!.subs.map((s) => s.key)).toEqual(["a", "b"]);
  });
  it("academia segue a ordem do PDF (Imóvel 2º), a M4 a dela", () => {
    const cats = [
      { key: "societario", nome: "S", nomeNaM4: null, ordem: 2, ordemAcademia: 3 },
      { key: "imovel", nome: "I", nomeNaM4: null, ordem: 10, ordemAcademia: 2 },
    ];
    const subs = [sub("a", "societario", "ambos", null), sub("b", "imovel", "ambos", null)];
    expect(arvore(cats, subs).map((g) => g.categoria.key)).toEqual(["imovel", "societario"]);
    expect(arvore(cats, subs, "m4").map((g) => g.categoria.key)).toEqual(["societario", "imovel"]);
  });
  it("link antigo ?categoria=locacao cai na subcategoria Locação", () => {
    const subs = [sub("imovel_iptu", "imovel", "ambos", "iptu", 2), sub("imovel_locacao", "imovel", "ambos", "locacao", 1)];
    expect(subcategoriaDoPerfil(subs, "locacao")?.key).toBe("imovel_locacao");
    expect(subcategoriaDoPerfil(subs, "xpto")).toBeNull();
  });
  it("busca: «franquia» acha a subcategoria; «imovel» sem acento traz a categoria inteira; vazio = tudo", () => {
    const cats = [{ key: "imovel", nome: "Imóvel", nomeNaM4: null, ordem: 1, ordemAcademia: 1 }, { key: "rede_marca", nome: "Rede e marca", nomeNaM4: null, ordem: 2, ordemAcademia: 2 }];
    const subs = [{ ...sub("imovel_locacao", "imovel", "ambos", "locacao"), nome: "Locação" }, { ...sub("imovel_iptu", "imovel", "ambos", "iptu"), nome: "IPTU" },
      { ...sub("rede_franquia", "rede_marca", "academia", "franquia"), nome: "Franquia (COF, contrato)" }, { ...sub("rede_licenca", "rede_marca", "academia", null), nome: "Licença de marca" }];
    const t = arvore(cats, subs);
    expect(filtrarArvore(t, "franquia").map((g) => [g.categoria.key, g.subs.map((s) => s.key)])).toEqual([["rede_marca", ["rede_franquia"]]]);
    expect(filtrarArvore(t, "IMOVEL")[0]!.subs).toHaveLength(2);
    expect(filtrarArvore(t, "locacao")[0]!.subs.map((s) => s.key)).toEqual(["imovel_locacao"]);
    expect(filtrarArvore(t, "  ")).toBe(t);
    expect(filtrarArvore(t, "xyz")).toEqual([]);
  });
});
