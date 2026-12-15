---
tipo: referencia
area: finance
---

# Estado em 26/08/2026 — onde tudo está, o que está decidido, o que está aberto

Documento de retomada. Se a conversa se perder, comece por aqui — e leia o §7 **antes** de
desenhar qualquer coisa.

---

## 1. O leitor de contratos — onde estamos

Plano de nove passos (`M4/Leitor_Prontidao_e_Cobertura.md`, §5):

| # | passo | estado |
|---|---|---|
| 1 | Guardar o contrato e ler o texto | **publicado** |
| 2 | Extrair os oito campos com citação | **publicado** |
| 3 | Tela de conferência | **publicado** |
| 4 | Comparar com o cadastro **e corrigir** | **publicado — mas com o defeito do §3** |
| 5 | Cadeia de aditivos (carência, escalonamento) | desenho pronto, ver §8 |
| 6–9 | Alertas · ficha jurídica · validações · shopping | depois |

**Builds publicadas em 26/08:** `ed30025` (ficha), `aea2dea` (badge da Conciliação + 7 ajustes),
`1e6fbe3` (comparação), `66e861a` (correção), `0b5ef3a` (7 consertos de integridade),
`40d6103` (Conciliação: textos honestos, busca por valor e documento, filtros).

**Cadastro do ACADEMIA, estado final do dia:** `Dez/2024 → Nov/2029`, 60 meses, R$ 38.000,
`meta {}`. Ver §3 para o porquê do deslocamento de um mês.

---

## 2. Decisões tomadas

**Correção do cadastro:** aponta e corrige **um campo por vez**, nunca em lote, nunca via
`saveExtra` (que apaga o `meta` inteiro), sempre UPDATE direcionado, sempre com registro em
`legal_correcoes` e com desfazer. Se o registro falhar, o UPDATE é revertido — e se a reversão
falhar, a mensagem grita *"o cadastro FOI alterado"* com o id.

**Os cinco campos sem contraparte** (índice, vencimento, locador, endereço, matrícula) apenas
**aparecem escritos na tela**. Nada muda no Finance.

**Vigência é uma correção só**, não duas: mover o início sem mover o fim transformaria 60 meses
em 59.

**Alarme mensal mede contra o padrão observado, não contra a cláusula do contrato.** Ver §5.

**Não lança, sinaliza.** Quando o extrato não bate com o cadastro, a tela aponta divergência —
nunca lança, porque o cadastro já lança e dobraria.

**A carência do ACADEMIA cai em maio, junho e julho de 2025** — os meses em que o dinheiro
saiu. Decidido em 26/08, por aplicação da regra 6 do §7.

---

## 3. O defeito aberto no passo 4 — o botão propõe o mês errado · PRIORIDADE

`aplicarCorrecao` calcula a vigência do cadastro como **início do contrato + prazo**, ou seja o
período de **ocupação**. Mas a regra do sistema é **caixa**: o cadastro tem de marcar os meses
em que o **dinheiro sai**.

No ACADEMIA: o contrato ocupa Nov/2024 → Out/2029, e como se paga *"no mês subsequente ao
vencido"*, o dinheiro sai de **Dez/2024 → Nov/2029**. O botão propõe Nov/2024. **Errado por um
mês, e errado para todo contrato que pague em atraso.**

O ACADEMIA foi acertado à mão em 26/08 (UPDATE direcionado nas quatro colunas de data, `meta`
intocado, com o motivo escrito no `notes` do cadastro). **Os outros contratos não.** Usar o
botão como está introduz o erro em vez de corrigir.

Consequência gêmea: a tela de comparação do M4 Legal agora acusa divergência de um mês para
sempre, corretamente, sobre um deslocamento deliberado. Ela precisa entender que Dez/2024 no
cadastro contra Nov/2024 no contrato **é o esperado** quando o contrato paga em atraso — e
dizer isso em vez de gritar.

**Onde está a informação para consertar:** no campo `dia_vencimento` que o leitor já extrai —
*"Todo dia 12 (doze) de cada mês subsequente ao vencido"*. É de lá que sai o deslocamento.

**Como o defeito nasceu, para não repetir:** o passo 4 foi desenhado sem ler
`M4/Competencia_Caixa_Decisao_2026-08-22.md`, que já respondia a pergunta havia quatro dias. E,
quando o documento foi lido, o desenho foi defendido com uma distinção inventada na hora
("aquela regra era sobre despesa que nasce no extrato; o aluguel nasce de um cadastro") que não
existe no documento. Por isso a regra virou o item 6 do §7.

---

## 4. Pendências do Gustavo

