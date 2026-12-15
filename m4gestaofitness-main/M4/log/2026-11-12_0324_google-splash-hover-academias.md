---
data: 2026-11-12 03:24 UTC
titulo: Google (favicon.ico que dava 404, título e descrição escolhidos), splash com enchimento em CSS que agora aparece, sai o pulso neon, e efeito D com filete nos cartões das academias
estado: NO AR (push no main a pedido, «vamos ficar com o filete pode publicar tudo», 12/11)
resumo: /favicon.ico dava 404 → Google seguia com o «M4» preto antigo; título «M4 Gestão Fitness — Gestão que aprende»; descrição = a frase do fecho (135 car.) também em og/twitter; splash: rAF desde a hidratação travava e o 4 surgia cheio → CSS clip-path desde a pintura, sai no fim da animação (medido CPU 6×); módulos sem o pulso; cartões das academias com o efeito D + filete (o mesmo do bloco); 138/2065
area: infra
tipo: registro
---

- **Google:** o resultado mostrava o ícone «M4» preto antigo e uma frase que não está no site. `/favicon.ico` dava **404** (é onde o Google procura primeiro) → gerado do ícone novo (48×48) e ligado no head. Título e descrição **escolhidos pelo Gustavo** (perguntados antes, como ele pediu): «M4 Gestão Fitness — Gestão que aprende»; «Todos os setores numa base só. Dados cruzados viram decisão. Mais métricas, projeções mais firmes e segurança para continuar crescendo.» Saem «O trabalho deixa de depender de quem lembra.» (og) e o «M4 Finance / Gestão financeira» do twitter na home. O Google atualiza sozinho em dias/semanas; acelerar = Search Console → Inspeção de URL → Solicitar indexação (conta dele).
- **Splash (NeutralSplash, vale para o M4 todo):** o enchimento do 4 era requestAnimationFrame contando desde a hidratação — justo quando o navegador está ocupado; quadros travavam e o 4 aparecia quase cheio («anima cedo e passa despercebida»). Agora animação CSS (clip-path inset, 1,5 s após 0,2 s) que começa na primeira pintura do HTML; a tela só some no fim (getAnimations().finished, teto de segurança). Filmado com CPU 6× lenta: antes ~1 s de enchimento já em curso; depois aparece vazio no 1º quadro e enche à vista.
- **Home:** sai o «pulso de dados» das peças do sistema modular (ele achou «neon»).
- **Cartões das academias:** opção D (meio-termo entre A «vitrine» simples demais e B «fachada acesa» Gaviões demais) — sobe, foto aproxima, sombra neutra, placa sobe e o filete vermelho→verde corre no pé da foto. Ele hesitou no filete; mockup com 3 alternativas nos DOIS lugares (pontos M4, peça de encaixe — minha preferência —, selo «gestão M4»); **ficou com o filete**, igual no bloco e no cartão. Celular: toque liga/desliga.
- **Erro meu (de novo):** `prettier --write` no `__root.tsx` reformatou o arquivo inteiro; revertido e só a linha do favicon reaplicada antes do commit.
- **Medido:** pasta limpa do último commit → 138 / 2065; animação ao rolar segue 61/61 e 0 precoces (390 e 1440 px).
- **Reversibilidade:** só front e um arquivo estático; revert simples.
- **Próximo (pedido dele):** o mesmo tipo de efeito nos módulos — só depois que a identidade dos módulos (logo/cores) estiver pronta.
