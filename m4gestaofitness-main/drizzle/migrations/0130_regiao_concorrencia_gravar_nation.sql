-- 0130 · regiao_concorrencia_gravar_rede: a regra «Smart Fit, Nation e Bio Ritmo não aceitam Wellhub» (Gustavo) reconhece o nome
-- gravado da rede, «Nation CT». Só a função. Reversível: reaplicar a da 0129.
set search_path = public, extensions;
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
