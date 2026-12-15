-- 0104 · Estudo de ponto: empresas grandes com nome legível — quando o nome fantasia é código de filial («FILIAL 1269»,
-- «EST UNIF», «AGENCIA …»), usa a razão social. Assinatura igual → CREATE OR REPLACE preserva a ACL; reafirmada.
set search_path = public, extensions;
create or replace function public.regiao_empregos_area(lat float8, lon float8, area geometry)
returns jsonb language sql stable set search_path = public, extensions as $$
with c as (select st_setsrid(st_point(lon, lat), 4326) c),
e as (select * from regiao_emprego where geom && area and st_intersects(geom, area)),
sub as (select k::int s, sum(v::numeric) n from e, jsonb_each_text(e.por_subsetor) x(k, v) group by 1),
emp as (select m.*, round(st_distance(m.geom::geography, c.c::geography)) d from regiao_empresa m, c where m.geom && area and st_intersects(m.geom, area))
select jsonb_build_object(
  'rais', jsonb_build_object('empregos', coalesce(sum(e.vinc),0), 'em_50mais', coalesce(sum(e.vinc_50mais),0), 'em_250mais', coalesce(sum(e.vinc_250mais),0),
     'estab_com_empregados', coalesce(sum(e.estab),0), 'estab_50mais', coalesce(sum(e.estab_50mais),0),
     'por_setor', (select jsonb_agg(jsonb_build_object('setor', nome, 'empregos', n) order by n desc) from sub join (values
        (1,'Extrativa mineral'),(2,'Minerais não metálicos'),(3,'Metalurgia'),(4,'Mecânica'),(5,'Elétrico e comunicações'),(6,'Material de transporte'),
        (7,'Madeira e mobiliário'),(8,'Papel e gráfica'),(9,'Borracha, fumo e couro'),(10,'Química'),(11,'Têxtil'),(12,'Calçados'),(13,'Alimentos e bebidas'),
        (14,'Serviços de utilidade pública'),(15,'Construção civil'),(16,'Comércio varejista'),(17,'Comércio atacadista'),(18,'Instituições financeiras'),
        (19,'Serviços técnicos e administrativos'),(20,'Transporte e comunicações'),(21,'Alojamento e alimentação'),(22,'Saúde'),(23,'Ensino'),
        (24,'Administração pública'),(25,'Agropecuária')) v(cod, nome) on v.cod = sub.s)),
  'cnpj', (select jsonb_build_object('ativos', count(*), 'grandes', count(*) filter (where porte = '05'), 'grandes_sedes', count(*) filter (where porte = '05' and matriz),
     'maiores', (select jsonb_agg(x) from (select case when nome is null or nome ~* '^(filial|agencia|ag[ .]|est |loja|unidade|pa |posto|cd |centro de distribui|[0-9])' or length(nome) < 4 then coalesce(razao_social, nome) else nome end nome, cnae_descricao, round(capital_social) capital_social, d, matriz from emp where porte = '05' and matriz and cnae !~ '^(646|68|4110|7020)' order by capital_social desc nulls last limit 15) x),
     'filiais_de_grandes', (select jsonb_agg(x) from (select case when nome is null or nome ~* '^(filial|agencia|ag[ .]|est |loja|unidade|pa |posto|cd |centro de distribui|[0-9])' or length(nome) < 4 then coalesce(razao_social, nome) else nome end nome, cnae_descricao, d from emp where porte = '05' and not matriz and cnae !~ '^(646|68|4110|7020)' order by capital_social desc nulls last limit 15) x),
     'academias', (select jsonb_agg(x order by x.d) from (select coalesce(nome, razao_social) nome, nome is not null fantasia, abertura, d, localizado_por from emp where cnae = '9313100') x)) from emp)
) from e $$;

revoke execute on function public.regiao_empregos_area(float8, float8, geometry) from public, anon, authenticated;
grant execute on function public.regiao_empregos_area(float8, float8, geometry) to service_role;
