---
tipo: referencia
area: finance
---

# Conciliação bancária — memória, lote, desfazer e detalhe da linha

**22/08/2026** · continua `M4/Conciliacao_Bancaria_Desenho_2026-08-21.md`
Protótipo: https://claude.ai/code/artifact/cada98b2-6dc1-402f-bb19-cdd3c54dd335

Seis decisões tomadas hoje, todas a partir de perguntas do Gustavo. Todas já
estão no protótipo e testadas; o item 4 traz também o desenho de como a memória
viveria no app.

---

## 1. Despesa extra em lote: agrupar OU individual

**Pergunta:** *"faltou uma opção: agrupar ou individual, no caso de individual
tem que dar um nome para cada."*

Estava errado mesmo. O lote só sabia criar **um** cadastro com a soma.

Agora, com 2+ selecionados, o painel abre com dois modos:

| Modo | O que nasce | Quando usar |
|---|---|---|
| **Agrupar num só** | 1 cadastro com a soma, 1 nome, 1 grupo | a mesma conta partida em pedaços |
| **Um para cada** | N cadastros, cada um com nome e grupo próprios | coisas diferentes que só caíram juntas |

No modo individual o **nome já vem preenchido com quem recebeu** (o
`historicComplement`), e o grupo começa vazio de propósito: `— escolha o grupo —`.
Nada é criado enquanto faltar nome ou grupo, e a tela diz o que falta.

O total do DRE é **idêntico** nos dois casos — o grupo recebe a mesma soma. A
diferença aparece no mês seguinte: um cadastro "Energia agosto" ou duas despesas
com nome próprio. O DRE mostra **cada despesa extra pelo nome**, não mais uma
linha genérica "lançamentos do extrato".

Regra de nome sugerido: complemento é o melhor nome; quando o complemento é
**data** (tarifas) usa-se o tipo do lançamento; quando é **só documento**
(CPF/CNPJ de PIX) usa-se tipo + documento.

---

## 2. Desfazer — aprovado, e vale para lote

Pilha de ações. **Uma entrada por ação, não por lançamento**: desfazer um lote de
14 devolve os 14 de uma vez. Cada entrada guarda o estado anterior dos
lançamentos, dos cadastros criados e das regras aprendidas.

- Faixa acima da fila: `Última ação: 14 lançamentos · fora do DRE` → **Desfazer**
- Com pilha > 1: **desfazer tudo (N)**
- Seleção de lançamentos **já resolvidos** (`os N já resolvidos` na faixa de cima)
  → botão **Desfazer N** na barra de lote
- **Desfazer também desaprende.** Se a classificação foi desfeita, a regra que
  nasceu dela perde uma confirmação — senão a tela continuaria sugerindo aquilo
  que você acabou de dizer que estava errado.

---

## 3. Selecionar por semelhança

**Pergunta:** *"Selecionar por semelhança, não por dia > Não entendi."*

Selecionar por dia é o calendário do banco. Por semelhança é o seu trabalho: as
3 contas de energia, os 5 PIX para a mesma pessoa — que quase nunca caem no
mesmo dia.

A faixa de cima ganhou **por semelhança (N)**, que abre os grupos de pendentes
que vêm do mesmo lugar, com contagem e soma. Um clique seleciona o grupo inteiro.
Dentro de um lançamento aberto há o mesmo atalho: *selecionar os N parecidos*.

O agrupamento usa a **mesma chave** da memória (item 4) — não é uma segunda
heurística para manter.

---

## 4. A memória — "um mecanismo inteligente aprendendo com as classificações"

**Pergunta:** *"teria como criar um mecanismo inteligente que fica em backend
rodando analisando as classificações e aprendendo com elas para ir refinando as
sugestões?"*

Sim. E a escolha de **desenho** importa mais que a técnica.

### Regra, não modelo

O que aprende é uma **lista de regras legíveis** — `TARIFA AVULSA ENVIO PIX →
Tarifas bancárias, 5×` — que aparece num painel, e que dá para ligar, desligar e
apagar. Não é um modelo estatístico. Dois motivos:

1. **Auditoria.** Num DRE, sugestão que ninguém consegue ler é pior que nenhuma:
   o erro não aparece quando acontece, aparece três meses depois no resultado.
2. **Volume.** São ~50 lançamentos/mês/unidade. Não existe volume para nada
   estatístico antes de anos, e existe volume de sobra para regra — que aprende
   no primeiro exemplo.

### A chave

`tipo do lançamento + quem está do outro lado`, normalizado:
maiúsculas, sem acento, sem pontuação, espaços colapsados.

- **Data no complemento é ruído** e sai (tarifas trazem `20/08/2026` ali).
- **Documento fica** — CPF/CNPJ identifica o outro lado.
- O Santander corta o complemento em **24 caracteres sempre no mesmo ponto**, o
  que torna a chave estável de mês para mês.

### O que nunca vira automático

Só `vira linha`, `fora do DRE` e `já lançado pela EVO` podem ser marcados como
automáticos, e apenas **depois de 2 confirmações**.

`bate com cadastro` e `despesa extra` **sempre param em você**: o primeiro marca
uma parcela como paga, o segundo cria cadastro. Errar ali custa caro e some do
campo de visão.

Quando uma regra automática é aplicada, ela entra **dentro do desfazer** e
aparece na faixa — nunca em silêncio.

### Demonstração

Botão **Ver o mês que vem**: o extrato volta ao começo, a memória fica, e o que
foi marcado como automático já chega aplicado. É o que aconteceria no dia 1º às
06:10.

