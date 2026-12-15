---
data: 2026-09-15 16:15 UTC
titulo: Decisão do Gustavo — o bloco «Caixa da unidade» é do sócio-investidor; o investidor (papel `viewer`) vê o distribuível, não o caixa
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado; o mockup `tela-teste-portal-investidor` ganhou o interruptor de papel (Sócio-investidor · Investidor) e `?papel=` no iframe; nada em portal.tsx
resumo: no portal, o caixa se mostra por papel — `socio_investidor` vê «Caixa da unidade» (Recebimentos · Pagamentos · Caixa gerado · Saldo), a curva de caixa na evolução e o Explorar; `viewer` (investidor) vê «Seu resultado» e «Seu distribuível» sem os números do caixa (o rótulo diz de onde vem: «o menor entre o lucro e o caixa livre, depois da reserva»). Medido no mockup, nos dois papéis, PC e iframe de 390 px: investidor → caixa ausente, distribuível presente; sócio → caixa presente; sem overflow horizontal. Reversível: é um `if` de papel na tela, a mesma regra que hoje separa «só portal» de «portal + Explorar» em `route.tsx`
area: finance
tipo: registro
---

- **A regra:** o caixa é informação de sócio. O investidor recebe o número dele (distribuível) e a explicação do critério, não a DFC. O app já tem os dois papéis (`viewer` só portal; `socio_investidor` portal + telas de leitura do Explorar — `_authenticated/route.tsx`), então a distinção mora onde já mora.
- **No mockup:** interruptor «Sócio-investidor | Investidor» na moldura; PC e iframe seguem o papel; `?view=solo&papel=investidor` abre só o portal do investidor. Para o investidor somem: o bloco «Caixa da unidade», a curva «Caixa gerado» na evolução, o Explorar no casco; o hint do distribuível perde os números do caixa.
- **Medido (DOM):** investidor — caixa `false`, distribuível `true`, Explorar `false`, curva `false`, iframe 390 px sem overflow; sócio — tudo `true`. `tsc` 0 no arquivo.
- Continuam abertas: parcial visível ao investidor; override só sobre o resultado; provisão de 13º/férias.

⏳ Nada implementado. Nenhum commit.
