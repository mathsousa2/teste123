---
tipo: referencia
area: finance
---

# Taxas de maquininha — o que já se sabe antes de começar

**23/08/2026** · próximo grande assunto depois da tela de puxar extrato
**Corrigido em 24/08/2026** — a seção 2 afirmava que o cruzamento banco × EVO
resolvia a taxa. Foi medido e não resolve. Ver seção 2.

## 1. O achado que muda a pergunta

A linha **Taxas de cartão / maquininha** do DRE hoje **não é a taxa da GetNet**.

Medido nos 1.684 recebíveis de cartão da RDP (adquirente Getnet):

| Campo do EVO | O que é de fato |
|---|---|
| `fees` | **R$ 2,00 em todas as 1.684 linhas** — um único valor distinto |
| `amount − amount_paid` | **exatamente 2,0000%**, em toda bandeira e todo parcelamento |

| Bandeira | Parcelas | Transações | Bruto | Taxa efetiva |
|---|---|---|---|---|
| Mastercard | 1x | 974 | 125.130,56 | 2,0000% |
| Visa | 1x | 499 | 66.741,00 | 2,0000% |
| Mastercard | 12x | 91 | 10.081,91 | 2,0218% |
| Visa | 12x | 51 | 5.799,00 | 2,0000% |
| Elo | 1x | 52 | 7.265,50 | 2,0000% |
| Amex | 1x | 8 | 1.192,00 | 2,0000% |

MDR real não se comporta assim: débito, crédito à vista e parcelado têm taxas
diferentes, e Amex quase nunca iguala Visa. **2,0000% cravado em tudo é parâmetro
configurado no EVO.** Como `evoImportPreview` calcula `totalFees = Σ(amount −
amount_paid)`, o DRE recebe **2% do faturamento por construção**.

Cada 0,1% de diferença entre o real e esses 2% vale ~R$ 108/mês só na RDP.

*A conferir no EVO: onde esse 2% está configurado (conta bancária ou tipo de pagamento).*

## 2. O cruzamento banco × EVO — testado e DESCARTADO

**Esta seção afirmava o contrário até 24/08. A afirmação era minha e estava
errada.** Registro o que ela dizia, para quem já leu: *"crédito real da GetNet ÷
bruto vendido, por bandeira e data de liquidação = taxa efetiva real. Nenhuma
integração nova necessária."* **Não é verdade.**

O extrato do Santander realmente separa a GetNet em **sete fluxos** — bandeira e
produto:

| Complemento | Créditos | Total |
|---|---|---|
| GETNET-MASTER (crédito) | 33 | 181.842,68 |
| GETNET-VISA (crédito) | 33 | 96.844,88 |
| GETNET-ELO | 28 | 10.992,35 |
| GETNET-MAESTRO (débito) | 40 | 8.206,47 |
| GETNET-VISA ELECTR (débito) | 17 | 3.152,39 |
| GETNET-AMEX | 9 | 1.852,12 |
| GETNET-ELO DEBITO | 5 | 1.216,61 |

E o EVO tem `receiving_date`, `card_flag`, `installment_total` por recebível. A
conta parecia sair sozinha. Quando foi medida, desabou:

- **No mês fechado, Elo dá 12,7%** de taxa efetiva. Nenhum contrato de Elo é 12,7%.
- **Débito dá taxa negativa** — o banco creditando mais do que o EVO diz que foi
  vendido.
- Testando todos os deslocamentos de dia, o melhor (**D+1**) ainda deixa
  **desvio-padrão de 26 pontos percentuais** entre os dias. Um número com essa
  dispersão não é taxa, é ruído.

**Por que desaba.** O crédito de um dia não é a liquidação das vendas daquele dia.
Débito liquida em D+1, crédito à vista em D+30, parcelado se espalha por meses — e
o extrato traz tudo somado por bandeira, sem dizer de que venda veio. Dividir o
crédito de hoje pelo bruto de hoje compara coortes que não têm relação. Some a
isso o fato de que **só julho/2026 está completo no EVO**: sem os meses anteriores
não existe a venda que gerou o crédito de julho.

