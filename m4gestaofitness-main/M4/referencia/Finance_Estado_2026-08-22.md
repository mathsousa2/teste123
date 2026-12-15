---
tipo: referencia
area: finance
---

# Finance — estado em 22/08/2026

Fim da rodada do dia. Este é o documento para ler primeiro na próxima.

Protótipo da conciliação: https://claude.ai/code/artifact/cada98b2-6dc1-402f-bb19-cdd3c54dd335
(189 asserções na suíte Playwright, 27 testes embutidos na própria página)

---

## O que está em produção

- **Worker do banco na Fly.io**, rodando 06:10 todo dia. Primeira carga em 21/08:
  77 lançamentos gravados, segunda execução 0 novos / 77 repetidos — dedupe
  provado com dinheiro real. Certificado autodeclarado: vence 21/11/2026.
- **Tela de saúde** em `/finance/integracao-banco`, verde.

## O que foi decidido hoje (22/08) — só protótipo, nada em produção

1. **Despesa extra em lote**: agrupar num só ou um cadastro para cada.
2. **Desfazer**, inclusive em lote — uma entrada por ação, e desfazer desaprende.
3. **Memória visível**: regras legíveis (não modelo), 2 confirmações antes de
   virar automática, `bate com cadastro` e `despesa extra` nunca automatizam.
4. **Selecionar por semelhança**, usando a mesma chave da memória.
5. **A pergunta muda com a direção do dinheiro** — entrada e saída têm opções
   diferentes.
6. **Somar ou substituir** quando a linha já tem lançamento; valor idêntico
   dispara alerta de duplicidade.
7. **Divergência de valor**: fixa (só neste mês / deste mês em diante) e cadastro
   (lançar a diferença na linha). Financiamento não se corrige por conciliação.
8. **Detalhe da linha do DRE**: abre e mostra de que o número é feito, com
   "tirar" por lançamento.

Detalhes em `Conciliacao_Memoria_Lote_e_Desfazer_2026-08-22.md`,
`Motor_DRE_Regras_Conferidas_2026-08-22.md`,
`Repasses_GymPass_TotalPass_CNPJ_2026-08-22.md` e
`Conciliacao_Divergencias_e_Escopo_2026-08-22.md`.

## Duas correções minhas que valem lembrar

- O manual **não substitui** cadastro de linha — **soma**. O protótipo estava
  errado, o app sempre esteve certo.
- O EVO **só escreve `vendas` e `taxas`**. GymPass e TotalPass ele nunca escreve
  (`LINHAS_SEM_EVO`). Não existe conferência cruzada com o EVO nessas duas linhas:
  o banco é a **única** fonte.

---

## Para fazer

### Pode ser feito agora, sem depender de nada
- **Lançar agosto da RDP**: GymPass **130.087,82** (TED, CNPJ 15.664.649/0001-84)
  e TotalPass **133.511,46** (PIX, CNPJ 27.059.627/0001-74).
- **Ligar para a Enel**: dois débitos de **20.331,71** em 17/08, nenhum é estorno,
  os dois são débito.

### Decisões que são suas
- **Competência × caixa** na baixa por vencimento. O motor está "certo por
  acidente" até isso ser decidido. Puxa junto a questão do lançamento de 01/09
  que pertence a agosto.
- **Fechar julho no DRE** de ARI e TAI.

### Trabalho técnico
- **Carga histórica** de julho e agosto — uma janela por mês, **nunca partir um
  dia** (o `ocorrencia` é calculado dentro do lote). Resolve a coincidência dos
  R$ 7.380,04 entre a janela 17–21/08 e o ensaio de 01–21/08.
- **Investigar** `/finance/lancamentos` de maio/2026 na RDP: Faturamento R$ 0,00
  na tela, com vendas 200.850,19 / gympass 129.867,22 / totalpass 128.648,76 no
  banco. Despesas conferem — a tela lê o mês certo e perde a receita.
- **Verificar se `upsertEntry` aceita valor negativo** — necessário para "lançar a
  diferença" quando se paga menos que o previsto.
- **Estreitar `evoAplicarNoDre`**: o servidor valida
  `rowId: z.enum(["vendas","gympass","totalpass","taxas"])` e aceitaria escrever
  as duas linhas que o EVO não deveria tocar. Só o cliente impede hoje.
- **Dívidas já registradas**: falha de Postgres no worker não deixa rastro fora do
  log da máquina; `banco_sync_execucoes.erro` guarda trecho cru de corpo HTTP e é
  renderizado no admin (sanitizar); DDL das funções `banco_*` não está versionada
  no repositório do Lovable.

### Protótipo — desenhado, não construído
- Mês como contexto (`‹ ›`) e busca que atravessa meses, só leitura.
- Editar nome/grupo de uma despesa extra depois de criada.
- Busca inversa: abrir um cadastro e perguntar quais lançamentos somam ele.
- Regra por valor além de por chave.
- Contar meses seguidos fora da faixa para sugerir nova vigência de fixa.
- Estorno de despesa (crédito que reduz linha de despesa) não tem destino hoje.

### Ideia do Gustavo para o módulo de RH
Cadastro de funcionários vira **identidade** na conciliação — mesma natureza da
regra por CNPJ, e é a única forma de separar as 11 linhas de Folha & Pessoal a
partir do extrato. Piso e salário mínimo: **alertar com vigência, nunca corrigir
sozinho**. Dado sensível, precisa de controle de acesso próprio.

