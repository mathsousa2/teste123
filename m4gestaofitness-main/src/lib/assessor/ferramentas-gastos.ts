// As ferramentas dos GASTOS pessoais. Valem na hora, sem «sim» (como as
// pendências): são da própria pessoa e não mexem em nada de ninguém. Quem lê a
// frase é o SISTEMA (`despesas.ts`), não o modelo: o modelo passa a frase como
// a pessoa disse e, se quiser, corrige um campo — o que vale é conferido aqui.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import {
  CATEGORIAS,
  MAX_CENTAVOS,
  MAX_PARCELAS,
  aVencerCentavos,
  confirmacaoParcelado,
  datasParcelas,
  dividirParcelas,
  lerMarca,
  lerParcelas,
  MAX_DESCRICAO,
  categoriaValida,
  categorizar,
  centavos,
  confirmacaoGasto,
  lerDescricao,
  lerGasto,
  limitesDoMes,
  linhaGasto,
  mesValido,
  nomeMes,
  reais,
  resumoDoMes,
  textoResumoGastos,
  type Categoria,
  type Despesa,
  type EntradaDespesa,
} from "./despesas";
import { somarDias } from "./tempo";

/** O que as ferramentas de gastos precisam — sempre já presas ao telefone de quem fala. */
export interface PortasGastos {
  anotar(e: EntradaDespesa): Promise<Despesa>;
  /** Compra parcelada: as N linhas de uma vez (mesmo `parcela.grupo`), na ordem das parcelas. */
  anotarParcelas(e: EntradaDespesa[]): Promise<Despesa[]>;
  /** As parcelas ATIVAS de um grupo desta pessoa, da 1ª para a última. */
  grupo(grupo: string): Promise<Despesa[]>;
  /** Os gastos ATIVOS do intervalo (datas inclusivas), do mais novo para o mais velho. */
  listar(de: string, ate: string): Promise<Despesa[]>;
  /** O último gasto anotado (pela hora de anotar), ou `null`. */
  ultimo(): Promise<Despesa | null>;
  /** Um gasto ATIVO DESTA pessoa pelo id, ou `null`. */
  buscar(id: string): Promise<Despesa | null>;
  atualizar(id: string, campos: Partial<Pick<Despesa, "valorCentavos" | "descricao" | "categoria" | "data" | "forma" | "marca">>): Promise<void>;
  /** Não apaga a linha: marca como apagada (some das somas e do relatório). */
  apagar(id: string): Promise<void>;
}

export type ResultadoGasto = {
  conteudo: string;
  erro: boolean;
  /** A confirmação exata («Anotei: R$ 20,00 · sorvete · Alimentação · hoje»): o núcleo a usa como resposta. */
  confirmacao?: string;
  /** Pediu o relatório: o mês ("AAAA-MM") que o sistema manda como planilha + gráfico. */
  relatorio?: string;
};

export const NOMES_GASTOS = ["anotar_gasto", "listar_gastos", "corrigir_gasto", "apagar_gasto", "resumo_gastos", "enviar_relatorio_gastos"] as const;

const objeto = (properties: Record<string, unknown>, required: string[]) =>
  ({ type: "object" as const, properties, required, additionalProperties: false });
const CATEGORIA_OU_NULO = {
  anyOf: [{ type: "string", enum: [...CATEGORIAS] }, { type: "null" }],
  description: "Só se a pessoa disse a categoria ou a do sistema estiver claramente errada; null = o sistema escolhe pela descrição.",
};
const MES_DESC = 'O mês "AAAA-MM"; null = o mês atual.';
const ID_DESC = 'O id de listar_gastos, ou "ultimo" para o último gasto anotado.';

