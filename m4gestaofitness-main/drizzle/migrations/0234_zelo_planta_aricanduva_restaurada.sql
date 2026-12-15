-- 0234 — Planta do Zelo de Aricanduva: floors.terreo.desenho e floors.mezanino.desenho, MISTO (Gustavo 11/12:
-- «vestiário da versão nova superior … escada de entrada na planta do térreo/mezanino e grossura/ajustes ao redor/
-- paredes também superior, o resto prefiro a versão de hoje»; «deixe tudo preto essa parede próxima ao vestiário»).
-- Fonte: 0681-AG-ACD-ARQ-EXE-0303-RF-LAY-R00.dxf (térreo à esquerda, mezanino à direita), quadro do Zelo:
--   X = (x − 6,052)·10 no térreo, (x − 25,454)·10 no mezanino; Y = (6,307 − y)·10 (decímetros, y para baixo).
-- Composição: paredes (traço e cheias) do DXF em toda a planta, e paredes desenhadas só como contorno (dois traços
-- paralelos a 6–35 cm, sobreposição ≥ 25 cm) preenchidas; portas, louças, vidros e escada do DXF só nas regiões
-- vestiários do térreo (x −2…77, y 253…332) e escada de entrada (x 123…152, y 130…200, nos dois andares);
-- fora delas, as escadas de hoje (floors.<andar>.stairs). walls/stairs/zonas ficam como estavam (cópia em 0232).
-- ⚠️ Gravado em 11/12 pelo app logado (mesmo caminho da 0233); aqui só a conferência.
do $$ begin
  if not exists (select 1 from public.care_floorplans
     where id = '9cbcbd24-6f2b-427b-bfc8-fffc4d1682f9'
       and data->'floors'->'terreo' ? 'desenho' and data->'floors'->'mezanino' ? 'desenho') then
    raise exception '0234: desenho de Aricanduva ausente';
  end if;
end $$;
