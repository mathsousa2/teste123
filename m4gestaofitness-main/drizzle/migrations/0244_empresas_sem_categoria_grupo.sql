-- 0244 — Sai a categoria «Empresa do grupo» (Gustavo 12/12: «não quero "empresa do grupo"; a M4 na teoria é uma
-- empresa que faz a gestão de outras empresas e não faz parte desse grupo socioeconômico, por mais que eu seja fundador
-- da M4 e sócio de outras empresas»). Grupo, quando existir, sai do quadro societário (etapa dos sócios), não de etiqueta.
-- Nada se apaga: a categoria e as 5 marcações ficam com ativo = false (o «papel» de LEPADA e Rosa de Ouro fica guardado).
-- Reverter: ativo = true nas duas tabelas.
update public.m4_empresa_categorias set ativo = false where slug = 'grupo';
update public.m4_entidade_categorias set ativo = false, atualizado_em = now() where categoria = 'grupo' and ativo;
