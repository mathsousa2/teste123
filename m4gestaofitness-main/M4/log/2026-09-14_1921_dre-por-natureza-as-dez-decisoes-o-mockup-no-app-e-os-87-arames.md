---
data: 2026-09-14 19:21 UTC
titulo: A DRE por natureza ganha dez decisões do Gustavo, um mockup DENTRO do app (tela-teste-dre-natureza), e a medição dos 87 testes que cravam ids do SCHEMA
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado nesta sessão (o registro 1730, a linha do índice, este arquivo e o andaime ignorado pelo git vivem só na árvore); nenhuma migration; nada no banco
resumo: base medida em pasta limpa (15ffe9ce: tsc 0, 92 arquivos/1219 testes); 19 arquivos importam o schema, FINANCING_GROUP_ID/REVENUE_GROUP_ID têm 0 importadores; 87 testes em 11 arquivos cravam ids e 3 em auditoriaDre congelam o defeito de calcMonth; pesquisa com fontes (CVM 156, ITG 1000, NBC TG 1001) fixou tarifas bancárias FORA do EBITDA — eu tinha recomendado o contrário; dez decisões do Gustavo gravadas no mockup, que roda no app com componentes reais e revelou que Tailwind v4 não gera classe para arquivo ignorado pelo git
area: finance
tipo: registro
---

## O que esta sessão fechou (14/09, continuação do chat do claude.ai)

- **O registro do chat entrou no cofre** como `2026-09-14_1730_dre-por-natureza-caixa-que-nao-fecha-e-o-finance-sem-uso.md`, byte a byte igual ao colado (só o `data:` — o contêiner do chat dizia 21:15Z, o Mac dizia 17:30 UTC) e com linha no `INDICE.md`. As **notas da conversa** (`2026-09-14_dre-por-natureza_notas-da-conversa.md`, com as consultas SQL) continuam fora do repo — gravar em `M4/referencia/` depende do Gustavo.
- **Pesquisa → avaliação dos 8 grupos / 46 linhas → mockup**, na ordem que ele pediu. O mockup é a rota descartável `src/routes/tela-teste-dre-natureza.tsx` (ignorada pela `.gitignore:57`), com `KpiCard`, `MoneyInput`, `Table`, `Popover` e `Button` reais e os tokens do app — não HTML solto, como manda a `design-m4`. URL local: `http://localhost:5173/tela-teste-dre-natureza`.
- **Os dois artifacts do chat** (DRE + caixa; tela de lançamentos) ficaram para trás: paleta própria (`#0A0A0A`, `#4FA97A`, raio 2 px, sem mono), sem componentes do app — exatamente o que a `design-m4` chama de desenho, não mockup. Lidos e absorvidos; não são mais referência.

## A base, medida antes de qualquer coisa (régua do §1)

- `HEAD` **15ffe9ce**, ramo `saldo-e-contrapartes`.
- `bunx tsc --noEmit` na árvore: **2 erros**, os dois em `src/routes/tela-teste-mes.tsx:39,:48` (andaime ignorado pelo git). Em pasta limpa (`git archive HEAD | tar -x`, `bun install --frozen-lockfile`): **0 erros**.
- `bunx vitest run --root . --dir src` na pasta limpa: **92 arquivos, 1219 testes, 1219 passando** (3,70 s) — bate com o CLAUDE.md.
- `grep -c "tela-teste" src/routeTree.gen.ts`: **169** na árvore (arquivo `M`), **0** em `HEAD`. O dev server regenerou o arquivo com a rota nova (`+274` linhas); continua fora de qualquer commit.

## `src/lib/finance/schema.ts` (242 linhas), lido inteiro

