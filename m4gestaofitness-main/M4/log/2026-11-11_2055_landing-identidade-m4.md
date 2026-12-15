---
data: 2026-11-11 20:55 UTC
titulo: Página de entrada (/) refeita com a identidade da M4 — ramo landing-marca, no preview junto com o Jabaquara
estado: NÃO no main — ramo landing-marca, 2 commits à frente; no preview (8b7cbe91)
resumo: Landing anônima de m4gestaofitness.com.br redesenhada a partir da apresentação de branding (PDF Canva 7fa3a8.pdf) e do kit m4-logo; preview avançado com a árvore Jabaquara + landing.
area: infra
tipo: registro
---

- **Pedido do Gustavo** — «baseado nisso usando todas suas habilidades de design crie pra mim uma nova interface/front-end para a pagina principal do m4gestaofitness.com.br». «Isso» = a apresentação de branding `~/Downloads/7fa3a8.pdf` (40 págs., Canva) + o kit `~/Downloads/m4-logo 2/` (= `m4-logo.zip`; `m4-logo/` é a versão anterior sem o perfil grafite).
- **Escopo escolhido** — «página principal» = o componente da rota `/` para visitante anônimo (`src/routes/index.tsx`). O `beforeLoad` (convites do Care, onboarding, aprovação, viewer → `/finance/portal`, `/hub`) ficou **intocado**; só o `component` e o texto do `head` mudaram.
- **O que entrou** (`src/components/landing/`):
  - `MarcaM4.tsx` — os dois `path` do `m4-logo-escuro.svg` copiados verbatim; o símbolo grande do topo com a grade de construção (cotas reais do desenho) e a faixa verde sobre a diagonal do 4 (pág. 30 da apresentação); triângulo de pontos (pág. 33).
  - `PaginaEntrada.tsx` — topo cinza-azulado (combinação da pág. 23: M creme, 4 marinho), módulos, públicos (direção/gestão/equipe/parceiros, pág. 10), fecho «M4. Gestão que aprende.» (pág. 39).
  - `landing.css` — tudo sob `.m4l`; Sora (títulos) + Manrope (texto) importadas **só aqui** (`@fontsource-variable/sora`, `@fontsource-variable/manrope` no `package.json`/`bun.lock`). O resto do app continua em Montserrat.
- **Módulos lidos do `registry.ts`** (nome, `short`, `subtitle`, `desc`, `color`, `status`, `loginPath`) — nada duplicado na tela (regra do §2). Ordem: ativos, depois `soon`, depois `future`. O rótulo da área usa a cor do módulo clareada (`color-mix` 55% com branco) porque o vermelho `#B51F14` puro no marinho não tinha contraste.
- **Paleta** — marinho `#0F2E3D` e verde `#90D67C` e creme `#F4F1EA` vêm dos SVGs do kit (exatos). ⚠️ **cinza-azulado `#8CA5AA` e grafite `#262626` são aproximados**: a apresentação não traz hex e a amostra da miniatura JPEG deu valores diferentes (`#97B1B5`, `#323232`) por compressão/gestão de cor. Pedir o hex à designer e trocar nos tokens de `landing.css`.
- **Medições** — `tsc --noEmit` = 0; `eslint src/components/landing` = 0 (os 7 erros de `src/routes/index.tsx` são de linhas antigas, não tocadas); `grep -c tela-teste src/routeTree.gen.ts` = 0 (arquivo fora do commit); `vite build` na pasta limpa (`git archive 0d3f1ada`, `bun install --frozen-lockfile`) = sucesso. Suíte vitest **não rodada** (nenhum teste importa a landing).
- **Tela conferida** por captura via CDP (Chrome headless + script próprio) em 1440 px e 390 px. ⚠️ **Erro meu de método:** a primeira captura (`--screenshot` com `--virtual-time-budget`) mostrou o topo sem o símbolo e, numa segunda, só o splash «Carregando…» — o tempo virtual não espera a rota `ssr:false`. Quase corrigi CSS que não estava errado; o script CDP com espera real mostrou que estava certo.
- **Defeitos achados e corrigidos na revisão visual** — título quebrando em 5 linhas (`max-width` 12ch → 15ch); rótulo «Financeiro» ilegível; no celular a faixa verde passava por cima do título (palco com `overflow:hidden` abaixo de 720 px); linhas da grade invadindo o título (começam em x=118).
- **Preview** — ⭐ o `preview` servia exatamente a árvore de `projetos-jabaquara-rev00` (89bbbe51). Para não tirar o Jabaquara do ar, o preview foi avançado com a **árvore mesclada** (`git merge-tree --write-tree origin/projetos-jabaquara-rev00 landing-marca` = `4a5c7e48`, sem conflito; diff contra o preview anterior = só os 6 arquivos da landing), commit `8b7cbe91` com pai `origin/preview`, push sem `--force`.
- **Reversibilidade** — total: o `main` não foi tocado; tirar do preview = avançar o `preview` de novo com a árvore de `projetos-jabaquara-rev00`.
- ⚠️ **Pendências**
  - Publicar no `main` só com «pode publicar» do Gustavo (ou PR `landing-marca`).
  - O splash «M4 / GESTÃO FITNESS / Carregando…» (preto, Montserrat, quadrado com «M4» em texto) que aparece antes da landing **não** foi tocado — fica fora da identidade nova.
  - Favicon/ícones (`/icons/m4.svg` etc.) ainda são os antigos; o símbolo novo está pronto em `MarcaM4.tsx` para gerá-los.
  - Hex oficial do cinza-azulado e do grafite.
