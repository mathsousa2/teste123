---
tipo: referencia
area: legal
---

# M4 Legal — identidade visual

**Decidido em 25/08/2026 pelo Gustavo.** Cumpre o item 4 da
`CONVENCAO_modulos.md` ("Logo própria — marca, cor e ícone do módulo").

---

## A ficha

| Campo | Valor |
|---|---|
| **Cor do módulo** | **`#468ADD`** |
| OKLCH | `0.630 0.143 255°` |
| Símbolo | **balança**, contorno em traço (família Lucide `scale`) |
| Fundo do quadrado do ícone | **`#1A2130`** — ver §2, faz parte da decisão |
| Borda do quadrado | `#27466F` |
| Subtítulo | JURÍDICO |
| Arquivo | `legal.svg` — mesma família de `finance.svg` (linha em alta) e da chave do Care |

Substitui o `#60a5fa` que constava da tabela de módulos do `Documento_Vivo.md`.
O `#60a5fa` era o azul de partida; o escolhido é **dois degraus perceptuais mais
escuro** (OKLCH L de 0.714 para 0.630, mesmo matiz e mesmo croma).

**Simulador da decisão** (rampa, contraste ao vivo e contextos reais):
https://claude.ai/code/artifact/2f10980b-614a-4eb7-8381-9bea23624956

---

## 1. Por que este e não outro

A pergunta do Gustavo era manter o tom ou escurecer. Os dois motivos que
sustentam o escolhido:

**Lugar na família.** O azul de partida tinha luminância 0,363, entre o âmbar do
Care (0,468) e o vermelho do Finance (0,199) — mas visualmente próximo demais do
topo. O escolhido tem **0,247**, que o assenta ao lado do Finance e deixa o
âmbar do Care como o único acento claro dos três. A família fica hierarquizada
em vez de disputada.

**Ainda passa no contraste.** `#468ADD` sobre o quadrado do ícone dá **4,55:1** —
acima do mínimo de 4,5 da WCAG AA. Contra o fundo do app (`#0C0A0A`), 5,59:1.

---

## 2. A trava que a decisão cria

> **O fundo do quadrado do ícone deixou de ser detalhe: virou parte da marca.**

Sobra **0,05** acima do mínimo. Qualquer clareada no quadrado derruba o símbolo
abaixo de AA:

| Fundo do quadrado | Contraste do símbolo | |
|---|---|---|
| `#141A26` (mais escuro) | 4,93:1 | ok |
| **`#1A2130`** (o decidido) | **4,55:1** | ok, no limite |
| `#1F2739` (um passo claro) | 4,22:1 | **abaixo de 4,5** |
| `#252E42` (dois passos) | 3,84:1 | **abaixo de 4,5** |

**Consequência de implementação:** no `src/lib/modules/registry.ts`, a ficha do
Legal tem que carregar **a cor E o fundo do quadrado juntos**, como par. Não é
`color: '#468ADD'` com o fundo herdado de um token genérico de superfície — se
alguém ajustar esse token um dia, a balança some no favicon e ninguém liga uma
coisa na outra.

É exatamente o tipo de divergência silenciosa que a `CONVENCAO_modulos.md` foi
escrita para evitar ("tela copiada em vez de compartilhada, e as cópias
divergindo sem ninguém perceber").

---

## 3. O que fazer com a barra do topo do card

Ficou em aberto. A hipótese testada no simulador: o card do hub parecia forte não
pelo tom, mas pela **faixa larga** de cor clara sobre quase-preto — área grande
de cor clara tem efeito de brilho que traço fino não tem.

Com o tom já escurecido, o problema provavelmente se resolveu sozinho. Se ainda
incomodar, o simulador tem os três testes: mesma cor · um passo escura · fina de
2px. **Mexer na barra não cobra nada; mexer no tom cobra legibilidade para
sempre.**

---

## 4. Onde já está aplicado

- Protótipo do leitor de contratos (card de escolha, faixa do Legal, cabeçalho do
  módulo, tag "via M4 Legal"):
  https://claude.ai/code/artifact/9e3444b5-18d8-4e8b-992e-582bfb30b592

**Ainda não aplicado** — o módulo Legal não existe no app. Quando for construído:
`legal.svg`, favicon, splash, `/legal/login`, remetente de e-mail e a ficha no
registry, conforme os 7 itens da convenção.

---

## 5. Pendências de identidade dos outros módulos

Da lista do `Documento_Vivo.md`, seguem abertas:

- **Ícone do M4 Human** (símbolo único) — nunca escolhido
- **Refactor do registro de módulos** — 1º passo antes de Human e Legal
- App instalável no **computador** — falta em Care e Finance
- Splash no iPhone do Finance
- Chave de e-mail própria do Finance (hoje usa a do Care)

