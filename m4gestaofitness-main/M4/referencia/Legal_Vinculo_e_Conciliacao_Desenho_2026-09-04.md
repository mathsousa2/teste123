---
tipo: referencia
area: legal
---

# M4 Legal — a porta, o vínculo e a conciliação em dois lados

**04/09/2026.** Desenho escrito depois que o Gustavo apontou que *«hoje o legal não possui
opção de incluir pelo legal o contrato»*. Tudo que está marcado como **medido** foi medido
no banco ou no código; o resto está marcado como **proposta** ou **por decidir**.

---

## 1. Os três passos, e onde cada um está hoje

O Gustavo desenhou assim: **importar/criar → conferir → conciliar**.

| passo | estado hoje |
|---|---|
| **1. Importar / criar** | 🔴 **só existe pelo Finance.** `ImportarContratoPanel` é usado num arquivo só — `finance/cadastros.tsx`, em dois pontos. As quatro rotas do M4 Legal (`index`, `contratos`, `contratos_.$contratoId`, `usuarios`) são **todas somente-leitura.** |
| **2. Conferir** | ✅ existe e funciona. É o «13 por conferir de 23» da tela. |
| **3. Conciliar** | ⚠️ **não é um ato — é um cálculo.** Não existe botão. O sistema compara a ficha lida com o cadastro e acende o halo azul sozinho. O vínculo (`extra_id`) nasce de esguelha, no import, só porque se importou a partir daquele cartão. **Ninguém decide nada.** |

---

## 2. 🔴 O buraco do passo 1, em quatro camadas — medido

1. **Não há porta no Legal.** Nem para criar cadeia, nem para juntar documento a uma que
   já existe: a tela da cadeia não tem nenhum caminho de upload.
2. **A categoria é deduzida, não escolhida:** `perfilDoKind(cadastro.kind)`.
3. 🔴 **A pasta «Franquia» é promessa que o sistema não pode cumprir.**
   `franquia.kindDoFinance` é **`null`** — nenhum `kind` do Finance casa com ela.
   **Nenhuma cadeia de franquia pode nascer, por caminho nenhum.**
4. ⚠️ **Araraquara e Taipas não têm porta.** As **59** linhas de `extras` são **todas de
   `rdp`**. Unidade sem cadastro no Finance não tem entrada para o Legal.

⭐ **A raiz:** o M4 Legal foi construído como **vista do Finance**. A cadeia nasce de um
cadastro. Mas nem todo documento jurídico tem cadastro financeiro.

⭐ **E a boa notícia, medida: `legal_contratos.extra_id` já é `nullable`.** O banco já
aceita cadeia sem cadastro. `perfil` e `unit_id` são os únicos obrigatórios, e a unidade já
vem na URL. **O buraco é de tela, não de modelo.**

---

## 3. 🔴 O obstáculo que o desenho do Gustavo resolve sozinho

A primeira ideia era: a porta no Legal lista os cadastros do Finance para você escolher.
**Medi a permissão e ela não é do Legal:**

```
extras_read: is_approved(uid) AND (admin OR ((manager OR viewer OR socio_investidor)
                                              AND can_access_unit(uid, unit_id)))
```

- 🔴 **Só papéis do Finance (`user_roles`). `legal_user_roles` não aparece.**
- Quem só tem papel no Legal **não vê uma linha de `extras`** — e a lista viria **vazia**,
  sem erro. **É o «não sei» ≠ «não há» dentro de uma policy.**
- ⚠️ **E não apareceria testando:** das 7 pessoas com papel, só 2 têm papel no Legal, e as
  duas também têm no Finance. **Funciona hoje por coincidência.**
- 🔴 **E o M4 Legal convida por conta própria:** `legal_convite_aceitar` grava em
  `legal_user_roles` e **não** em `user_roles`. O caminho normal de trazer um advogado
  produz exatamente a pessoa para quem a porta não funcionaria.

⭐⭐ **O desenho de dois lados resolve isso sem tocar em policy nenhuma: ninguém precisa
ver a lista do outro lado. Cada um escolhe do seu.**

---

## 4. A conciliação em dois lados — proposta

| quem | pode |
|---|---|
| **admin** | concilia direto, sozinho — os dois lados |
| **diretor do Finance** | vê cadastro sem contrato → **pede** → o **diretor do Legal escolhe qual contrato é** |
| **diretor do Legal** | vê contrato sem cadastro → **pede** → o **diretor do Finance escolhe qual cadastro é** |

**Papéis, medidos:**

- `legal_role` = `admin, diretor, gerente_geral, gerente, advogado, socio_investidor`
  → ⭐ **`diretor` já existe no Legal.**
- `app_role` = `admin, manager, viewer, socio_investidor`
  → ⚠️ **`diretor` NÃO existe no Finance. É o papel que o Gustavo disse que vai criar.**

