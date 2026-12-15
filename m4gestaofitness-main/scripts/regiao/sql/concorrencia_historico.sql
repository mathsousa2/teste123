-- Concorrência com MEMÓRIA (INTERNO): quem entrou, quem saiu e o que mudou — para o coletor automático (coletor/, Fly.io).
-- Antes, cada carga apagava tudo e inseria de novo (atualizar/concorrencia.sh): perdia o histórico e trocava os ids.
-- Agora cada rede é gravada por regiao_concorrencia_gravar_rede(rede, unidades, hoje), que:
--   • insere quem é novo (primeira_vez = hoje) e registra «entrou»;
--   • atualiza quem continua (visto_em = hoje) e registra mudança de preço, de status e «voltou»;
--   • quem NÃO veio conta uma falta; na 2ª coleta boa seguida sem a unidade ela vira status 'saiu' (saiu_em) — nunca é apagada.
--   Preço que não veio desta vez NÃO apaga o anterior («não veio» ≠ «mudou»). Agregadores (wellhub_*, totalpass_*) e IPTU
--   (iptu_*) têm módulos próprios e não são tocados aqui, salvo o padrão de quem acabou de entrar.
set search_path = public, extensions;

alter table public.regiao_concorrente
  add column if not exists primeira_vez date, add column if not exists visto_em date,
  add column if not exists saiu_em date, add column if not exists faltou int not null default 0, add column if not exists falta_em date;
update public.regiao_concorrente set primeira_vez = coalesce(primeira_vez, coletado_em), visto_em = coalesce(visto_em, coletado_em)
  where primeira_vez is null or visto_em is null;

create table if not exists public.regiao_concorrente_mudanca (
  id bigserial primary key,
  concorrente_id bigint,
  rede text not null, unidade text not null, cidade text,
  quando date not null,
  tipo text not null check (tipo in ('entrou', 'saiu', 'voltou', 'preco', 'status', 'wellhub', 'totalpass', 'endereco')),
  antes text, depois text
);
create index if not exists regiao_concorrente_mudanca_quando on public.regiao_concorrente_mudanca (quando desc);
create index if not exists regiao_concorrente_mudanca_conc on public.regiao_concorrente_mudanca (concorrente_id);
alter table public.regiao_concorrente_mudanca enable row level security;
revoke all on table public.regiao_concorrente_mudanca from public, anon, authenticated;
grant select on table public.regiao_concorrente_mudanca to service_role;
revoke all on sequence public.regiao_concorrente_mudanca_id_seq from public, anon, authenticated;

create or replace function public.regiao_concorrencia_gravar_rede(p_rede text, p_unidades jsonb, p_hoje date default current_date)
returns jsonb language plpgsql set search_path = public, extensions as $$
declare
  n_entrou int; n_saiu int; n_visto int; n_preco int;
  primeira_carga boolean;
