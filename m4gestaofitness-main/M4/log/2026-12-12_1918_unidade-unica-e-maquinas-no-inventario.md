---
data: 2026-12-12
titulo: 0247 e 0248 aplicadas em produção; máquinas no inventário (etapa 1) no preview
estado: 0247/0248 aplicadas no banco de produção (livro supabase_migrations 20261212183258 e 20261212184814); código só no ramo estrutura-fase1 e no preview, NÃO no main
resumo: Isolamento por cliente e unidade única no banco real (acesso do Gustavo idêntico antes×depois); QR /marca/unidade/inventario/<categoria>/<nº> abre a aba Manutenção (MaquinaDoQR) e categoria antiga redireciona.
area: banco
tipo: registro
---

- 0247 aplicada em produção às 18h32 UTC e 0248 às 18h48 UTC, cada uma numa transação, com o .sql inteiro registrado em supabase_migrations.schema_migrations.
- Conferência: acesso do único usuário aprovado (13 tabelas + funções de acesso RDP/ARI/TAI) idêntico antes e depois; 3 unidades batem nos 3 cadastros.
- ⚠️ O código que usa m4_criar_unidade (Contas › Unidades) está só no preview; o main ainda chama admin_create_unit (intocada) — sem regressão.
- Máquinas no inventário: componente MaquinaDoQR (ex-zelo.m.$code), PecaPorQR, rota do inventário com guarda leve para peça numerada (sem rede, para o offline) e ?aba=inventario para a ficha do admin.
- Defeito achado no teste do preview e corrigido: o redirecionamento para a categoria certa perdia ?aba=inventario.
- Pendente: as impressões digitais (scripts/impressoes_digitais.sql) não são remedidas desde 08/10 e mudam com a 0247/0248.
- Reversibilidade: 0247/0248 trazem o texto antigo de cada policy/função; as colunas novas são aditivas. O código do preview volta avançando o preview para o tree anterior.
