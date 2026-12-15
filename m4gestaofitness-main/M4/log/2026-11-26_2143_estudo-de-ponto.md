---
data: 2026-11-26
titulo: Estudo de ponto (ferramenta) — bases públicas no banco, preview no ar; disco do Supabase encheu (~6 min fora)
estado: preview
resumo: /ferramentas/estudo-de-ponto no preview (ramo estudo-de-ponto); migration 0098 aplicada e bases carregadas (2,1 GB); banco caiu 18:29–18:35 por disco de 2 GB cheio durante a carga
area: ferramentas
tipo: build
---

- Pedido do Gustavo: ferramenta à la Geofusion, «o mais completa possível», em Ferramentas; SP agora, Brasil depois.
- Tela: /ferramentas/estudo-de-ponto — busca de endereço própria (lotes do GeoSampa), raio 1/1,5/2 km, isócronas 5/10/15 min a pé e 5/10 de carro (pgRouting sobre OSM), mapa MapLibre/OpenFreeMap (nada do Google no mapa: termos do Places).
- Bases (tabelas regiao_*, migration 0098, RLS em todas, nada alcançável por anon/authenticated; funções só service_role):
  Censo 2022 por setor (SP estado) + renda do responsável + renda domiciliar per capita da amostra por área de ponderação (Tab 8.3);
  IPTU 2026 por lote (1,67 mi) com ponto do GeoSampa; ITBI 2024–out/2026 (495 mil localizadas de 644 mil); GeoSampa (transporte, parques, escolas,
  saúde, feiras, favelas, HIS/HMP, zoneamento 18.177); RAIS 2025 por CEP (5,26 mi vínculos localizados); CNPJ 11/2026 sem MEI (1,65 mi, porte e capital);
  IPCA (SIDRA 1737) jul/2022→out/2026 = ×1,2019.
- Método da população: setor cortado pela borda entra pela fração das unidades residenciais do IPTU dentro da área (dasimétrico); sem IPTU (favela), pela área.
  Prédios novos = unidades IPTU 2023+ e metade de 2022 × moradores/domicílio do setor (LOTE a lote; o estudo anterior por quadra dava 71,8 mil no Ibitirama 1,5 km, este dá 70,3 mil — a quadra puxava um condomínio de 310 unid. a 1.655 m).
- Conferência Ibitirama 1,5 km (local = Supabase, 10 números idênticos): 70.295 moradores, renda dom. corrigida R$ 8.677, 2.795 vendas/12m, HIS/HMP 4.698, 17.701 empregos, 39 academias CNAE 9313, 29.209 a 15 min a pé.
- Relatórios de terceiros (DS Fitness R$ 10.042; Sejas R$ 3.497): reconstruído — DS = renda DOMICILIAR MÉDIA projetada 9,77% a.a. até 2026, com o ponto em São Caetano; base 2022 ≈ Censo. Sejas: R$ 3.497 não bate com o Censo 2022 do distrito; «2,12 pessoas/dom» divide por domicílios totais (vagos inclusos).
- 🔴 ERRO DO ASSISTENTE: carreguei ~1 GB sem conferir o disco do projeto (2 GB). Disco encheu, Postgres em PANIC, banco fora do ar 21:29:02–~21:35 UTC (18:29–18:35). O Supabase expandiu sozinho para 8 GB (incluído no Pro; cooldown de 4 h). Nenhum dado perdido (ITBI interrompido foi desfeito pela transação). Lição: medir disco livre antes de carga; carregar.sh ganhou trava de tamanho (LIMITE_GB=5).
- Credencial: a senha do banco foi REDEFINIDA com autorização explícita dele («faça tudo isso sozinho»), gerada no Mac e colada por área de transferência — nunca passou pelo chat; mora só em ~/.config/m4/supabase-db.env (600). Nada do M4 usava a senha antiga (conferido em pg_stat_activity).
- Reversibilidade: tabelas regiao_* e funções são aditivas — dá para apagar sem afetar o resto; o disco de 8 GB não volta a 2 GB.
- Pendente: «pode publicar» (main); Brasil inteiro (IBGE); Pesquisa OD do Metrô (portal fora do ar); POF/potencial de gasto; busca de endereço levou ~10 s na 1ª chamada (Micro) — medir de novo; pontos HIS/HMP poluem o mapa (filtrar 2024+); nome do município nas áreas de ponderação de fora de SP («Área 003» é São Caetano).
