---
data: 2026-09-06 18:28 UTC
titulo: Do guia externo sobrou uma linha — e era justamente a que faltava
estado: REGRA ACRESCENTADA À SKILL, sem commit
---

## O que entrou

O Gustavo trouxe um PDF — *«Guia Prático: Interfaces de Alta Qualidade com Lovable e Claude»* —
e perguntou o que eu achava. Avaliado item a item contra o repositório.

## O veredito: uma linha aproveitada, o resto descartado

- ⭐ **A pergunta por trás dele está certa** — *como manter o padrão agora que a Lovable não
  desenha mais*. O documento é que responde à pergunta anterior: **como fazer interface bonita do
  zero.** O M4 está três estágios depois — 71 rotas, 46 componentes, tokens fechados,
  `lucide-react` em **108 arquivos**. «Restrição Tecnológica Explícita» não é decisão em aberto aqui.

### 🔴 O que teria repetido o erro do mesmo dia

- O guia recomenda **artifact como superfície de renderização** («permite ao Claude renderizar
  componentes React em tempo real»). **É exatamente o que produziu a tela que o Gustavo achou
  feia**, três horas antes: o artifact renderiza no vazio — sem `styles.css`, sem os 46
  componentes, sem o `hub.tsx` e o verde que não está em token nenhum. Adotar isso seria
  institucionalizar a falha que acabáramos de escrever na skill.
- O «mega prompt» dele pede *«um componente React funcional e bonito em um único arquivo»* — que
  é literalmente o `❌ escrever componente que já existe em src/components/ui/`.
- ⚠️ E manda pedir *«fundo escuro com destaques em vermelho de alto contraste»* — **que é o M4**,
  só que descrito como gosto em vez de token. É assim que se ganha um `#dc2626` no lugar do
  `#b51f14` sem ninguém perceber.

### ⭐ O que valeu, e é achado de verdade

**Contraste.** Medido: a `design-m4` tinha **zero** menções a contraste, legibilidade ou WCAG, e
a checklist «Antes de entregar» tinha quatro itens, nenhum deles esse.

E não é teórico — **era a decisão em cima da mesa.** O prompt do acento M4, escrito nove minutos
antes, dizia «meça, não ache» por instinto. **Instinto não é regra.** O documento acertou o buraco.

### Um lugar onde o guia está atrás do app

Ele recomenda `transition-all duration-200`. Medido no repositório: **104 `transition-colors`,
19 `transition-transform`, 15 `transition-opacity`, 4 `transition-none` — e 17 `transition-all`.**
O padrão daqui já é o estreito; seguir o guia empurraria na direção errada.

## O que mudou

- `.claude/skills/design-m4/SKILL.md`: **210 → 228 linhas**, ainda **sem commit**. Seção nova
  `# Contraste`: **4,5:1** para texto normal e ícone com sentido próprio, **3:1** para texto
  grande (≥ 24 px, ou ≥ 19 px em negrito) e borda de estado; `--primary` e `--primary-foreground`
  andam em par; **medir contra o fundo real** (`--iron-1` na seção, `--iron-2` no popover,
  `#16211c` no cabeçalho do hub — três chãos na mesma tela); e **o número vai na recomendação**.
- Quinto item na checklist «Antes de entregar».
- `~/Downloads/prompt-acento-m4.md`: 100 → **105 linhas**, com os limiares no lugar do «meça, não
  ache».

## A lição

⭐ **Documento genérico não se adota nem se descarta — se lê contra a medição.** Das nove
recomendações, uma era regra que faltava, três eram fato consumado, duas teriam causado dano e
uma estava atrás do próprio app. **O custo de ler foi baixo; o de adotar em bloco teria sido
alto.**

⚠️ **E fica a pergunta que sobrou:** a skill só cobriu contraste porque um PDF de fora apontou.
**Quantas outras checklists de quatro itens deveriam ter cinco?** Skill não avaliada é skill que
só cobre o que alguém já errou uma vez.

