---
data: 2026-09-15 14:12 UTC
titulo: A competência do EVO medida na API (competência ago/26 = R$ 215.950,59, fecha ao centavo e concilia com o banco a 0,07 % no crédito), as decisões D3–D25 fechadas, e os mockups finais de Lançamentos em escala real
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado nesta sessão; 4 andaimes novos ignorados pelo git (tela-teste-lancamentos-final, -dre-kpis, -dre-compat, -sonda-evo); 2 referências novas no cofre; nenhuma migration; banco só SELECT (e GET na API do EVO pela sonda, com o usuário logado)
resumo: a sonda do EVO (3 varreduras pelo mesmo cliente da importação) mostrou que `receivingDate` é previsão de liquidação (há «received» com data futura) e que a competência de verdade é `competenceDate` — competência ago/26 em RDP: R$ 240.207,89 bruto, 170 cancelados (R$ 23.272,94 já pagos), R$ 215.950,59 líquido = 205.713,29 recebidos + 10.237,30 não recebidos (todos «Balance due», saldo devedor de cancelamento), liquidando em setembro (C+30); o crédito de cartão do EVO bate com o extrato de agosto em −R$ 154,67 (0,07 %); o débito tem R$ 2.497,20 a mais no banco; taxa real do crédito 2,07 %. Decisões do Gustavo D3 (despesa total = fórmula única), D4 (opção B nos cartões), D1/D25 (`principal`), D2 (D&A digitável até o Care), D5 (duas curvas), D7 (portas por papel), D9 (meses fechados ignorados), D10 (DARF → inss; regime tributário por empresa em Configurações › Unidades), ECAD sai, cabeçalho «clean» como preferência; D26 (regime da receita) recomendada A com fechamento em dois tempos — escolha pendente
area: finance
tipo: registro
---

## O que esta sessão fechou (14/09 à noite → 15/09 de manhã, continuação do registro 1921)

