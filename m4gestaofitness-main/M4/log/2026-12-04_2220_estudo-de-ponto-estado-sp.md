---
data: 2026-12-04
titulo: Estudo de ponto ampliado para o estado de SP (606 municípios fora da Grande SP), no preview
estado: preview
resumo: 0158+0159 aplicadas; ruas do CNEFE compactas (270 mil ruas, 7,9 mi números, +0,22 GB), RAIS, CNPJ (2,53 mi), polos OSM e régua do interior; a pé/de carro seguem só na Grande SP
area: estudo-de-ponto
tipo: build
---

- Pedido: «avenida general carneiro 2218 sorocaba» caía fora da cobertura; o Gustavo escolheu o estado de SP inteiro (opção 2).
- Ramo `estudo-estado-sp` (5b15ade8 + 2º commit), preview avançado sem reescrever (870684d4). NÃO está no `main`; aguarda «pode publicar».
- Banco (compartilhado com produção, migrations aditivas): 0158 = `regiao_municipio.rmsp` + 606 municípios, `regiao_rua` (RLS, só service_role), `regiao_buscar_rua`, `regiao_endereco_proximo` também nas ruas do estado, 1.259 polos OSM, réguas `interior_*`, `regiao_estudo` aceita o estado (pé/carro recusados fora da Grande SP), `cd_mun` em emprego/empresa. 0159 = `interior_moradores_por_academia` 2.066. Aplicadas por DB_URL + linha em `supabase_migrations.schema_migrations`.
- Decisão de método: em vez de geocodificador externo (Nominatim não tem o número em Sorocaba — devolve a avenida inteira), CNEFE COMPACTO, uma linha por rua com números e posições. Mantém a decisão de 27/11 (não guardar o CNEFE endereço a endereço). Reversível: drop table regiao_rua.
- Cargas (scripts/regiao/carregar_estado_sp.sh; preparo em scripts/regiao/estado-sp, brutos em ~/Downloads/estudo-ponto-bases/estado-sp): ruas 270.061; RAIS 2025 72.047 CEPs, 6,44 mi vínculos (84% dos 7,70 mi localizados por CEP); CNPJ 11/2026 sem MEI 2.530.981, 54% pelo número da rua, 36% pelo CEP, 10% sem posição. CNPJ carregado em 5 partes (WAL ficou em 1,58 GB).
- Réguas conferidas: as fórmulas recalculam as rmsp_* (7.082 / 2.315 / 6.303 / 34,7 / 36,3 / 66,9 / 0,381 / 9.911). Interior: 2.373 hab/km², R$ 1.904, R$ 5.227, 16,2% apto, 33,3% B2+, 65,2% 15–59, 0,272 emprego/morador.
- Medido na tela do preview: a busca acha o 2218 exato; estudo raio 1,5 km = 46.114 moradores, R$ 3.446 per capita, 26 academias, aviso «fora da Grande SP», botões a pé/carro desligados. Campinas centro: 61.362 moradores, 102 academias. Tempo do estudo 4,7 s (Sorocaba) e 13,8 s (Campinas, primeira chamada).
- Disco: banco 4,53 GB; painel 12 GB. O SPEND CAP do Supabase está ligado e limita o disco a 8 GB para redimensionar — subir para 20 GB exige desligar o limite de gastos; não mexi (decisão do Gustavo).
- Pendente: isócronas a pé/de carro no estado (malha OSM + pgRouting, a parte pesada; disco do Mac com ~8 GB livres); estações de trem fora da Grande SP ficaram de fora de propósito.
- Lição: `rmsp_codigos.txt` não tem o código Receita da capital (7107) e `rmsp_ibge6.txt` não tem 355030 — filtro «fora da Grande SP» por essas listas inclui a capital; os scripts novos excluem a capital à parte.
