---
tipo: referencia
area: banco
---

# Integração bancária no M4 Finance — análise e decisão (20/08/2026)

> Pergunta do Gustavo: vale vincular o Finance à API dos bancos? O que dá pra fazer, como, e
> quanto custa. Este documento é a resposta, a decisão tomada e o desenho do modelo de dados.
> **Nada foi aplicado no banco de produção.** A migration está em
> `sql/2026-08-20_integracao_bancaria.sql` (entregue por arquivo, não aplicada).
>
> **Atualizado em 21/08** com duas seções novas:
> - **§11 — pesquisa** sobre como o vínculo da empresa funciona no Portal do Desenvolvedor.
> - **§12 — observação direta** da tela logada, que **corrige dois pontos da §11**. Onde as duas
>   discordarem, **vale a §12**: é tela, não fonte de terceiro.

---

## 0. O fato que mudou o plano

Na primeira versão desta análise eu recomendei começar com **uma única adesão, a da RDP**,
partindo de "a RDP paga tudo". O Gustavo corrigiu em 20/08:

> **O banco debita a conta do CNPJ que tomou o crédito.** A RDP repassa o dinheiro, mas o
> débito da parcela cai na conta do titular.

Isso inverte a economia do Passo 1. A dívida por titular:

| Titular | CNPJ | Saldo devedor | % da dívida |
|---|---|---:|---:|
| INDUSTRIA E COMERCIO DE PANIFICACAO ROSA | *(não confirmado)* | R$ 2.623.139,90 | 53,7% |
| ACADEMIA ARICANDUVA LTDA | 44.669.367/0001-78 | R$ 1.895.956,22 | 38,8% |
| ACADEMIA X 4 LTDA | 38.287.837/0001-36 | R$ 266.177,21 | 5,4% |
| ACADEMIA RIO DAS PEDRAS LTDA | 58.158.083/0001-21 | R$ 99.135,33 | 2,0% |
| **Total** | | **R$ 4.884.408,66** | 100% |

Os três CNPJs vieram da tela *Minhas empresas* do portal em 21/08 e tiveram o **dígito
verificador conferido**. São o insumo do backfill de `entidades_juridicas` (§7).

O extrato da RDP enxerga **2,0%** dos débitos de parcela. Confirmar amortização olhando só a
RDP não funciona. **Panificação Rosa + Aricanduva = 92,5%** — são essas duas que carregam a
confirmação, e nenhuma delas é uma unidade do app.

Consequência de desenho, registrada antes de escrever qualquer tabela: **a conexão bancária é
por titular (CNPJ), nunca por `unit_id`.** Panificação Rosa não é unidade nenhuma. Amarrar
conta bancária a unidade repetiria, com credencial de banco no meio, o mesmo desconforto que
os financiamentos já têm.

---

## 1. As duas portas

Não existe caminho "eu mesmo me conecto ao Open Finance": para ser **receptor** de dados é
preciso ser instituição autorizada pelo Banco Central. Sobram duas.

### A) API direta do banco

O Santander Empresas publica no portal do desenvolvedor: **Saldo e Extrato**, Pagamento de
Contas, Cobrança e Recebimentos, Pix, Pix Automático e DDA. A adesão é feita pela conta PJ,
com certificado digital e mTLS.

- **Sem mensalidade de integração.** As tarifas aparecem na liquidação (Pix cobrança
  R$ 0,01–0,10; boleto liquidado R$ 0,90–3,50; lote abaixo de R$ 1 por TED/Pix).
- **Escopo:** só as contas daquele CNPJ, naquele banco. Quatro CNPJs = quatro adesões.
- **Custo real:** tempo de desenvolvimento, burocracia de adesão e e-CNPJ A1
  (~R$ 200–400/ano por CNPJ).

### B) Agregador de Open Finance

Pluggy, Belvo, Klavi, TecnoSpeed PlugBank. Um código só, vários bancos, categorização e
webhooks prontos.

