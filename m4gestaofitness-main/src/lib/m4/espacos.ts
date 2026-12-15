/**
 * Espaços dentro de vestiários e banheiros (0246, Gustavo 11–12/12/2026). Área › Espaço numerado › peças com posição.
 * O catálogo dos tipos (kits, escolhas, em quais áreas entra) é DADO em m4_espaco_tipos; aqui só as regras de forma:
 * kit, bancada (cubas individuais × calha) e armários (numeração contínua com «começa em»).
 * Peça não tem número próprio: a POSIÇÃO identifica («Bancada 1 · cuba 4»); número e QR são só do espaço.
 */

export type ItemKit = { item: string; categoria: string };
export type OpcaoEscolha = { nome: string; peca: string | null; categoria?: string };
export type EscolhaDoTipo = { chave: string; rotulo: string; da_area?: boolean; opcoes: OpcaoEscolha[] };
export type EspacoTipo = {
  slug: string;
  nome: string;
  prefixo: string;
  forma: "kit" | "bancada" | "armarios";
  aceitaPne: boolean;
  kit: ItemKit[];
  kitPne: ItemKit[];
  escolha: EscolhaDoTipo | null;
  variantes: string[];
  areas: string[];
  ordem: number;
};

export type Formato = "individuais" | "coletiva";
export type Fechadura = "cadeado" | "chave" | "eletronica";
export type Espaco = {
  id: string;
  areaId: string;
  tipo: string;
  numero: number;
  pne: boolean;
  variante: string | null;
  escolha: string | null;
  formato: Formato | null;
  cubas: number | null;
  ralos: number | null;
  extras: Record<string, number>;
  portas: number | null;
  comecaEm: number | null;
  fechadura: Fechadura | null;
  acessos: string[];
  pneConferidoEm: string | null;
  pneConferidoPor: string | null;
};
export type Peca = { posicao: string; item: string; categoria: string };

export type Aquecimento = "eletrico" | "central_gas" | "central_solar" | "solar_apoio_gas" | "bomba_calor";
export const NOME_AQUECIMENTO: Record<Aquecimento, string> = {
  eletrico: "Chuveiro elétrico",
  central_gas: "Central a gás",
  central_solar: "Central solar",
  solar_apoio_gas: "Solar com apoio a gás",
  bomba_calor: "Central por bomba de calor",
};
export const NOME_FECHADURA: Record<Fechadura, string> = { cadeado: "Cadeado do aluno", chave: "Chave", eletronica: "Eletrônica" };
export const ACESSOS = ["Facial", "Digital", "Senha", "Cartão"] as const;
export const EXTRAS_BANCADA = ["Espelho", "Dispenser de sabonete", "Toalheiro de papel", "Lixeira"] as const;
const CAT_EXTRA: Record<string, string> = {
  Espelho: "predial",
  "Dispenser de sabonete": "utensilios",
  "Toalheiro de papel": "utensilios",
  Lixeira: "utensilios",
};
const LOUCAS = "predial/loucas-e-metais";
const ARMARIOS = "predial/armarios-vestiario";

/** Tipos de espaço que entram numa área (vestiário tem box e armários; banheiro não). */
export const tiposDaArea = (tipoArea: string, tipos: readonly EspacoTipo[]) =>
  tipos.filter((t) => t.areas.includes(tipoArea)).sort((a, b) => a.ordem - b.ordem);

export const nomeDoEspaco = (e: Pick<Espaco, "tipo" | "numero">, tipos: readonly EspacoTipo[]) =>
  `${tipos.find((t) => t.slug === e.tipo)?.prefixo ?? e.tipo} ${e.numero}`;

/** O próximo número do tipo na área — conta também os que saíram: o número nunca volta. */
export const proximoNumeroDoEspaco = (tipo: string, todosDaArea: readonly Pick<Espaco, "tipo" | "numero">[]) =>
  Math.max(0, ...todosDaArea.filter((e) => e.tipo === tipo).map((e) => e.numero)) + 1;

/** Faixa das portas de um bloco: contínua no vestiário (bloco 2 segue o 1); «começa em» manda quando informado. */
export function faixaDePortas(e: Espaco, ativosDaArea: readonly Espaco[]): [number, number] | null {
  const blocos = ativosDaArea.filter((x) => x.tipo === e.tipo).sort((a, b) => a.numero - b.numero);
  let fim = 0;
  for (const b of blocos) {
    const ini = b.comecaEm ?? fim + 1;
    const n = b.portas ?? 0;
    if (b.id === e.id) return n > 0 ? [ini, ini + n - 1] : null;
    fim = ini + n - 1;
  }
  return null;
}

/** A peça que a escolha acrescenta. No box, quem decide é o aquecimento da instalação (o espaço só herda). */
function pecaDaEscolha(t: EspacoTipo, e: Espaco, aquecimento: Aquecimento | null): Peca | null {
  if (!t.escolha) return null;
  const valor = t.escolha.da_area ? aquecimento : e.escolha;
  const o = t.escolha.opcoes.find((x) => x.nome === valor);
  return o?.peca ? { posicao: "", item: o.peca, categoria: o.categoria ?? LOUCAS } : null;
}

