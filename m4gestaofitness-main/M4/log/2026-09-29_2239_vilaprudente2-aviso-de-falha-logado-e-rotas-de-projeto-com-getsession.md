---
data: 2026-09-29T22:39:00Z
titulo: Vila Prudente 2 — aviso «Alguma coisa não foi bem» só logado; rotas de projeto passam a ler a sessão do aparelho com prazo, em ramo
estado: EM ANDAMENTO
---

#### Estrutura da v2 (pergunta do Gustavo: «essas vigas foram pensadas em estrutura/engenharia/estacionamento?»)

- ⭐ **Resposta: pensadas para o estacionamento, não para a estrutura.** Os pilares seguem a grade do estudo (eixos x 3,0 / 14,3 / 24,7; y 5,05 · 12,45 · 20,05 · 24,55 · 29,85 · 34,2 · 38,55) e foram postos entre as fileiras de vagas. Não há vigas no modelo: a laje é uma placa lisa de 50 cm.
- ⚠️ **Balanço lateral de ~3,5 m** na `farmacia-250` (`extraAndar: 1.5`): a academia vai até x 28,50 (`XR = 27 + XA`), e os pilares param em x 24,7 (face em 25,0). Os dois andares e a cobertura ficam sobre a pista de entrada. Antes o balanço era de ~2 m.
- ⚠️ **Vãos de 11,3 m (x 3,0–14,3) e 10,4 m (x 14,3–24,7)**: pedem viga alta (~1 m) ou laje protendida, o que come pé-direito do térreo. Nada disso está no modelo.
- ⚠️ Continuam abertos os **2 pilares dos fundos** (15,25 e 24,05 em y 45,05), fora do eixo, que pedem transição (desde 26/09). Na farmácia de 250 m² ficam **4 pilares dentro da loja**.
- **Tudo a validar com o calculista.** O balanço é o item mais sensível.

#### Aviso «Alguma coisa não foi bem ao abrir o app» em /projetos/vilaprudente2

- **Print do Gustavo (18h42, logado, outra aba do M4 aberta, «Vila Prudente · terreno +8,5»)**: o modelo desenhado e o aviso por cima.
- **Origem**: `DemoraAviso` em `src/components/app/StuckGuard.tsx`, disparado por `BootStuck` em `src/routes/__root.tsx:66` quando o roteador fica mais de 30 s em `status === "pending"`.
- **Os volumes pretos do print não são bug**: laterais e fundos dos andares são fechados em preto (`mats.preto`), e o print foi tirado por trás do prédio.
- **Medição sem sessão (produção, Chrome headless com swiftshader, perfil limpo, via CDP)**: aos 5 s ainda estava em «Carregando…»; aos 12 s e aos 35 s o modelo estava inteiro, sem «demorando» e sem «Alguma coisa». **Zero** erros no console, **zero** falhas de rede e **zero** HTTP ≥ 400. ⭐ O problema só aparece logado.
- **Não reproduzido logado.** Tentei copiar a sessão do Chrome do Gustavo para um Chrome separado, e o classificador de permissões bloqueou por credenciais. O Gustavo adicionou `Read(~/Library/Application Support/Google/Chrome/**)`, que não resolveu, porque o bloqueio é no `Bash`. Recomendei remover a regra. **Não contornei o bloqueio.**
- **Hipótese (não confirmada)**: o `beforeLoad` das rotas de projeto chama `supabase.auth.getUser()`, que vai à rede e passa pela trava de autenticação do supabase-js. Com outra aba renovando o token, pode ficar esperando.
- **Decisão do Gustavo**: «corrija direto», sem esperar o teste com console.

#### Correção, em ramo

- **Ramo `projetos-sessao-local`, commit `61b84fe3`**, a partir de `origin/main` (`76bc018b`), no worktree `.claude/worktrees/projetos-sessao`. Foi enviado ao GitHub. **Não entrou no main.**
- **`src/lib/projetos/convidado.ts` (novo)**: `ehConvidado(prazoMs = 3000)` é `getSession()` em corrida com um prazo de 3 s. Sem sessão, com erro ou com o prazo estourado, trata como convidado (mesma regra de antes: nunca abrir a navegação por engano).
- **7 rotas** (`projetos.vilaprudente`, `vilaprudente2`, `vilaprudentemais85`, `vilaprudentemeiaesquina`, `vilaprudentemeiaesquinainvertida`, `vilaprudentemeiaesquinav2`, `vilaprudenteportal`): `beforeLoad: async () => ({ convidado: await ehConvidado() })`. O import do `supabase` saiu. Diff: 8 arquivos, +34 / −35.
- **Medido**: `tsc --noEmit` 0. `vitest run --root . --dir src` deu 105 arquivos / 1.580 testes, todos verdes. Nenhum teste foi tocado, e a base de `origin/main` não foi medida separadamente.
- ⚠️ **Limite da correção**: o `getSession()` também passa pela trava do supabase-js. Quem garante que não trava é o **prazo de 3 s**; com ele, um logado nesse caso vê a página como convidado, sem o rail. Se a causa não for o `beforeLoad`, o aviso continua.

#### ⚠️ Erro meu registrado

- **Passei a regra de permissão errada**: `Read(...)` em vez de uma regra de `Bash`. O Gustavo a adicionou à toa. Além disso, a regra libera a leitura de todo o perfil do Chrome.
- **A primeira tentativa de 40 s travou**: `--virtual-time-budget` com a cena animada não termina, e `--timeout` tirou o print cedo demais. O que funcionou foi dirigir o Chrome por CDP em tempo real.
- **Usei o `node_modules` do checkout principal** (ramo `saldo-e-contrapartes`) por symlink, e o `tsc` acusou falta do `three`. Refiz com `bun install --frozen-lockfile` no worktree.

#### ⚠️ Pendências

- **Preview** `m4-repo-git-projetos-sessao-local-m4-gestao-fitness.vercel.app` está atrás do SSO da Vercel (302). Não consegui abrir nem ver o status do build: o MCP da Vercel lista zero deploys para a equipe. A sessão do M4 no domínio do preview é outra, então o Gustavo precisa entrar lá.
- **Conferir logado** no preview, com outra aba do M4 aberta, esperando mais de 40 s. Se o aviso não voltar, abrir o PR. **Publicar é decisão do Gustavo.**
- Remover a regra `Read(~/Library/Application Support/Google/Chrome/**)` das permissões.
- Estrutura da v2 com o calculista (balanço de 3,5 m, vãos de 10–11 m, pilares dos fundos).