export const FERRAMENTAS_GASTOS: Anthropic.Beta.BetaTool[] = [
  {
    name: "anotar_gasto",
    description:
      "Anota um gasto PESSOAL que a pessoa contou («gastei 20 em sorvete», «paguei R$ 150 de luz», «uber 32,50», «almoço 45 no cartão»). Vale na hora. O SISTEMA lê valor, descrição, categoria, dia (hoje, se não disse), forma de pagamento, marca e PARCELAS da frase («TV 1.200 em 10x» = 1.200 é o total; «3x de 50» = 50 é cada parcela). Um gasto por chamada: «uber 30 e almoço 45» são duas. Sem valor na frase, pergunte quanto foi em vez de chamar. Se o sistema disser que não sabe se o valor é o total ou a parcela, pergunte e chame de novo com valor_e.",
    input_schema: objeto(
      {
        frase: { type: "string", description: "O trecho da mensagem sobre ESTE gasto, como a pessoa disse («almoço 45 no cartão»)." },
        valor: { type: ["number", "null"], description: "Em reais (32.5), só se o valor não está escrito na frase (ex.: veio em outra mensagem). null = o da frase." },
        descricao: { type: ["string", "null"], description: "Só se a da frase sair estranha; curta («sorvete»). null = a do sistema." },
        categoria: CATEGORIA_OU_NULO,
        data: { type: ["string", "null"], description: '"AAAA-MM-DD", só se o dia não está na frase. null = o da frase (ou hoje).' },
        forma: { type: ["string", "null"], description: "Forma de pagamento, só se não está na frase. null = a da frase." },
        parcelas: { type: ["integer", "null"], description: "Número de parcelas (2 a 48), só se não está na frase. null = o da frase (ou à vista)." },
        valor_e: {
          anyOf: [{ type: "string", enum: ["total", "parcela"] }, { type: "null" }],
          description: "Parcelado: se o valor é o TOTAL da compra ou o de CADA parcela — só depois de perguntar à pessoa. null = o sistema decide pela frase.",
        },
      },
      ["frase", "valor", "descricao", "categoria", "data", "forma", "parcelas", "valor_e"],
    ),
  },
  {
    name: "listar_gastos",
    description: "Lista os gastos desta pessoa num mês (os mais novos primeiro, com o id de cada um) — para corrigir ou apagar um deles.",
    input_schema: objeto(
      {
        mes: { type: ["string", "null"], description: MES_DESC },
        categoria: { ...CATEGORIA_OU_NULO, description: "Só os desta categoria; null = todos." },
      },
      ["mes", "categoria"],
    ),
  },
  {
    name: "corrigir_gasto",
    description:
      "Corrige um gasto já anotado («o sorvete foi 18», «aquele uber foi ontem», «isso é lazer»). Vale na hora. Ache o id com listar_gastos (ou use \"ultimo\"). Se houver mais de um que sirva, pergunte qual. Mande só o que muda; o resto null. Compra parcelada: o valor é o NOVO TOTAL da compra («a TV foi 1.100») e o sistema redistribui as parcelas; descrição, categoria, forma e dia valem para todas.",
    input_schema: objeto(
      {
        id: { type: "string", description: ID_DESC },
        valor: { type: ["number", "null"], description: "Novo valor em reais, ou null." },
        descricao: { type: ["string", "null"], description: "Nova descrição, ou null." },
        categoria: { ...CATEGORIA_OU_NULO, description: "Nova categoria, ou null." },
        data: { type: ["string", "null"], description: 'Novo dia "AAAA-MM-DD", ou null.' },
        forma: { type: ["string", "null"], description: "Nova forma de pagamento, ou null." },
      },
      ["id", "valor", "descricao", "categoria", "data", "forma"],
    ),
  },
  {
    name: "apagar_gasto",
    description:
      "Tira um gasto da conta («apaga o último gasto», «esquece o uber de ontem»). Vale na hora. Use \"ultimo\" para o último anotado; para outro, ache o id com listar_gastos. Compra parcelada: o sistema pede para perguntar se tira TODAS as parcelas ou só as FUTURAS (sugira todas); chame de novo com parcelas.",
    input_schema: objeto(
      {
        id: { type: "string", description: ID_DESC },
        parcelas: {
          anyOf: [{ type: "string", enum: ["todas", "futuras"] }, { type: "null" }],
          description: "Só para compra parcelada, depois de perguntar: todas as parcelas, ou só as que ainda vão vencer. null = ainda não perguntou.",
        },
      },
      ["id", "parcelas"],
    ),
  },
  {
    name: "resumo_gastos",
    description: "Quanto a pessoa gastou num mês — o total e por categoria («quanto gastei esse mês?») ou de uma categoria só («quanto foi de alimentação?»).",
    input_schema: objeto(
      {
        mes: { type: ["string", "null"], description: MES_DESC },
        categoria: { ...CATEGORIA_OU_NULO, description: "Só esta categoria; null = o mês inteiro." },
      },
      ["mes", "categoria"],
    ),
  },
  {
    name: "enviar_relatorio_gastos",
    description:
      "Manda o relatório de gastos de um mês — a planilha (.xlsx, com lançamentos e resumo por categoria) e o gráfico — aqui na conversa («manda o relatório», «quero a planilha de novembro»). No dia 1 o sistema já manda o do mês anterior sozinho.",
    input_schema: objeto({ mes: { type: ["string", "null"], description: MES_DESC } }, ["mes"]),
  },
];