| Provedor | Custo relatado |
|---|---|
| Pluggy — plano Dados | **a partir de R$ 2.500/mês** (14 dias de teste grátis) |
| Pluggy — plano Pagamentos | a partir de R$ 500/mês, faturado à parte |
| Belvo | ~R$ 6.000/mês |
| TecnoSpeed PlugBank | ~R$ 1.500 de entrada + ~R$ 540/mês |

O consentimento é do cliente. O BC tirou o teto de 12 meses (Resolução Conjunta nº 7), mas a
renovação simplificada saiu primeiro para pessoa física; para PJ veio depois. Um consentimento
que expira derruba a sincronização em silêncio.

### O veredicto

Para quatro CNPJs num app interno, **API direta ganha por uma ordem de grandeza**. R$ 2.500/mês
= R$ 30 mil/ano num sistema cujo custo de operação hoje é Lovable + ~US$ 0,30/mês de Orion. O
agregador só se paga se substituir mais de R$ 2.500/mês de trabalho manual — e não substitui.

Ele volta à mesa em um caso: se as contas correntes dos quatro CNPJs **não estiverem todas no
mesmo banco**. Aí "API direta" vira N integrações diferentes e a conta muda. Ver item 6.

---

## 2. O que a integração destrava

Três coisas que já estão abertas nos documentos do Finance:

**Controle de caixa.** Perguntado duas vezes, nunca construído — a pendência mais antiga do
módulo. Saldo por conta e por titular, atualizado sozinho, em vez de existir só na cabeça do
Gustavo.

**O estado "aguardando o banco"** (item 8 do estado de 17/08). Hoje `registrarAmortizacaoLote`
marca a parcela como quitada **na hora**, antes de o banco executar; a divergência só aparece
na próxima importação de PDF. Com extrato, `enviada → confirmada` acontece quando o débito
aparece, com valor e data reais. Resolve inclusive o caso do FGI 2 Milhões parcela 9, que veio
em 19 débitos entre 17 e 20/07 com R$ 47,24 de mora — o extrato entrega isso agregado.

**Conciliação EVO × banco.** Feita à mão em junho. Passa a ser automática — depois de F2
consertado (ver Passo 0).

Além disso: alerta de saldo antes do vencimento (a dívida custa ~R$ 73 mil/mês para carregar),
baixa de despesas pagas, taxa de cartão como linha real em vez de estimada, e fechamento de mês
com caixa auditável para os sócios-investidores.

---

## 3. O que a integração NÃO resolve

Registrado aqui para ninguém prometer o que não existe:

- **Extrato não classifica.** Ele traz `PAGTO FORNECEDOR 4471`. Alguém tem que dizer o que é.
  Categorização automática é heurística e erra em silêncio — e num módulo financeiro erro
  silencioso é o pior tipo (o mês 0-indexed já ensinou isso).
- **Não substitui o PDF do cronograma.** O extrato mostra o débito, não a curva de amortização
  nem o saldo devedor. O `santanderParser.ts` continua sendo a fonte do cronograma.
- **Não traz despesa do EVO.** Essa pendência continua idêntica.
- **Não conserta o filtro do EVO (F2).** Sem os 100% do faturamento, a conciliação automática
  não tem contra o que conciliar.

---

## 4. Riscos, e as regras que saem deles

**Caixa ≠ competência.** O Finance é competência (`ano*12+mes`, mês 0-indexed); o extrato é
caixa (data real). São duas verdades diferentes. Se as duas escreverem no DRE, o módulo passa a
discordar de si mesmo.
→ **Regra: `banco_transacoes` nunca alimenta o DRE.** Só `banco_conciliacoes` alimenta. Uma
transação sem conciliação é caixa e mais nada.

**Transferência interna vira receita e despesa fantasma.** A RDP transfere para o titular, o
titular paga a parcela. O mesmo dinheiro aparece em dois extratos. Somar os dois inventa
movimento que não existe.
→ **Regra: transferência interna é um par, marcado como par, e sai do consolidado dos dois
lados.** Modelada com `contraparte_transacao_id`.

**Credencial de banco no Supabase.** A `evo_credentials.secret_key` ainda está em texto puro
(F7). Credencial de banco entrando antes disso ser resolvido é inversão de prioridade.
→ **Regra: nenhuma tabela guarda segredo. Guarda o nome do segredo no Vault.** F7 é
pré-requisito, não item paralelo.

