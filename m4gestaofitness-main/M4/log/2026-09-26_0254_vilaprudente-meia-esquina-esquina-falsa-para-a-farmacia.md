---
data: 2026-09-26T02:54:00Z
titulo: Vila Prudente — esquina falsa para a farmácia vira a página /projetos/vilaprudentemeiaesquina
estado: APLICADO E CONFERIDO, falta publicar
---

#### Contexto

- **Pedido de partida (Gustavo, 25/09)** — "se eu trocar a posição da farmácia com a recepção, a disposição das vagas melhora? faça em localhost para vermos". A sessão foi uma série de simulações no worktree `m4-repo/.claude/worktrees/vilaprudente`, servidas em `vite dev` na porta 5180. Nada foi commitado, nem publicado.
- **Motivo de negócio** — uma rede de farmácia sinalizou interesse no ponto, "mas só entraria caso ela ficasse com uma esquina falsa". O Gustavo mandou uma referência (farmácia avançada na frente, loja vizinha recuada atrás do estacionamento).
- ⭐ **Fechamento (Gustavo)** — "essa versão finalmente ficou boa, parabéns pra nós. Coloque em /vilaprudentemeiaesquina/".

#### Medições (contagem por script sobre `VERSOES`, não estimadas)

- **Com farmácia (estudo)** — 56 vagas · 45 livres · 11 travadas.
- **Farmácia ↔ recepção (troca simples)** — 54 · 47 · 7. A farmácia engole as 4 travadas atrás da recepção antiga (y 15,85). No bolsão atrás da recepção nova só cabem 2 vagas deitadas. ⭐ A troca não melhora o total (−2), só a qualidade (−4 travadas).
- **Esquina falsa (versão final)** — **52 vagas · 45 livres · 7 travadas · 10 com entrada direta pela rua**.
- **Área da academia por andar** — fachada no recuo e fundos a 3 m: **894 m²**. Na **versão final (alinhada à recepção): 740 m² (1.480 m² nos dois andares)**. Recuando a farmácia toda: 526 m². O estudo original tinha 850 m², com o fundo a 5,90 m da divisa.

#### A versão final — `esquina-alinhada`

- **Térreo** — a farmácia fica à esquerda, de x 3 a 16,03 e de y 5 a 20,35, avançada até o recuo frontal. A recepção fica à direita e recua 6,43 m (y 11,43–20,35), com os fundos alinhados aos da farmácia. A lateral da farmácia fica exposta nesses 6,43 m.
- **Academia** — a fachada do 1º e do 2º andar e da cobertura fica **alinhada à frente da recepção** (y 11,43). Pedido do Gustavo: "alinhe a academia com a recepção deixando a academia mais para frente junto com a recep". A farmácia vira volume de um andar, com laje e platibanda próprias.
- **Fundos** — o prédio vai de y 42,45 para **y 45,35**, ou seja, a 3 m da divisa (`FUNDOS` em `src/lib/projetos/vilaprudente.ts`), em **todas** as versões. Ganho de +44 m² por andar. Pedido: "no fundo do prédio deixe com 3m de recuo para ganharmos espaço". O Gustavo notou antes: "aqui atrás está com 3m de recuo mesmo? parece ter mais". Estava certo: a cota "fundos 3,00" medida até a linha tracejada, não até o prédio, que estava a 5,90 m.
- **Lateral da farmácia** — é parede cega, sem vidro, com o letreiro "FARMÁCIA" genérico ("tire o vidro desse lado da farmácia").
- **Vagas** — a fileira da rua fica inteira e alinhada com a farmácia. O pátio na frente da recepção fica livre ("tire essa vaga da recepção e deixe todas alinhadas com a farmácia").
- **Totem** — 1,60 × 7,00 m, em x 23,6–24,0 e y 0,3–1,9, no vão entre a última vaga da rua e a entrada. Fica perpendicular à rua, com painel de farmácia genérico embaixo (cruz verde, "FARMÁCIA" na vertical) e de academia em cima (halter, "ACADEMIA").
- **Camada nova "Vagas travadas"** — fica desligada por padrão. Ligada, mostra as travadas em laranja ("quando ativar a opção vagas travadas elas aparecem e aí sim fica amarelo").

#### O que foi descartado no caminho

- **Primeira leitura errada de "esquina falsa"** — pus a lateral da farmácia virada para a faixa de acesso, com vitrine e totem. O Gustavo corrigiu com a imagem de referência, e a versão foi refeita.
- **"Academia recua meia farmácia" (7,68 m)** — foi substituída pela alinhada à recepção. Com 7,68 m a recepção sobrava 1,25 m para fora da academia.
- **4 vagas de bico na frente da recepção**, com manobra no lugar de 3 vagas da rua — o Gustavo pediu para tirar.
- ⏳ **Versões que continuam no seletor de `/projetos/vilaprudente`** — `trocada`, `esquina-falsa`, `esquina-alinhada`, `esquina-toda` e `sem-corredor`.