- `calcMonth` lê `entries[]` por id cravado em **2 lugares**: `:213` (`investimentos`) e `:216` (`amortizacao_extra`). `sumGroup` lê chaves derivadas (`__g_${group.id}` em `:188`, `cr.id` em `:191`, `r.id` em `:196`).
- `MonthSummary` (`:172–183`): **10 campos** — receita, despesaOp, financing, amortExtra, despesaTotal, saidaCaixa, resultadoOp, resultadoLiq, margem, byGroup.
- Importadores (grep de `import {…} from …schema`, multilinha incluído): **19 arquivos rastreados** (16 app + 3 testes) + 1 andaime. `SCHEMA` 15 + 1 · `calcMonth` 12 · `sumGroup` 3 (`export-data.ts`, `conciliacao.tsx`, `lancamentos.tsx`) · `MonthSummary` 1 (`ia/invariantes.ts`, só tipo) · **`FINANCING_GROUP_ID` e `REVENUE_GROUP_ID`: 0 importadores** — exportações mortas em `schema.ts:167–168`.
- Contagem conferida por extração: rec 3 · pessoal 11 · encargos 4 · ocup 8 · manut 3 · mkt 3 · oper 10 · naoop 4 = **46 linhas, 8 grupos**.

## Os arames — quatro réguas, porque contam coisas diferentes

- **Os números 8 e 46: 1 teste** — `destinoDoCadastro.test.ts:22`.
- **Lêem o SCHEMA sem literal** (quebram por sobreposição/órfão, não por renomear): **3** — `destinoDoCadastro.test.ts:15`, `:27`; `fonteHistorico.test.ts:85`.
- **Id cravado dentro do bloco `it`**, contado contra o JSON do vitest (não por `grep "it("`): **87 testes em 11 arquivos** — destinoDoCadastro 30 · sugestoes 13 · fonteHistorico 10 · fonteCadastro 9 · balde 8 · auditoriaDre 6 · integrations/evoFormas 5 · conferenciaEvo 3 · fonteContraparte 1 · ordem 1 · integrations/bancoSaude 1 (este congela o prefixo `__g_`, não um id). ⚠️ A primeira contagem deu 88: `bancoSaude:211` usa `"evo"` como DESTINO de conciliação, não como id — falso positivo pego por leitura, não por grep. Fora da conta, também por leitura: `legal/contagem:74` (`royalties` é campo de gabarito), `legal/correcao:78` e `legal/legalPuro` (`aluguel`/`iptu` são categoria do Legal; `correcao.server.ts:5` diz que o Legal nunca grava `row_id`), `bancoSaude:256–302` (texto de busca).
- **Congelam os defeitos que o registro 1730 nomeia:** `auditoriaDre.test.ts:131–152` — **3 testes** afirmam `despesaTotal = despesaOp + investimentos + financing` e `resultadoLiq = 100000 − (25000 + 3000 + 7000)`; `fonteHistorico.test.ts:39–44` — **1 teste** afirma que o id `juros` se chama «Tarifas bancárias»; `balde.test.ts:59–66` — **6 testes** fixam `investimentos`/`juros` como não-financiamento; `auditoriaDre.test.ts:157` fixa `LINHAS_SO_CRONOGRAMA`. Em produção, `ia/invariantes.ts:54–56` repete a fórmula (`Σ grupos de despesa − amortExtra == despesaTotal`).
- Dependência indireta, não contada: fixtures em `describe` — `sugestoes.test.ts:30` (os 41 testes do arquivo), `fonteCadastro.test.ts:22–28`, `meta.test.ts:100`, `auditoriaDre.test.ts:132–135`.
- ⭐ Achado lateral do grep que passou pelo `M4/lovable/`: o `schema.ts` original de 26/06 chamava `imposto` de «SIMPLES / Presumido (Imposto)» e `juros` de «Juros e tarifas bancárias»; e tinha `manut_estofado` («Estofados») e `manut_eletrica`, que **saíram em 02/07/2026** (`3e02ca15`, mensagem «Changes», sem motivo).

## A pesquisa, com fonte — e onde ela me corrigiu

