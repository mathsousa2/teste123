---
tipo: referencia
area: finance
---

# Conciliação — seletor de dia: decisão

**24/08/2026** · pedido do Gustavo: *"gostaria de elaborar um outro seletor do dia,
opção principal 'todo o mês' e todo o mês poderia ter uma seta e ao clicar aparecem
os dias para selecionar, sem ocupar a horizontal toda da barra"*

Mockup clicável com as quatro opções comparadas:
https://claude.ai/code/artifact/7e351661-70e8-43c5-8340-aa76b6119315

---

## O problema

A faixa de pastilhas de dia (`Todo o mês · 146`, `10/08 · 26`, `11/08 · 9` …) quebra
para uma segunda linha com 11 dias úteis e empurra a lista para baixo antes de
qualquer conteúdo aparecer. Em janeiro, com 22 dias úteis, piora.

Números de agosto/2026 usados no mockup, tirados da própria tela: 146 pendentes em
11 dias — 10 (26), 11 (9), 12 (8), 13 (11), 14 (8), 17 (29), 18 (10), 19 (19),
20 (13), 21 (7), 24 (6). Todos dias úteis; os buracos são fim de semana.

## O que foi decidido

**1. Seletor: grade do mês (opção B).**
Pastilha única `Todo o mês` com ícone de calendário e chevron. O clique abre um
popover de ~248px com o mês inteiro em grade, semana começando na segunda. O mês e
o ano vêm do seletor **Período** da tela — o calendário não navega entre meses.
`Todo o mês` é a primeira opção dentro do popover, então nunca se perde o caminho
de volta.

Foram comparadas e descartadas: **A** (menu suspenso em lista), **C** (segmento
"Todo o mês" + setas para andar dia a dia) e **D** (a faixa de hoje, nascendo
fechada e agrupada por semana).

**2. Célula limpa.**
Só o número do dia. Sem contagem miúda e sem barra de peso proporcional. A
contagem por dia fica no `title` da célula.

*Fica registrado o que isso custa:* some o sinal de onde está o volume — o dia 17,
com 29 pendências, não se anuncia mais na grade. A alternativa avaliada foi uma
barrinha de largura proporcional dentro da célula. Se a fila crescer com a carga
histórica e a pergunta voltar, o desenho está guardado na seção "a troca escondida"
do mockup.

**3. Contador: barra de resultado, entre o seletor e a lista.**
Texto único, monoespaçado: **`146 transações`**. Sem "a classificar", sem nada à
direita, singular quando for 1. Com um dia escolhido, vira `26 transações`.

Foram comparados outros dois lugares: no cabeçalho do bloco (à direita do título) e
dentro da frase que já existe abaixo do título. A barra ganhou por ser a única com
espaço sobrando — cabe, no futuro, o total em R$ do período ou um "146 de 2.843".

**4. O `/08` sai.**
Onde se lia `10/08 · 26`, o rótulo da pastilha passa a `10 seg`. Observação do
Gustavo: o mês é redundante quando o seletor de Período já diz Agosto · 2026. No
espaço liberado entra o dia da semana, que é informação nova para quem concilia —
banco não move fim de semana.

## Guardado para depois

- Total em R$ do período à direita da barra de resultado.
- Setas `‹ ›` da opção C ao lado da pastilha, para andar dia a dia sem reabrir o
  calendário. É o gesto de quem senta para zerar a fila.
- Barra de peso na célula, se o volume voltar a exigir "onde está o trabalho".

## Estado

Pedido de implementação escrito e entregue ao Gustavo para envio manual ao Lovable
(economia de créditos). Combinado: quando a build fechar, ele avisa, o teste é
feito no Chrome dele antes de publicar, e a publicação só acontece depois do OK.

---

*Só front-end. Não toca banco, RPC, motor do DRE nem outra tela.*

