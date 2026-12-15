---
data: 2026-11-26
titulo: Estudo de ponto — ajustes do Gustavo: bairro/CEP, busca interpolada, classes A–E, desempenho
estado: preview
resumo: migrations 0099–0101 aplicadas; busca mostra bairro·distrito·CEP e interpola número fora do cadastro; termômetro de classes (faixas DS/Geofusion e IBGE SM) validado contra o IBGE; CLUSTER espacial derrubou o tempo frio de ~5 s para 1–2,4 s
area: ferramentas
tipo: build
---

- Endereço: bairro = lugar mais próximo do OpenStreetMap que não é nome de distrito (≤1,5 km; 93% dos endereços), distrito = IBGE, CEP = IPTU do lote. Marapés 157 → Vila Campestre · Jabaquara · 04330-070 (igual ao Google). 0099.
- Busca interpola número que não existe no GeoSampa entre vizinhos da mesma calçada (só com vizinho dos dois lados): Cantídio Sampaio 5001 → CEP 02858-040 (igual ao Google), «posição aproximada». Índice (logradouro, numero). 0100.
- Tempo: «statement timeout» no Marapés = cache frio no Micro (authenticator tem 8 s). CLUSTER por geometria em empresa/lote/itbi/emprego/setor (manutenção, sem mudar dado) + `statement_timeout` 30 s só em regiao_estudo e 15 s em regiao_buscar_endereco (0100). Medido: raios frios 1,1–2,4 s; isócrona de carro 10 min ~20 s (lenta — pendente).
- Classes de renda (0101, tabela regiao_setor_classe): microdados públicos da amostra NÃO têm área de ponderação (só UF) → estimativa log-normal por setor (média e mediana do responsável) escalada para domiciliar, corrigida pelo IPCA. Conferência com IBGE tabela 10296 (cidade de SP, renda per capita por SM): 0–2,5 pontos de diferença acima de ½ SM; subestima ~6 pontos até ½ SM (sem renda fora da média). Os relatórios DS (que ele chama de Geofusion) têm topo bem mais gordo (A++ 3,9% vs 0,8% no Marapés) — projeção de renda +11% a.a.
- Tela: «Apartamento vendido» virou «Academias na área» no topo; preços de imóvel explicados como «preço típico» (mediana); card de idade com legenda, 15–59, 20–39, 60+ e idade mediana; cards na altura do conteúdo; áreas de ponderação recolhidas.
- Reversibilidade: tudo aditivo (tabelas/funções regiao_*); CLUSTER não muda dado.
- Pendente: isócrona de carro lenta; publicar no main só com «pode publicar».
