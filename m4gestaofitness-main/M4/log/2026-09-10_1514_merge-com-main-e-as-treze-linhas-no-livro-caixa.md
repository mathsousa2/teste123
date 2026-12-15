---
data: 2026-09-10T15:14:00Z
titulo: Merge do ramo trabalhista com o main — e a dívida que eu criei: dois arquivos de migration, treze linhas no livro-caixa do Supabase
estado: EM ANDAMENTO — merge feito e testado, ainda não empurrado
---

- **Contexto:** o ramo `worktree-legal-trabalhista` (categorias `trabalhista_clt` e `trabalhista_estagio`, migrations 0041 e 0042) ficou 38 commits atrás do `main` enquanto outra sessão trabalhava. O Gustavo autorizou empurrar para **preview**, não para o `main`: «pode tentar agora, a outra sessão já encerrou».

#### O merge

- **Medido antes:** `origin/main` em `b40d43a2`, 38 commits à frente; três commits meus fora dele. **Dos nove arquivos que eu mudei, só UM também mudou no main:** `drizzle/migrations/meta/_journal.json`. **Nenhum arquivo TypeScript meu foi tocado.**
- **Escolhi merge e não rebase**, pelo §6: rebase aqui precisa apagar arquivos e já deixou lock preso.
- **Conflito único, resolvido pela UNIÃO das listas** — os dois lados só acrescentaram entradas, nenhum alterou as antigas, então a resolução certa não é «o meu» nem «o deles». **41 (meu) + 44 (main) → 46 entradas**, sem colisão de `idx` nem de tag. O resolvedor foi escrito para PARAR se houvesse colisão.
- **⭐ Não houve colisão de número, e por mérito da outra sessão:** o `main` tem `0038`, `0039`, `0040` e **salta para `0051`**. Há um commit deles chamado «0043 → 0051: eram DEZ migrations do Legal, não duas» — eles deixaram `0041`–`0050` livres de propósito, sabendo que eu estava usando os primeiros.
- **Portão depois do merge: `tsc` limpo, 92 arquivos, 1220 testes, todos passando.** Meu código combinado com 38 commits alheios, nada quebrado.
- **⚠️ A linha do `CLAUDE.md` diz 83/1033** (09/09, fim da tarde) e outro registro do mesmo dia diz 88/1139. **Não medi a suíte no `main` sozinho, então não atribuo a diferença a nada** — o que está medido é o merge: 92/1220, pelas DUAS réguas (`bun run test` e `bunx vitest run --root . --dir src` deram o mesmo número, porque dentro desta worktree não há `.claude/worktrees/` aninhada para varrer).

#### 🔴 A mina do routeTree, que eu só conheci pelo merge

- O `CLAUDE.md` do `main` traz regra nova: **o `routeTree.gen.ts` é regenerado a cada `dev`/`build`/`test` e passa a importar as rotas `tela-teste-*`, que o `.gitignore` impede de existir em outro clone. Commitado assim, quebra o build na Vercel com produção no ar.**
- **Eu tinha acabado de rodar `tsc` e a suíte** quando li isso. **Medido: `grep -c "tela-teste" src/routeTree.gen.ts` = 0**, arquivo não sujo na árvore, e fora do commit de merge. **A mina não foi pisada** — mas só porque não há andaime vivo nesta worktree, não porque eu soubesse da regra.

#### ⚠️ Erro meu: dois arquivos no repo, treze linhas no livro-caixa

- **Para não derrubar o conector do Supabase — o que já tinha acontecido com um payload de ~12 KB —, apliquei as migrations em PARTES. Cada parte virou uma linha própria em `supabase_migrations.schema_migrations`:**

  | o repositório chama | o banco registrou |
  |---|---|
  | `0041_legal_trabalhista` | **10 linhas**: `_guardas`, `_ficha_clt_a`, `_b_regra_data`, `_c_avisos`, `_d_corrige_aviso_decalque`, `_ficha_estagio_a`, `_b_regra_data`, `_c_avisos`, `_gabarito_clt`, `_gabarito_estagio` |
  | `0042_legal_clt_dois_formatos` | **3 linhas**: `_avisos_dois_formatos`, `_campos_apendices`, `_jornada_e_cnh` |

- **Não quebra hoje. Quebra no dia em que alguém reconstruir o banco pelas migrations** — é literalmente o cenário que o §4.3 descreve («repo e banco discordando do nome não quebra hoje»).
- **Não apaguei linha nenhuma do livro-caixa**, e não pretendo: registro do que rodou não se limpa para ficar bonito.
- **⚠️ E a divergência não é só minha.** Existe no livro-caixa um `0041_contrapartes_razao_social_e_porque`, aplicado às 20h23 pela outra sessão; o **arquivo** correspondente no `main` chama-se `0051_contrapartes_razao_social_e_porque.sql`. Eles renomearam o arquivo depois de aplicar, e a linha ficou com o nome velho. **Os dois lados divergem, por caminhos diferentes.**
- **⏳ Pendência aberta:** decidir se o livro-caixa se reconcilia (e como), ou se a regra passa a ser «o arquivo é a verdade, o livro-caixa é histórico de execução». Enquanto não se decide, **quem for reconstruir o banco pelas migrations tem de saber disto.**

#### ⭐ Sobre o achado do arame, que a outra sessão registrou às 20h31

- O arquivo `M4/log/2026-09-09_2031_arame-do-gabarito-nao-ve-categoria-nova.md` descreve o mesmo defeito que eu encontrei na minha sessão: **`GABARITO_04_09_2026` é cópia em código, não leitura do gabarito, e por isso não vê categoria nova inteira.** Chegamos a ele por caminhos independentes — eles pela suíte verde depois das minhas migrations, eu por prever que ele não dispararia e conferir.
- **Ele já está consertado neste ramo, e o conserto é o que eles recomendaram (caminho 2) e um pouco mais:** a lista deixou de ser vetor único e virou **mapa por perfil**, com `franquia: []` explícito, mais um teste que congela **o número de perfis** (`Object.keys(GABARITO_POR_PERFIL)).toHaveLength(5)`) e outro que congela os cinco nomes que CLT e estágio compartilham. **Categoria nova quebra por contagem, mesmo que ninguém liste os campos dela.**
- **⚠️ Não editei o arquivo deles**, conforme o §8. Isto aqui é arquivo novo dizendo o que mudou.

#### ⭐ Regra nova que a outra sessão propôs e eu confirmo por experiência própria

- **Conferir o `_journal.json` não basta quando outra conversa está rodando** — ela aplica no banco antes de escrever o arquivo. A consulta que enxerga isso é `select version, name from supabase_migrations.schema_migrations order by version desc limit 10`.
- **Foi exatamente assim que eles descobriram as minhas dez**, e foi essa nota que me fez medir e achar a dívida acima. O §4.3 hoje manda conferir o journal do repositório e o `drizzle.__drizzle_migrations`; **falta o terceiro lugar, que é o que o MCP do Supabase realmente escreve.**

#### Estado

- **Ramo:** `worktree-legal-trabalhista`, merge em `3fdeb297`. Árvore limpa. **Ainda não empurrado.**
- **Banco:** as duas categorias seguem aplicadas e conferidas desde ontem. Nada mudou nele hoje.
- **Próximo passo autorizado:** empurrar o ramo para o GitHub e deixar a Vercel montar o **preview**. **O `main` não é tocado, e produção não muda.**
