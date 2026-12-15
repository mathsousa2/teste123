---
data: 2026-11-11 21:20 UTC
titulo: A fita de obra da home passa a levar o aviso «SITE EM DESENVOLVIMENTO» impresso
estado: NÃO no main — ramo landing-marca (b7ecf94c); no preview junto com projetos-jabaquara-rev00
resumo: Correção pedida pelo Gustavo — a animação temática estava separada do aviso; agora o aviso corre impresso na fita da diagonal do 4.
area: infra
tipo: registro
---

- **O que o Gustavo disse** — «a animaçao tematica ficou boa mas ela tinha relaçao com o site desenvolvimento, esqueceu? ficou separado».
- ⚠️ **Erro meu:** na rodada anterior fiz a fita (listras correndo) e o selo «Site em desenvolvimento» como duas coisas, uma no símbolo e outra abaixo dos botões — o pedido era a animação SER o aviso.
- **Correção** (`src/components/marca/MarcaM4.tsx`, `.m4l-fita` em `landing.css`) — a fita é desenhada no sistema da própria faixa (`translate(180 139.38) rotate(-51.44)`, largura medida 30,78): trechos de 3 listras + «SITE EM DESENVOLVIMENTO» (Sora 700, `textLength` 150 forçado), trecho = 210 unidades; a animação anda `translateX(-210px)` em 14 s e recomeça sem emenda, com qualquer fonte. Parada com `prefers-reduced-motion`. O selo abaixo dos botões ficou (o SVG é `aria-hidden`, então é ele que leitor de tela lê).
- ⚠️ **Fora da régua, de propósito:** caixa-alta no texto da fita — é a convenção da fita de obra que a peça imita; não é rótulo de interface.
- **Medições** — `tsc` = 0; `eslint` = 0; build na pasta limpa = sucesso; captura CDP 1440 e 390 px (o texto aparece na fita e passa por trás do M e do 4; no celular aparece em parte e se revela com o movimento).
- **Reversibilidade** — total; `main` não tocado.
