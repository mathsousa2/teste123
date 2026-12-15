---
data: 2026-10-19
titulo: Mercês — «dente 6,00 em L» vira a versão Padrão, o retângulo vira «Padrão + mezanino retângulo», cardio sem máquinas
estado: NO AR (push no main com «pode postar essas 2 versões», 19/10)
resumo: as versões do ramo projetos-merces-d600 (outra sessão) vieram por cherry-pick; no seletor Estacionamento, «Padrão» (dente 6,00, mezanino em L, 71 vagas) abre sem ?v= e «Padrão + mezanino retângulo» vem ao lado; nas duas o layout de teste começa sem as 12 máquinas de cardio; «Ampliado sem dente» e «Ampliado dente 7,50» fora do seletor
area: projetos
tipo: registro
---

- **Pedido:** «coloque essa versão em /projetos/merces» com dois GLB (`~/Downloads/Merces-glb/Merces-dente-6-mezanino-L.glb` e `…-retangulo.glb`) — exportações do botão Baixar das versões `ampliado-d600-l` e `ampliado-d600`, feitas noutra sessão no ramo `projetos-merces-d600` (worktree `merces-calcada`, não publicado, 11 commits atrás do main).
- **Decisão:** em vez de carregar os GLB (caixas sem nome, sem croqui nem medidas), as 4 versões do ramo vieram por cherry-pick (sem conflito) — o modelo continua paramétrico, com croqui, medidas e o editor do M4 Layout. O worktree da outra sessão não foi tocado.
- **Seletor:** `ampliado-d600-l` → «Padrão» e `VERSAO_PADRAO`; `ampliado-d600` → «Padrão + mezanino retângulo»; as chaves não mudaram (links ?v= antigos abrem a mesma planta). «Ampliado sem dente» e «Ampliado dente 7,50» ficaram fora do seletor (só as duas foram publicadas); o código delas segue em `montar()`. Reversível: VERSOES e VERSAO_PADRAO em `mercesSubsolo.ts`.
- **Cardio:** `CARDIO_VAZIO` no retorno de `montar()` (as duas d600); `layoutTeste` pula esteiras, elípticos e bikes — térreo com 18 máquinas em vez de 30.
- **Medido:** suíte 135 / 2037 (+1 teste: as duas começam com 0 de cardio, a «atual-frente» com 12); o teste que fixava o padrão em «atual-frente» passou a esperar «ampliado-d600-l»; captura local do seletor e da contagem.
- ⚠️ O preview.m4gestaofitness.com.br «não atualizou» para o Gustavo; o conector da Vercel não tem permissão para listar deploys (403), então não deu para medir qual deploy o domínio servia.
