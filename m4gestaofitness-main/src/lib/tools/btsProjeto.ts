// Projeto da Calculadora BTS: uma linha em proj_projetos com ferramenta='bts'
// e as opções dentro do jsonb `data`. Nada de Map/Set aqui — só JSON puro.
import {
  DOCUMENTO_PADRAO,
  ENTRADA_INICIAL,
  type BtsDocumento,
  type BtsEntrada,
  type BtsFoto,
  type BtsPlayer,
  type BtsSistema,
  type BtsTerrenoExtra,
} from "@/lib/tools/bts";

/**
 * O que vai na proposta: só booleanos conhecidos; o resto é o padrão (tudo ligado).
 * O antigo «Ocultar remuneração» (só valia com terreno do investidor) vira `taxaERetorno: false`
 * quando o dado gravado ainda não tem `documento` — migração na leitura, nada muda no banco.
 */
const ndocumento = (v: unknown, legadoOcultarRemuneracao: boolean): BtsDocumento => {
  const o = (v ?? {}) as Partial<Record<keyof BtsDocumento, unknown>>;
  const d: BtsDocumento = { ...DOCUMENTO_PADRAO };
  for (const k of Object.keys(DOCUMENTO_PADRAO) as (keyof BtsDocumento)[]) {
    if (typeof o[k] === "boolean") d[k] = o[k] as boolean;
  }
  if (legadoOcultarRemuneracao && typeof o.taxaERetorno !== "boolean") d.taxaERetorno = false;
  return d;
};

/** Aceita só as três chaves conhecidas; qualquer outra coisa vira null. */
const nsistema = (v: unknown): BtsSistema | null =>
  v === "metalica" || v === "alvenaria" || v === "steelframe" ? v : null;

const nfotos = (v: unknown): BtsFoto[] => {
  if (!Array.isArray(v)) return [];
  const out: BtsFoto[] = [];
  for (const x of v) {
    const o = (x ?? {}) as Partial<BtsFoto>;
    const url = typeof o.url === "string" ? o.url.trim() : "";
    if (!url) continue;
    out.push({ id: typeof o.id === "string" && o.id ? o.id : novoId(), url });
    if (out.length >= 3) break;
  }
  return out;
};

export const BTS_FORMATO = "m4-bts-v1" as const;

export type BtsOpcao = { id: string; nome: string; data: BtsEntrada };
export type BtsProjetoData = { f: typeof BTS_FORMATO; opcoes: BtsOpcao[] };

export type BtsProjeto = {
  id: string;
  nome: string;
  data: BtsProjetoData;
  created_at: string;
  updated_at: string;
};

export const novoId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `o${Date.now()}${Math.random().toString(16).slice(2)}`;

/** null quando ausente/vazio/inválido — null significa "herda o global". */
const opcional = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Aluguel gravado: número ≥ 0, senão null (= sai da taxa). */
const naoNegativo = (v: unknown): number | null => {
  const n = opcional(v);
  return n !== null && n >= 0 ? n : null;
};

const nplayer = (p: unknown, i: number): BtsPlayer => {
  const o = (p ?? {}) as Partial<BtsPlayer> & { loja?: unknown };
  const construcao = Number(o.construcao) || Number(o.loja) || 0;
  return {
    id: typeof o.id === "string" ? o.id : `p${i + 1}`,
    nome: typeof o.nome === "string" ? o.nome : `Player ${i + 1}`,
    construcao,
    // 0 fica 0: «não informado» sobrevive ao reload. Quem põe a construção no lugar é o motor
    // (terrenoLojaEfetivo) — e a tela e o documento sabem que foi assumido. Antes o normalizador
    // preenchia aqui, e depois de recarregar o assumido virava informado.
    terrenoOcupado: Math.max(0, Number(o.terrenoOcupado) || 0),
    estac: Number(o.estac) || 0,
    taxa: Number(o.taxa) || 1,
    taxaTurnKey: opcional(o.taxaTurnKey),
    aluguel: naoNegativo(o.aluguel),
    aluguelTurnKey: naoNegativo(o.aluguelTurnKey),
    pctBruto: naoNegativo(o.pctBruto),
    faturamentoRef: naoNegativo(o.faturamentoRef),
    faturamentoMin: naoNegativo(o.faturamentoMin),
    faturamentoMax: naoNegativo(o.faturamentoMax),
    entrega:
      o.entrega === "shell" || o.entrega === "turnkey" || o.entrega === "ambas" ? o.entrega : null,
    sistemaConstrutivo: nsistema(o.sistemaConstrutivo),
    custoObraShell: opcional(o.custoObraShell),
    custoObraTurnKey: opcional(o.custoObraTurnKey),
  };
};



