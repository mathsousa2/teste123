---
tipo: referencia
area: legal
---

# Gabarito da FRANQUIA — proposta para corrigir

**01/09/2026.** O par do `Gabarito_ACADEMIA_8_Campos_2026-08-26.md`, para a segunda categoria
decidida na S301. **Isto é uma proposta, não um gabarito.** Ela vira gabarito quando o Gustavo
cortar o que não serve e o contrato da Gaviões responder o resto.

---

## 0. A diferença honesta entre este documento e o da ACADEMIA

O gabarito da ACADEMIA foi feito **do texto real** — 23 páginas de OCR, cada valor com a citação
literal de onde saiu. Este **não pode ser**, e é importante dizer por quê:

```
2 contratos no acervo — ESTACIONAMENTO e ACADEMIA, ambos locação, ambos Rio das Pedras.
Nenhum contrato de franquia subiu ainda.
```

Então aqui eu não estou aferindo nada: estou propondo **o que o leitor deve procurar**. Cada
linha abaixo é hipótese até o documento chegar. Onde eu chutei, está escrito que chutei.

---

## 1. O que eu medi antes de propor

A franquia **já existe no Finance**, em dois lugares diferentes — e isso muda a proposta:

| linha | onde mora | valor | quando | unidade |
|---|---|---|---|---|
| `royalties` | `monthly_entries` (valor mensal digitado) | **R$ 23.825,71** · **R$ 23.000,00** | mai/2026 · jun/2026 | só `rdp` |
| `fpp` "Fundo de Propaganda (FPP)" | `extras` (fixa) + `monthly_entries` | **R$ 2.000,00/mês** | mai e jun/2026 | só `rdp` |

E o aluguel, para comparação, mora em `extras` com `kind = 'locacao'`: ACADEMIA R$ 38.000
(11/2024→10/2029) e ESTACIONAMENTO R$ 12.000 (02/2026→01/2036). **É contra `extras` que a
primeira conciliação do Legal já compara.**

### A conta que não fecha redondo

Mai/2026 é o **único** mês com o DRE preenchido de verdade (34 linhas). Nele:

```
receita  = vendas 200.850,19 + gympass 129.867,22 + totalpass 128.648,76 = 459.366,17
royalties lançado                                                        =  23.825,71
                                                                     →  5,187 %
5 % de 459.366,17                                                        =  22.968,31
                                                            diferença    =     857,40
```

**5,187% não é número de contrato.** Três explicações possíveis, e todas são resolvidas pelo
contrato — nenhuma pela minha aritmética:

1. **A base tem mais coisa** do que essas três linhas de receita.
2. **A base é o mês anterior** (prática comum: royalty de maio sobre o faturamento de abril).
   ⚠️ **Não dá para testar** — abril não tem DRE preenchido.
3. O valor de mai/2026 foi digitado, não calculado.

⚠️ E jun/2026 é **R$ 23.000,00 redondo**, num mês sem nenhuma linha de receita preenchida. Um
percentual não costuma dar redondo. Parece estimativa, não cálculo — mas é pergunta, não achado.

⚠️ **Ausência aqui não é fato.** As outras unidades e os outros meses não têm royalties porque o
DRE manual delas não está preenchido — não porque não se paga. Não repito o erro da S306.

---

## 2. ⭐ A diferença estrutural: aluguel é número, royalty é fórmula

O aluguel está no contrato como **R$ 38.000,00** — o leitor acha, cita, e a conciliação compara
com os R$ 38.000 do `extras`. Número contra número.

**Royalty não está no contrato.** O que está é *"5% do faturamento bruto"*. O R$ 23.000,00 **não
existe em documento nenhum** — ele nasce de multiplicar uma cláusula por um mês de receita.

> **Consequência dura, e é a regra 3 (visible-only) aplicada:** o campo `royalties_valor_mensal`
> **não pode existir.** Se ele existir, o leitor vai preenchê-lo — com citação e cara de legítimo —
> e vai estar inventando. O leitor lê o **percentual** e a **base**; quem multiplica é código.

E a conciliação muda de forma junto:

| | primeira conciliação (locação) | segunda conciliação (franquia) |
|---|---|---|
| compara | um número com um número | **uma fórmula com um número** |
| precisa de | o contrato e o `extras` | o contrato, o `monthly_entries` **e a receita do mês** |

⭐ **Isso cria uma dependência nova: o Legal passa a ler receita do Finance para dizer o que
esperava.** Hoje ele não lê. É decisão a tomar de olho aberto, não um detalhe de implementação.

---

## 3. Os campos propostos

Separados pelo que decide o corte: **os que a conciliação precisa** (sem eles a segunda
conciliação não existe) e **os que são ficha do contrato** (úteis, mas não alimentam o Finance).

### 3.1 Os 7 que a conciliação precisa

