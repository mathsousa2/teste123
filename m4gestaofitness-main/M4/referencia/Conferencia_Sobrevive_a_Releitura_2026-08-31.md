---
tipo: referencia
area: legal
---

# A conferência passa a sobreviver à releitura

**31/08/2026.** Mudança aplicada no banco e conferida. Uma função,
`public.legal_worker_campo`. Nenhuma tela, nenhuma migration do Lovable, nenhum
arquivo do projeto.

---

## 1. O que estava errado

O caminho de escrita do worker terminava assim:

```sql
on conflict (contrato_id, campo) do update set
  ..., conferido_em = null, conferido_por = null, valor_confirmado = null;
```

Zerar quando o valor **muda** está certo: a conferência antiga não vale para um valor
novo. Mas ele zerava **sempre** — inclusive quando a releitura devolvia exatamente o
mesmo valor, o mesmo documento, a mesma página e o mesmo trecho.

**O custo disso, medido antes de mexer:**

| | |
|---|---|
| campos extraídos | 16 |
| campos conferidos | **16 — todos** |
| faixas | 7 |
| correções aplicadas e vivas | 5 |

E tudo o que ainda falta no leitor exige releitura: a **data do fecho** (Degrau 0), o
**parecer em duas passadas**, a **carência da ACADEMIA como faixa de R$ 0**, e qualquer
mexida futura. Cada uma custava as 16 conferências de volta. Era um imposto sobre
melhorar o leitor — exatamente o contrário do incentivo que se quer.

---

## 2. A regra nova

> **A conferência é sobre o valor e a citação, não sobre a extração.**

Sete campos decidem. Se os sete voltarem idênticos, a conferência sobrevive:

`valor_texto` · `valor_num` · `valor_data` · `nao_encontrado` · `documento_id` ·
`pagina` · `trecho`

**Três campos não zeram nada:** `confianca`, `observacao` e `modelo`. São metadados de
como a extração aconteceu. A pessoa conferiu o valor contra o documento — não conferiu o
grau de confiança que o modelo declarou nem qual modelo rodou. Se um modelo diferente
chegar ao mesmo valor com a mesma citação, o fato conferido é o mesmo.

A comparação usa `is not distinct from`, então `null` de um lado e `null` do outro contam
como iguais — sem isso, todo campo `nao_encontrado` zeraria para sempre.

---

## 3. Como foi conferido

Três testes, os três rodados de verdade.

| # | teste | esperado | resultado |
|---|---|---|---|
| 1 | releitura **idêntica** de `indice_reajuste` da ACADEMIA (dados reais) | conferência sobrevive | ✅ `conferido_em` = 27/08 17:17:46 intacto |
| 2 | só `confianca`, `observacao` e `modelo` mudando (dados reais) | conferência sobrevive | ✅ intacta, metadados atualizados |
| 3 | **valor diferente**, mesma citação (cadeia descartável) | conferência cai | ✅ `conferido_em`, `conferido_por` e `valor_confirmado` = `null` |

O teste 3 rodou numa cadeia criada só para ele (`unit_id = 'zz-teste'`), apagada em
seguida. **Verificado depois:** 16 campos, 16 conferidos, 2 cadeias, 3 documentos,
7 faixas, 5 correções vivas, zero sobra de teste.

O teste 3 é o que importa mais: uma implementação invertida preservaria conferência onde
não devia, e isso é falha silenciosa — a tela diria "conferido" sobre um valor que
ninguém olhou.

---

## 4. Um dano que eu causei no teste, e não sei desfazer

Ao rodar o teste 2 eu sobrescrevi `confianca`, `observacao`, `modelo` e `extraido_em` da
linha `indice_reajuste` da ACADEMIA. **Meu snapshot de antes não incluía `observacao` nem
`extraido_em`.**

