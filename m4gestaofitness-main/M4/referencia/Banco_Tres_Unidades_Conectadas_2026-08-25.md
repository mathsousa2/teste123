---
tipo: referencia
area: banco
---

# As três unidades no extrato — feito

**25/08/2026, 23h47.** Fecha o arco que começou em 21/08 com uma conta só.
Detalhe dos erros e das lições em `Banco_Taipas_Conectada_2026-08-25`.

## Estado

| Unidade | Entidade / CNPJ | Conta | Lançamentos | Período |
|---|---|---|---|---|
| Rio das Pedras | ACADEMIA RIO DAS PEDRAS · 58158083000121 | 0001 / 130349218 | **3.879** | dez/2025 → 24/08 |
| Taipas | ACADEMIA X 4 · 38287837000136 | 0001 / 000130348066 | **240** | jul/2026 → 24/08 |
| Aricanduva | ACADEMIA ARICANDUVA · 44669367000178 | 0001 / 000130348107 | **63** | 18/08 → 24/08 |

Última rodada, 02:46 UTC: `ari` 63 novas · `rdp` 0 novas / 73 repetidas ·
`tai` 0 novas / 40 repetidas. Três conexões, três certificados, três sessões
mTLS independentes, uma execução por conta.

## A conta da Aricanduva também se confirmou sozinha

O número veio do `conta_debito` do financiamento, como o da Taipas. O extrato
confirmou pelo conteúdo:

```
24/08  −R$ 49.862,81  PIX ENVIADO   · ACADEMIA RIO DAS PEDRA
24/08  −R$ 49.862,81  PIX AGENDADO  · ACADEMIA GAVIOES
24/08  +R$ 49.862,81  PIX RECEBIDO  · 58158083000121   (CNPJ da Rio das Pedras)
24/08  −R$ 12.995,10  PAGAMENTO DE BOLETO · GBS IMOVEIS LTDA
```

Dinheiro circulando entre as unidades e saindo para a franqueadora e para o
imobiliário — é a conta de movimento da Aricanduva, sem dúvida.

## A correção da observabilidade provou o valor na primeira hora

Às 02:44, antes dos segredos entrarem, o worker registrou **no banco**:

```
ari · erro · "sessao: falta SANTANDER_CLIENT_ID_ARI (nem no cofre, nem no ambiente)"
```

Essa linha não existiria na versão de mais cedo — os três 403 da Taipas falharam
só no log da Fly, sem deixar rastro. A correção entrou às 23h e serviu às 23h44.

## Certificados — o que cada unidade precisou

| Unidade | Autoridade | Node abre direto? | Vence |
|---|---|---|---|
| Rio das Pedras | AC SyngularID | sim | 21/11/2026 |
| **Taipas** | AC INTERCERT (SOLUTI) | **não — RC2-40, precisou reexportar** | 23/01/2027 |
| Aricanduva | AC SyngularID | sim | 07/08/2027 |

**A regra do PEM para o portal: folha primeiro.** O Santander registra o
**primeiro certificado do arquivo**; mandar com a raiz primeiro amarra a
aplicação à ICP-Brasil e o token volta **403 "Unauthorized hash"**.

Conferir sempre em **Aplicação → Acessar → Renovação**: tem de aparecer o nome da
academia e a validade da folha, nunca a raiz com 2029.

## Descobertas que fecham pendências antigas

- **Produção sai sem contrato novo por CNPJ.** A pergunta de 21/08 — *"um
  contrato ou três?"* — está respondida: **um só**. Taipas e Aricanduva passaram
  direto.
- **O `conta_debito` do financiamento é a conta de movimento da entidade.**
  Validado três vezes, e nas três o extrato confirmou pelo conteúdo.
- **Líquido zero no mês é normal**, não é bug: a conta varre tudo para o CONTAMAX
  diariamente. Julho da Taipas fechou em R$ 0,00 exatos, e a Rio das Pedras já
  tinha dado o mesmo sinal em 21/08.

## Falta

- **Carga histórica** de Taipas (tem julho e agosto) e Aricanduva (só 7 dias).
  Mês a mês, pelo botão da tela, com a unidade selecionada. Trava de 10 min por
  janela repetida.
- **A lista de pendentes não se atualiza quando a importação termina** — o
  contador da aba sim (recarrega a cada 60 s), a lista não. Falta invalidar
  `["banco-pendentes", ...]` no fim da importação. Contorno: recarregar.
- **A ligação com o DRE**: classificar na conciliação ainda não muda número
  nenhum, em nenhuma unidade. É a rodada da despesa fixa
  (`Conciliar_Despesa_Fixa_Decisoes_2026-08-24`).
- **Tela de conexão bancária** no Finance: só credenciais, ou também criar
  conexão e conta. Sem ela, unidade nova precisa de SQL na mão.
- **Senhas dos `.p12`**: a da Taipas foi trocada na reexportação. Rio das Pedras e
  Aricanduva continuam `[senha do .p12 redigida — era a inicial do banco]`, como vieram por WhatsApp.
- **Renomear** `santander_publica.pem`, `folha.pem` e `cadeia.pem` na Downloads —
  são da Rio das Pedras com nome genérico, e essa confusão quase custou outro erro.
- **Panificação Rosa** continua fora: sem CNPJ em "Minhas empresas", sem
  certificado, sem API. São 53,7% da dívida.

