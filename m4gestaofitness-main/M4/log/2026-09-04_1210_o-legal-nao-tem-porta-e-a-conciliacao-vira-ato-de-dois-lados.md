---
data: 2026-09-04 12:10 UTC
titulo: O Legal não tem porta, e a conciliação vira ato de dois lados
estado: DESENHADO, NADA IMPLEMENTADO
---

- O Gustavo apontou: *«hoje o legal nao possui opcao de incluir pelo legal o contrato,
  assim como nao da pra entrar na academia no legal para entrar nos grupos e inserir
  contratos»*. Medi e é maior do que ele descreveu. O desenho completo ficou em
  `M4/Legal_Vinculo_e_Conciliacao_Desenho_2026-09-04.md`.

## O buraco, medido

- 🔴 **`ImportarContratoPanel` é usado em UM arquivo** — `finance/cadastros.tsx`, em dois
  pontos. **As quatro rotas do M4 Legal são todas somente-leitura**, e a tela da cadeia não
  tem nenhum caminho de upload.
- 🔴 **A pasta «Franquia» é promessa que o sistema não pode cumprir.** A categoria vem de
  `perfilDoKind(cadastro.kind)`, e `franquia.kindDoFinance` é **`null`**. **Nenhuma cadeia
  de franquia pode nascer, por caminho nenhum.**
- ⚠️ **As 59 linhas de `extras` são todas de `rdp`.** Araraquara e Taipas não têm porta.
- ⭐ **`legal_contratos.extra_id` já é `nullable`** — o banco já aceita cadeia sem cadastro.
  **O buraco é de tela, não de modelo.**

## 🔴 O obstáculo que eu ia construir sem ver

- A primeira ideia era a porta listar os cadastros do Finance. **A policy `extras_read` só
  conhece `user_roles`** — quem tem papel só no Legal **não vê uma linha**, e a lista viria
  **vazia, sem erro**. **«não sei» ≠ «não há», agora dentro de uma policy.**
- ⚠️ **E não apareceria testando:** das 7 pessoas com papel, só 2 têm papel no Legal, e as
  duas também têm no Finance. **Funciona hoje por coincidência.**
- 🔴 **`legal_convite_aceitar` grava só em `legal_user_roles`** — o caminho normal de trazer
  um advogado produz exatamente a pessoa para quem a porta não funcionaria.

## O desenho do Gustavo, e por que ele resolve isso sozinho

- **Três passos: importar/criar → conferir → conciliar.**
- A conciliação vira **ato de dois lados**: admin concilia direto; **diretor do Finance
  pede e o diretor do Legal escolhe o contrato**; e vice-versa.
- ⭐⭐ **Ninguém precisa ver a lista do outro lado. Cada um escolhe do seu.** Nenhuma policy
  precisa ser afrouxada.
- **Medido:** `legal_role` já tem **`diretor`**; `app_role` **não tem** — é o papel que ele
  vai criar. ⚠️ `app_role` é enum usado em todo o Finance; acrescentar valor exige olhar
  cada policy que testa `has_role`. **É o passo mais perigoso do conjunto.**
- ⭐ **A mecânica já existe no M4 Care e não precisa ser inventada:**
  `care_maintenance_rule_proposals` + `care_submit_...` (propõe) + `care_decide_...`
  (decide). As colunas de lá são o molde.

## ⭐⭐ A trava que caiu do dado

- Comparei as faixas lidas do contrato do ESTACIONAMENTO com o `meta.steps` do cadastro:
  **do 1º mês R$ 7.000 / do 4º R$ 10.000 / do 13º R$ 12.000** contra **fev/2026 / mai/2026
  / fev/2027**, mesmos valores. O contrato começa em 13/02/2026 — **batem exatamente.**
- 🔴 **Prova que hoje alguém traduziu isso de cabeça.** E o `regime_pagamento` é a regra que
  faz a tradução: **o sistema já sabe traduzir, só nunca usou isso para criar.**
- ⭐ **E a trava:** o ESTACIONAMENTO tem as 3 faixas conferidas; a ACADEMIA tem as 4 com
  `conferido_em: null`. **Criar cadastro a partir de campo não conferido seria pôr no
  Finance um número que ninguém atestou.** Portanto **conciliar sem conferir é impossível
  por construção** — a ordem dos três passos é necessidade, não preferência.

## Achados menores

- ⚠️ **`indice_reajuste` e `dia_vencimento` da locação não têm casa no Finance.** O IPTU tem
  `meta.dueDay`; a locação não tem onde guardar nem um nem outro. ⏳ Por decidir.
- **O caminho do IPTU avulso já funciona hoje** e a porta é o Finance: existe o cadastro
  `kind='iptu'`, o cartão dele tem a marca do Legal, e por ali se importa a Notificação. O
  `papelPrincipal` da categoria IPTU é `notificacao`, **não um contrato** — imóvel próprio
  não deixa pendência.

## ⚠️ Erros meus nesta sessão

- 🔴 **O Gustavo pediu uma troca de nome («Locação» → «Imóvel») e eu devolvi uma reforma de
  arquitetura.** Ele teve de me corrigir: *«só falei pra trocar o nome»*. **Respondi a
  pergunta que achei interessante em vez da que ele fez.** O L75 saiu depois, com uma linha.
- ⚠️ **Ia construir a porta sobre `extras_read` sem conferir a permissão.** Só não virou
  bug porque medi antes de escrever o prompt — mas medi depois de já ter proposto o desenho
  numa pergunta de escolha, o que é tarde.

## Pendências

- ⏳ **P1 e P2 do desenho** (a porta e o «adicionar documento») valem sozinhos e não
  dependem do resto.
- ⏳ **L75** (Locação → Imóvel) e **L68** (a marca parar de dizer «contrato») escritos e não
  rodados.
- ⏳ **`fly deploy` do worker** — a corrente L69→L74 continua fora do ar.
- ⏳ **Publicar** o `63ff961b`.
- ⏳ **Fundir a branch `claude/claude-md`** (`9ce4b510`).
- ⏳ **As 4 perguntas ao Lovable.**
