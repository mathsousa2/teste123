---
tipo: referencia
area: finance
---

# M4 Finance — estado em 21/08/2026

Dia longo. Quatro frentes: a tela do EVO, a baixa de parcela por vencimento, um bug de
dinheiro no importador, e o começo da integração bancária. **Tudo publicado**, exceto onde
dito o contrário.

---

## 1. O bug que estava errando dinheiro — R$ 96.795,86

O `LancarEvoDialog` mostrava **R$ 126.967,11** de vendas para julho da Rio das Pedras. O
valor certo é **R$ 223.762,97**.

Causa: **o teto de 1.000 linhas do PostgREST.** O dump de julho tem 1.732 linhas; a leitura
não paginava, então trazia as primeiras mil — exatamente 998 de cartão de crédito + 2 de
depósito — e somava só elas. Esse teto já tinha sido consertado no `evoDumpStatus`, com
comentário no código explicando o porquê, mas **a correção nunca chegou nas leituras que
calculam valor**.

Eram três lugares, não um:

1. `evoImportPreview` → `lerDump()` — alimenta `lineTotals` e `totalFees`, que o
   `evoAplicarNoDre` grava em `monthly_entries`. **Este ia para o DRE.**
2. `evoConferencia` → consulta `sales` — 1.871 linhas de vendas em julho, também truncada.
   É a "segunda opinião" que o diálogo usa para comparar competência com caixa.
3. `evoConferencia` → consulta `dumps` — alimenta `unidadesSemDump`; podia dizer que uma
   unidade não tinha dump quando tinha.

Corrigido com um helper único de leitura paginada, usado nos três, com teste que trava o
comportamento em mais de 1.000 linhas.

**Julho não chegou a ser lançado** — o DRE ainda para em junho nas três unidades. Foi sorte
de tempo.

---

## 2. Retomada idempotente

`importarRecebimentos` e `evoDumpSales` só faziam `DELETE` quando `startSkip === 0`; em
continuação apenas acrescentavam, **sem índice único**. Clicar "Continuar de onde parou"
duas vezes duplicava linha em silêncio.

Conferido antes: zero duplicatas e zero `id_receivable` nulo nas duas tabelas. Criados
índices únicos em `(unit_id, id_receivable)` e os `insert` viraram `upsert`. Repetir uma
continuação passou a ser inofensivo — **pré-requisito para qualquer automação em laço.**

---

## 3. A tela do EVO virou um caminho numerado

Queixa do Gustavo: *"não está muito intuitivo, talvez porque eu não tenha decorado ainda
pra que cada um serve"*. Não era memória. Eram **seis botões de peso igual misturando três
naturezas** — configurar, diagnosticar e mexer em dados — e dois rótulos que mentiam:

- **"Prévia faturamento" não era prévia.** Sem dump do mês, ela rodava a importação
  inteira: `DELETE` + `INSERT` em `evo_deposit_dump`, o mesmo trabalho do botão de importar.
- **"Baixar vendas" não baixava arquivo nenhum**, e o `evo_sales_dump` não alimenta valor
  nenhum do DRE.

Agora são **4 passos numerados**, uma ação principal por passo, com o custo escrito ao lado
(requisições e tempo). Diagnóstico e vendas viraram link dentro do passo a que pertencem.
O passo 4 fica **desabilitado sem dump**, com *"Importe os recebimentos primeiro (passo 3)"* —
e o servidor recusa (`somenteDump: true`), então a prévia não importa mais escondido.

Confirmações com contagem antes das duas ações destrutivas. `title` do diagnóstico corrigido
de 13 para 16 requisições, com spinner. Período saiu dos rótulos dos botões.

A trava global de `ocupado` continua exatamente como estava — ela é correta.

**Estado dos dumps:** só a RDP tem julho de recebíveis. **Aricanduva e Taipas nunca foram
importadas** — e recebível é o que alimenta o DRE.

---

## 4. Baixa de parcela por vencimento — construída

Decidida em 20/08, construída hoje. Quatro parcelas de agosto venceram depois da posição do
banco (05/08) e continuavam contando como dívida: **R$ 94.950,53** a mais.

**Regra inegociável: derivar na leitura, nunca gravar `status = 'paga'` por presunção.**
Nenhum `UPDATE`, nenhuma migração. A presunção some sozinha quando o PDF novo chega.

Uma parcela é presumida paga quando, junto: contrato ativo · `status = 'a_pagar'` ·
`vencimento > saldo_devedor_em` (estritamente) · `vencimento <= hoje`. Sem
`saldo_devedor_em`, não presume. `hoje` é calculado no servidor em **America/Sao_Paulo** —
`toISOString()` daria a data em UTC e depois das 21h presumiria cedo demais.

| | antes | depois |
|---|---|---|
| Saldo devedor | 4.884.408,66 | **4.789.458,13** |
| Falta pagar | 6.303.989,55 | 6.208.606,52 |
| Juros futuros | 1.419.580,89 | 1.419.148,39 |
| **Total do compromisso** | 8.029.318,87 | **8.029.318,87** |

