---
data: 2026-09-01T16:30:00Z
titulo: O gargalo da auditoria não é a franqueadora — são os 22 endpoints abertos que ninguém colhe
estado: MEDIÇÃO, nada construído
---

Pergunta do Gustavo, com as palavras dele:

> **"os 2 sao importantes mas nosso foco nao sao os endpoints para conseguirmos criar toda a auditoria?"**

**Ele está certo, e a minha lista estava errada.** Eu vinha propondo transferência interna →
TotalPass → tela de Agregadores. Nenhum desses três constrói auditoria nenhuma sozinho.

#### ⭐⭐ O achado: "endpoint" tem dois sentidos, e eu vinha medindo só um

A sonda de 01/09 mediu **permissão**: 24 de 34 caminhos respondem 200 na Rio das Pedras, 23 na
Aricanduva e 23 na Taipas. Eu reportei isso como se respondesse *"temos o dado?"*. **Não responde.**

Medido no banco de produção, tabela por tabela:

| Tabela | Linhas | Cobertura |
|---|---|---|
| `evo_deposit_dump` | **37.301** | 01/03/2026 → 31/08/2026, três unidades |
| `evo_sales_dump` | **3.182** | ⚠️ só `rdp` e `ari`, até 31/07/2026 |
| `banco_transacoes` | 11.669 | três contas |
| `banco_conciliacoes` | **0** | — |

**E não existe tabela nenhuma para:** check-ins de agregador · planos (`membership`) · alunos
(`members`) · despesas (`payables`) · funcionários (`employees`) · vouchers · notas fiscais.
Conferido na lista completa de 77 tabelas do schema `public`.

> ⭐ **De 24 portas abertas, entramos em 2.** O mapa de 403 mede quem nos deixa entrar; ele nunca
> mediu em quantas salas já entramos. São duas perguntas diferentes e eu estava dando a resposta
> da primeira para as duas.

#### ⭐ O degrau que ninguém escreveu na lista

A sequência combinada era: **corrigir o parâmetro** (feito, prompt 44, `f95f4c4e`) → **TotalPass**
→ **tela de Agregadores**. Entre "o endpoint responde" e "a tela mostra" falta um degrau que nunca
foi nomeado por ninguém, nem por ele nem por mim:

> **O coletor.** A tela de Agregadores não tem de onde ler. O endpoint devolveu **25.340**
> check-ins numa janela de 30 dias na amostra, com `idMember`, `product` e `aggregator` — e
> **nenhum deles é gravado em lugar nenhum.** A amostra é lida na hora e jogada fora.

#### O mapa: cada auditoria, o que ela precisa, e quem a trava

| Auditoria | Precisa de | Endpoint responde? | Dado em casa? | **Quem trava** |
|---|---|---|---|---|
| Repasse de agregador (Wellhub/TotalPass) | `aggregators/checkins/search` + relatório do portal + extrato | ✅ 200 nas 3 | ❌ nada | **nós** (coletor) — e o extrato de ARI/TAI |
| Recebível × extrato | `receivables` + `banco_transacoes` | ✅ | ⚠️ mar–ago | **nós** (jan/fev + transferência interna) |
| Venda × recebível | `/api/v2/sales` | ✅ | ❌ TAI zero, ago zero | **nós** |
| Desconto irregular + vendedor | `saleItens.discount/voucher` + `nameEmployeeSale` | ✅ (v2/sales) | ❌ o dump não tem essas colunas | **nós** |
| Preço praticado × tabela **na venda** | `saleItens.idMembership` + `/api/v3/membership` | ✅ os dois | ❌ | **nós** |
| Preço praticado × tabela **na carteira** | `/api/v3/membermembership` | ❌ 403 nas 3 | ❌ | ⭐ **franqueadora — o único** |
| Despesa | `/api/v1/payables` | ✅ RDP e ARI · ❌ TAI | ❌ | franqueadora (só TAI) |
| Nota fiscal | `/api/v2/invoices/get-invoices` | ❌ 403 nas 3 | ❌ | franqueadora (média) |

⭐ **De oito auditorias, uma está inteiramente travada pela franqueadora** (a carteira, via
`membermembership`) **e uma parcialmente** (despesa da Taipas). **As outras seis dependem só de
nós.** A mensagem para o TI continua valendo — mas ela destrava **uma** auditoria, não a auditoria.

#### 🔴 Dois buracos achados durante a medição, nenhum deles conhecido antes

**1. O `evo_sales_dump` está praticamente vazio, e a Taipas não existe nele.**

```
mes      rdp    ari    tai
2026-01     1      —      —
2026-02     3      2      —
2026-03     3      4      —
2026-04     2      4      —
2026-05    12     13      —
2026-06   124    124      —
2026-07  1719   1142      —
2026-08     —      —      —
```

