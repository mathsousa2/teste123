-- 0245 — Categoria «Gerida pela M4» (Gustavo 12/12: «pode aplicar, lepada e rosa de ouro ficam de fora»).
-- Diz só que a M4 faz a gestão da empresa — nada sobre sócios ou grupo (0244). Marcadas: as 3 academias com unidade
-- no M4 (Rio das Pedras, Aricanduva, Taipas/X4), achadas por m4_unidades.entidade_id. LEPADA e Rosa de Ouro, não.
-- Reverter: ativo = false na categoria e nas marcações.
insert into public.m4_empresa_categorias (slug, nome, campos, ordem) values ('gerida', 'Gerida pela M4', '[]', 2)
on conflict (slug) do nothing;
insert into public.m4_entidade_categorias (entidade_id, categoria)
select distinct u.entidade_id, 'gerida' from public.m4_unidades u where u.entidade_id is not null
on conflict do nothing;