| o quê | onde |
|---|---|
| Conferir o campo **dia de vencimento** na ficha do ACADEMIA — o contrato se contradiz (12 vs 11), e o banco paga dia 15 | `/legal/contratos/…` |
| Confirmar com o financeiro se houve aluguel em **outubro/2024** e se **nov/2024 a abr/2025** foi cheio — o extrato no sistema só começa em 01/09/2025 e não responde | WhatsApp |
| **Certificado Santander do RDP vence 21/11/2026** — renovar leva dias, agendar para meados de outubro. ARI vence ago/2027, TAI jan/2027 | agenda |
| Rotação da senha do `worker_banco` — **três lugares**: `DATABASE_URL` nos dois apps + `PGPASSWORD` no leitor. Janela dedicada, logo após uma rodada das 06:10 | terminal |

Feitos em 26/08: teto da Anthropic baixado; `SUPABASE_SERVICE_ROLE` e `SUPABASE_URL` removidos
dos dois cofres do Fly; confirmado que a segunda máquina do leitor é standby (não gasta); o
`"confirmar mes"` do cadastro substituído pela explicação do deslocamento.

**Respondido pelo Gustavo em 26/08:** lança pelo mês em que o dinheiro sai; segue o contrato; o
boleto que chega dia 24 é do mês do dia 24 e paga no mês seguinte — o que confirma a cláusula 6
e elimina a divergência que eu havia levantado entre contrato e prática.

---

## 5. A ponte extrato × contrato — medida, parada por decisão

Ideia do Gustavo, adiada para quando o M4 Legal for estruturado de verdade. **A medição está
guardada** em `M4/Ponte_Extrato_Contrato_Medicao_2026-08-26.md`. O essencial:

- O locador extraído do contrato (`APIÁ INVESTIMENTOS E ADMINISTRAÇÕES LTDA.`) **é** o nome que
  aparece no extrato (`APIA INVESTIMENTOS E ADMI`). O locador não é dado morto — é a chave.
- **12 meses, 12 pagamentos, todos R$ 38.000.** Boleto no dia 15 (ou próximo dia útil: os três
  fora do 15 são segundas-feiras); dois PIX fora do padrão, em dez/2025 e fev/2026.
- **Três leituras do mesmo dia:** contrato diz 12, aditivo sugere 11, banco paga 15.
- **O Santander não manda CNPJ.** Seis campos no payload, `documentNumber` vem `000000`. Sobram
  nome (cortado em 25 caracteres, em duas formas), valor e dia.
- **A confiança é medida, não arbitrada:** na conta do RDP há 2.845 débitos, 396 pagadores e 76
  valores que se repetem 6+ vezes. R$ 38.000 ser único é propriedade deste contrato.

Mockups entregues (não publicados): `mockup_conciliacao_antes_depois.html` e
`mockup_casamento_extrato_contrato.html`.

**Nota:** o painel de escolher a linha, depois do `40d6103`, já mostra a composição
(`Cadastro · ACADEMIA R$ 38.000` + `Cadastro · ESTACIONAMENTO R$ 10.000` = `R$ 48.000`) com a
etiqueta `CADASTRO ×2`. É o embrião dessa ponte, e apareceu sem ter sido pedido.

---

## 6. Débito técnico anotado

**Da revisão do prompt_18** (não bloqueia, mas é a rede de segurança que falta):

- Os testes **não verificam em qual linha** o código escreve — o cliente falso descarta os
  argumentos de `.eq()`, `.in()` e `.is()`. Se alguém apagasse o `.eq("id", extra.id)` do
  UPDATE, atualizando todo o `extras`, os testes continuariam verdes.
- O alvo **`aluguel` não tem teste nenhum**, nem em `aplicarCorrecao` nem em `reverterCorrecao`.
- **Não há caso feliz de `reverterCorrecao`** — prova-se que zero linhas aborta, não que o
  cadastro volta.
- `type Cliente = { from: (t: string) => any }` pôs o cast do lado errado: o INSERT ficou
  tipado, mas `.select()` e o payload do UPDATE viraram `any`. E `vite build` **não roda `tsc`**.
- Sobrou o comentário `/** Grava o antes de volta no cadastro e carimba a linha como
  desfeita. */`, que descreve a ordem anterior à inversão.

**Da revisão do prompt_19:**

- A segunda linha da barra diz *"este valor vem do cadastro «ACADEMIA»"* quando a linha recebe
  de **dois** cadastros (usa só `cadastrosDaSelecao[0].label`). O painel logo acima acerta, com
  `CADASTRO ×2` e a lista. Meia-verdade numa tela que a build limpou de meias-verdades.
- As contagens de **Saídas/Entradas** saem de `porTexto` (antes do filtro "começados"), mas a
  contagem de **começados** sai de `porSinal` (depois do filtro de sinal). Assimétrico.
