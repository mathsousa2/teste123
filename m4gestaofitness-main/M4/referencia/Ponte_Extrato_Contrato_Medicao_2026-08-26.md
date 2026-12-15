---
tipo: referencia
area: legal
---

# A ponte entre o extrato e o contrato — medido, não construído

26/08/2026. **Ideia parada por decisão do Gustavo**, para quando o M4 Legal for estruturado de
verdade. Este documento existe para a medição não se perder.

## O que fez a ideia aparecer

O Gustavo olhou uma linha do extrato da Conciliação:

```
15/07/2026 · PAGAMENTO DE BOLETO OUTROS BANCOS
             APIA INVESTIMENTOS E ADMI · Doc. 889717      −R$ 38.000,00
```

e perguntou: *esse nome consta no contrato de locação?*

Consta. O leitor extraiu da página 1, com confiança alta:

> **Locador:** *APIÁ INVESTIMENTOS E ADMINISTRAÇÕES LTDA., CNPJ nº 07.124.783/0001-64*

**Correção de uma afirmação minha:** eu tinha listado `locador` entre os cinco campos que "o
cadastro do Finance não tem onde guardar", como se fosse dado morto. O locador é a **chave que
faz o extrato encontrar o contrato**. Foi a pergunta do Gustavo que virou isso do avesso.

## A medição

Todo pagamento à APIA nos 12 meses de extrato que existem (01/09/2025 a 26/08/2026):

| pagamento | dia | forma | o dia 12 caiu em |
|---|---|---|---|
| 15/09/2025 seg | 15 | boleto | sex |
| 15/10/2025 qua | 15 | boleto | dom |
| **17/11/2025 seg** | 17 | boleto | qua |
| 19/12/2025 sex | 19 | **PIX** | sex |
| 15/01/2026 qui | 15 | boleto | seg |
| 18/02/2026 qua | 18 | **PIX** | qui |
| **16/03/2026 seg** | 16 | boleto | qui |
| 15/04/2026 qua | 15 | boleto | dom |
| 15/05/2026 sex | 15 | boleto | ter |
| 15/06/2026 seg | 15 | boleto | sex |
| 15/07/2026 qua | 15 | boleto | dom |
| **17/08/2026 seg** | 17 | boleto | qua |

**Doze meses, doze pagamentos, todos R$ 38.000,00.** Nenhum mês faltando, nenhum valor diferente.

Os três boletos que não caíram no dia 15 são **os três segundas-feiras**: 15/11/2025 foi sábado,
15/03/2026 domingo, 15/08/2026 sábado.

> **A regra real é: dia 15, ou o próximo dia útil.** Dez boletos em dez.

## Três leituras da mesma cláusula

| fonte | dia |
|---|---|
| Quadro Resumo do contrato (item 6) | **12** |
| Aditivo, pelos vencimentos que cita | **11** |
| O banco, 12 vezes seguidas | **15** |

O leitor já tinha marcado esse campo com confiança **média** por causa das duas primeiras. A
terceira só apareceu quando se olhou o extrato.

## A decisão de desenho (do Gustavo, com correção do gatilho)

**1. Quando o extrato não bate com o cadastro, não lança — sinaliza divergência.** O aluguel já
entra no DRE pelo cadastro; a conciliação **confirma** que o previsto aconteceu, não lança de
novo. Lançar dobraria.

**2. O alarme mensal mede contra o padrão observado, não contra a cláusula.** A proposta
original era *"dia de pagamento > dia do contrato → irregularidade"*. Com o contrato dizendo 12
e o banco pagando 15, isso dispararia **12 vezes em 12 meses** — cem por cento — e ensinaria a
ignorar o alarme. É o mesmo defeito do "· conferir" removido em 25/08.

Medido contra o padrão (dia 15 ou próximo dia útil), o alarme teria disparado **duas vezes**:
19/12/2025 e 18/02/2026. E as duas são exatamente **os dois pagamentos feitos por PIX** em vez
de boleto. Alarme que toca 2 vezes em 12 e as duas têm motivo é alarme que se olha.

**3. A comparação com a cláusula é um achado sobre o contrato, dito uma vez**, na ficha do M4
Legal — não um alerta mensal:

> *O contrato manda pagar dia 12. Nos últimos 12 meses pagou-se sempre dia 15 (ou próximo dia
> útil). Diferença sistemática de 3 dias.*

Vale saber — em tese cabe mora sobre 3 dias, 12 vezes por ano — e vale estar escrito antes de
uma renovação.

## O que isso protegeria, hoje, e não protege

O contrato prevê reajuste anual pelo IGPM/FGV desde 11/11/2024, e `lease_adjustments` está
**vazia** para este cadastro. Se um dia o boleto vier R$ 41.000, o cadastro continua dizendo
38.000, o DRE continua mostrando 38.000, e ninguém percebe. Com a ponte, o casamento quebra no
mês e a tela avisa.

## Limite dos dados

O extrato começa em **01/09/2025**. Ele **não** cobre maio, junho e julho de 2025 — os meses da
carência. Aquelas perguntas ao financeiro continuam necessárias; o banco não responde.

## Pedidos avulsos do Gustavo para a tela de Conciliação

- **A busca precisa achar por valor**, não só por histórico e complemento. Achar `38000` entre
  414 transações do mês resolve metade do problema antes de qualquer automação.
- **Filtros** para a tela de Conciliação.

