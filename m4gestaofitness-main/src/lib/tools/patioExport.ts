// Exportações do pátio: WhatsApp, texto simples, planilha CSV e imagem PNG.
// O PDF é impresso pelo navegador (window.print) na própria tela.

import { agrupar, tituloGrupo, type Linha } from "./patioAnalise";
import { M_PATH, QUATRO_PATH, desenharPontosM4 } from "@/components/marca/MarcaM4";
import { logoDaMarca, tamanhoLogo, ESPACO_TITULO, type ModoLogo } from "@/lib/marcas/logos";
import { SETOR_LABEL } from "./patioCatalog";
import { M2_POR_ESTACAO } from "./patio";

export type CabecalhoExport = {
  projeto: string;
  opcao: string | null;
  filtro: string | null;
  data: string;
  /** Marcas escolhidas na folha "Exportar" — recorte que vale só na exportação. */
  marcas?: string[];
};

function slug(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

/** Pedaço de marca do nome do arquivo: "buckler", "buckler-technogym" ou "3-marcas". */
export function trechoMarcas(marcas: string[] | undefined): string {
  if (!marcas || !marcas.length) return "";
  const junto = marcas.map(slug).filter(Boolean).join("-");
  if (!junto) return "";
  if (marcas.length > 2 || junto.length > 40) return `${marcas.length}-marcas`;
  return junto;
}

/** Frase da folha "Exportar": diz o que efetivamente vai sair. */
export function descricaoRecorte(cab: CabecalhoExport): string {
  const marcas = cab.marcas?.length ? cab.marcas.join(", ") : null;
  if (cab.filtro && marcas)
    return `Sai com o filtro aplicado: ${cab.filtro} · Marca escolhida: ${marcas}`;
  if (marcas) return `Sai só com: ${marcas}`;
  if (cab.filtro) return `Sai com o filtro aplicado: ${cab.filtro}`;
  return "Sai com o pátio inteiro.";
}

export function hojeTexto(): string {
  return new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export type Resumo = { estacoes: number; modelos: number; salaoM2: number };

export function resumoDeLinhas(linhas: Linha[]): Resumo {
  const estacoes = linhas.reduce((a, l) => a + l.item.qtd, 0);
  const modelos = new Set(linhas.map((l) => l.item.equip_id)).size;
  return { estacoes, modelos, salaoM2: Math.round(estacoes * M2_POR_ESTACAO) };
}

function nomeDe(l: Linha): string {
  return l.equip?.nome ?? "Equipamento fora do catálogo";
}

function codigoDe(l: Linha): string {
  return l.equip?.codigo ?? "—";
}

function baixar(conteudo: BlobPart, nome: string, tipo: string) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function nomeArquivo(cab: CabecalhoExport, ext: string): string {
  const base = [cab.projeto, cab.opcao].filter(Boolean).join(" - ");
  const limpo = slug(base) || "projeto";
  const marca = trechoMarcas(cab.marcas);
  return `patio-${limpo}${marca ? `-${marca}` : ""}.${ext}`;
}

/* ---------------------------------------------------------------- WhatsApp */

export function textoWhatsapp(linhas: Linha[], cab: CabecalhoExport, orfas: Linha[]): string {
  const out: string[] = [`*${cab.projeto.toUpperCase()}*`];
  if (cab.opcao) out.push(`_${cab.opcao}_`);
  if (cab.filtro) out.push(`Filtro: ${cab.filtro}`);
  out.push(cab.data, "");
  for (const g of agrupar(linhas)) {
    out.push(`*${tituloGrupo(g)}*`);
    for (const l of g.itens)
      out.push(`• ${l.item.qtd}x ${nomeDe(l)}${l.equip?.codigo ? ` (${l.equip.codigo})` : ""}`);
    out.push("");
  }
  if (orfas.length) {
    out.push("*Fora do catálogo*");
    for (const l of orfas) out.push(`• ${l.item.qtd}x ${l.item.equip_id}`);
    out.push("");
  }
  const r = resumoDeLinhas(linhas.concat(orfas));
  out.push(
    cab.marcas?.length
      ? `*Total:* ${r.estacoes} estações · ${plural(r.modelos, "modelo")}`
      : `*Total:* ${r.estacoes} estações · ${r.modelos} modelos distintos · pede ≈ ${r.salaoM2} m² de salão`,
  );
  return out.join("\n");
}

/* ------------------------------------------------------------ texto simples */

export function textoSimples(linhas: Linha[], cab: CabecalhoExport, orfas: Linha[]): string {
  const out: string[] = [];
  out.push(cab.projeto.toUpperCase());
  if (cab.opcao) out.push(cab.opcao);
  if (cab.filtro) out.push(`Filtro: ${cab.filtro}`);
  out.push(cab.data, "");
  const col = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s.padEnd(n));
  for (const g of agrupar(linhas)) {
    out.push(tituloGrupo(g).toUpperCase());
    out.push("-".repeat(72));
    for (const l of g.itens) {
      out.push(`${col(codigoDe(l), 16)} ${String(l.item.qtd).padStart(3)}  ${nomeDe(l)}`);
    }
    out.push("");
  }
  if (orfas.length) {
    out.push("FORA DO CATÁLOGO");
    out.push("-".repeat(72));
    for (const l of orfas)
      out.push(`${col(l.item.equip_id, 16)} ${String(l.item.qtd).padStart(3)}`);
    out.push("");
  }
  const r = resumoDeLinhas(linhas.concat(orfas));
  out.push("=".repeat(72));
  out.push(
    cab.marcas?.length
      ? `${plural(r.modelos, "modelo")} · ${r.estacoes} estações`
      : `${r.modelos} modelos distintos · pede ≈ ${r.salaoM2} m² de salão · ${r.estacoes} estações`,
  );
  return out.join("\n");
}

/* -------------------------------------------------------------------- CSV */

export function baixarCsv(linhas: Linha[], cab: CabecalhoExport, orfas: Linha[]) {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const linhasCsv: string[] = [];
  linhasCsv.push(
    [
      "Código",
      "Quantidade",
      "Equipamento",
      "Marca",
      "Linha",
      "Setor",
      "Comprimento (cm)",
      "Largura (cm)",
      "Grupos musculares",
      "Origem",
      "Projeto",
      "Opção",
      "Data",
    ]
      .map(esc)
      .join(";"),
  );
  const setorLabel: Record<string, string> = SETOR_LABEL; // nomes do Care (23/11)
  for (const l of linhas.concat(orfas)) {
    const e = l.equip;
    linhasCsv.push(
      [
        e?.codigo ?? "",
        l.item.qtd,
        e?.nome ?? `fora do catálogo (${l.item.equip_id})`,
        e?.marca ?? "",
        e?.linha ?? "",
        e ? (setorLabel[e.setor] ?? e.setor) : "",
        l.comprimento_cm ?? "",
        l.largura_cm ?? "",
        e?.grupos.join(", ") ?? "",
        e ? (e.origem === "care" ? "Catálogo M4 Zelo" : "Próprio do projeto") : "",
        cab.projeto,
        cab.opcao ?? "",
        cab.data,
      ]
        .map(esc)
        .join(";"),
    );
  }
  const conteudo = "\uFEFF" + linhasCsv.join("\r\n");
  baixar(conteudo, nomeArquivo(cab, "csv"), "text/csv;charset=utf-8");
}

/* --------------------------------------------------------------- imagem PNG */

/** teto conservador de altura de canvas aceito pelos navegadores (iOS inclusive) */
const CANVAS_MAX_PX = 8192;

/** «1 modelo», «28 modelos». */
export function plural(n: number, palavra: string): string {
  return `${n} ${palavra}${n === 1 ? "" : "s"}`;
}

/** Resolve a foto de uma linha (URL já assinada) — a rota entrega isso pronto. */
export type FotoDeLinha = (l: Linha) => string | null;

/** Carrega com CORS; nunca rejeita — falha vira null e o PNG segue sem a foto. */
function carregarImagem(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") return resolve(null);
    const img = new Image();
    let pronto = false;
    const fim = (v: HTMLImageElement | null) => {
      if (pronto) return;
      pronto = true;
      clearTimeout(t);
      resolve(v);
    };
    const t = setTimeout(() => fim(null), 8000);
    img.crossOrigin = "anonymous"; // obrigatório antes do src: senão o canvas contamina
    img.onload = () => fim(img);
    img.onerror = () => fim(null);
    img.src = url;
  });
}

