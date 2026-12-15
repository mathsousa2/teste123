---
data: 2026-12-10T19:42:00Z
titulo: Conferência no M4 Acordo passa a ser só do cargo Advogado + admin do sistema (0210)
estado: APLICADO E CONFERIDO no banco (compartilhado com produção); código no preview; NÃO no main
resumo: legal_pode_conferir reescrita — sai diretor/diretor financeiro/diretor de operações e papéis antigos do Legal; medido 3/3 antes e depois, ninguém perdeu acesso
area: legal
tipo: decisao
---

- **Gustavo, 10/12**: escolheu «Advogado + você (Recomendado)» depois de perguntar «adm é um cargo?» — admin NÃO é cargo: é o papel `admin` do sistema (`has_role`, `legal_admin_global`); cargos são `m4_cargos` (18, inclui advogado; não inclui admin nem gerente geral); papéis antigos ficam em `legal_user_roles`.
- ⚠️ **Erro meu**: na resposta anterior listei admin, cargos e papéis antigos juntos como se fossem a mesma coisa; ele precisou perguntar.
- **0210_acordo_confere_so_advogado**: `create or replace legal_pode_conferir` = `legal_admin_global` OU `m4_pode(acordo, editar, ['advogado'], unidade)`. Mesma assinatura → ACL igual (conferida). 3 arquivos; `schema_migrations` último = 0210.
- **Medido antes e depois**: 1 usuário × 3 unidades = 3/3 pode conferir nos dois momentos (ele é admin global e é o único `legal_user_roles`). Cargo advogado: 0 pessoas.
- **Alcance**: conferir/desfazer campo e faixa; policy `legal_devolucoes_devolver`; `m4_solicitacao_atender` (já aceitava admin à parte). Pedir correção não usa esta função (`legal_ve_finance`).
- ⚠️ O banco é o mesmo de produção: a regra já vale lá, embora o código do ramo não esteja no main (a função não depende de código novo).
- Checagens: tsc 0; vitest 179 / 2538; build ok; routeTree 0; porteira 0.
- **Reversível**: voltar ao corpo da 0186.
