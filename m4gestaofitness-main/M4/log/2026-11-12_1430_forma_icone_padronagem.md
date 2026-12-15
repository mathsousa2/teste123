---
data: 2026-11-12
titulo: Forma «ícone», padronagem oficial, PNG do Pátio e design-m4 com duas identidades
estado: no ar
resumo: Itens 2–5 da varredura da marca publicados (bc6acebf + f900aa7f); relatório antes/depois em PDF entregue
area: marca
tipo: decisao
---

- Forma «ícone» do kit (recortes em S, cima-dir e baixo-esq) em `.fm-card` e `.m4h-ferramenta`: camada `::before` com `-webkit-mask-box-image` (9 fatias, canto 3r); Firefox cai no arredondado. Cartões com cunha de módulo ficaram fora (mesmo canto).
- Composição em diagonal aprovada no mockup tela-teste-recorte: texto no canto cheio de cima-esq, ação no de baixo-dir.
- Erro meu, apontado pelo Gustavo: o `box-shadow` do cartão aberto seguia o retângulo e escurecia os cantos recortados → trocado por `filter: drop-shadow`. Lição: máscara/forma desenhada pede sombra por filtro, não por box-shadow.
- `PontosM4` = os 10 círculos da Padronagem_M4_02 (antes aproximação 5×5); `desenharPontosM4` no canvas; na capa da BTS (PDF/PNG) e na faixa do Pátio (PDF/PNG).
- PNG do Pátio: fundo #E5E1DA, apoio #DBD6CC, borda #CDC7BA, secundário 4,86:1.
- Skill design-m4: DUAS identidades (M4 × módulos Gaviões), tokens oficiais, `--creme` nunca fundo.
- Medido: tsc 0; 138 arquivos / 2065 testes; build em pasta limpa ok; produção conferida por screenshot (o deploy levou alguns minutos a mais que o normal).
- Relatório: ~/Downloads/M4 - Marca oficial antes e depois.pdf (8 páginas).
- Reversível: regra da forma em marca.css, PontosM4 em MarcaM4.tsx, CSS do Fale/hub.