/** As peças que o espaço prevê no inventário, cada uma com a posição. */
export function pecasDoEspaco(e: Espaco, t: EspacoTipo, ativosDaArea: readonly Espaco[], aquecimento: Aquecimento | null): Peca[] {
  const base = `${t.prefixo} ${e.numero}`;
  const com = (posicao: string, item: string, categoria: string): Peca => ({ posicao, item, categoria });
  if (t.forma === "armarios") {
    const f = faixaDePortas(e, ativosDaArea);
    const l: Peca[] = [com(base, "Estrutura do bloco", ARMARIOS)];
    if (!f) return l;
    for (let i = f[0]; i <= f[1]; i++) {
      l.push(com(`Armário ${i}`, "Porta", ARMARIOS));
      if (e.fechadura === "chave") l.push(com(`Armário ${i}`, "Fechadura com chave", ARMARIOS));
      if (e.fechadura === "eletronica")
        l.push(com(`Armário ${i}`, `Fechadura eletrônica${e.acessos.length ? ` (${e.acessos.join(", ").toLowerCase()})` : ""}`, ARMARIOS));
    }
    return l;
  }
  if (t.forma === "bancada") {
    const q = e.cubas ?? 0;
    const l: Peca[] = [];
    if (e.formato === "coletiva") {
      l.push(com(base, "Cuba coletiva (calha)", LOUCAS));
      for (let i = 1; i <= q; i++) l.push(com(`${base} · torneira ${i}`, "Torneira", LOUCAS));
      for (let i = 1; i <= (e.ralos ?? 0); i++) l.push(com(`${base} · ralo ${i}`, "Válvula e sifão", LOUCAS));
    } else {
      for (let i = 1; i <= q; i++) for (const item of ["Cuba", "Torneira", "Válvula", "Sifão"]) l.push(com(`${base} · cuba ${i}`, item, LOUCAS));
    }
    for (const x of EXTRAS_BANCADA) for (let i = 1; i <= (e.extras[x] ?? 0); i++) l.push(com(base, x, CAT_EXTRA[x]));
    if (e.pne && t.aceitaPne) for (const k of t.kitPne) l.push(com(base, k.item, k.categoria));
    return l;
  }
  const extra = pecaDaEscolha(t, e, aquecimento);
  return [...t.kit, ...(extra ? [extra] : []), ...(e.pne && t.aceitaPne ? t.kitPne : [])].map((k) => com(base, k.item, k.categoria));
}

/** Peças iguais numa linha só (um modelo do catálogo), com a quantidade e a faixa de posições. */
export function agruparPecas(ps: readonly Peca[]): { item: string; qtd: number; onde: string }[] {
  const m = new Map<string, string[]>();
  for (const p of ps) m.set(p.item, [...(m.get(p.item) ?? []), p.posicao]);
  return [...m].map(([item, pos]) => {
    const u = [...new Set(pos)];
    return { item, qtd: pos.length, onde: u.length === 1 ? u[0] : `${u[0]} a ${u[u.length - 1].replace(/^.* (\d+)$/, "$1")}` };
  });
}

/** A área é acessível/PNE quando algum espaço é PNE (Gustavo 12/12: calculado, não marcado à mão). */
export const areaTemPne = (ativos: readonly Pick<Espaco, "pne">[]) => ativos.some((e) => e.pne);

/** Erro de um espaço antes de gravar (null = ok). */
export function erroDoEspaco(e: Espaco, t: EspacoTipo, tipoArea: string): string | null {
  if (!t.areas.includes(tipoArea)) return `${t.nome} não entra neste tipo de área.`;
  if (e.pne && !t.aceitaPne) return `${t.nome} não tem versão acessível/PNE.`;
  if (t.variantes.length && e.variante && !t.variantes.includes(e.variante)) return "Tipo inválido.";
  if (t.escolha && !t.escolha.da_area && e.escolha && !t.escolha.opcoes.some((o) => o.nome === e.escolha))
    return `${t.escolha.rotulo} inválido.`;
  if (t.forma === "bancada" && (!e.formato || !e.cubas || e.cubas < 1)) return "Informe o formato e quantas cubas ou torneiras.";
  if (t.forma === "armarios" && (!e.portas || e.portas < 1)) return "Informe quantas portas o bloco tem.";
  if (e.fechadura !== "eletronica" && e.acessos.length) return "Acesso só vale para fechadura eletrônica.";
  return null;
}

/** Valores iniciais de um espaço novo do tipo. */
export function espacoNovo(t: EspacoTipo, areaId: string, numero: number): Omit<Espaco, "id"> {
  const e: Omit<Espaco, "id"> = {
    areaId, tipo: t.slug, numero, pne: false, variante: t.variantes[0] ?? null,
    escolha: t.escolha && !t.escolha.da_area ? t.escolha.opcoes[0].nome : null,
    formato: null, cubas: null, ralos: null, extras: {}, portas: null, comecaEm: null, fechadura: null, acessos: [],
    pneConferidoEm: null, pneConferidoPor: null,
  };
  if (t.forma === "bancada") Object.assign(e, { formato: "individuais", cubas: 2, extras: { Espelho: 1, "Dispenser de sabonete": 2, "Toalheiro de papel": 1, Lixeira: 1 } });
  if (t.forma === "armarios") Object.assign(e, { portas: 10, fechadura: "cadeado" });
  return e;
}
