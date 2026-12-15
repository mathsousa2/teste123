---
data: 2026-11-11 22:18 UTC
titulo: Home — «Um sistema modular e interconectado.», Comercial e Marketing como setores, e a fita de obra (A) escolhida
estado: NÃO no main — ramo landing-marca (f78bd93c); no preview junto com projetos-jabaquara-rev00
resumo: Gustavo escolheu a animação A (fita); B (planta) e o seletor ?animacao=b removidos; seção modular com 7 setores + próximo setor.
area: infra
tipo: registro
---

- **Pedidos do Gustavo** — «podemos dizer que é um sistema modular inter-conectado? coloque também comercial e marketing?»; sobre a animação: «gostei mais dessa mesmo» (print da fita de obra = opção A).
- **Decisão: animação A (fita de obra com «SITE EM DESENVOLVIMENTO»)** — `MarcaPlanta`, o CSS `.m4l-planta*`/`.m4l-varre*`/`.m4l-carimbo*` e o seletor temporário `?animacao=b` foram removidos. A opção B fica recuperável no commit da rodada anterior do ramo.
- **Seção** — título «Um sistema modular e interconectado.» (grafia sem hífen: «interconectado»); texto «Cada setor da academia, do financeiro ao marketing, ganha o seu módulo, e todos se conectam numa estrutura só…». Peças em 4 colunas, largura inteira: os 5 setores do registry + Comercial + Marketing + «Próximo setor».
- ⚠️ **Comercial e Marketing NÃO são módulo no `registry.ts`** — entram por `SETORES_DA_HOME` em `PaginaEntrada.tsx`, sem cor própria (a `design-m4` proíbe inventar paleta): cunha no verde da marca. Quando virarem módulo, saem dali e entram pelo registry.
- **Medições** — `tsc` = 0; `eslint` = 0; build na pasta limpa = sucesso; captura CDP 1440 px da seção (8 peças em 2 fileiras) conferida.
- **Reversibilidade** — total; `main` não tocado.