A curva 1 · 3 · 3 · 2 · 12 · 124 · 1719 não é volume de venda: **é uma carga retroativa que
subiu e parou.** A Taipas tem **zero linhas** desde sempre, e **agosto inteiro está vazio nas
três**. ⚠️ Não sei ainda se o worker parou, se nunca rodou para a Taipas, ou se o filtro exclui a
unidade — **é diagnóstico a fazer, não conclusão.**

⚠️ **E é pior que parcial: é velho.** `id_branch_member` é **nulo nas 3.182 linhas**. O comentário
do próprio código diz que esse campo entrou no mapeamento em **20/08/2026** e que *"«Importar de
novo» o mês as preenche"*. **Logo: nenhuma linha do dump de vendas foi reimportada desde 20/08.**

**2. O `evo_deposit_dump` cai em julho nas três, e mais na Aricanduva.**

| mês | rdp | ari | tai | soma recebida |
|---|---|---|---|---|
| 2026-03 | 2.330 | 2.324 | 2.344 | R$ 663.139 |
| 2026-04 | 2.254 | 2.272 | 2.526 | R$ 664.334 |
| 2026-05 | 2.081 | 1.828 | 2.153 | R$ 616.528 |
| 2026-06 | 2.810 | 2.719 | 2.678 | R$ 725.565 |
| **2026-07** | **1.732** | **1.121** | **1.779** | R$ 549.856 |
| **2026-08** | **1.675** | **1.071** | **1.604** | R$ 529.144 |

Aricanduva cai **59%** de junho para julho; Rio das Pedras 38%; Taipas 34%.
⚠️ **Registro como pergunta, não como fato.** Pode ser queda real, pode ser carga incompleta.
**Não invento a causa** — é o mesmo formato do erro do "Wellhub não tem repasse em ARI e TAI",
onde a medição estava certa e a leitura errada.

E ainda: **janeiro e fevereiro de 2026 não existem no `evo_deposit_dump`** — a série começa em 01/03.

#### A ordem recomendada, e a razão de cada posição

1. ⭐ **Coletor de check-ins de agregador.** Endpoint já responde nas três. **Entrega o TotalPass
   de brinde** — o mesmo endpoint traz os dois agregadores no campo `aggregator`, sem raspar
   portal. ⚠️ A terceira perna (o extrato) só fecha 100% na Rio das Pedras enquanto a Wellhub da
   Aricanduva cair no Itaú e a da Taipas no Bradesco. **Duas pernas de três já pegam check-in
   registrado e não pago** — onde estavam os 9.560 não remunerados da RDP.
2. **Coletor de vendas de verdade** (`/api/v2/sales` com `saleItens`): abre desconto irregular,
   vendedor, venda × recebível e preço na venda — **quatro auditorias de uma vez.**
3. **Transferência interna** — não é auditoria nova, é limpeza da base de uma que já existe.
   R$ 1.293.733,55 em 109 lançamentos poluem qualquer conferência contra o extrato.
4. **Tela de Agregadores** — depois do coletor. Hoje seria uma tela bonita lendo de lugar nenhum.

#### ⚠️ Erro meu, e é de ordenação

Propus **transferência interna → TotalPass → tela**, defendendo cada item pelo mérito próprio.
**Nenhum dos três produz uma auditoria funcionando**, e o degrau que produz — o coletor — não
estava em lista nenhuma. Foi a pergunta dele que expôs isso.

> ⭐ **A lição: "o endpoint responde 200" e "o dado está em casa" são frases diferentes, e eu
> vinha usando a primeira para responder a segunda.** Toda vez que eu reportar cobertura de API,
> a medição de par é a contagem de linhas na tabela correspondente. Sem ela, o número de portas
> abertas é uma métrica que se sente como progresso e não é.

#### Fica aberto

- ⏳ 🔴 Diagnosticar o `evo_sales_dump`: Taipas zerada, agosto vazio nas três, `id_branch_member` nulo.
- ⏳ ⚠️ Conferir a queda de julho/agosto do `evo_deposit_dump` contra o extrato antes de chamá-la de queda real.
- ⏳ Janeiro e fevereiro de 2026 ausentes no `evo_deposit_dump`.
- ⏳ A mensagem para o TI da Gaviões — destrava a carteira e a despesa da Taipas.
- ⏳ A conta da Wellhub de ARI e TAI (Itaú e Bradesco).
- ⏳ ⚠️ A EVO diz que 10.400 recebíveis da Taipas caem no Bradesco enquanto sincronizamos o Santander dela.
- ⏳ Transferência interna: 109 lançamentos, R$ 1.293.733,55, campo `transferencia_interna` é código morto.
