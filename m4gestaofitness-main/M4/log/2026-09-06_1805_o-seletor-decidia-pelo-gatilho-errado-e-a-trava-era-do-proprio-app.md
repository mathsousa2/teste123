---
data: 2026-09-06 18:05 UTC
titulo: O seletor decidia pelo gatilho errado — e a trava era do próprio app
estado: COMMITADO na branch, DECISÃO DE TELA ABERTA, sem push
---

## O que é

**A primeira tarefa de verdade pelo caminho novo** («o Claude Code escreve, a Lovable publica»),
escolhida pequena de propósito: o objetivo do primeiro giro é **medir o CAMINHO**, não entregar
valor. Recado da outra conversa, textual: *«Commite cedo e sempre na sua branch — a pasta do
worktree morre com a sessão.»*

## O defeito, medido

`papelPadrao(indice, temContratoVivo, ficha)` em `src/lib/legal/upload.ts` decidia o papel sugerido
por **«a cadeia já existe»**. O que importa é **«a cadeia já tem o principal»**.

- Numa cadeia que existe **sem** o principal — alguém removeu a Notificação, ou ela nasceu só com um
  Boleto — o padrão sugeria o acompanhante **de novo**.
- ⭐ **O painel já sabia a resposta certa:** `cadeiaTemPrincipal` existe em
  `ImportarContratoPanel.tsx:95` e é usado em quatro outros lugares (326, 449, 450, 504). **Só não
  estava sendo passado para o `papelPadrao`.**

## ⭐ O custo era maior do que eu tinha descrito — e só apareceu na releitura

`ImportarContratoPanel.tsx:509`:

```ts
const liberado = enviaveis.length > 0 && !enviando && !conferindoCadeia && !conferindoArquivo
  && !!ficha && !fichaIncompleta
  && (!ficaraSemPrincipal || confirmouSemPrincipal);
```

🔴 **O aviso âmbar não é só aviso: ele DESABILITA o botão de enviar** até a pessoa marcar «Enviar
assim mesmo» (`confirmouSemPrincipal`). Ou seja: **o app sugeria um valor que trancava o próprio
botão**, e a pessoa tinha de destravar uma porta que ele mesmo fechou.

## A mudança commitada

```ts
export function papelPadrao(indice: number, jaTemPrincipal: boolean, ficha: FichaCategoria): PapelDoc {
  if (jaTemPrincipal) return papelSecundario(ficha);
  return indice === 0 ? ficha.papelPrincipal : papelSecundario(ficha);
}
```

Chamada única, `ImportarContratoPanel.tsx:213`, passa `cadeiaTemPrincipal`. **Um teste renomeado, um
acrescentado** — o caso que o gatilho antigo errava:

```ts
it("cadeia que existe SEM o principal volta a sugerir o principal", () => {
  expect([0, 1].map((i) => papelPadrao(i, false, PERFIL_FICHA.locacao))).toEqual(["contrato", "aditivo"]);
  expect([0, 1].map((i) => papelPadrao(i, false, PERFIL_FICHA.iptu))).toEqual(["notificacao", "boleto"]);
});
```

## Medido por mim

| | |
|---|---|
| `bun run test` | **75 arquivos · 884 testes · todos passando** (base medida: 883) |
| `tsc --noEmit` | exit **0** |
| `bun run build` | exit **0** |
| commits | `4ed82c3c` (o código) e `bee8eb58` (`CLAUDE.md`), sobre `097b5b28` |
| travas | varridas para `.git/_locks_para_apagar/` — **3**, nenhuma ativa |

⭐ **O aceite pediu a VARIAÇÃO sobre base medida** (883 → 884, `+1 it`), não um número absoluto de
outra régua. É a regra que saiu dos oito números errados da sessão anterior, e desta vez bateu.

## A decisão de tela — ABERTA, esperando o Gustavo

Pela regra nova da skill `design-m4`, **até três opções, com uma recomendação COM MOTIVO que não
seja gosto.** A mudança altera o que a pessoa faz depois de ler (o valor pré-selecionado de um
controle), então **não** é mudança mecânica isenta.

| | ganha | perde |
|---|---|---|
| **A — não mudar** | zero mudança; voltar custa `git revert 4ed82c3c` | o padrão aponta para o lado errado na cadeia incompleta, e a trava dispara sobre uma escolha do sistema |
| **B — o commitado** | o padrão aponta para o que falta; âmbar e trava só aparecem quando **a pessoa** decidiu enviar sem o principal | quem de fato sobe só um Boleto numa cadeia incompleta troca o seletor à mão — a correção manual muda de direção, para o caso menos frequente |
| **C — sugerir o principal e dizer por quê** (linha sob o seletor) | o padrão fica auditável sem abrir o código | 🔴 a própria skill proíbe: *«falha de leitura não pode chamar mais atenção que divergência de valor»* — explicar um padrão **certo** competiria com o âmbar que existe para o **errado**, num painel que já tem cabeçalho, classificação, crachá, área de soltar, lista, aviso e caixa de confirmação |

**Recomendação B.** Motivo: **o âmbar e a trava foram feitos para uma decisão da PESSOA, e hoje
disparam sobre uma decisão do SISTEMA.** Trava que acusa a própria sugestão do app é trava que
ensina a marcar «Enviar assim mesmo» sem ler — e aí ela deixa de proteger o caso para o qual foi
feita.

## ⚠️ Erro meu

🔴 **Descrevi o custo do defeito pela metade, e por descrever de memória.** Escrevi na primeira
versão das opções que *«a pessoa tinha de notar o aviso âmbar e trocar o seletor à mão»*. Só na
releitura de `liberado` (linha 509) apareceu que **o botão fica desabilitado** — o custo não é
atenção, é bloqueio. **Eu tinha lido o arquivo inteiro; o erro foi descrever sem reabrir.** ⭐ A
regra do §1 («leia o arquivo INTEIRO antes de escrever prompt») tem um corolário que faltava:
**ler uma vez não autoriza descrever depois de memória — a descrição também se mede.**

## Pendências

- ⏳ **A decisão A/B/C, e o `git push origin claude/m4-legal`.** `git push` não roda pela ponte — o
  remoto é SSH e não há `~/.ssh` lá.
- ⚠️ **A `main` andou durante a sessão:** `ef7bee0f` («design-m4: uma decisao para todas as telas,
  nao tres por tela»). Não conflita — a mudança toca uma tela só —, mas **a branch não a contém**.
- ⏳ Tudo o mais da fila: P3–P6, as 7 decisões do §8, data 22/02/2026 e NL 01 no cadastro do
  ACADEMIA, L93 publicado, as 4 perguntas ao suporte da Lovable, o corte do banco (adiado pelo
  Plano C), os ~40 ternários de plural do Finance e do Care, o acoplamento latente
  `c.campo === "aluguel_mensal"`.

