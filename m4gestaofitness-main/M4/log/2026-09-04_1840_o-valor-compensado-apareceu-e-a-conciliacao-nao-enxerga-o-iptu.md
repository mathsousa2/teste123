---
data: 2026-09-04 18:40 UTC
titulo: O valor compensado apareceu e provou o L77; e a conciliação não enxerga o IPTU
estado: EM PRODUÇÃO (L79 a L82 publicados) · L83 escrito e entregue, não construído
---

## Publicado

- **L79, L80, L81 e L82 estão em produção**, em `m4gestaofitness.com.br`. A porta do M4 Legal,
  a releitura que refaz a ficha sozinha e o painel sem «cadastro» estão no ar.

## ⭐⭐ O segundo IPTU provou a previsão do L77

A cadeia avulsa criada pela porta nova (`4538519e-a0db-4ab2-8e42-e6ef07a743c4`, Aricanduva,
Av Rio das Pedras 1793, exercício 2025) trouxe **o caso que o documento da RDP não tinha**:

```
IMPOSTO CALCULADO          87.400,51
TOTAL DOS IMPOSTOS         77.605,40
 − VALOR COMPENSADO         7.859,32   ← NÃO É ZERO
TOTAL A PAGAR              69.746,00   ← e é este que vale
```

- 🔴 **Na Notificação da RDP os três números coincidiam** (valor compensado = 0,00), então
  escolher errado dava o mesmo resultado. **Eu escrevi isso no L77 como previsão:** *«num IPTU
  com valor compensado eles divergem — e aí a escolha do TOTAL A PAGAR continua sendo a
  certa»*.
- ⭐ **Aqui os três são diferentes, e o leitor escolheu o certo**, com a nota:
  *«TOTAL A PAGAR é o último valor do bloco (69.746,00). Não confundir com IMPOSTO CALCULADO
  87.400,51 nem com TOTAL DOS IMPOSTOS 77.605,40.»*
- ⭐ **É a melhor validação do dia:** o texto do gabarito consertado pelo L77 fez trabalho num
  documento onde errar teria custado **17.654,51** de diferença.

### E o NL 02 se explicou sozinho

- `notificacao_numero` = **02**, com a nota: *«Confirmado pela mensagem **'RETIFICACAO-CANCELA
  E SUBSTITUI NR 01 /EXERC. 25'** — esta NL 02 substitui a NL 01 do mesmo exercício; a NL 01
  não consta da cadeia.»*
- ⭐ **Eu tinha INFERIDO isso** («deve existir uma NL 01 cancelada»). **O leitor achou a prova
  impressa no documento** e a citou. É exatamente o que o campo existe para fazer: dentro de um
  exercício, o NL maior diz qual valor vale.
- ⭐ E `uso` trouxe *«Aqui o rótulo e o valor saíram colados na mesma linha»* — a regra 2 nova
  fez o leitor **relatar também quando a geometria foi fácil**, não só quando foi difícil.

## 🔴 O achado grande: a conciliação diz «não guarda» quando é «não sei»

Na ficha do IPTU da RDP, **em produção**, os onze cartões dizem:

> *o cadastro do Finance não guarda esse dado*

**Medido no cadastro `extras` `8753a932-94a1-4cfe-b7c8-591906e6c205`:**

```json
{"ano": 2026, "dueDay": 20, "modo": "parcelada", "totalValue": 118575.7, "identificacao": "ACADEMIA"}
```

| o Legal leu | o cadastro guarda | veredito real |
|---|---|---|
| `exercicio` = 2026 | `meta.ano` = 2026 | ✅ confere |
| `total_a_pagar` = 118.575,70 | `meta.totalValue` = 118575.7 | ✅ confere |
| `vencimento_primeira` = **22/02/2026** | `meta.dueDay` = **20** | 🔴 **DIVERGE** |

- 🔴 **Para três dos onze a frase é falsa** — e uma delas **esconde uma divergência de
  dinheiro**, num campo que a tela informa não ter contraparte.