function caminhoArredondado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function baixarPng(
  linhas: Linha[],
  cab: CabecalhoExport,
  orfas: Linha[],
  avisar?: (msg: string) => void,
  fotoDe?: FotoDeLinha,
  modoLogo: ModoLogo = "original",
  codigo: "destaque" | "discreto" = "destaque",
) {
  const discreto = codigo === "discreto";
  const aviso = (m: string) => avisar?.(m);
  const grupos = agrupar(linhas);
  const L = 1000;
  const margem = 56;
  const alturaGrupo = 54;
  const THUMB = 38;

  // estrutura (23/11): tipo (aba) › marca (logo, uma vez) › linha (subtítulo) › máquinas recuadas
  const nTipos = new Set(grupos.map((g) => g.setor)).size;
  const nMarcas = new Set(grupos.map((g) => `${g.setor}|${g.marca}`)).size;
  const ALT_TIPO = 82;
  const ALT_MARCA = 68;
  const ALT_LINHA = 40;
  const alturaTotal = (alturaLinha: number) => {
    let a = 248; // faixa M4 + título do projeto no off-white (12/11)
    a += nTipos * ALT_TIPO + nMarcas * ALT_MARCA;
    for (const g of grupos) a += ALT_LINHA + g.itens.length * alturaLinha + 12;
    if (orfas.length) a += alturaGrupo + orfas.length * alturaLinha + 16;
    return a + 110;
  };

  // 1) tenta com foto reduzindo a escala; 2) cai para a versão sem foto; 3) desiste
  let comFoto = !!fotoDe;
  let alturaLinha = comFoto ? 46 : 30;
  let altura = alturaTotal(alturaLinha);
  let escala = 2;
  while (escala > 1 && altura * escala > CANVAS_MAX_PX) escala -= 0.5;
  if (altura * escala > CANVAS_MAX_PX && comFoto) {
    comFoto = false;
    alturaLinha = 30;
    altura = alturaTotal(alturaLinha);
    escala = 2;
    while (escala > 1 && altura * escala > CANVAS_MAX_PX) escala -= 0.5;
    if (altura * escala <= CANVAS_MAX_PX) {
      aviso(
        "Lista grande demais para sair com fotos — gerei a versão sem fotos. Use o PDF para ter as fotos.",
      );
    }
  }
  if (altura * escala > CANVAS_MAX_PX) {
    aviso("Lista grande demais para virar imagem. Use o PDF ou aplique um filtro.");
    return;
  }

  // carrega as fotos ANTES de desenhar (o canvas é síncrono)
  const imagens = new Map<string, HTMLImageElement>();
  if (comFoto && fotoDe) {
    const urls = new Set<string>();
    for (const l of linhas.concat(orfas)) {
      const u = fotoDe(l);
      if (u) urls.add(u);
    }
    const carregadas = await Promise.all(
      [...urls].map(async (u) => [u, await carregarImagem(u)] as const),
    );
    for (const [u, img] of carregadas) if (img) imagens.set(u, img);
  }

  // logos das marcas: mesmos arquivos do site (mesma origem, o canvas não contamina)
  const logos = new Map<string, HTMLImageElement>();
  if (modoLogo !== "texto") {
    const srcs = new Set<string>();
    for (const g of grupos) {
      const lg = logoDaMarca(g.marca);
      if (lg) srcs.add(lg.claro.src);
    }
    const carregados = await Promise.all(
      [...srcs].map(async (u) => [u, await carregarImagem(u)] as const),
    );
    for (const [u, img] of carregados) if (img) logos.set(u, img);
  }

  const canvas = document.createElement("canvas");
  canvas.width = L * escala;
  canvas.height = altura * escala;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    aviso("Este navegador não deixou desenhar a imagem.");
    return;
  }
  ctx.scale(escala, escala);

  // Identidade M4 (12/11/2026): cores FIXAS da marca, não do tema da tela —
  // a imagem é a mesma em modo claro ou escuro (antes lia o tema e caía no
  // preto com vermelho antigo). Off-white da marca de fundo (o Gustavo achou o
  // marinho pesado, 12/11), marinho no texto, verde M4 só na faixa e no símbolo.
  // Fundo #E5E1DA = claro de FUNDO da paleta oficial do designer (12/11; antes
  // #F4F1EA, que na paleta é o claro de texto sobre o escuro).
  const bg = "#E5E1DA";
  const fg = "#0F2E3D";
  const muted = "#4F6368"; // 4,86:1 sobre o fundo #E5E1DA
  const mutedBg = "#DBD6CC"; // um degrau abaixo do fundo (o mesmo muted da área)
  const brand = "#90D67C";
  const borda = "#CDC7BA";
  const SORA = '"Sora Variable", Sora, system-ui, sans-serif';
  const MANROPE = '"Manrope Variable", Manrope, system-ui, sans-serif';
  if (typeof document !== "undefined" && document.fonts) {
    await Promise.all(
      ["500", "600", "700", "800"].flatMap((p) => [
        document.fonts.load(`${p} 14px "Manrope Variable"`).catch(() => undefined),
        document.fonts.load(`${p} 14px "Sora Variable"`).catch(() => undefined),
      ]),
    );
  }

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, L, altura);
  // cabeçalho M4 em marinho (Gustavo, 12/11: «pra não ficar off-white no
  // documento todo»), fechado pelo filete marinho → verde; a lista segue no
  // off-white.
  // a faixa leva só a MARCA; o projeto é o título do documento, no off-white
  const CAB = 76;
  const creme = "#F4F1EA";
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, L, CAB + 5);
  ctx.fillStyle = brand;
  ctx.fillRect(L * 0.84, CAB, L * 0.16, 5);
  // escada de pontos do kit oficial (12/11), no canto da faixa
  desenharPontosM4(ctx, L - margem - 54, 11, 54, brand);

  // linha da MARCA em destaque (Gustavo, 12/11: a marca miúda «não passa
  // credibilidade»): símbolo M4 grande + «M4 Gestão Fitness» em Sora creme;
  // a ferramenta vai à direita, como assinatura da seção.
  {
    const alt = 32;
    const esc = alt / 114.1;
    ctx.save();
    ctx.translate(margem - 135.2 * esc, 24 - 75.5 * esc);
    ctx.scale(esc, esc);
    ctx.fillStyle = creme;
    ctx.fill(new Path2D(M_PATH));
    ctx.fillStyle = brand;
    ctx.fill(new Path2D(QUATRO_PATH));
    ctx.restore();
  }
  ctx.fillStyle = creme;
  ctx.font = `700 21px ${SORA}`;
  ctx.fillText("M4 Gestão Fitness", margem + 50, 48);
  // (12/11) sem «Ferramentas · Pátio» — nome interno do M4; quem recebe lê
  // o TIPO do documento, no rótulo acima do título

  ctx.fillStyle = muted;
  ctx.font = `700 11px ${MANROPE}`;
  ctx.fillText("LISTA DE EQUIPAMENTOS", margem, 110);
  let y = 144;
  ctx.fillStyle = fg;
  ctx.font = `700 30px ${SORA}`;
  ctx.fillText(cab.projeto, margem, y);
  y += 25;
  ctx.fillStyle = muted;
  ctx.font = `500 13px ${MANROPE}`;
  const sub = [
    cab.marcas?.length ? cab.marcas.join(", ") : null, // recorte por marca no cabeçalho
    cab.opcao,
    cab.filtro ? `Filtro: ${cab.filtro}` : null,
    cab.data,
  ]
    .filter(Boolean)
    .join("  ·  ");
  ctx.fillText(sub, margem, y);
  y += 30;

  // código discreto: sem coluna de código; a foto e o nome vêm para a esquerda
  // máquinas recuadas sob a marca (F3, 23/11)
  const RECUO = 24;
  const xCod = margem + RECUO;
  const xFoto = discreto ? xCod : xCod + 150;
  const xNome = comFoto ? xFoto + THUMB + 14 : discreto ? xCod + 40 : xCod + 180;

  const desenhaFoto = (l: Linha, topo: number) => {
    const x = xFoto;
    const url = fotoDe ? fotoDe(l) : null;
    const img = url ? imagens.get(url) : null;
    ctx.save();
    caminhoArredondado(ctx, x, topo, THUMB, THUMB, 6);
    if (img) {
      ctx.clip();
      // cobre o quadrado sem distorcer
      const escalaImg = Math.max(THUMB / img.width, THUMB / img.height);
      const w = img.width * escalaImg;
      const h = img.height * escalaImg;
      ctx.drawImage(img, x + (THUMB - w) / 2, topo + (THUMB - h) / 2, w, h);
    } else {
      ctx.fillStyle = mutedBg;
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = muted;
      ctx.font = "600 7px ui-monospace, monospace";
      ctx.textAlign = "center";
      const codigo = (l.equip?.codigo ?? l.item.equip_id).slice(0, 10);
      ctx.fillText(codigo, x + THUMB / 2, topo + THUMB / 2 + 3, THUMB - 4);
      ctx.textAlign = "left";
    }
    ctx.restore();
  };

  /** «40 unidades» à direita do título do grupo (23/11). */
  const totalDoGrupo = (itens: Linha[], base: number) => {
    const n = itens.reduce((t, l) => t + (l.item.qtd || 0), 0);
    ctx.save();
    ctx.fillStyle = muted;
    ctx.font = `700 12px ${MANROPE}`;
    ctx.textAlign = "right";
    ctx.fillText(plural(n, "unidade"), L - margem, base);
    ctx.restore();
  };

  const escreveGrupo = (titulo: string, itens: Linha[], destaque: boolean) => {
    ctx.fillStyle = destaque ? "#8A5A00" : fg; // âmbar escuro = aviso (fora do catálogo), 5,6:1
    ctx.font = `700 14px ${MANROPE}`;
    ctx.fillText(titulo.toUpperCase(), margem, y + 20);
    if (!destaque) totalDoGrupo(itens, y + 20);
    y += alturaGrupo - 18;
    ctx.strokeStyle = borda;
    ctx.beginPath();
    ctx.moveTo(margem, y);
    ctx.lineTo(L - margem, y);
    ctx.stroke();
    y += 8;
    escreveItens(itens);
  };

  const escreveItens = (itens: Linha[]) => {
    for (const l of itens) {
      const base = y + (alturaLinha - 12) / 2;
      if (!discreto) {
        // código em destaque: é o que o fabricante procura (23/11)
        ctx.fillStyle = fg;
        ctx.font = "700 13px ui-monospace, monospace";
        ctx.fillText(l.equip?.codigo ?? l.item.equip_id.slice(0, 18), xCod, base + 6);
      }
      if (comFoto) desenhaFoto(l, y + (alturaLinha - THUMB) / 2);
      ctx.fillStyle = fg;
      ctx.font = `600 14px ${MANROPE}`;
      if (discreto && l.equip?.codigo) {
        // nome um pouco acima e o código pequeno e cinza embaixo
        ctx.fillText(nomeDe(l), xNome, base + 1);
        ctx.fillStyle = muted;
        ctx.font = "500 11px ui-monospace, monospace";
        ctx.fillText(l.equip.codigo, xNome, base + 15);
        ctx.fillStyle = fg;
      } else {
        ctx.fillText(nomeDe(l), xNome, base + 6);
      }
      ctx.font = `800 15px ${MANROPE}`;
      ctx.textAlign = "right";
      ctx.fillText(String(l.item.qtd), L - margem, base + 6);
      ctx.textAlign = "left";
      y += alturaLinha;
    }
    y += 16;
  };

  // O título do PNG é 14 px (o do PDF é 11): o espaço do logo cresce na mesma proporção.
  const K = 14 / 11;
  const ESPACO_PNG = {
    area: ESPACO_TITULO.area * K * K,
    larguraMax: ESPACO_TITULO.larguraMax * K,
    alturaMax: ESPACO_TITULO.alturaMax * K,
  };
  const CAIXA_PNG = ESPACO_TITULO.caixa[0] * K;

  /** Desenha o logo no espaço fixo; devolve false se não deu (aí sai o texto). */
  const desenhaLogo = (marca: string, topo: number, espaco = ESPACO_PNG): boolean => {
    const lg = logoDaMarca(marca);
    const img = lg ? logos.get(lg.claro.src) : undefined;
    if (!lg || !img) return false;
    const t = tamanhoLogo(lg.claro.aspecto, lg.otico, espaco);
    const yLogo = topo - t.altura / 2;
    if (modoLogo === "marinho" && !lg.semSilhueta) {
      // silhueta: pinta o desenho de marinho num canvas à parte, na resolução final
      const off = document.createElement("canvas");
      off.width = Math.ceil(t.largura * escala);
      off.height = Math.ceil(t.altura * escala);
      const o = off.getContext("2d");
      if (!o) return false;
      o.drawImage(img, 0, 0, off.width, off.height);
      o.globalCompositeOperation = "source-in";
      o.fillStyle = fg;
      o.fillRect(0, 0, off.width, off.height);
      ctx.drawImage(off, margem, yLogo, t.largura, t.altura);
    } else {
      ctx.drawImage(img, margem, yLogo, t.largura, t.altura);
    }
    return true;
  };

  const ESPACO_MARCA = { area: 2400 * K * K, larguraMax: 150 * K, alturaMax: 34 * K };
  const totaisTxt = (ls: Linha[]) => {
    const un = ls.reduce((t, l) => t + (l.item.qtd || 0), 0);
    return `${plural(un, "unidade")} · ${plural(ls.length, "modelo")}`;
  };
  const textoDireita = (txt: string, base: number, cor = muted, fonte = `700 12px ${MANROPE}`) => {
    ctx.save();
    ctx.fillStyle = cor;
    ctx.font = fonte;
    ctx.textAlign = "right";
    ctx.fillText(txt, L - margem, base);
    ctx.restore();
  };

  grupos.forEach((g, gi) => {
    const novoTipo = gi === 0 || grupos[gi - 1].setor !== g.setor;
    const novaMarca = novoTipo || grupos[gi - 1].marca !== g.marca;

    if (novoTipo) {
      // aba marinho do tamanho do nome, encaixada num filete até a margem
      y += gi === 0 ? 10 : 28;
      const nome = (SETOR_LABEL[g.setor] ?? g.setor).toUpperCase();
      ctx.font = `700 13px ${SORA}`;
      const w = ctx.measureText(nome).width + 36;
      const h = 30;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(margem, y + h);
      ctx.lineTo(margem, y + 8);
      ctx.quadraticCurveTo(margem, y, margem + 8, y);
      ctx.lineTo(margem + w - 8, y);
      ctx.quadraticCurveTo(margem + w, y, margem + w, y + 8);
      ctx.lineTo(margem + w, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(margem, y + h, L - margem * 2, 2.5);
      ctx.fillStyle = "#F4F1EA";
      ctx.font = `700 13px ${SORA}`;
      ctx.fillText(nome, margem + 18, y + 20);
      textoDireita(totaisTxt(linhas.filter((l) => l.equip?.setor === g.setor)), y + 22);
      y += h + 2.5 + 18;
    }

    if (novaMarca) {
      y += novoTipo ? 0 : 22;
      const centro = y + 20;
      const desenhou = modoLogo !== "texto" && desenhaLogo(g.marca, centro, ESPACO_MARCA);
      if (!desenhou) {
        ctx.fillStyle = fg;
        ctx.font = `700 18px ${SORA}`;
        ctx.fillText(g.marca, margem, centro + 6);
      }
      // tipo com uma marca só: o total já está na aba, não repete
      if (new Set(grupos.filter((x) => x.setor === g.setor).map((x) => x.marca)).size > 1)
        textoDireita(totaisTxt(linhas.filter((l) => l.equip?.setor === g.setor && l.equip?.marca === g.marca)), centro + 5);
      y += 44;
    }

    // linha: o nível mais baixo — pequena e cinza, recuada sob a marca
    const yIni = y;
    ctx.fillStyle = muted;
    ctx.font = `700 12px ${SORA}`;
    ctx.fillText(g.linha.toUpperCase(), xCod, y + 18);
    const linhasDaMarca = grupos.filter((x) => x.setor === g.setor && x.marca === g.marca).length;
    if (linhasDaMarca > 1) {
      const un = g.itens.reduce((t, l) => t + (l.item.qtd || 0), 0);
      textoDireita(plural(un, "unidade"), y + 18, muted, `600 11.5px ${MANROPE}`);
    }
    y += 26;
    ctx.strokeStyle = borda;
    ctx.beginPath();
    ctx.moveTo(xCod, y);
    ctx.lineTo(L - margem, y);
    ctx.stroke();
    y += 6;
    escreveItens(g.itens);
    // filete à esquerda, do subtítulo até a última máquina
    ctx.fillStyle = "#D2CCC1";
    ctx.fillRect(margem + 8, yIni + 2, 2, y - 16 - yIni);
  });
  if (orfas.length) escreveGrupo("Fora do catálogo", orfas, true);

  const r = resumoDeLinhas(linhas.concat(orfas));
  ctx.strokeStyle = borda;
  ctx.beginPath();
  ctx.moveTo(margem, y);
  ctx.lineTo(L - margem, y);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = `700 15px ${MANROPE}`;
  ctx.fillText(
    cab.marcas?.length
      ? plural(r.modelos, "modelo") // recorte por marca vai ao fabricante: sem metragem
      : `${r.modelos} modelos distintos  ·  pede ≈ ${r.salaoM2} m² de salão`,
    margem,
    y + 32,
  );
  ctx.fillStyle = fg;
  ctx.font = `700 22px ${SORA}`;
  ctx.textAlign = "right";
  ctx.fillText(`${r.estacoes} estações`, L - margem, y + 34);
  ctx.textAlign = "left";

  canvas.toBlob((b) => {
    if (!b) {
      aviso("Não deu para gerar a imagem.");
      return;
    }
    baixar(b, nomeArquivo(cab, "png"), "image/png");
  }, "image/png");
}

export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