**Quebra silenciosa.** Certificado A1 vence em 1 ano e a integração para no dia. Consentimento
expira. Conector muda.
→ **Regra: `ultima_sync_em` e `certificado_valido_ate` são visíveis na tela e geram alerta.**
Caixa velho sem aviso é pior que caixa nenhum, porque parece certo.

**Iniciação de pagamento: não.** Leitura sim. Poder de mover dinheiro num app construído por
agente de IA, não. Entra nas **restrições permanentes**, ao lado de "nunca apertar Try to fix
all".

**Extrato não é do investidor.** Os sócios veem o DRE, a distribuição e a dívida. Não veem o
extrato. As tabelas `banco_*` são admin, sem exceção — `is_approved()` sozinho não basta aqui.

---

## 5. O caminho, revisado

**Passo 0 — de graça, antes de qualquer credencial nova**
1. Consertar o filtro `payment_type` do EVO (F2, aberto desde 25/07). Sem 100% do faturamento
   não existe conciliação.
2. Mover `evo_credentials.secret_key` para o Vault (F7). É o ensaio do padrão que a conexão
   bancária vai usar.
3. Preencher `titular_cnpj` nos oito contratos (item 9 do estado de 17/08). A migration deste
   documento cria `entidades_juridicas` e resolve isso de vez — hoje o titular é texto solto e
   o CNPJ está nulo nos oito. **Três dos quatro CNPJs já estão em §0, conferidos.**

**Passo 1 — três adesões, só leitura**

| Ordem | Titular | Por quê |
|---|---|---|
| 1º | ACADEMIA RIO DAS PEDRAS | caixa operacional — é onde a operação acontece |
| 2º | INDUSTRIA E COMERCIO DE PANIFICACAO ROSA | 53,7% da dívida |
| 3º | ACADEMIA ARICANDUVA LTDA | 38,8% da dívida |

RDP entrega o controle de caixa; Rosa + Aricanduva entregam 92,5% da confirmação de
amortização. **ACADEMIA X 4** (5,4%) entra depois — o código já suporta N titulares desde o
primeiro dia, então adicionar é adesão e cadastro, não desenvolvimento.

> **Ressalva de 20/08:** para a sincronização do **EVO**, o Gustavo definiu três CNPJs — X4
> (= Taipas), Aricanduva e Rio das Pedras, com Panificação Rosa **de fora**. Essa lista é do
> EVO. Do lado bancário, Panificação Rosa continua sendo 53,7% da dívida e a ordem acima não
> muda: ela não é unidade, mas é a conta onde o débito cai.
>
> **Complicação de 21/08:** a Panificação Rosa **não apareceu** em *Minhas empresas*. Se ela
> não estiver vinculada ao usuário Master usado, o Passo 1 nasce enxergando **46,2%** dos
> débitos de parcela, não 92,5%. Ver §12.4.

**Passo 2 — agregador, só se o item 6 disser que sim.**

---

## 6. Aberto — o que trava o Passo 1

- **Em quais bancos estão as contas correntes dos quatro CNPJs?** Os financiamentos são
  Santander, mas isso não diz onde está a conta de movimento. Se as quatro estiverem no
  Santander, o Passo 1 é uma integração só, replicada. Se estiverem espalhadas, cada banco é
  uma integração diferente e o agregador volta a ser competitivo. **É a pergunta que decide o
  custo.**
- **Existe transferência RDP → titular hoje, e com que descrição no extrato?** O pareamento
  automático de transferência interna depende de reconhecer esse padrão.
- ~~**Quem faz a adesão no Santander de cada CNPJ**~~ → **respondido em §11 e §12.**
- **Tarifa de consulta de extrato:** o portal não publica, e a tela de contratação **não mostra
  selo de custo** no card de Saldo e Extrato (§12.3). Pergunta para o especialista.
- **Onde roda a sincronização.** O Lovable/Supabase Edge Function precisa de mTLS com
  certificado A1 — confirmar se o runtime suporta cliente TLS com certificado, senão a sync
  vira um worker fora.
