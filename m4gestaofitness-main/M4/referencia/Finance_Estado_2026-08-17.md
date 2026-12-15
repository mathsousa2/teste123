---
tipo: referencia
area: finance
---

# M4 Finance — estado em 17/08/2026

Dia longo. Publicado: correções do motor de amortização, tela de quitação, capitalização
com TR, conserto do gateway de IA, separação dos exports e contenção do custo da API.

---

## 0. Coisas que NÃO são problema (leia antes de "consertar")

Passei horas hoje tratando três coisas como defeito. Nenhuma era.

**`unit_id = rdp` nos oito contratos está CERTO.** A dívida é economicamente da Rio das
Pedras; os outros CNPJs (ACADEMIA ARICANDUVA LTDA, ACADEMIA X 4 LTDA, INDUSTRIA E
COMERCIO DE PANIFICACAO ROSA) foram apenas o **veículo para tomar o crédito** — "foram
alavancados em outros CNPJs nossos", nas palavras do Gustavo. O titular no documento do
banco também está certo, porque quem assina é o CNPJ que tomou.

**Consequência:** quando o Orion responde que *Aricanduva não tem cronograma de
financiamento*, ele está certo de verdade — Aricanduva não deve nada. Não é bug.

**A parte de cada sócio na dívida NÃO deve ser calculada.** Decisão explícita do Gustavo
em 17/08: "não quero que divida a participação dos sócios na dívida, quero que fique do
jeito que está". Não acrescentar isso ao PDF do investidor nem a tela nenhuma.

**A unidade grudar na conversa do Orion é comportamento desejado.** Uma pergunta de
follow-up herda a unidade da anterior. Foi avaliado e mantido a pedido dele.

---

## 1. O defeito de fundo: duas taxas na mesma conta

O motor **descontava** pela taxa implícita no cronograma e **escolhia** o contrato pela
taxa registrada no cadastro.

| contrato | cadastrada a.m. | implícita a.m. |
|---|---|---|
| CDC Life Fitness | 1,85% | 1,9121% |
| CDC X4 | 1,57% | 1,6227% |
| CDC Total Health | 1,56% | 1,6124% |
| CDC Aricanduva 370K | 1,56% | 1,6123% |
| CDC Aricanduva 815K | 1,53% | 1,5814% |
| CDC Movement | 1,43% | 1,4780% |
| **FGI 600K** | **1,60%** | **1,1320%** |
| **FGI 2 Milhões** | **1,42%** | **1,1408%** |

Nos seis CDC o Santander desconta ~0,05 p.p. **acima** do registrado; nos dois FGI, muito
**abaixo**.

### Como a taxa implícita é obtida

`saldo_atual` de cada parcela é seu valor presente. Parcelas consecutivas diferem por um
mês de desconto:

```
saldo_atual[j] / saldo_atual[j+1] − 1 = taxa mensal do banco
```

**Mediana** de todos os pares (30 a 46 por contrato), não média — ignora arredondamento e
parcela parcial. Descarta razões fora de (0; 5% a.m.], exige ≥ 4 pares, senão cai para a
cadastrada. Retorna **fração**, não percentual.

### Corrigido

- `amortizacaoSim.ts` — `maior_taxa` passou a ordenar pela mesma taxa do `custoDe`.
  Desempate por vencimento mais distante antes do `localeCompare` de UUID.
- `amortizacaoLote.ts` — deixou de duplicar a lógica.
- `amortizacaoCalc.ts` — abriga `taxaImplicitaMensal`, `TAXA_IMPLICITA_MAX` e
  `custoDaParcela`, **fonte única** do preço de comprar uma parcela. Simulador, lote,
  prévia e gravação passam por ela. Antes, o "Distribuir" precificava pela implícita e a
  prévia/gravação pela cadastrada: o usuário distribuía achando que comprava 6 parcelas e
  a linha ao lado mostrava 2.
- `criteriosTexto.ts` — descrevia dois critérios errado e alimentava o Orion. Agora deriva
  de `ESTRATEGIAS`.

