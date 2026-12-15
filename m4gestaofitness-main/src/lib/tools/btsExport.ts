// Texto de exportação da Calculadora BTS (WhatsApp e Notas).
// Todos os números vêm do motor (calcularBts) — nada é recalculado aqui.
// A estrutura segue a MESMA ordem do PDF da proposta.
import {
  brl,
  custoUniforme,
  entregaEfetiva,
  num,
  pct,
  primarioEhTk,
  rotuloEntrega,
  rotuloSistema,
  sistemaEfetivo,
  sistemaResumo,
  colunasRateio,
  documentoDe,
  mostraEntregaNoDocumento as mostraEntregaDoc,
  resumoTerrenos,
  type BtsEntrada,
  type BtsPlayerResultado,
  type BtsResultado,
  linhasVariavel,
  linhasCenariosFat,
} from "@/lib/tools/bts";

export type BtsCabecalho = {
  /** "Projeto · Opção" ou "Cálculo avulso" */
  contexto: string;
  /** data já formatada em pt-BR */
  data: string;
  /** título do documento (nome do projeto) */
  titulo?: string;
  /** linha de subtítulo do documento */
  subtitulo?: string;
};

/**
 * Documento misto: quem faz Turn Key e quem fica em Shell. null quando todos fazem o mesmo.
 * O cartão Turn Key diz isso no TÍTULO («TURN KEY PARA <quem>») e no subtítulo («<quem> segue em
 * Shell»), nos três formatos — a nota de 7,5 px no cabeçalho, que ninguém lia, saiu (decisão de 15/09).
 */
export function entregaMista(e: BtsEntrada): { tk: string[]; shell: string[] } | null {
  const tk = e.players.filter((p) => entregaEfetiva(e, p) !== "shell").map((p) => p.nome);
  const shell = e.players.filter((p) => entregaEfetiva(e, p) === "shell").map((p) => p.nome);
  return tk.length && shell.length ? { tk, shell } : null;
}

const lista = (xs: string[]) => xs.join(", ");

/** Cabeçalho do cartão Turn Key: título e subtítulo, mistos ou não. */
export function cabecalhoTk(
  e: BtsEntrada,
  solo: boolean,
): { titulo: string; subtitulo: string } {
  // bloco «Entrega por player» desligado: título genérico, sem dizer para quem é o Turn Key
  const m = solo || !documentoDe(e).entregaPorPlayer ? null : entregaMista(e);
  if (!m) {
    return {
      titulo: solo ? "PROPOSTA — ENTREGA TURN KEY" : "PROPOSTA 2 — TURN KEY",
      subtitulo: "Chave na mão · pronto conforme o projeto arquitetônico",
    };
  }
  return {
    titulo: `PROPOSTA 2 — TURN KEY PARA ${lista(m.tk).toUpperCase()}`,
    subtitulo: `Chave na mão para ${lista(m.tk)} · ${lista(m.shell)} ${m.shell.length > 1 ? "seguem" : "segue"} em Shell`,
  };
}

/**
 * Proposta única com entregas fixas diferentes por locatário (ninguém em «Os dois»): um cartão só,
 * que diz quem recebe o quê. null quando não é o caso (todos na mesma entrega, ou há escolha).
 */
export function cabecalhoPorLocatario(e: BtsEntrada): { titulo: string; subtitulo: string } | null {
  if (e.players.some((p) => entregaEfetiva(e, p) === "ambas")) return null;
  const m = entregaMista(e);
  if (!m) return null;
  // bloco «Entrega por player» desligado: o cartão não diz quem recebe o quê. Não se chama
  // «PROPOSTA» — a seção acima já é «A proposta» (redundante, Gustavo 03/10)
  if (!documentoDe(e).entregaPorPlayer)
    return {
      titulo: "LOCAÇÃO BUILT TO SUIT",
      subtitulo: "Entrega conforme o projeto de cada locatário",
    };
  return {
    titulo: "PROPOSTA — ENTREGA POR LOCATÁRIO",
    subtitulo: `Turn Key para ${lista(m.tk)} · ${lista(m.shell)} em Shell`,
  };
}