- **DRE contábil** (Lei 6.404 art. 187; ITG 1000 / NBC TG 1001 para PME) × **DRE gerencial** por custeio variável (variável × fixo → Margem de Contribuição → EBITDA). Ponto de equilíbrio = fixos ÷ MC%.
- 🔴 **Tarifas bancárias são despesa FINANCEIRA, fora do EBITDA.** ITG 1000 (CFC, 2022), Anexo 7: «3.4 Resultado Financeiro › 3.4.1.01.02 Despesas Bancárias». Resolução CVM 156/2022, art. 3º: LAJIDA = lucro líquido + tributos + despesas financeiras líquidas + D&A. **Eu tinha recomendado Administrativo** («EBITDA limpo») — o Gustavo corrigiu, e a pesquisa confirmou que a minha opção seria um «EBITDA ajustado», que pelo art. 4º teria de vir rotulado ao lado do número-base. Ressalva que vale dinheiro: **taxa de maquininha/adquirente (MDR) não é tarifa bancária** — é variável de venda (guia de DRE para academia do Sistema Pacto) e fica dentro da margem de contribuição; a linha «taxas» do extrato precisa separar as duas.
- **«Serviços de terceiros» é classificação por quem entrega, não pelo que o dinheiro faz.** ITG 1000 não tem esse grupo — tem uma conta «Serviços Profissionais Contratados» dentro de Administrativas, e propaganda vai para Vendas; o guia de academia separa «Manutenção de equipamento», «Sistema de gestão», «Marketing». Um grupo assim mataria a pergunta «quanto custa manter as máquinas».
- **13º e férias:** NBC TG 1001 item 28.3 manda reconhecer mensalmente por competência (é apropriação, não provisão — item 21.1). Reservar o dinheiro é prática de tesouraria recomendada pelos guias (Planning, L+), não exigência contábil.
- **Imóvel/centro de custo:** a prática em rede (Kamino, Planning, Kubo, Locx) é DRE por unidade com ocupação lançada direto na unidade; imóvel é sub-nível dentro da unidade, nunca linha do consolidado; só se rateia o que é da rede, com critério visível.

## A avaliação dos 8 grupos / 46 linhas

- `rec` fica (Receita Bruta); `vendas` agrega recorrente/avulso/adesão/personal/produtos; aporte de sócio cadastrado como `entrada` **vira faturamento** (`sugestoes.test.ts:95,:471`).
- `pessoal` + `encargos` → Folha e encargos; `imposto` (DAS) sai de `encargos` para **Deduções**; `comissoes` sobe para Variáveis.
- `oper` esconde quatro variáveis entre fixos (`royalties`, `fpp`, `taxas`, `evo_rec`); os outros seis vão para Administrativo.
- `naoop` carrega quatro naturezas — desaparece: `emprestimos` = principal (abaixo da linha) + juros (Resultado financeiro), já separados em `financiamento_parcelas`; `amortizacao_extra` e `investimentos` abaixo da linha; `juros`/«Tarifas bancárias» → Resultado financeiro com id honesto.
- Faltam **Deduções** (DAS, inadimplência em dinheiro — `kpi_inadimplentes` conta pessoas —, cancelamentos/estornos) e **D&A** (180 máquinas no Care; sem ela não há EBIT).

## As dez decisões do Gustavo, gravadas no mockup (todas reversíveis a custo zero enquanto `monthly_entries` não tiver lançamento de verdade)

