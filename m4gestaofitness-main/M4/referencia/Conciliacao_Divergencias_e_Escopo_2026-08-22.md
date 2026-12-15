---
tipo: referencia
area: finance
---

# Conciliação — escopo de tela, divergência de valor e o que o RH mudaria

**22/08/2026** · terceira rodada do dia
Protótipo: https://claude.ai/code/artifact/cada98b2-6dc1-402f-bb19-cdd3c54dd335

---

## 1. Filtrar por mês, data ou período

**Recomendação: mês é contexto, não filtro.**

O DRE é mensal. Um lançamento classificado escreve no DRE de **um** mês. Se a
tela deixar escolher um período livre (15/07 a 15/08), a mesma fila mistura
lançamentos de dois meses de DRE, e cada clique escreve num mês diferente sem
que isso apareça na tela. Isso não é um filtro, é outra ferramenta.

Três coisas diferentes, que devem ficar separadas:

| O que | Como |
|---|---|
| **Mês de trabalho** | Contexto da tela, com `‹ ›` igual à tela de Lançamentos. Nunca um filtro dentro de uma lista maior. |
| **Recorte dentro do mês** | Dia, ou faixa de dias (de/até). É o que a faixa "Selecionar" já faz por dia. Serve para trabalhar em pedaços, não muda o destino de nada. |
| **Busca que atravessa meses** | Botão separado, **só leitura**: acha o lançamento e leva você ao mês dele. Nunca classifica de fora do mês. |

Com a carga histórica isso deixa de ser preferência e vira necessidade: a fila
passa de 77 para centenas.

**A exceção que precisa de decisão sua:** competência × caixa. Um pagamento que
cai em 01/09 pode pertencer ao DRE de agosto. Se o mês é o contexto, tem que
existir um jeito explícito de dizer "este lançamento entra em agosto" — um
destino, não um filtro. Fica pendente junto com a decisão da baixa por
vencimento.

---

## 2. Conciliar valor diferente do previsto

### 2.1 Linha com despesa fixa

Comportamento do motor: o manual **substitui** a fixa, **só naquele mês**. O
cadastro da fixa não é tocado e continua valendo para os outros meses.

Isso significa que **agosto fica com o valor real nos dois casos**. A escolha não
é sobre este mês — é sobre setembro em diante. A tela diz exatamente isso e
oferece dois caminhos:

- **Só neste mês** — certo para variação de conta (uma fatura que veio maior).
- **Deste mês em diante** — certo para mudança de preço: fecha a vigência atual no
  mês anterior e abre uma nova a partir deste. O histórico continua legível: "era
  1.000,00 até julho, é 250,00 desde agosto".

**Não existe "corrigir para trás"** nesta tela, de propósito. Conciliação não
reescreve mês fechado. Se a fixa está errada desde sempre, o lugar é o cadastro.

O modelo já suporta as duas coisas sem mudança nenhuma: `extrasByRowForMonth`
escolhe, entre fixas da mesma linha, a de **início mais recente**, e o comentário
no código é explícito — *"Despesa fixa nunca soma duas vigências no mesmo mês"*.

*Melhoria futura, quando houver histórico:* contar quantos meses seguidos vieram
fora da faixa. Um desvio é ruído; três seguidos é mudança de preço, e a tela
deveria inclinar para "deste mês em diante" sozinha.

### 2.2 Conciliar contra cadastro com valor diferente

Aqui estava um buraco de verdade. Conciliar contra cadastro **não soma nada** no
DRE — o valor já vem do cadastro. Então, ao conciliar um pagamento de 800 contra
um cadastro de 750, a apuração ficava com 750 e **a diferença de 50 sumia**. A
tela mostrava a divergência num chip e seguia.

Solução, usando o motor como ele é: **cadastro de linha SOMA com manual**. Então
a diferença vira um lançamento manual na mesma linha, e a linha passa a valer o
que foi realmente pago, com as duas origens visíveis ao abrir o número.

Detalhe que só aparece lendo o motor: para **fixa** isso se inverte — manual
substitui. Lançar só a diferença deixaria a linha valendo a diferença. Por isso,
quando o cadastro escolhido é uma fixa, o que se lança é o **valor cheio**.

E o botão não promete um número chutado: a tela **simula com o próprio motor** e
mostra `Aluguel: 45.000,00 → 7.898,76`. Numa linha com dois cadastros, "a linha
vira o valor pago" seria mentira.

### 2.3 Financiamento é exceção

Parcela de financiamento **não se corrige por conciliação**, nunca. O valor vem
do cronograma; reescrever cronograma por causa de um pagamento corrompe a
projeção inteira. Diferença de centavos é arredondamento; diferença grande é
juros ou multa, e o certo é lançar a diferença como despesa. A tela avisa isso em
amarelo e não oferece "atualizar o cronograma".

### Princípio geral

> A conciliação nunca reescreve um cadastro em silêncio e nunca reescreve o
> passado. Ela oferece caminhos com o efeito futuro escrito na tela, e tudo o que
> ela faz cabe num desfazer.

---

## 3. Módulo de RH — o que mudaria aqui

**A parte mais valiosa para a conciliação é o cadastro de funcionários, não os
pisos.**

Hoje, um PIX para "MAURICIO MESTRE JUNIOR" é um mistério que só a memória resolve.
Com um cadastro de pessoas, vira identidade — a mesma natureza da regra por CNPJ
do GymPass, e pelo mesmo motivo: **identidade não muda de mês para mês**, valor e
texto mudam.

E resolve um problema que hoje não tem solução: **Folha & Pessoal tem 11 linhas**
(salários, pró-labore, modalidades, folguistas, 13º, férias, VT, VR, comissões,
vales, rescisões). Separar uma da outra a partir do extrato é impossível sem saber
quem é a pessoa. Com cadastro, dá: pessoa + data + valor. "Vales (Dia 20)" é
literalmente uma regra de data.

**Sobre corrigir salário mínimo automaticamente: eu não faria.** Alertar, sim.

O valor devido não é só o mínimo federal — tem piso da categoria, convenção
coletiva (a RDP paga sindicato, então existe uma), proporcionalidade de mês
parcial, aprendiz, estágio. Um sistema que sobe um salário cadastrado sozinho
produz expectativa de folha errada, e o erro só aparece no pagamento. O certo é
guardar o piso **com vigência** e avisar: *"o salário cadastrado de X está abaixo
do piso vigente desde 01/01"*. Quem corrige é gente.

*(Não sou advogado nem contador — isso é desenho de sistema, não parecer
trabalhista.)*

**Cuidado de acesso:** salário por pessoa é dado sensível, e já existe a regra de
que o extrato bancário nunca é visível ao sócio-investidor. Um cadastro de
pessoas com salário precisa do seu próprio controle de acesso, não do mesmo do
Finance.

---

## Testes

189 asserções na suíte Playwright, 27 embutidos na página. Os novos cobrem:
fixa com valor diferente (os dois caminhos, a nova vigência e o desfazer),
conciliação com divergência (a promessa do botão conferida contra o DRE
resultante), e financiamento com diferença de centavos passando direto.

