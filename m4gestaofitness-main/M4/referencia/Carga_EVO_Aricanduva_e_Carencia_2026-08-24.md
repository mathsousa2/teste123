---
tipo: referencia
area: evo
---

# Aricanduva importada, o filtro de filial e a carência

**24/08/2026.** Primeira importação de recebíveis de uma unidade que não é a Rio
das Pedras. Rodou julho/2026, depois de gravar `evo_branch_id = 14`.

## O resultado

```
1.337 vieram da API · 1.121 gravados
descartados: 173 sem status recebido · 173 cancelados · 45 de outra filial
Filiais encontradas: 14 (1.292) · 54 (10) · 84 (6) · 93 (6) · 58 (5)
                     109 (4) · 11 (2) · 33 (2) · 61 (2) · 29 (1)
Filial usada no filtro: 14 — vinda do cadastro da unidade
```

Gravado: **1.121 recebíveis, R$ 136.298,20** de bruto em julho. Todos com
`id_branch_member = 14`, nenhum de outra filial, nenhum nulo — como esperado, já
que o dump só guarda o que passou pelo filtro.

Comparação: a Rio das Pedras teve, no mesmo julho, 1.732 recebíveis e
R$ 223.762,97.

## A chave da Aricanduva enxerga dez filiais

Não três, dez: 14, 54, 84, 93, 58, 109, 11, 33, 61, 29. A sondagem dos últimos 30
dias tinha mostrado só três (14, 58, 29) porque lê **50 registros**, o teto de
página do EVO. Amostra pequena engana — a sondagem serve para identificar a
filial, não para medir.

**O filtro descartou 45 recebíveis**, 3,4% do mês. Não são os dois da amostra.

### O que decide a interpretação: a 54 com dez registros

`idBranchMember` é o **vínculo do aluno com a unidade**, não o lugar da venda
(registrado em `Planos_RDP_e_Varredura` §5). Então havia duas hipóteses para os 45:

1. A chave traz receita de outras unidades, e o filtro está certo em descartar.
2. São alunos vinculados a outras filiais pagando na Aricanduva — receita legítima
   da Aricanduva sendo jogada fora.

**A filial 54 aparece com dez registros.** No mesmo julho, a Rio das Pedras teve
1.732 recebíveis próprios. Se a chave estivesse trazendo a receita da RDP, viriam
milhares, não dez. A hipótese 1 não sobrevive a isso.

Ou seja: **provavelmente o filtro está descartando receita legítima.**
Proporcionalmente, 45 de 1.337 sobre R$ 136.298,20 dá algo perto de R$ 4,6 mil no
mês — estimativa, não medição.

### Por que não medi o valor exato

O caminho seria reimportar as **vendas** de julho, porque essa varredura não filtra
por filial. Mas o diálogo avisa que apagaria **1.311 linhas** do `evo_sales_dump`
da Aricanduva — e elas **não são todas de julho**:

| mês da venda | linhas |
|---|---|
| jul/2026 | 1.142 |
| jun/2026 | 124 |
| mai/2026 | 13 |
| 2022 a abr/2026 | 32 |

As 169 linhas de meses anteriores são **vendas antigas cujo recebimento caiu em
julho** — a coorte de parcelamento, que é justamente o dado que explica a receita
que se extingue. Não vale apagar 1.311 linhas, das quais 169 podem não voltar, para
precificar 45 recebíveis.

**Cancelado de propósito.** Antes de reimportar vendas é preciso saber se a
varredura busca por *data de venda* ou por *data de recebimento* — o dump atual tem
vendas de 2022, o que sugere que a varredura anterior foi por recebimento e apenas
guardou a data da venda. Se a nova for por data de venda, as 169 se perdem.

### Como fechar essa pergunta sem destruir nada

O que decide não é técnico, é do negócio: **aluno vinculado a outra unidade paga
alguma coisa na Aricanduva?** Diária, personal, produto, plano multi-unidade. Se
paga, o filtro por `idBranchMember` está errado por construção e precisa mudar —
não só na Aricanduva.

Entra na lista de perguntas ao gerente.

## Carência de royalties — CONFIRMADO para a Rio das Pedras

> **Gustavo, 24/08:** *"rio das pedras teve carência até junho apenas, desde a
> abertura até junho"* · *"junho o primeiro pagante"*

Portanto: **carência da abertura até maio/2026, inclusive. Junho/2026 é o primeiro
mês com royalty devido.** Bate com o medido — abril, maio e junho não têm pagamento
à franqueadora no extrato, e o royalty de junho foi pago em 01/07 por causa do erro
da franqueadora.

**Aricanduva e Taipas: o Gustavo vai confirmar.**

Consequência para o cadastro: o registro de Royalties e Fundo de Propaganda precisa
de **percentual + vigência + carência (início e fim)**, por unidade. Sem isso, a
auditoria de Despesa aponta todo mês de carência como royalty não pago.

## Estado do EVO depois desta rodada

| Unidade | `evo_branch_id` | Recebíveis importados |
|---|---|---|
| Rio das Pedras | 54 | julho/2026 — 1.732 |
| Aricanduva | 14 | julho/2026 — 1.121 |
| Taipas | 13 | nenhum ainda |

Falta Taipas, e faltam os meses anteriores das três. O extrato bancário já tem seis
meses; o EVO tem um.

