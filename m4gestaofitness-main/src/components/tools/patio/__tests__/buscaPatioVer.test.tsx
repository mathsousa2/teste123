// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PatioVer } from "@/components/tools/patio/PatioVer";
import type { CatalogEquip } from "@/lib/tools/patioCatalog";
import type { PatioItem } from "@/lib/tools/patio";

function equip(key: string, nome: string, marca: string): CatalogEquip {
  return {
    key,
    nome,
    marca,
    linha: "Linha",
    setor: "musculacao",
    codigo: key.toUpperCase(),
    comprimento_cm: 150,
    largura_cm: 100,
    origem: "catalog",
  } as unknown as CatalogEquip;
}

const catalogo = new Map<string, CatalogEquip>([
  ["a", equip("a", "Cadeira Extensora", "Movement")],
  ["b", equip("b", "Leg Press 45", "Movement")],
  ["c", equip("c", "Supino Reto", "Righetto")],
]);

const itens: PatioItem[] = [
  { equip_id: "a", qtd: 2 },
  { equip_id: "b", qtd: 3 },
  { equip_id: "c", qtd: 5 },
];

describe("busca da tela no modo Ver", () => {
  it("esconde linhas sem mexer nos números do topo", () => {
    render(<PatioVer itens={itens} catalogo={catalogo} fotos={false} busca="extensora" />);
    // KPIs continuam descrevendo o pátio inteiro: 10 estações, 3 modelos, 2 marcas
    expect(screen.getAllByText("10").length).toBeGreaterThan(0);
    expect(screen.getByText("Cadeira Extensora")).toBeTruthy();
    expect(screen.queryByText("Leg Press 45")).toBeNull();
    expect(screen.getByText(/Buscando/)).toBeTruthy();
  });

  it("mostra estado vazio quando nada casa, mantendo os números", () => {
    render(<PatioVer itens={itens} catalogo={catalogo} fotos={false} busca="bicicleta" />);
    expect(screen.getByText(/Nenhuma máquina do pátio casa com/)).toBeTruthy();
    expect(screen.getAllByText("10").length).toBeGreaterThan(0);
  });

  it("sem busca, lista tudo", () => {
    render(<PatioVer itens={itens} catalogo={catalogo} fotos={false} />);
    expect(screen.getByText("Leg Press 45")).toBeTruthy();
    expect(screen.getByText("Supino Reto")).toBeTruthy();
  });
});