- `confianca` e `modelo` — **restaurados** (`alta`, `claude-opus-5`).
- `observacao` — o texto original **se perdeu**. Ficou `null`.
- `extraido_em` — agora diz **31/08 18:05**, quando na verdade a extração foi em 26–27/08.

**Não inventei valor para nenhum dos dois.** Estimar o `extraido_em` a partir do
`conferido_em` seria fabricar dado, que é a coisa que este sistema inteiro existe para
não fazer. Fica registrado errado e sabido, em vez de plausível e falso.

Nada disso entra em conta nenhuma: `observacao` e `extraido_em` não são lidos por
`compararCampo`, `resumoComparacao`, `stepsEsperados` nem `efeitoNoDre`. O valor
(`IGPM/FGV`), a citação (página 3) e a conferência estão intactos.

> **Lição, que vale para a próxima:** antes de escrever numa linha para testar, capturar
> a linha **inteira** (`select *`), não as colunas que eu acho que interessam.

---

## 5. A dívida de migration

Como a coluna `legal_faixas.mes_ordinal` de 29/08, **esta mudança não está em migration
nenhuma**. Quem reconstruir o banco do zero não a terá. O SQL abaixo é a fonte, guardada
aqui até virar migration de verdade.

### Como voltar atrás

Trocar as três linhas finais do `on conflict` por:

```sql
    conferido_em = null, conferido_por = null, valor_confirmado = null;
```

e remover a variável `igual` e o `select ... into igual`. Nada mais.

### O trecho que mudou

```sql
declare
  igual boolean;                       -- variavel nova
...
  select (c.valor_texto    is not distinct from _valor_texto
      and c.valor_num      is not distinct from _valor_num
      and c.valor_data     is not distinct from _valor_data
      and c.nao_encontrado is not distinct from coalesce(_nao_encontrado, false)
      and c.documento_id   is not distinct from (case when _nao_encontrado then null else _documento_id end)
      and c.pagina         is not distinct from (case when _nao_encontrado then null else _pagina end)
      and c.trecho         is not distinct from (case when _nao_encontrado then null else _trecho end))
    into igual
    from public.legal_campos c
   where c.contrato_id = _contrato_id and c.campo = _campo;
  igual := coalesce(igual, false);
...
  on conflict (contrato_id, campo) do update set
    ...
    conferido_em     = case when igual then legal_campos.conferido_em     else null end,
    conferido_por    = case when igual then legal_campos.conferido_por    else null end,
    valor_confirmado = case when igual then legal_campos.valor_confirmado else null end;
```

As travas de citação no topo da função **saem idênticas**: documento tem de ser da
cadeia, trecho com no mínimo 12 caracteres úteis, e o trecho tem de existir na página
citada (regra 2, verificada no banco).

---

## 5.1 A metade que faltava: as FAIXAS (mesma tarde)

Ao preparar a releitura, o mesmo defeito apareceu **inteiro** do outro lado:

```sql
-- legal_worker_faixas
delete from public.legal_faixas where contrato_id = _contrato_id;   -- tudo ou nada
```

Não há `on conflict` aqui: a lista é apagada e reescrita. **As 7 faixas conferidas
morreriam na primeira releitura**, e o conserto dos campos teria dado a impressão falsa
de que estava tudo protegido.

**A solução, e por que ela é diferente:** a conferência é guardada **antes** do delete e
devolvida **depois** dos inserts, casada pela **identidade do degrau** — forma, valor,
documento, página e trecho — e **nunca pela `ordem`**, que é só a posição no array e
pode mudar sem o degrau mudar.

Três testes, em cadeia descartável:

| # | teste | resultado |
|---|---|---|
| A | releitura idêntica | ✅ 3 de 3 conferências sobrevivem |
| B | mesmos degraus, **array invertido** | ✅ 3 de 3 — a conferência segue o degrau, não a posição |
| C | valor do 2º degrau muda | ✅ só o 4º mês perde; 1º e 13º ficam |