### Efeito

`escolherEstrategiaPadrao()` passou a eleger `maior_taxa` em vez de `menor_saldo`:
**R$ 662.114,37 → R$ 673.947,80. R$ 11.833,43 recuperados.**

Verificado ao vivo depois: perguntado sobre 120 mil/mês, o Orion escreveu sozinho
*"Neste aporte, 4 critérios quitam em Março/2028 — usei 'Aliviar a parcela' porque é o
mais barato entre eles"*. É a correção rodando em produção.

---

## 2. Conferência cega contra motor independente

Motor em Python fora do Lovable (`/home/claude/sim2/`), mesmo cronograma, rodado sem que
o agente soubesse o esperado.

| | motor do app | motor independente |
|---|---|---|
| linha de base | mai/2030 · R$ 6.303.989,55 | mai/2030 · R$ 6.303.989,55 |
| maior taxa | R$ 5.630.041,75 | R$ 5.630.041,76 |
| menor saldo | R$ 5.641.875,18 | R$ 5.641.875,18 |

As duas divergências têm causa conhecida: "economizar mais" porque eu ranqueava por
desconto absoluto e o app por retorno por real (o do app é melhor); "quitar mais rápido"
por R$ 608,89 de desempate.

**Regra que funcionou e deve continuar:** o agente nunca recebe o número que precisa
acertar. Ele reporta o que saiu. Duas vezes hoje ele reportou divergência em vez de
ajustar — e nas duas ele estava certo e eu errado.

---

## 3. Capitalização e TR

| contrato | valor de face |
|---|---|
| FGI 2 Milhões | R$ 300.000 |
| FGI 600K | R$ 60.000 (**cadastrado em 17/08 — estava zerado**) |

**Regra, confirmada pelo contrato:** o título só é resgatado quando o contrato é **quitado
por inteiro** — amortização parcial não libera nada. Resgatando na quitação antecipada,
volta pelo **valor de face, sem correção**. Indo até o fim do prazo original, volta
**corrigido pela TR**. Os títulos **não ficam aplicados**.

Como cada título está preso ao seu contrato, os dois têm datas de resgate diferentes.

### Números (cenário R$ 170.000/mês, quitação Dez/2027)

| | |
|---|---|
| Juros evitados | R$ 889.347,11 |
| Capitalização não corrigida | −R$ 23.138,76 |
| **Economia líquida** | **R$ 866.208,35** |

A correção perdida **não muda** com a data de quitação — o vencimento original dos títulos
é fixo. O que muda é a vantagem de receber antes: **R$ 47.329,66** em valor presente neste
cenário.

### TR

`TR_MENSAL_PREMISSA = 0.0017` (0,17% a.m.; acumulado 12 meses = 2,02%).

**É premissa, não fato.** A TR sai da TBF com redutor `R = a + b × TBF`, `a = 1,005` fixo —
esse piso é o que a impede de ficar negativa, e é por isso que ela ficou **exatamente zero
de 2017 a 2021**. O erro só cai para um lado: se a TR desabar, a perda vai a zero e quitar
fica ainda melhor.

**Ponto de virada:** esperar só compensaria com correção acima de ~0,42% a.m. Se algum dia
aparecer nas Condições Gerais uma taxa de juros mensal por cima da TR acima de ~0,25% a.m.,
a conclusão inverte. Hoje não há.

---

## 4. Tela de quitação e convenção de valor presente

Rota `/finance/quitacao`. Chama `simularAmortizacao` + `resumoQuitacao` e **só apresenta** —
a única aritmética nela é largura de barra em pixel. O item 8 original pedia PRICE e
`saldo = saldo + juros − pagamento`, o que contradiz o negócio: aqui a amortização
**compra parcelas futuras pelo valor presente** e as elimina.

`vantagemVPNoMesBase` — "valor presente" sem dizer **presente em qual data** não significa
nada. Três bases razoáveis davam R$ 25.488 / R$ 31.714 / R$ 33.420. A base é o **mês base
da simulação**, o nome do campo carrega isso, a nota escreve a data por extenso, e há teste
que quebra se alguém trocar a base.