- **As decisões da conciliação (`M4/referencia/DRE_por_Natureza_Conciliacao_com_o_Atual_2026-09-14.md`), respondidas pelo Gustavo:** D3 «Despesa total» = **uma fórmula no motor** (`receitaBruta − resultado`, sem principal e sem CAPEX) · D4 **opção B** nos cartões (Faturamento · Despesa total · Resultado · Margem sobre a receita líquida), com margem de contribuição e EBITDA na escada logo abaixo · D1/D25 cadastro de financiamento aponta para **`principal`**, os 9 gravados migram por update · D2 D&A **digitável** até o Care ter parâmetro de depreciação (valor, data, vida útil por máquina) · D5 Projeção com **duas curvas** (resultado e caixa), o alerta de saldo lê a de caixa · D6 «veremos no mockup» (por ora a última seção de Lançamentos) · D7 as **quatro portas por papel**: entrada extra só em receita; despesa extra e nova linha em deduções/variáveis/fixos/financeiro; nada em D&A e caixa; mover só dentro da mesma natureza; pin só em linha digitável · D9 os 3 meses «fechados» **ignorados** (desenvolvimento, financeiro não usa) · D10 a regra do extrato «PAGAMENTO DARF» **não** vai para `das` — a linha `darf` saiu em 09/09 mas a regra ficou apontando para `imposto`; vai para `inss` depois de medir as 14 linhas; nasce a regra do DAS · D11/D13/D19 ok. Reversibilidade: tudo desenho, nada em `src/` nem em migration — reverter custa zero até a implementação começar.
- **Regime tributário como atributo da EMPRESA (CNPJ), com vigência, em Configurações › Unidades** — hoje Simples, futuro Presumido, Real possível. Cada linha do `SCHEMA` ganha `regimes`; fora do regime a linha não aparece (é o «não se aplica» por unidade resolvido por dado). Molda Deduções (DAS × PIS/COFINS/ISS), um bloco «Tributos sobre o lucro» (IRPJ/CSLL) no Presumido/Real, o sentido da linha INSS (CPP dentro do DAS no Simples) e as regras do extrato.
- **ECAD sai** (não se paga): 59 → **58 linhas**, 11 novas. Corrigido nos 3 andaimes e no desenho do `SCHEMA`.
- **Manutenção** um grupo, manual; Care/Supply como origem futura. **Estofados** volta (`manut_estofado`, saiu em 02/07 no `3e02ca15`).
- **«Serviços & Terceiros»** não é grupo (ITG 1000 e o guia de academia separam por função) — virou **soma atravessada** («Serviços contratados de terceiros (PJ)», 10 linhas em 3 grupos) + filtro «só terceiros» que apaga as outras 47.
- **Estados na tela:** bolinha só onde falta resposta (âmbar em branco, cinza «não tem»); «não tem» é caixa apagada com o texto dentro, digitar desfaz; ação **antes** do valor para o valor alinhar com o total do grupo; o «não tem» é o mesmo selo do CADASTRO.
- **Imóvel:** cadeia de tela de HOJE (linha travada + popover «Cadastros nesta linha» + linha própria por imóvel com travessão); o aninhamento por imóvel que eu desenhei foi descartado. Em Cadastros: **Despesas fixas › Imóveis › [ACADEMIA] [ESTACIONAMENTO] › Locação · IPTU · Seguro** — a aba «Imóvel» por tipo de cadeia sai; espelha a pasta que o worktree `legal-trabalhista` desenhou (registro `2026-09-14_1531`, lá). Renovação anual (IPTU, seguro) = cadastro novo, aviso antes do fim, botão «Renovar» pré-preenchido.
- **Custo do M4:** manter (Vercel, Supabase, Fly, Resend, Meta, Claude para operar) → Administrativo › Sistemas, um cadastro por serviço; desenvolver → **Investimentos (CAPEX)**, amortização de intangível em D&A quando o contador capitalizar; desenvolvedor CLT → Folha, PJ → Sistemas/TI. E a decisão maior: **unidade «Rede»** com rateio declarado — hoje os 59 cadastros estão todos em RDP.
- **Cabeçalho «clean»** (sem o quadrado do ícone, abas de 11 px, mesma superfície): preferência do Gustavo, **não decisão** — é o `AppShell`, toca Finance/Legal/Care; três cascos lado a lado nas três famílias antes de escolher; «Finance» em vermelho sobre `--card` dá 2,76:1 (dívida já em produção).

## Os mockups (andaimes, ignorados pelo git — `.gitignore:57`)

- `tela-teste-lancamentos-final.tsx` — **versão final** de Lançamentos em **escala real**: container 1400, `FinanceMark` + wordmark com a cor do `registry`, barra de período (sem «Com financiamentos»), título de produção, opção B nos cartões, escada 01–10 + abaixo da linha, portas por papel, sub-rótulos, soma de terceiros, três estados, popover de cadastro, caixa. `http://localhost:5173/tela-teste-lancamentos-final`.
- `tela-teste-dre-kpis.tsx` — as três opções de cartões (A escada · B a conta de hoje · C resultado e caixa) renderizadas em Lançamentos e no Dashboard; B escolhida, A era a recomendação.
- `tela-teste-dre-compat.tsx` — comparativo linha a linha lendo o `SCHEMA` real em tempo de execução: **33 iguais · 10 mudam de grupo · 4 ids novos (de 3) · 11 novas · 0 saem**.
- `tela-teste-sonda-evo.tsx` — a sonda da D26 (server fn no próprio andaime, `requireSupabaseAuth` + `has_role admin`, credencial pela RPC `evo_secret_key` como a importação; só somas e contagens; retoma do `nextSkip` em HTTP 500).
- `tela-teste-dre-natureza.tsx` — a versão de discussão, com as etiquetas «vinha de / nova / conferir», mantida como histórico.
- ⚠️ `routeTree.gen.ts` está com «tela-teste» na árvore — fora de qualquer commit (§0).

## ⭐ A D26 — regime da receita — medida na API do EVO (RDP, filial 54, agosto/2026, 15/09)