| # | campo | o que o leitor procura | bate com |
|---|---|---|---|
| 1 | `royalties_percentual` | o número: *"5% (cinco por cento)"* | `royalties` |
| 2 | ⭐ `royalties_base` | **o texto literal que define a base** — "faturamento bruto", e o que a cláusula inclui e exclui | decide o item 4 |
| 3 | `royalties_minimo` | piso em R$, se houver ("5% ou R$ X, o que for maior") | `royalties` |
| 4 | `publicidade_percentual` | % do fundo de propaganda, **se for percentual** | `fpp` |
| 5 | `publicidade_valor` | valor fixo do fundo, **se for fixo** (o Finance tem R$ 2.000) | `fpp` |
| 6 | `dia_vencimento` | *mesma chave da locação* | — |
| 7 | `inicio_vigencia` + `prazo_meses` | *mesmas chaves da locação* — dizem se o contrato está vigente no mês conciliado | — |

⚠️ **4 e 5 são excludentes** e eu não sei qual é. O leitor devolve o que achar e marca o outro
como `nao_encontrado`. **Não invente um default.**

### 3.2 Os 6 de ficha — corte à vontade

| campo | o que é | por que eu propus |
|---|---|---|
| `franqueadora` | razão social + CNPJ de quem recebe | é o `locador` da franquia — quem aparece no extrato |
| `franqueado` | razão social + CNPJ da unidade | amarra com `entidades_juridicas` |
| `taxa_franquia_inicial` | taxa de adesão, paga uma vez | entra em investimento/amortização, não no DRE mensal |
| `territorio_exclusividade` | raio ou bairro protegido | única cláusula que restringe abrir unidade nova |
| `renovacao` | automática ou não, e o prazo de aviso | um aviso perdido renova por mais N anos |
| `indice_reajuste` | *mesma chave da locação* | ⚠️ reajusta o **mínimo** e o **valor fixo** — percentual não se reajusta |

**Meu palpite de corte, se você quiser cortar:** `territorio_exclusividade` e `renovacao` são os
que eu manteria; `marca` eu nem propus, porque hoje é uma rede só e campo que nunca varia é
enfeite.

---

## 4. ⭐ A pergunta que vale mais que todas as outras: qual é a base

Na Rio das Pedras, **os agregadores são 51,3% da receita** (S310). Então:

| se a base for | 5% em mai/2026 |
|---|---|
| receita total (vendas + Wellhub + TotalPass) = 459.366,17 | **R$ 22.968,31** |
| só vendas próprias = 200.850,19 | **R$ 10.042,51** |

**Menos da metade.** O R$ 23.825,71 lançado só é compatível com a base cheia — mas isso é a minha
aritmética olhando o que foi digitado, **não é o contrato falando**. Se a cláusula excluir
agregador e alguém tiver lançado sobre o total, a academia está pagando o dobro há meses; se
incluir, está certo. **É a mesma cláusula que responde os dois casos, e ela tem de vir com citação.**

Por isso `royalties_base` é o campo mais importante deste gabarito, e por isso ele guarda o
**trecho literal**, não uma interpretação — é a cláusula inteira que decide, não uma palavra.

---

## 5. As travas de citação

Valem as três regras do leitor (D4), sem exceção nova:

1. **Todo campo carrega citação** — documento, página e trecho literal.
2. **Sem citação, não grava.** O `legal_conferir_campo` já recusa valor digitado sem `trecho`,
   e isso vale igual para franquia.
3. **`nao_encontrado = true` é resposta legítima** e não precisa de trecho — é assim que o leitor
   diz "não está aqui" em vez de inventar. Os candidatos naturais: `royalties_minimo`,
   `taxa_franquia_inicial`, e um dos dois de publicidade.

⭐ **E a trava nova, que é de desenho e não de código:** `royalties_valor_mensal` **não entra no
gabarito**. Nem como campo opcional. §2 explica.

---

## 6. Junto, e barato: a trava no `perfil`

Hoje `legal_contratos.perfil` é texto livre, como o `status`. Com duas categorias reais e o dado
existente já limpo (um único valor, `locacao`), vira `check (perfil in ('locacao','franquia'))`.

⚠️ **Isso é uma migration e um prompt separado** — não misturo com o gabarito. Está aqui só para
não se perder.

---

## 7. O que eu preciso de você

1. **Corte a lista.** Quais dos 6 de ficha ficam, e se falta algum que só você sabe que existe.
2. **A base dos royalties** — a cláusula inclui Wellhub e TotalPass? (Ou: sobe o contrato e o
   leitor responde, que é melhor.)
3. **O fundo de propaganda é fixo ou percentual?** O Finance tem R$ 2.000 fixos lançados.
4. **O royalty é sobre o mês corrente ou sobre o mês anterior?**
5. **As três unidades têm contrato de franquia assinado**, um por unidade, como você disse na
   S301 — ou a Aricanduva e a Taipas ainda estão fora?

**O caminho mais curto para 2, 3 e 4:** subir um contrato de franquia da Gaviões. Aí eu paro de
propor e passo a medir — que é o que este projeto faz melhor.

