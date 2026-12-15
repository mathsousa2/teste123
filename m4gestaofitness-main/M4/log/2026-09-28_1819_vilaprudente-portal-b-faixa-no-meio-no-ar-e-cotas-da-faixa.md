---
data: 2026-09-28 18:19 UTC
titulo: Vila Prudente abre no portal B com a faixa de pedestres no meio das vagas (10 vagas mantidas, 49 no total) e ganha cotas da faixa — no ar em 2189c7ac
estado: NO AR em 2189c7ac (main, push direto a pedido do Gustavo; antes 87035fa5) — ramo vilaprudente-portal igual ao main
resumo: /projetos/vilaprudente abre na versão portal-b-meio (travessia x 12,50–14,00, totem a 1,0 m da divisa, 49 vagas iguais ao portal B); placas do portal padronizadas; cotas de altura do portal e das faixas de pedestre
area: infra
tipo: registro
---

#### O que foi decidido e feito (26–28/09, worktree `.claude/worktrees/vilaprudente`, ramo `vilaprudente-portal`)

- **Portal B escolhido** entre A/B/C (`/projetos/vilaprudenteportal`). Gustavo: «gostei mais dessa opção mas poderia ter uma seta melhor».
- **Placas do portal B padronizadas** (`cena.ts`, `placaB`, `setaTraco`): as duas setas passaram a ser de traço, com ponta aberta, e têm o mesmo tamanho (meia-haste 21 cm). A da academia foi de 24 para 21 cm (−11%) e a da farmácia de 18 para 21 cm (+17%). Gustavo pediu que a da farmácia «aumenta mais do que diminui» a da academia. O conteúdo ficou centrado na placa. Espaços: academia com halter→texto 0,055·W e texto→seta 0,08·W; farmácia com seta→cruz 0,07·W e traço 0,21 contra 0,16 da academia («esta muito fina»).
- ⭐ **Posição do portal: DECISÃO de manter na testada**, sem implementar a alternativa. Argumento que fechou: as vagas da farmácia são a fileira da rua, onde se entra direto da rua. Na linha da farmácia (y 6,5), o aviso «← vagas na frente da loja» só seria lido quando o motorista já estivesse na pista. Além disso, o portal tamparia a vitrine lateral da farmácia. Gustavo: «tem razão, vamos manter assim». Reversível: sim, só código.
- **Cotas de altura do portal** (Cotas → Alturas): mostram total e vão livre. Portal A: 4,70/3,25. Portal B: 5,30/3,40. Portal C: 4,70/3,80. O totem mede 7,00 m, com face útil de 1,50 × 6,40 m (≈9,6 m² por face).
- **Versão nova `portal-b-meio`** (`src/lib/projetos/vilaprudente.ts`): sai a faixa zebrada da divisa esquerda e a travessia passa entre as vagas.
  - **Medido** pelo `contarVagas` (script bun lendo `VERSOES`): portal-b e portal-b-meio dão ambos `{total 49, livres 44, travadas 5, farmacia 10, academia 34, rua 10, idoso 3}`.
  - **Fileira da rua:** totem em x 1,00–1,40 (`totemX`, opção nova em `criarCena` e `VersaoDef`); 5 vagas de 1,50 a 12,50; faixa de 12,50 a 14,00 (centro 1,28 m à direita da junção recepção/farmácia em x 11,97); 5 vagas de 14,00 a 25,00.
  - **Primeira tentativa:** totem a 0,15 m da divisa. Gustavo: «ficou muito encostado… gruda na construção do lado esquerdo». Os 85 cm que sobravam junto da entrada passaram para o lado do totem.
  - **Porta da farmácia:** Gustavo respondeu «centro da fachada» (x ≈ 18,5), seguindo a regra de sempre perguntar.
  - **Trechos de faixa (1,50 m de largura):** travessia com 5,00 m, calçada interna (y 5–6,5, x 6,735–25) com 18,27 m e ramo até a recepção com 4,93 m. Somam ≈ 42,3 m².