1. **Comissões** — Variáveis; lançadas à mão até integrar Legal/Human e, depois, Comercial. Origem manual não muda a natureza.
2. **Vales (dia 20)** — fica. Condição: «Salários» passa a ser o que sai no dia 5, senão soma em dobro (o `darf` de novo).
3. **13º / férias** — caixa por ora; provisão 1/12 calculada quando a folha vier do Human; a **reserva** mês a mês vive no bloco de caixa, carimbada, rendendo (fórmula dos guias sobre R$ 69.814,20: 5.817,85 + 7.757,13 = R$ 13.574,98).
4. **Tarifas bancárias** — Resultado financeiro, fora do EBITDA. MDR continua variável.
5. **Preenchimento** — pelo cadastro, como hoje (`LockedValue`, cadeado, «+» por cima). Reajuste: `fixa` já cria vigência nova (`fixedPlan.ts:41–56`); locação usa `meta.steps`; **índice é só exibição** (`cadastros.tsx:1232–1247`) — vira proposta no aniversário, a desenhar.
6. **Imóvel** — entidade compartilhada Legal + Finance (`imovel_id` no contrato e no extra). **Na tela, a cadeia de hoje**: linha travada + popover «Cadastros nesta linha» (Aluguel = ACADEMIA 38.000 + ESTACIONAMENTO 10.000) e linha própria por imóvel para o que se responde todo mês («Energia — Estacionamento», com travessão). O aninhamento por imóvel que eu desenhei **foi descartado**: resolvia com tela o que uma coluna resolve.
7. **Terceiros** — sub-rótulo dentro do grupo (Manutenção › Contratos · Por desgaste · Avulsa; Marketing › Agência · Mídia; Administrativo › Sistemas · Serviços profissionais), não grupo.
8. **Estofados** — volta a Manutenção (`manut_estofado`), sub-rótulo «Por desgaste»; toda academia tem esse custo pelo desgaste; reparo é despesa, reforma geral é decisão com o contador.
9. **Manutenção** — um grupo, lançado à mão; Care (chamados/máquinas) e Supply (peças) entram depois como ORIGEM das linhas, não como grupos.
10. **Estados e leitura** — bolinha só onde falta resposta (âmbar = em branco; cinza = «não tem»); «não tem» vale para a linha, no mês, na unidade, e a caixa fica apagada com o texto dentro — digitar um valor desfaz; ação antes do valor, para o valor ser a última coluna e alinhar com o total do grupo.

## O que só a rota de verdade mostrou (a razão de a `design-m4` mandar renderizar no app)

- 🔴 **Tailwind v4 não gera classe nova para arquivo ignorado pelo git** (`@source "../src"` respeita o `.gitignore`): oito classes exclusivas do andaime não existiam e a grade colapsou. Regra para todo `tela-teste-*`: só classes já usadas em arquivo rastreado, ou estilo inline.
- ⚠️ **`MoneyInput` tem `placeholder="0,00"` fixo** — no estado «não tem» diz o contrário do que a tela quer. Escondido com `<style>` local no andaime; na tela real o componente ganha `placeholder` por prop.
- `KpiCard` pinta `tone="negative"` com `text-warning`, não com `--negative`.
- Pela ponte do navegador, **Enter no `MoneyInput` não comitou** (o `blur()` do `onKeyDown` não disparou); Tab comitou. Limitação da automação, não da tela — registrado para ninguém medir errado.
- No painel estreito (~800 px) os nomes cortam porque a coluna do valor tem 200 px fixos, herdados da tela real. **Não medi a 390 px** (a `tela.md` pede iframe próprio).
- Interações medidas: «não tem» em linha em branco → contador sobe, «N sem resposta» do bloco some, EBITDA não muda; digitar 1500 numa linha «não tem» → vira respondida e os subtotais recalculam (30.695,57 → 32.195,57; MC 393.795,22 → 392.295,22).

## Os agentes (workflow `dre-pontos-3-a-6`: 5 leitores + 4 céticos, 386 chamadas, 1,37 M tokens) — só o que sobreviveu ao cético

