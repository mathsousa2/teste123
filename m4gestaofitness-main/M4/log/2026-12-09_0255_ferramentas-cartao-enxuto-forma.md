---
data: 2026-12-09 02:55 UTC
titulo: Cartões de Ferramentas — forma consertada no iPhone, medidas novas e cartão enxuto com «Ver detalhes»
estado: NO AR em e30013f5 (forma) + 02fa55a1 (cartão enxuto) (main)
resumo: máscara «ícone» virou 4 camadas (o 9-slice quebrava no Safari/iOS); cartão de ferramenta com resumo de uma linha, toque abre a ferramenta direto, só «Ver detalhes» expande a descrição (hover no PC); canto 14 px e folga do «Fale com a M4»
area: infra
tipo: registro
---

- **Forma (e30013f5, pedido «pode corrigir e publicar direto»):** em /ferramentas no celular os cartões apareciam só com os cantos. Causa: `-webkit-mask-box-image` de 9 fatias em `.fm-card::before, .m4h-ferramenta::before` (marca.css). Troquei por 4 camadas de `mask` (2 retângulos + 2 curvas em S em SVG de 3r). Conferido lado a lado no Chrome e no Safari do Mac; **não conferido num iPhone** — pedi ao Gustavo.
- **Medidas (mockup DY934LM2JM1VVNpG4DA61E, «gostei»):** `--m4-recorte-r` 11 → 14 px; espaço esquerda 18 → 20, direita 28 → 32, cima/baixo 16/19 → 22/≈22 px. Referência: `.fm-card` do «Fale com a M4» (r 16, 28/38/28/21).
- **Cartão enxuto (mockup 1wa1yV6JaPC7cyEnrC6uwf, «meio termo aprovado pode publicar»):**
  - campo novo `resumo` no `registry.ts` (regra §2: muda por ferramenta = campo no registry); `desc` passou a ser só o texto dos detalhes, sem repetir o resumo;
  - `CartaoFerramenta`: `div.m4h-ferramenta` com o `Link` (`::after` cobre o cartão inteiro → um toque abre a ferramenta, como antes) e o botão «Ver detalhes» acima dele (aria-expanded/aria-controls);
  - no computador (`hover:hover and pointer:fine`) passar o mouse mostra os detalhes; `.m4h-ferramentas` com `align-items:start` para não esticar os vizinhos.
  - **Minha opinião registrada:** o modelo «Fale» puro (abrir cartão → botão «Abrir») custava um toque a mais numa tela de uso diário; o meio-termo foi proposta minha e ele aprovou.
- **Verificação (pasta limpa de 02fa55a1):** tsc 0 erro; vitest 170 arquivos / 2.499 testes passando; build ok; `tela-teste` = 0; porteira 0.
- **Reversibilidade:** total — `git revert 02fa55a1` (e `e30013f5` para a forma); nada no banco.
- **Pendente:** o Gustavo conferir /ferramentas no iPhone.
