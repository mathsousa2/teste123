---
data: 2026-09-06 18:03 UTC
titulo: O Figma não entra agora — e a precedência que eu escrevi pode estar invertida onde ela mais importa
estado: DECISÃO (não fazer), nada implementado — e uma premissa minha por medir
---

## A pergunta do Gustavo

*"temos as skills coordenadas, mcps, agora que a Lovable não constrói mais ele não faz mais a
interface como antes e mediante a minha preocupação constante de manter o padrão de design e
qualidade das interfaces criamos as skills certo? o Claude Code já tem essas skills? e se
conectarmos essas skills ao Figma? O Figma tem IA? como poderíamos fazer? vale a pena? o que
mudaria?"*

## A decisão — não agora

- **O M4 já tem o design em código**, e é medido: **46 componentes** shadcn, tokens em
  `styles.css`, `registry.ts` como lei, **71 rotas**. Figma → código **criaria uma segunda fonte
  de verdade** para a mesma coisa, que é exatamente o que o §2 proíbe.
- ⭐ **E isso já mordeu este projeto.** `CAMPO_LABEL` e `legal_gabaritos` descreviam os mesmos
  campos em dois lugares, e **três rótulos divergiram calados**. Duas fontes não divergem por
  falta de disciplina — divergem **porque são duas**.
- ⭐ **O caminho contrário existe e preserva a regra**: **Claude Code → Figma**, captura de **um
  só sentido** da interface rodando para frames editáveis. O código continua sendo a verdade; o
  Figma vira retrato, não origem.
- ⭐⭐ **O melhor mockup do dia não foi desenho nenhum.** Foi renderizar **o componente de verdade
  com dados falsos** (a tela de teste do balão): usa **os tokens de verdade** e mostra **os pixels
  de verdade**. Um desenho no Figma mostra o que alguém desenhou.
- ⏳ **Onde o Figma ganharia lugar**: módulo **novo, sem código ainda** — Human, Supply. Ali não há
  fonte para duplicar, e o desenho vem antes.

## O buraco que apareceu junto — e é o achado da conversa

- A `design-m4` está commitada em `.claude/skills/design-m4/SKILL.md` (**176 linhas**, `ef7bee0f`).
  Eu vinha afirmando que **qualquer sessão aberta na pasta a carrega**.
- 🔴 **A outra conversa mediu que isso é falso para sessão na nuvem.** Ela roda em contêiner e
  alcança o Mac **como arquivos** — **skill de repositório não carrega**. Ela só obedeceu à
  `design-m4` porque **leu o arquivo explicitamente**.
- 🔴 **Pior**: a `frontend-design` **está disponível ali**, empacotada no contêiner. No lugar onde
  a genérica carrega sozinha, **a específica não carrega** — e o bloco *"Precedência sobre outras
  skills de estética"* que escrevi em `3a8a6a3e` **fica invertido por padrão**.
- ⚠️ **Mas a conclusão pode generalizar demais.** O Claude Code **no Mac** deveria carregar skill de
  projeto de `.claude/skills/`, e **ninguém verificou**. A frase honesta hoje é *"não carrega na
  nuvem"* — não *"não carrega"*.

## ⚠️ Erro meu registrado

- **Recomendei contra a `frontend-design` lendo o README dela, não o texto dela.** O Gustavo mandou
  abrir. O texto diz o oposto do que eu supus: *"the brief's own words always win"* — ela **cede**
  ao briefing. Mantida instalada; o que saiu foi a **precedência**, não a remoção.
  ⭐ **É a mesma falha de 05/09** (*grepar uma linha e não abrir o arquivo*), agora com uma
  ferramenta no lugar de um arquivo.
- **A precedência que escrevi supõe as duas skills carregadas na mesma sessão** — premissa que eu
  **nunca medi**. ⭐ **Regra que só vale sob uma premissa tem de dizer a premissa**, como o
  «enquanto» do §0.

## Pendências

- ⏳ **Medir se o Claude Code no Mac carrega a skill do repositório.** Teste barato, e derruba ou
  confirma a inversão acima. Enquanto não for feito, a `design-m4` **só governa quem a lê de
  propósito**.
- ⏳ **`design-m4` como skill de conta?** A outra conversa se ofereceu a propor. ⚠️ Duas cópias
  violam o §2 — se virar skill de conta, **a cópia do repositório passa a ser a redundante**, e
  isso precisa ser decidido **junto**, não depois.
- ⏳ **Figma: reavaliar quando abrir módulo sem código** (Human, Supply).

Fontes: [Claude Code e Figma — configurar o MCP](https://help.figma.com/hc/en-us/articles/39888612464151-Claude-Code-and-Figma-Set-up-the-MCP-server) ·
[Do Claude Code para o Figma](https://www.figma.com/blog/introducing-claude-code-to-figma/)

