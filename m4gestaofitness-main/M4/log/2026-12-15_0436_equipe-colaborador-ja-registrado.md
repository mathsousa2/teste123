---
data: 2026-12-15 04:36 UTC
titulo: «Quem já trabalha» vira «Colaborador já registrado» (menu «Já registrados») — 8 arquivos, no preview 57498e48
estado: NÃO no main — ramo cracha-novo; preview 57498e48
resumo: Decisão do Gustavo 15/12 — título/botão «Cadastrar colaborador já registrado», menu «Já registrados»; «ativo» evitado por ser situação da pessoa; endereço /equipe/quem-ja-trabalha mantido
area: equipe
tipo: registro
---

- Gustavo propôs «Cadastrar colaborador ativo»; sugeri «já registrado» porque «Ativo» já é situação (e quem entra por aqui pode ficar «aguardando documentos»). Ele escolheu «colaborador já registrado».
- Trocados os textos visíveis: título e aba do navegador, botão em Colaboradores, menu, frase do topo («Já registrados em…»), frase de Colaboradores e da lista vazia, Importar planilha, aviso de data, nota do eSocial na ficha. Comentários de código ficaram.
- Endereço `/equipe/quem-ja-trabalha` e o valor `ja_registrado`/`existente` não mudaram (não aparecem; preserva links e dados).
- Medido: pasta limpa tsc 0, vitest 209/2.804 (1 teste com a frase do aviso atualizado). No preview, duas leituras: menu «Já registrados», título «Cadastrar colaborador já registrado», nenhum «já trabalha» na tela.
- Reversibilidade: total, só texto.