- **`/projetos/vilaprudente` passa a abrir em `portal-b-meio`** (antes `esquina-invertida`). `VilaPrudenteTela` inclui `versaoInicial` no seletor mesmo sendo portal ou simulação.
- **Cotas das faixas de pedestre** (Cotas → Estacionamento): rótulo «pedestre L × C» no meio de cada trecho, em todas as versões que têm faixa. A caixa Medidas (linha «Pedestres») agora traz os comprimentos.
- **Correção de brinde:** a cota da vaga-modelo era fixa em x 21,0–23,2 e já não caía sobre vaga nenhuma no esquina-invertida/portal. Agora usa a penúltima vaga da rua da versão.
- **Recuo explicado, sem mudança:** o recuo frontal de 5,00 m está todo ocupado pelas vagas de 5,00 m. A calçada de 1,50 m fica fora dele (y 5–6,5) e a farmácia está a 6,50 m da rua. Pôr a calçada dentro do recuo exigiria vaga de 3,50 m, ou seja, perder a fileira.

#### Publicação e conferência

- **Commits** (identidade por `-c`): `87035fa5` (placas, cotas de altura, portal-b-meio, rota) e `2189c7ac` (cotas das faixas, vaga-modelo). Foram por **push direto no `main`** (fast-forward, `origin/main` era ancestral), a pedido do Gustavo: «pode colocar como m4gestaofitness/projetos/vilaprudente» e depois «certo».
- ⚠️ **O push levou junto `7b90264f`** (as três sugestões de portal, `/projetos/vilaprudenteportal`), que estava no ramo e ainda não tinha ido ao main. Ela também está no ar.
- **Conferido em produção:** `x-vercel-id: gru1::…`. Varri os 242 chunks JS a partir do HTML: `projetos.vilaprudente-B355HP1a.js` e `VilaPrudenteTela-z90dTL1_.js` contêm `portal-b-meio`, e `cena-BWAxglgZ.js` contém o rótulo `pedestre `.
- **Testes:** `bunx vitest run --root . src/lib/projetos/__tests__/vilaprudente.test.ts` deu 13/13 nos dois commits. O `tsc --noEmit` e o eslint ficaram limpos, e `grep -c tela-teste src/routeTree.gen.ts` deu 0. ⚠️ A suíte inteira NÃO foi rodada.
- ⚠️ **Tela não conferida por mim:** nenhuma das mudanças visuais foi vista em screenshot meu. Quem viu foi o Gustavo, pelas capturas dele.

#### ⚠️ Erros meus

- **Servidor de dev no clone errado:** `localhost:5176` estava fora do ar e eu subi o servidor no clone principal (`saldo-e-contrapartes`), onde a rota não existe (404). O certo era o worktree `vilaprudente`.
- **Bloco em código morto:** colei o bloco da versão nova no fim do arquivo, e ele caiu **dentro de `aplicarVista`, depois do `return n;`**. O `tsc` e o eslint passaram calados. Só a medição pelo `VERSOES.find` (undefined) acusou. Lição: versão nova se confere por contagem em `VERSOES`, não pelo compilador.
- **Conferência que não podia achar:** a primeira conferência do segundo publish procurou `18,27` no bundle, mas esse número é calculado em tempo de execução e não é literal. A régua trocada foi o rótulo `pedestre `.
- **Lei Cidade Limpa citada de memória:** falei em algo como 4 m² de área e 5 m de altura para anúncio indicativo com testada de 10–100 m, com ressalva, mas **não verifiquei**. As placas do portal B somam ≈5,7 m² por face, e o totem tem 7 m e ≈9,6 m² por face.

#### Pendências

- ⚠️ **O totem ficou a 10 cm da primeira vaga** (x 1,40 contra 1,50): a porta do motorista pode bater nele. Ofereci a divisão da sobra (90 cm da divisa, 20 cm da vaga); Gustavo não respondeu.
- ⚠️ **A última vaga encosta na entrada de carros** (x 25,00), sem folga.
- ⚠️ **Conferir na prefeitura:** a Lei Cidade Limpa (área e altura do portal e do totem), o estacionamento descoberto no recuo frontal e o totem e o portal no recuo frontal.
- ⚠️ **Vão livre do portal B é de 3,40 m:** caminhão grande de entrega pode não passar (≈4 m). Subir 60 cm levaria o poste a ≈5,90 m.
- **Registro não commitado:** este arquivo foi gravado no clone principal (ramo `saldo-e-contrapartes`, com índice e rotas de outra sessão modificados) e **não foi commitado**, como os demais registros soltos que já estão em `M4/log/`.
