---
data: 2026-09-03 17:22 UTC
titulo: Primeiro código escrito direto por mim — e o que o shell do Mac não faz
estado: COMMITADO NO BRANCH claude/gabarito-no-denominador, não mesclado, não publicado
---

## O teste combinado, e o que ele produziu

- **Branch `claude/gabarito-no-denominador`**, um commit (`207092fe`), rebaseado sobre o `main`
  (`54b81e11`). **Um arquivo: `src/lib/legal/contratos.functions.ts`, +70 −12.**
- 🔴 **Nada foi mesclado nem publicado.** O push é do Gustavo.

## O que a mudança faz

- **`conferiveis` contava as linhas que o leitor produziu em `legal_campos`.** ⭐ **Um leitor que
  devolvesse menos encolhia o denominador, e a ausência sumia da conta em vez de aparecer** — o mesmo
  «não sei» virando «não há» que o módulo caça em toda tela, só que dentro da própria contagem.
- **Passa a sair de `legal_gabaritos`:** campo previsto que não voltou conta como pendência.
- **O gabarito entrou no `Promise.all` que já existia — nenhuma consulta a mais.**

**Três decisões que ficam registradas:**

1. ⭐ **As faixas NÃO entram no gabarito.** Quantos degraus um contrato tem é do **contrato**, não da
   categoria — o gabarito não tem como prever. Continuam contadas como vieram.
2. ⭐ **Categoria sem gabarito volta a contar o que a leitura produziu.** A franquia tem zero linhas
   hoje, por decisão. Se o gabarito mandasse, uma cadeia de franquia com campos lidos apareceria como
   **«0 conferíveis»** — «não sei» vestido de «não há», exatamente o defeito que a mudança conserta.
3. **Campo lido fora do gabarito não entra na conta**, com `Math.max(0, …)` de guarda. O gabarito é o
   plano; conferir algo que ninguém previu não abate pendência.

## ⭐ O critério de aceite, medido ANTES de escrever

| cadeia | gabarito | campos lidos | conferidos | faixas pendentes |
|---|---|---|---|---|
| ACADEMIA | 8 | 8, todos previstos | 1 | 4 de 4 |
| ESTACIONAMENTO | 8 | 8, todos previstos | 6 | 0 de 3 |

`(8−1)+4 = 11` · `(8−6)+0 = 2` · conferíveis `12` e `11`.

🔴 **A tela tem de continuar dizendo `PARA CONFERIR 13 de 23`, com `11 POR CONFERIR` na ACADEMIA e
`2` no ESTACIONAMENTO. O número não pode se mexer — o que muda é DE ONDE ele vem.** Se mexer, a
mudança quebrou algo. O ganho só aparece no primeiro IPTU, quando o gabarito prevê 11 campos e o que
o leitor não devolver vira pendência visível.

## ⭐ O typecheck pegou um problema antes de o Gustavo ver

- Primeira rodada do `tsc --noEmit`: **erro** — `'legal_gabaritos' is not assignable`. **Não era o
  código: era o clone estar 4 commits atrás**, com o `types.ts` de antes do L70.
- 🔴 **Recusei contornar com cast.** Mascarar o tipo é como se esconde um descasamento real.
- Depois do `pull` + rebase: **`tsc --noEmit` → código de saída 0.**
- ⭐ **É a primeira vez nesta sessão que um problema morreu antes de sair da minha mão** — sem gastar
  mensagem do Lovable e sem o Gustavo ter empurrado nada.

## 🔴 Dois limites do shell do computador, medidos

1. **Ele não apaga arquivos por padrão.** O `git rebase` precisa remover locks e temporários, e parou
   no meio com `Operation not permitted`, deixando um `.git/rebase-merge` travando o repositório.
   **Resolvido pedindo permissão de exclusão para a pasta** (o Gustavo aprovou), e depois
   `rebase --abort` + limpeza + rebase de novo.
   ⚠️ **Segundo tropeço no mesmo passo:** a rebase também precisa de identidade de git configurada;
   o `-c user.name/-c user.email` inline resolve **sem** escrever no `.git/config` dele — importante,
   porque os commits DELE devem sair com a identidade dele.
2. **Ele roda em `Linux aarch64`, e o `node_modules` é `darwin-arm64`.** Confirmado tentando os
   testes: `Cannot find module '@rolldown/binding-linux-arm64-gnu'`.

## ⭐ A divisão de trabalho que sai disso, provada e não suposta

| o que | quem | por quê |
|---|---|---|
| escrever o código | **eu**, no clone | |
| **`tsc --noEmit`** | **eu** | TypeScript é JS puro, atravessa a diferença de plataforma |
| **`bun run test`** (806 testes) | **o Gustavo** | esbuild/rolldown são binários nativos de macOS |
| `bun run build`, publicar | Lovable | |
| conferir (banco, diff, tela) | **eu** | como sempre |

## ⚠️ Dívidas e pendências

- ⏳ **Falta rodar os 806 testes e mesclar.** Comandos: `bun run test`, depois
  `git checkout main && git merge claude/gabarito-no-denominador && git push`.
- ⚠️ **O clone envelhece a cada commit do agente do Lovable.** A trava de comparar o HEAD do clone com
  o `commit_sha` do MCP **funcionou e disparou hoje** — foi ela que apontou os 4 commits de atraso.
- ⚠️ **`package-lock.json` é fóssil** (26/06, três meses defasado, nunca atualizado) e foi o que
  quebrou o `npm ci`. **Devia sair do repositório** — é armadilha para quem clonar.
- ⏳ **O prompt do leitor na Fly montar a partir do `legal_worker_gabarito`** — é o próximo elo real.
- ⏳ L68 (palavras do balão); IPTU de Taipas; divergência da RDP (dia 20 × 22/02/2026);
  as ~22 funções `SECURITY DEFINER` que escrevem e que eu não li.