- `basePrevia` e `diretoSelecao` provavelmente viraram código morto.

**Da Conciliação** (achado ao investigar, ainda vale):

- A conciliação **não alimenta o DRE**. `banco_conciliar` só faz INSERT em `banco_conciliacoes`;
  nada lê isso e escreve em `monthly_entries`. É um livro paralelo — e agora a tela diz isso.
- A proteção **somar/substituir só existe para `kind='fixa'`**. Para `locacao`, `iptu`,
  `financiamento` e `investimento` a tela não pergunta nada. No dia em que alguém ligar a
  conciliação ao DRE, o aluguel dobra.
- `combineEntries` soma `extrasMap` **sem guarda**; a guarda existe só para `fixed`. Já hoje,
  digitar 38.000 na linha `aluguel` em Lançamentos faria o DRE mostrar 76.000.

**Outros:** `StuckGuard` mostra faixa falsa de "está demorando"; o badge da Conciliação mostra
o pendente de **uma** unidade quando o seletor está em "Todas"; `rotuloMes` com mês fora da
faixa imprime o número cru; `placarCadastro` encolhe o denominador em silêncio.

**Avisos do scanner do Lovable, conferidos em 26/08 e NÃO acionados:**
o do badge da Conciliação é **velho** (já consertado em `aea2dea`); o do M4 Care acusa três
funções (`care_is_admin_or_gg`, `care_can_access_unit`, `is_approved`) que **estão liberadas**
para `authenticated`, e a última migração é de **24/08** — nada de 26/08 causou aquilo. O que
existe de real: `care_email_has_account`, `care_accept_invites_for_user` e
`care_update_maintenance_rule` não são executáveis por usuário logado (e não são usadas em
política nenhuma), e `care_wa_sent`, `care_phone_verifications`, `care_wa_debug` têm RLS ligada
com zero política. **Não clicar em "Tentar corrigir"** — o botão está no projeto Finance e
mexeria no Care, que é outro projeto, em produção.

---

## 7. Regras invioláveis do módulo — ler ANTES de desenhar

1. **Todo campo carrega citação. Sem citação, não grava.** Está como constraint no Postgres
   (`legal_campos_citacao_ck`, `legal_correcoes_citacao_ck`), não na tela.
2. **O leitor lê; código determinístico calcula.** Nada de o modelo fazer conta.
3. **O que guarda segredo não mora dentro do que um agente de IA reescreve** — a chamada do
   modelo vive no worker do Fly, nunca no projeto Lovable.
4. **Só valor conferido por uma pessoa entra no Finance**, checado no servidor e não só
   escondendo o botão.
5. **Mês é 0-indexed em todo o M4 Finance.** Janeiro = 0.
6. **Despesa comum entra no mês em que o DINHEIRO SAI (caixa).** Financiamento vai por
   competência, pelo cronograma, porque o evento de caixa na RDP é reembolso e não a parcela.
   Decidido em **22/08/2026** (`M4/Competencia_Caixa_Decisao_2026-08-22.md`) e reafirmado em
   26/08. Consequência prática: **a vigência de um cadastro marca os meses do pagamento, não os
   da ocupação.** Num contrato que paga no mês subsequente, o cadastro fica um mês à frente do
   contrato — e isso é o certo, não um erro. Aluguel é despesa comum; não existe exceção para
   ele.
7. **Antes de desenhar qualquer coisa que escreva uma vigência, um mês ou um valor no DRE,
   procure no projeto se a regra já foi decidida.** O defeito do §3 nasceu de não fazer isso.

---

## 8. Próximos passos, na ordem

1. **`prompt_20` — o botão que propõe o mês errado (§3).** Prioridade sobre todo o resto: a
   correção precisa deslocar o mês conforme a cláusula de pagamento, e a tela de comparação
   precisa parar de acusar divergência num deslocamento deliberado. Junto vão as três miudezas
   do prompt_19 e a rede de segurança dos testes do §6.
2. **Passo 5, metade "extrair" — o escalonamento.** Desenho pronto e aprovado para leitura em
   `M4/Passo_5_Escalonamento_Desenho_2026-08-26.md`. Tabela `legal_faixas` nova (minhas mãos),
   mudança no `leitor-extrai.js` e **deploy no Fly** — não é prompt no Lovable. Gabarito já
   existe para ACADEMIA, Estacionamento RDP e Taipas.
3. **Passo 5, metade "comparar"** — agora destravada: a carência cai em maio, junho e julho de
   2025, e o alvo é o `meta.steps` do cadastro, que existe e está vazio no ACADEMIA.

