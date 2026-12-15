---
tipo: referencia
area: finance
---

# Simulador da nova unidade — bateria completa de testes

**18/08/2026, madrugada.** Rodado com o simulador parado, sem ninguém mexendo.
Refeito por inteiro depois da mudança "toda sobra de caixa vai para a amortização".

## Resumo

| | |
|---|---|
| Execuções do motor | **1.947.146** |
| Checagens de tela | **28.103** |
| Defeitos encontrados | **6** |
| Defeitos corrigidos | **6** |
| Mudança de comportamento | **1** (sobra amortiza desde o mês 1) |
| Falhas restantes | **0** |

Tudo verde no fim. O arquivo entregue já está com todas as correções.

---

## O que foi testado

### Motor — 1,88 milhão de execuções

**1. Grade completa — 1.411.200 cenários.** Todas as combinações de: 3 valores financiados (R$ 250 mil a R$ 12 milhões) × 4 prazos × 7 taxas (incluindo zero e 10% a.m.) × 5 faturamentos × 2 despesas × 6 pares break-even/maturação × 2 opções de equilíbrio × 7 configurações de carência × 2 sistemas × 5 níveis de giro embutido × 2 opções de soltar.

Cada cenário passa por 24 invariantes: toda parcela liquidada exatamente uma vez, nunca quita depois do prazo, nunca paga menos que o principal nem mais que o cenário sem amortizar, nenhuma parcela comprada acima do valor de face nem depois de vencida, PRICE sempre constante, SAC sempre decrescente com o passo certo, o giro nunca mexe na dívida, soltar o giro nunca piora nada, a decomposição sempre fecha ao centavo.

**2. Fuzz — 400.000 sorteios** com parâmetros contínuos (não os da grade): valores entre R$ 50 mil e R$ 30 milhões, taxas de 0,01% a 12% a.m., break-even de 1 a 48, giro de 0 a 120% do financiado.

**3. Confronto com motor independente — 136.896 cenários.** Existe uma segunda implementação do motor, escrita em Python a partir da especificação e não traduzida do JavaScript — se os dois tivessem o mesmo erro de raciocínio, ele apareceria nos dois. **Zero divergência**, com desvio máximo de 6 × 10⁻⁹ de real.

**4. Monotonicidade — 66.958 comparações.** Coisas que nunca podem inverter: mais faturamento não pode atrasar a quitação nem aumentar o aporte; mais despesa não pode adiantar; mais giro não pode piorar nada; taxa maior não pode baratear.

**5. Verdade externa — 36 checagens.** Contra os contratos reais e as cotações do gerente (detalhe abaixo).

### Tela — 24.319 checagens em navegador de verdade

- **Varredura ampla:** 480 combinações em 5 larguras (320px a 1920px), procurando `NaN`, `undefined`, `Infinity`, `R$ -0`, plural errado, texto estourando a caixa, elemento saindo da tela, marcos fora de ordem.
- **Entradas hostis:** 22 valores agressivos (`abc`, `-500`, `1e9`, `999999999999999`, `1,5,5`, `🙂`, espaços, vazio) em cada um dos 10 campos, checando durante a digitação e depois de sair, e exigindo que o campo continue editável.
- **Coerência interna:** 96 combinações verificando que o comparativo bate com os cartões, que a quitação aparece na linha do tempo, que os marcos crescem e que o gráfico só tem coordenadas finitas.
- **Estados de borda:** cenário impossível, campos vazios, série curtíssima, 40 alternâncias entre possível e impossível.
- **Determinismo:** o mesmo cenário montado por caminhos diferentes e depois de recarregar a página produz HTML idêntico. 400 recálculos seguidos sem inchar o DOM.

---

## Os 6 defeitos encontrados e corrigidos

**1. Plural errado em dois lugares.** "1 mes antes do fim do contrato" e "a dívida morreu 1 meses antes". Criei um helper único para plural de mês e troquei nos oito lugares que montavam a frase à mão — era o segundo escorregão do tipo.

