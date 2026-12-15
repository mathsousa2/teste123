-- 0193 · Endereço e horário das unidades = o que o site já mostra no «Como chegar» (src/lib/m4/academias.ts);
-- filial do EVO = evo_credentials.evo_branch_id (o M4 Contas). Gustavo, 09/12/2026: «os endereços temos todos no
-- proprio site em como chegar», «horarios de funcionamento também», «o codigo da filial do sistema da evo também tem no contas».
-- Só preenche o que está vazio (coalesce); nada é apagado.

update public.m4_unidades u set
  cep = coalesce(u.cep, v.cep), logradouro = coalesce(u.logradouro, v.logradouro), numero = coalesce(u.numero, v.numero),
  bairro = coalesce(u.bairro, v.bairro), cidade = coalesce(u.cidade, 'São Paulo'), uf = coalesce(u.uf, 'SP'),
  horario = coalesce(u.horario, v.horario), atualizado_em = now()
from (values
  ('rdp', '03453000', 'Av. Rio das Pedras', '341', 'Parque Maria Luiza', 'Aberta 24 horas, todos os dias'),
  ('ari', '03453100', 'Av. Rio das Pedras', '1793', 'Aricanduva', 'Aberta 24 horas, todos os dias'),
  ('tai', '02858040', 'Av. Dep. Cantídio Sampaio', '5001', 'Jardim Brasília', 'Seg. a sex. 6h às 22h · sáb. e dom. 9h às 15h')
) as v(legal, cep, logradouro, numero, bairro, horario)
where u.legal_unit_id = v.legal;

update public.m4_unidade_sistemas s set filial = e.evo_branch_id::text
from public.m4_unidades u join public.evo_credentials e on e.unit_id = u.legal_unit_id
where s.unidade_id = u.id and upper(s.sistema) = 'EVO' and s.filial is null and e.evo_branch_id is not null;
