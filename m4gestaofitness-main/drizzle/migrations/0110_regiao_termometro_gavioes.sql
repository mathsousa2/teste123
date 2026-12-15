-- 0110 · Estudo de ponto: TERMÔMETRO Gaviões (opcional, só relatório interno). 18 unidades da Grande SP com o perfil da região
-- (estudo de raio 1,5 km, mesmas bases) e os números reais: alunos ativos e check-ins de agregadores (Wellhub + TotalPass somados),
-- média de ago–out/2026. Fonte: painel da regional Rodrigo Alaminos (regionalalaminos.online), lido em 26/11/2026.
-- Bauru, Lençóis Paulista e Sorocaba ficam fora (sem cobertura). DADO INTERNO: tabela só do servidor (RLS, sem anon/authenticated).
-- Reversível: drop table.
set search_path = public, extensions;
create table if not exists public.regiao_termometro (
  unidade text primary key, endereco text not null, municipio text, lat float8 not null, lon float8 not null,
  perfil jsonb not null, ativos int, checkins int, periodo text not null default 'ago–out/2026',
  fonte text not null default 'Regional Rodrigo Alaminos (painel interno Gaviões)');
alter table public.regiao_termometro enable row level security;
revoke all on table public.regiao_termometro from public, anon, authenticated;
grant select on table public.regiao_termometro to service_role;
insert into public.regiao_termometro (unidade, endereco, municipio, lat, lon, perfil, ativos, checkins) values
  ('DIADEMA', 'AVENIDA ALDA, 660', 'Diadema', -23.692312, -46.627943, '{"moradores": 138501, "renda_pc": 2026, "pct_b2": 28.3, "empregos": 25230, "empregos50": 10690, "academias": 68, "hab_acad": 2037, "onibus_pico": null, "capital": false}'::jsonb, 1583, 19245),
  ('IPIRANGA', 'R DO RENO, 45', 'São Paulo', -23.610328335603867, -46.600463425596395, '{"moradores": 136928, "renda_pc": 2707, "pct_b2": 36.2, "empregos": 26195, "empregos50": 12159, "academias": 55, "hab_acad": 2490, "onibus_pico": 37, "capital": true}'::jsonb, 1919, 20333),
  ('JARAGUÁ', 'AV RAIMUNDO PEREIRA DE MAGALHAES, 10680', 'São Paulo', -23.448459049564352, -46.72149175878831, '{"moradores": 105649, "renda_pc": 1603, "pct_b2": 19.6, "empregos": 10796, "empregos50": 5048, "academias": 23, "hab_acad": 4593, "onibus_pico": 69, "capital": true}'::jsonb, 2402, 25894),
  ('LAJEADO', 'ES DO LAGEADO VELHO, 340', 'São Paulo', -23.537578059154615, -46.405557819945415, '{"moradores": 115699, "renda_pc": 1303, "pct_b2": 13.7, "empregos": 8657, "empregos50": 2666, "academias": 32, "hab_acad": 3616, "onibus_pico": 107, "capital": true}'::jsonb, 2000, 8209),
  ('PIRITUBA', 'R INACIO LUIS DA COSTA, 2012', 'São Paulo', -23.507238644261292, -46.741395331299515, '{"moradores": 45006, "renda_pc": 3144, "pct_b2": 50.5, "empregos": 37943, "empregos50": 29181, "academias": 28, "hab_acad": 1607, "onibus_pico": 71, "capital": true}'::jsonb, 2764, 22651),
  ('PAULICÉIA', 'AVENIDA CESAR MAGNANI, 840', 'São Bernardo do Campo', -23.670453, -46.580352, '{"moradores": 42154, "renda_pc": 2857, "pct_b2": 41.8, "empregos": 18113, "empregos50": 12378, "academias": 32, "hab_acad": 1317, "onibus_pico": null, "capital": false}'::jsonb, 1293, 14581),
  ('TAIPAS', 'AV DEP CANTIDIO SAMPAIO, 5001', 'São Paulo', -23.44300962122789, -46.7062978061476, '{"moradores": 87431, "renda_pc": 1393, "pct_b2": 13.9, "empregos": 4509, "empregos50": 1994, "academias": 11, "hab_acad": 7948, "onibus_pico": 84, "capital": true}'::jsonb, 1704, 6346),
  ('RIO DAS PEDRAS', 'AV RIO DAS PEDRAS, 341', 'São Paulo', -23.560573214114623, -46.51883674199855, '{"moradores": 81431, "renda_pc": 2524, "pct_b2": 39.9, "empregos": 21123, "empregos50": 10572, "academias": 42, "hab_acad": 1939, "onibus_pico": 125, "capital": true}'::jsonb, 1646, 27212),
  ('SAPOPEMBA', 'AV SAPOPEMBA, 11449', 'São Paulo', -23.614003511308056, -46.498990404687305, '{"moradores": 135844, "renda_pc": 1540, "pct_b2": 18.5, "empregos": 13738, "empregos50": 9177, "academias": 23, "hab_acad": 5906, "onibus_pico": 144, "capital": true}'::jsonb, 1455, 16051),
  ('SIQUEIRA BUENO', 'R SIQUEIRA BUENO, 1691', 'São Paulo', -23.551722585339643, -46.58609284095758, '{"moradores": 89401, "renda_pc": 5040, "pct_b2": 70.3, "empregos": 68708, "empregos50": 41205, "academias": 105, "hab_acad": 851, "onibus_pico": 25, "capital": true}'::jsonb, 1508, 15600),
  ('ARICANDUVA', 'AV RIO DAS PEDRAS, 1793', 'São Paulo', -23.56917977001374, -46.50820770632579, '{"moradores": 82081, "renda_pc": 2203, "pct_b2": 34.0, "empregos": 21845, "empregos50": 8439, "academias": 33, "hab_acad": 2487, "onibus_pico": 212, "capital": true}'::jsonb, 1074, 11592),
  ('VILA MARIA', 'AV ALBERTO BYINGTON, 1582', 'São Paulo', -23.501837565917167, -46.5902073228832, '{"moradores": 96341, "renda_pc": 2281, "pct_b2": 31.0, "empregos": 23414, "empregos50": 11575, "academias": 38, "hab_acad": 2535, "onibus_pico": 61, "capital": true}'::jsonb, 2537, 26962),
  ('SÃO MATEUS', 'R CRISTOVAO DE OLIVEIRA, 78', 'São Paulo', -23.58966332175764, -46.485837678622964, '{"moradores": 71560, "renda_pc": 1835, "pct_b2": 26.8, "empregos": 8117, "empregos50": 3137, "academias": 19, "hab_acad": 3766, "onibus_pico": 28, "capital": true}'::jsonb, 630, 8707),
  ('FERRAZÓPOLIS', 'RUA TIRADENTES, 1399', 'São Bernardo do Campo', -23.722498, -46.537177, '{"moradores": 114583, "renda_pc": 2615, "pct_b2": 38.6, "empregos": 15129, "empregos50": 6800, "academias": 50, "hab_acad": 2292, "onibus_pico": null, "capital": false}'::jsonb, 1321, 24549),
  ('NORDESTINA', 'AV NORDESTINA, 371', 'São Paulo', -23.496401067543694, -46.441721938346085, '{"moradores": 62669, "renda_pc": 1667, "pct_b2": 21.9, "empregos": 27549, "empregos50": 16920, "academias": 39, "hab_acad": 1607, "onibus_pico": 105, "capital": true}'::jsonb, 670, 20063),
  ('CUMBICA', 'RUA PORTO VELHO, 825', 'Guarulhos', -23.443803, -46.437647, '{"moradores": 47286, "renda_pc": 1434, "pct_b2": 14.7, "empregos": 16429, "empregos50": 10922, "academias": 25, "hab_acad": 1891, "onibus_pico": null, "capital": false}'::jsonb, 884, 23636),
  ('BOM CLIMA', 'AVENIDA TIRADENTES, 3019', 'Guarulhos', -23.4546155, -46.519532999999996, '{"moradores": 84218, "renda_pc": 3018, "pct_b2": 47.8, "empregos": 43725, "empregos50": 31361, "academias": 52, "hab_acad": 1620, "onibus_pico": null, "capital": false}'::jsonb, 888, 26250),
  ('CAJAMAR', 'AVENIDA RESEDA, 235', 'Cajamar', -23.402389, -46.85924, '{"moradores": 23961, "renda_pc": 2898, "pct_b2": 49.4, "empregos": 2854, "empregos50": 964, "academias": 22, "hab_acad": 1089, "onibus_pico": null, "capital": false}'::jsonb, 1602, 28543)
on conflict (unidade) do update set endereco = excluded.endereco, municipio = excluded.municipio, lat = excluded.lat, lon = excluded.lon,
  perfil = excluded.perfil, ativos = excluded.ativos, checkins = excluded.checkins;
