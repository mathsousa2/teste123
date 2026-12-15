import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const svg = readFileSync("public/wa/maquina-parada-banner.svg");
const fontFiles = [
  "node_modules/@fontsource/poppins/files/poppins-latin-500-normal.woff",
  "node_modules/@fontsource/poppins/files/poppins-latin-700-normal.woff",
];

const resvg = new Resvg(svg, {
  fitTo: { mode: "width", value: 1280 },
  font: {
    fontFiles,
    loadSystemFonts: false,
    defaultFontFamily: "Poppins",
  },
});
const png = resvg.render().asPng();
writeFileSync("public/wa/maquina-parada-banner.png", png);
console.log("wrote", png.length, "bytes");