### Como isso viveria no app (ainda não implementado)

```sql
-- assinatura calculada na ingestão, junto com hash_dedupe
ALTER TABLE banco_lancamentos ADD COLUMN chave text;

CREATE TABLE banco_regras (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id      uuid NOT NULL REFERENCES units(id),
  chave        text NOT NULL,
  destino      text NOT NULL,        -- linha | novo | cadastro | fora | conc_evo
  alvo         text,                 -- row_id | group_id | tipo de cadastro
  n            int  NOT NULL DEFAULT 1,
  auto         boolean NOT NULL DEFAULT false,
  criada_em    timestamptz NOT NULL DEFAULT now(),
  ultima_em    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, chave)
);
```

- **A regra é por unidade.** O mesmo fornecedor pode ir para linhas diferentes em
  RDP, ARI e TAI.
- **`auto` só pode ser ligado pelo usuário**, nunca pelo sistema, e o servidor
  deve recusar `auto = true` quando `destino in ('cadastro','novo')` ou `n < 2`.
- **A aplicação automática é do app, não do worker.** O worker das 06:10 grava o
  extrato e calcula a chave; quem aplica regra é a tela ao abrir a fila, dentro
  de uma transação registrada e desfazível. O worker continua sem opinião sobre
  contabilidade.
- **Mudança de destino zera a contagem.** Se a mesma chave for classificada de
  outro jeito, a regra é reescrita com `n = 1` e `auto = false`, e fica marcada
  como *corrigida*.

---

## 5. A pergunta muda com a direção do dinheiro

**Proposta do Gustavo:** rótulos mais curtos, e opções diferentes para entrada:
`[VENDAS] [GYMPASS] [TOTALPASS] [ENTRADA EXTRA]`.

**Rótulos: adotado.** As quatro opções ficaram curtas — o texto longo repetia
"DRE" em três delas.

**Vendas / GymPass / TotalPass: não pode.** O grupo Faturamento Bruto tem
exatamente essas três linhas, e as **três são substituídas** pela importação da
EVO (`LINHAS_EVO`, `evoAplicarNoDre`). Escrever nelas a partir do extrato
contaria a mesma venda duas vezes — é o mesmo motivo pelo qual as 24 liquidações
GETNET não viram receita. Não existe, para entrada, um "vira linha do DRE"
legítimo.

O que entra no lugar:

| Direção | Opções |
|---|---|
| **Saída** | Bate com um cadastro · **Linha do DRE** · Despesa extra · ~~Não é DRE~~ |
| **Entrada** | Bate com um cadastro · **Já lançado pela EVO** · Entrada extra · ~~Não é DRE~~ |

- A pergunta agora diz o que é: *"O que é esta **entrada** de 40,00?"*
- **Entrada extra** = receita fora da EVO (`kind: "entrada"`, `row_id` guarda o id
  do grupo, soma em `__g_rec`). Como só existe um grupo de receita, não há
  seletor de grupo: pede só o nome.
- **Não é DRE** continua sendo palavra, não um "X" — um X lê-se como *fechar*, e
  este é um destino deliberado, o que faz o lançamento sumir da fila. Ficou
  visualmente apagado, para os três destinos de verdade dominarem.
- No lote: seleção só de entradas → o botão vira **Entrada extra**; seleção
  misturada (entrada + saída) → a opção **desaparece**, porque não existe cadastro
  que seja receita e despesa ao mesmo tempo.

---

## 6. Somar vários na mesma linha, e abrir o número no DRE

**Pergunta:** *"inserir 1 ou mais valores em uma linha, exemplo selecionar
salários e jogar na linha (salários) e aí vai somando (…) e podemos ver no DRE ao
clicar em salários."*

**Somar já somava** — `mapaDRE` acumula todo lançamento com o mesmo `row_id`, e
"Uma linha do DRE" já aceitava seleção múltipla. O que faltava era **ver** e
**tirar**.

- Toda linha do DRE com valor agora **abre no clique** (e pelo teclado) e mostra
  de que é feita: cada lançamento do extrato com data, quem estava do outro lado
  e valor; cada cadastro que a alimenta; ou a fixa.
- A etiqueta ao lado do nome diz a composição: `9 lançamentos`, `2 cadastros`,
  `fixa`.
- Cada lançamento tem **tirar**, que devolve ele para a fila de pendentes — com
  desfazer e desaprendendo a regra. Cadastro **não** sai por aí: cadastro se
  resolve no cadastro.
- Quando a linha é fixa e passa a ter lançamento manual, o detalhe avisa em
  amarelo que **a fixa deixou de valer** — `combineEntries` substitui, não soma.
- O seletor de linha agora mostra a conta antes de você clicar:
  `Aluguel 45.000,00 + 29,53 = 45.029,53`.

---

## Testes

- Suíte Playwright: **152 asserções**, 27 seções — agrupar/individual, desfazer
  (simples, em pilha e em seleção de resolvidos), memória (aprende, trava com 1
  confirmação, destrava com 2, aplica no mês seguinte, desfaz, esquece),
  semelhança, pergunta por direção, entrada extra em Faturamento Bruto, e
  detalhe da linha do DRE.
- Testes embutidos na própria página: **23**.

## Ainda em aberto no protótipo

- Editar o nome/grupo de uma despesa extra depois de criada (hoje só desfazendo).
- Busca inversa: abrir um cadastro e perguntar quais lançamentos somam ele.
- Regra por **valor** além de por chave (ex.: mesmo fornecedor, valores muito
  diferentes → não aplicar sozinha).

