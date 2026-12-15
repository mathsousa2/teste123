---
tipo: referencia
area: evo
---

# EVO — o que já está no banco, medido

**24/08/2026.** Levantamento feito antes de começar a carga histórica. Corrige
três afirmações que estavam registradas erradas e responde à pergunta que ficou
aberta sobre a filial.

## As duas tabelas têm papéis diferentes

| | `evo_deposit_dump` | `evo_sales_dump` |
|---|---|---|
| O que é | a **importação** | a **varredura** (diagnóstico) |
| Unidades | só `rdp` | `rdp` **e** `ari` |
| Linhas | 1.845 | 1.871 (rdp) + 1.311 (ari) |
| Status | só `received` | `received`, `Canceled`, `Expired` |
| Quando foi gravada | 03/07 a 21/08, contínua | **11/08, numa varredura só**, ~2 s |
| Tem `raw` | sim, 43 campos | não |
| `id_branch_member` | preenchido (54) em 1.732 de 1.845 | **nulo em 100%** |

Não são duplicatas: uma filtra recebidos e alimenta o DRE; a outra é uma foto
completa de um instante, e por isso é a única que enxerga cancelamento e
vencimento.

## Correção 1 — Aricanduva JÁ tem dados, e o dado é confiável

Vários documentos meus dizem que Aricanduva e Taipas "estão com `evo_branch_id`
nulo e a importação nunca rodou". O `evo_branch_id` continua nulo, mas **a
varredura de ARI rodou e trouxe 1.311 linhas**, R$ 165.081,23, em 11/08.

**Por que funcionou:** a URL da varredura **não tem parâmetro de filial**.

```ts
const url = `${EVO_BASE}/api/v1/receivables?${campo}Start=${start}&${campo}End=${end}&take=${take}&skip=${skip}`;
```

Quem separa as unidades é a **Secret Key**: as três compartilham o `dns`
(`gavioes`), mas cada uma tem um `secret_id` próprio no Vault, e o EVO autentica
com `Basic base64(dns:secretKey)`. A credencial já é escopada por filial.

**Prova medida:** entre as 1.871 linhas de `rdp` e as 1.311 de `ari` há **zero
`id_receivable` em comum**. Se as duas varreduras tivessem lido a mesma lista da
rede, a sobreposição seria ao menos parcial. Zero em 3.182 não acontece por acaso.

**Veredicto: o dado de `ari` é mesmo de Aricanduva.**

## O problema real — o filtro de filial da IMPORTAÇÃO roda num palpite

A varredura de vendas não filtra nada. A **importação de recebíveis** filtra:

```ts
const branchId = cred.evo_branch_id ?? DEFAULT_BRANCH_MAP[unitId] ?? null;
...
const branchOk = branchId == null ? true : it?.idBranchMember === branchId;
```

E o mapa é chumbado no código:

```ts
const DEFAULT_BRANCH_MAP: Record<string, number> = {
  rdp: 54, ari: 14, tai: 13,
  "rio-das-pedras": 54, aricanduva: 14, taipas: 13,
};
```

Os **14 e 13 são palpites**. Se estiverem errados, o filtro descarta **100% dos
registros em silêncio** — a importação "roda com sucesso" e grava zero linhas.
A própria tela admite: *"palpite do código; `evo_branch_id` não está cadastrado
para esta unidade, o filtro está rodando num palpite."*

Para `rdp` o filtro funciona: `evo_deposit_dump` tem 1.732 linhas com
`id_branch_member = 54`. Para `ari` e `tai`, ninguém sabe.

## E não dá para consertar pela tela — bug de chave

A tela usa um mapa **com chaves diferentes** das do banco:

```ts
// integracao-evo.tsx — só as formas longas
const EVO_BRANCH_MAP: Record<string, number> = {
  "rio-das-pedras": 54, "aricanduva": 14, "taipas": 13,
};
```

Os `unit_id` reais são `ari`, `tai`, `rdp`. O lookup falha, `branchId` vira `null`,
o Salvar manda `null`, e a RPC não grava. **Salvar a credencial de Aricanduva ou
Taipas pela tela nunca vai preencher o `evo_branch_id`.**

## A boa notícia: o id verdadeiro é descobrível hoje

O diagnóstico já calcula e mostra as filiais encontradas, **sobre os itens crus,
antes do filtro**:

```ts
function contarFiliais(items: any[]): EvoFilialContagem[] { ... }
```