begin
  if p_rede is null or p_rede = 'independente' then raise exception 'rede inválida: %', p_rede; end if;
  if jsonb_typeof(p_unidades) <> 'array' or jsonb_array_length(p_unidades) = 0 then raise exception 'lista vazia para %', p_rede; end if;
  -- rede carregada pela 1ª vez: a carga inicial não é «novidade» (não registra «entrou» para cada unidade)
  primeira_carga := not exists (select 1 from regiao_concorrente where rede = p_rede);

  create temp table _nova on commit drop as
    select distinct on (x.unidade, coalesce(x.cidade, '')) x.*,
      case when x.lat is not null and x.lon is not null and x.lat between -34 and 6 and x.lon between -74 and -32
           then st_setsrid(st_point(x.lon, x.lat), 4326) end geom_site
    from jsonb_to_recordset(p_unidades) as x(unidade text, endereco text, bairro text, cidade text, uf text, cep text, lat float8, lon float8,
                                              status text, planos jsonb, preco_min numeric, matricula numeric, url text)
    where coalesce(trim(x.unidade), '') <> ''
    order by x.unidade, coalesce(x.cidade, '');
  -- status com uma grafia só (as fontes escrevem «pré-venda», «pre_venda», «Em breve»…)
  update _nova set status = case when status ~* 'breve' then 'em_breve' when status ~* 'pr[ée].?venda' then 'pre_venda'
                                 when status is null or status ~* '^ativ' then 'ativa' else status end;
  -- dentro de empresa (Santander, Bradesco…) não é concorrente de rua
  update _nova set status = 'corporativa' where unidade ~* 'santander|bradesco|porto seguro|corporativ';
  -- a mesma unidade com outro nome (a rede trocou «X - Pré-venda» por «X - Inaugurada»): reconhece pela página dela no site
  -- (url igual, uma só unidade com essa url) e renomeia, registrando — em vez de «saiu» + «entrou»
  with ren as (
    select k.id, k.unidade antes, k.cidade cidade_antes, n.unidade depois, n.cidade
    from regiao_concorrente k join _nova n on k.rede = p_rede and (
           -- mesma página da unidade no site (uma só de cada lado)
           (k.url = n.url and n.url is not null
            and (select count(*) from regiao_concorrente k3 where k3.rede = p_rede and k3.url = n.url) = 1
            and (select count(*) from _nova n2 where n2.url = n.url) = 1)
           -- ou o mesmo nome, único na rede dos dois lados (a cidade foi corrigida)
        or (k.unidade = n.unidade
            and (select count(*) from regiao_concorrente k4 where k4.rede = p_rede and k4.unidade = n.unidade and k4.status <> 'saiu') = 1
            and (select count(*) from _nova n3 where n3.unidade = n.unidade) = 1))
    where (k.unidade <> n.unidade or coalesce(k.cidade, '') <> coalesce(n.cidade, ''))
      and not exists (select 1 from regiao_concorrente k2 where k2.rede = p_rede and k2.unidade = n.unidade and coalesce(k2.cidade, '') = coalesce(n.cidade, ''))
  ), upd as (
    update regiao_concorrente k set unidade = r.depois, cidade = r.cidade from ren r where k.id = r.id returning k.id
  )
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select r.id, p_rede, r.depois, r.cidade, p_hoje, 'endereco', 'nome/cidade: ' || r.antes || coalesce(' · ' || r.cidade_antes, ''),
         'nome/cidade: ' || r.depois || coalesce(' · ' || r.cidade, '') from ren r;

  -- 1) quem continua: mudanças antes de atualizar
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select k.id, k.rede, k.unidade, k.cidade, p_hoje, t.tipo, t.antes, t.depois
  from regiao_concorrente k join _nova n on k.rede = p_rede and k.unidade = n.unidade and coalesce(k.cidade, '') = coalesce(n.cidade, '')
  cross join lateral (values
      ('voltou', k.saiu_em::text, null::text, k.status = 'saiu'),
      ('preco', k.preco_min::text, n.preco_min::text, n.preco_min is not null and k.preco_min is distinct from n.preco_min),
      ('status', k.status, coalesce(n.status, 'ativa'), k.status <> 'saiu' and k.status is distinct from coalesce(n.status, 'ativa')),
      ('endereco', k.endereco, n.endereco, n.endereco is not null and k.endereco is not null and lower(k.endereco) <> lower(n.endereco))
    ) t(tipo, antes, depois, vale)
  where t.vale;
  get diagnostics n_preco = row_count;

  update regiao_concorrente k set
    endereco = coalesce(n.endereco, k.endereco), bairro = coalesce(n.bairro, k.bairro), uf = coalesce(n.uf, k.uf),
    cep = coalesce(n.cep, k.cep),
    geom = coalesce(n.geom_site, k.geom), localizado_por = case when n.geom_site is not null then 'site' else k.localizado_por end,
    status = coalesce(n.status, 'ativa'),
    planos = coalesce(n.planos, k.planos), preco_min = coalesce(n.preco_min, k.preco_min), matricula = coalesce(n.matricula, k.matricula),
    url = coalesce(n.url, k.url), coletado_em = p_hoje, visto_em = p_hoje, faltou = 0, falta_em = null, saiu_em = null
  from _nova n
  where k.rede = p_rede and k.unidade = n.unidade and coalesce(k.cidade, '') = coalesce(n.cidade, '');
  get diagnostics n_visto = row_count;

  -- 2) quem é novo: entra (sem posição no site → localiza pelo endereço no CNEFE, só Grande SP)
  with ins as (
    insert into regiao_concorrente (rede, unidade, endereco, bairro, cidade, uf, cep, geom, localizado_por, status, planos, preco_min, matricula,
                                    wellhub_status, wellhub_fonte, url, coletado_em, primeira_vez, visto_em)
    select p_rede, n.unidade, n.endereco, n.bairro, n.cidade, n.uf, n.cep,
      coalesce(n.geom_site, case when n.uf = 'SP' and n.cidade is not null and n.endereco is not null then
        (select st_setsrid(st_point(b.lon, b.lat), 4326) from regiao_buscar_endereco(n.endereco || ' ' || n.cidade) b limit 1) end),
      case when n.geom_site is not null then 'site' else 'endereco' end,
      coalesce(n.status, 'ativa'), n.planos, n.preco_min, n.matricula,
      -- informação do Gustavo (27/11/2026): Smart Fit, Nation e Bio Ritmo não aceitam Wellhub
      case when p_rede in ('Smart Fit', 'Nation', 'Nation CT', 'Bio Ritmo') then 'nao_aceita' else 'nao_sei' end,
      case when p_rede in ('Smart Fit', 'Nation', 'Nation CT', 'Bio Ritmo') then 'não aceita (informado pelo Gustavo)' end,
      n.url, p_hoje, p_hoje, p_hoje
    from _nova n
    where not exists (select 1 from regiao_concorrente k where k.rede = p_rede and k.unidade = n.unidade and coalesce(k.cidade, '') = coalesce(n.cidade, ''))
    returning id, rede, unidade, cidade
  )
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo)
  select id, rede, unidade, cidade, p_hoje, 'entrou' from ins where not primeira_carga;
  get diagnostics n_entrou = row_count;
  if primeira_carga then n_entrou := (select count(*) from regiao_concorrente where rede = p_rede); end if;

  -- 3) quem não veio: uma falta; duas coletas boas seguidas sem a unidade = saiu (não apaga)
  -- no máximo uma falta por dia (rodar duas vezes no mesmo dia não pode tirar ninguém)
  update regiao_concorrente k set faltou = k.faltou + 1, falta_em = p_hoje
  where k.rede = p_rede and k.status <> 'saiu' and k.visto_em is distinct from p_hoje and k.falta_em is distinct from p_hoje
    and not exists (select 1 from _nova n where n.unidade = k.unidade and coalesce(n.cidade, '') = coalesce(k.cidade, ''));
  with s as (
    update regiao_concorrente k set status = 'saiu', saiu_em = p_hoje
    where k.rede = p_rede and k.status <> 'saiu' and k.faltou >= 2
    returning k.id, k.rede, k.unidade, k.cidade
  )
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo)
  select id, rede, unidade, cidade, p_hoje, 'saiu' from s;
  get diagnostics n_saiu = row_count;

  return jsonb_build_object('rede', p_rede, 'vieram', (select count(*) from _nova), 'continuam', n_visto, 'entraram', n_entrou,
                            'sairam', n_saiu, 'mudancas', n_preco);
