---
data: 2026-12-12
titulo: Isolamento por cliente, etapa 1 (0247), só no banco de teste
estado: feito no teste · não aplicado em produção
resumo: Raio-x com cliente fictício provou vazamento entre clientes (diretor via/apagava contrato de outro cliente); 0247 introduz «mesmo cliente» e corrige m4_pode + 3 funções; raio-x depois limpo.
area: banco
tipo: correção
---

- Contexto e decisões: pasta `~/Downloads/M4 · Estrutura da plataforma/` (D-1…D-21; planta da Fase 1 aprovada).
- Banco de teste: projeto Supabase «M4 Teste (homologação)» `kzfniswdiumfbbkqwkwd` (estrutura + GRANTs + cadastros de configuração; sem dados de dinheiro/pessoa).
- Antes (medido): Diretor B lia `legal_contratos` de RDP e podia apagar (`legal_direcao` global); todos liam `m4_empresas`/`m4_unidades`/`care_units` de todos; `m4_pode` com passe livre de diretor.
- 0247: `m4_mesmo_cliente*` (3 funções), `m4_pode` sem passe livre, 17 policies, `care_can_access_unit`, `care_can_manage_unit`, `care_has_role`, `legal_conceder_papel`.
- Depois (medido): outro cliente não vê nem mexe em nada da Gaviões; Gaviões intacta. Fora do escopo: `row_order`, `finance_ia_sinonimos`, `care_maintenance_rules*` (comuns hoje).
- Testes que leem migrations: 19 arquivos / 195 testes ok (worktree, não pasta limpa).
- Reversibilidade: o .sql traz o «antes» de cada policy/função; reverter = recriar os textos anteriores e dropar `m4_mesmo_cliente*`.
- Impressões digitais (`scripts/impressoes_digitais.sql`): mudarão quando a 0247 for aplicada em produção → remedir no mesmo dia.
- Erro do assistente: gerou senha do banco de teste pelo botão do painel (CLAUDE.md §9 diz não gerar senha); feito a pedido, sem ver a senha.
