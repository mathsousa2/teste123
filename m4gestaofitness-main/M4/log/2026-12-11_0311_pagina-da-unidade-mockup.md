---
data: 2026-12-11 03:11 UTC
titulo: Página da unidade (ícone da unidade no trilho) — desenho e mockup /tela-teste-unidade
estado: DESENHADO, mockup local (rota tela-teste, fora do git), nada implementado
resumo: inventário mora na página da unidade (/<empresa>/<unidade>), não em Configurações nem no Zelo; Catálogo entra em Configurações (cartão da M4)
area: care
tipo: registro
---

- **Gustavo, 11/12**: catálogo tem todos os itens do inventário? (sim: catálogo = modelos; inventário = peças por unidade); «aqui precisa de um Inventário ou Catálogo?» (Configurações); «a M4 é uma empresa e também terá um inventário»; «/ferramentas/ é só pra mim, então no lugar de ferramentas pra quem não tem acesso poderia ter um ícone da unidade que represente a unidade selecionada. O que poderia ter lá dentro?»; «sim pode montar o mockup».
- **Decisões/propostas**: Catálogo em Configurações › M4 Gestão Fitness (porta de quem edita; consulta também pelo Zelo/Pátio). Inventário = da unidade, endereço /<empresa>/<unidade>/inventario (M4 incluída). Ícone da unidade no trilho PARA TODOS (Ferramentas continua só para quem tem acesso). Página da unidade: Visão geral · Inventário · Imóvel · Documentos · Planta · Equipe.
- ⚠️ **Mudei de ideia duas vezes nesta conversa** (inventário em Configurações → índice no Zelo → página da unidade); a última vale porque o inventário inclui predial/móveis/utensílios, não só o que tem manutenção.
- **Proposta pendente (A/B)**: Configurações com 3º cartão que acompanha o seletor (ajustes da unidade) × cartão da direita trocando — recomendei A; ele não respondeu, foi para a página da unidade.
- **Marcas em dois lugares** (Unidades › aba Marcas × Catálogo › Marcas): recomendei morar no Catálogo (cadastro único); sem resposta.
- **Mockup** src/routes/tela-teste-unidade.tsx (local, localhost:5193): dados reais de RDP lidos 11/12 — 180 peças (máquinas 105, cardio 46, bancos 21, racks 8); imóveis 0211 (academia 1.607/1.651 m², estacionamento); horário não cadastrado; predial/móveis/utensílios «ainda não contado». Fora da régua: ícone da unidade em ladrilho creme com anel verde no ativo (a chama vermelha some no marinho e briga com o verde).
- **Reversível**: só desenho.