end $$;
revoke all on function public.regiao_concorrencia_gravar_rede(text, jsonb, date) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia_gravar_rede(text, jsonb, date) to service_role;

-- TotalPass diário (coletor/totalpass.py + scripts/regiao/casar_totalpass.py):
--   p_chave  = [{rede, unidade, cidade, status: aceita|duvida|nao_encontrada, plano, url, obs}] — só unidades de rede de SP
--   p_outras = [{unidade, endereco, bairro, cidade, uf, cep, lat, lon, plano, modalidades, url}] — academias do diretório fora das redes
-- O diretório é a fonte oficial: unidade de rede que sai dele passa a «não aceita» (registrado); informação do Gustavo não é tocada.
create or replace function public.regiao_concorrencia_aplicar_totalpass(p_chave jsonb, p_outras jsonb, p_hoje date default current_date)
returns jsonb language plpgsql set search_path = public, extensions as $$
declare n_mud int; n_ent int; n_sai int; n_vis int;
begin
  if jsonb_array_length(coalesce(p_outras, '[]')) < 1000 then raise exception 'lista de outras academias pequena demais (%): recusada', jsonb_array_length(coalesce(p_outras, '[]')); end if;

  create temp table _c on commit drop as
    select x.*, case x.status when 'aceita' then 'aceita' when 'nao_encontrada' then 'nao_aceita' end novo
    from jsonb_to_recordset(p_chave) x(rede text, unidade text, cidade text, status text, plano text, url text, obs text);

  -- redes: o que mudou (aceita ↔ não aceita, ou o plano)
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select k.id, k.rede, k.unidade, k.cidade, p_hoje, 'totalpass',
         k.totalpass_status || coalesce(' ' || k.totalpass_plano, ''), c.novo || coalesce(' ' || nullif(c.plano, ''), '')
  from regiao_concorrente k join _c c on k.rede = c.rede and k.unidade = c.unidade and coalesce(k.cidade, '') = coalesce(c.cidade, '')
  where c.novo is not null and coalesce(k.totalpass_fonte, '') not like '%informado pelo Gustavo%'
    and (k.totalpass_status is distinct from c.novo or (c.novo = 'aceita' and k.totalpass_plano is distinct from nullif(c.plano, '')))
    and k.totalpass_status <> 'nao_sei';   -- sair de «não sei» é só a primeira leitura, não mudança
  get diagnostics n_mud = row_count;
  update regiao_concorrente k set
    totalpass_status = c.novo,
    totalpass_plano = case when c.novo = 'aceita' then nullif(c.plano, '') end,
    totalpass_fonte = case when c.novo = 'aceita' then 'diretório: ' || c.url else 'fora do diretório TotalPass de SP (lido em ' || to_char(p_hoje, 'DD/MM/YYYY') || ')' end
  from _c c
  where k.rede = c.rede and k.unidade = c.unidade and coalesce(k.cidade, '') = coalesce(c.cidade, '') and c.novo is not null
    and coalesce(k.totalpass_fonte, '') not like '%informado pelo Gustavo%';
  update regiao_concorrente k set totalpass_fonte = 'diretório: dúvida — ' || coalesce(c.obs, '')
  from _c c where c.status = 'duvida' and k.rede = c.rede and k.unidade = c.unidade and coalesce(k.cidade, '') = coalesce(c.cidade, '')
    and k.totalpass_status = 'nao_sei';

  -- outras academias (rede 'independente'): a identidade é a página do diretório (url)
  create temp table _o on commit drop as
    select distinct on (x.url) x.*, st_setsrid(st_point(x.lon, x.lat), 4326) g
    from jsonb_to_recordset(p_outras) x(unidade text, endereco text, bairro text, cidade text, uf text, cep text, lat float8, lon float8,
                                       plano text, modalidades text, url text)
    where x.url is not null and x.lat is not null order by x.url;
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select k.id, k.rede, k.unidade, k.cidade, p_hoje, t.tipo, t.antes, t.depois
  from regiao_concorrente k join _o o on k.rede = 'independente' and k.url = o.url
  cross join lateral (values ('voltou', k.saiu_em::text, null::text, k.status = 'saiu'),
                             ('totalpass', k.totalpass_plano, o.plano, o.plano is not null and k.totalpass_plano is distinct from o.plano)) t(tipo, antes, depois, vale)
  where t.vale;
  update regiao_concorrente k set endereco = o.endereco, bairro = o.bairro, cep = o.cep, geom = o.g, status = 'ativa',
    totalpass_status = 'aceita', totalpass_plano = coalesce(o.plano, k.totalpass_plano), totalpass_fonte = 'diretório: ' || o.url,
    modalidades = coalesce(nullif(o.modalidades, ''), k.modalidades), coletado_em = p_hoje, visto_em = p_hoje, faltou = 0, falta_em = null, saiu_em = null
  from _o o where k.rede = 'independente' and k.url = o.url;
  get diagnostics n_vis = row_count;
  with ins as (
    insert into regiao_concorrente (rede, unidade, endereco, bairro, cidade, uf, cep, geom, localizado_por, status, totalpass_status, totalpass_plano,
                                    totalpass_fonte, modalidades, url, coletado_em, primeira_vez, visto_em)
    select 'independente', o.unidade, o.endereco, o.bairro, o.cidade, coalesce(o.uf, 'SP'), o.cep, o.g, 'totalpass', 'ativa', 'aceita', o.plano,
           'diretório: ' || o.url, nullif(o.modalidades, ''), o.url, p_hoje, p_hoje, p_hoje
    from _o o
    where not exists (select 1 from regiao_concorrente k where k.rede = 'independente' and k.url = o.url)
      and not exists (select 1 from regiao_concorrente k where k.rede = 'independente' and k.unidade = o.unidade and coalesce(k.cidade, '') = coalesce(o.cidade, ''))
    returning id, rede, unidade, cidade
  )
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo) select id, rede, unidade, cidade, p_hoje, 'entrou' from ins;
  get diagnostics n_ent = row_count;
  update regiao_concorrente k set faltou = k.faltou + 1, falta_em = p_hoje
  where k.rede = 'independente' and k.status <> 'saiu' and k.visto_em is distinct from p_hoje and k.falta_em is distinct from p_hoje
    and not exists (select 1 from _o o where o.url = k.url);
  with s as (
    update regiao_concorrente k set status = 'saiu', saiu_em = p_hoje
    where k.rede = 'independente' and k.status <> 'saiu' and k.faltou >= 2 returning k.id, k.rede, k.unidade, k.cidade
  )
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo) select id, rede, unidade, cidade, p_hoje, 'saiu' from s;
  get diagnostics n_sai = row_count;
  return jsonb_build_object('redes_mudaram', n_mud, 'outras_vieram', (select count(*) from _o), 'outras_continuam', n_vis,
                            'outras_entraram', n_ent, 'outras_sairam', n_sai);
