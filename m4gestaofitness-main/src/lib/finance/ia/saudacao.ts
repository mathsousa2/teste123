// Fronteira de roteamento do Orion — módulo puro (sem IA, sem banco), testável.
//
// `ehSaudacao` é o ATALHO de apresentação: só abertura ("oi", "bom dia") e
// perguntas de capacidade ("o que você faz"). Cortesia ("tudo bem?", "beleza",
// "como vai") NÃO entra aqui — é conversa, e o roteador trata com tipo="conversa".

/** Saudação pura ou pergunta de capacidade — a apresentação é a resposta certa. */
export function ehSaudacao(texto: string): boolean {
  const q = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!q || q.split(" ").length > 5) return false;
  return /^(oi+|ola+|opa|eae?|e ai|hey|hi|hello|alo|bom dia|boa tarde|boa noite|quem e voce|voce quem e|o que voce faz|no que voce pode ajudar|ajuda)([ ]?(orion|ai|entao))?$/.test(q);
}

export interface FalhaDeFerramenta {
  msg: string;
  negado: boolean;
  faltaParametro: boolean;
}

/**
 * Texto da falha. Quando o erro é PERGUNTA DE VOLTA (falta parâmetro que a
 * pessoa pode informar), sai só a pergunta: sem "Não consegui" e sem o bloco
 * "O que eu consigo puxar agora:".
 */
export function baseDeFalha(erro: FalhaDeFerramenta | null, semAcesso: string): {
  texto: string;
  pergunta: boolean;
} {
  if (erro?.faltaParametro) return { texto: erro.msg, pergunta: true };
  if (erro?.negado) return { texto: semAcesso, pergunta: false };
  if (erro?.msg) {
    return {
      texto: /^n[ãa]o consegui/i.test(erro.msg)
        ? `${erro.msg.charAt(0).toUpperCase()}${erro.msg.slice(1)}.`
        : `Não consegui responder: ${erro.msg}.`,
      pergunta: false,
    };
  }
  return { texto: "Não consegui consultar esse dado agora.", pergunta: false };
}
