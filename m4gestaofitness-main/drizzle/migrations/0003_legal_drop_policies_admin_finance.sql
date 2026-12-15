-- As 7 policies do admin global do Finance saem. O que passa a governar o Legal
-- é o crachá do próprio módulo (legal_user_roles), pelas 19 policies criadas nos
-- prompts 34 e 35.
--
-- A porta dos fundos NÃO sai aqui: legal_admin_global() continua dentro das
-- funções novas, e é ela que garante que um admin do M4 sem crachá do Legal
-- ainda entre. Apagar a porta dos fundos é decisão separada, de outro dia.

drop policy legal_campos_admin     on public.legal_campos;
drop policy legal_contratos_admin  on public.legal_contratos;
drop policy legal_correcoes_admin  on public.legal_correcoes;
drop policy legal_documentos_admin on public.legal_documentos;
drop policy legal_faixas_admin     on public.legal_faixas;
drop policy legal_ia_uso_admin     on public.legal_ia_uso;
drop policy legal_paginas_admin    on public.legal_paginas;