Renderizado como *"Filiais encontradas: 54 (50)"*. Rodar o diagnóstico de
**recebíveis** para `ari` e para `tai` revela o `idBranchMember` real de cada uma.

**Isso não depende da franqueadora.** O `configuration/group-branches` que está no
pedido resolveria o mesmo problema de forma mais limpa, mas não é o caminho
crítico — dá para descobrir agora.

## Correção 2 — "cancelamento em julho: zero" está errado

`Planos_RDP_e_Varredura` §6, item 11, diz *"Cancelamento e estorno — Julho:
zero."* Aquele zero saiu de olhar `evo_deposit_dump`, que **por construção só
guarda `received`**. Na varredura completa:

| unidade | Canceled | Expired | total |
|---|---|---|---|
| `rdp` | 91 linhas · R$ 13.749,90 | 85 linhas · R$ 11.335,10 | **R$ 25.085,00** |
| `ari` | 190 linhas · R$ 25.369,25 | 66 linhas · R$ 8.821,20 | **R$ 34.190,45** |

**`Expired` é cobrança vencida e não paga — é inadimplência, já medida, já no
banco desde 11/08.** Hoje o `kpi_inadimplentes` do DRE é digitado à mão (junho:
110). Existe um número apurável ao lado dele e ninguém sabia.

## Correção 3 — o "1.871 de julho" nunca foi de julho

Uma nota de 20/08 registra *"evo_sales_dump RDP jul/26: 1.871 linhas"*. **1.871 é
o total da tabela.** Distribuição real por `receiving_date`:

| | rdp | ari |
|---|---|---|
| jul/2026 | 292 · R$ 32.835,40 | 355 · R$ 42.350,46 |
| ago/2026 | 1.480 · R$ 196.205,92 | 874 · R$ 111.435,57 |
| set/26 a jul/27 | 11 linhas, R$ 129,00 cada | — |
| sem data de recebimento | 88 · R$ 13.464,10 | 82 · R$ 11.295,20 |

- A varredura devolve **recebíveis futuros** — parcelas agendadas até julho de
  2027. Somar por `receiving_date` sem cortar no presente inventa receita.
- As linhas **sem data de recebimento** são cobranças ainda não pagas: 170 linhas,
  R$ 24.759,30 nas duas unidades.

## Terceiro defeito: uma coluna que nunca preenche

`evo_sales_dump.id_branch_member` está **nulo em 100% das linhas**, nas duas
unidades. O mapeamento existe no código mas o campo não chega — enquanto em
`evo_deposit_dump` ele vem preenchido. Ou a varredura de vendas usa um endpoint
que não devolve o campo, ou o mapeamento está errado. Enquanto for nulo, o dump de
vendas não carrega nenhuma evidência interna de filial.

## O histórico é mais fundo do que o extrato

Data da **venda** por trás dos recebíveis varridos:

| | venda mais antiga |
|---|---|
| `ari`, recebidos | **07/08/2022** |
| `rdp`, recebidos | 13/07/2025 |

O `receivables` é indexado por vencimento/recebimento, mas a venda por trás pode
ser de anos antes. Confirma o modelo: campanha e preço versionam pela **data da
venda**, e a coorte que gera o crédito de um mês pode ter sido vendida muito antes.

## Estado, Rio das Pedras

| mês | extrato Santander | EVO (`deposit_dump`) |
|---|---|---|
| mar/2026 | carregado | — |
| abr/2026 | 467 linhas | — |
| mai/2026 | 425 linhas | — |
| jun/2026 | 484 linhas | 113 linhas (sobra) |
| jul/2026 | 414 linhas | **1.732 linhas** |
| ago/2026 | 146 linhas | — |

Só **julho** tem os dois lados. É por isso que a conferência de cartão não roda.

## Ordem de trabalho que isto define

1. **Consertar o bug de chave** do `EVO_BRANCH_MAP` da tela, senão o
   `evo_branch_id` de ARI e TAI não tem como ser salvo.
2. **Rodar o diagnóstico de recebíveis** para `ari` e `tai` e ler "Filiais
   encontradas" — descobre o id real de cada uma.
3. **Salvar os ids** e só então rodar a importação para as outras unidades.
4. **Carga histórica** de mar a jun/2026, alimentando **as duas tabelas**:
   `deposit_dump` para o DRE, `sales_dump` para a auditoria de cancelamento e
   inadimplência.

Sem os passos 1 a 3, a importação de ARI e TAI pode rodar, dizer que deu certo e
gravar zero.

