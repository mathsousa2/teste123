// Recorte das exportações do pátio: o filtro da tela mais a escolha de marca
// feita dentro da folha "Exportar". A escolha de marca NÃO altera a tela.

import { useEffect, useMemo, useState } from "react";
import type { CatalogEquip } from "@/lib/tools/patioCatalog";
import type { PatioItem } from "@/lib/tools/patio";
import {
  aplicarFiltro,
  filtroAtivo,
  opcoesDoFiltro,
  textoDoFiltro,
  type PatioFiltro,
} from "@/lib/tools/patioFiltro";
import { linhasDe, type Linha } from "@/lib/tools/patioAnalise";
import { hojeTexto, type CabecalhoExport } from "@/lib/tools/patioExport";

export type OpcaoMarca = { valor: string; rotulo: string; qtd: number };

export function useRecorteExport({
  itens,
  catalogo,
  filtro,
  projeto,
  opcao,
}: {
  itens: PatioItem[];
  catalogo: Map<string, CatalogEquip>;
  filtro: PatioFiltro;
  projeto: string;
  opcao: string | null;
}): {
  itensFiltrados: PatioItem[];
  linhasConhecidas: Linha[];
  linhasOrfas: Linha[];
  cabecalho: CabecalhoExport;
  marcas: string[];
  setMarcas: (v: string[]) => void;
  opcoesMarca: OpcaoMarca[];
} {
  const [marcas, setMarcas] = useState<string[]>([]);

  // opções de marca: só o que existe no pátio atual (antes do filtro da tela)
  const opcoesMarca = useMemo(() => opcoesDoFiltro(itens, catalogo).marca, [itens, catalogo]);

  // marca que sumiu do pátio não pode ficar presa no recorte
  useEffect(() => {
    setMarcas((atual) => {
      const validas = atual.filter((m) => opcoesMarca.some((o) => o.valor === m));
      return validas.length === atual.length ? atual : validas;
    });
  }, [opcoesMarca]);

  const itensFiltrados = useMemo(
    () => aplicarFiltro(itens, catalogo, filtro),
    [itens, catalogo, filtro],
  );

  // com marca escolhida, item fora do catálogo fica de fora: não é de marca nenhuma
  const itensExport = useMemo(() => {
    if (!marcas.length) return itensFiltrados;
    return itensFiltrados.filter((it) => {
      const e = catalogo.get(it.equip_id);
      return e ? marcas.includes(e.marca) : false;
    });
  }, [itensFiltrados, catalogo, marcas]);

  const linhasExport = useMemo(() => linhasDe(itensExport, catalogo), [itensExport, catalogo]);
  const linhasConhecidas = useMemo(() => linhasExport.filter((l) => l.equip), [linhasExport]);
  const linhasOrfas = useMemo(() => linhasExport.filter((l) => !l.equip), [linhasExport]);

  const cabecalho: CabecalhoExport = useMemo(
    () => ({
      projeto,
      opcao,
      filtro: filtroAtivo(filtro) ? textoDoFiltro(filtro) : null,
      data: hojeTexto(),
      marcas,
    }),
    [projeto, opcao, filtro, marcas],
  );

  return {
    itensFiltrados,
    linhasConhecidas,
    linhasOrfas,
    cabecalho,
    marcas,
    setMarcas,
    opcoesMarca,
  };
}
