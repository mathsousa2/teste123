// PNG da proposta BTS — desenhado em canvas 2×, sem biblioteca externa.
// Espelha a estrutura do PDF (BtsPropostaPrint). Números sempre do motor.
import {
  anosFmt,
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
  linhasVariavel,
  linhasCenariosFat,
  milFmt,
  type BtsEntrada,
  type BtsResultado,
} from "@/lib/tools/bts";
import {
  cabecalhoPorLocatario,
  cabecalhoTk,
  celulasCondicoes,
  faixasTerreno,
  linhasInvestimento,
  modoDiscreto,
  taxaCelula,
  taxaFmt,
} from "@/lib/tools/btsExport";
import { M_PATH, QUATRO_PATH, desenharPontosM4 } from "@/components/marca/MarcaM4";

const LARGURA = 620; // unidades de desenho (×2 = 1240 px)
const ESCALA = 2;
const MARGEM = 28;

// Identidade M4 (12/11/2026) — igual ao PDF (BtsPropostaPrint): marinho é a
// proposta Shell e a estrutura; verde M4 distingue a Turn Key.
const MARINHO = "#0F2E3D";
const VERDE = "#90D67C";
const CREME = "#F4F1EA";
const CREME_TK = "#EEF5EA";
const TINTA = "#1a1a1a";
const APOIO = "#555555";
const CINZA = "#888888";
const LINHA = "#ececec";
const BORDA = "#e5e5e5";

const F = (peso: number, tam: number) =>
  `${peso} ${tam}px "Manrope Variable", Manrope, system-ui, sans-serif`;
/** títulos e valores em destaque: Sora, como no site */
const FT = (peso: number, tam: number) =>
  `${peso} ${tam}px "Sora Variable", Sora, system-ui, sans-serif`;

type Ctx = CanvasRenderingContext2D;

function retangulo(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Quebra o texto na largura dada e devolve as linhas. */
function quebrar(ctx: Ctx, texto: string, largura: number): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual);
      atual = p;
    } else {
      atual = teste;
    }
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : [""];
}

/** Encolhe o texto até caber (para nomes longos em célula estreita). */
function caber(ctx: Ctx, texto: string, largura: number, peso: number, tam: number): number {
  let t = tam;
  while (t > 8) {
    ctx.font = F(peso, t);
    if (ctx.measureText(texto).width <= largura) break;
    t -= 0.5;
  }
  ctx.font = F(peso, t);
  return t;
}

function tituloSecao(ctx: Ctx, texto: string, y: number): number {
  ctx.fillStyle = MARINHO;
  ctx.font = F(700, 9);
  ctx.fillText(texto.toUpperCase(), MARGEM, y + 9);
  return y + 16;
}

type Celula = { rotulo: string; valor: string; flex?: number };

function faixa(ctx: Ctx, itens: Celula[], y: number, largura: number): number {
  const gap = 8;
  const total = itens.reduce((s, c) => s + (c.flex ?? 1), 0);
  const util = largura - gap * (itens.length - 1);
  const alturaCel = 40;
  let x = MARGEM;
  for (const c of itens) {
    const w = (util * (c.flex ?? 1)) / total;
    ctx.strokeStyle = BORDA;
    ctx.lineWidth = 1;
    retangulo(ctx, x, y, w, alturaCel, 6);
    ctx.stroke();
    ctx.fillStyle = CINZA;
    ctx.font = F(700, 7.5);
    ctx.fillText(c.rotulo.toUpperCase(), x + 9, y + 15);
    ctx.fillStyle = TINTA;
    caber(ctx, c.valor, w - 18, 700, 13);
    ctx.fillText(c.valor, x + 9, y + 31);
    x += w + gap;
  }
  return y + alturaCel;
}

