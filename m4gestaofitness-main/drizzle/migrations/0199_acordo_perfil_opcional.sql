-- 0199 — M4 Acordo, passo 2a (Gustavo 10/12, «segue nessa ordem»): a trava dos tipos.
-- Contrato pode existir SEM tipo de leitura (perfil null): fica guardado e classificado pela subcategoria, e só é
-- lido quando a subcategoria ganhar ficha + gabarito. Quem decide é a subcategoria:
--   · perfil null exige subcategoria;
--   · perfil vindo da subcategoria (m4_acordo_subcategorias.perfil) quando o envio só disser a subcategoria;
--   · o CHECK legal_contratos_perfil_ck (5 tipos) continua — perfil null já passa nele; tipo novo entra pela lista.
-- ⚠️ O Acordo do main indexa PERFIL_FICHA[perfil] sem guarda (contratos.functions.ts, pesoPapel): contrato sem
-- tipo criado pelo preview pode quebrar a lista do main até o código novo ser publicado. Nenhum foi criado.
-- Reversível: set not null volta enquanto nenhum contrato tiver perfil null.

-- O padrão 'locacao' saía em silêncio: um AVCB enviado só com subcategoria virava locação e seria lido com o
-- gabarito da locação (medido no teste desta migration). O único envio (ImportarContratoPanel) passa perfil.
alter table public.legal_contratos alter column perfil drop default;
alter table public.legal_contratos alter column perfil drop not null;
alter table public.legal_contratos add constraint legal_contratos_classificado_ck
  check (perfil is not null or subcategoria is not null);

create or replace function public.legal_contrato_preencher_novo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.unit_id is distinct from old.unit_id and new.unidade_id is not distinct from old.unidade_id then
    new.unidade_id := null;
  end if;
  if tg_op = 'UPDATE' and new.perfil is distinct from old.perfil and new.subcategoria is not distinct from old.subcategoria then
    new.subcategoria := null;
  end if;
  if new.unidade_id is null then
    select id into new.unidade_id from public.m4_unidades where legal_unit_id = new.unit_id;
  end if;
  if new.subcategoria is null and new.perfil is not null then
    select key into new.subcategoria from public.m4_acordo_subcategorias where perfil = new.perfil order by ordem limit 1;
  end if;
  if new.perfil is null and new.subcategoria is not null then
    select perfil into new.perfil from public.m4_acordo_subcategorias where key = new.subcategoria;
  end if;
  return new;
end;
$$;
revoke all on function public.legal_contrato_preencher_novo() from public, anon, authenticated;
grant execute on function public.legal_contrato_preencher_novo() to service_role;

drop trigger legal_contratos_preencher_novo on public.legal_contratos;
create trigger legal_contratos_preencher_novo before insert or update of unit_id, perfil, subcategoria on public.legal_contratos
  for each row execute function public.legal_contrato_preencher_novo();