---

## 5. Orion — o gateway engolia os eventos terminais

Uma pergunta caiu em degradação com mensagem opaca. Capturando o stream cru, dentro de um
HTTP 200 vinha:

```
{"type":"error","error":{"type":"insufficient_quota",
 "code":"credit_balance_exhausted","message":"You have no credits remaining..."}}
{"type":"response.failed", ...}
```

O laço de SSE tratava só `output_text.delta` e `completed`, **descartando em silêncio**
`error`, `response.failed` e `response.incomplete`.

**Lição de método: capturar o stream cru ANTES de teorizar.** Levantei duas hipóteses (a
limpeza da saudação; `response.incomplete`) e as duas estavam erradas.

- `falhas.ts`: `MotivoFalhaIA = "incompleto" | "provedor" | "resposta_invalida" | "rede"`,
  texto próprio por motivo, motivo real gravado em `finance_ia_perguntas.erro`.
- Roteador com `max_output_tokens: 3000` e `reasoning: { effort: "low" }`. Uma repetição
  **só** quando o motivo é `incompleto`.
- Frases órfãs corrigidas em três lugares (degradação, `TEXTO_ORION_DESLIGADO`, mensagem de
  invariante) — todas prometiam a lista de atalhos, removida com as caixas de sugestão.
- JSON de Zod não chega mais na tela.
- **Saudação da tela vazia ≠ resposta ao cumprimento.** São duas coisas e uma limpeza minha
  fundiu as duas. A tela abre com saudação por horário e nome ("Boa tarde, Gustavo"),
  centralizada verticalmente; a frase de identidade é a resposta a quem digita "olá". Há
  teste travando os dois.

**Roteador 178/178**, incluindo 6 casos de unidade em linguagem natural.

---

## 6. O custo da API — onde o dinheiro foi

| | |
|---|---|
| 36 perguntas reais do Gustavo, 11 a 17/08 | **≈ US$ 0,30** |
| Suíte de roteador rodando em **todo build** | o resto do saldo |

~172 chamadas pagas por build; num único dia, oito builds, ~1.400 chamadas reconferindo
prompt que não mudou. E cada chamada era do jeito mais caro possível: modelo de raciocínio
**sem teto de saída e sem limite de esforço**, com raciocínio cobrado como saída a
US$ 30/M. Estimativa: **US$ 4 a 8 por rodada**. R$ 100 ≈ US$ 18 — três a cinco rodadas
consomem o saldo.

### Contido

- Teto e esforço baixo (publicado). Consumo medido depois: 1.254.843 de entrada (**93% em
  cache**) e 12.270 de saída — ~69 tokens de saída por caso.
- `scripts/roteador.baseline.json` guarda o hash do prompt montado e, por caso, o hash do
  caso e a decisão aprovada. **Rodada com tudo igual termina em zero chamadas.**
- `ROTEADOR_FORCAR=1 bun run test:roteador` força tudo.
- Cabeçalho do script avisa que a rodada completa gasta dinheiro real.

**Duas contas separadas:** Lovable paga o agente que constrói; OpenAI paga o Orion. Acabar
uma não é acabar a outra.

---

## 7. Exports — três documentos, três lugares

O `Exportar` ficava no card "O que fazer este mês" mas gerava o plano inteiro. Descolado:

| onde | botão | o que é |
|---|---|---|
| cabeçalho do simulador | Plano completo (PDF) | estudo, para sócio e investidor |
| cabeçalho do simulador | Plano completo (Excel) | as três abas, intactas |
| card "O que fazer este mês" | Ordem para o banco (PDF) | só o mês, uma página por contrato |

**A ordem é por parcela, não por valor.** O custo de cada parcela sobe todo dia; se a ordem
citar um número e o banco processar dias depois, aquele valor compra menos parcelas. Exemplo
real: 4 parcelas do CDC Aricanduva 815K custam R$ 45.360,09 hoje e R$ 45.598 em dez dias —
faltariam R$ 238 e viriam três em vez de quatro. Pedindo as parcelas, o resultado é exato e
quem apura é quem cobra. Isso também torna a conferência do comprovante um sim/não.