- **Panificação Rosa está vinculada a algum usuário Master?** Vale 53,7% da dívida. §12.4.
- **Saldo e Extrato V1 ou V2?** Existem as duas no portal. §12.3.

---

## 7. Modelo de dados

Sete tabelas novas, prefixo `banco_`, mais `entidades_juridicas`. Desenho completo e o DDL em
`sql/2026-08-20_integracao_bancaria.sql`.

```
entidades_juridicas ──< banco_conexoes ──< banco_contas ──< banco_transacoes
       │                                                          │
       └──< financiamentos.titular_entidade_id                    │
                                                                  ├──< banco_conciliacoes ──> DRE
                                                                  └──> contraparte (transferência interna)
banco_regras           (classificação sugerida, nunca automática em despesa nova)
banco_sync_execucoes   (histórico de cada sincronização, com erro)
```

**As cinco decisões que o DDL carrega:**

1. **`entidades_juridicas` é a chave de tudo.** Titular vira entidade com CNPJ validado, não
   texto. `financiamentos.titular_entidade_id` é backfill; a coluna `titular` de texto fica
   como está, para não quebrar nada.
2. **`banco_transacoes` é imutável.** Banco reapresenta o mesmo lançamento com id diferente;
   nada é atualizado. Deduplicação por `id_externo` quando existe, `hash_dedupe` determinístico
   quando não. Correção cria linha nova e marca a velha em `substituida_por`.
3. **`banco_conciliacoes` é a única ponte para o DRE.** Guarda `competencia_ano` e
   `competencia_mes` — **mês 0-indexed, com `COMMENT ON COLUMN` gritante**, exatamente como a
   conferência de 25/07 pediu em F3.
4. **Amortização só confirma com prova.** `financiamento_amortizacoes` ganha
   `status` (`enviada`/`confirmada`) e `confirmada_por_transacao_id`. A confirmação exige
   débito na conta **do titular daquele contrato**, valor dentro de tolerância e data ≥ a do
   pedido. Sem transação, não confirma.
5. **RLS admin-only nas `banco_*`.** `is_approved()` não basta: sócio-investidor aprovado não
   pode ler extrato. Escrita da sincronização é `service_role`.

---

## 8. Esforço estimado

| Frente | Tamanho |
|---|---|
| Passo 0 (F2 + F7 + CNPJs) | pequeno — é conserto, não construção |
| Migration + backfill dos titulares | pequeno |
| Cliente Santander (OAuth + mTLS + extrato) | médio — o risco está no certificado, não no HTTP |
| Sync incremental + deduplicação | médio — deduplicação é onde integração bancária morre |
| Tela de conciliação | médio |
| Confirmação de amortização | pequeno, dado o resto pronto |
| Transferência interna e pareamento | pequeno |

Nada disso é caro em dinheiro. É caro em cuidado.

---

## 9. Onde fica na interface

Decidido por Gustavo em 20/08: o item **"Integração EVO"** do menu ⋮ passa a se chamar
**"Integração"**, com submenu — `EVO` e `Banco` — no mesmo padrão de "Trocar unidade" (rótulo,
chevron `›`, abre ao hover no desktop e ao clique no toque).

Motivo: o menu não pode ganhar uma linha nova a cada integração. Hoje já tem oito itens e o
Gustavo o considera extenso; com "Integração Banco" ao lado de "Integração EVO" viraria nove,
com duas linhas dizendo quase a mesma palavra. O submenu é a única entrada que escala — a
terceira integração entra sem mexer no menu.

Segue a convenção do módulo: a lista de integrações é um **campo do registry**, não um `if`
dentro do componente do menu. Rota: `/finance/integracoes/evo` e `/finance/integracoes/banco`,
com `/finance/integracao-evo` mantido como redirect (o mesmo tratamento que `/finance/perfil`
recebeu).

Em aberto, tratado à parte: o menu ⋮ inteiro está longo demais. Mockup com três propostas de
compactação entregue junto deste documento.

---

## 10. Restrições permanentes acrescentadas