⭐ **A mecânica já existe neste sistema, no M4 Care**, e não precisa ser inventada:
`care_maintenance_rule_proposals` + `care_submit_maintenance_rule_change` (quem não é admin
**propõe**) + `care_decide_maintenance_rule_proposal` (o admin **decide**). As colunas de lá
— `status`, `proposed_by`, `proposed_at`, `decided_by`, `decided_at`, `decision_note` — são
o molde. No Legal, `legal_correcoes` e `legal_devolucoes` já usam a mesma família de
carimbos.

---

## 5. ⭐⭐ A trava natural: conferir é pré-requisito de conciliar

Não é regra que alguém escolheu — **cai do dado.**

**Medido, lado a lado, no ESTACIONAMENTO:**

| as faixas lidas do contrato | o `meta.steps` do cadastro |
|---|---|
| do **1º** mês · R$ 7.000 | **fev/2026** · R$ 7.000 |
| do **4º** mês · R$ 10.000 | **mai/2026** · R$ 10.000 |
| do **13º** mês · R$ 12.000 | **fev/2027** · R$ 12.000 |

O contrato começa em **13/02/2026**. Mês 1 = fev/2026, mês 4 = mai/2026, mês 13 = fev/2027.
⭐ **São a mesma coisa em dois idiomas, e batem exatamente.**

🔴 **O que isso prova: hoje alguém traduziu isso de cabeça.** E o `regime_pagamento` — a
pergunta «em que mês este contrato paga» — é a regra que faz a tradução. **O sistema já
sabe traduzir; só nunca usou isso para criar, só para comparar.**

**E a trava:** o ESTACIONAMENTO tem as 3 faixas com `conferido_em` preenchido; a ACADEMIA
tem as 4 com `conferido_em: null` — lidas, não atestadas. 🔴 **Criar cadastro a partir de
campo não conferido seria pôr no Finance um número que ninguém atestou**, contra a regra do
projeto: *«o `conferido_por` registra quem atestou; atestar é ato de pessoa»*.

⭐ **Portanto: conciliar sem conferir é impossível por construção, porque não há o que
levar.** A ordem dos três passos é necessidade, não preferência.

---

## 6. Criar o cadastro junto com a conciliação

### 6.1 A locação — quase tudo deriva

Quando o Legal pede conciliação de um contrato que **ainda não existe no Finance**, quem
responde **categoriza e cria** — e quase não digita nada:

| campo de `extras` | de onde sai |
|---|---|
| `unit_id`, `kind`, `label`, `row_id` | a própria cadeia (`kind` vem de `PERFIL_FICHA[perfil].kindDoFinance`) |
| `monthly_value` | campo **`aluguel_mensal` conferido** |
| `start_year` / `start_month` | campo **`inicio_vigencia` conferido** |
| `end_year` / `end_month` | `inicio_vigencia` + **`prazo_meses`** |
| `meta.steps` | as **faixas conferidas**, traduzidas pelo `regime_pagamento` |

⚠️ **Dois campos lidos do contrato NÃO têm casa no Finance:** **`indice_reajuste`** e
**`dia_vencimento`** da locação.

### 6.2 ⭐⭐ A regra que decide o que vai e o que fica

*O Legal guarda o que o papel diz; o Finance guarda o que vira dinheiro.*
**Onde os dois guardam a mesma coisa, uma delas é cópia — e cópia diverge.**

Isso responde à pergunta «o cadastro do IPTU precisa de campo para todas as informações?».
**Não.** Cruzando os **11** campos que o gabarito do IPTU lê com o que o cadastro guarda:

| o Legal lê | tem casa no Finance? |
|---|---|
| `exercicio` | ✅ `meta.ano` |
| `total_a_pagar` | ✅ `meta.totalValue` |
| `vencimento_primeira` | ⚠️ **meio** — `meta.dueDay` guarda só o **dia**, não a data |
| `cadastro_imovel` · `notificacao_numero` · `endereco_imovel` · `contribuinte` · `solicitante` · `uso` · `area_construida` · `area_terreno` | 🔴 **nenhum tem** |

🔴 **Oito dos onze não têm onde pousar — e a maioria não deve ter.** Repara na natureza
deles: cadastro do imóvel, endereço, contribuinte, uso, as duas áreas. **Isso é identidade
e característica do imóvel, não dinheiro.** O Finance existe para DRE, fluxo de caixa e
conciliação bancária: precisa saber **quanto**, **quando** e **de qual unidade**. Não
precisa saber a área construída nem quem tirou a 2ª via.

### 6.3 ✅ Mas dois faltam de verdade, e são de dinheiro e prazo