**2. Comparação de prazos com sinal invertido.** Em cenários onde o prazo mais longo é pior, a tela dizia *"deixa o capital preso **-36 meses a menos**"* e *"exige **R$ -9.683.612 a menos** de capital"*. A frase assumia que o prazo longo sempre economiza. Agora a palavra acompanha o sinal: "a mais" ou "a menos" conforme o caso.

**3. Valores absurdos nos campos de mês.** Digitar `1e9` em "mês vira positivo em" gerava uma rampa de faturamento de um bilhão de meses e números sem sentido. Os campos agora travam em faixas razoáveis (break-even até 120, maturação até 240, carência até 24) e o valor travado aparece ao sair do campo.

**4. Erro que teria quebrado a página inteira.** Ao acrescentar a legenda nova do break-even, usei uma variável antes de ela existir — a página teria dado erro em todo recálculo. Pego pelo teste de navegador antes de sair daqui.

**5. Afirmação factual errada.** A legenda do PRICE dizia "é o sistema dos oito contratos da Rio das Pedras". São **seis**: os dois FGI são carência de juros e só depois PRICE. Corrigido.

**6. Momento errado de soltar o giro.** *(este foi encontrado ainda com você acordado, entra aqui para o registro)* O dinheiro era solto assim que a operação encostava no zero — num cenário que já nasce lucrativo isso acontecia no mês 1, e o colchão era gasto antes de ser necessário. Em 16 de 1.128 cenários o botão de sugestão prometia zerar o aporte e não zerava. Agora o motor roda uma passada prévia sem soltar nada para descobrir o primeiro mês em que o resultado do mês não fica mais negativo, e só solta ali.

---

## Duas coisas que não são defeito, mas você precisa saber

### O simulador calcula juros em mês cheio; o banco, por dias úteis

Comparei a parcela PRICE deste simulador com as dos **seis CDC reais da Rio das Pedras**:

| contrato | simulador | contrato real | desvio |
|---|---|---|---|
| CDC Aricanduva 370K | 9.785,93 | 9.846,72 | −0,62% |
| CDC Aricanduva 815K | 21.292,39 | 21.397,28 | −0,49% |
| CDC Life Fitness | 4.374,73 | 4.393,18 | −0,42% |
| CDC Movement | 13.762,09 | 13.831,16 | −0,50% |
| CDC Total Health | 14.860,93 | 14.949,81 | −0,60% |
| CDC X4 | 8.371,56 | 8.412,59 | −0,49% |

Sempre no mesmo sentido, sempre por volta de meio por cento. A taxa que reproduz cada contrato é em média **0,0225 ponto acima** da cadastrada. Some isso à taxa se quiser bater com um contrato de verdade.

No **SAC**, contra as duas cotações do gerente, a primeira parcela sai **exata**: R$ 142.449,90 no de 48 meses e R$ 225.556,24 contra R$ 225.556,25 do PDF — um centavo de arredondamento.

### Taxa maior pode reduzir o capital necessário

Em 272 das 66.958 comparações de monotonicidade, subir a taxa **diminuiu** o aporte dos sócios. Parece defeito e não é: acontece só com a caixa **"o equilíbrio inclui a parcela"** marcada. Se você diz que no mês 6 a receita cobre despesa mais parcela, e a parcela cresce, então você está dizendo que a academia fatura mais. A premissa anda junto com a taxa.

Isso estava escondido. Agora a legenda do campo mostra o número: *"No mês 6 isso significa faturar R$ 448.357 — despesa mais a parcela. Mexeu na taxa ou no prazo, esse número anda junto."* Assim o sócio vê a premissa se mexendo em vez de estranhar o resultado.

---

## A mudança: toda sobra de caixa vira amortização

Antes o motor só comprava parcelas **depois** da carência. Em 1.832 de 2.304 cenários com carência
havia caixa operacional parado durante ela — até **R$ 1,87 milhão** dormindo enquanto se pagava juros
sobre a dívida inteira. Agora a sobra vira amortização desde o mês 1: a parcela existe no cronograma
desde o começo e pode ser comprada pelo valor presente antes de a primeira vencer.

