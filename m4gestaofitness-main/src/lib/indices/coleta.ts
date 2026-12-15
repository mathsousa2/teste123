/**
 * T1 · A rotina que lê os índices nas fontes oficiais e grava em `m4_indices`. A lógica fica aqui, com as
 * dependências injetadas (buscar, gravar, registrar) para ser testada sem rede e sem banco; a versão real está
 * em `coleta.server.ts`.
 *
 * 🔴 Falha nunca grava: registra a tentativa com o erro (ok = false) e a rotina do dia seguinte tenta de novo.
 * Dentro de uma mesma rodada, tenta até 3 vezes por índice.
 */
import { FONTES, INDICES, lerSgs, lerSidra, periodoDeLeitura, type Indice, type Leitura, type MesIndice } from "./indices";

export interface LinhaIndice extends MesIndice {
  indice: Indice;
  unidade: string;
  fonte: string;
  fonte_url: string;
}

export interface DepsColeta {
  /** Busca JSON; lança erro em falha de rede ou status ≠ 200. */
  buscar: (url: string) => Promise<unknown>;
  gravar: (linhas: LinhaIndice[]) => Promise<void>;
  registrar: (r: { indice: Indice; ok: boolean; linhas: number | null; erro: string | null }) => Promise<void>;
  esperar?: (ms: number) => Promise<void>;
  agora?: () => Date;
}

export interface ResultadoIndice {
  indice: Indice;
  ok: boolean;
  linhas: number;
  erro?: string;
  tentativas: number;
}

const TENTATIVAS = 3;

async function lerUmIndice(deps: DepsColeta, indice: Indice, de: string, ate: string): Promise<{ leitura: Leitura; tentativas: number }> {
  const f = FONTES[indice];
  let ultima: Leitura = { ok: false, erro: "não tentou" };
  for (let t = 1; t <= TENTATIVAS; t++) {
    try {
      const corpo = await deps.buscar(f.urlLeitura(de, ate));
      ultima = f.tipo === "sidra" ? lerSidra(corpo) : lerSgs(corpo);
    } catch (e) {
      const nome = e instanceof Error ? e.name : "";
      ultima = {
        ok: false,
        erro: nome === "TimeoutError" || nome === "AbortError" ? "a fonte não respondeu a tempo" : e instanceof Error ? e.message : String(e),
      };
    }
    if (ultima.ok) return { leitura: ultima, tentativas: t };
    if (t < TENTATIVAS) await (deps.esperar ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(1000 * t * t);
  }
  return { leitura: ultima, tentativas: TENTATIVAS };
}

export async function coletarIndices(
  deps: DepsColeta,
  opcoes: { cargaInicial?: boolean; indices?: Indice[] } = {},
): Promise<ResultadoIndice[]> {
  const { de, ate } = periodoDeLeitura((deps.agora ?? (() => new Date()))(), opcoes.cargaInicial === true);
  // 🔴 Só mês FECHADO: o Banco Central devolve a Selic do mês corrente pela metade (medido 14/12/2026: dez/2026
  // vinha com 0,46% acumulado até o dia). `ate` é o mês corrente em São Paulo; grava-se só o que vem antes dele.
  const mesCorrente = `${ate.slice(0, 4)}-${ate.slice(4, 6)}-01`;
  // Os índices são lidos EM PARALELO: uma fonte lenta não estoura o prazo da função para as outras.
  return Promise.all((opcoes.indices ?? INDICES).map((indice) => umIndice(deps, indice, de, ate, mesCorrente)));
}

async function umIndice(deps: DepsColeta, indice: Indice, de: string, ate: string, mesCorrente: string): Promise<ResultadoIndice> {
  const { leitura, tentativas } = await lerUmIndice(deps, indice, de, ate);
  if (!leitura.ok) {
    await deps.registrar({ indice, ok: false, linhas: null, erro: leitura.erro.slice(0, 500) });
    return { indice, ok: false, linhas: 0, erro: leitura.erro, tentativas };
  }
  const f = FONTES[indice];
  const linhas: LinhaIndice[] = leitura.meses.filter((m) => m.mes < mesCorrente).map((m) => ({ ...m, indice, unidade: "% no mês", fonte: f.fonte, fonte_url: f.fonteUrl }));
  try {
    if (linhas.length) await deps.gravar(linhas);
    await deps.registrar({ indice, ok: true, linhas: linhas.length, erro: null });
    return { indice, ok: true, linhas: linhas.length, tentativas };
  } catch (e) {
    const erro = "li a fonte, mas não consegui gravar: " + (e instanceof Error ? e.message : String(e));
    await deps.registrar({ indice, ok: false, linhas: null, erro: erro.slice(0, 500) }).catch(() => undefined);
    return { indice, ok: false, linhas: 0, erro, tentativas };
  }
}