Uma armadilha de tipo no caminho: `legal_faixas.valor_confirmado` é **numeric**, e o de
`legal_campos` é **text**. O Postgres recusou a primeira versão — e fez bem.

---

## 5.2 O que a releitura real mostrou, e o que ela NÃO resolve

Primeira releitura de verdade (ESTACIONAMENTO, 31/08 18:38, 31 segundos):

**9 de 11 voltaram idênticos e mantiveram a conferência.** Antes desta tarde teriam sido
**0 de 11**.

Os dois que caíram **não estavam errados**:

| campo | o que mudou |
|---|---|
| `prazo_meses` | valor **idêntico** (`120 (cento e vinte) meses`, 120). Só o **trecho** ficou maior, incluindo "Cláusula 1º - Prazo" e as duas datas |
| `locador` | valor ficou mais **enxuto** (`ESPÓLIO DE ANTONIO ALFARO LOZANO`, sem a inventariante) e o trecho, mais **completo** (parágrafo inteiro, com CPF, RG e endereço) |

~~**O modelo não é determinístico na borda do trecho.**~~ **Foi o que eu concluí aqui, e
estava errado.** Ver §5.4: a conclusão veio de uma amostra de um, e a causa real era
outra. A flexibilização que eu ia propor — manter a conferência quando a citação só
tivesse crescido em volta da mesma âncora — **não é necessária**, e a regra estrita fica
como está.

---

## 5.3 A ACADEMIA — o caso caro, e por quê

Releitura em 31/08 18:42, 32 segundos. **1 de 12 sobreviveu.**

E aqui a proteção **não podia** ajudar: a ACADEMIA é justamente a cadeia cuja **ordem de
leitura mudou** (contrato antes do aditivo, ao contrário do que era). O modelo releu a
cadeia inteira num contexto diferente e refez todas as citações.

**A substância não mudou.** Conferido item por item:

| | antes | depois |
|---|---|---|
| de onde vêm os 8 campos | contrato | **contrato** (igual) |
| de onde vêm as 4 faixas | aditivo | **aditivo** (igual) |
| páginas | 1, 2, 3 · faixas na 2 | **as mesmas** |
| valores dos campos | — | **os mesmos**, com uma exceção |
| as 4 faixas | 11/05 12k · 11/06 30k · 11/07 34k · 11/08 38k | **idênticas** |

A única mudança real de valor: **`locador`** perdeu o CNPJ
(`APIÁ … LTDA., CNPJ nº 07.124.783/0001-64` → `APIÁ … LTDA.`).

Todo o resto mudou **só na largura da citação** — os trechos começam iguais e ficaram
maiores. Exemplo: `imovel_endereco` agora cita 317 caracteres onde antes citava menos.

> **É o preço, uma vez, de consertar a ordem.** A próxima releitura da ACADEMIA já parte
> da ordem certa, e aí a proteção vale — como valeu no ESTACIONAMENTO, onde as 3 faixas
> e 6 dos 8 campos sobreviveram.

**Uma limitação da minha própria medição:** guardei só a impressão digital (md5) das
linhas antigas, não os trechos. Então sei que os trechos **começam iguais e cresceram**,
mas **não consigo provar** que o antigo está inteiramente contido no novo — as linhas
antigas já não existem. É o mesmo erro de método do §4, num grau menor: guardei o
suficiente para detectar a mudança, não para caracterizá-la.

### O que ficou para reconferir

| cadeia | campos | faixas |
|---|---|---|
| ACADEMIA | **7 de 8** | **4 de 4** |
| ESTACIONAMENTO | 2 de 8 | 0 de 3 |

**13 itens.** Com a flexibilização do §5.2 teriam sido bem menos — e agora há evidência
para decidir, não só hipótese.

### E o que a releitura entregou

**As duas datas do fecho, exatamente onde a medição à mão dizia que estariam:**

