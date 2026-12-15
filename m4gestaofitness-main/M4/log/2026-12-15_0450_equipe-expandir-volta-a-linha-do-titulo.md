---
data: 2026-12-15 04:50 UTC
titulo: Rótulo mais longo jogou o expandir de Colaboradores para baixo do texto — ações ficam à direita do título (40/48), preview e1c0dc21
estado: NÃO no main — ramo cracha-novo; preview e1c0dc21
resumo: «Cadastrar colaborador já registrado» (+60 px) fez o grupo de ações (com o expandir) quebrar linha: 640+16+463 > 1102; em tela larga o texto encolhe e o grupo fica na linha do título; expandir a 40/48 medido 2×
area: equipe
tipo: registro
---

- Gustavo: «por que você mudou de lugar [o expandir]?». Causa: **erro do assistente** — troquei o rótulo do botão por um mais longo e não olhei Colaboradores; o grupo de ações (com o BotaoExpandir, DS-24) quebrou para baixo do texto. Medido: texto 640 + vão 16 + ações 463 = 1.119 > 1.102 px.
- Correção (equipe.css, só ≥ 1101 px): `.mm .eq-cab:has(> .eq-acoes-topo)` sem quebra; o texto da esquerda encolhe; ações `flex: none`. Medido no preview, 2 leituras: expandir a 40 do topo e 48 da direita, igual à Nova admissão. Vale também para a ficha do colaborador. Ficha: «cadastrado (já trabalhava)» → «cadastrado como já registrado».
- Incidente: o build de cee2bc16 deixou o preview INTEIRO parado na abertura (Equipe e Contas em 0 %, sem erro no console; produção normal). Voltar ao conteúdo de 57498e48 (9baca7e1) abriu; reenviar o MESMO conteúdo de cee2bc16 (e1c0dc21) também abriu → falha transitória do build/servidor, não do código. Lição: preview travado, antes de culpar o código, reenviar o mesmo conteúdo.
- Reversibilidade: total (CSS e texto, ramo + preview).
