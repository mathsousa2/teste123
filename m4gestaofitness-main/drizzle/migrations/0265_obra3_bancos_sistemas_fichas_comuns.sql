-- 0265 · Obra 3 (14/12/2026): bancos e sistemas como FICHAS COMUNS do cadastro único.
-- Os 16 bancos e os 4 sistemas já estão em entidades_juridicas (0243, categorias «financeira» e «sistema»).
-- Aqui: (1) a cor do texto do selo de cada banco vira dado; (2) as 6 colunas que guardavam o banco ou o
-- sistema como TEXTO ganham a ligação com a ficha, AO LADO do texto (nada sai); (3) o banco preenche
-- a ligação sozinho quando alguém grava o texto. Telas continuam iguais. Reversível: não usar as colunas novas.

-- 1. Cor do texto do selo (estava só no código, src/lib/m4/unidades.ts).
update public.m4_entidade_categorias c
   set valores = c.valores || jsonb_build_object('cor_texto', v.fg), atualizado_em = now()
  from (values ('341','#FFFFFF'),('237','#FFFFFF'),('033','#FFFFFF'),('001','#003DA5'),('104','#F39200'),
               ('260','#FFFFFF'),('077','#FFFFFF'),('336','#FFFFFF'),('208','#FFFFFF'),('422','#C8A45D'),
               ('756','#7DB61C'),('748','#FFFFFF'),('197','#FFFFFF'),('323','#FFFFFF'),('290','#FFFFFF'),
               ('403','#FFFFFF')) v(compe, fg)
 where c.categoria = 'financeira' and c.valores->>'compe' = v.compe and not (c.valores ? 'cor_texto');

-- 2. Achar a ficha: banco pelo código COMPE ou pelo nome; sistema pelo nome. Nome compara sem acento e sem caixa.
create or replace function public.m4_sem_acento(t text) returns text language sql immutable
  set search_path = public as $$
  select lower(trim(translate(coalesce(t,''), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç', 'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc')))
$$;
create or replace function public.m4_banco_ficha(_codigo text, _nome text) returns uuid language sql stable
  security definer set search_path = public as $$
  select c.entidade_id from m4_entidade_categorias c join entidades_juridicas e on e.id = c.entidade_id
   where c.categoria = 'financeira' and c.ativo
     and ((_codigo is not null and c.valores->>'compe' = lpad(regexp_replace(_codigo, '\D', '', 'g'), 3, '0'))
       or (_codigo is null and _nome is not null and m4_sem_acento(e.nome) = m4_sem_acento(_nome)))
   limit 1
$$;
create or replace function public.m4_sistema_ficha(_nome text) returns uuid language sql stable
  security definer set search_path = public as $$
  select c.entidade_id from m4_entidade_categorias c join entidades_juridicas e on e.id = c.entidade_id
   where c.categoria = 'sistema' and c.ativo and m4_sem_acento(e.nome) = m4_sem_acento(_nome) limit 1
$$;
revoke execute on function public.m4_sem_acento(text) from public, anon, authenticated;
revoke execute on function public.m4_banco_ficha(text, text) from public, anon, authenticated;
revoke execute on function public.m4_sistema_ficha(text) from public, anon, authenticated;
grant execute on function public.m4_sem_acento(text), public.m4_banco_ficha(text, text), public.m4_sistema_ficha(text) to service_role;

-- 3. As ligações, ao lado do texto.
alter table public.m4_unidade_contas   add column if not exists banco_entidade_id   uuid references public.entidades_juridicas(id);
alter table public.m4_vinculos         add column if not exists banco_entidade_id   uuid references public.entidades_juridicas(id);
alter table public.banco_conexoes      add column if not exists banco_entidade_id   uuid references public.entidades_juridicas(id);
alter table public.financiamentos      add column if not exists banco_entidade_id   uuid references public.entidades_juridicas(id);
alter table public.divida_congelada    add column if not exists banco_entidade_id   uuid references public.entidades_juridicas(id);
alter table public.m4_unidade_sistemas add column if not exists sistema_entidade_id uuid references public.entidades_juridicas(id);

-- 4. Preencher o que já existe, sem mexer na data de «última alteração».
alter table public.financiamentos disable trigger user;
alter table public.divida_congelada disable trigger user;
alter table public.banco_conexoes disable trigger user;
update public.m4_unidade_contas   set banco_entidade_id   = m4_banco_ficha(banco_codigo, null) where banco_codigo is not null;
update public.m4_vinculos         set banco_entidade_id   = m4_banco_ficha(banco_codigo, null) where banco_codigo is not null;
update public.banco_conexoes      set banco_entidade_id   = m4_banco_ficha(null, banco)        where banco is not null;
update public.financiamentos      set banco_entidade_id   = m4_banco_ficha(null, banco)        where banco is not null;
update public.divida_congelada    set banco_entidade_id   = m4_banco_ficha(null, banco)        where banco is not null;
update public.m4_unidade_sistemas set sistema_entidade_id = m4_sistema_ficha(sistema)          where sistema is not null;
alter table public.financiamentos enable trigger user;
alter table public.divida_congelada enable trigger user;
alter table public.banco_conexoes enable trigger user;

-- 5. Daqui para frente o banco preenche sozinho quando o texto é gravado.
create or replace function public.m4_liga_banco_por_codigo() returns trigger language plpgsql
  security definer set search_path = public as $$
begin new.banco_entidade_id := case when new.banco_codigo is null then null else m4_banco_ficha(new.banco_codigo, null) end; return new; end $$;
create or replace function public.m4_liga_banco_por_nome() returns trigger language plpgsql
  security definer set search_path = public as $$
begin new.banco_entidade_id := case when new.banco is null then null else m4_banco_ficha(null, new.banco) end; return new; end $$;
create or replace function public.m4_liga_sistema() returns trigger language plpgsql
  security definer set search_path = public as $$
begin new.sistema_entidade_id := case when new.sistema is null then null else m4_sistema_ficha(new.sistema) end; return new; end $$;
revoke execute on function public.m4_liga_banco_por_codigo() from public, anon, authenticated;
revoke execute on function public.m4_liga_banco_por_nome() from public, anon, authenticated;
revoke execute on function public.m4_liga_sistema() from public, anon, authenticated;

create trigger m4_unidade_contas_liga_banco before insert or update of banco_codigo on public.m4_unidade_contas
  for each row execute function public.m4_liga_banco_por_codigo();
create trigger m4_vinculos_liga_banco before insert or update of banco_codigo on public.m4_vinculos
  for each row execute function public.m4_liga_banco_por_codigo();
create trigger banco_conexoes_liga_banco before insert or update of banco on public.banco_conexoes
  for each row execute function public.m4_liga_banco_por_nome();
create trigger financiamentos_liga_banco before insert or update of banco on public.financiamentos
  for each row execute function public.m4_liga_banco_por_nome();
create trigger divida_congelada_liga_banco before insert or update of banco on public.divida_congelada
  for each row execute function public.m4_liga_banco_por_nome();
create trigger m4_unidade_sistemas_liga_sistema before insert or update of sistema on public.m4_unidade_sistemas
  for each row execute function public.m4_liga_sistema();
