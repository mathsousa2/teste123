---
data: 2026-12-11 02:48 UTC
titulo: Inventário com 4 raízes: equipamentos, infraestrutura (sobe, por peça), móveis e utensílios (por quantidade) — 0220
estado: APLICADO NO BANCO (0220), migration no ramo configuracoes-nova, NADA no main
resumo: infraestrutura deixa de ser tipo de equipamento; móveis/utensílios criados; consumíveis fora do inventário (M4 Insumo › Compras)
area: care
tipo: registro
---

- **Gustavo, 10/12**: propôs «/inventario/moveis/ e /inventario/utensilios/»; «no módulo Insumo → compras trataremos compras em geral mesmo que seja de utensílios»; bebedouro → infraestrutura; «secador de cabelo acho que entraria em utensílio assim como micro-ondas»; espelho fixo → infraestrutura; espelho móvel → utensílio; extintor → infraestrutura; perguntou «instalações?» e depois «nem tudo de infraestrutura é equipamento, como por exemplo o espelho fixo»; «sim pode gravar e atualiza o pdf».
- **Decisão**: /inventario/{equipamentos, infraestrutura, moveis, utensilios}. Infraestrutura = serve o prédio (espelho fixo, iluminação, quadro elétrico, bomba/caixa d'água, portas, piso, divisórias, bebedouro, extintor), por peça. Móveis e utensílios por quantidade. «Instalações» descartada (seria a mesma coisa que infraestrutura). Mobiliário deixa de ser «depois».
- ⚠️ **Erro meu**: propus «instalações» como pasta nova e o teste «sai na mudança» deixando infraestrutura dentro de equipamentos — duplicava a pasta e contrariava as respostas dele (bebedouro, extintor e espelho fixo todos em infraestrutura).
- **Banco**: care_categorias + 'equipamentos' (raiz, controle NULL), 'moveis' e 'utensilios' (raízes, quantidade); pai = 'equipamentos' em treino, climatizacao, informatica, controle-de-acesso, som-e-imagem. Slugs NÃO mudaram (FK de care_product_categorias); o endereço completo sai da cadeia de pais. Nenhum produto mudou. Conferido.
- **PDF da proposta** regenerado (tabela dos 3 grupos, caixa do Insumo, árvores do inventário e do catálogo, decididos; capa não diz mais «nada no banco»).
- **Reversível**: pai NULL nos 5 tipos e delete das 3 raízes (sem produtos).