Conteúdo da ordem: identificação do contrato (titular, CNPJ, banco, agência, conta, nº),
tabela **só com parcela e vencimento**, pedido de apuração na data, pedido de redução dos
encargos proporcional (que **não é automática** no CDC empresarial), bloco do **solicitante**
para assinar e bloco do protocolo do banco. Testes por **asserção negativa**: nenhuma palavra
de estudo, nenhum valor em reais.

O PDF do plano abre com a resposta, depois o que custa (com a frase *"o aporte não é
despesa: é distribuição adiada"*), o que volta, a escada de liberação de caixa, "Por que essa
ordem", as ressalvas, e os anexos no fim. O Anexo C (matriz contrato × mês) saiu do PDF —
dezenove colunas não cabem em A4 — e ficou só no Excel, com uma linha dizendo onde encontrar.

---

## 8. O estado "aguardando o banco" — desenhado, NÃO construído

Hoje `registrarAmortizacaoLote` marca as parcelas como quitadas **na hora**, antes de o banco
executar. Entre o pedido e a execução o app afirma um pagamento que não aconteceu, e uma
divergência (tarifa, data, parcela a menos) só aparece na próxima importação do PDF.

Combinado com o Gustavo, a construir:

- `financiamento_amortizacoes` ganha `status` (`enviada` / `confirmada`); linhas existentes
  entram como `confirmada`. Guardar o **pedido** separado do **executado**.
- Parcelas da ordem ficam **reservadas**: não podem ser oferecidas numa segunda ordem, mas
  **continuam contando no saldo devedor**. O saldo não cai até a confirmação.
- Cartão "aguardando o banco" com contador de dias.
- Diálogo de confirmar já preenchido com o pedido — um clique se o banco fez igual.
- Na reimportação, se as parcelas reservadas sumiram, o app sugere confirmar.

`financiamento_planos` existe e está **vazia** — é a tabela do plano vigente e hoje o
resultado do simulador morre na tela.

---

## 9. Aberto

- **Limite de gasto e alerta na OpenAI** — `platform.openai.com` → Settings → Limits.
- **CNPJs dos titulares** — `titular_cnpj` está nulo nos oito; a ordem do banco sai sem.
- **`RESEND_WEBHOOK_SECRET` e o webhook** — 17 e-mails na vida do Finance, **zero** com
  confirmação de entrega. Também SPF/DKIM/DMARC. Item zero do fluxo para sócios-investidores.
- **Fluxo de e-mail para sócios-investidores** — fechamento de mês, distribuição, dívida
  trimestral, eventos de amortização. Disparado pelo fechamento, nunca por data.
- **O mesmo número em três lugares** — card do simulador, tela de quitação e PDF calculam o
  retorno e a economia separadamente e já divergiram (30,8% vs 30,0%; R$ 889.347 vs
  R$ 866.208). Há ajuste em curso e um teste pedido para travar os três.
- **Animações do Orion** — cinturão a 19px para espera; constelação a ~118px na abertura.
  Verificar se `OrionLoading` foi ligado no chat.
- Tempo de resposta do Orion variou de 18 a 70 segundos; não há nada na tela avisando.
- 25 vulnerabilidades de dependência, nunca examinadas.

---

## 10. Restrições permanentes

- A chave da OpenAI nunca aparece no chat; é cadastrada por ele no cofre do Lovable.
- **Nunca apertar "Try to fix all"** no painel de segurança do Lovable — reescreve RLS e
  permissões de função sem supervisão.
- O modelo **nunca** escreve definição financeira; glossário à mão, termo desconhecido é
  recusado.
- O agente **nunca** recebe o número que precisa acertar.
- **Não derrubar `_backup_extras_rdp_20260810`** — 9 das 56 linhas não existem mais em
  `extras`. Conferido em 17/08: 56 linhas intactas, acesso agora só `service_role`.

