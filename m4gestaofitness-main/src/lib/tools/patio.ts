// Tipos e helpers da ferramenta "Pátio de Equipamentos".
// O `data` do projeto guarda a estrutura inteira (opções e itens).

export type PatioItem = {
  /** chave do catálogo: "care:<uuid>" ou "own:<uuid>" (ids antigos também servem) */
  equip_id: string;
  qtd: number;
  /** medida informada na hora de inserir, quando o produto não tem cadastro */
  comprimento_cm?: number | null;
  largura_cm?: number | null;
};

/**
 * m² de salão por estação. Vem do TÉRREO da Rio das Pedras: 124 estações em
 * 732 m² de zona de máquina. Não confundir com a régua de composição
 * (RDP_REGUA), que é medida sobre as 177 máquinas da unidade inteira.
 */
export const M2_POR_ESTACAO = 5.9;


export type PatioOpcao = {
  /** chave estável da opção (usada como key na lista e ao renomear/duplicar) */
  id: string;
  nome: string;
  itens: PatioItem[];
  seq: number;
};

export type PatioData = {
  opcoes: PatioOpcao[];
  op: number;
};

export type PatioProjeto = {
  id: string;
  nome: string;
  data: PatioData;
  created_at: string;
  updated_at: string;
};

export function novoOpcaoId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `op_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

export const NOVO_PATIO_DATA: PatioData = {
  opcoes: [{ id: novoOpcaoId(), nome: "Opção 1", itens: [], seq: 0 }],
  op: 0,
};

export function normalizeData(raw: unknown): PatioData {
  const d = (raw ?? {}) as Partial<PatioData>;
  const opcoes = Array.isArray(d.opcoes) && d.opcoes.length > 0
    ? d.opcoes.map((o, i) => ({
        id: typeof o?.id === "string" && o.id ? o.id : novoOpcaoId(),
        nome: typeof o?.nome === "string" ? o.nome : `Opção ${i + 1}`,
        itens: Array.isArray(o?.itens) ? o.itens : [],
        seq: typeof o?.seq === "number" ? o.seq : i,
      }))
    : [{ id: novoOpcaoId(), nome: "Opção 1", itens: [], seq: 0 }];
  const op = typeof d.op === "number" && d.op >= 0 && d.op < opcoes.length ? d.op : 0;
  return { opcoes, op };
}


/** Nº de estações de uma opção = soma das quantidades dos itens. */
export function estacoesDaOpcao(o: PatioOpcao): number {
  return o.itens.reduce((acc, it) => acc + (Number(it?.qtd) || 0), 0);
}

/** Resumo curto mostrado na lista de projetos. */
export function resumoProjeto(data: PatioData): string {
  const totais = data.opcoes.map(estacoesDaOpcao);
  const vazio = totais.every((t) => t === 0);
  if (vazio) return "pátio vazio";
  const min = Math.min(...totais);
  const max = Math.max(...totais);
  const n = data.opcoes.length;
  const parteOpcoes = `${n} ${n === 1 ? "opção" : "opções"}`;
  const parteEstacoes =
    min === max ? `${max} ${max === 1 ? "estação" : "estações"}` : `de ${min} a ${max} estações`;
  return `${parteOpcoes} · ${parteEstacoes}`;
}