function linhaChaveValor(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  esquerda: string,
  direita: string,
  opts: { topo?: string; pesoDir?: number; tamanho?: number; pesoEsq?: number } = {},
): number {
  if (opts.topo) {
    ctx.strokeStyle = opts.topo;
    ctx.lineWidth = opts.topo === TINTA ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  const tam = opts.tamanho ?? 9.5;
  ctx.fillStyle = opts.pesoEsq ? TINTA : APOIO;
  const tamEsq = caber(ctx, esquerda, w * 0.62, opts.pesoEsq ?? 500, tam);
  ctx.fillText(esquerda, x, y + 4 + tamEsq);
  ctx.fillStyle = TINTA;
  ctx.font = F(opts.pesoDir ?? 600, tam);
  ctx.textAlign = "right";
  ctx.fillText(direita, x + w, y + 4 + tam);
  ctx.textAlign = "left";
  return y + tam + 10;
}

function cartao(
  ctx: Ctx,
  e: BtsEntrada,
  r: BtsResultado,
  opts: {
    tk: boolean;
    varios: boolean;
    proprio: boolean;
    discreto: boolean;
    solo: boolean;
    x: number;
    y: number;
    w: number;
    mostraSistema?: boolean;
    mostraObraPorPlayer?: boolean;
  },
): number {
  const {
    tk,
    varios,
    proprio,
    discreto,
    solo,
    x,
    w,
    mostraSistema = true,
    mostraObraPorPlayer = true,
  } = opts;
  const cor = tk ? VERDE : MARINHO;
  const corValor = MARINHO;
  const custoM2 = custoUniforme(r);
  const areaConstruida = r.players.reduce((s, p) => s + p.construcao, 0);
  const obra = r.obraLojaTotal + r.obraEstacTotal;
  const soma = obra + r.terrenoTotal;
  const pctTerreno = soma > 0 ? r.terrenoTotal / soma : 0;

  // header colorido — o cartão Turn Key diz para quem é (cabecalhoTk), sem nota miúda
  const cabTk = tk ? cabecalhoTk(e, solo) : null;
  const alturaHeader = 34;
  ctx.fillStyle = cor;
  retangulo(ctx, x, opts.y, w, alturaHeader + 8, 8);
  ctx.fill();
  ctx.fillStyle = tk ? MARINHO : CREME;
  // proposta única com entregas fixas diferentes: o cartão diz quem recebe o quê
  const cabPl = !tk && solo ? cabecalhoPorLocatario(e) : null;
  const titulo = cabTk
    ? cabTk.titulo
    : cabPl
      ? cabPl.titulo
      : solo
        ? "PROPOSTA — ENTREGA SHELL"
        : "PROPOSTA 1 — SHELL";
  caber(ctx, titulo, w - 20, 800, 10.5);
  ctx.fillText(titulo, x + 10, opts.y + 15);
  ctx.fillStyle = tk ? "rgba(15,46,61,0.85)" : "rgba(244,241,234,0.9)";
  const def = cabTk
    ? cabTk.subtitulo
    : cabPl
      ? cabPl.subtitulo
      : "Entregue no cinza · acabamento do locatário";
  caber(ctx, def, w - 20, 500, 8);
  ctx.fillText(def, x + 10, opts.y + 27);

  let y = opts.y + alturaHeader + 10;
  const px = x + 10;
  const pw = w - 20;

  y = linhaChaveValor(
    ctx,
    px,
    y,
    pw,
    `Obra — ${num(areaConstruida)} m²${custoM2 === null ? "" : ` × ${brl(custoM2)}/m²`}${
      r.obraEstacTotal > 0 ? " + estac." : ""
    }`,
    brl(obra),
  );
  {
    const su = mostraSistema ? sistemaResumo(e).uniforme : null;
    if (su) {
      y = linhaChaveValor(ctx, px, y, pw, "Sistema construtivo", rotuloSistema(su), {
        topo: LINHA,
      });
    }
  }
  const li = linhasInvestimento(e, r);
  if (li.terreno)
    y = linhaChaveValor(ctx, px, y, pw, li.terreno.rotulo, brl(li.terreno.valor), { topo: LINHA });
  y = linhaChaveValor(ctx, px, y, pw, li.investimento.rotulo, brl(li.investimento.valor), {
    topo: TINTA,
    pesoEsq: 800,
    pesoDir: 800,
    tamanho: 11,
  });

  if (!proprio && soma > 0) {
    y += 4;
    const larguraT = pw * pctTerreno;
    ctx.fillStyle = MARINHO;
    retangulo(ctx, px, y, Math.max(0, larguraT), 7, 3.5);
    ctx.fill();
    ctx.fillStyle = VERDE;
    retangulo(ctx, px + larguraT, y, Math.max(0, pw - larguraT), 7, 3.5);
    ctx.fill();
    y += 7 + 11;
    ctx.fillStyle = "#666666";
    ctx.font = F(500, 8);
    ctx.fillText(`Terreno ${pct(pctTerreno, 1)}`, px, y);
    ctx.fillText(`Obra ${pct(1 - pctTerreno, 1)}`, px + 74, y);
    y += 6;
  }

  // bloco creme do aluguel
  y += 8;
  const comVar = r.players.filter((p) => p.pctBruto > 0 && p.faturamentoRef !== null);
  const alturaBloco = 62 + comVar.length * 12;
  ctx.fillStyle = tk ? CREME_TK : CREME;
  retangulo(ctx, px, y, pw, alturaBloco, 6);
  ctx.fill();
  ctx.textAlign = "center";
  const cx = px + pw / 2;
  ctx.fillStyle = CINZA;
  ctx.font = F(700, 7.5);
  ctx.fillText("ALUGUEL MENSAL", cx, y + 16);
  ctx.fillStyle = corValor;
  caber(ctx, brl(r.aluTotal), pw - 16, 700, 24);
  ctx.font = ctx.font.replace(/"Manrope Variable", Manrope/, '"Sora Variable", Sora');
  ctx.fillText(brl(r.aluTotal), cx, y + 42);
  let yv = y + 42;
  for (const p of comVar) {
    yv += 12;
    const t = `${varios ? `${p.nome}: ` : ""}${brl(p.parteFixa)} fixos + ${num(
      p.pctBruto,
      Number.isInteger(p.pctBruto) ? 0 : 1,
    )}% do bruto · a ${milFmt(p.faturamentoRef!)}/mês`;
    ctx.fillStyle = corValor;
    caber(ctx, t, pw - 12, 700, 9.5);
    ctx.fillText(t, cx, yv);
  }
  ctx.fillStyle = "#666666";
  const rodape =
    proprio || discreto
      ? r.precoM2Total === null
        ? "—"
        : `${brl(r.precoM2Total)}/m² construído`
      : `${r.precoM2Total === null ? "—" : `${brl(r.precoM2Total)}/m²`} · yield ${pct(
          r.yieldMensal,
          2,
        )} a.m. · ${pct(r.capComposto, 1)} a.a. (cap ${pct(r.capSimples, 1)} simples)`;
  caber(ctx, rodape, pw - 12, 500, 8.5);
  ctx.fillText(rodape, cx, yv + 14);
  ctx.textAlign = "left";
  y += alturaBloco;

  // fixo + % do bruto: a composição e, com cenários, quanto o aluguel acompanha o faturamento
  const lv = linhasVariavel(r);
  if (lv.length) {
    const blocos: [string, string[]][] = [
      ["O ALUGUEL ACOMPANHA O FATURAMENTO", linhasCenariosFat(r, !discreto && !proprio)],
    ];
    for (const [tit, linhas] of blocos) {
      if (!linhas.length) continue;
      y += 10;
      ctx.fillStyle = CINZA;
      ctx.font = F(700, 7.5);
      ctx.fillText(tit, px, y);
      y += 11;
      ctx.font = F(500, 8.5);
      ctx.fillStyle = "#555555";
      for (const l of linhas) {
        for (const linha of quebrar(ctx, l, pw)) {
          ctx.fillText(linha, px, y);
          y += 12;
        }
      }
      y -= 4;
    }
  }

  if (varios && custoM2 === null && mostraObraPorPlayer) {
    y += 10;
    ctx.fillStyle = CINZA;
    ctx.font = F(700, 7.5);
    ctx.fillText("OBRA POR PLAYER", px, y);
    y += 11;
    ctx.font = F(500, 8.5);
    ctx.fillStyle = "#555555";
    for (const linha of quebrar(
      ctx,
      r.players.map((p) => `${p.nome} ${brl(p.custoObra)}/m²`).join("  ·  "),
      pw,
    )) {
      ctx.fillText(linha, px, y);
      y += 12;
    }
    y -= 4;
  }

  if (varios) {
    y += 10;
    ctx.fillStyle = CINZA;
    ctx.font = F(700, 7.5);
    ctx.fillText("ALUGUÉIS", px, y);
    y += 11;
    ctx.font = F(500, 8.5);
    ctx.fillStyle = "#555555";
    for (const linha of quebrar(
      ctx,
      r.players.map((p) => `${p.nome} ${brl(p.aluguel)}`).join("  ·  "),
      pw,
    )) {
      ctx.fillText(linha, px, y);
      y += 12;
    }
    y -= 4;
  }

  if (e.prazoMeses > 0 && r.contrato !== null) {
    y += 8;
    y = linhaChaveValor(ctx, px, y, pw, `Contrato ${num(e.prazoMeses)} meses`, brl(r.contrato), {
      topo: LINHA,
      pesoDir: 800,
    });
  }

  return y + 10;
}

function desenhar(
  ctx: Ctx,
  e: BtsEntrada,
  r: BtsResultado,
  rTk: BtsResultado | null,
  titulo: string,
  subtitulo: string,
): number {
  const largura = LARGURA - MARGEM * 2;
  const varios = r.players.length > 1;
  const mostraEntrega = mostraEntregaDoc(e);
  const col = colunasRateio(e, r);
  const p0 = r.players[0];
  // algum terreno do investidor: a remuneração não sai (o valor de referência não se expõe)
  const proprio = resumoTerrenos(e).temProprio;
  const endereco = (e.endereco ?? "").trim();
  const discreto = modoDiscreto(e);
  const doc = documentoDe(e);
  const sist = doc.sistemaConstrutivo ? sistemaResumo(e) : { uniforme: null, coluna: false };

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  let y = MARGEM + 12;

  // marca: símbolo M4 (os mesmos paths do site) + «M4 Gestão Fitness» (sem «Ferramentas», 12/11)
  {
    const alturaSimbolo = 14;
    const esc = alturaSimbolo / 116; // o símbolo ocupa ~116 unidades de altura no desenho
    ctx.save();
    ctx.translate(MARGEM - 135 * esc, y - alturaSimbolo + 2 - 75 * esc);
    ctx.scale(esc, esc);
    ctx.fillStyle = MARINHO;
    ctx.fill(new Path2D(M_PATH));
    ctx.fillStyle = VERDE;
    ctx.fill(new Path2D(QUATRO_PATH));
    ctx.restore();
  }
  ctx.fillStyle = MARINHO;
  ctx.font = FT(700, 11);
  const m4 = "M4 Gestão Fitness";
  const xTexto = MARGEM + 22;
  ctx.fillText(m4, xTexto, y);
  ctx.fillStyle = "#7d8e92";
  ctx.font = F(700, 8.5);
  ctx.textAlign = "right";
  ctx.fillText("BUILT TO SUIT", LARGURA - MARGEM, y);
  ctx.textAlign = "left";
  y += 22;

  // capa — o texto deixa à direita o lugar da escada de pontos (kit oficial, 12/11)
  const larguraCapa = largura - 64;
  ctx.fillStyle = MARINHO;
  ctx.font = FT(700, 26);
  for (const linha of quebrar(ctx, titulo, larguraCapa)) {
    ctx.fillText(linha, MARGEM, y + 20);
    y += 30;
  }
  ctx.fillStyle = APOIO;
  ctx.font = F(500, 10.5);
  ctx.fillText(subtitulo, MARGEM, y + 10);
  y += 16;
  if (endereco) {
    ctx.font = F(500, 12);
    for (const linha of quebrar(ctx, endereco, larguraCapa)) {
      ctx.fillText(linha, MARGEM, y + 10);
      y += 15;
    }
  }
  y += 8;
  // escada de pontos do kit oficial, sobre o pedaço verde do filete
  {
    const lp = 46;
    desenharPontosM4(ctx, MARGEM + largura - lp, y - 1 - lp * (1072 / 1092), lp, VERDE);
  }
  // filete marinho → verde (o mesmo «encontro» da home)
  ctx.fillStyle = MARINHO;
  ctx.fillRect(MARGEM, y, largura * 0.84, 3);
  ctx.fillStyle = VERDE;
  ctx.fillRect(MARGEM + largura * 0.84, y, largura * 0.16, 3);
  y += 20;

  // locatário / rateio — rateio desligado não apaga quem são os locatários nem quanto constroem
  if (!doc.rateio) {
    if (varios) {
      y = tituloSecao(ctx, "Locatários", y);
      y = faixa(
        ctx,
        r.players.map((p) => ({
          rotulo: mostraEntrega ? `${p.nome} · ${rotuloEntrega(p.entrega)}` : p.nome,
          valor: `${num(p.construcao)} m²`,
        })),
        y,
        largura,
      );
      y += 18;
    }
  } else if (!varios && p0) {
    y = tituloSecao(ctx, "Locatário", y);
    y = faixa(
      ctx,
      [
        { rotulo: "Nome", valor: p0.nome, flex: 1.6 },
        { rotulo: "Construção", valor: `${num(p0.construcao)} m²` },
        ...(discreto
          ? []
          : [
              { rotulo: "Taxa", valor: `${taxaFmt(p0.taxa)} a.m.` },
              { rotulo: "Retorno", valor: `${pct(p0.retornoAno, 1)} ao ano` },
            ]),
      ],
      y,
      largura,
    );
  } else {
    y = tituloSecao(ctx, "Rateio entre players", y);
    const colunas: { titulo: string; flex: number; dir: boolean }[] = [
      { titulo: "Player", flex: 1.8, dir: false },
      { titulo: "Construção", flex: 1, dir: true },
      ...(col.terrenoLoja
        ? [{ titulo: e.temEstac ? "Terreno (loja)" : "Ocupação", flex: 1.1, dir: true }]
        : []),
      ...(col.estac ? [{ titulo: "Estac.", flex: 0.8, dir: true }] : []),
      { titulo: "% do rateio", flex: 1, dir: true },
      ...(discreto ? [] : [{ titulo: "Taxa a.m.", flex: 0.9, dir: true }]),
      ...(mostraEntrega ? [{ titulo: "Entrega", flex: 0.9, dir: true }] : []),
      ...(sist.coluna ? [{ titulo: "Sistema", flex: 1.1, dir: true }] : []),
    ];
    const total = colunas.reduce((s, c) => s + c.flex, 0);
    const xs: number[] = [];
    let acc = MARGEM;
    for (const c of colunas) {
      xs.push(acc);
      acc += (largura * c.flex) / total;
    }
    const fim = (i: number) => (i + 1 < xs.length ? xs[i + 1]! : MARGEM + largura) - 4;

    ctx.fillStyle = CINZA;
    ctx.font = F(700, 7.5);
    colunas.forEach((c, i) => {
      ctx.textAlign = c.dir ? "right" : "left";
      ctx.fillText(c.titulo.toUpperCase(), c.dir ? fim(i) : xs[i]!, y + 8);
    });
    ctx.textAlign = "left";
    y += 13;
    ctx.strokeStyle = "#d5d5d5";
    ctx.beginPath();
    ctx.moveTo(MARGEM, y);
    ctx.lineTo(MARGEM + largura, y);
    ctx.stroke();
    y += 4;

    r.players.forEach((p, idx) => {
      const vals = [
        p.nome,
        `${num(p.construcao)} m²`,
        ...(col.terrenoLoja ? [p.ocupacaoAssumida ? "—" : `${num(p.terrenoLoja)} m²`] : []),
        ...(col.estac ? [`${num(p.estac)} m²`] : []),
        pct(p.pctTerreno, 1),
        ...(discreto ? [] : [taxaCelula(p, rTk?.players[idx] ?? null)]),
        ...(mostraEntrega
          ? [rotuloEntrega(entregaEfetiva(e, e.players[idx] ?? e.players[0]!))]
          : []),
        ...(sist.coluna ? [rotuloSistema(sistemaEfetivo(e, e.players[idx] ?? e.players[0]!))] : []),
      ];
      colunas.forEach((c, i) => {
        ctx.fillStyle = TINTA;
        const larguraCol = fim(i) - xs[i]!;
        caber(ctx, vals[i]!, larguraCol, i === 0 ? 700 : 500, 10);
        ctx.textAlign = c.dir ? "right" : "left";
        ctx.fillText(vals[i]!, c.dir ? fim(i) : xs[i]!, y + 11);
      });
      ctx.textAlign = "left";
      y += 16;
      ctx.strokeStyle = "#eeeeee";
      ctx.beginPath();
      ctx.moveTo(MARGEM, y);
      ctx.lineTo(MARGEM + largura, y);
      ctx.stroke();
      y += 3;
    });
  }
  if (doc.rateio) y += 18;

  // terreno
  const faixasT: Celula[][] | null = faixasTerreno(e, r);
  if (faixasT && doc.terreno) {
    y = tituloSecao(ctx, faixasT.length > 1 ? "Terrenos" : "Terreno", y);
    faixasT.forEach((f, i) => {
      if (i) y += 6;
      y = faixa(ctx, f, y, largura);
    });
    y += 18;
  }

  // propostas
  y = tituloSecao(ctx, rTk ? "As duas propostas de entrega" : "A proposta", y);
  if (rTk) {
    const gap = 14;
    const w = (largura - gap) / 2;
    const y1 = cartao(ctx, e, r, {
      tk: false,
      varios,
      proprio,
      discreto,
      solo: false,
      x: MARGEM,
      y,
      w,
      mostraSistema: doc.sistemaConstrutivo,
      mostraObraPorPlayer: doc.obraPorPlayer,
    });
    const y2 = cartao(ctx, e, rTk, {
      tk: true,
      varios,
      proprio,
      discreto,
      solo: false,
      x: MARGEM + w + gap,
      y,
      w,
      mostraSistema: doc.sistemaConstrutivo,
      mostraObraPorPlayer: doc.obraPorPlayer,
    });
    const fim = Math.max(y1, y2);
    ctx.strokeStyle = MARINHO;
    ctx.lineWidth = 1.5;
    retangulo(ctx, MARGEM, y, w, fim - y, 8);
    ctx.stroke();
    ctx.strokeStyle = VERDE;
    retangulo(ctx, MARGEM + w + gap, y, w, fim - y, 8);
    ctx.stroke();
    ctx.lineWidth = 1;
    y = fim;
  } else {
    const tk = primarioEhTk(e);
    const fim = cartao(ctx, e, r, {
      tk,
      varios,
      proprio,
      discreto,
      solo: true,
      x: MARGEM,
      y,
      w: largura,
      mostraSistema: doc.sistemaConstrutivo,
      mostraObraPorPlayer: doc.obraPorPlayer,
    });
    ctx.strokeStyle = tk ? VERDE : MARINHO;
    ctx.lineWidth = 1.5;
    retangulo(ctx, MARGEM, y, largura, fim - y, 8);
    ctx.stroke();
    ctx.lineWidth = 1;
    y = fim;
  }
  y += 18;

  // nota do terreno próprio
  if (proprio && resumoTerrenos(e).valorProprio > 0) {
    ctx.fillStyle = "#777777";
    ctx.font = `italic 500 9px "Manrope Variable", Manrope, system-ui, sans-serif`;
    ctx.textAlign = "center";
    for (const linha of quebrar(
      ctx,
      "A remuneração mensal considera, além da obra, o terreno, por valor de referência acordado entre as partes.",
      largura,
    )) {
      ctx.fillText(linha, LARGURA / 2, y);
      y += 12;
    }
    ctx.textAlign = "left";
    y += 8;
  }

  // condições
  const condicoes: Celula[] = celulasCondicoes(e, r, rTk, " ao ano");
  condicoes.push({
    rotulo: "Prazo",
    valor: e.prazoMeses > 0 ? `${num(e.prazoMeses)} meses (${anosFmt(e.prazoMeses)})` : "—",
  });
  y = tituloSecao(ctx, rTk ? "Condições comuns às duas propostas" : "Condições", y);
  y = faixa(ctx, condicoes, y, largura);
  y += 22;

  // rodapé
  ctx.strokeStyle = BORDA;
  ctx.beginPath();
  ctx.moveTo(MARGEM, y);
  ctx.lineTo(MARGEM + largura, y);
  ctx.stroke();
  ctx.fillStyle = "#8a8a8a";
  ctx.font = F(500, 8.5);
  ctx.fillText(
    "Simulação de locação na modalidade built to suit — valores indicativos, sujeitos a contrato. · M4 Gestão Fitness",
    MARGEM,
    y + 14,
  );

  return y + 14 + MARGEM;
}

export const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || "proposta";

async function carregarFontes() {
  if (typeof document === "undefined" || !document.fonts) return;
  const pesos = ["500 10px", "600 10px", "700 10px", "800 10px", "italic 500 10px"];
  await Promise.all(
    pesos.flatMap((p) => [
      document.fonts.load(`${p} "Manrope Variable"`).catch(() => undefined),
      document.fonts.load(`${p} "Sora Variable"`).catch(() => undefined),
    ]),
  );
}

/** Desenha a proposta e devolve o canvas pronto (usado no download e nos testes). */
export async function renderPropostaCanvas(
  e: BtsEntrada,
  r: BtsResultado,
  opts: { titulo: string; subtitulo: string; rTk?: BtsResultado | null },
): Promise<HTMLCanvasElement | null> {
  await carregarFontes();
  const rTk = opts.rTk ?? null;

  const medir = document.createElement("canvas");
  medir.width = LARGURA;
  medir.height = 4000;
  const mctx = medir.getContext("2d");
  if (!mctx) return null;
  const altura = Math.ceil(desenhar(mctx, e, r, rTk, opts.titulo, opts.subtitulo));

  const canvas = document.createElement("canvas");
  canvas.width = LARGURA * ESCALA;
  canvas.height = altura * ESCALA;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(ESCALA, ESCALA);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, LARGURA, altura);
  desenhar(ctx, e, r, rTk, opts.titulo, opts.subtitulo);
  return canvas;
}

/** Nome do arquivo PNG a partir do título. */
export const nomeArquivoPng = (titulo: string) => `Proposta-${slug(titulo)}.png`;

/** Dispara o download de um canvas já renderizado. */
export function baixarCanvasPng(
  canvas: HTMLCanvasElement,
  titulo: string,
  avisar?: (msg: string) => void,
  aoBaixar?: () => void,
): void {
  canvas.toBlob((blob) => {
    if (!blob) {
      avisar?.("Não deu para gerar a imagem.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivoPng(titulo);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    aoBaixar?.();
  }, "image/png");
}

/** Gera e baixa o PNG da proposta. */
export async function baixarPropostaPng(
  e: BtsEntrada,
  r: BtsResultado,
  opts: { titulo: string; subtitulo: string; rTk?: BtsResultado | null },
  avisar?: (msg: string) => void,
): Promise<void> {
  const canvas = await renderPropostaCanvas(e, r, opts);
  if (!canvas) {
    avisar?.("Este navegador não deixou desenhar a imagem.");
    return;
  }
  baixarCanvasPng(canvas, opts.titulo, avisar);
}