**Conclusão:** a taxa real da maquininha **não sai do que já está importado**. Sai
de duas coisas, nesta ordem: a **tabela de taxas do contrato GetNet** (seção 4,
item 2) e o **Extrato Eletrônico da GetNet** (seção 3), que traz o MDR em reais
por transação. O cruzamento banco × EVO continua servindo para outra pergunta —
*"o dinheiro da maquininha chegou na conta?"* —, que é conferência de valor total,
não de taxa.

## 3. O que a GetNet oferece

Não existe API REST pública para extrato de liquidação de maquininha — o portal
de desenvolvedores é de pagamento online. O canal é o **Extrato Eletrônico**:
TXT diário via EDI, em caixa postal, habilitado sob pedido.

Registro tipo 1: `Valor Bruto`, `Valor Líquido`, **`Valor da Taxa de Desconto`**
(MDR em R$), `Código do Produto` (bandeira), `Número da parcela`, `Quantidade de
parcelas`, `Data do Pagamento`. Tipo 2: `Valor Comissão da venda` por transação.
Tipo 3: ajustes e chargebacks.

**Não há campo com o percentual** nos registros de venda — só valor em reais.

Depois da queda da seção 2, **este é o caminho principal, não o alternativo.**

Fontes: [manual do Extrato Eletrônico](https://site.getnet.com.br/wp-content/uploads/2020/10/Manul-Extrato-Eletrionico.pdf) ·
[especificação técnica v10.0](https://wiki.adaptive.com.br/manuais-petros/manual_extrato_eletronico_v2.2023.pdf)

## 4. Decisões do Gustavo (23/08)

1. **Planos com valor, por unidade** — cada unidade tem os seus.
2. **Tabela de taxas do contrato GetNet** — por bandeira, débito/crédito, faixa de
   parcelamento. *Depois da seção 2, virou insumo obrigatório e não mais desejável.*
3. **Os dois são versionados por vigência**, como despesa fixa: alteração vale
   **daqui para frente** e **não altera a análise dos meses anteriores**. O
   relatório de um mês passado usa a taxa e o preço vigentes **naquele mês**. O
   app já tem o formato — `extras` com `start_*`/`end_*`, e degraus em `locacao`.
4. **A RDP nunca antecipa recebíveis.** Sem antecipação, líquido = bruto − MDR.
   *Isso continua valendo, mas não salva o cruzamento por dia: o problema não é
   antecipação, é o descasamento entre data da venda e data da liquidação.*
5. **Adquirente é variável, não constante** (23/08, tarde) — ver seção 9.

## 5. Não dá para atribuir recebível a plano — ainda

**Correção de uma afirmação minha:** o `description` do recebível **não** nomeia o
plano. Ele nomeia o meio de pagamento: "Cartão de Crédito 1/1", "Cartão de
Débito", "Transferência - Pix".

Conferido no `raw` completo do EVO: **43 campos, nenhum é plano ou contrato**. O
`idRevenueCenter`, que separaria mensalidade de produto, vem **nulo nos 1.732
registros**. Existem `idSale`, `idMemberPayer` e `idBranchMember`, mas não o plano.

**Consequência:** "taxa por plano" exige outro endpoint do EVO — a venda
(`idSale`) ou o contrato/matrícula do aluno. Não sai do que já é importado.

## 6. A dispersão de preço (julho/2026, RDP, só cartão de crédito mensal)

1.446 recebíveis "Cartão de Crédito 1/1", **19 valores distintos**:

| valor | pagantes | | valor | pagantes |
|---|---|---|---|---|
| 129,00 | 568 | | 64,50 | 19 |
| 139,00 | 305 | | 69,00 | 14 |
| 159,00 | 157 | | 49,00 | 11 |
| 179,00 | 54 | | 400,00 | 7 |
| 89,00 | 27 | | 109,00 · 149,00 | 4 cada |
| 99,00 | 24 | | 6 valores quebrados | 1 cada |
| 40,00 | 20 | | | |

Quatro preços concentram ~1.080 pagantes; ~120 estão espalhados em treze outros.
Praticamente confirma preço fora da tabela atual — falta saber por quê.

**Cuidados:** "pagantes" é quem paga, não quem treina (titular pode responder por
família — 1.446 cobranças para ~1.128 pagantes). Débito, PIX e boleto ficaram
fora dessa contagem.

## 7. O EVO só tem um mês inteiro no banco

| mês | recebíveis | bruto | mensalidade no cartão |
|---|---|---|---|
| junho/2026 | 113 | 10.125,93 | **0** |
| julho/2026 | 1.732 | 223.762,97 | 1.446 |

Junho é sobra de importação, não mês fechado. **Vai precisar de carga histórica do
EVO**, do mesmo jeito que se fez com o extrato do Santander — é o outro lado da
mesma conferência. Depois da queda da seção 2, a carga histórica ficou ainda mais
necessária: sem ela não existe a coorte de venda que gerou o crédito do mês.

## 8. Perguntas para o gerente (prontas para enviar)

1. Quais são os planos vigentes hoje e o preço de cada um, **por unidade**?
2. Quando reajusta um plano, o aluno antigo continua no preço antigo ou passa
   para o novo na renovação?
3. Em julho na RDP os preços que mais aparecem são 129, 139, 159 e 179, mas tem
   gente pagando 89, 99, 69, 64,50, 49 e 40. É plano antigo congelado, desconto
   de funcionário, indicação, convênio, ou outra coisa?
4. Sete pessoas pagam **400,00/mês**. O que é esse valor?
5. Existe **desconto negociado caso a caso**, fora de tabela? Quem autoriza e
   onde fica registrado?

As respostas de 3, 4 e 5 são as que decidem o desenho: se houver desconto caso a
caso, nenhuma tabela de planos bate com o cobrado, e o relatório terá de ler o
valor do **contrato de cada aluno**, não do plano.

## 9. Adquirente é variável — exigência do Gustavo (23/08)

> *"assim como banco pode ser variável, getnet também, porque a getnet é do
> santander. e também podemos ter um banco e uma maquininha de outro banco.
> então isso tem que ser alterável"*

Está certo, e o dado que já existe confirma que dá para fazer assim.

### O que JÁ é variável

| Onde | Campo | Valor hoje |
|---|---|---|
| `banco_conexoes` | `banco` (texto) | `Santander` |
| `banco_contas` | `unit_id` | uma conta por unidade |
| `evo_deposit_dump` | `card_acquirer` | `Getnet` em 1.684 recebíveis |
| `evo_deposit_dump` | `bank_account` / `bank_account_id` | `Santander` / `131` |
| `evo_deposit_dump` | `card_flag`, `payment_type`, `installment_total` | Mastercard/Visa/Elo/Amex × Credit/Debit card |

O EVO **já grava adquirente e conta bancária por recebível**. Máquina de outro
banco entra como outro `card_acquirer` e outro `bank_account_id`, sem mudança de
schema. Os `card_acquirer` nulos (161 linhas) são depósito, dinheiro e crédito de
venda — não são cartão.

### O que NÃO pode virar código

A ponte entre o extrato e o adquirente. Hoje `GETNET-MASTER` é **texto solto
dentro de `banco_transacoes.complemento`**. Escrever no código
`se complemento começa com "GETNET-"` quebra no dia em que entrar Cielo, Stone
ou Rede — e quebra em silêncio, porque as linhas simplesmente somem do relatório.

### O modelo que o relatório precisa (a construir)

Três cadastros, por unidade, versionados por vigência — mesmo formato de despesa
fixa, mudança vale daqui para frente:

1. **Adquirente** — nome, conta bancária que recebe, período de vigência.
2. **Padrões de identificação no extrato** — texto do `complemento` → adquirente
   + bandeira + débito/crédito. **Editável na tela**, não no código.
3. **Tabela de taxas do contrato** — bandeira × débito/crédito × faixa de
   parcelas → %. Versionada.

### Ressalva honesta

No **schema** o banco já é variável. O que é específico do Santander é o
**código do worker** — o cliente da API, com o certificado e o formato de
resposta dele. Segundo banco significa escrever outro cliente, não mexer em
tabela. Isso é trabalho, mas é trabalho isolado: nada do que já está no banco
precisa mudar.

### Onde isto NÃO entra

Não entra no `sql-conciliacao.sql`. Aquele arquivo é da fila do banco, está
testado e não menciona GetNet em lugar nenhum — o destino `evo` é genérico.
O modelo de adquirente entra na rodada do relatório de taxas, que continua
esperando os três insumos: planos por unidade, tabela do contrato e as respostas
do gerente.