- **Reajuste:** três mecanismos, nenhum automático. `lease_adjustments` é registro morto (ninguém no cálculo lê) e o «Atualizar valor mensal» sobrescreve `monthly_value` **ignorando a data efetiva** (`lease.functions.ts:42–47`). A ponte do Legal (`correcao.server.ts`) só faz UPDATE, nunca cria vigência. Investimento/IPTU/despesa/entrada não têm histórico — trocar o valor muda meses passados. ⚠️ Cético: é possível deixar **duas vigências fixas abertas** para o mesmo `row_id` (`fixedPlan` só encerra as ativas), e aí a tela Cadastros (`cadastros.tsx:2212`, primeira aberta) e o DRE (`combine.ts:84`, início mais recente) escolhem linhas diferentes como «vigente».
- **Imóvel:** nenhuma entidade em lado nenhum; no Legal é o enum `legal_contratos.tipo` (academia|estacionamento|outro) + campos de texto do gabarito; no Finance é o `label`. O extra de locação é o hub de fato (`legal_contratos.extra_id` → `extras.id` ← `custom_rows.source_extra_id`, este sem FK). As custom rows «(ESTACIONAMENTO)» vieram do checkbox «Criar contas separadas para este imóvel» — o cofre já dizia (`Conferencia_Finance_2026-07-25.md:54`).
- **Preenchimento:** não existe estado «lançada/confirmada» por linha; `upsertEntry` não grava `origem`/`valor_origem`/`ajuste_motivo` (só a importação do EVO grava); `updated_by` nunca aparece na tela; nenhum aviso de fim de vigência — a linha vira `0,00` editável sem marca. ⚠️ Cético: linha com FIXA **e** cadastro ao mesmo tempo mostra um valor (`LockedValue` ignora `fixedVal`) e soma outro (`combineEntries` soma extras + fixa) — candidato a defeito, por leitura, não medido no DOM.
- **Amortização:** o simulador recebe o valor mensal como entrada digitada e lê só `financiamentos` + `financiamento_parcelas`; `caixaLivre` não existe; `projecao.tsx` junta `calcMonth` e simulação mas com saldo inicial digitado; nenhuma server fn devolve o saldo de hoje (só as duas pontas do mês). `conciliacao.tsx:2468` confere pontas com tolerância 50 quando as duas vêm do banco (o próprio `pontasDoMes.ts:140–142` diz que aí é zero); `pontasDoMes.ts:71–74` soma `bloqueado` no caixa, contra o «disponível + aplicado» do registro 1730 — a definição de caixa não está unificada.

## ⚠️ Erros meus nesta sessão

- **Recomendei tarifas bancárias em Administrativo** contra a prática brasileira (ITG 1000) — apresentei como escolha o que a pesquisa devia ter fechado. O Gustavo corrigiu; a pesquisa dos agentes confirmou.
- **Somei os módulos da régua de completude** (21.632,21) em vez da soma com sinal do registro (10.462,17). Pego antes de o número ir para a tela final, mas chegou a ser renderizado.
- **Desenhei o imóvel como aninhamento na tela** quando a cadeia de hoje (linha travada + popover + linha por imóvel) já resolvia — resolvi com UI o que se resolve com uma coluna. Descartado a pedido dele.
- **Bolinha verde em toda linha respondida** — sinal que não sinalizava nada; e o botão «não tem» em linha com valor. Os dois apontados por ele.
- **A primeira contagem dos arames deu 88** com um falso positivo (`"evo"` como destino) — corrigido por leitura antes de reportar.
- Um `grep` por `FINANCING_GROUP_ID` varreu `M4/lovable/` e despejou um chunk da conversa do Lovable no contexto — sem dano (era código), mas o `cofre.md` manda entrar por índice.

## ⚠️ Pendências

- Decisões abertas: **«não se aplica» por unidade** (linha que nunca tem, para não responder «não tem» doze vezes); **onde vive o bloco de caixa** (sob lançamentos, aba própria, ou na conciliação — três opções a renderizar lado a lado); **reajuste por índice como proposta** no aniversário.
- **Notas do chat** ainda fora do repo; `INDICE.md` com contagens um atrás (dois registros de 14/09 a mais que o «166 / 14/09 · 1»); subíndice `indice/registros-2026-09.md` sem os dois.
- O andaime `tela-teste-dre-natureza.tsx` é para apagar depois da decisão; enquanto existir, `routeTree.gen.ts` fica fora do commit.
- Ordem de trabalho continua a do registro 1730: (1) reestruturar `SCHEMA` + `calcMonth` com ids definitivos — custa zero com a tabela vazia — trocando de propósito os 87 + 3 + 1 + 6 arames; (2) bloco de fechamento de caixa; (3) a tela, evoluindo a `lancamentos.tsx`.

⏳ Nada implementado no Finance real. Nenhuma migration. Nenhum commit.
