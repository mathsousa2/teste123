---
data: 2026-12-15 04:26 UTC
titulo: Crachá da Nova admissão sobe até a linha do título (opção A) — 352 px, cabe no painel de 458 px, letra mínima 10 px
estado: NÃO no main — ramo cracha-novo (18d6385e + 2 ajustes de CSS); preview cd65753f
resumo: Opção A aplicada no preview — título na coluna da esquerda, rótulo do crachá ao lado do expandir, crachá compacto 352 px inteiro no painel de 458 px; etiqueta a 16 px do canto (28−16=12)
area: equipe
tipo: registro
---

- Pedido: o crachá da prévia cortava na tela do Gustavo (painel de 458 px). Mockup antes × A/B/C (artifact 7HhKtCE3JNccqWKGFe9v4G) com a Gaviões e a M4; ele escolheu a **A**.
- Feito: `AdmissaoEquipe.tsx` põe o título dentro de `.eq-adm-esq` (com o formulário); `.eq-adm-lado` começa no topo, rótulo com 44 px na altura do botão de expandir (padding-right 56), crachá em `.eq-adm-cracha` (270 px) compacto; a coluna desce até 8 px do pé (margin-bottom −32 dentro do recuo de 40). Abaixo de 1100 px: título, crachá, formulário (display: contents).
- Medido no preview (Chrome, Rio das Pedras, 1470×714): crachá topo 92, altura **352** → no painel de 458 termina em 444 (limite 450); menor letra 10 px; texto do rótulo a 171 px do botão; expandido: saudação recolhe, crachá inteiro; Esc recolhe. Duas leituras iguais.
- Cantos: etiqueta de situação a 16 px nos dois lados, raio 12 = 28 − 16.
- Pasta limpa (`git archive` de 18d6385e): tsc 0; vitest 209 arquivos / 2.804 testes (igual à base). Os dois commits seguintes só mexem em CSS.
- **Erro do assistente 1:** o mockup não reproduzia a tela real — o crachá real media 373 px (mockup 355): o `font:` da marca zera a altura de linha do cargo (Teko «normal» = 23 px) e minha regra de `line-height` perdia na especificidade. Corrigido com `.eq-adm-cracha .cr--marca .cr-cargo`. Lição: mockup em HTML à mão não mede a tela; medir no preview antes de dizer «cabe».
- **Erro do assistente 2:** o primeiro avanço do preview (c42d38da) usou a árvore do ramo inteira e tirou do preview um registro de outra sessão (`…_0316_unidade-do-hub-sem-boas-vindas.md`, que estava em eb70fc9e). Reposto em 6fabd7d0, montando a árvore a partir do `origin/preview` e trocando só os meus arquivos. Daí em diante, avanços só com os arquivos meus.
- Pendente: crachá da M4 (marca nula) não foi medido no preview — os clientes do Gustavo só têm unidades Gaviões; no mockup ele cabia (353 px). Cargo muito longo quebra em 2 linhas e a coluna rola (o crachá não corta, rola).
- Reversibilidade: total — só código de tela e CSS, em ramo; o preview volta reavançando com a árvore anterior. Nada no banco.
