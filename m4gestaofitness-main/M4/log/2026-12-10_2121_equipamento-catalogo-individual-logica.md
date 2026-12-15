---
data: 2026-12-10 21:21 UTC
titulo: Lógica catálogo → equipamento individual; «máquina» vira «equipamento»; taxonomia só encaixa depois (em desenvolvimento)
estado: DECISÃO parcial, nada implementado
resumo: catálogo = marca+código (care_products 1.945); individual = peça na unidade (care_machines 180, backup 0214); família no catálogo, vazia por ora; fora do catálogo cadastra no catálogo antes; multiestação = 1 individual 1 QR
area: care
tipo: registro
---

- **Gustavo, 10/12**: «temos que ter uma lógica no banco de máquina -> máquinas (individuais), o que é uma máquina, pra depois encaixar a taxonomia nas máquinas»; e: «por enquanto a taxonomia está em desenvolvimento».
- **Proposta (minha)**: três camadas. Taxonomia (Região › Grupo › Família) · Catálogo (identidade = marca + código; foto, 3D, medidas, fonte de resistência, lateralidade) · Individual (nº, série, cor, posição, situação, QR, histórico). Cor, estofado, série, voltagem e foto real ficam no individual. Conjugada = 1 equipamento com família principal + secundária. Família fica num campo do catálogo, vazio até a taxonomia; o individual herda e não guarda família.
- **Medido**: 1.945 no catálogo (musculação 1.215, peso livre 559, cardio 171); 1.265 com família de pesquisa (care_product_specs.familia); care_spec_familias 129 linhas (⚠️ a memória dizia 81 famílias em 02/12: não conferi a diferença); 86 conjugadas; 74 multiestação; 50 sem código; 4 pares marca+código repetidos (conferir antes de virar chave); 91 modelos em uso nas 180 de RDP.
- **Gustavo decidiu**: equipamento fora do catálogo → cadastra no catálogo antes; multiestação → um individual, um QR (o chamado escolhe a estação).
- **Gustavo propôs**: trocar «máquina» por «equipamento» («bancos são equipamentos de musculação»): Catálogo de equipamentos → Musculação (máquinas/bancos/racks) / Cardio (esteiras/escadas). Pediu minha opinião; peso livre (halteres/anilhas/barras) ainda sem lugar decidido nem regra de individual × quantidade.
- **Reversível**: nada no banco.
