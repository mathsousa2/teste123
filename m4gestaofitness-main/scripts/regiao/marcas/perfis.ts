// Gera a migration de dados do Termômetro de marcas: perfil da região (estudo de raio 1,5 km) de cada unidade de rede
// da Grande SP, calculado com a MESMA função da tela (perfilMarca) — o ponto e as unidades saem da mesma conta.
// uso: bun run scripts/regiao/marcas/perfis.ts <pasta com unidades.tsv e estudos/<id>.json> <saida.sql>
import { readFileSync, writeFileSync, existsSync } from "fs";
import { montarBase, perfilMarca, referencia, testesDeAcerto, type UnidadeMarca } from "../../../src/lib/tools/termometroMarcas";
import type { Estudo } from "../../../src/lib/tools/estudoPonto";

const [pasta, saida] = process.argv.slice(2);
// academias corporativas da Bio Ritmo (dentro de empresas; plano só para funcionário) — fora do perfil da marca
const CORPORATIVA = /bradesco|santander|porto seguro/i;
const q = (s: string | null) => (s == null ? "null" : `'${s.replace(/'/g, "''")}'`);
const linhas: string[] = [];
const us: UnidadeMarca[] = [];
let semEstudo = 0;
for (const l of readFileSync(`${pasta}/unidades.tsv`, "utf8").trim().split("\n")) {
  const [id, rede, unidade, lat, lon, preco] = l.split("\t");
  const f = `${pasta}/estudos/${id}.json`;
  if (!existsSync(f)) { semEstudo++; continue; }
  const r = JSON.parse(readFileSync(f, "utf8")) as Estudo;
  if (r.cobertura && r.cobertura.coberto === false) continue;
  const p = perfilMarca(r);
  const corp = rede === "Bio Ritmo" && CORPORATIVA.test(unidade);
  us.push({ id: +id, rede, unidade, lat: +lat, lon: +lon, preco_min: preco ? +preco : null, corporativa: corp, perfil: p });
  linhas.push(`(${id}, ${q(rede)}, ${q(unidade)}, ${lat}, ${lon}, ${preco ? preco : "null"}, ${corp}, ${q(JSON.stringify(p))}::jsonb)`);
}
// teste de acerto (lento): cada unidade escondida recebe a nota de cada marca — vai para regiao_marca_teste
const base = montarBase(us);
const testes = testesDeAcerto(base, referencia(base));
const linhasTeste = Object.entries(testes).map(([m, t]) => `(${q(m)}, ${t.separacao}, ${t.mediana}, ${t.acima70}, ${t.n})`);
const sql = `-- 0141 · Estudo de ponto: TERMÔMETRO DE MARCAS (interno). Pedido do Gustavo, 01/12/2026.
-- Perfil da região (estudo de raio 1,5 km, função regiao_estudo) de cada unidade de rede da Grande SP (regiao_concorrente,
-- até 60 km da Sé, coberta pelas bases), calculado no Mac com a mesma função da tela (perfilMarca, src/lib/tools/termometroMarcas.ts):
-- scripts/regiao/marcas/perfis.ts. ${linhas.length} unidades. Bio Ritmo corporativas (Bradesco, Santander, Porto Seguro) marcadas: ficam fora do perfil da marca.
-- Dado interno: só o servidor lê (RLS, sem anon/authenticated). Reversível: drop table.
set search_path = public, extensions;
create table if not exists public.regiao_marca_unidade (
  id bigint primary key, rede text not null, unidade text not null, lat float8 not null, lon float8 not null,
  preco_min numeric, corporativa boolean not null default false, perfil jsonb not null,
  calculado_em date not null default current_date);
alter table public.regiao_marca_unidade enable row level security;
revoke all on table public.regiao_marca_unidade from public, anon, authenticated;
grant select on table public.regiao_marca_unidade to service_role;
insert into public.regiao_marca_unidade (id, rede, unidade, lat, lon, preco_min, corporativa, perfil) values
${linhas.join(",\n")}
on conflict (id) do update set rede = excluded.rede, unidade = excluded.unidade, lat = excluded.lat, lon = excluded.lon,
  preco_min = excluded.preco_min, corporativa = excluded.corporativa, perfil = excluded.perfil, calculado_em = current_date;

-- Teste de acerto por marca (separação = % dos pares unidade da marca × unidade de outra rede em que a da marca tira nota maior; 50 = sorteio)
create table if not exists public.regiao_marca_teste (
  rede text primary key, separacao int not null, mediana int not null, acima70 int not null, n int not null,
  calculado_em date not null default current_date);
alter table public.regiao_marca_teste enable row level security;
revoke all on table public.regiao_marca_teste from public, anon, authenticated;
grant select on table public.regiao_marca_teste to service_role;
insert into public.regiao_marca_teste (rede, separacao, mediana, acima70, n) values
${linhasTeste.join(",\n")}
on conflict (rede) do update set separacao = excluded.separacao, mediana = excluded.mediana, acima70 = excluded.acima70, n = excluded.n, calculado_em = current_date;
`;
writeFileSync(saida, sql);
console.log(linhas.length, "unidades ·", semEstudo, "sem estudo");
console.log(JSON.stringify(testes));
