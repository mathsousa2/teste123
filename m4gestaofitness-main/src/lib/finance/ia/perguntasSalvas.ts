// Lateral do Orion — guarda a PERGUNTA, nunca a resposta.
// Ao tocar, a consulta é refeita com os dados de hoje. Tudo por dispositivo.

const CHAVE = "orion:perguntas";
const MAX_RECENTES = 20;

export interface PerguntasSalvas {
  fixadas: string[];
  recentes: string[];
}

const VAZIO: PerguntasSalvas = { fixadas: [], recentes: [] };

function limpar(p: string): string {
  return p.replace(/\s+/g, " ").trim().slice(0, 300);
}

export function lerPerguntas(): PerguntasSalvas {
  if (typeof window === "undefined") return VAZIO;
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    if (!bruto) return VAZIO;
    const p = JSON.parse(bruto) as Partial<PerguntasSalvas>;
    return {
      fixadas: Array.isArray(p.fixadas) ? p.fixadas.filter((x) => typeof x === "string") : [],
      recentes: Array.isArray(p.recentes) ? p.recentes.filter((x) => typeof x === "string") : [],
    };
  } catch {
    return VAZIO;
  }
}

export function gravarPerguntas(p: PerguntasSalvas): PerguntasSalvas {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CHAVE, JSON.stringify(p));
    } catch {
      /* aparelho sem storage: a lista vive só nesta sessão */
    }
  }
  return p;
}

/** Registra uma pergunta feita; fixada não duplica em recentes. */
export function registrar(estado: PerguntasSalvas, pergunta: string): PerguntasSalvas {
  const q = limpar(pergunta);
  if (!q) return estado;
  if (estado.fixadas.includes(q)) return estado;
  const recentes = [q, ...estado.recentes.filter((r) => r !== q)].slice(0, MAX_RECENTES);
  return { ...estado, recentes };
}

/** Fixa: sai de recentes e entra no topo de fixadas. */
export function fixar(estado: PerguntasSalvas, pergunta: string): PerguntasSalvas {
  const q = limpar(pergunta);
  if (!q || estado.fixadas.includes(q)) return estado;
  return {
    fixadas: [q, ...estado.fixadas],
    recentes: estado.recentes.filter((r) => r !== q),
  };
}

/** Desafixa: volta para o topo das recentes. */
export function desafixar(estado: PerguntasSalvas, pergunta: string): PerguntasSalvas {
  const q = limpar(pergunta);
  if (!estado.fixadas.includes(q)) return estado;
  return {
    fixadas: estado.fixadas.filter((f) => f !== q),
    recentes: [q, ...estado.recentes.filter((r) => r !== q)].slice(0, MAX_RECENTES),
  };
}

export function remover(estado: PerguntasSalvas, pergunta: string): PerguntasSalvas {
  const q = limpar(pergunta);
  return {
    fixadas: estado.fixadas.filter((f) => f !== q),
    recentes: estado.recentes.filter((r) => r !== q),
  };
}
