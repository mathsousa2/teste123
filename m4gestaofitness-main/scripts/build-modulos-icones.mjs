// Ícones de app, favicon, e-mail e splash do iPhone dos módulos — rebranding
// interno (08/12/2026), a partir do KIT FINAL (`~/Downloads/M4 2/02. Logotipos/
// 02. Módulos/<módulo>/03. Logo/01. Símbolo`): o símbolo da submarca em creme
// sobre o quadrado na cor viva do módulo (opção «A», 08/12/2026). As cores são as de `cores.iconeFundo`
// e `cores.iconeSimbolo` do registry; o desenho, `public/marca/modulos/<key>.svg`
// (os SVGs do kit recortados, os mesmos do /hub). Substitui os scripts
// build-{finance,care,legal}-{icons,splash}.mjs.
//
// Rodar: node scripts/build-modulos-icones.mjs
import { Resvg } from "@resvg/resvg-js";
import { readFileSync, writeFileSync } from "node:fs";

const MODULOS = {
  finance: { fundo: "#477C3E", simbolo: "#F4F1EA", mail: "finance-192.png" },
  care: { fundo: "#0E819D", simbolo: "#F4F1EA", mail: "care-mail.png" },
  legal: { fundo: "#2878C0", simbolo: "#F4F1EA", mail: "legal-mail.png" },
};
// Chão do splash = o fundo claro da M4 (Aparência padrão).
const CHAO = "#E5E1DA";

// Mesmos tamanhos de IOS_SPLASH_SIZES (src/lib/modules/registry.ts).
const SPLASH = [
  [750, 1334], [828, 1792], [1125, 2436], [1242, 2688], [1170, 2532],
  [1284, 2778], [1179, 2556], [1290, 2796], [1206, 2622], [1320, 2868],
];

function simbolo(key, cor) {
  const svg = readFileSync(`public/marca/modulos/${key}.svg`, "utf8");
  const vb = svg.match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).map(Number);
  const corpo = svg
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/fill="#[0-9a-fA-F]{3,6}"/g, `fill="${cor}"`);
  return { vb, corpo };
}

/** O símbolo centrado num quadro de `lado`, ocupando `frac` do lado. */
function simboloNoQuadro(key, cor, lado, frac, x0 = 0, y0 = 0) {
  const { vb, corpo } = simbolo(key, cor);
  const [vx, vy, vw, vh] = vb;
  const esc = (lado * frac) / Math.max(vw, vh);
  const tx = x0 + (lado - vw * esc) / 2 - vx * esc;
  const ty = y0 + (lado - vh * esc) / 2 - vy * esc;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${esc.toFixed(5)})">${corpo}</g>`;
}

function icone(key, { raio = 0, frac = 0.66 } = {}) {
  const m = MODULOS[key];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${raio}" fill="${m.fundo}"/>
  ${simboloNoQuadro(key, m.simbolo, 512, frac)}
</svg>`;
}

function png(svg, tamanho, saida, fundo) {
  const r = new Resvg(svg, { fitTo: { mode: "width", value: tamanho }, ...(fundo ? { background: fundo } : {}) });
  writeFileSync(saida, r.render().asPng());
  console.log("wrote", saida, tamanho);
}

for (const key of Object.keys(MODULOS)) {
  const m = MODULOS[key];
  // favicon (SVG): cantos arredondados (22%, o mesmo raio do ModuleIcon)
  writeFileSync(`public/icons/${key}.svg`, icone(key, { raio: 113 }) + "\n");
  console.log("wrote", `public/icons/${key}.svg`);
  png(icone(key, { raio: 113 }), 192, `public/icons/${key}-192.png`);
  png(icone(key, { raio: 113 }), 512, `public/icons/${key}-512.png`);
  // maskable: sangra até a borda, símbolo dentro da zona segura (~60%)
  png(icone(key, { frac: 0.5 }), 512, `public/icons/${key}-maskable-512.png`, m.fundo);
  // apple-touch-icon: sem transparência, sem raio (o iOS aplica a máscara)
  png(icone(key), 180, `public/icons/${key}-180.png`, m.fundo);
  // e-mail: 96 px (exibido a 44), cantos arredondados, fundo do e-mail claro
  if (m.mail !== `${key}-192.png`) png(icone(key, { raio: 113 }), 96, `public/icons/${m.mail}`);
  // splash do iPhone: chão claro da M4, ícone no centro (~26% da largura)
  for (const [W, H] of SPLASH) {
    const lado = Math.round(W * 0.26);
    const x = (W - lado) / 2, y = (H - lado) / 2;
    const raio = Math.round(lado * 0.22);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${CHAO}"/>
  <rect x="${x}" y="${y}" width="${lado}" height="${lado}" rx="${raio}" fill="${m.fundo}"/>
  ${simboloNoQuadro(key, m.simbolo, lado, 0.66, x, y)}
</svg>`;
    png(svg, W, `public/icons/${key}-splash-${W}x${H}.png`, CHAO);
  }
}
