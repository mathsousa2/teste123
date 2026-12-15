---
data: 2026-09-23 16:32 UTC
titulo: Vila Prudente — PR #20 no ar; a sonda de chunk não enxerga import() dinâmico
estado: NO AR em e5b6e258
resumo: O main e5b6e258 tem 3ba173db, b418e7af e 349f9d62. Produção serve cena-BCdo554t.js com a chapa branca (4.77).
area: metodo
tipo: registro
---

- Medido: origin/main = e5b6e258 (PR #20). 349f9d62 é ancestral dele, e o diff em src é vazio.
- Lição de método, a segunda de hoje com sonda: procurar o código novo nos <script> do DOM renderizado deu negativo 8 vezes seguidas, e estava ERRADO. A cena entra por import() dinâmico, então o arquivo dela só é citado dentro de outro chunk. A sonda certa segue a referência cena-*.js dentro dos chunks do DOM e procura o valor novo nesse arquivo.
- Com a sonda certa: cena-BCdo554t.js contém 4.77, lido duas vezes, servido pela Vercel (x-vercel-id).
- NÃO medido: a fachada renderizada em produção. O código servido é o mesmo das prévias aprovadas.
