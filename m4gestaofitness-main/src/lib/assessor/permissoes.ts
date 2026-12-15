// As permissões de cada pessoa no Matheus IV (`assessor_permissoes`): para
// cada ação que mexe em algo, «permitir» (faz direto), «perguntar» (a proposta
// espera o «sim», como sempre foi) ou «nunca» (a ação some para essa pessoa).
// Puro — usado pelo núcleo, pelas ferramentas e pelo painel.
//
// A trava do «sim» continua sendo a regra: sem linha gravada, toda ação é
// «perguntar». «Permitir» só existe para marcar compromisso, e só dispensa o
// «sim» quando o compromisso não tem convidado: o efeito fica na agenda da
// própria pessoa. O que alcança OUTRAS pessoas — convite, recado, reunião com
// quem é de fora, remarcar ou cancelar (os convidados recebem e-mail) — ou
// junta cadastros nunca sai sem «sim» (decisão de 04/12/2026).

import type { Proposta } from "./tipos";

export type ModoPermissao = "permitir" | "perguntar" | "nunca";

export const MODOS: readonly ModoPermissao[] = ["permitir", "perguntar", "nunca"];

export const ROTULO_MODO: Record<ModoPermissao, string> = {
  permitir: "Permitir",
  perguntar: "Perguntar",
  nunca: "Nunca",
};

/** A chave gravada no banco. Recado e vários recados são a mesma permissão. */
export type ChavePermissao =
  | "agenda_criar"
  | "agenda_remarcar"
  | "agenda_cancelar"
  | "recado"
  | "reuniao_externa"
  | "conciliar"
  | "email"
  | "google_tarefa"
  | "planilha"
  | "iphone";

type Ficha = {
  rotulo: string;
  /** Sem linha gravada (ou com valor fora das opções), vale este. */
  padrao: ModoPermissao;
  /** O que a pessoa pode escolher. Uma opção só = não aparece para mudar. */
  opcoes: readonly ModoPermissao[];
};