- A integração bancária é **somente leitura**. Iniciação de pagamento não entra no M4 Finance.
- Nenhuma tabela guarda segredo de banco — só a referência ao Vault.
- Extrato bancário não aparece para sócio-investidor.
- `banco_transacoes` não alimenta o DRE. Só `banco_conciliacoes`.
- Transação classificada automaticamente entra como **sugestão**, com `automatica = true` e
  `confianca`, e precisa de confirmação humana para virar despesa nova.

---

## 11. Como o vínculo da empresa funciona no Portal do Desenvolvedor (pesquisado em 21/08)

> ⚠️ **Esta seção é pesquisa em fontes de terceiros.** A §12 é observação da tela e **corrige
> os itens 11.3 e 11.6**. Leia as duas; onde discordarem, vale a §12.
>
> **Por que esta seção existe.** Em 20/08 o Gustavo entrou em
> `developer.santander.com.br/logged/my-companies` e encontrou **"Nenhum item encontrado"**,
> sem nenhum botão de adicionar empresa — só campos de busca por nome e por CNPJ. Eu inferi que
> o vínculo vinha do Internet Banking. Ele pediu para pesquisar em vez de inferir. Pesquisado.
> **A inferência estava certa, e a razão é mais específica do que eu imaginava.**

### 11.1 O achado — não existe "adicionar empresa" porque a empresa não se adiciona ✅ confirmado em tela

O portal tem **duas portas de entrada diferentes**, e elas levam a mundos diferentes:

| Porta | Como se identifica | O que você recebe |
|---|---|---|
| **Entrar como Desenvolvedor** | e-mail e senha | conta de desenvolvedor, **sem empresa nenhuma** |
| **Entrar como administrador** / *"Acesse com sua conta PJ"* | **Agência, Conta, Usuário e Senha do Internet Banking PJ** (+ validação por QR code no ID Santander) | as empresas em que aquele usuário tem vínculo |

Logo depois do Login PJ, o portal mostra a tela de **"empresas que o usuário possui vínculo"**.
É essa tela que alimenta *Minhas empresas*. **A lista não é cadastrável — ela é herdada da
credencial bancária.** Por isso não há botão: os campos de busca servem para filtrar uma lista
que já deveria existir, não para acrescentar.

**Lista vazia significa uma coisa só:** aquela sessão não entrou pela porta PJ, ou entrou com um
usuário do IBPJ que não tem o vínculo (não é o Usuário Master daquele CNPJ).

### 11.2 Usuário Master — a restrição que decide quem faz isso

Confirmado em duas fontes independentes (Kobana, SpaceFlex):

> *"Somente o Usuário Master consegue criar aplicações em Produção."*

E o Master precisa ter, antes de tentar:

- **ID Santander habilitado**
- **e-mail associado** ao usuário no IBPJ

Isso muda quem executa a tarefa. Não é trabalho de quem programa — é do **Usuário Master do
IBPJ de cada CNPJ**.

### 11.3 ~~Três CNPJs = três Login PJ~~ ❌ **corrigido pela §12.2**

A Kobana afirma, palavra por palavra:

> *"Para que o Usuário Master tenha acesso a duas ou mais empresas dentro do Dev Portal, é
> necessário que o mesmo faça o Login PJ para as diferentes empresas."*

**Na prática não foi assim.** Um único Login PJ trouxe as três empresas de uma vez (§12.2). A
regra da fonte deve valer para usuários vinculados a uma empresa só; o usuário Master usado
aqui já tem vínculo com as três contas no próprio IBPJ. **Menos trabalho do que a pesquisa
previu.**

### 11.4 As duas rotas de aplicação — e por que os cards "Via parceiros" não servem ✅

| Rota | O que é | Serve para nós? |
|---|---|---|
| **"Utilizo um parceiro"** | você escolhe um fornecedor já homologado (FinBits, Kobana, Destaxa, Shipay, TecnoSpeed, IXC) e o Santander emite credenciais amarradas à integração *dele*. **Não sobe certificado nosso.** | **Não.** Isso é contratar o intermediário que a §1B já descartou por preço |
| **"Sou desenvolvedor"** | aplicação nossa, **com upload do nosso certificado A1** | **Sim.** É este |

