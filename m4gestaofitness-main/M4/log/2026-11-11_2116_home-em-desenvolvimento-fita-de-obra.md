---
data: 2026-11-11 21:16 UTC
titulo: Home vira «site em desenvolvimento» com fita de obra animada na diagonal do 4; saem valores e estado dos módulos
estado: NÃO no main — ramo landing-marca (4d558e1d); no preview junto com projetos-jabaquara-rev00
resumo: 3ª rodada da home: sem «Começou numa academia»/valores, módulos sem estado, faixa verde vira fita de obra animada, texto do topo fala de know-how e não de erro.
area: infra
tipo: registro
---

- **Pedidos do Gustavo (11/11, sobre os prints da 2ª rodada)**
  - Seção «Começou numa academia. Virou um jeito de trabalhar.» + valores: «nao quero isso por enquanto na home».
  - Cartões dos módulos: «nao quero dizer o que esta e nao está em uso».
  - «quero que paute um pouco o site/home como (em desenvolvimento com alguma animaçao tematica da m4)».
  - Texto do topo: «ao inves de falar que cada erro vira aprendizado paute mais que ja virou isso significa que temos know how indiretamente. e nao acho tao interessante falar de erro logo na entrada da pagina.»
- **O que mudou**
  - Seção «quem somos» removida (componente e CSS). ⚠️ O texto da X4 e os valores **não** foram para outro lugar — se voltarem, estão em `eadaad15`.
  - Módulos: cinco cartões iguais, em `Object.values(MODULES)` (ordem do registry, que não denuncia estado); saíram a linha de estado, a variante tracejada `--depois` e a ordenação por `status`.
  - ⭐ **Animação temática = fita de obra:** a faixa verde da diagonal do 4 recebe listras marinho (`rect` dentro de `clipPath` da faixa) que correm sem parar (`.m4l-fita`, `translateY(12px)` em 1,6 s, igual ao período `FITA = 12` → laço sem emenda). É o único movimento contínuo; com `prefers-reduced-motion` fica parada. A faixa foi prolongada (k ±4 / ±5,3) para nunca mostrar a ponta dentro do topo.
  - Selo «Site em desenvolvimento» + «Novas seções entram aos poucos.» abaixo dos botões; botões do topo: «Nossas academias» e «Trabalhe conosco» (âncoras).
  - Texto do topo: «A M4 nasce de anos operando academias por dentro. O que essa experiência ensinou já virou processo, e o processo virou sistema: gestão feita por quem conhece o fitness na prática.»
- **Medições** — `tsc` = 0; `eslint` (landing, marca) = 0; `vite build` na pasta limpa (`git archive 4d558e1d`) = sucesso; captura CDP 1440 px e 390 px conferida (fita atravessa o símbolo e sai pelas bordas; no celular fica emoldurada acima do título). ⚠️ O movimento da fita **não** foi medido por captura (foto parada); conferido só pelo CSS.
- **Reversibilidade** — total; `main` não tocado.
