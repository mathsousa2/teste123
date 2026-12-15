-- 0095 — «Trabalhe conosco»: terceira porta, prestador de serviço (12/11/2026).
-- Pedido do Gustavo (11/11): prestadores de serviço entram em «Trabalhe
-- conosco» (fornecedor vai para «Seja um fornecedor», à parte). E (12/11):
-- prestador não manda currículo — manda portfólio, site e/ou Instagram.
-- Aditiva: amplia o CHECK de `porta`, refaz o de `unidades` (prestador pode
-- marcar as unidades que atende, ou nenhuma), acrescenta `empresa`, `site` e
-- `instagram`, e solta o NOT NULL do arquivo SÓ para prestador (academia e
-- equipe M4 continuam obrigadas a mandar o PDF — vigiado por CHECK). Para o
-- prestador, portfólio, site e Instagram são TODOS opcionais (Gustavo, 12/11).
-- Nenhuma linha muda; nada é apagado. Reversível enquanto não houver linha
-- com porta = 'prestador'.

alter table public.m4_candidaturas drop constraint if exists m4_candidaturas_porta_check;
alter table public.m4_candidaturas add constraint m4_candidaturas_porta_check
  check (porta in ('academia', 'm4', 'prestador'));

alter table public.m4_candidaturas drop constraint if exists m4_candidaturas_unidades_conforme_porta;
alter table public.m4_candidaturas add constraint m4_candidaturas_unidades_conforme_porta check (
  (porta = 'academia' and cardinality(unidades) >= 1)
  or (porta = 'm4' and cardinality(unidades) = 0)
  or (porta = 'prestador')
);

alter table public.m4_candidaturas add column if not exists empresa text
  check (empresa is null or char_length(empresa) <= 160);
alter table public.m4_candidaturas add column if not exists site text
  check (site is null or char_length(site) <= 300);
alter table public.m4_candidaturas add column if not exists instagram text
  check (instagram is null or char_length(instagram) <= 100);

-- arquivo: obrigatório para academia/equipe M4; opcional para prestador
alter table public.m4_candidaturas alter column curriculo_path drop not null;
alter table public.m4_candidaturas alter column curriculo_nome drop not null;
alter table public.m4_candidaturas alter column curriculo_bytes drop not null;
alter table public.m4_candidaturas add constraint m4_candidaturas_material_conforme_porta check (
  (porta in ('academia', 'm4')
    and curriculo_path is not null and curriculo_nome is not null and curriculo_bytes is not null)
  or (porta = 'prestador'
    and ((curriculo_path is null) = (curriculo_nome is null))
    and ((curriculo_path is null) = (curriculo_bytes is null)))
);