const zNulo = <T extends z.ZodTypeAny>(t: T) => t.nullable().optional().transform((v) => v ?? null);
const zCampos = z.object({
  valor: zNulo(z.number()),
  descricao: zNulo(z.string()),
  categoria: zNulo(z.string()),
  data: zNulo(z.string()),
  forma: zNulo(z.string()),
});
const zAnotar = zCampos.extend({
  frase: z.string().min(1).max(500),
  parcelas: zNulo(z.number().int()),
  valor_e: zNulo(z.enum(["total", "parcela"])),
});
const zCorrigir = zCampos.extend({ id: z.string().min(1) });
const zApagar = z.object({ id: z.string().min(1), parcelas: zNulo(z.enum(["todas", "futuras"])) });
const zMes = z.object({ mes: zNulo(z.string()), categoria: zNulo(z.string()) });

const erro = (conteudo: string): ResultadoGasto => ({ conteudo: `Erro: ${conteudo}`, erro: true });

function dataOk(d: string | null, hoje: string): d is string {
  return d != null && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= hoje && d >= somarDias(hoje, -400);
}
function valorOk(reaisV: number | null): number | null {
  if (reaisV == null || !Number.isFinite(reaisV)) return null;
  const c = centavos(reaisV);
  return c > 0 && c <= MAX_CENTAVOS ? c : null;
}
const limpar = (s: string | null, max: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max) || null;

async function acharGasto(portas: PortasGastos, id: string): Promise<Despesa | null> {
  return id.trim().toLowerCase() === "ultimo" ? portas.ultimo() : portas.buscar(id.trim());
}

