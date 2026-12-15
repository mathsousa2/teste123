---
data: 2026-11-27
titulo: Estudo de ponto — Grande SP, ônibus, estações, projetos e mercado potencial (etapas 1 a 3 do plano de 5)
estado: preview
resumo: 0108–0109 aplicadas; busca por município (CNEFE), cobertura «o que tem e o que não tem», régua da Grande SP; GTFS SPTrans; entradas do Metrô; Aprova Digital; POF + Vigitel; OD aguarda portal; Brasil = projeto Supabase separado (recomendação)
area: ferramentas
tipo: build
---

- Pedido (26/11 noite): «1 ao 5 pode fazer», mockup antes (https://claude.ai/artifact/2TnUSpgDL3QtqvDedNE13L, números fictícios); «se eu não gostar desfazemos».
- Etapa 1 — Grande SP (38 municípios + capital): CNEFE/IBGE (35_SP.zip, 2,1 mi endereços com número; 450 mil pontos de domicílio em grade de ~55 m = «lotes» uso_geo='cnefe' para o recorte dasimétrico; 48 mil CEPs); RAIS 2025 por CEP (87% dos vínculos localizados; o resto é CEP de grande usuário, fora do CNEFE); CNPJ 11/2026 sem MEI (669 mil estab.; 74% por endereço, 23% por CEP, 3,5% sem posição); malha OSM já cobria a RMSP. Busca: chave logradouro+MUNICÍPIO, «av jurua 253 barueri» filtra a cidade; desempate por tipo (avenida × rua).
- Régua Grande SP (rmsp_*): densidade urbana 7.082; renda pc R$ 2.315 e dom R$ 6.303 (jul/2022); 34,7% apto; 36,3% B2+; 66,9% 15–59; 0,381 emprego/morador; 2.092 moradores/academia (9.911 academias).
- Cobertura: regiao_estudo devolve municipio/capital/pct_pop_capital; fora da capital o relatório diz «sem dado» (IPTU, ITBI, GeoSampa, alvarás, SPTrans) — nunca zero.
- Etapa 2: GTFS SPTrans (espelho MobilityData, 03/06/2026; frequências por faixa deslocadas pelo tempo até a parada): ônibus/hora por linha+sentido; função conta cada linha 1×/hora nas paradas a até 300 m; média da capital: pico 49, noite 40 (3.000 endereços sorteados). Metrô: portal de transparência fora (503); entradas por dia útil (mediana ago/25–jul/26, 86 estações, linhas 1–5 e 15) do pacote metrosp (CRAN, dados embutidos). CPTM sem dado. Alvarás: base antiga parou em 2019; usado o extrato do Aprova Digital (pedidos, NÃO deferimentos) 2024-1 a 2026-1: edificação nova residencial sem certificado de conclusão no lote; 28 pedidos com unidades impossíveis (>2.500) descartados; 3.073 localizados (84%).
- Etapa 3: POF 2017-18 (SIDRA 6715, SP, «2.1.8.4 Recreações e esportes» por classe; IPCA jan/18→out/26 = 1,563); Vigitel 2023 (tabelas 23–24: SP 36,9%; idade nas capitais) — portal da Prefeitura recusa download (403), usado o relatório do Ministério.
- Etapa 4 (OD 2023) pendente: portal do Metrô fora. Etapa 5 (Brasil): estimativa 35–40 GB completo / 10–14 GB enxuto; banco atual é Micro (1 GB RAM, compartilhado com Finance/Care) → recomendação: projeto Supabase separado para dados regionais.
- 🔴 ERRO DO ASSISTENTE: estação projetada «Vila Prudente» recebeu as entradas da estação em operação de mesmo nome (casamento por nome) — corrigido na 0109.
- Defeito antigo corrigido: por_ano dos alvarás HIS mostrava 2019–2023 embora o total fosse só 2024+.
- Reversibilidade: tudo aditivo; desfazer = apagar linhas com municipio não nulo / uso_geo='cnefe' / tipo='projeto_residencial', truncar regiao_onibus, tirar chaves rmsp_/pof_/vig_/onibus_ da régua e voltar funções da 0107. Brutos em ~/Downloads/estudo-ponto-bases/{cnefe,cnpj,rais,gtfs,metro,alvaras,vigitel}.
