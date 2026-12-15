// Gera PDFs do relatório do estudo de ponto sem abrir o app, para revisar estrutura e paginação:
// dados do banco LOCAL "regiao", o MESMO componente da tela (RelatorioConteudo) e o Chrome sem janela.
// Uso: bun run scripts/regiao/previa_relatorio.tsx <pasta> "<endereço 1>" "<endereço 2>" ...
//   → um PDF completo (cliente) e um interno por endereço + a comparação dos endereços (até 4).
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { RelatorioConteudo, type EstudoFixado, type ModoRelatorio } from "../../src/components/tools/estudo/EstudoRelatorio";
import { enderecoPorExtenso, type EnderecoAchado, type Estudo, type LinhaTermometro, type Concorrencia } from "../../src/lib/tools/estudoPonto";

const [pasta, ...enderecos] = process.argv.slice(2);
const saida = resolve(pasta ?? "/tmp/relatorio-previa");
mkdirSync(saida, { recursive: true });
const lista = enderecos.length ? enderecos : ["rua ibitirama 1951", "rua dos marapes 157"];

function sql(q: string): string {
  return execFileSync("psql", ["-h", "localhost", "-d", "regiao", "-Atc", q], { maxBuffer: 1 << 28 }).toString().trim();
}
const aspas = (t: string) => t.replace(/'/g, "''");
function endereco(texto: string): EnderecoAchado {
  return JSON.parse(sql(`select row_to_json(e) from regiao_buscar_endereco('${aspas(texto)}') e limit 1`));
}
function estudo(p: EnderecoAchado): Estudo {
  return { ...JSON.parse(sql(`select regiao_estudo(${p.lat}, ${p.lon}, 'raio', 1500)`)), distrito: JSON.parse(sql(`select regiao_distrito_ponto(${p.lat}, ${p.lon})`) || "null") };
}
// o mapa real vem do canvas na tela; aqui um retângulo do mesmo formato só para medir a paginação
const mapa = "data:image/svg+xml;base64," + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="420"><rect width="100%" height="100%" fill="#dfe8d8"/><text x="50%" y="50%" font-size="40" text-anchor="middle" fill="#0F2E3D">mapa</text></svg>`,
).toString("base64");

const nm = resolve(import.meta.dir, "../../node_modules");
const fontes = ["@fontsource-variable/sora/index.css", "@fontsource-variable/manrope/index.css"]
  .map((f) => `<link rel="stylesheet" href="file://${nm}/${f}">`).join("");
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function gerar(nome: string, el: React.ReactElement) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${fontes}<style>.h-\\[16mm\\]{height:16mm}.w-auto{width:auto}.shrink-0{flex-shrink:0}</style></head><body>${renderToStaticMarkup(el)}</body></html>`;
  const arq = `${saida}/${nome}.html`;
  writeFileSync(arq, html);
  execFileSync(chrome, ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--no-pdf-header-footer", `--print-to-pdf=${saida}/${nome}.pdf`, `file://${arq}`], { stdio: "ignore" });
  console.log(`${saida}/${nome}.pdf`);
}

const pontos: EstudoFixado[] = lista.map((t) => {
  const p = endereco(t);
  return { ponto: p, r: estudo(p), mapa };
});
// termômetro Gaviões (interno) no PDF interno
const termo: LinhaTermometro[] = JSON.parse(sql("select coalesce(json_agg(t), '[]') from regiao_termometro t") || "[]");
const slug = (p: EnderecoAchado) => enderecoPorExtenso(p).toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-").replace(/(^-|-$)/g, "");
for (const f of pontos) {
  for (const [sufixo, modo] of [["cliente", { publico: "cliente", tamanho: "completo" }], ["interno", { publico: "interno", tamanho: "completo", termometro: true }]] as [string, ModoRelatorio][]) {
    // concorrência (interno): só se a função já existir no banco local
    const temConc = sql("select to_regprocedure('regiao_concorrencia(float8,float8,int)') is not null") === "t";
    const conc: Concorrencia | null = temConc ? JSON.parse(sql(`select regiao_concorrencia(${f.ponto.lat}, ${f.ponto.lon}, ${f.r.parametros.tipo === "raio" ? f.r.parametros.valor : 1500})`) || "null") : null;
    gerar(`${slug(f.ponto)}-${sufixo}`, <RelatorioConteudo ponto={f.ponto} r={f.r} mapa={mapa} fixados={[]} modo={modo} termometro={termo} concorrencia={conc} />);
  }
}
if (pontos.length >= 2) {
  const ult = pontos[pontos.length - 1];
  gerar("comparacao-cliente", <RelatorioConteudo ponto={ult.ponto} r={ult.r} mapa={mapa} fixados={pontos.slice(0, 4)} modo={{ publico: "cliente", tamanho: "comparacao" }} />);
}
