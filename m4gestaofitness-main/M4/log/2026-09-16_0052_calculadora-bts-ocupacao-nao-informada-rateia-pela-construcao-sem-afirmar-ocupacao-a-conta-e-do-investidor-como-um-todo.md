---
data: 2026-09-16 00:52 UTC
titulo: Calculadora BTS — ocupação não informada rateia o terreno pela construção sem afirmar «ocupa X m²» nem «excede o terreno»; os totais do investidor não dependem do rateio; régua 103/1504 → 103/1505
estado: NÃO no main — ramo `bts-rateio-pela-construcao-sem-mentir-ocupacao`, 1 commit (6e2b397e) sobre `origin/main` 3b8629ae; tela NÃO medida (preview exige login)
resumo: o Gustavo perguntou se, sem medir ocupação «por redundância», a tela mentiria — mentia: a construção (soma dos pavimentos) no lugar do chão virava «ocupa 1.650 m²», «142,7 %» e «excede o terreno»; o motor agora separa PESO do rateio (chão informado ou construção) de OCUPAÇÃO que se sabe (informado + vagas térreas), a tela diz «89,2 % do terreno, pela construção» e avisa que investimento, aluguel, yield e cap não dependem do rateio — a conta do investidor como um todo; PDF/PNG/texto imprimem «—» para quem não informou; +1 teste (totais independem do rateio)
area: ferramentas
tipo: registro
---

# Calculadora BTS — o rateio pela construção parou de se vender como ocupação

## A pergunta (21h47 BRT, tela de Vila das Mercês com os campos vazios)

- «E se eu não quiser mensurar ocupação no terreno por redundância? Ele vai herdar a construção, ultrapassar a área
  e acabar mentindo?» — e, na sequência: «nesse exemplo o motor não precisa calcular o rateio do terreno; o foco é a
  conta do investidor, o retorno do investimento como um todo».
- Mentia, sim. Depois do PR #7/#9 a construção entrava no lugar do chão e a tela afirmava «ocupa 1.650 m² do terreno»,
  «Ocupação: 1.850 de 1.296 m² (142,7 %)» e «os players ocupam mais que o terreno» — três frases sobre um dado que
  ninguém informou, e a última é falsa por construção (soma de pavimentos não é chão).
- E ele tem razão no ponto de fundo: **os totais não dependem do rateio**. Investimento total = terreno + obra;
  aluguel total = soma dos aluguéis digitados; yield e cap saem daí. O rateio só move a divisão por player (e a taxa
  embutida de cada um). Agora há um teste que prova isso (`invTotal` e `terrenoTotal` iguais com e sem ocupação).

## A mudança (commit `6e2b397e`)

- Motor: **peso** do rateio (`pesoDe` = chão informado, ou a construção, + vagas térreas) separado da **ocupação que
  se sabe** (`ocupaDe` = só o informado + vagas térreas). `pctTerreno` vem do peso; `ocupacaoTerreno`, `ocupacaoTotal`,
  `ocupacaoPct` e `excedeTerreno` vêm do que se sabe.
- Tela: chip «Ocupação: não informada — terreno rateado pela construção» (no misto: «… · sem o chão de quem não
  informou»); cartão do player diz «89,2 % do terreno, pela construção» em vez de «ocupa 1.650 m²»; campo sem
  placeholder falso, dica «vazio = rateio do terreno pela construção (1.650 m²)»; nota nomeia quem não informou e diz
  que os totais (investimento, aluguel, yield e cap) não dependem do rateio. O aviso «excede o terreno» só acende
  com ocupação informada (ou vagas térreas) de verdade.
- PDF, PNG e texto: quando a coluna do chão existe (alguém informou), o player que não informou imprime «—» (texto
  omite «ocupa»); com ninguém informando, a coluna já não saía (PR #7).
- Testes: +1 e três esperados ajustados (`ocupacaoTotal` 0 e `excedeTerreno` false em Vila das Mercês; no cenário
  do PDF a ocupação que se sabe são só as vagas, 1.125 m²). Régua **103/1505**, `tsc` 0, build 0, commit verificado
  do `git archive`.

## O que fica em aberto — um modo «conta do todo»?

- Hoje, sem ocupação informada, os cartões por player continuam mostrando investimento, terreno e taxa embutida de
  cada um — números que existem só por causa do rateio assumido. Alternativa que NÃO foi feita: com ocupação em
  branco, esconder essas linhas por player e deixar só construção, aluguel e R$/m², com a conta inteira no resumo.
  É decisão dele; é mudança de forma nos cartões e nos documentos.

## Reversibilidade

- `git revert 6e2b397e`; nenhum dado gravado muda de forma. Porta.

## Erro do assistente

- O PR #7 saiu com a construção virando ocupação afirmada; eu registrei a consequência («dois andares excedem o
  lote») como «efeito colateral aceito» em vez de tratá-la como o defeito que era. O Gustavo viu na primeira tela.

## Publicado — PR #10 (`6e2b397e` → `aa44dbda`), produção medida (01:07 UTC)

- Numa cópia de Vila das Mercês · Opção A (apagada no fim; lista voltou a 1 opção), campos de ocupação limpos:
  chip **«Ocupação: não informada — terreno rateado pela construção»**; campos com placeholder «0» e dica «vazio =
  rateio do terreno pela construção (1.650 m²)»; nota «Ocupação do terreno não informada (Academia, Player 2) — a
  construção entrou como peso do rateio: Academia 89,2%, Player 2 10,8%. Os totais (investimento, aluguel, yield e
  cap) não dependem desse rateio…»; **nenhum aviso de excesso**; cartões «Construção 1.650 m² · 89,2% do terreno,
  pela construção»; terreno R$ 5.000.000 dentro; PDF sem a coluna do chão. Duas leituras (DOM e screenshot).
- 🔴 **Achado de infraestrutura, medido**: nos ~3–4 minutos depois do merge, a produção abriu com «This page didn't
  load» no Chrome logado — os chunks novos (`ferramentas.bts-*.js`, `useQuery-*`, `switch-*`, `dialog-*`…) voltavam
  **503/404** com `x-vercel-id: gru1::gru1::…` (dois saltos = caiu na função serverless), enquanto o mesmo
  arquivo sem cookies (`credentials: 'omit'`) e o `curl` voltavam **200** do estático da borda (`gru1::…`, um salto).
  Ou seja: requisição COM cookies era roteada a um deployment que ainda não tinha o arquivo; sem cookies, ao atual.
  Não é skew protection por `__vdpl` (cookie falso não muda nada; documento não recebe `Set-Cookie`). Passados
  ~4 minutos, tudo 200 com cookies também. Não identifiquei o cookie (a ponte bloqueia `document.cookie`, e está
  certo). Regra prática: **depois de um merge, esperar 4–5 minutos antes de recarregar a produção logado; se aparecer
  «This page didn't load», recarregar de novo** — não é o código.

## Pendências

- ✅ PR #10 mergeado e produção medida (acima).
- ⏳ Decidir o modo «conta do todo» (acima) e as chaves assumidas (estacionamento igual × terreno).