1. 🔴 **A data de vencimento, e não o dia.** `meta.dueDay: 20` **assume que todas as
   parcelas vencem no mesmo dia do mês**. A Notificação dá a data da 1ª prestação.
   ⚠️ **A divergência conhecida do Taipas é exatamente isso: cadastro diz dia 20,
   Notificação diz 22/02/2026.** Guardar o dia em vez da data foi a escolha que criou a
   divergência.
2. 🔴 **O número da Notificação (o NL).** É de dinheiro, sim: dentro de um mesmo exercício,
   **a de número maior cancela e substitui a anterior** — então é o NL que diz **qual valor
   vale**. Sem ele, o Finance não sabe se o cadastro está apoiado na Notificação vigente ou
   numa que foi cancelada.
3. ⏳ **`cadastro_imovel` (o SQL da prefeitura), talvez.** Não é dinheiro, mas é o único
   identificador **estável** do imóvel — seria ele a amarrar dois cadastros ao mesmo prédio,
   em vez do `label` coincidir. **Por decidir.**

⚠️ **E uma dúvida estrutural, para o Gustavo e não para mim:** hoje o cadastro do IPTU
guarda um **valor mensal** e um **total**, e assume **parcelas iguais**. **Um IPTU com
parcelas desiguais, ou com desconto à vista, não cabe nesse formato.**

---

## 7. A ordem dos prompts — proposta

| | o quê | tamanho |
|---|---|---|
| **P1** | **A porta no Legal**: criar cadeia escolhendo a categoria, `extra_id` nulo. Resolve franquia, imóvel próprio, ari e tai. **Sem migration** — `extra_id` já é nullable. | médio, só tela |
| **P2** | **Adicionar documento a uma cadeia que já existe**, na tela dela. Reusa o painel. | pequeno |
| **P3** | **`diretor` no Finance**: novo valor no enum `app_role`, e as policies que passam a considerá-lo. ⚠️ **Mexe em `app_role`, que é usado em todo o Finance** — é o prompt mais perigoso do conjunto. | migration delicada |
| **P4** | **A tabela de pedidos** (`legal_vinculo_pedidos` ou nome melhor), com o molde do Care, e as duas funções: pedir e responder. | migration |
| **P5** | **As duas telas do pedido**: a caixa do diretor do Legal e a do diretor do Finance. | médio |
| **P6** | **Criar o cadastro a partir do contrato conferido**, ao responder um pedido. É a tradução do §5 rodando para frente. | médio |
| **P7** | **A data e o NL no cadastro do IPTU** (§6.3) — e a conciliação passa a confrontar os dois. ⚠️ Mexe em dado que já está no ar; as 2 linhas de IPTU existentes precisam ser preenchidas. | migration + tela |

⭐ **P1 e P2 valem sozinhos** e não dependem de nada do resto — dão a porta que falta hoje.
**P3 a P6 são o desenho de dois lados** e só fazem sentido juntos. **P7 é independente** e
pode vir antes, se o IPTU do Taipas for cadastrado primeiro.

---

## 8. O que fica por decidir

- ⏳ **`indice_reajuste` e `dia_vencimento` da locação**: onde moram no Finance, ou se não
  moram.
- ⏳ **O `cadastro_imovel` (SQL) entra no cadastro do IPTU?** É o único identificador
  estável do imóvel.
- ⏳ **IPTU com parcelas desiguais ou desconto à vista** — cabe no formato de hoje?
- ⏳ **O nome do papel no Finance.** `diretor` colide conceitualmente com `manager`?
  ⚠️ E `app_role` é enum usado em todo o Finance — acrescentar valor exige olhar cada
  policy que testa `has_role`.
- ⏳ **Uma cadeia avulsa (sem `extra_id`) pode ser duplicada?** Hoje a trava é «uma cadeia
  viva por `extra_id`». Sem cadastro, não há trava. **Precisa de uma, ou não?**
- ⏳ **O «Locação» → «Imóvel»** (prompt L75, escrito e não rodado) e o **L68** (a marca
  parar de dizer «contrato») entram antes ou depois? Nenhum dos dois depende deste desenho.
- ⏳ **O IPTU dentro da cadeia do imóvel** — a ideia original do Gustavo. Este desenho
  **não** a implementa: mantém uma cadeia por categoria. ⚠️ **Se ele quiser a pasta única
  de verdade**, mexe no gabarito (que é por cadeia), no `extra_id` (que é um só) e no
  `papelPrincipal`.
  ⭐ **O meio-termo, muito mais barato:** as duas cadeias continuam separadas por baixo, e
  **na tela** aparecem juntas debaixo do nome do imóvel — `IMÓVEL › ACADEMIA › [Contrato de
  locação, IPTU 2026]`. **É agrupamento de tela, não mudança de modelo.** Também por decidir.