- **A causa, medida:** `compararCampo` conhece **três** campos, todos de locação
  (`aluguel_mensal`, `inicio_vigencia`, `prazo_meses`). Todo o resto cai no
  `return { tipo: "sem_contraparte" }` do fim da função — e é esse `return` que a tela
  transforma na frase. **E `CadastroDoExtra` nem carrega o `meta`:** a comparação não tem como
  ver o IPTU.
- ⭐⭐ **É a regra central do projeto na forma mais pura, em produção: «não sei» ≠ «não há».**
  A tela afirma uma ausência quando a verdade é *«ninguém me ensinou este campo»*.

### A contagem que mostra o buraco

| categoria | campos no gabarito | comparados | declarados sem contraparte | **órfãos** |
|---|---|---|---|---|
| locação | 8 | 3 | 5 | **0** ✅ |
| IPTU | 11 | 0 | 0 | **11** 🔴 |

⚠️ **A divergência do dia 20 já estava prevista no desenho de 15:15** — *«a divergência
conhecida do Taipas é exatamente isso: cadastro diz dia 20, Notificação diz 22/02/2026»*.
**Ela está na RDP também, e a tela estava escondendo.**

## L83 — escrito, entregue, não construído

`prompt_L83_a_conciliacao_enxerga_o_iptu.txt`. Três arquivos e um de teste, sem migration.

- `CadastroDoExtra` ganha `ano`, `totalValue` e `dueDay`, **opcionais** — um cadastro de
  locação não tem nenhum dos três. ⭐ **E o modo de falhar é o certo:** esquecer de ligar o
  `meta` devolve `sem_valor` («não sei»), nunca `sem_contraparte` («não há»).
- `SEM_CONTRAPARTE` ganha os **oito** de identidade do imóvel — cadastro, NL, endereço,
  contribuinte, solicitante, uso e as duas áreas. ⭐ Passa a ser **afirmação**, não
  esquecimento.
- **Três comparações novas.** `total_a_pagar` compara em **centavos** (⏳ `aluguel_mensal`
  ainda compara com `===`; dívida declarada, não consertada aqui).
- 🔴 **`vencimento_primeira` é MEIA comparação e a linha diz isso:** o cadastro guarda só o
  dia. A `explicacao` sai na tela. ⏳ Guardar a data é o P7 do desenho.
- ⏳ **`notificacao_numero` fica fora**: é de dinheiro, mas **o cadastro não tem onde
  guardá-lo**. Também P7.
- ⭐ **Arame de tropeço novo:** um teste que percorre os **19** campos do gabarito de 04/09 e
  exige que cada um esteja OU em `CAMPOS_COMPARADOS` OU em `SEM_CONTRAPARTE`. **Campo órfão
  nunca mais chega à tela como «não guarda».**
- **Espera 834 testes** (825 + 9).

## ⏳ Dívida que eu plantei e ainda não consertei

- **`somaValoresMensais` devolve `0` quando nenhuma linha contribuiu**, e a árvore imprime
  **«R$ 0,00/mês»**. A Aricanduva agora tem uma cadeia sem cadastro — pelo código, a linha dela
  lê `ARI · 1 IPTU · R$ 0,00/mês`. ⚠️ **«Nada a somar» virou «o total é zero».** É a mesma
  família do defeito que o L81 consertou, um nível acima, e **fui eu que escrevi o teste que
  fixa esse comportamento**. Não confirmado em tela ainda.

## Pendências

- ⏳ **L83 no Lovable.**
- ⏳ **O «R$ 0,00/mês» da Aricanduva** — confirmar em tela e consertar.
- ⏳ **P2:** acrescentar documento a cadeia existente. `DestinoDaCadeia` ganharia `contratoId`.
- ⏳ **P3 a P7**, e o P7 ficou mais concreto: a **data** (não o dia) e o **NL** no cadastro do
  IPTU são os dois campos que faltam para a conciliação fechar.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`); o §7 ainda traz as impressões de 03/09.
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
