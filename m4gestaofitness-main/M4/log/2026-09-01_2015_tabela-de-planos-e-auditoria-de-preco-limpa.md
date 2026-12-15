---
data: 2026-09-01T20:15:00Z
titulo: A tabela de planos entrou e a auditoria de preço deu limpa em 1.681 itens — e a minha hipótese do preço promocional morreu na medição
estado: MEDIÇÃO EM PRODUÇÃO (58 aplicado, 99d78e04, não publicado)
---

#### O 58 conferido

Commit **`99d78e04e87721977b183e981efdeddb90036840`**, *"Adicionou dump de planos EVO"*, 20:04:44Z.
Cinco arquivos, todos declarados; migration **0014**; `evoScan.ts`, `evoCheckins.ts` e
`evoVendas.ts` **ausentes do diff**.

Três coisas que o agente fez certo sem eu precisar cobrar depois:

- ⭐ **`primeiro_visto_em` fica FORA do payload do upsert**, com comentário dizendo por quê:
  ausente, usa o default no insert e **não é reescrito no conflito**. É o coração do versionamento.
- **Colapsa por hash antes do upsert** — a lição do coletor de check-ins, que quebrou por não ter
  isso, foi aplicada sem eu pedir de novo.
- **As duas leituras de tabela passam pelo `lerTudoEvo` com `.order()`** — a lição do 55b.
- E achou sozinho um quinto ponto do diálogo que eu não tinha listado: a linha *"São cerca de 40
  páginas, uns 2 minutos"*, que seria mentira para um catálogo.

⚠️ **Um detalhe menor:** `p?.idMembership ?? p?.idMemberMembership` — esse segundo campo é outro
conceito (o contrato do aluno, não o plano) e não devia estar como alternativa. Inofensivo, porque
`idMembership` vem sempre. **Anotado, não vira prompt.**

#### A importação, e o aceite fechado

```
21 lidos nesta chamada · 21 versões novas · 21 planos no banco · 6 inativos · 2 páginas
```

⭐ **Os 6 inativos vieram** — foi por isso que o prompt proibiu mandar `active` na consulta. Um
plano aposentado em agosto ainda é o plano de uma venda de julho.

**Segunda rodada, na sequência: `0 versões novas`, 21 linhas, 21 versões distintas,
`primeiro_visto_em` inalterado.** O versionamento é idempotente.

#### ⭐⭐ A auditoria de preço praticado × preço de tabela foi feita — e deu LIMPA

Julho/2026 da Rio das Pedras, 1.681 itens com plano:

| | |
|---|---|
| Itens que acharam o plano no catálogo | **1.681 de 1.681** |
| `item_value` **igual** ao `valor` de tabela | **1.681** |
| `item_value` diferente | **0** |
| `item_value` **abaixo** da tabela | **0** |

> ⭐ **Nenhum preço de contrato divergiu do preço de tabela.** A suspeita de "preço editado no
> balcão" não se sustenta em julho na Rio das Pedras.

⚠️ **E aqui vai a ressalva que impede isso de virar uma frase grande demais:** não consigo, ainda,
descartar que o `item_value` seja **derivado** da tabela atual pela própria API — nesse caso o
casamento seria tautológico e não provaria nada. **O catálogo versionado é o que resolve:** quando
um preço mudar, ou a divergência aparece nas vendas antigas (era snapshot) ou não aparece (era
derivado). **Só o tempo responde, e agora temos como perguntar.**

#### ❌ A minha hipótese do preço promocional morreu

Eu tinha escrito, no próprio prompt 58, que `valuePromotionalPeriod` provavelmente explicaria os 32
itens que não fecham. **Não explica.**

Medido: `valor_periodo_promocional`, `meses_periodo_promocional`, `dias_periodo_promocional` e
`tipo_periodo_promocional` vêm **zero** nos 21 planos. **Nenhum dos 32 tem `sale_value` igual ao
promocional.** Os planos não têm período promocional configurado.

> ⭐ **Foi a segunda hipótese que eu derrubei sozinho nesta frente**, depois do "R$ 7.912 de
> desconto irregular" que virou estrutura de plano recorrente. **O padrão está ficando claro: toda
> vez que um número grande apareceu, ele encolheu quando eu fui procurar a explicação mundana.**

#### ⚠️ Os 32 continuam sem explicação, e agora dá para perguntar direito

| plano | tabela | próx. mês | primeira cobrança | início |
|---|---|---|---|---|
| PLUS RECORRENTE ANUAL | 159 | 159 | **5,17** | 20/07 |
| PLUS RECORRENTE ANUAL | 159 | 159 | **23,00** | 20/07 |
| PLUS RECORRENTE ANUAL | 159 | 159 | **27,00** | 10/07 |
| PLUS RECORRENTE ANUAL | 159 | 159 | **30,00** | 02/07 |
| PLUS RECORRENTE MENSAL | 179 | 179 | **26,66** | 27/07 |

**Parece pró-rata do primeiro mês — mas os números não fecham com contagem de dias.** Dois
contratos que começam **no mesmo dia (20/07)** tiveram primeira cobrança de **R$ 5,17 e R$ 23,00**.
E um que começa em **02/07** — quase o mês inteiro pela frente — pagou **R$ 30 de R$ 159**.

⚠️ **Não invento a regra.** Pode ser alinhamento de ciclo de cobrança, promoção lançada à mão,
carência, ou combinação. **É pergunta para quem conhece a regra comercial**, e agora ela é
específica: *por que estes 32 contratos tiveram primeira cobrança entre R$ 5 e R$ 30 num plano de
R$ 159?*

#### Fica aberto

- ⏳ Perguntar a regra dos 32 a quem conhece o comercial.
- ⏳ Publicar o 58.
- ⏳ ⚠️ `duracao` vem **0** em plano chamado "ANUAL" — campo do catálogo que não está preenchido de
  forma útil. Não atrapalha nada hoje; anotado.
- ⏳ `removed` nulo: venda cancelada segue invisível.
- ⏳ 38 vendas e 39 itens de lixo com `sale_date` de 01/09.
- ⏳ Os outros meses e as outras duas unidades; janela diária nos check-ins.
- ⏳ Apagar o `M4/Documento_Bruto_Cap5.md`.