- **Primeira leitura (errada, minha):** «`dueDate` = faturado». A régua fechou ao centavo (252.833,69 − 18.259,80 cancelados = 234.573,89 = 222.091,59 recebidos + 12.482,30 Expired), mas fechou porque mede a mesma coisa dos dois lados.
- **A documentação (swagger + portal Apidog + central de ajuda, conferida pelo cético):** *Vencimento* é «a previsão do dinheiro cair na conta» (crédito C+30, débito D+1); *Recebimento* «normalmente igual à data de vencimento»; *Competência* «mês a que o recebimento se refere». Cancelar recebível já pago «marca como Cancelado e gera um saldo devedor» (outro recebível, forma «Balance due», `idReceivableFrom`); a API não estorna. Status documentados só por id (1 Opened · 2 Received · 3 Canceled · 4 Overdue); «Expired» = id 4, medido. Para recorrente, vencimento e datas «podem ser alterados a cada tentativa de cobrança» — mês fechado pode andar.
- **Terceira varredura, por `competenceDate` (competência agosto):** 1.802 · **R$ 240.207,89** bruto · cancelados 170 · R$ 24.257,30 (R$ 23.272,94 já pagos) · **líquido R$ 215.950,59 = 205.713,29 recebidos (1.559) + 10.237,30 não recebidos (73)** — fecha ao centavo. **Os 73 não recebidos são todos «Balance due»** (saldo devedor de cancelamento): nenhuma mensalidade original ficou em aberto. Vencimento dessa competência: 1.486 em setembro (R$ 199.603,96), 303 em agosto, 8 em julho, 5 em outubro; recebimento (só recebidos): agosto R$ 13.949,33, **setembro R$ 191.108,96**, outubro R$ 655. Formas: Credit card id 12 (476 · 67.469,86) e id 2 (1.149 · 151.979,50), Debit 64, Deposit 27, Balance due 81 (11.214,50, pago 0), Cash 3, Sales credit 2. Cancelados com `idReceivableFrom`: 133.
- **As três opções:** A competência (`competenceDate`) — Vendas de agosto R$ 215.950,59, inadimplência R$ 10.237,30 como dedução, DRE final no fim de M+1 · B recebido (hoje) — R$ 222.171,59, que é a competência de julho; inadimplência não é dedução · C vencimento — R$ 234.573,89 + Expired 12.482,30. **Recomendei A com fechamento em dois tempos** (parcial no 3º dia útil com «aguardando C+30»; definitivo com o banco de M+1). **Escolha do Gustavo pendente.** Reversível: é o campo que o importador varre (`competenceDate` em vez de `receivingDate`) e um filtro; a tabela `evo_deposit_dump` não muda de forma.

## ⭐ A conciliação de A com o banco (só SELECT: `evo_deposit_dump` × `banco_transacoes`, RDP)

- **Agosto:** crédito EVO `amount_paid` **R$ 208.344,06** (1.601) × banco «PAGAMENTO CARTAO DE CREDITO» **R$ 208.189,39** (65) = **−R$ 154,67 (0,07 %)** · débito EVO R$ 5.794,77 (61) × banco R$ 8.291,97 (39) = **+R$ 2.497,20** · depósito/dinheiro/crédito de venda EVO R$ 1.934,50 sem linha própria · total EVO R$ 216.073,33 × cartões no banco R$ 216.481,36 · fora do EVO: PIX recebido R$ 190.532,94 (43) e TED R$ 130.087,82 (1) — agregadores e empresas do grupo (o `join` por `documento` com `banco_contrapartes` não casou: a contraparte se identifica por outra coluna).
- **O «recebido» do EVO é previsão:** o dump tem recebíveis «received» com `receiving_date` de 15 a 30/09 (futuro). Dia a dia o adquirente credita D+1 em várias datas (05/08 EVO 31.229,66 → banco 06/08 31.047,95; 07/09 feriado EVO 43.325,11 → banco 08/09 48.936,29). No mês, fiel.
- **Setembro até 14/09:** EVO previa crédito R$ 117.461,78; banco creditou R$ 113.641,06 (−R$ 3.820,72, deslocamentos de 11 e 14/09). A competência de agosto se confirma no banco no fim de setembro.
- **Taxa real do crédito em agosto: 2,07 %** (212.596,56 brutos → 208.189,39 no banco) contra 2,00 % assumidos pelo EVO no `amount_paid`. A linha «Taxas de cartão» deveria ser calculada do extrato.
- 🔴 **Débito: o banco recebe R$ 2.497,20 (43 %) a mais do que o EVO conhece.** O Gustavo: «não tem como uma venda não passar pelo EVO» — investigar (próximo passo, ver pendências).