/** `null` = não é ferramenta de gastos (o chamador segue para as outras). */
export async function executarFerramentaGastos(
  nome: string,
  entrada: unknown,
  portas: PortasGastos | undefined,
  hoje: string,
): Promise<ResultadoGasto | null> {
  if (!(NOMES_GASTOS as readonly string[]).includes(nome)) return null;
  if (!portas) return erro("os gastos ainda não estão ligados neste canal.");

  if (nome === "anotar_gasto") {
    const p = zAnotar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const lp = lerParcelas(p.data.frase);
    const n = p.data.parcelas ?? lp?.n ?? null;
    if (n != null && n !== 1) return anotarParcelado(portas, p.data, lp, n, hoje);
    const lido = lerGasto(p.data.frase, hoje);
    const valor = valorOk(p.data.valor) ?? lido?.valorCentavos ?? null;
    if (valor == null) return erro("não achei o valor na frase. Pergunte à pessoa quanto foi.");
    const descricao = limpar(p.data.descricao, MAX_DESCRICAO) ?? lido?.descricao ?? (lerDescricao(p.data.frase) || "gasto");
    const categoria: Categoria = categoriaValida(p.data.categoria) ?? (lido && !p.data.descricao ? lido.categoria : categorizar(descricao, p.data.frase));
    const data = dataOk(p.data.data, hoje) ? p.data.data : (lido?.data ?? hoje);
    const forma = limpar(p.data.forma, 40) ?? lido?.forma ?? null;
    const marca = lerMarca(p.data.descricao ?? p.data.frase) ?? lido?.marca ?? null;
    const d = await portas.anotar({ valorCentavos: valor, descricao, categoria, data, forma, marca, frase: p.data.frase.slice(0, 500) });
    const confirmacao = confirmacaoGasto(d, hoje);
    return { conteudo: `${confirmacao} (id ${d.id})`, erro: false, confirmacao };
  }

  if (nome === "listar_gastos" || nome === "resumo_gastos") {
    const p = zMes.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const mes = mesValido(p.data.mes) ? p.data.mes : hoje.slice(0, 7);
    const categoria = categoriaValida(p.data.categoria);
    const { de, ate } = limitesDoMes(mes);
    const todos = await portas.listar(de, ate);
    if (nome === "resumo_gastos") {
      const texto = textoResumoGastos(resumoDoMes(todos, mes), { categoria, mesAtual: mes === hoje.slice(0, 7) });
      // Só a parcela do mês entra no total; o resto das compras parceladas vem à parte.
      const aVencer = categoria ? 0 : aVencerCentavos(await portas.listar(somarDias(ate, 1), "2099-12-31"), ate);
      const comprometido = aVencer ? `\n+ ${reais(aVencer)} em parcelas já comprometidas nos próximos meses.` : "";
      return { conteudo: `${texto}${comprometido}`, erro: false };
    }
    const lista = categoria ? todos.filter((d) => d.categoria === categoria) : todos;
    if (!lista.length) return { conteudo: `Nenhum gasto${categoria ? ` de ${categoria}` : ""} em ${nomeMes(mes)}.`, erro: false };
    const linhas = lista.slice(0, 40).map((d) => `- ${linhaGasto(d, hoje)}${d.forma ? ` · ${d.forma}` : ""} (id ${d.id})`);
    const resto = lista.length > 40 ? `\n… e mais ${lista.length - 40}.` : "";
    return { conteudo: `Gastos de ${nomeMes(mes)}${categoria ? ` (${categoria})` : ""}:\n${linhas.join("\n")}${resto}`, erro: false };
  }

  if (nome === "corrigir_gasto") {
    const p = zCorrigir.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const d = await acharGasto(portas, p.data.id);
    if (!d) return erro("não achei esse gasto entre os desta pessoa. Use listar_gastos para pegar o id.");
    const campos: Parameters<PortasGastos["atualizar"]>[1] = {};
    const novoValor = p.data.valor;
    if (p.data.valor != null) {
      const v = valorOk(p.data.valor);
      if (v == null) return erro("valor inválido.");
      campos.valorCentavos = v;
    }
    const desc = limpar(p.data.descricao, MAX_DESCRICAO);
    if (desc) {
      campos.descricao = desc;
      campos.marca = lerMarca(desc);
    }
    if (p.data.categoria != null) {
      const c = categoriaValida(p.data.categoria);
      if (!c) return erro(`categoria inválida — use uma de: ${CATEGORIAS.join(", ")}.`);
      campos.categoria = c;
    } else if (desc) {
      campos.categoria = categorizar(desc);
    }
    if (p.data.data != null) {
      if (!dataOk(p.data.data, hoje)) return erro("data inválida (gasto não pode ser no futuro).");
      campos.data = p.data.data;
    }
    const forma = limpar(p.data.forma, 40);
    if (forma) campos.forma = forma;
    if (!Object.keys(campos).length) return erro("nada para corrigir.");
    if (d.parcela) return corrigirParcelado(portas, d, campos, novoValor != null, hoje);
    const era = d.valorCentavos;
    const ficou = { ...d, ...campos };
    await portas.atualizar(d.id, campos);
    const antes = campos.valorCentavos != null && campos.valorCentavos !== era ? ` (era ${reais(era)})` : "";
    const confirmacao = `Corrigido: ${confirmacaoGasto(ficou, hoje).replace(/^Anotei: /, "")}${antes}`;
    return { conteudo: confirmacao, erro: false, confirmacao };
  }

  if (nome === "apagar_gasto") {
    const p = zApagar.safeParse(entrada);
    if (!p.success) return erro("entrada inválida.");
    const d = await acharGasto(portas, p.data.id);
    if (!d) return erro("não achei esse gasto entre os desta pessoa. Use listar_gastos para pegar o id.");
    if (d.parcela) return apagarParcelado(portas, d, p.data.parcelas, hoje);
    await portas.apagar(d.id);
    const confirmacao = `Tirei da conta: ${reais(d.valorCentavos)} · ${d.descricao} · ${linhaGasto(d, hoje).split(" · ")[0]}`;
    return { conteudo: confirmacao, erro: false, confirmacao };
  }

  // enviar_relatorio_gastos
  const p = z.object({ mes: zNulo(z.string()) }).safeParse(entrada);
  if (!p.success) return erro("entrada inválida.");
  const mes = mesValido(p.data.mes) ? p.data.mes : hoje.slice(0, 7);
  const { de, ate } = limitesDoMes(mes);
  const lista = await portas.listar(de, ate);
  if (!lista.length) return { conteudo: `Nenhum gasto anotado em ${nomeMes(mes)} — não há relatório para mandar.`, erro: false };
  return {
    conteudo: `O sistema vai mandar agora a planilha e o gráfico de ${nomeMes(mes)} (${lista.length} lançamentos). Diga só que está mandando.`,
    erro: false,
    relatorio: mes,
  };
}