| documento | data | página |
|---|---|---|
| `Contrato Locacao - RDP.pdf` | **01/11/2024** | 17 de 18 |
| `Aditivo - RDP.pdf` | **05/05/2025** | 3 de 5 |

O modelo **não** caiu na armadilha de 1961. A cadeia agora tem ordem cronológica real, e
a trava do aditivo-anterior-ao-contrato passa a valer sobre dado de verdade.

---

## 5.4 A correção: o modelo É estável. O que mudou foi a entrada.

**Terceira releitura da ACADEMIA, 31/08 18:58** — desta vez com o mesmo prompt e a mesma
ordem da anterior. Resultado:

> **12 de 12 byte a byte idênticos.** Mesmo valor, mesmo trecho, mesmo tamanho de trecho,
> mesma página. E o `aluguel_mensal`, único que ainda estava conferido, **manteve a
> conferência**.

Isso derruba a conclusão do §5.2, e explica as três observações do dia sem sobra:

| releitura | o que mudou na ENTRADA | resultado |
|---|---|---|
| ESTACIONAMENTO | **prompt novo** (lista `datas` + instrução do fecho) | 9 de 11 iguais, 2 mudaram |
| ACADEMIA, 1ª | **prompt novo E ordem nova** | 1 de 12 igual |
| ACADEMIA, 2ª | **nada** | **12 de 12 iguais** |

**Entrada igual, saída igual.** O que derrubou as conferências não foi capricho do
modelo: foi eu ter mudado o prompt e a ordem de leitura na mesma remessa.

### O que isso muda na prática

1. **A regra estrita fica.** Nenhuma flexibilização é necessária — não há churn a
   absorver.
2. **O custo de reconferir é do PROMPT, não da releitura.** Reler sem mexer no leitor é
   de graça em conferências. Mexer no prompt custa, e o custo é proporcional ao acervo.
3. **Então: agrupar mudanças de prompt.** Cada alteração na instrução ou no esquema da
   ferramenta é uma rodada de reconferência para o acervo inteiro. Fazer três de uma vez
   custa uma rodada; fazer uma por dia custa três.

### Lição de método, a segunda hoje

Eu declarei "o modelo não é determinístico" com **uma** amostra, e a amostra tinha **duas
variáveis mudando ao mesmo tempo**. A releitura de controle — mudar nada e medir — custou
30 segundos e derrubou a conclusão. É o mesmo erro do OCR em 29/08: primeira hipótese
formada sem reproduzir a condição exata.

---

## 5.5 A primeira medição de custo do leitor

Com a `legal_ia_uso` no ar (§7), a releitura de 18:58 gravou a primeira linha real:

| | |
|---|---|
| cadeia | ACADEMIA — 2 documentos, 23 páginas, 41.108 caracteres |
| entrada | **25.467 tokens** |
| cache | 0 escrita · 0 leitura |
| saída | **2.791 tokens** |
| duração | 30,9 s |

**Cache zero**, como no Orion: leitura espaçada não reaproveita nada. É a mesma
descoberta de 16/08, agora confirmada do lado do Legal.

Isto é a **unidade**: uma cadeia de 23 páginas custa ~25 mil de entrada e ~2,8 mil de
saída por leitura completa. Multiplicar pelo preço por milhão do fornecedor dá o real —
e o preço muda, então ele vem da página de preços ou da fatura, nunca de estimativa.

---

## 6. O que isto destrava

Com a releitura barata, saem da fila de espera:

1. **Degrau 0b** — a data do fecho como campo citado
2. **O parecer em duas passadas** — capacidade (a) e (b) do desenho do leitor
3. **A carência da ACADEMIA** como faixa de R$ 0
4. Qualquer correção futura no `leitor-extrai.js`

Nenhuma delas custa mais as 16 conferências. **Os campos que a releitura devolver iguais
continuam conferidos; só o que de fato mudar volta para a fila de conferência** — que é
exatamente o comportamento que se quer.