export const PERMISSOES: Record<ChavePermissao, Ficha> = {
  agenda_criar: { rotulo: "Marcar um compromisso sem convidados", padrao: "perguntar", opcoes: ["permitir", "perguntar", "nunca"] },
  agenda_remarcar: { rotulo: "Remarcar um compromisso", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  agenda_cancelar: { rotulo: "Cancelar um compromisso", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  recado: { rotulo: "Mandar recado a outras pessoas", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  reuniao_externa: { rotulo: "Marcar reunião com quem é de fora", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  conciliar: { rotulo: "Juntar um contato de fora ao cadastro do M4", padrao: "perguntar", opcoes: ["perguntar"] },
  // Conectores do Google (06/12): e-mail e planilha alcançam outras pessoas/dados compartilhados — nunca sem «sim».
  email: { rotulo: "Mandar e-mail pelo seu Gmail", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  // «Permitir» segue só para compromisso (decisão de 04/12); liberar aqui é decisão do Gustavo.
  google_tarefa: { rotulo: "Criar tarefa no seu Google Tarefas", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  planilha: { rotulo: "Escrever numa Planilha Google", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
  // Sempre com «sim» (decisão de 06/12): nada se grava no iPhone sem a pessoa conferir.
  iphone: { rotulo: "Gravar no Calendário ou nos Lembretes do iPhone", padrao: "perguntar", opcoes: ["perguntar", "nunca"] },
};

/** A ordem em que o painel mostra. */
export const ORDEM_PERMISSOES: readonly ChavePermissao[] = [
  "agenda_criar",
  "agenda_remarcar",
  "agenda_cancelar",
  "recado",
  "reuniao_externa",
  "conciliar",
  "email",
  "google_tarefa",
  "planilha",
  "iphone",
];

const CHAVE_DA_ACAO: Record<Proposta["acao"], ChavePermissao> = {
  criar: "agenda_criar",
  remarcar: "agenda_remarcar",
  cancelar: "agenda_cancelar",
  recado: "recado",
  recados: "recado",
  reuniao_externa: "reuniao_externa",
  conciliar: "conciliar",
  email: "email",
  tarefa_google: "google_tarefa",
  planilha: "planilha",
  iphone_evento: "iphone",
  iphone_lembrete: "iphone",
};

export function chaveDaAcao(acao: Proposta["acao"]): ChavePermissao {
  return CHAVE_DA_ACAO[acao];
}

/** O que está gravado para a pessoa: chave → modo. `null` = não deu para ler. */
export type PermissoesGravadas = Partial<Record<ChavePermissao, ModoPermissao>>;

export function ehChave(v: unknown): v is ChavePermissao {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PERMISSOES, v);
}

export function ehModo(v: unknown): v is ModoPermissao {
  return typeof v === "string" && (MODOS as readonly string[]).includes(v);
}

/** As linhas do banco (`chave`, `modo`) → o mapa. Linha estranha é ignorada. */
export function permissoesDe(linhas: { chave: unknown; modo: unknown }[] | null): PermissoesGravadas {
  const r: PermissoesGravadas = {};
  for (const l of linhas ?? []) if (ehChave(l.chave) && ehModo(l.modo)) r[l.chave] = l.modo;
  return r;
}

/**
 * O modo que vale para esta ação. Gravado fora das opções (uma opção que
 * deixou de existir) volta ao padrão. Sem leitura (`null`) vale o padrão — e
 * nenhum padrão é «permitir», então falha de leitura nunca dispensa o «sim».
 */
export function modoDaChave(chave: ChavePermissao, gravadas: PermissoesGravadas | null): ModoPermissao {
  const f = PERMISSOES[chave];
  const g = gravadas?.[chave];
  return g && f.opcoes.includes(g) ? g : f.padrao;
}

export function modoDaAcao(acao: Proposta["acao"], gravadas: PermissoesGravadas | null): ModoPermissao {
  return modoDaChave(chaveDaAcao(acao), gravadas);
}

/**
 * O que fazer com esta proposta: `direto` (executa sem «sim»), `perguntar`
 * (o caminho de sempre) ou `nunca` (não registra). «Permitir» numa proposta
 * que alcança outra pessoa — compromisso com convidado — vira «perguntar».
 */
export function decisaoDaProposta(proposta: Proposta, gravadas: PermissoesGravadas | null): "direto" | "perguntar" | "nunca" {
  const modo = modoDaAcao(proposta.acao, gravadas);
  if (modo === "nunca") return "nunca";
  if (modo === "permitir" && proposta.acao === "criar" && !(proposta.convidados?.length)) return "direto";
  return "perguntar";
}

/** Pode gravar este modo nesta chave? (o painel confere antes de salvar) */
export function modoAceito(chave: ChavePermissao, modo: ModoPermissao): boolean {
  return PERMISSOES[chave].opcoes.includes(modo);
}

export type LinhaPermissao = {
  chave: ChavePermissao;
  rotulo: string;
  modo: ModoPermissao;
  padrao: ModoPermissao;
  /** Diferente do padrão — a tela mostra «personalizado». */
  personalizado: boolean;
  opcoes: readonly ModoPermissao[];
  /** Uma opção só: aparece, mas não muda. */
  fixa: boolean;
};

/** A lista que o painel mostra, na ordem, já com o que vale. */
export function linhasPermissoes(gravadas: PermissoesGravadas | null): LinhaPermissao[] {
  return ORDEM_PERMISSOES.map((chave) => {
    const f = PERMISSOES[chave];
    const modo = modoDaChave(chave, gravadas);
    return {
      chave,
      rotulo: f.rotulo,
      modo,
      padrao: f.padrao,
      personalizado: modo !== f.padrao,
      opcoes: f.opcoes,
      fixa: f.opcoes.length === 1,
    };
  });
}

/** O texto que a ferramenta devolve ao modelo quando a ação está em «nunca». */
export function textoAcaoDesligada(acao: Proposta["acao"]): string {
  const rotulo = PERMISSOES[chaveDaAcao(acao)].rotulo.toLowerCase();
  return (
    `Esta pessoa desligou nas permissões do Matheus IV a ação «${rotulo}». ` +
    "Nada foi registrado. Diga em uma frase que essa ação está desligada nas permissões dela e que pode religar quando quiser; não ofereça fazer de outro jeito."
  );
}