end $$;
revoke all on function public.regiao_concorrencia_aplicar_totalpass(jsonb, jsonb, date) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia_aplicar_totalpass(jsonb, jsonb, date) to service_role;

-- Gaviões na concorrência: o preço vem do termômetro (Start mensal, conferência mensal assistida — o sistema de matrícula
-- bloqueia robô). Casa pelo nome da unidade sem o sufixo «- Em breve/Pré-venda». Registra a mudança de preço.
create or replace function public.regiao_concorrencia_precos_gavioes(p_hoje date default current_date)
returns int language plpgsql set search_path = public, extensions as $$
declare n int;
begin
  create temp table _g on commit drop as
    select k.id, k.preco_min antes, t.start_mensal depois
    from regiao_concorrente k join regiao_termometro t
      on lower(unaccent(regexp_replace(k.unidade, '\s*-\s*(em breve|pr[ée]-?venda).*$', '', 'i'))) = lower(unaccent(t.unidade))
    where k.rede = 'Gaviões' and t.start_tipo = 'start' and t.start_mensal is not null;
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select k.id, k.rede, k.unidade, k.cidade, p_hoje, 'preco', g.antes::text, g.depois::text
  from _g g join regiao_concorrente k on k.id = g.id where g.antes is not null and g.antes is distinct from g.depois;
  update regiao_concorrente k set preco_min = g.depois,
    planos = jsonb_build_array(jsonb_build_object('nome', 'START', 'valor', g.depois, 'promo', null))
  from _g g where k.id = g.id and (k.preco_min is distinct from g.depois or k.planos is null);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.regiao_concorrencia_precos_gavioes(date) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia_precos_gavioes(date) to service_role;

