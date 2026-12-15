---
data: 2026-12-12 17:03 UTC
titulo: Cadastro único de Empresas, etapa 1 — 0243 aplicada (32 empresas, entidades_juridicas vira a tabela-mãe) e tela Configurações › Empresas no preview
estado: NÃO no main — ramo configuracoes-nova (ed240553), preview avançado; 0243 APLICADA no banco
resumo: entidades_juridicas ganhou nome/documento/site/logo/cor/ativo (CNPJ opcional); categorias como dado, várias por empresa; 5 tabelas ganharam entidade_id; 9/9 contrapartes, 2/2 agregadores, franqueadora e M4 ligadas; 16 bancos e 4 sistemas «a cadastrar»
area: banco
tipo: registro
---

- **Decisão dele (12/12):** «primeiro vamos fazer aquela centralização de dados como empresa depois vamos para parte de cadastro de sócios». Antes (11/12) propôs quadro societário formando o grupo automaticamente — ⏳ adiado por ele para depois da centralização.
- **Escolha minha, com o motivo:** NÃO criar tabela nova. A tabela-mãe é `entidades_juridicas`, que já era a «uma fonte só» do 0189 (a unidade lê o CNPJ dela; `banco_conexoes.entidade_id` aponta para ela). Lição da Escada: grep pelo conceito antes de criar tabela.
- **0243:** `cnpj` e `razao_social` passam a aceitar nulo; novas colunas `nome` (not null), `documento` (cnpj|exterior|a_cadastrar, check «cnpj exige CNPJ»), `site`, `logo`, `cor`, `ativo`, `atualizado_em`. Tabelas `m4_empresa_categorias` (12 categorias, campos em jsonb) e `m4_entidade_categorias` (PK entidade+categoria, valores jsonb, ativo), RLS ligada com leitura só-admin. `entidade_id` em banco_contrapartes, m4_marcas, m4_empresas, m4_agregadores, m4_catalogo_marcas.
- **Medido depois de aplicar:** 32 entidades (5 antigas + 6 das contrapartes + M4 + franqueadora + 15 bancos + 4 sistemas; Mercado Pago veio das contrapartes e ganhou financeira+fornecedor). Ligadas: contrapartes 9/9, agregadores 2/2, m4_marcas 1/1, m4_empresas 1/2 (o tenant «gavioes» não é uma pessoa jurídica — fica nulo).
- **Código no ar checado antes de aplicar:** `origin/main` só lê `entidades_juridicas` em `banco.functions.ts` pelos ids das conexões (todas com CNPJ) — o CNPJ nulo não chega lá. No ramo, `banco.functions.ts` passou a tratar nulo (`?? nome`, `?? ""`) e `types.ts` foi atualizado à mão para a tabela.
- **Tela:** `src/components/configuracoes/EmpresasM4.tsx` + `src/lib/m4/empresas(.functions).ts` — filtros por categoria, busca (nome/razão/CNPJ), ficha com categorias, campos da categoria e «Ligado a esta empresa» (unidades, conexões com Ag., contrapartes, marca, agregador; banco conta conexões/financiamentos POR NOME até a etapa 3); Editar/Nova empresa (CNPJ conferido e único; tirar categoria = ativo false).
- **Conferências:** tsc ok; vitest 186 arquivos / 2.603 testes (era 185 / 2.601, +1 arquivo +2 testes); build ok; routeTree fora do commit (0 tela-teste); porteira 0 bloqueio.
- ⚠️ Local (5193) não tem a chave de serviço → a tela só lê no preview.
- ⚠️ Nomes vieram dos apelidos: «X4», «Lepada», «Padaria Rosas de Ouro» — ele pode renomear na tela.
- **Pendente:** etapas 2–5 (telas de Unidades lendo do cadastro, conta/conexão/financiamento por id, catálogo, índices); depois quadro societário.
- **Reversibilidade:** aditiva. Voltar = drop das colunas/tabelas novas e delete das 27 entidades criadas (nenhuma tem conexão bancária); `set not null` em cnpj/razão só se nenhuma ficar sem.
