---
data: 2026-12-09
titulo: Permissões unificadas — camada 1 (0178)
estado: em andamento
resumo: Lista única de cargos, empresas (M4 + Gaviões), vínculo ≠ atuação; tabelas novas aplicadas, nenhuma regra trocada
area: m4
tipo: decisao
---
- Problema: papéis em 3 listas (app_role, care_role, legal_role) com nomes repetidos (admin, diretor, sócio, gerente geral, 3 gerentes).
- Decisões do Gustavo (08–09/12): cargo único por pessoa × empresa + módulos marcados + unidades; os 3 gerentes = «Gerente de unidade»; «líder» some; manutenção = Gerente › Técnico de manutenção de equipamentos › Auxiliar (4ª unidade); a M4 é empresa da plataforma (Contas, Equipe, Insumo, Acordo; Zelo não agora); vínculo (quem contrata) ≠ atuação (onde trabalha).
- Admin virou chave da pessoa (`m4_admins`), não cargo.
- 0178 aplicada em 09/12 (ramo `permissoes-unificadas`, e878dd6c): m4_empresas, m4_unidades (ponte care_unit_id/legal_unit_id), m4_cargos (11, com `superior`), m4_admins, m4_vinculos, m4_atuacoes, m4_atuacao_modulos, m4_atuacao_unidades. RLS nas 8, anon sem grant, escrita só service_role.
- Medido depois: 2 empresas, 4 unidades (3 Gaviões casadas 1-1 + Sede M4), 11 cargos, 1 admin, 1 atuação (Gustavo: Gaviões, diretor, Contas+Acordo).
- Reversível: drop das 8 tabelas (nada aponta para elas).
- Pendente: camada 2 (has_role/care_*/legal_* lendo o modelo novo — só com o código no main), troca dos ~30 arquivos, tela única de Pessoas, etapa 2 (separar dados por empresa). Impressões digitais: remedir quando a camada 2 mudar funções.
