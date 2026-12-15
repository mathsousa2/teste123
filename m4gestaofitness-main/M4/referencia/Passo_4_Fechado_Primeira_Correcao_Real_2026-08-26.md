---
tipo: referencia
area: legal
---

# Passo 4 fechado — a primeira correção de cadastro feita pelo leitor

26/08/2026, 14:24 e 14:32. Builds `66e861a` (17) + `0b5ef3a` (18), publicadas.

## O que aconteceu, em ordem

1. **Lote conferiu 7 campos** e deixou o `dia_vencimento` intocado, porque veio com confiança
   `media` — o contrato se contradiz nele (Quadro Resumo diz dia 12, cláusula 6.1 sugere 11).
   Nenhum `valor_texto` foi alterado: o que o leitor leu continua separado do que a pessoa
   confirmou.
2. **Correção da vigência aplicada.** O diálogo disse a verdade nos quatro pontos: de
   Out/2024 → Set/2029 para Nov/2024 → Out/2029, 61 meses recalculados a partir de Out/2024,
   **1 mês fechado** no intervalo (junho/2026), e a citação **uma vez só**.
3. **O DRE se mexeu.** Outubro/2024 foi de R$ 38.000 para **R$ 0,00**; Novembro/2024 passou a
   mostrar os R$ 38.000. O valor mudou de mês, não sumiu.
4. **Desfazer funcionou.** Cadastro voltou byte a byte para Out/2024 → Set/2029, e a linha
   continuou no histórico, apagada, com a data da reversão.
5. **Reaplicada, para valer.** Estado final: início **2024/10**, fim **2029/9**, duas linhas em
   `legal_correcoes` (uma desfeita, uma ativa).

**O que a correção NÃO tocou, e era o risco:** `monthly_value`, `meta`, `label`, `row_id`,
`kind`, `notes`. O `meta.steps` do ESTACIONAMENTO — as três faixas de escalonamento — nunca
correu perigo.

## O defeito que quase derrubou tudo, e era meu

A constraint `legal_justificativa_ok`, que eu escrevi às 13h, exigia que cada item da
justificativa tivesse a chave **`campo`**, no singular. O Item 6 do prompt_18 pediu
deduplicação da citação — porque no ACADEMIA o início e o prazo saem da mesma cláusula —, e
para fazer isso o formato virou **`campos`**, no plural.

Testado antes de publicar:

```
formato novo (campos)  → false   ← recusado pela constraint
formato antigo (campo) → true
```

Efeito prático: **toda correção falharia**, o rollback do Item 1 rodaria, e a tela diria "não
consegui registrar a correção" para sempre — com o motivo escondido numa regra que ninguém
lembraria de olhar.

Consertado sem nova build, ensinando o plural à função. Ela aceita as duas formas e continua
recusando lista vazia, trecho com menos de 12 caracteres, item sem campo e justificativa vazia.

**Lição:** a regra estava no banco (certo) e o formato mudou no código (certo), e os dois foram
escritos com três horas de diferença pela mesma pessoa sem se cruzarem. Toda vez que um pedido
mudar a **forma** de um dado que tem constraint, o teste é rodar a constraint contra a forma
nova antes de publicar — não depois.

## O que a revisão do 18 deixou anotado (não bloqueia)

- **Os testes não verificam em qual linha o código escreve.** O cliente falso registra tabela,
  verbo e payload, mas descarta os argumentos de `.eq()`, `.in()` e `.is()`. Concretamente: se
  alguém apagasse o `.eq("id", extra.id)` do UPDATE — atualizando **todo** o `extras` —, os
  nove testes continuariam verdes.
- **O alvo `aluguel` não tem teste nenhum**, nem em `aplicarCorrecao` nem em `reverterCorrecao`.
- **Não há caso feliz de `reverterCorrecao`** — prova-se que zero linhas aborta, não se prova
  que o cadastro volta.
- `type Cliente = { from: (t: string) => any }` pôs o cast do lado errado: o INSERT ficou
  tipado, mas as strings de `.select()` e o payload do UPDATE viraram `any`. E `vite build`
  não roda `tsc`.
- Sobrou o comentário `/** Grava o antes de volta no cadastro e carimba a linha como
  desfeita. */`, que descreve a ordem **anterior** à inversão do Item 3.

## O que ficou pendente do lado humano

- **`dia_vencimento`** — dia 12 ou dia 11. É leitura do contrato, não passo mecânico.
- **`notes: "confirmar mes"`** no cadastro. Não foi apagado de propósito: apagar por SQL direto
  não deixaria rastro nenhum, que é exatamente o oposto do que este passo inteiro construiu.
  Sai pela tela de Cadastros.
- **Certificado Santander do RDP vence em 21/11/2026** (86 dias). ARI até ago/2027, TAI até
  jan/2027. Renovar leva dias — agendar para meados de outubro.
- **Senha do `worker_banco`** — três lugares: `DATABASE_URL` nos dois apps e `PGPASSWORD` no
  leitor. Janela marcada, logo após uma rodada das 06:10.

## Próximo

Passo 5 — **cadeia de aditivos**. É onde mora a carência escalonada do ACADEMIA (12k, 30k, 34k
em mai/jun/jul de 2025) que a comparação campo a campo **não enxerga**: o aluguel "confere",
R$ 38.000 dos dois lados, e mesmo assim R$ 38.000 foram lançados a mais naqueles três meses.
Subiu de prioridade por isso.

