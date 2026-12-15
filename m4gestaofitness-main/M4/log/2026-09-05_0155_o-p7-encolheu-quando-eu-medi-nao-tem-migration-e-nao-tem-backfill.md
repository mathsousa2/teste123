---
data: 2026-09-05 01:55 UTC
titulo: O P7 encolheu quando eu medi — não tem migration e não tem backfill
estado: PROMPT L91 ESCRITO, não enviado
---

- **O Gustavo escolheu o P7.** Antes de escrever, li os seis arquivos que o prompt toca e medi o
  banco. **Duas coisas que o desenho de 04/09 previa deixaram de existir.**

## O que a medição derrubou do desenho

| o desenho dizia | medido em 05/09 |
|---|---|
| «P7 — migration + tela» | 🔴 **`extras.meta` é `jsonb`.** Chave nova em `jsonb` não pede DDL. O que muda é o `META_IPTU`, que é um `const` de TypeScript. **Nenhuma migration.** |
| «as 2 linhas de IPTU existentes precisam ser preenchidas» | 🔴 **Nenhum campo de IPTU está conferido em cadeia nenhuma** (`notificacao_numero = "01"` e `vencimento_primeira = 2026-02-22` na cadeia de RDP, os dois com `conferido_em` nulo). **Preencher seria pôr no Finance número que ninguém atestou.** O prompt manda explicitamente NÃO preencher. |

- **As duas linhas de `extras` com `kind='iptu'`, medidas:** ambas de `rdp` — ESTACIONAMENTO
  (`dueDay: 15`, total 15.580) e ACADEMIA (`dueDay: 20`, total 118.575,70). ⚠️ **A do
  ESTACIONAMENTO não tem cadeia no Legal**, então não há de onde tirar data nem NL para ela.

## As três decisões de desenho do prompt

1. ⭐ **A meia comparação SOBREVIVE.** Com `meta.dueDate` o confronto é de data inteira; **sem
   ela, continua o do dia, com a explicação**. Trocar a meia comparação por «não sei» perderia
   informação verdadeira — `dia 20 × dia 22` é divergência real e está na tela agora.
   A explicação ganha um «**ainda**»: deixou de ser limite do sistema e virou estado deste cadastro.
2. ⭐ **`dueDay` vira DERIVADO, não some.** `lancamentos.tsx` imprime «Vencimento: dia N» a partir
   dele. Com data preenchida, o dia sai dela (por fatia de texto — `new Date("2026-02-22")` é UTC e
   viraria dia 21 em fuso negativo) e o campo do dia fica **desligado** na tela. **Uma fonte só,
   com uma projeção calculada num lugar só** — não duas fontes.
3. ⭐ **`notificacao_numero` sai de `SEM_CONTRAPARTE`.** Ele é de **dinheiro**: no mesmo exercício
   a NL de número maior cancela e substitui a anterior, e o próprio documento da Aricanduva diz
   isso («RETIFICACAO-CANCELA E SUBSTITUI NR 01 /EXERC. 25»). A divergência não é só «não bate» —
   a explicação diz **de que lado está o papel vigente**, e isso é acionável.

## Os três testes que vão quebrar — e é para quebrarem

- `os oito de identidade do imóvel são sem contraparte` → **sete**.
- `no IPTU não fala de aluguel…` → o aviso passa a citar **quatro** campos e «os outros **7**».
- `cadastro sem o dado é «não sei»` → ganha o NL na varredura.

⭐ **O prompt nomeia os três com o que têm de virar, e manda parar e dizer se quebrar um quarto.**
São o arame de tropeço funcionando: eles quebram porque o comportamento mudou de propósito.

## A previsão que está no aceite

Sem ninguém preencher nada no Finance, a ficha de RDP passa a: aviso com **quatro** campos e «os
outros 7»; placar **continua «1 de 3 divergem»** (o NL vira `sem_valor` e não entra na conta);
`VENCIMENTO DA 1ª` **continua** dia 20 × dia 22; e `NÚMERO DA NOTIFICAÇÃO` **para de dizer «o
cadastro do Finance não guarda esse dado»** — a afirmação que este prompt torna falsa.

- **Base do aceite: 863 testes em 75 arquivos (depois do L90). Acrescenta 9, muda 3. Espera 872.**
  Variação sobre base medida, como a regra nova do §1 do `CLAUDE.md` manda.

## Pendências

- ⏳ **L91 escrito, não enviado.**
- ⏳ **Decisões do §8 do desenho que continuam abertas:** o `cadastro_imovel` (SQL) entra no
  cadastro do IPTU? `indice_reajuste` e `dia_vencimento` da locação têm casa no Finance?
- ⏳ **O aviso de limites em cadeia sem cadastro** — decisão do Gustavo.
- ⏳ **`dataPT` × `dataDoPapel`** (em `legal/contratos.tsx`) fazem a mesma coisa — dívida declarada
  dentro do L91.
- ⏳ **P3–P6** (a conciliação de dois lados). ⚠️ Medido hoje: `app_role` = admin, manager, viewer,
  socio_investidor — **`diretor` não existe** — e **55 policies testam `has_role`**.