## O seguro

- A outra conversa (Chrome) gravou `M4/referencia/Seguro_Empresarial_Apolices_Pesquisa_2026-09-15.md` (66,7 KB; tabela de 40 campos × 8 leiautes; Lei 15.040 art. 55; Circular SUSEP 642 art. 17; Resolução CNSP 496/2026) e o registro `2026-09-15_0138`. Mudanças no meu gabarito de 11 campos: entram número da proposta, corretor + registro SUSEP, ramo/processo SUSEP, data de emissão (data do documento), LMI por cobertura, `dedutivel` (franquia/POS), forma de pagamento, apólice anterior, atividade/ocupação; «estipulante» sai (0 de 8). A receita de 25 passos e o plano de perfil ficaram no output do workflow, não no cofre — gravar como referência é pendência.
- Decisões do Gustavo sobre o seguro: base = esperar o merge do worktree; papéis apolice/endosso/boleto/comprovante/anexo; parametrizar o cartão do IPTU; `seguros` nasce no `SCHEMA` reestruturado.

## ⚠️ Erros meus nesta sessão

- **Li `dueDate` como faturado** e disse «a D26 fecha por medição» na primeira rodada; a documentação mostrou que vencimento é previsão de liquidação e a régua fechava por construção. Corrigido na mesma manhã com a terceira varredura.
- **Detectei saldo devedor por `paymentType.id === 0`** e por «Saldo Devedor»; a API em inglês devolve «Balance due» com id vazio — a linha mostrou 0 e a forma mostrou 81. Corrigido.
- **Desenhei o imóvel como aninhamento** quando a cadeia de tela de hoje já resolvia; e **bolinha verde em toda linha** e **«não tem» em linha com valor** — os três apontados pelo Gustavo.
- **Recomendei tarifas bancárias em Administrativo** (14/09, já registrado) — a prática (ITG 1000) é financeiro.
- O leitor de código do workflow contou 22 sítios de `calcMonth` em 12 arquivos; o cético mediu **21 em 11** — número de aceite não arredonda.

## ⚠️ Pendências

- **D26: a escolha do regime** (A recomendada) e, com ela, a data de corte do fechamento (parcial no 3º dia útil, definitivo no fim de M+1). Antes: rodar a sonda em **julho** (mês fechado deriva?) e ler os «Balance due» contra o extrato (o dinheiro do cancelado ficou ou voltou?).
- **Investigar o débito** (+R$ 2.497,20 no banco em agosto): dia a dia EVO × banco, D+1 de fim de julho, terminal/adquirente no `complemento`, e se há canal fora do EVO.
- **Confirmar no fim de setembro** que o crédito de setembro no banco fecha com os R$ 191.108,96 da competência de agosto.
- Regime tributário: perguntar ao contador o que a mudança para Presumido faz com INSS/CPP e com as linhas de dedução.
- Gravar como referência: a receita do seguro (25 passos + gabarito revisto), as notas do chat de 14/09; ajustar `INDICE.md` (contagens) e o subíndice.
- As duas apólices reais (academia e estacionamento) para validar o gabarito.
- 🔴 O clone tem arquivos de **outras sessões** não commitados (Kairos/DIMEP, seguro do Chrome) — a leva de commit desta sessão é: registros 1730, 1921 e este; `INDICE.md`; as 2 referências da DRE. Nada do Kairos, nada do seguro, a menos que o Gustavo junte.

⏳ Nada implementado no Finance real. Nenhuma migration. Nenhum commit.