// ── Parcelado (06/12; decisão padrão, revisável) ────────────────────────────

async function anotarParcelado(
  portas: PortasGastos,
  e: z.infer<typeof zAnotar>,
  lp: ReturnType<typeof lerParcelas>,
  n: number,
  hoje: string,
): Promise<ResultadoGasto> {
  if (!Number.isInteger(n) || n < 2 || n > MAX_PARCELAS) return erro(`parcelas: de 2 a ${MAX_PARCELAS}. Confirme com a pessoa em quantas vezes foi.`);
  const frase = lp?.frase ?? e.frase;
  const lido = lerGasto(frase, hoje);
  const valor = valorOk(e.valor) ?? lido?.valorCentavos ?? null;
  if (valor == null) return erro("não achei o valor na frase. Pergunte à pessoa quanto foi (o total ou cada parcela).");
  const valorE = e.valor_e ?? (lp && lp.n === n ? lp.valorE : "duvida");
  if (valorE === "duvida") {
    return erro(
      `parcelado em ${n}×, mas não dá para saber se ${reais(valor)} é o TOTAL da compra ou o valor de CADA parcela. Pergunte à pessoa e chame de novo com valor_e.`,
    );
  }
  const total = valorE === "parcela" ? valor * n : valor;
  if (total < n || total > MAX_CENTAVOS) return erro("valor inválido para parcelar.");
  const descLida = lido?.descricao && lido.descricao !== "gasto" ? lido.descricao : null;
  const descricao = limpar(e.descricao, MAX_DESCRICAO) ?? descLida ?? (lerDescricao(frase) || "compra parcelada");
  const categoria: Categoria = categoriaValida(e.categoria) ?? (descLida && !e.descricao ? lido!.categoria : categorizar(descricao, frase));
  const data = dataOk(e.data, hoje) ? e.data : (lido?.data ?? hoje);
  const forma = limpar(e.forma, 40) ?? lido?.forma ?? null;
  const marca = lerMarca(e.descricao ?? frase) ?? null;
  const grupo = crypto.randomUUID();
  const valores = dividirParcelas(total, n);
  const datas = datasParcelas(data, n);
  const linhas = await portas.anotarParcelas(
    valores.map((v, i) => ({
      valorCentavos: v,
      descricao,
      categoria,
      data: datas[i],
      forma,
      marca,
      frase: e.frase.slice(0, 500),
      parcela: { grupo, num: i + 1, total: n },
    })),
  );
  const confirmacao = confirmacaoParcelado(linhas, { descricao, categoria, forma }, hoje);
  return { conteudo: `${confirmacao} (grupo ${grupo}; id da 1ª ${linhas[0]?.id})`, erro: false, confirmacao };
}

