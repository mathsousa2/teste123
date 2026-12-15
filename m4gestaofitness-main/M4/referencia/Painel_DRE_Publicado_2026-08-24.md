---
tipo: referencia
area: finance
---

# Painel do DRE na conciliação — publicado e conferido

Data: 24/08/2026. Publicado em `m4gestaofitness.com.br` e conferido no Chrome,
tela por tela, contra o banco.

## O que entrou

Quatro mudanças na `/finance/conciliacao`, todas verificadas na tela:

1. **O seletor de linha do DRE virou um painel.** O `NativeSelect` de 45 nomes
   saiu. No lugar, uma gaveta lateral própria (não dentro da barra de 55vh) com
   o DRE do mês inteiro: nome, etiquetas (`fixa`, `cadastro`, `conciliado`),
   valor composto, cabeçalho de grupo com total, extras do grupo em itálico com
   etiqueta `grupo`, busca sem acento, `onlyMonths` respeitado e rodapé com
   Receita / Despesa / Resultado.
2. **Duplo clique traz os destinos para o centro.** Diálogo centralizado com o
   lançamento identificado no topo (data, histórico, complemento, valor grande na
   cor do sinal), os destinos com uma frase curta cada, teclas numéricas e `Esc`.
3. **Pergunta da fixa só quando ela está valendo.** Três condições ao mesmo
   tempo: destino `linha`, fixa vigente e lançamento manual zero ou ausente.
4. **Shift+clique não pinta mais o texto de azul.**

O `BlocoPrevia` foi removido — a informação dele vive agora dentro da composição
de cada linha.

## Fidelidade comprovada

Junho/2026, Rio das Pedras. Os três números do rodapé do painel batem exatamente
com `/finance/lancamentos`:

| | Painel | Lançamentos |
|---|---|---|
| Receita | R$ 470.366,17 | R$ 470.366,17 |
| Despesa | R$ 492.409,62 | R$ 492.409,62 |
| Resultado | −R$ 22.043,45 | −R$ 22.043,45 |

Linha a linha também: Vendas 200.850,19 · GymPass 129.867,22 · TotalPass
128.648,76.

Composições conferidas:

- **Contabilidade (agosto)** — manual R$ 0,00 + fixa R$ 690,87 = R$ 690,87.
  Prévia com o lançamento de R$ 14.598,56: `690,87 → 15.289,43`.
- **Jurídico (junho)** — manual R$ 1.000,00 e a fixa **riscada**, com a frase
  "A fixa não entra porque já existe lançamento manual nesta linha neste mês".
  A barra mostra a nota discreta, **não** a pergunta somar × substituir.
- **Tráfego Pago (junho)** — manual R$ 4.740,00; prévia `4.740,00 → 6.540,00`.
- **Vendas, destino "Já veio do EVO"** — sem seta de prévia, com a frase
  "Estes lançamentos não somam: já vieram do EVO".

Shift+clique de 6 lançamentos: R$ 8.620,00 na barra e
`window.getSelection().toString().length === 0` — nenhum texto pintado.

## Defeito encontrado na conferência e corrigido

A seção **"Conciliado neste mês"** e a etiqueta `conciliado` nunca apareciam,
mesmo com conciliação gravada. Causa: em `src/lib/integrations/banco.functions.ts`,
`getBancoConciliadoPorLinha` e `getBancoConciliadoDetalhe` validavam
`unitId: z.string().uuid()`. Mas `unit_id` neste projeto é **texto** (`rdp`,
`ari`, `tai`) — `units.id`, `banco_contas.unit_id` e `banco_conciliacoes.unit_id`
são todas `text`. O Zod rejeitava antes do handler rodar e a query morria em
silêncio.

Corrigido para `z.string().min(1)` nos dois, e o painel passou a renderizar o
erro dessas queries em vez de sumir com ele.

Depois da correção, com uma conciliação de teste de R$ 1.800,00 em `mkt_trafego`:
etiqueta `CONCILIADO` ao lado do nome e a seção
"CONCILIADO NESTE MÊS — AINDA NÃO ENTRA NO DRE · R$ 1.800,00" com o lançamento
detalhado. A conciliação de teste foi desfeita: `banco_conciliacoes` está com
**0 linhas** e a fila voltou a 1.040 pendentes.

## Pendências pequenas (não bloqueiam)

- No detalhe do conciliado, um lançamento de **despesa** aparece como
  `+R$ 1.800,00`. A RPC devolve o valor em módulo; o sinal deveria seguir a
  direção da linha.
- Dois avisos de acessibilidade no console:
  `Missing Description or aria-describedby for DialogContent`. Nenhum erro.

## Três decisões ainda em aberto

- Destino **Cadastros** — existe no banco (`banco_conciliacoes_destino_ck` aceita
  `cadastro` e a `forma_ck` já trata dele), mas não existe na interface. O tipo
  do front é fechado em `"linha" | "extra" | "evo" | "fora"`.
- **Filtro por dia/período** dentro do mês.
- **Escolher a competência** ao classificar — o banco aceita, a tela sempre usa o
  mês da tela.

## Achado de dado (não é defeito de código)

Só **junho/2026** tem DRE preenchido em Rio das Pedras (34 linhas). **Julho tem 5
lançamentos e nenhum faturamento**; os outros meses de 2026 estão vazios. Como as
despesas fixas e os cadastros se aplicam automaticamente a todo mês e a receita
não, o YTD fica distorcido:

- YTD faturamento: R$ 470.366,17 (só junho)
- YTD despesa: R$ 3.024.440,19 (todos os meses)
- YTD resultado: −R$ 2.554.074,02 · margem −543%

Dashboard, Análise e Histórico repetem essa distorção. A Projeção é a única que
avisa: "Base: 1 mês fechado — Jun/2026 · projeção pouco confiável com menos de 3",
e ainda separa o avulso "Venda Elevações Pélvicas (R$ 11.000,00)". Enquanto os
meses não forem fechados, esses três painéis não servem para decisão.

## Estado do extrato

ago/2026 142 linhas · jul/2026 414 · jun/2026 484 = **1.040 pendentes**, zero
conciliados. Meses de mai/2026 para trás continuam vazios, com botão "Importar".
Última sincronização Santander há 6 horas; certificado válido até 21/11/2026.

