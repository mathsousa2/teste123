---
data: 2026-11-12 03:36 UTC
titulo: Tela de carregamento com o símbolo inteiro animando («D comprimida»: monta apagado e uma varredura enche M e 4 em ~1,65 s) — no ar
estado: NO AR (push no main a pedido, «D comprimida pode publicar», 12/11)
resumo: Gustavo perguntou por que só o 4 animava (era a ideia de 11/11: símbolo = barra de progresso); mockup com atual, A barra inteira, B montagem, C monta e enche, D (C+A) e D comprimida; escolheu D comprimida — mesmo tempo da anterior (1,65 s), então nenhum carregamento do M4 fica mais lento; Google ainda mostra a frase da home antiga (removida em 0d3f1ada, 11/11) por não ter recrawleado
area: infra
tipo: registro
---

- **Pedido:** «por que só o 4 anima e não tudo? faça um mockup»; depois «faça um D (C+A)», «A × D prós e contras e veredito», «pode fazer a D comprimida», «D comprimida pode publicar».
- **Veredito que dei:** D pela história (encaixe + carregamento), mas a D tinha ~2,1 s e a tela só some no fim da animação — +0,4 s em TODO carregamento do M4 (módulos inclusive) → comprimir para o tempo da atual. Ele aceitou.
- **Como ficou:** M sobe apagado (0,1–0,5 s), 4 desce encaixando apagado (0,25–0,7 s), varredura enche o M de creme (0,65–0,98 s) e o 4 de verde (0,95–1,65 s). Reduzir movimento = símbolo cheio. Filmado com CPU 6× lenta: aparece vazio, monta e enche à vista; some entre 2 e 3 s (Chrome limpo).
- **Google (pergunta dele):** o resultado ainda mostra «Plataforma de gestão de academias» e «Financeiro, manutenção, equipe e jurídico integrados na plataforma M4.» — essa frase era da home ANTIGA, removida em 0d3f1ada (11/11). O Google só troca quando recrawlear (dias a semanas); acelerar = Search Console → Inspeção de URL → Solicitar indexação (conta do Gustavo; eu não faço login).
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** só front; revert simples.
