# Estudo de ponto — concorrência das redes + Wellhub/TotalPass por unidade (27/11/2026)

**Estado:** dados NO AR (produção, tabela `regiao_concorrente`, 3.129 unidades); código e migrations 0118/0119 só no PREVIEW (ramo estudo-de-ponto 392f1214 → preview d8215c78). Main depende de «pode publicar».

## O que foi feito
- 18 redes mapeadas (Smart Fit 1.078, Panobianco 554, SkyFit 388, Selfit 250, Bluefit 238, Pratique 180, Ultra 115, Bodytech 92, Allp 80, Bio Ritmo 42, Evolve 34, Greenlife 25, Silva Gym 22, IronBerg 15, CTRC 6, The Simple Gym 5, Nation CT 3, Les Cinq 2): endereço, planos, menor plano de musculação (preço cheio; day pass/estudante/natação/etc. fora).
- Função `regiao_concorrencia(lat, lon, raio)`: lista, faixa de preço, mais barata, Wellhub/TotalPass por plano. Seção interna do termômetro (tela e PDF interno; nunca no cliente).
- Wellhub: 298 aceitam (diretório, Grande SP); 1.123 não aceitam (Smart Fit, Bio Ritmo, Nation — informação do Gustavo).
- TotalPass: diretório de SP inteiro listado (15.564 academias); páginas das redes lidas primeiro (uma por vez, pausa ~2 s). 460 unidades aceitam (TP1 101, TP1+ 265, TP2 73…). Casamento: mesma rede + nome da unidade em comum (até 1,5 km) ou ≤ 120 m sem nome; 1 academia TotalPass ↔ 1 unidade (`scripts/regiao/casar_totalpass.py`).
- Unidade fora do diretório = continua «não sei», só com anotação (decisão: não virar «não aceita» sem confirmação do Gustavo).
- Skew Protection DESLIGADA pelo Gustavo 9h11.

## Pendências
- «pode publicar» para levar o código ao main.
- Decidir: unidade de rede ausente do diretório TotalPass de SP = «não aceita»? (hoje «não sei»).
- SIX (site fora do ar) e Smart CT (sem site) não mapeados; Smart CT assumido como Smart Fit sem Wellhub.
- Pratique: plano de R$ 2.019,90 (provável anual) fora do menor preço.
- Coletor TotalPass segue lendo academias independentes (~13h); não afeta as redes.
- Wellhub fora da Grande SP não mapeado.
