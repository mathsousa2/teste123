---
tipo: referencia
area: evo
---

# As filiais vieram da fonte — 13 é Taipas e 14 é Aricanduva, confirmado

**27/08/2026, 13h21.** Fecha uma pergunta aberta desde 24/08.

## O que estava em aberto

`evo_branch_id` da Aricanduva (14) e da Taipas (13) vinha de **amostragem**: ler os
últimos 30 dias de recebíveis e tomar o `idBranchMember` mais frequente. O método já
tinha se mostrado frágil — a sondagem da Aricanduva mostrou três filiais quando a chave
enxerga dez, porque a amostra lê 50 registros, o teto de página do EVO
(`Carga_EVO_Aricanduva_e_Carencia_2026-08-24.md`).

Eu tinha registrado que automatizar em cima desse palpite era construir sobre areia.

## O que o EVO respondeu

`GET /api/v1/configuration/group-branches` responde **200** e devolve:

```json
[{"groupId":4,"groupName":"Franqueadora","branches":[
  {"branchId":1,"branchName":"Paulista"},
  {"branchId":2,"branchName":"Tremembé"},
  {"branchId":3,"branchName":"Perdizes"},
  ...
  {"branchId":13,"branchName":"Taipas"},
  {"branchId":14,"branchName":"Aricanduva"},
  ...
]}]
```

**Os dois palpites estavam certos.** `13 = Taipas`, `14 = Aricanduva`, ditos pela fonte,
com nome. A Rio das Pedras (54) ficou fora da amostra porque o corpo cru é truncado em
1.200 caracteres e o corte cai na filial 29 — corrigido no prompt seguinte.

## O que a lista revela de passagem

A chave de **uma** unidade enxerga **a rede inteira** do grupo "Franqueadora" — pelo
menos 28 filiais na amostra truncada: Paulista, Tremembé, Perdizes, Vila Galvão,
Shopping Trimais, Lajeado, São Miguel, Vila Gustavo, Paulicéia sbc, Penha, Alto de
Santana, Taipas, Aricanduva, Fortaleza, Diadema, Mooca, Horto, Vila Madalena, Itaim
Paulista, Pirituba, Atibaia, Limão, Itaim Paulista 2, Aeroporto, Parapuã, Palmas,
TREINAMENTO, Saude.

Isso explica por que o filtro por `idBranchMember` importa tanto na importação de
recebíveis: sem ele, a varredura traria gente de qualquer unidade da rede. E é mais uma
razão para a pergunta ao gerente continuar de pé — **aluno vinculado a outra unidade
paga alguma coisa na Aricanduva?** — porque o filtro descartou 45 recebíveis de julho e
a evidência aponta que é receita legítima.

## O defeito da leitura: um nível de profundidade

O `filiaisDoCorpo` percorria o array de cima procurando `branchId`. Mas o array de cima é
de **grupos** — cada um com `groupId`, `groupName` e um array `branches`. Os nomes de
campo que ele aceitava já estavam certos; faltava descer um nível.

Por isso o painel dizia *"5 registros, mas não reconheci os campos"*: cinco grupos, zero
filiais lidas.

**A correção da rodada anterior funcionou como devia.** O aviso vermelho falso
desapareceu e deu lugar ao texto neutro, e foi o `<details>` "Ver o que o EVO respondeu"
que revelou o formato. Sem ele eu continuaria adivinhando nomes de campo.

Correção pedida em `prompt-lovable-evo-filiais-aninhadas.md` (Downloads): descer para
`branches`, mostrar o grupo junto da filial, e subir a amostra crua de 1.200 para 8.000
caracteres com marca de corte.

## Estado da sonda

Rio das Pedras: **21 de 34 caminhos respondem** (era 20 na primeira rodada — um dos dois
`500` de `receivables` respondeu desta vez, o que reforça que aqueles dois são
instabilidade e não bloqueio).

Aricanduva e Taipas ainda não medidas com a sonda nova.