async function corrigirParcelado(
  portas: PortasGastos,
  d: Despesa,
  campos: Parameters<PortasGastos["atualizar"]>[1],
  mudouValor: boolean,
  hoje: string,
): Promise<ResultadoGasto> {
  const grupo = await portas.grupo(d.parcela!.grupo);
  if (!grupo.length) return erro("as parcelas dessa compra já saíram da conta.");
  const era = grupo.reduce((s, x) => s + x.valorCentavos, 0);
  // O valor dito é o NOVO TOTAL da compra: redistribui entre as parcelas que estão na conta.
  if (mudouValor && campos.valorCentavos! < grupo.length) return erro("valor inválido para parcelar.");
  const valores = mudouValor ? dividirParcelas(campos.valorCentavos!, grupo.length) : null;
  const datas = campos.data ? datasParcelas(campos.data, d.parcela!.total) : null;
  const { valorCentavos: _v, data: _d, ...comuns } = campos;
  const ficou: Despesa[] = [];
  for (const [i, x] of grupo.entries()) {
    const c: Parameters<PortasGastos["atualizar"]>[1] = { ...comuns };
    if (valores) c.valorCentavos = valores[i];
    if (datas) c.data = datas[x.parcela!.num - 1];
    await portas.atualizar(x.id, c);
    ficou.push({ ...x, ...c });
  }
  const novo = ficou.reduce((s, x) => s + x.valorCentavos, 0);
  const antes = novo !== era ? ` (era ${reais(era)})` : "";
  const confirmacao = `Corrigido: ${confirmacaoParcelado(ficou, ficou[0], hoje).replace(/^Anotei: /, "")}${antes}`;
  return { conteudo: confirmacao, erro: false, confirmacao };
}

async function apagarParcelado(portas: PortasGastos, d: Despesa, quais: "todas" | "futuras" | null, hoje: string): Promise<ResultadoGasto> {
  const grupo = await portas.grupo(d.parcela!.grupo);
  const futuras = grupo.filter((x) => x.data > hoje);
  const soma = (l: Despesa[]) => reais(l.reduce((s, x) => s + x.valorCentavos, 0));
  if (!quais) {
    return {
      conteudo:
        `«${d.descricao}» é compra parcelada: ${soma(grupo)} em ${d.parcela!.total}× (${grupo.length - futuras.length} já ${grupo.length - futuras.length === 1 ? "venceu" : "venceram"}, ${futuras.length} a vencer, ${soma(futuras)}). ` +
        "Pergunte se tira TODAS as parcelas ou só as FUTURAS (sugira todas) e chame de novo com parcelas.",
      erro: false,
    };
  }
  const alvo = quais === "todas" ? grupo : futuras;
  if (!alvo.length) return { conteudo: `Não há parcelas futuras de «${d.descricao}» para tirar.`, erro: false };
  for (const x of alvo) await portas.apagar(x.id);
  const qual = quais === "todas" ? `as ${alvo.length} parcelas` : `${alvo.length === 1 ? "a parcela futura" : `as ${alvo.length} parcelas futuras`}`;
  const confirmacao = `Tirei da conta: ${soma(alvo)} · ${d.descricao} · ${qual}`;
  return { conteudo: confirmacao, erro: false, confirmacao };
}
