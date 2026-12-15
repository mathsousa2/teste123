---
data: 2026-09-01T20:00:00Z
titulo: A unidade deixou de sumir no celular e o subtítulo do módulo passou a valer para todo mundo — o layout do M4 Legal fechou
estado: NO AR, f180c0a6
---

Fecha os **dois ⏳ que o registro das 19h45 deixou por escrito**, e com eles o desenho do
protótipo de 31/08 e do mockup do consolidado. Prompt L60, commit `f180c0a6`, dois arquivos,
**três palavras a menos e uma classe a menos** — nenhuma linha nova de lógica.

#### O que mudou, e por quê

- ⭐ **`hidden sm:block` saiu do `<LegalUnidadeNaBarra />`.** A unidade sumia abaixo de 640px —
  **exatamente onde ela mais importa.** O Diretor que entrou ontem usa o módulo pelo celular, e é
  no telefone, sem as pistas do desktop, que saber se você está em «Todas as unidades» ou em «Rio
  das Pedras» vale mais. `min-w-0`, `truncate` e o `border-l pl-3` ficaram: são eles que fazem o
  nome **encolher em vez de empurrar** a barra.
- ⭐ **`isAdmin &&` saiu da condição do subtítulo** no `AppShell`. Passou de
  `{isAdmin && !previewActive && (` para `{!previewActive && (`.

> **O subtítulo diz qual módulo é. Não é informação privilegiada** — esconder de quem não é admin
> nunca teve razão escrita, e deixava a barra de todo mundo menos identificável que a do dono.

⚠️ **`!previewActive` ficou de propósito.** No «Ver como investidor» o admin está fingindo ser
outra pessoa e o cabeçalho é reduzido por desenho.

⚠️ **E isto muda o Finance e o Care de propósito**, porque o `AppShell` desenha a barra dos três:
gerente, investidor e sócio passam a ver **FINANCEIRO**; quem não é admin no Legal passa a ver
**JURÍDICO**. Estava escrito no prompt e foi aceito assim.

---

#### Medido em produção, no DOM, não no relatório do agente

Em `/legal/contratos`, lendo a classe que de fato foi para o ar:
```json
{"unidadeExiste": true,
 "unidadeClasses": "min-w-0 border-l border-border pl-3 text-[11px] text-muted-foreground truncate",
 "unidadeVisivel": true, "subtituloExiste": true, "subtituloTexto": "JURÍDICO"}
```
⭐ **Não há `hidden` nenhum na classe** — é a prova direta de que a unidade renderiza em qualquer
largura, e não uma inferência do que o agente disse ter feito.

As larguras da barra, a 1400px:
```json
{"blocoMarca": 136, "unidade": 114, "menuUsuario": 132, "voltarAoHub": 109,
 "hubEscondidoNoCelular": true,
 "gridDaBarra": "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"}
```
⭐ **O `minmax(0,1fr)_auto` é o que garante o pior caso.** No celular o «Voltar ao hub» já não
aparece (`hidden md:inline-flex`), e a coluna da esquerda pode encolher até zero enquanto o menu
do usuário fica em `auto`. **O pior caso possível é o nome da unidade aparecer cortado — nunca o
menu do usuário ser empurrado para fora.**

E o teste do contrário, em `/legal/usuarios`:
```json
{"textosDaBarra": ["JURÍDICO", "M4 Legal"], "temUnidade": false}
```
⭐ **Fora da árvore a barra continua sem unidade**, como o item 5.2.3 do L59 mandou. Escrever
«Todas as unidades» ali seria afirmar um fato que a tela não sustenta.

---

#### ⚠️ Dois pontos que eu NÃO consegui medir, e é o que falta para o fecho ser completo

- **O subtítulo para não-admin.** Eu sou admin: a minha tela mostra «JURÍDICO» **pela condição
  antiga e pela nova**, e portanto não prova nada. O que eu tenho é a condição no código, e ela é
  `{!previewActive && (`. ⚠️ **Só a tela do Leandro responde isso** — se ele vir «JURÍDICO» na
  barra do celular, está provado.
- **Um render real a 390px.** ⚠️ **O `resize_window` não muda o viewport de renderização** — duas
  tentativas, e as capturas voltaram na mesma largura, com os elementos `hidden md:` ainda
  visíveis. Por isso a medição foi feita lendo o `className` publicado com `javascript_tool`, em
  vez de olhar uma tela estreita. Pela captura do celular do Gustavo, a folga livre na barra é de
  ~134px CSS contra os ~126px que «Todas as unidades» ocupa; **cabe, e o grid garante o resto.**

#### Uma nota de método
⭐ **Duas vezes nesta noite a medição indireta bastou porque a direta era impossível** (o `/care`
que não renderizou no L59, o 390px agora), e **nas duas eu escrevi que era inferência.** É a
diferença entre «não consegui medir, eis o que sustenta» e afirmar que testei.

#### ⏳ Fica aberto
- ⚠️ **A ordem da barra continua `marca … ← Voltar ao hub`**, e o mockup tem
  `← Hub │ marca │ unidade`. **Eu recomendei não mexer:** reordenar toca os três módulos para
  ganhar estética, e o `AppShell` é o arquivo onde um erro atinge tudo.
- **Primário / Secundário / Extra** — decisão de 31/08 nunca construída; não existe coluna
  `posicao`, e talvez o `extra_id` a tenha superado.
- As **13 reconferências** (ACADEMIA 11, ESTACIONAMENTO 2, de 23) — **é ato de pessoa**, o
  `conferido_por` registra quem atestou.
- A **porta de entrada da franquia** (gabarito da S312): nenhuma tela cria `perfil = 'franquia'`.
- **Provar os três aceites** com convite novo — ninguém reproduziu o travamento.
- A decisão sobre o **segundo perfil de leitura** (financiamento vs. locação), e o cadastro de
  Aricanduva/Taipas: **os 59 `extras` estão todos em Rio das Pedras**, vários com nome de
  Aricanduva; e **9 financiamentos somando R$ 209.076,35/mês** não têm contrato no Legal, contra
  R$ 50.000/mês que têm.
- **Dívidas conhecidas:** a coluna morta `legal_invites.unit_id`; o nome do
  `0010_legal_perfil_e_limpeza.sql`, que promete uma limpeza que o Lovable recusou; a faixa
  desenhando `0 · 0 · 0` nos níveis 2 e 3 durante o carregamento; `/finance/convite` sem token
  desenhando tela de aceite enquanto o Legal diz «Nada para aceitar aqui»; o
  `scopeWording: "unidade"` do Care, que erraria a redação de um convite com duas unidades.
