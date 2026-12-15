---
data: 2026-09-01T19:40:00Z
titulo: Agosto da RDP fechou com 25.809 check-ins — e a primeira importação de vendas provou que a janela de data está sendo ignorada
estado: MEDIÇÃO EM PRODUÇÃO; 57 escrito, nada aplicado
---

Rodadas pelo Chrome do Gustavo, na **pré-visualização** (o 55b e o 56 não estão publicados; a
pré-visualização bate no mesmo banco, então o dado é real).

#### ⭐ O 56 funcionou: agosto da Rio das Pedras fechou

```
2.211 nesta chamada · 25.809 no mês · o EVO diz 25.811 · 13 páginas · 13 requisições
Faltou linha: o EVO diz 25.811, temos no mês 25.809.
```

Três chamadas, sem quebra. Conferido no banco: **25.809 linhas, 25.809 hashes distintos, 6.090
alunos, uma filial (54), de 01/08 a 31/08.**

#### ⭐⭐ E o aviso de completude achou o que foi desenhado para achar

**Faltam 2 de 25.811.** E o número não é aleatório: **a segunda chamada descartou exatamente 2
duplicatas** (11.800 lidas, 11.798 gravadas).

> ⭐ **A aritmética fecha e explica o mecanismo:** o `Skip` avança pelo tamanho da página, que
> **conta as repetidas**. Cada registro que vem duas vezes empurra o ponteiro dois lugares e
> **pula um registro real**. Duplicar e pular são o mesmo defeito visto de dois lados.

Isso é o que o 56 avisou que não resolveria, medido: **0,008%**.

⚠️ **Dois check-ins em 25.811 são R$ 22,06 — irrelevante como dinheiro, e sério como ruído.** A
conferência de repasse existe para achar diferença entre o que a academia registrou e o que o
agregador pagou. **Se o nosso coletor tem oscilação própria de ±2, uma diferença de 2 não pode ser
distinguida de defeito nosso.** O piso de ruído do instrumento tem de ficar abaixo do que ele mede.

⏳ **A saída já está desenhada e não foi feita:** trocar a janela de mês por janela de dia — 31
varreduras de ~830 registros, ~5 páginas cada, cada uma com o seu próprio `total` para conferir.
Menos páginas, menos chance de embaralhar, e o erro fica localizado no dia.

#### 🔴 A importação de vendas: pedimos julho, veio hoje

```
38 vendas · 39 itens nesta chamada · 0 vendas no mês · 0 itens no mês · 2 páginas
```

⭐ **"38 gravadas" e "0 no mês" na mesma linha** — foi essa contradição que denunciou. As 38 vendas
têm `sale_date = 2026-09-01`. **Pedimos julho e a API devolveu o dia de hoje.**

**Conferido na fonte**, nos parâmetros de `GET /api/v2/sales` do Swagger:

```
idBranch · idMember · dateSaleStart · dateSaleEnd · removalDateStart · removalDateEnd ·
receivablesRegistrationDateStart · … · showReceivables · take · skip · onlyTotalPass · …
```

🔴 **É `dateSaleStart`/`dateSaleEnd`. Nós mandávamos `saleDateStart`/`saleDateEnd` — as palavras
invertidas.**

#### ⚠️ Erro meu, e é o mesmo de 31/08 repetido

Esses nomes nasceram no **prompt 44**, escritos por mim, e foram "conferidos" olhando se a amostra
voltava dado. **Voltou dado, então pareceu certo.** É exatamente o `startDate`/`endDate` do
endpoint de check-in outra vez — nome inexistente é ignorado em silêncio e a API devolve o padrão
dela.

> ⭐ **A lição, agora com a forma exata: para conferir um filtro, não olhe SE voltou — olhe se o
> que voltou está DENTRO do que você pediu.** Desta vez só apareceu porque o `sale_date` foi
> gravado e deu para comparar com o mês pedido. No prompt 44 não havia coluna para comparar.
> **Guardar o campo pelo qual você filtrou é o que torna o filtro auditável.**

⚠️ E o `amostraQuery` do `evoCatalogo.ts` carrega os mesmos nomes errados desde o 44.

#### O que a importação provou que FUNCIONA

- **`nameEmployeeSale` vem preenchido** — "CARLOS EDUARDO DANTAS DE MACEDO", **zero nulos nas 38**.
  A auditoria de desconto por vendedor tem de onde sair.
- **37 dos 39 itens têm `idMembership`** — o elo com a tabela de planos existe de verdade.
- **`saleValue` nunca nulo**; **nenhuma venda sem item**; **uma filial só (54)**.
- O envelope da resposta foi lido sem drama.

#### Três campos nulos, todos explicados na fonte

| Coluna | Nulos | Causa |
|---|---|---|
| `member_name` | 38 de 38 | o nome está em `member.firstName` + `member.lastName`, não na raiz |
| `receivable_ids` | 38 de 38 | o array `receivables` só vem com **`showReceivables=true`** |
| `total_value` | 38 de 38 | 🔴 **o campo não existe** no `VendasResumoApiViewModel` — tem de ser somado dos itens |

⭐ **E dois campos que ninguém tinha visto:** `removed` e `removalDate`. **Venda cancelada contada
como boa é o erro que a auditoria existe para achar** — e hoje não gravamos nenhum dos dois.

#### Fica aberto

- ⏳ **57** — os nomes certos, o `showReceivables`, os três mapeamentos e as duas colunas novas.
- ⏳ ⚠️ **38 linhas de lixo** em `evo_venda_dump` (e 39 itens), com `sale_date` de 01/09, vindas da
  janela ignorada. **A reimportação de julho não as apaga**, porque estão em setembro. Apagar é
  destrutivo: dizer antes quantas linhas e de qual tabela.
- ⏳ Publicar o 55b, o 56 e o 57 — a produção ainda está no 55.
- ⏳ Janela diária para os check-ins, se o ±2 incomodar.
- ⏳ Os check-ins de ARI e TAI, e os outros meses.
- ⏳ `/api/v3/membership`; apagar o `Documento_Bruto_Cap5.md`.