-- Wellhub semanal (coletor/wellhub.py + casar_totalpass.py no arquivo do Wellhub):
--   p_chave  = [{rede, unidade, cidade, status, plano, url}] — «aceita» = casou com a página do parceiro;
--              «nao_encontrada» NÃO vira «não aceita» (só as páginas das redes são lidas, não as 49 mil) — fica como está;
--   p_sairam = [url] — páginas de parceiro que sumiram da lista oficial do Brasil: quem aceitava por ela passa a «não aceita».
create or replace function public.regiao_concorrencia_aplicar_wellhub(p_chave jsonb, p_sairam jsonb, p_hoje date default current_date)
returns jsonb language plpgsql set search_path = public, extensions as $$
declare n_mud int; n_sai int;
begin
  create temp table _w on commit drop as
    select x.* from jsonb_to_recordset(p_chave) x(rede text, unidade text, cidade text, status text, plano text, url text)
    where x.status = 'aceita';
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select k.id, k.rede, k.unidade, k.cidade, p_hoje, 'wellhub', k.wellhub_status || coalesce(' ' || k.wellhub_plano, ''), 'aceita' || coalesce(' ' || nullif(w.plano, ''), '')
  from regiao_concorrente k join _w w on k.rede = w.rede and k.unidade = w.unidade and coalesce(k.cidade, '') = coalesce(w.cidade, '')
  where coalesce(k.wellhub_fonte, '') not like '%informado pelo Gustavo%'
    and (k.wellhub_status <> 'aceita' or k.wellhub_plano is distinct from nullif(w.plano, ''))
    and k.wellhub_status <> 'nao_sei';   -- «não sei» → «aceita» é só a primeira leitura, não mudança
  get diagnostics n_mud = row_count;
  update regiao_concorrente k set wellhub_status = 'aceita', wellhub_plano = nullif(w.plano, ''), wellhub_fonte = 'diretório: ' || w.url
  from _w w where k.rede = w.rede and k.unidade = w.unidade and coalesce(k.cidade, '') = coalesce(w.cidade, '')
    and coalesce(k.wellhub_fonte, '') not like '%informado pelo Gustavo%';
  with s as (
    update regiao_concorrente k set wellhub_status = 'nao_aceita', wellhub_plano = null,
      wellhub_fonte = 'saiu da lista oficial do Wellhub em ' || to_char(p_hoje, 'DD/MM/YYYY')
    where k.wellhub_status = 'aceita' and k.wellhub_fonte in (select 'diretório: ' || u from jsonb_array_elements_text(coalesce(p_sairam, '[]')) u)
    returning k.id, k.rede, k.unidade, k.cidade
  )
  insert into regiao_concorrente_mudanca (concorrente_id, rede, unidade, cidade, quando, tipo, antes, depois)
  select id, rede, unidade, cidade, p_hoje, 'wellhub', 'aceita', 'não aceita (saiu da lista oficial)' from s;
  get diagnostics n_sai = row_count;
  return jsonb_build_object('casadas', (select count(*) from _w), 'mudaram', n_mud, 'deixaram_de_aceitar', n_sai);
end $$;
revoke all on function public.regiao_concorrencia_aplicar_wellhub(jsonb, jsonb, date) from public, anon, authenticated;
grant execute on function public.regiao_concorrencia_aplicar_wellhub(jsonb, jsonb, date) to service_role;

-- Registro de cada execução do coletor (Fly): o que rodou, se deu certo, o resumo e o erro — base do aviso de falha,
-- do resumo semanal e da tela de saúde das atualizações.
create table if not exists public.regiao_coleta_execucao (
  id bigserial primary key,
  tarefa text not null,                 -- 'redes:smart-fit', 'totalpass', 'wellhub', 'iptu'…
  inicio timestamptz not null default now(),
  fim timestamptz,
  ok boolean,
  resumo jsonb,
  erro text
);
create index if not exists regiao_coleta_execucao_inicio on public.regiao_coleta_execucao (inicio desc);
alter table public.regiao_coleta_execucao enable row level security;
revoke all on table public.regiao_coleta_execucao from public, anon, authenticated;
grant select, insert, update on table public.regiao_coleta_execucao to service_role;
revoke all on sequence public.regiao_coleta_execucao_id_seq from public, anon, authenticated;
grant usage on sequence public.regiao_coleta_execucao_id_seq to service_role;