#### Código (tudo sem commit, no worktree `vilaprudente`)

- **`src/lib/projetos/vilaprudente.ts`**:
  - `VERSOES` passa a ter os campos `sufixo`, `esquinaFalsa` e `frente`.
  - Novos: `areaAndar(frente)`, `metros()` (arredonda 7,675 → 7,68; o `toFixed` dá 7,67), `FUNDOS = 45.35`.
  - 2 pilares novos no fundo: `pilar(15.25, 45.05)` e `pilar(24.05, 45.05)`.
  - Camada `travadas` em `Camada`, `GRUPOS_CAMADAS` e `VIS_INICIAL`.
  - Áreas e textos dos andares passam a ser calculados (`{area}`).
- **`src/components/projetos/vilaprudente/cena.ts`**:
  - `criarCena(host, EL, { esquinaFalsa, frente })`, com a fachada dos andares parametrizada (`YF`, `PROJ`).
  - Novos: `volumeTerreo()` (loja na frente da academia recuada), `placa()` (letreiro genérico), `totem()`, vaga deitada.
  - Grupo `travadas` com `carrosTravadas`.
  - Pilares na frente da fachada nova só ficam se estiverem dentro de loja.
- **`src/components/projetos/vilaprudente/VilaPrudenteTela.tsx`** — nova prop `versaoFixa`, que esconde o seletor e não mexe na URL. O título vem de `versao.sufixo`.
- **`src/routes/projetos.vilaprudentemeiaesquina.tsx`** — rota nova, pública como `/projetos/vilaprudente` (convidado sem sessão), com `versaoFixa="esquina-alinhada"`. O `src/routeTree.gen.ts` foi regenerado pelo plugin.
- **Conferência** — `tsc` limpo nos arquivos do Vila Prudente. As telas foram conferidas por render headless do Chrome (`--use-angle=swiftshader`). Colisões checadas por script: as únicas sobreposições vaga × elemento são os 2 pilares novos do fundo (15 cm no pé de cada vaga vizinha, intencional).

#### ⚠️ Erro meu registrado

- ⭐ **Apaguei a parede esquerda de todas as lojas** — foi num regex que reescreveu a lateral direita de `loja()` em `cena.ts`, e a linha `box(G.lojas, parede, x0, y0 + 0.04, x0 + 0.16, y1, …)` foi junto. A farmácia e a recepção ficaram sem a parede esquerda em todas as versões até o Gustavo perguntar "por que a farmácia está sem fechamento lateral?". **Correção:** restaurei a linha e revisei cada linha removida no `git diff HEAD` de `cena.ts`: era a única perda.
- **Lição** — trocar bloco de código por regex exige conferir o `git diff` das linhas removidas na hora, não só compilar. O `tsc` não pega geometria que sumiu.
- **Usei atalho `"feito" as never`** para desviar o fluxo em `loja()` e reescrevi antes de seguir. Registro porque foi código feio que chegou a existir.
- **Passei várias rodadas sem ver a tela** — dizia "não consigo ver a renderização" até descobrir que o Chrome headless com swiftshader renderiza a cena. Deveria ter testado isso antes: o erro da parede teria aparecido na primeira conferência.

#### ⚠️ Pendências

- ⚠️ **Nada commitado nem publicado.** Falta formatar com prettier (os três arquivos já falhavam no prettier no `HEAD`: 79/105/1 erros, agora 112/122/4, tudo formatação), commitar, abrir PR e conferir no preview da Vercel.
- ⚠️ **Estrutura, a validar com o calculista:**
  - Os 2 pilares novos do fundo saem do eixo 14,3/24,7 e pedem viga de transição.
  - Com o fundo em 45,35, sem esses pilares, o balanço seria de 6,8 m.
- ⚠️ **Prefeitura** — o totem fica no recuo frontal.
- ⚠️ **Vagas** — a versão final perde 4 vagas em relação ao estudo (56 → 52).
- ⚠️ **Rota** — o pedido foi "/vilaprudentemeiaesquina/". Pus em `/projetos/vilaprudentemeiaesquina`, seguindo a convenção de `/projetos/vilaprudente`. Se ele quiser a raiz literal, é renomear o arquivo da rota.
- ⚠️ **O botão "Vagas travadas" não foi clicado em teste** — o headless só confirmou que as travadas somem por padrão.
