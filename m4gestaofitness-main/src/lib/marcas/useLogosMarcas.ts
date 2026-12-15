// Lê os logos cadastrados (tabela marcas_logos, 0096) UMA vez por sessão e põe
// por cima do registro em código. Quem desenha logo chama o hook para redesenhar
// quando a leitura chegar. Falha de leitura não apaga nada: fica a reserva do
// código. Sem React Query de propósito: a tela do Pátio também roda em teste e em
// lugares sem o provedor; um fetch por sessão basta.

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  assinarLogos,
  definirLogosDoBanco,
  versaoLogos,
  type LinhaLogoBanco,
} from "./logos";

export async function buscarLogosMarcas(): Promise<LinhaLogoBanco[]> {
  const { data, error } = await (supabase as any)
    .from("marcas_logos")
    .select(
      "chave, nome, claro_url, claro_aspecto, claro_gerado, escuro_url, escuro_aspecto, escuro_gerado, otico, sem_silhueta, fonte",
    )
    .order("nome");
  if (error) throw error;
  return (data ?? []) as LinhaLogoBanco[];
}

let emVoo: Promise<void> | null = null;
let carregado = false;

/** Relê o cadastro (o Care chama depois de salvar um logo). */
export function recarregarLogos(): Promise<void> {
  emVoo = buscarLogosMarcas()
    .then((linhas) => {
      carregado = true;
      definirLogosDoBanco(linhas);
    })
    .catch(() => {
      /* sem leitura (sem login, sem rede): segue a reserva do código */
    })
    .finally(() => {
      emVoo = null;
    });
  return emVoo;
}

/** Devolve um número que muda quando os logos mudam (para dependências de memo). */
export function useLogosMarcas(): number {
  useEffect(() => {
    if (!carregado && !emVoo && typeof window !== "undefined" && !import.meta.env?.VITEST)
      void recarregarLogos();
  }, []);
  return useSyncExternalStore(assinarLogos, versaoLogos, versaoLogos);
}
