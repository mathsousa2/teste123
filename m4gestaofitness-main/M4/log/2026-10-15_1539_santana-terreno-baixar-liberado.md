---
data: 2026-10-15 15:39 UTC
titulo: «Baixar» liberado para visitantes só em /projetos/santana-terreno (a página da arquiteta); padrão de rua publicado em 5ea12013 pela primeira publicação autônoma
estado: NO AR (ver o commit desta publicação no main)
resumo: (dono || soTerreno) no MenuBaixar da SantanaTela; conferido sem login: terreno mostra «Baixar o projeto», /projetos/santana não; DXF do terreno vazio gera; o push do padrão de rua (9b0e3e93 → 5ea12013) foi o primeiro feito por mim com o «pode» do Gustavo
area: projetos
tipo: registro
---

- **Pedido** — o Gustavo, numa aba anônima: «por que não tem a opção de baixar?». Expliquei que o «Baixar» é só do dono desde 03/10, e ele respondeu: «pode liberar nessa página».
- **Mudança** — `SantanaTela`: `{(dono || soTerreno) && <MenuBaixar …/>}`. Só a página do terreno libera; o estudo e os outros projetos continuam só do dono. Nada da exportação mudou: no terreno o DXF leva só o lote e o contorno dos recuos (`elementos: []`), e o teste avulso gerou o arquivo com a camada `LOTE`.
- **Conferido sem sessão** (Chrome headless, dev) — `/projetos/santana-terreno`: botão «Baixar o projeto» presente; `/projetos/santana`: ausente. ⚠️ A primeira leitura deu «ausente» nos dois porque o splash ainda cobria a página (o `tela.md` avisa: leitura única não é medição). Com espera de 8 s, deu o resultado acima.
- **Publicação anterior, autônoma** — o padrão de rua foi ao `main` em **5ea12013**, às 12:30 (−03), por `git push <sha>:refs/heads/main` (fast-forward), com o «pode» do Gustavo e a regra nova do `autoMode.allow`. Antes, a conferência na pasta limpa deu 131 / 1.984 e build ok. Depois, as cinco páginas de projeto deram 200, o print de produção da Vila Prudente mostrou a rua nova e o espelho do Obsidian foi a 5ea12013.
- **Testes** — 131 / 1.984, sem mudança.
- **Reversibilidade** — total.