### 11.5 O certificado — especificação exata

Da SpaceFlex, e batendo com a CIGAM:

- **A1, 2048 bits**, emitido por AC de confiança — **não pode ser autoassinado**
- **Key Usage:** *Digital signature* ou *Key agreement*
- **Enhanced Key Usage:** no mínimo *Client Authentication* (`1.3.6.1.5.5.7.3.2`)
- **Validade mínima de 90 dias** no momento do upload
- Cadeia em PEM (raiz + intermediário + certificado)

A CIGAM diz que serve **"o mesmo certificado da nota fiscal"** — se a contabilidade já emite NF
por certificado A1, ele provavelmente atende, e a compra some da lista de tarefas.

Isso reforça a regra da §4: **A1 vence em 1 ano e a integração morre no dia.**
`certificado_valido_ate` na tela não é enfeite.

### 11.6 ~~"Adesão" é só um ato no portal, sem gerente~~ ❌ **corrigido pela §12.1 e §12.3**

Eu escrevi aqui que *"a hipótese de que isso trava no gerente provavelmente está errada"*,
porque as fontes só mencionavam gerente para cobrança/boleto. **Errado.** A tela mostra que:

- a adesão tem **quatro etapas**, incluindo **assinatura de contrato por representante legal** e
  **análise do Santander** (§12.1);
- **Saldo e Extrato só existe na trilha "Contrate com especialista"** — não é autoatendimento
  (§12.3).

O que continua certo da §11.6: a adesão é **por API e por CNPJ**, e ela é **anterior** a
conseguir chamar o endpoint.

### 11.7 O que a pesquisa não conseguiu confirmar

- **O sandbox exige empresa vinculada?** Continua **em aberto** — o card *"Criar aplicação em
  sandbox"* existe e é separado, mas ninguém clicou nele ainda. Ficou **mais importante** depois
  da §12.1: se o sandbox der dados falsos sem contrato, o desenvolvimento roda em paralelo à
  burocracia em vez de ficar esperando.
- **O que é "Meus convites".** Palpite era o Master convidando um desenvolvedor. A tela mostra
  *Meus convites* **e** *Minha lista de membros* lado a lado, o que sustenta o palpite — mas
  **ainda não foi aberto**.
- **Tarifa do Saldo e Extrato.** Sem publicação, e sem selo de custo no card. Só o especialista.

---

## 12. O que a tela logada mostrou (observado em 21/08)

> Fonte: prints da sessão do Gustavo em `developer.santander.com.br`, logado via
> `?iss=.../pj.santandernetibe.com.br/auth/realms/PJ` — o **realm PJ**, o que confirma
> objetivamente que a autenticação veio do Internet Banking PJ e não de conta de e-mail.
>
> Isto é observação direta. Onde contradiz a §11, vale isto.

### 12.1 A adesão é contrato assinado, não clique

A tela *Contratação de APIs* declara o fluxo em quatro etapas:

| # | Etapa | Texto na tela |
|---|---|---|
| 1 | **Empresas** | "Escolha as suas empresas." |
| 2 | **Produtos** | "Escolha as APIs que deseja contratar." |
| 3 | **Assinatura** | **"Representantes devem acessar o canal indicado e assinar o contrato."** |
| 4 | **Liberação** | **"O Santander analisará as assinaturas e liberará o uso das APIs."** |

**Consequência de projeto:** o caminho crítico da integração bancária **não é técnico**. É
assinatura de contrato por **representante legal** de cada CNPJ, seguida de **análise do banco**
com prazo que não controlamos. Três empresas, três contratos, três assinaturas.

Isso reordena o plano: a burocracia é a coisa **mais longa** e deve começar **primeiro**, em
paralelo ao desenvolvimento, não depois dele.

### 12.2 Um Login PJ trouxe as três empresas

*Minhas empresas* saiu de "Nenhum item encontrado" para três, com um login só:

