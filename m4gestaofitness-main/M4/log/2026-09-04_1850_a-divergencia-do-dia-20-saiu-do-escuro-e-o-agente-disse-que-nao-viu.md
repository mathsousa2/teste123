---
data: 2026-09-04 18:50 UTC
titulo: A divergência do dia 20 saiu do escuro, e o agente disse que não viu a tela em vez de inventar
estado: EM PREVIEW — L83 e L84 construídos e conferidos; não publicados
---

## O resultado

- **L83 + L84 no preview.** `Test Files 75 passed (75)` · **`Tests 835 passed (835)`**, build
  exit 0. **Nada no banco mudou:** 15 funções (`75aeec1318acd98ceb997be9f4a19ead`), **0**
  alcançáveis por `anon`, 23 policies, migrations em **31**, 4 cadeias, 38 campos.

- 🔴 **A divergência que estava escondida atrás de uma frase falsa apareceu.** Rodando
  `compararCampo` contra os dados **reais de produção** da cadeia
  `9a64bd84-4223-4413-94db-bb6288e90047`:

```
exercicio            {"tipo":"confere","noCadastro":"2026"}
total_a_pagar        {"tipo":"confere","noCadastro":"R$ 118.575,70"}
vencimento_primeira  {"tipo":"diverge","noCadastro":"dia 20","noContrato":"dia 22",
                      "explicacao":"o cadastro guarda só o dia do vencimento; a
                       Notificação dá a data inteira. A comparação é do dia."}
```

- **A locação não se mexeu:** `{confere:2, diverge:1, comparaveis:3}` — idêntico. (O
  `diverge: 1` é o `inicio_vigencia`, Dez/2024 no cadastro contra Nov/2024 no contrato, e é
  anterior a hoje.)

## ⭐⭐ A lição do teste que quebrou

O L83 derrubou `comparacao.test.ts:76`, «os cinco campos sem contraparte». **O agente parou e
não alterou o teste**, como o prompt mandava, e perguntou.

- **O `it` tinha duas afirmações e só uma quebrou.** O `for` interno — todo membro do conjunto
  devolve `sem_contraparte` — continuou passando com os treze. Quem caiu foi o `toEqual` da
  lista congelada de cinco nomes.
- ⭐⭐ **E aqui está o que vale guardar: esse teste NÃO teria pegado o buraco do IPTU.** Quando
  a categoria entrou, `SEM_CONTRAPARTE` **não mudou** — e era esse o defeito. **O teste ficou
  verde enquanto onze campos caíam no fim de `compararCampo` e a tela afirmava uma ausência
  falsa sobre três deles.**
- ⭐ **Ele congelava o CONJUNTO; o que precisava estar congelada era a COBERTURA.** Os dois
  testes respondem perguntas diferentes e **os dois são necessários**:

| teste | pergunta | dispara quando |
|---|---|---|
| a lista congelada (13 nomes) | *o conjunto é exatamente este?* | alguém mexe nele em silêncio |
| o arame de tropeço (19 campos) | *todo campo do gabarito tem casa?* | categoria nova chega e ninguém a ensina |

- **Por isso o L84 ATUALIZOU a lista para os 13 em vez de afrouxar o `toEqual`.** Congelar
  continua valendo; ganhou comentário dizendo por que é rígido de propósito.
- ⭐ **E ganhou um invariante que nenhum dos dois cobria:** um campo não pode estar nos DOIS
  conjuntos. Se estivesse, `compararCampo` cairia no `SEM_CONTRAPARTE` na primeira linha e a
  comparação escrita para ele nunca rodaria — **o mesmo sintoma, por outra porta.**

## ⭐ O agente disse «não vi» em vez de descrever

O aceite do L84 pedia duas conferências de tela. **O ambiente de navegação do Lovable estava
`signed_out`**, e as rotas sob `/legal` redirecionam para login.

> *«NÃO consegui abrir as telas. […] Então não descrevo tela.»*

- ⭐ **Em vez de inventar, ele mediu por outro caminho**: leu os dados reais das duas cadeias no
  banco e **rodou a `compararCampo` de verdade** sobre eles, num script.
- ⭐ **É exatamente a disciplina do §1 e do §3 do CLAUDE.md, vinda do outro lado:** «não sei» ≠
  «não há», e relatório não é medição. **Vale registrar como precedente do que se espera de um
  aceite.**
- ⏳ **A conferência de olho continua pendente** — quem tem sessão é o Gustavo.

## ⚠️ Um quarto ponto tocado, e ele avisou

No L83 o prompt previa **dois** pontos em `contratos.functions.ts`. Foram **três**: o tipo
`FichaDaCadeia["cadastro"]` (linhas 689-692) precisou dos três campos, senão o TypeScript
recusa o objeto novo. **O agente reportou por conta própria.** Mesmo arquivo, nenhuma lógica —
mas é o tipo de coisa que só aparece se alguém disser.

## O que o L83 deixou declarado como dívida

- ⏳ **`notificacao_numero` fora da comparação.** É de dinheiro — dentro de um exercício o NL
  maior cancela o anterior —, mas **o cadastro do Finance não tem onde guardá-lo**. P7.
- ⏳ **`vencimento_primeira` é MEIA comparação.** O cadastro guarda `dueDay`, só o dia. A
  `explicacao` diz isso na tela. Guardar a data inteira é P7.
- ⏳ **`aluguel_mensal` compara com `===` direto**, enquanto `total_a_pagar` passou a comparar
  em centavos. Dívida declarada no comentário, **não consertada de propósito** — mudar o
  comportamento da locação não era escopo do L83.
- ⏳ **`somaValoresMensais` devolve `0` quando nada contribuiu**, e a árvore imprime
  «R$ 0,00/mês». A Aricanduva tem uma cadeia sem cadastro. Não confirmado em tela.

## Pendências

- ⏳ **Conferir as duas fichas de olho** — a do IPTU da RDP (esperando o `diverge` do dia 20) e
  a da locação (esperando placar igual).
- ⏳ **Publicar o L83 e o L84.**
- ⏳ **P2:** documento em cadeia existente. `DestinoDaCadeia` ganharia `contratoId`.
- ⏳ **P3 a P7.** O P7 ficou concreto: **a data (não o dia) e o NL** são os dois campos que
  faltam no cadastro para a conciliação do IPTU fechar.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`); o §7 ainda traz as impressões de 03/09.
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