export const dataPtBr = (d = new Date()) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

/**
 * Nome do arquivo do PDF da proposta (o navegador usa o `document.title` ao «Salvar em PDF»).
 * Projeto: «Proposta BTS - Vila das Mercês · Opção A - 03-10-2026». Avulso com nome: o nome.
 * Sem nome: o endereço do 1º terreno; sem endereço, só «Proposta BTS - data». Antes vinha o
 * título da página («Simulador de BTS — M4 Ferramentas»), igual para toda proposta.
 */
export function nomeArquivoProposta(p: {
  projeto?: string | null;
  opcao?: string | null;
  nome?: string | null;
  endereco?: string | null;
  data?: Date;
}): string {
  const limpo = (s: string | null | undefined) =>
    (s ?? "")
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, " ")
      .trim();
  const projeto = limpo(p.projeto);
  const quem = projeto
    ? [projeto, limpo(p.opcao)].filter(Boolean).join(" · ")
    : limpo(p.nome) || limpo(p.endereco);
  const data = (p.data ?? new Date())
    .toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })
    .replace(/\//g, "-");
  return ["Proposta BTS", quem.slice(0, 90).trim(), data].filter(Boolean).join(" - ");
}

export const taxaFmt = (v: number) =>
  `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

/**
 * Modo discreto: esconde taxa e retorno nos documentos — nasceu para o terreno do investidor (para o
 * dono não deduzir o valor de referência pela conta inversa) e hoje é o bloco «Taxa e retorno»
 * desligado em `documento`, para qualquer origem de terreno.
 */
export const modoDiscreto = (e: BtsEntrada): boolean => !documentoDe(e).taxaERetorno;

/**
 * Faixas da seção TERRENO da proposta — compartilhadas por PDF, PNG e texto. Uma faixa por terreno.
 * Um terreno só: como sempre (do investidor só aparece com vários players, como «Imóvel próprio»).
 * Vários: cada terreno «a comprar» com metragem, preço e R$/m²; o do investidor com metragem e
 * «Imóvel próprio», sem valor — o valor de referência nunca sai na proposta. null = sem seção.
 */
export function faixasTerreno(
  e: BtsEntrada,
  r: BtsResultado,
): { rotulo: string; valor: string }[][] | null {
  const tr = resumoTerrenos(e);
  const m2 = (v: number | null) => (v === null ? "—" : `${brl(v)}/m²`);
  if (!tr.varios) {
    if (!tr.temProprio)
      return [
        [
          { rotulo: "Metragem", valor: `${num(e.areaTerreno)} m²` },
          { rotulo: "Preço", valor: brl(r.terrenoTotal) },
          { rotulo: "Preço por m²", valor: m2(r.precoTerrenoM2) },
        ],
      ];
    return r.players.length > 1
      ? [
          [
            { rotulo: "Metragem", valor: `${num(e.areaTerreno)} m²` },
            { rotulo: "Situação", valor: "Imóvel próprio" },
          ],
        ]
      : null;
  }
  const faixas = tr.lista.map((t, i) => {
    const area = Math.max(0, t.area),
      valor = Math.max(0, t.valor);
    const cab = { rotulo: `Terreno ${i + 1}`, valor: `${num(area)} m²` };
    return t.origem === "proprio"
      ? [cab, { rotulo: "Situação", valor: "Imóvel próprio" }]
      : [
          cab,
          { rotulo: "Preço", valor: brl(valor) },
          { rotulo: "Preço por m²", valor: m2(area > 0 ? valor / area : null) },
        ];
  });
  faixas.push(
    tr.temProprio
      ? [
          { rotulo: "Área total", valor: `${num(tr.areaTotal)} m²` },
          ...(tr.soProprio ? [] : [{ rotulo: "Terreno a comprar", valor: brl(tr.valorComprar) }]),
        ]
      : [
          { rotulo: "Área total", valor: `${num(tr.areaTotal)} m²` },
          { rotulo: "Preço total", valor: brl(tr.valorTotal) },
          { rotulo: "Preço médio", valor: m2(r.precoTerrenoM2) },
        ],
  );
  return faixas;
}

/** Linhas «Terreno» e «Investimento» do cartão da proposta, no mesmo critério em todo documento. */
export function linhasInvestimento(
  e: BtsEntrada,
  x: BtsResultado,
): { terreno: { rotulo: string; valor: number } | null; investimento: { rotulo: string; valor: number } } {
  const tr = resumoTerrenos(e);
  if (!tr.temProprio)
    return {
      terreno: { rotulo: "Terreno", valor: x.terrenoTotal },
      investimento: { rotulo: "Investimento total", valor: x.invTotal },
    };
  if (tr.soProprio)
    return { terreno: null, investimento: { rotulo: "Investimento em obra", valor: x.desembolso } };
  return {
    terreno: { rotulo: "Terreno a comprar", valor: x.terrenoComprar },
    investimento: { rotulo: "Investimento (compra + obra)", valor: x.desembolso },
  };
}

/**
 * Célula da coluna "Taxa a.m." do rateio: par "0,70% / 0,73%" quando a taxa Turn Key difere.
 * Lê do RESULTADO (taxa efetiva = aluguel ÷ investimento), não da entrada.
 */
export const taxaCelula = (p: BtsPlayerResultado, pTk: BtsPlayerResultado | null): string =>
  pTk && Math.abs(pTk.taxa - p.taxa) > 1e-9 ? `${taxaFmt(p.taxa)} / ${taxaFmt(pTk.taxa)}` : taxaFmt(p.taxa);

/**
 * Células de taxa/retorno da faixa CONDIÇÕES — compartilhadas por PDF, PNG e texto.
 * 1 player com taxa TK própria mostra o par; 2+ players viram "Retorno médio".
 * No modo discreto, taxa e retorno dão lugar ao aluguel por m².
 */
export function celulasCondicoes(
  e: BtsEntrada,
  r: BtsResultado,
  rTk: BtsResultado | null,
  sufixo: string,
): { rotulo: string; valor: string }[] {
  const out: { rotulo: string; valor: string }[] = [];
  if (modoDiscreto(e)) {
    out.push({
      rotulo: "Aluguel por m²",
      valor: r.precoM2Total === null ? "—" : `${brl(r.precoM2Total)}/m² construído`,
    });
    return out;
  }
  const varios = r.players.length > 1;
  if (!varios) {
    const p0 = r.players[0];
    if (!p0) return out;
    const pTk = rTk?.players[0] ?? null;
    const par = !!pTk && Math.abs(pTk.taxa - p0.taxa) > 1e-9;
    out.push({
      rotulo: "Taxa mensal",
      valor: par ? `${taxaFmt(p0.taxa)} Shell · ${taxaFmt(pTk.taxa)} TK` : `${taxaFmt(p0.taxa)} a.m.`,
    });
    out.push({
      rotulo: "Retorno",
      valor: par
        ? `${pct(p0.retornoAno, 1)} · ${pct(pTk.retornoAno, 1)}${sufixo}`
        : `${pct(p0.retornoAno, 1)}${sufixo}`,
    });
    return out;
  }
  const capS = r.capComposto ?? null;
  const capT = rTk?.capComposto ?? null;
  const par = capS !== null && capT !== null && Math.abs(capT - capS) > 1e-9;
  out.push({
    rotulo: "Retorno médio",
    valor: par
      ? `${pct(capS, 1)} Shell · ${pct(capT, 1)} Turn Key`
      : `${pct(r.capComposto, 1)}${sufixo}`,
  });
  return out;
}


/** Mesmo texto nos dois destinos: com asteriscos (WhatsApp) ou limpo (Notas). */
export function textoBts(
  e: BtsEntrada,
  r: BtsResultado,
  cab: BtsCabecalho,
  negrito: boolean,
  rTk?: BtsResultado | null,
): string {
  const b = (s: string) => (negrito ? `*${s}*` : s);
  const L: string[] = [];

  // algum terreno do investidor: a remuneração não sai (o valor de referência não se expõe)
  const proprio = resumoTerrenos(e).temProprio;
  const varios = r.players.length > 1;
  const p0 = r.players[0];
  const titulo = (cab.titulo ?? "").trim() || "Proposta BTS";
  const subtitulo = (cab.subtitulo ?? "").trim() || `${cab.contexto} · ${cab.data}`;
  const endereco = (e.endereco ?? "").trim();
  const mostraEntrega = mostraEntregaDoc(e);
  const discreto = modoDiscreto(e);
  const doc = documentoDe(e);
  const sist = doc.sistemaConstrutivo ? sistemaResumo(e) : { uniforme: null, coluna: false };

  L.push(b(titulo.toUpperCase()));
  L.push(subtitulo);
  if (endereco) L.push(endereco);
  L.push("");

  /* --- locatário / rateio --- */
  if (!doc.rateio) {
    // rateio desligado na opção: não se imprime chão, vaga, % nem taxa — mas quem são os
    // locatários e quanto cada um constrói não é rateio.
    if (varios) {
      L.push(b("LOCATÁRIOS"));
      for (const p of r.players) {
        L.push(
          `— ${p.nome}: ${num(p.construcao)} m²${mostraEntrega ? ` · entrega ${rotuloEntrega(p.entrega)}` : ""}`,
        );
      }
      L.push("");
    }
  } else if (!varios && p0) {
    L.push(b("LOCATÁRIO"));
    L.push(`${p0.nome} · ${num(p0.construcao)} m² construídos`);
    if (!discreto) {
      L.push(`Taxa ${taxaFmt(p0.taxa)} a.m. · retorno ${pct(p0.retornoAno, 1)} ao ano`);
    }
  } else {
    L.push(b("RATEIO ENTRE PLAYERS"));
    const col = colunasRateio(e, r);
    for (const [i, p] of r.players.entries()) {
      const bruto = e.players[i] ?? e.players[0]!;
      const chao = [
        ...(col.terrenoLoja && !p.ocupacaoAssumida ? [`ocupa ${num(p.terrenoLoja)} m²`] : []),
        ...(col.estac ? [`estac ${num(p.estac)} m²`] : []),
      ].join(" + ");
      L.push(
        `— ${p.nome}: ${num(p.construcao)} m²${chao ? ` · ${chao}` : ""} · ${pct(
          p.pctTerreno,
          1,
        )} do rateio${discreto ? "" : ` · taxa ${taxaCelula(p, rTk?.players[i] ?? null)} a.m.`}${
          mostraEntrega ? ` · entrega ${rotuloEntrega(p.entrega)}` : ""
        }${sist.coluna ? ` · sistema ${rotuloSistema(sistemaEfetivo(e, bruto))}` : ""}`,
      );
    }
  }

  if (doc.rateio) L.push("");

  /* --- terreno --- */
  const faixasT = faixasTerreno(e, r);
  if (faixasT && doc.terreno && !(proprio && !resumoTerrenos(e).varios)) {
    L.push(b("TERRENO"));
    if (!resumoTerrenos(e).varios) {
      L.push(
        `${num(e.areaTerreno)} m² · ${brl(r.terrenoTotal)}${
          r.precoTerrenoM2 === null ? "" : ` (${brl(r.precoTerrenoM2)}/m²)`
        }`,
      );
    } else {
      for (const f of faixasT) L.push(f.map((c) => `${c.rotulo}: ${c.valor}`).join(" · "));
    }
    L.push("");
  }

  /* --- propostas --- */
  const areaConstruida = r.players.reduce((s, p) => s + p.construcao, 0);
  const proposta = (titulo2: string, x: BtsResultado, sub?: string) => {
    const obra = x.obraLojaTotal + x.obraEstacTotal;
    const custoM2 = custoUniforme(x);
    L.push(b(titulo2));
    if (sub) L.push(sub);
    if (sist.uniforme) L.push(`Sistema construtivo: ${rotuloSistema(sist.uniforme)}`);
    L.push(
      `Obra: ${num(areaConstruida)} m²${custoM2 === null ? "" : ` × ${brl(custoM2)}/m²`}${
        x.obraEstacTotal > 0 ? " + estac." : ""
      } = ${brl(obra)}`,
    );
    if (custoM2 === null && doc.obraPorPlayer) {
      L.push(`Obra por player: ${x.players.map((p) => `${p.nome} ${brl(p.custoObra)}/m²`).join(" · ")}`);
    }
    const li = linhasInvestimento(e, x);
    if (li.terreno) L.push(`${li.terreno.rotulo}: ${brl(li.terreno.valor)}`);
    L.push(`${li.investimento.rotulo}: ${b(brl(li.investimento.valor))}`);
    L.push(
      `Aluguel mensal: ${b(brl(x.aluTotal))}${
        x.precoM2Total === null ? "" : ` (${brl(x.precoM2Total)}/m²)`
      }`,
    );
    for (const l of linhasVariavel(x)) L.push(`Composição: ${l}`);
    for (const l of linhasCenariosFat(x, !discreto && !proprio)) {
      L.push(`Acompanha o faturamento: ${l}`);
    }
    if (varios) {
      L.push(`Aluguéis: ${x.players.map((p) => `${p.nome} ${brl(p.aluguel)}`).join(" · ")}`);
    }
    if (e.prazoMeses > 0 && x.contrato !== null) {
      L.push(`Contrato ${num(e.prazoMeses)} meses: ${b(brl(x.contrato))}`);
    }
    L.push("");
  };

  if (rTk) {
    proposta("PROPOSTA 1 — SHELL", r);
    const cab2 = cabecalhoTk(e, false);
    proposta(
      cab2.titulo,
      rTk,
      entregaMista(e) && documentoDe(e).entregaPorPlayer ? cab2.subtitulo : undefined,
    );
  } else if (primarioEhTk(e)) {
    proposta("PROPOSTA — TURN KEY", r);
  } else {
    const pl = cabecalhoPorLocatario(e);
    if (pl) proposta(pl.titulo, r, pl.subtitulo);
    else proposta("PROPOSTA — SHELL", r);
  }

  /* --- condições --- */
  L.push(b("CONDIÇÕES"));
  const cond: string[] = celulasCondicoes(e, r, rTk ?? null, " ao ano").map(
    (c) => `${c.rotulo} ${c.valor}`,
  );
  cond.push(e.prazoMeses > 0 ? `Prazo ${num(e.prazoMeses)} meses` : "Prazo —");
  L.push(cond.join(" · "));

  if (!proprio && !discreto) {
    L.push(
      `${rTk ? "Shell — y" : "Y"}ield ${pct(r.yieldMensal, 2)} a.m. · ${pct(
        r.capComposto,
        1,
      )} a.a. (cap ${pct(r.capSimples, 1)} simples)`,
    );
    if (rTk) {
      L.push(
        `Turn Key — yield ${pct(rTk.yieldMensal, 2)} a.m. · ${pct(
          rTk.capComposto,
          1,
        )} a.a. (cap ${pct(rTk.capSimples, 1)} simples)`,
      );
    }
  }

  if (proprio && resumoTerrenos(e).valorProprio > 0) {
    L.push("");
    L.push(
      "Obs.: a remuneração considera o terreno por valor de referência acordado entre as partes.",
    );
  }

  return L.join("\n");
}