| Empresa | CNPJ | DV conferido |
|---|---|---|
| ACADEMIA ARICANDUVA LTDA | 44.669.367/0001-78 | ✅ |
| ACADEMIA RIO DAS PEDRAS LTDA | 58.158.083/0001-21 | ✅ |
| ACADEMIA X 4 LTDA | 38.287.837/0001-36 | ✅ |

São exatamente as três do escopo de sincronização definido pelo Gustavo em 20/08. Corrige a
§11.3.

O card lateral confirmou de graça: **"Você ainda não possui uma aplicação"** — nada criado, sem
risco de duplicação.

### 12.3 Saldo e Extrato existe, tem duas versões, e **exige especialista**

A contratação tem duas trilhas:

**"Contrate online"** — autoatendimento, três APIs, todas com selo *Sem custo*:
Consulta de Limite de Crédito · Multi Investimentos · Validação de contas. **Nenhuma serve.**

**"Contrate com especialista"** — botão *"Contratar um especialista"*, sem selo de custo. É onde
está tudo o que interessa: Cobrança de Exportação, Comprovantes, Duplicata Escritural, Emissão
de Boletos, Pagamentos, Pix, Pix Automático — **e**:

| Card | Categoria | Descrição na tela | "Saiba mais"? |
|---|---|---|---|
| **Saldo e Extrato** | Contas | "Consulta de contas, saldos e movimentações." | **sim** |
| **Saldo e Extrato V2** | *(sem tag)* | "V2 da API de Saldo e Extrato" | **não** |

Duas coisas a decidir com o especialista, antes de escrever código:

1. **V1 ou V2?** V1 tem descrição funcional e documentação linkada; V2 tem descrição vazia e
   nenhum link. Construir contra a versão que vai ser descontinuada é retrabalho garantido.
2. **Preço.** Nenhum dos dois cards tem selo *Sem custo* — ao contrário dos três de
   autoatendimento, que têm. **Isso não prova que é pago, mas é o único sinal disponível**, e
   reabre o item de tarifa da §6.

### 12.4 Panificação Rosa não apareceu

As três empresas listadas **não incluem** a INDUSTRIA E COMERCIO DE PANIFICACAO ROSA, que é
**53,7% da dívida** — a maior de todas.

Se ela realmente não estiver vinculada ao usuário Master usado, a confirmação automática de
amortização nasce enxergando:

| Cenário | Cobertura dos débitos de parcela |
|---|---|
| só a RDP (plano original, descartado em §0) | 2,0% |
| as três atuais (Aricanduva + X4 + RDP) | **46,2%** |
| as três + Panificação Rosa | 92,5% |
| todas as quatro + o resto | 100% |

46,2% é utilizável — é mais de vinte vezes melhor que 2%. Mas **não fecha a maior metade da
dívida**, e isso precisa estar dito na tela quando a funcionalidade existir, senão vira
confirmação silenciosamente parcial: o pior tipo de erro num módulo financeiro (§4).

**Aberto:** falta clicar em *Ver todas* em *Minhas empresas* para saber se a Rosa está
simplesmente fora dos três primeiros do card ou realmente ausente.

### 12.5 As duas trilhas, que agora correm em paralelo

| Trilha | Quem toca | O que é | Depende de |
|---|---|---|---|
| **A — burocracia** | Gustavo + representante legal | especialista → contrato → assinatura → liberação, ×3 CNPJs | Santander, prazo desconhecido |
| **B — construção** | eu | ler a documentação da API, criar aplicação em **sandbox**, construir o cliente contra dados falsos | nada da trilha A, *se* o sandbox dispensar contrato |

A trilha B existe justamente para que a espera da A não seja tempo morto. O primeiro passo dela
é gratuito e sem compromisso: o link **"Saiba mais"** do card Saldo e Extrato, que leva à
documentação técnica — endpoints, autenticação, paginação, ambientes.

---

*Análise de 20/08/2026. §11 (pesquisa) e §12 (observação em tela) acrescentadas em 21/08/2026.
Complementa `Finance_Estado_2026-08-17.md` (itens 8 e 9), `Conferencia_Finance_2026-07-25.md`
(F2, F3, F7) e `Financiamentos_Estado_Implementacao.md`.*

