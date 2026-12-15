---
data: 2026-09-16 00:38 UTC
titulo: A DRE por natureza está no ar — o PR #8 (`dre-por-natureza`, 15 commits) entrou no `main` em 02a08dd4; produção medida pelo `x-vercel-id` (a rota /finance/caixa passou de 404 a 200 em ~1 min); régua limpa do `main` mesclado 103 arquivos / 1.502 testes
estado: NO AR em 02a08dd4 (o `main` já andou para 8282a282 com o PR #9 do BTS). Migrations 0057–0060 aplicadas desde 15/09. O CLAUDE.md passa a dizer 103 / 1.502. Nada gravado no banco nesta publicação
resumo: o Gustavo abriu o PR #8 só com o título («Dre por natureza»); antes do merge, o preview da Vercel do ramo foi medido logado (as quatro telas, a sequência que derrubava o Resumo, o bundle do portal com os pontos da evolução); o primeiro «fiz o merge» era o #7 do BTS — o #8 ainda estava «Open», conferido pelo `git merge-base` e pela página; no segundo, `origin/main` = 02a08dd4 e, ~1 min depois, `m4gestaofitness.com.br/finance/caixa` respondeu 200 (`x-vercel-id gru1::gru1::7tppf-…`; era 404 pela build velha) e o bundle `portal-wMKIiBkz.js` (44.631 bytes, o mesmo tamanho do preview) traz «Seu distribuível», «Caixa da unidade», `dot:{r:3` e não traz `m4-frozen` nem «em revisão». Pasta limpa de 02a08dd4: tsc 0 · **103 / 1.502** · build ok (a DRE trouxe 102 / 1.467; o BTS, +1 / +35). Junho/2026 de RDP agora mostra +R$ 128.654,92 aos sócios
area: finance
tipo: registro
---

## O caminho até o ar (16/09, 00:19 → 00:38 UTC)

- **PR #8** aberto pelo Gustavo com o título só (a descrição que preparei ficou de fora — opcional). GitHub: «Able to merge», 15 commits, 120 arquivos, +10.393 −3.090, 1 check (Vercel).
- **Preview da Vercel do ramo**, logado por ele na aba aberta pela ponte (`m4-repo-git-dre-por-natureza-m4-gestao-fitness.vercel.app`, `x-vercel-id gru1::gru1::jz6rk-…`): Lançamentos RDP «16 de 59», 5 faixas; Caixa 75 de 176, 119.633,28 · 113.796,82 · −4.093,18, «2 de 3 janelas»; Resumo: a prévia com os quatro números da Caixa, a trava (d) e a linha «teto, não medição»; a sequência que derrubava (diálogo + foco + cancelar + junho) **não derruba** na build de produção; Portal sócio em junho: R$ 32.163,73, bloco de caixa, legenda com «Caixa gerado». O bundle `portal-B-076WNj.js` tinha `dot:{r:3` — a build era do 14bbc5d4. ⚠️ Os pontos da evolução não desenharam na leitura: a aba estava **hidden** (`document.visibilityState`) e o Recharts só termina a animação com a aba visível — o mesmo motivo de a splash «consolidando resultados… 100 %» ficar na tela nas capturas. Não é defeito; é a ponte.
- **«fiz o merge EU ACHO»** → medido: `origin/main` = 061102e0 = PR **#7** (BTS); `git merge-base --is-ancestor 142f87e8 origin/main` → NÃO; a página do #8 dizia «Open · Merge pull request». Devolvi o botão a ele. Segundo «fiz»: `origin/main` = **02a08dd4** «Merge pull request #8».
- **Produção**: `m4gestaofitness.com.br/finance/caixa` → 404 (`x-vercel-id gru1::…ns2ll`, build velha sem a rota) → ~60 s depois **200** (`…7tppf`); a sessão de produção dele já estava logada; a aba «Caixa» está no menu; o consolidado diz «escolha uma unidade». Trocar de unidade pela ponte não deu (aba hidden — o clique no menu não abriu); a prova de que o código é o mesmo veio do bundle: `portal-wMKIiBkz.js`, 44.631 bytes, os mesmos do preview.
- **Régua limpa do `main` mesclado** (`git archive 02a08dd4`, `bun install --frozen-lockfile`): tsc 0 · vitest **103 arquivos / 1.502 testes** · `vite build` ok · `routeTree` 0 `tela-teste`. Variação: a DRE trouxe 102 / 1.467; os PRs #5–#7 do BTS trouxeram +1 arquivo / +35. **CLAUDE.md atualizado** (era 94 / 1.258 em 324d1933).

## O que mudou para quem usa

- Sócios e investidores de Rio das Pedras veem **junho/2026 = +R$ 128.654,92** («Seu resultado» 25 % = R$ 32.163,73) onde antes viam −R$ 18.082,22; o distribuível fica «—» até o mês ser reaberto e fechado de novo («Gravar os números» no Resumo grava R$ 78.746,57 — teto, com 276 linhas sem destino).
- A tela Congelamento sumiu do menu; quem digitar `/finance/congelamento` cai na rota inexistente.
- «Fechar mês» agora mostra a prévia e pode avisar «extrato incompleto» — setembro avisa (extrato até 15/09).

## ⚠️ Erros meus

- Dei o `list_projects` da Vercel por MCP como caminho de medir o check e ele devolveu vazio (o token não vê o time) — perdi duas chamadas; a prova certa foi o navegador com `x-vercel-id`, como o §6 manda.
- Chamadas de JS com esperas longas estouraram 45 s duas vezes (aba hidden + laço de espera) — dividir em passos curtos, de novo.

## ⏳ Pendências (as mesmas do registro 2339, agora no ar)

- Decisões: view `resultado_congelado_portal` para o viewer não receber o caixa; o portal ler a observação do «fechar mesmo assim»; o cartão «Enviar fechamento aos sócios» no Resumo; o «Carregando prévia…» do e-mail que não termina.
- Próxima leva proposta: regras de reconhecimento para folha e ocupação — R$ 103,8 mil de saídas sem destino em setembro de RDP.
- Depois: «Abaixo da linha» sai de Lançamentos; `h1` sem `text-primary`; rótulo «Amortização» da Projeção; importação por competência rodada de verdade; Getnet; sonda em julho; seguro; contador.
- O ramo `dre-por-natureza` pode ser apagado no GitHub; o worktree `dre-natureza` agora está em `cofre-publicacao-dre-por-natureza` (só cofre) — apagar depois deste registro entrar.
