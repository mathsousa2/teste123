-- 0253 · Isolamento por cliente, etapa 2 (parte 1): as duas tabelas de banco que não diziam de qual cliente é a linha.
-- banco_conexoes (a conexão Santander de cada CNPJ) e banco_contrapartes (a regra «este CNPJ vai para esta linha
-- da DRE», que é escolha PRIVADA de cada cliente, D-15) passam a ter empresa_id. As regras de acesso NÃO mudam
-- aqui (continuam «só o admin»); elas mudam na obra «admin próprio do cliente». Só acrescenta; nada é apagado.

alter table public.banco_conexoes     add column if not exists empresa_id text references public.m4_empresas(id);
alter table public.banco_contrapartes add column if not exists empresa_id text references public.m4_empresas(id);

-- Conexão: o cliente é o da unidade cuja empresa jurídica (CNPJ) é a da conexão.
update public.banco_conexoes c set empresa_id = u.empresa_id
  from public.m4_unidades u
 where u.entidade_id = c.entidade_id and c.empresa_id is null;

-- Contrapartes: hoje existe um cliente só com dados (as 9 regras são da Gaviões).
update public.banco_contrapartes set empresa_id = 'gavioes' where empresa_id is null;

create index if not exists banco_conexoes_empresa on public.banco_conexoes (empresa_id);
create index if not exists banco_contrapartes_empresa on public.banco_contrapartes (empresa_id);

-- Linha nova sem cliente: a conexão herda da unidade do CNPJ; a contraparte, do cliente de quem cadastrou
-- (se ele atua em um cliente só). Se não der para saber, fica vazio — nunca um cliente chutado.
create or replace function public.banco_preencher_cliente()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.empresa_id is null then
    if tg_table_name = 'banco_conexoes' then
      select u.empresa_id into new.empresa_id from public.m4_unidades u where u.entidade_id = new.entidade_id limit 1;
    else
      select min(a.empresa_id) into new.empresa_id from public.m4_atuacoes a
       where a.user_id = coalesce(new.criada_por, auth.uid())
      having count(distinct a.empresa_id) = 1;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.banco_preencher_cliente() from public, anon, authenticated;
grant execute on function public.banco_preencher_cliente() to service_role;

drop trigger if exists banco_conexoes_cliente on public.banco_conexoes;
create trigger banco_conexoes_cliente before insert or update of entidade_id, empresa_id on public.banco_conexoes
  for each row execute function public.banco_preencher_cliente();
drop trigger if exists banco_contrapartes_cliente on public.banco_contrapartes;
create trigger banco_contrapartes_cliente before insert on public.banco_contrapartes
  for each row execute function public.banco_preencher_cliente();