Efeito medido em 24.948 cenários: os juros **melhoraram em 9.883** e pioraram em **1** (um caso
extremo a 5% a.m.). A quitação adiantou em 3.878 e **nunca atrasou**.

**Mas há um preço, e ele está na tela.** Comprar parcela antes do fundo do poço aprofunda o buraco:
o capital necessário melhorou em 1.262 cenários e piorou em 336. Quando isso custa capital de
verdade, aparece um aviso com os dois lados — por exemplo, *"segurando o caixa até o mês 11 o aporte
cairia R$ 149.241 e os juros subiriam R$ 206.532"*. É uma escolha de caixa, não uma conta que se
resolve sozinha.

No seu cenário (4 mi, 36 meses, 1,50%, carência de juros de 6) **nada muda**: durante a carência a
operação está no buraco, então não há sobra para amortizar. A mudança aparece em cenários de
academia lucrativa desde o primeiro mês.

Isso também tornou o aporte levemente não-monotônico: em 2 de 66.958 comparações, uma despesa
**maior** reduziu o aporte, porque impediu a compra de uma parcela cara e sobrou mais caixa no fundo.
É consequência direta da política escolhida, não erro de conta — e o teste só aceita a inversão
quando comprova que houve compra antes do fundo.

---

## Carência de locação

O aluguel agora é um campo à parte, **dentro** da despesa mensal, com três modos: sem carência,
grátis por N meses, ou grátis por N meses seguidos de M meses pagando uma fração. O aluguel
dispensado é **perdoado**, não volta diluído.

**A primeira versão estava errada e a medição pegou.** Eu tinha ancorado a rampa de faturamento no
custo do próprio mês — então aluguel grátis baixava o custo do mês de equilíbrio e, por tabela, todo
o faturamento projetado. Resultado: dispensar R$ 360.000 de aluguel reduzia o aporte em só R$ 50.390,
e "3 grátis + 3 a 50%" (que dispensa R$ 270.000) economizava **mais** que "6 grátis". A conta era
exata: R$ 360.000 de aluguel economizado contra R$ 360.000 de faturamento assumido a menos.

Corrigido: a rampa mira o **custo de regime** — aluguel integral mais a parcela. Aluguel grátis é
presente temporário e cai direto no caixa. Agora dispensar R$ 360.000 derruba o aporte em
R$ 352.552, e mais carência sempre ajuda.

| carência | dispensa | aporte cai | quita |
|---|---|---|---|
| 6 meses grátis | R$ 360.000 | R$ 352.552 | mês 28 |
| 3 grátis + 3 a 50% | R$ 270.000 | R$ 270.000 | mês 28 |
| 6 grátis + 6 a 50% | R$ 540.000 | R$ 352.552 | mês 27 |
| 12 meses grátis | R$ 720.000 | R$ 352.552 | mês 26 |

O aporte tem piso porque o fundo do poço migra para os meses em que a parcela entra — daí em diante
mais aluguel grátis não melhora o pior momento, mas continua adiantando a quitação e cortando juros.

**56.028 cenários de locação testados**, nenhuma violação dura: o aluguel efetivo nunca passa da
despesa, a carência nunca atrasa a quitação nem aumenta os juros, e a rampa de faturamento não muda
com o aluguel. Em 0,13% dos casos o aporte sobe — mesma causa já documentada de "toda sobra vira
amortização": caixa extra cedo vira parcela comprada e sobra menos colchão depois.

Um defeito de tela apareceu junto: o marco do aluguel entrava fora de ordem cronológica na linha do
tempo. Os marcos agora são ordenados por mês antes de exibir.

---

## Uma ressalva sobre os testes anteriores

Descobri durante a varredura que meus próprios testes de tela usavam `click('body')` para tirar o foco dos campos — e esse clique cai em cima de uma das caixas de marcar, alternando o estado sem eu perceber. Ou seja, parte do que testei antes desta noite pode não ter exercitado exatamente a configuração que eu dizia estar testando.

Troquei por um método seguro e **rodei tudo de novo do zero**. Os números deste relatório são todos da rodada limpa.