/** Terrenos extras gravados: só os que têm forma de terreno; números inválidos viram 0. */
function nterrenos(raw: unknown): BtsTerrenoExtra[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
    .map((t, i) => ({
      id: typeof t.id === "string" && t.id ? t.id : `t${i + 2}`,
      endereco: typeof t.endereco === "string" ? t.endereco : "",
      origem: t.origem === "proprio" ? ("proprio" as const) : ("comprar" as const),
      area: Number(t.area) || 0,
      valor: Number(t.valor) || 0,
    }));
}

export function normalizeEntrada(raw: unknown): BtsEntrada {
  const o = (raw ?? {}) as Partial<BtsEntrada>;
  const players = Array.isArray(o.players) && o.players.length ? o.players.map(nplayer) : ENTRADA_INICIAL.players;
  const nome = typeof o.nome === "string" && o.nome.trim() ? o.nome : undefined;
  const origemTerreno = o.origemTerreno === "proprio" ? "proprio" : "comprar";
  return {
    ...(nome === undefined ? {} : { nome }),
    endereco: typeof o.endereco === "string" ? o.endereco : "",
    origemTerreno,
    documento: ndocumento(
      (o as { documento?: unknown }).documento,
      o.ocultarRemuneracao === true && origemTerreno === "proprio",
    ),
    areaTerreno: Number(o.areaTerreno) || 0,
    ...(nterrenos((o as { terrenosExtras?: unknown }).terrenosExtras).length
      ? { terrenosExtras: nterrenos((o as { terrenosExtras?: unknown }).terrenosExtras) }
      : {}),

    valorTerreno: Number(o.valorTerreno) || 0,
    custoObraShell:
      Number(o.custoObraShell) || Number((o as { custoObraLoja?: unknown }).custoObraLoja) || 0,
    entrega:
      o.entrega === "shell" || o.entrega === "turnkey" || o.entrega === "ambas"
        ? o.entrega
        : (o as { temTurnKey?: unknown }).temTurnKey === true
          ? "ambas"
          : "shell",
    ...(nsistema(o.sistemaConstrutivo)
      ? { sistemaConstrutivo: nsistema(o.sistemaConstrutivo)! }
      : {}),
    fotos: nfotos((o as { fotos?: unknown }).fotos),
    custoObraTurnKey: Number(o.custoObraTurnKey) || 0,
    temEstac: Boolean(o.temEstac),
    tipoEstac: o.tipoEstac === "terreo" ? "terreo" : "subsolo",
    areaEstacTotal: Number(o.areaEstacTotal) || 0,
    custoObraEstac: Number(o.custoObraEstac) || 0,
    players,
    prazoMeses: Number(o.prazoMeses) || 0,
  };
}

export function normalizeBtsData(raw: unknown): BtsProjetoData {
  const o = (raw ?? {}) as Partial<BtsProjetoData>;
  const opcoes = Array.isArray(o.opcoes) ? o.opcoes : [];
  const lista: BtsOpcao[] = opcoes.map((x, i) => {
    const op = (x ?? {}) as Partial<BtsOpcao>;
    return {
      id: typeof op.id === "string" && op.id ? op.id : novoId(),
      nome: typeof op.nome === "string" && op.nome ? op.nome : `Opção ${String.fromCharCode(65 + i)}`,
      data: normalizeEntrada(op.data),
    };
  });
  return {
    f: BTS_FORMATO,
    opcoes: lista.length ? lista : [{ id: novoId(), nome: "Opção A", data: normalizeEntrada(undefined) }],
  };
}

/** Próxima letra livre: "Opção A", "Opção B"… */
export function proximoNomeOpcao(opcoes: BtsOpcao[]): string {
  const usados = new Set(opcoes.map((o) => o.nome.trim().toLowerCase()));
  for (let i = 0; i < 26; i++) {
    const nome = `Opção ${String.fromCharCode(65 + i)}`;
    if (!usados.has(nome.toLowerCase())) return nome;
  }
  return `Opção ${opcoes.length + 1}`;
}

export const clonarEntrada = (e: BtsEntrada): BtsEntrada => JSON.parse(JSON.stringify(e)) as BtsEntrada;

export function novoProjetoData(entrada: BtsEntrada): BtsProjetoData {
  return { f: BTS_FORMATO, opcoes: [{ id: novoId(), nome: "Opção A", data: clonarEntrada(entrada) }] };
}