O compromisso não se move porque uma parcela foi paga — o "a pagar" cai e o "já pago" sobe
pelo mesmo valor. Travado por teste.

Subtrai-se `saldo_atual` (94.950,53), não `amortizacao` (51.826,27): no banco vale, contrato
a contrato, `Σ saldo_atual das a_pagar = saldo_devedor`.

**Dois freios, porque presunção sem limite vira mentira:**

- **45 dias** de posição do banco → aviso em âmbar na tela.
- **90 dias** → o contrato **para de presumir** e volta ao número cru. Isso reacende
  sozinho a trava de fechamento para ele — o app para de disfarçar e pede o PDF novo.

O Orion passou a declarar quando o número é estimado, e a ressalva antiga dele — *"o status
das parcelas vem do documento, não do calendário"* — foi reescrita, porque tinha virado
mentira no mesmo commit.

**Aberto:** o retrato congelado (`dividaCongelada`) continua gravando a posição confirmada
do banco, sem a presunção. Decidir se muda.

---

## 5. Integração bancária — certificado, aplicação e sonda

**Certificado A1 e-CNPJ chegou**, da ACADEMIA RIO DAS PEDRAS LTDA (58.158.083/0001-21),
válido até **21/11/2026**. Passa em todos os requisitos do banco, inclusive o eliminatório
que não constava em documento nenhum: *"não aceitamos certificados emitidos via CPF"*.

**Chegou com a senha no nome do arquivo.** Nome de arquivo entra em Spotlight, Time Machine,
iCloud e captura de tela. Renomeado para `rdp.pfx`; a senha também foi parar no
`~/.zsh_history` e o histórico foi limpo. **Tratar essa senha como queimada** — reexportar
com senha nova antes de ir para o Vault.

**Aplicação criada** no sandbox (*M4 Finance Extrato Sandbox*), ativa, vinculada à empresa.

**A sonda** rodou cinco vezes. Resultado detalhado em
`Santander_Sonda_Resultado_2026-08-21.md`. Em resumo: **mTLS, token e as três rotas de
consulta funcionam; o Big Volumes não existe no sandbox; e o sandbox é enlatado** — devolve
resposta idêntica para identificador falso, banco inexistente e qualquer janela de datas.
Então a canalização está provada e a semântica não.

**Alcance do certificado atual: 2% da dívida.** Os oito contratos estão em quatro titulares
e quatro contas de débito:

| titular | contratos | saldo | % |
|---|---|---|---|
| Panificação Rosa | FGI 2 Milhões, FGI 600K | R$ 2.623.139,90 | 53,7% |
| Academia Aricanduva | 4 CDCs | R$ 1.895.956,22 | 38,8% |
| Academia X4 | CDC X4 | R$ 266.177,21 | 5,5% |
| **Academia Rio das Pedras** | CDC Life Fitness | **R$ 99.135,33** | **2,0%** |

Para confirmação de amortização em produção vai precisar dos certificados de Aricanduva e
X4. Panificação Rosa **não está** em "Minhas empresas" do portal — conversa à parte.

---

## 6. Aberto

- **Fechar julho no DRE** nas três unidades. RDP já tem o dump; ARI e TAI precisam importar.
  GymPass e TotalPass continuam à mão (junho: R$ 258.515,98 só na RDP).
- **F7 — `evo_credentials.secret_key` em texto puro.** Pré-requisito declarado para qualquer
  credencial bancária entrar. Não mudou.
- **Tabelas `banco_*`** — desenhadas em 20/08, nunca aplicadas. Agora dá para modelar com a
  forma real da resposta.
- **Pergunta ao banco** sobre o Big Volumes e a massa de teste, junto com as três de
  produção (V1 ou V2, tarifa, um contrato ou três).
- **Aricanduva e Taipas sem `evo_branch_id`** — o filtro roda num palpite (14 e 13). A
  primeira importação revela o número certo pela linha "Filiais encontradas".
- **"Titular ≠ unidade"** nos oito contratos e `titular_cnpj` nulo em todos.
- **Participações fora de 100%** — Aricanduva 132%, RDP 160% com João Pedro suspenso.
- **Aviso de 45 dias olha só a posição mais antiga** — hoje os 8 têm a mesma data, mas
  depois da primeira reimportação parcial um contrato envelhecendo no meio não aparece.
- **Códigos de recuperação de dois fatores** em texto puro em `~/Downloads`.

---

## 7. A regra que este dia deixou

**200 não é prova. Prova é o falso ser recusado.**

Duas vezes hoje eu concluí com confiança e estava errado: primeiro dizendo que o banco
estava bloqueando quando o erro era meu, depois declarando os endpoints confirmados sem
rodar um controle negativo — com o sinal na própria tela, dois identificadores diferentes
devolvendo o mesmo saldo. As duas vezes quem segurou foi o Gustavo, com *"vai que você
errou novamente"*.

Vale para o resto do módulo: toda vez que uma medição confirmar o que se esperava, rodar o
caso que **deveria** falhar antes de acreditar.

