---
data: 2026-09-04 20:10 UTC
titulo: O CLAUDE.md commitado — e a cópia velha que eu quase gravei por cima da boa
estado: COMMITADO no clone (`fef4216a`, branch `claude/claude-md`) — falta merge e push do Gustavo
---

⚠️ **Correção ao log das 19:55**, que dizia «falta o Gustavo pôr no clone»: a ponte com o Mac
voltou e **eu mesmo escrevi e commitei**. E no caminho aconteceu a coisa mais importante deste
registro.

## 🔴 Erro meu, pego a tempo: eu ia apagar três regras boas

Escrevi a versão nova do `CLAUDE.md` a partir de `/home/claude/CLAUDE.md` — **a cópia do
contêiner**. Quando a ponte voltou e fui gravar no clone, medi antes:

| | |
|---|---|
| a cópia do contêiner que eu usei de base | **249 linhas** |
| o `CLAUDE.md` do repositório (branch `claude/claude-md`) | **275 linhas** |
| 🔴 o `CLAUDE.md` no `main` | **não existe** — o diff `main..branch` mostra o arquivo como NOVO |

**As 26 linhas a mais eram o §7 do commit `9ce4b510`**, e traziam três coisas que a minha versão
teria apagado:

1. ⭐ **o md5 das 14 funções SEM a `legal_worker_gabarito`** — «vale mais que o md5 dos 15 quando
   se está mexendo NA gabarito: ele responde *o que eu não ia tocar continua intacto?*, que é a
   pergunta que interessa»;
2. ⭐ **o gabarito em três eixos separados** (texto, faixa, tipos), «porque uma migration que mexe
   num costuma NÃO dever mexer nos outros, e num md5 só não se sabe qual moveu»;
3. 🔴 **o aviso de que impressão digital carregada por cima de uma mudança intencional vira
   armadilha** — com o incidente de 03/09 em que o arame disparou no próprio autor.

⭐⭐ **É literalmente a regra que eu tinha acabado de escrever no §1 da versão nova: «antes de
escrever prompt, leia o arquivo INTEIRO».** Eu li um arquivo inteiro — **o errado**. A regra saiu
do commit com a correção embutida: *«leia o arquivo inteiro DO REPOSITÓRIO, não uma cópia»*.

⚠️ **E a segunda armadilha, menor:** conferi se as três ideias sobreviveram com
`grep -c "armadilha para quem passa depois"` → **0**. Quase levantei alarme. **A frase cruza uma
quebra de linha.** Refiz com trechos que não quebram: as três estão lá. É o §1 de novo — *antes de
levantar alarme, meça*.

## O que ficou no arquivo

**413 linhas** (era 275). Base: a versão do branch. Por cima, os números de hoje e as regras do dia.

### Os números que estavam errados

| dizia | é (medido 04/09) |
|---|---|
| «75 arquivos, **814** testes» | **847** |
| «as **11** tabelas `legal_*`» | **12**, todas com RLS |
| funções `legal_worker_*` → `992c8ce9…` | **`75aeec1318acd98ceb997be9f4a19ead`** |
| as 14 sem a gabarito → `eab11d8a…` | **`facf5817dc1525f5109df7f1db9dae9d`** |
| gabarito texto → `12f6c5a3…` | **`a16087b5542d5aa2e1f61f0ae13c7262`** |
| policies `legal%` → 23 · `c3cfb442…` | ✅ **inalterado** |
| gabarito faixa e tipos | ✅ **inalterados** |

⭐ **E a separação em três eixos se provou sozinha:** a `0029` mexeu no **texto** de dois campos, e
`faixa` e `tipos` não se moveram. **Foi assim que o aceite provou o escopo.** Ficou escrito no
arquivo como exemplo.

### As regras novas — cada uma de um defeito de hoje

- **§1** leia o **diff inteiro**, não o relatório; leia o **arquivo inteiro do repositório** antes
  de escrever prompt; **número de aceite não arredonda**, e aceite com número errado é pior que
  aceite sem número.
- **§2.1** ninguém conhece campo por nome; **§2.2** todo campo do gabarito precisa de contraparte
  declarada, com o arame de tropeço.
- **§3.1** «não tem» não é «não sei»; e o corte no «neutro ganha» — vale para texto que **descreve
  estado**, não para o que **instrui** ou **descreve o que o sistema faz**.
- **§4.3** `update` de dado também vira migration; assinatura igual preserva a ACL.
- **§5** o `CLAUDE.md` não está no sandbox do Lovable **nem no `main`**; o `cd` do deploy da Fly.
- **§6** o navegador do agente fica `signed_out`; **medir por outro caminho não é a mesma
  medição**; a classe completa do `DialogContent`.
- **§6.1** contiguidade é do **documento**, não do flag — de 6/11 para 11/11.
- **§6.2** releitura refaz a extração, e o bloco `igual` é o que torna isso seguro.

## O estado do git, medido

```
main         63ff961b   (= origin/main, e SEM CLAUDE.md)
claude/claude-md  fef4216a   ← 3 commits à frente de main
```

⚠️ **`git pull`/`push` travam neste shell** (sem chave SSH), então **o merge e o push são do
Gustavo**, no Terminal dele:

```
cd ~/Downloads/m4-repo
git checkout main && git pull
git merge claude/claude-md
git push
```

⚠️ **Pedi e recebi permissão de exclusão na pasta do repositório** — o `git add` cria
`.git/index.lock` e o shell não conseguia removê-lo. Conferido depois: **nenhum lock ficou preso**
e a árvore está limpa.

## Pendências

- ⏳ **Merge e push do `claude/claude-md`.**
- ⏳ **Ver as telas do L86 e do L87** — nenhuma foi observada.
- ⏳ **O `p-0` dos quatro diálogos.**
- ⏳ **A contagem 843 × 844 do L86** — medir, não explicar.
- ⏳ **O «R$ 0,00/mês» da Aricanduva.**
- ⏳ **`c.campo === "aluguel_mensal"` cravado na tela** (linha ~883).
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **P3 a P7.** O **P7** precisa antes de uma decisão do Gustavo: **IPTU com parcelas desiguais
  ou desconto à vista cabe no formato de hoje?**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
