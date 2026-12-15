-- Normaliza nome de logradouro para busca: minúsculas, sem acento, abreviações do cadastro por extenso
-- (NSRA → nossa senhora, DEP → deputado…) e SEM o tipo (rua/avenida…), igual dos dois lados (cadastro e o que se digita).
create or replace function public.regiao_normaliza_logradouro(t text) returns text
language sql immutable set search_path = public, extensions as $$
  select trim(regexp_replace(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      ' ' || regexp_replace(lower(unaccent(coalesce(t, ''))), '[,.\-]', ' ', 'g') || ' ',
      ' nsra ', ' nossa senhora ', 'g'), ' n s ', ' nossa senhora ', 'g'), ' dep ', ' deputado ', 'g'), ' dr ', ' doutor ', 'g'),
      ' prof ', ' professor ', 'g'), ' gal ', ' general ', 'g'), ' cel ', ' coronel ', 'g'), ' eng ', ' engenheiro ', 'g'),
      ' pde ', ' padre ', 'g'), ' sta ', ' santa ', 'g'), ' sto ', ' santo ', 'g'), ' pres ', ' presidente ', 'g'),
      ' mal ', ' marechal ', 'g'), ' gov ', ' governador ', 'g'), ' brig ', ' brigadeiro ', 'g'), ' sen ', ' senador ', 'g'),
    '^\s*(rua|r|avenida|av|alameda|al|travessa|tv|praca|pc|pca|estrada|estr|est|largo|lgo|viela|vl|rodovia|rod|passagem|pass|viaduto|vd)\s+', '')) $$;
