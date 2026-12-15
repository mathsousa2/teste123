---
data: 2026-11-12 03:02 UTC
titulo: Home com animação ao rolar por seção (mockup aprovado) — 61/61 animam e 0 antes de aparecer em 390 e 1440 px; rodapé «Ltda. · CNPJ»
estado: NO AR em 173734b8 (push no main a pedido, «pode aplicar na home e publicar», 12/11)
resumo: useAnimacaoAoRolar + animacao.css — módulos encaixam + pulso de dados nas cores dos setores; academias cortina, gavião voa, filete, foto «câmera», placa, pino; fale sobe; fecho palavra por palavra + pontos; disparo por elemento (não por seção), academias 55%/85%, fecho -4%; reduzir movimento = estático
area: infra
tipo: registro
---

- **Pedidos (12/11, em ordem):** mockup com animação ao rolar por seção; +1 animação em módulos e academias; «algumas animam antes de descer»; «academias animando cedo, veja se estou certo»; fecho «aparecer um pouco mais fácil»; «pode aplicar na home e publicar»; dúvida do rodapé «Ltda. CNPJ» grudado (não era proposital → «Ltda. · CNPJ»).
- **Medições que mudaram o desenho (Chrome do Gustavo + headless):**
  - disparo por SEÇÃO (threshold 0.2) animava o que estava embaixo antes de a pessoa chegar → disparo por ELEMENTO, margem -12%;
  - academias: com 15% o cartão disparava a 35% visível, a foto a 54% e a **placa fora da tela (109%)** → cartão 55%, foto 85% (placa dispara pela foto): agora cartão 77%, foto 100%, placa a 90% da tela;
  - 2 alvos nunca ligavam: o bloco da marca (clip-path da cortina conta como invisível para o IntersectionObserver) e o gavião dentro dele → disparam pelo invólucro; a placa (recortada pelo cartão) e os pontos (scale 0) idem pelo pai;
  - fecho (última seção) disparava a ~85% → margem -4%: dispara a ~93%; palavras 70→55 ms.
  - Final: **61/61 animam, 0 antes de aparecer**, medido descendo a página em passos de 25% (1440×900, 390×800 e tela baixa de 469 px).
- **Decisões:** «reduzir movimento» do sistema ou sem JS → nada escondido; cada seção anima uma vez; hover dos cartões perde o atraso depois de entrar (.pronto). Frase do fecho em spans no JSX (o mockup mexia no DOM, a home não).
- **Medido:** pasta limpa de 173734b8 → 138 / 2065 (sem teste novo: é visual; o arame é o probe de cobertura acima).
- **Reversibilidade:** só front; revert simples.
- **Andaimes que ficam no worktree (gitignored):** tela-teste-academias(-b,-c), tela-teste-fale, tela-teste-home-animada, tela-teste-curriculo; public/_mockup-academias/ (excluído em .git/info/exclude).
