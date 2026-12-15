---
tipo: referencia
area: legal
---

# A dependência não declarada e o peso do rodapé
## Parecer, raciocínio e prompt

**M4 Legal · 28/08/2026 · sobre o commit `42fbf379` ("Fechou lógica de selos legais")**

> Substitui os dois prompts rascunhados em `M4/Legal_Conferencia_e_Prompts_Pendentes_2026-08-28.md`. A conferência do build continua válida naquele arquivo; o prompt a usar é o daqui.

---

# 1 · O que eu acho

## Parte A — faça

Não é gosto. `cadastros.tsx` importa `@radix-ui/react-visually-hidden`, e esse pacote **não está no `package.json`** — conferi o arquivo inteiro: as dependências `@radix-ui` vão de `react-accordion` a `react-tooltip`, sem `react-visually-hidden`, e o diff do commit não toca o `package.json`.

Funciona hoje por acidente: o `@radix-ui/react-dialog` traz esse pacote como dependência transitiva e o bun o iça para a raiz do `node_modules`. É a pior categoria de bug — **não aparece nos 785 testes, não aparece no build, não aparece na tela**. Aparece daqui a três meses, numa instalação limpa com outro içamento, ou num bump do Radix que largue a transitiva, e aí o sintoma é "o projeto não compila mais" sem nada no diff recente que explique.

## Parte B — opcional, mas eu faria

Nada quebra se você não fizer. É decisão de produto, não correção.

O argumento para fazer não é estético, é de **durabilidade de decisão**. O commit `48851421` tomou duas decisões deliberadas: na cadeia sem contrato principal, "Enviar o contrato principal" era o primário e a ficha caía para link, porque completar a cadeia importa mais que abrir a ficha; e "acompanhar" ficava como link discreto, porque é ação passiva. O commit `42fbf379` desfez as duas **como efeito colateral** de ancorar o botão cheio. Ninguém pediu, ninguém percebeu, e o diff não avisa.

Esse é o padrão que mais custa neste projeto. A aba Processos voltou assim. O badge do `AppShell` sumiu assim. O `types.ts` foi regenerado assim. Uma decisão que vive só no arranjo do JSX morre no próximo refactor; uma decisão escrita como **regra** ("o mais pesado por último") sobrevive, porque a próxima pessoa que mexer tem de violá-la explicitamente para desfazê-la.

Se você achar que o rodapé atual está bom — o botão cheio realmente parou de pular, o objetivo foi atingido — apagar a Parte B é legítimo. Só apague junto os itens 6 a 9 do aceite.

## Juntar ou fatiar

Eu tinha fatiado em dois prompts. Você juntou. Com a tabela de escopo por arquivo que você escreveu, o risco é pequeno e é um round-trip a menos — mantive junto. O custo real: se a Parte B sair de um jeito que você não goste, reverter leva a Parte A junto e você refaz. Dá para conviver, desde que você olhe o `git diff --stat` antes de aceitar.

---

# 2 · Por que cada instrução está no prompt

## Parte A

**Por que `sr-only` e não declarar a dependência.** Declarar seria igualmente correto — e mais correto ainda se vocês pretendem usar `VisuallyHidden` em outros lugares. Escolhi `sr-only` por dois motivos: mexer em `package.json` e `bun.lock` produz diff que ninguém lê (é exatamente onde acidentes se escondem), e o projeto **já tem a idioma** — `sr-only` é usado dentro do próprio `src/components/ui/dialog.tsx`, no `<span className="sr-only">Close</span>` do botão de fechar. Menos superfície, mesma acessibilidade. Se um dia precisarem do `VisuallyHidden` de verdade, aí declara-se a dependência com esse propósito, não de carona.

**Por que o `DialogTitle` tem de sobreviver.** A tentação seria apagar o cabeçalho do Dialog inteiro. O Radix 1.1 exige `DialogTitle` dentro de `DialogContent` para dar nome acessível ao diálogo, e reclama sem ele. Apagar tudo trocaria um defeito cosmético por um de acessibilidade — de novo o padrão de "consertar" criando outro problema. Por isso o título continua existindo, escondido.

**Por que a descrição escondida entra.** Isto é escopo extra, e assumo: o aviso `Missing Description or aria-describedby` já dispara duas vezes toda vez que o painel abre, é anterior a esta mudança, e mora no mesmo `DialogContent` que já vamos editar. Custa três linhas. Se você preferir um diff estritamente mínimo, apague o item 4 e o item 13.5 do aceite.

**Por que o import morto é, na verdade, o item mais importante da Parte A.** O `DialogHeader` ficou órfão quando o cabeçalho visível saiu — conferi: `DialogHeader` e `DialogTitle` só aparecem no bloco das linhas 301-306, e existe um único `<Dialog` no arquivo inteiro.

Um import órfão parece detalhe de lint. Neste projeto, é o gatilho de uma regressão documentada: a aba Processos voltou ao M4 Care em 24/08 **porque** a remoção de 24/07 deixou um `import { ProcessosView }` e um `const canSeeProcessosSubtab` sem uso, e numa auditoria de código morto isso pareceu bug a ser religado. Deixar outro import órfão neste mesmo repositório é convidar a mesma auditoria a "consertar" de novo daqui a um mês. O item 5 não é limpeza — é prevenção de reincidência.

## Parte B

**Por que peso e não peça.** "Peça A sempre em cima e sempre cheia" é um arranjo; "o mais pesado por último" é uma regra. A diferença prática é que a regra **gera a tabela inteira** a partir de um princípio, então um agente futuro não consegue aplicá-la pela metade sem que a inconsistência salte. O arranjo, ao contrário, é só uma escolha de ordem no JSX — invisível para quem chega depois.

**Por que o rótulo saiu da tabela.** Na sua versão a tabela atribuía rótulo à Peça A linha a linha, e escrevia `Ver a ficha ›` na linha `semContratoPrincipal`. Como essa linha vem antes da linha `acompanhar`, uma cadeia em `recebido` **e** sem contrato principal passaria a dizer "Ver a ficha ›".

Esse combo não é hipótese: é o estado imediatamente após alguém subir só um aditivo numa cadeia nova — status `recebido`, `pendencias.sem_contrato_principal = true`. É literalmente o primeiro estado que o fluxo restaurado neste ciclo produz. A ficha ainda não tem nada lido; mandar o usuário para ela seria mentira. Por isso a tabela decide só peso e ordem, e o rótulo continua vindo de `m.acao`, como hoje.

**Por que repetir o aviso sobre `est!`, se ele já foi consertado.** Porque a guarda é invisível. Um agente reorganizando o rodapé pode achar que `{est && (…)}` é ruído e "simplificar" para `est!.contratoId` — e o efeito, numa locação sem contrato, é a página inteira em "This page didn't load", porque nem a rota nem o componente têm `errorComponent`. É a falha que quase entrou no commit `48851421` e foi pega a tempo. Custa duas linhas repetir; custa uma tela preta esquecer.

## O aceite

**"Não escreva que testou o que não deu para testar."** Prompt que exige verificação impossível ensina o agente a fingir verificação — e uma vez que ele aprende que "testei" é uma frase e não um ato, o aceite inteiro perde valor. Aqui o caso é concreto: existem **duas** locações no banco, ambas em `conferido` e ambas com contrato principal. Cinco das seis linhas da tabela não têm dado. Pedir screenshot delas seria pedir invenção; pedir o trecho de código é verificável e honesto.

**O teste do contrário.** Nos acidentes deste repositório, o que quebrou nunca foi o que se pediu — foi o que ninguém mencionou. Por isso o aceite nomeia explicitamente o que **não** pode mudar: o selo do ESTACIONAMENTO, o placar da ACADEMIA, o halo, o badge. Se algum deles mexer, a mudança passou do escopo.

**`git diff --stat` com a ressalva do `types.ts`.** Não é formalidade: em 28/08 o agente alterou `src/integrations/supabase/types.ts` sozinho, num commit que deveria ter um arquivo só — mudou a string `PostgrestVersion` de `14.17` para `14.5`. É regeneração automática, inofensiva, e **não deve ser revertida**. Sem essa ressalva, um agente obediente tentaria "consertar" a contagem desfazendo algo que não controla.

**"Se algum teste existente precisou mudar, pare e explique."** Essa linha é sua e é a melhor do aceite. Teste que o agente reescreve para passar é teste que deixou de valer, e a reescrita nunca aparece como problema — aparece como sucesso.

---

# 3 · O que eu deixaria de fora desta fatia

- **A justaposição "3 de 3 conferem" logo acima de "não dá para conciliar"**, no balão do ESTACIONAMENTO. A frase explica, mas a leitura estranha na primeira vez. É decisão de texto, não de layout, e merece uma fatia própria com você decidindo a redação.
- **O reenvio de verdade** (`reenviarParaLeitura`) chegando ao balão. Continua morando só em `/legal/contratos`, dentro da linha expandida do documento, governado pelo `ocr_status` do documento — que o cartão não conhece. É uma fatia inteira, não um apêndice.
- **Publicar.** Nada foi publicado. Continua sendo decisão sua, no momento que você escolher.

---

# 4 · O prompt

> Copie daqui até a linha **"Fim do prompt"**.

---

# A dependência não declarada, e o peso do rodapé

1. **Escopo: exatamente dois arquivos, e cada um só pode receber o que a sua parte descreve.**

   | arquivo | o que pode mudar nele |
   |---|---|
   | `src/routes/_authenticated/finance/cadastros.tsx` | só a **Parte A** |
   | `src/components/legal/LegalMarcaBotao.tsx` | só a **Parte B** |

   As duas partes não se tocam: nenhuma linha de uma pode aparecer no arquivo da outra. Nenhum outro arquivo, em nenhuma hipótese — em particular **não** altere `package.json`, `bun.lock`, `src/components/ui/dialog.tsx`, `src/lib/legal/*`, `src/routes/_authenticated/legal/*`, `ImportarContratoPanel.tsx`, nem nada do Care ou do resto do Finance. Nenhuma tabela, policy, RPC, migration ou bucket. Se algo fora destes dois arquivos precisar mudar, **pare e diga** em vez de fazer.

---

## Parte A — tirar a dependência não declarada

*Arquivo: `src/routes/_authenticated/finance/cadastros.tsx`.*

2. **O problema.** A linha 14 traz `import { VisuallyHidden } from "@radix-ui/react-visually-hidden"`. Esse pacote **não está declarado no `package.json`** — as dependências `@radix-ui` do projeto vão de `react-accordion` a `react-tooltip` e não incluem `react-visually-hidden`. O import resolve hoje apenas porque `@radix-ui/react-dialog` traz esse pacote como dependência transitiva e o bun o iça para a raiz do `node_modules`. Numa instalação limpa com outro içamento, ou num bump do Radix que largue essa transitiva, o build quebra sem aviso.

   Junto disso, toda vez que o painel de importar contrato abre, o console registra *"Warning: Missing `Description` or `aria-describedby={undefined}` for {DialogContent}"*. É anterior a esta mudança, mora no mesmo `DialogContent`, e sai de graça no mesmo conserto.

3. **Troque o `VisuallyHidden` por `sr-only`.** Remova o import de `@radix-ui/react-visually-hidden` e troque

   ```tsx
   <VisuallyHidden>
     <DialogTitle>Importar contrato{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>
   </VisuallyHidden>
   ```

   por

   ```tsx
   <DialogTitle className="sr-only">Importar contrato{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>
   ```

   A razão: o `DialogTitle` do projeto repassa `className` por `cn` (conferido em `src/components/ui/dialog.tsx`), e a classe `sr-only` já é usada dentro desse mesmo arquivo, no `<span className="sr-only">Close</span>` do botão de fechar. Mesmo efeito de acessibilidade, nenhuma dependência nova.

4. **Acrescente uma descrição escondida**, logo abaixo do título:

   ```tsx
   <DialogDescription className="sr-only">
     Envie o contrato, um aditivo ou um anexo desta locação para leitura no M4 Legal.
   </DialogDescription>
   ```

   Importe `DialogDescription` de `@/components/ui/dialog` — ele já é exportado de lá. É isso que apaga o aviso do console.

5. **Remova o import morto.** A linha 13 ainda importa `DialogHeader`, sem nenhum uso desde que o cabeçalho visível do diálogo saiu. `LegalSelo` continua sendo usado no arquivo e **fica**. Confira por busca antes de remover qualquer nome dessa linha: só tire o que não tiver nenhuma ocorrência restante.

6. **O que não pode mudar na Parte A.** O `[&>button.absolute]:hidden` no `className` do `DialogContent` **continua** — é ele que esconde o ✕ do Radix, e o painel segue com **um** cabeçalho e **um** ✕. O nome acessível do diálogo continua sendo `Importar contrato — <nome da locação>`; não mude o texto. `ImportarContratoPanel` sai idêntico, inclusive nas props.

---

## Parte B — devolver o peso a quem tinha

*Arquivo: `src/components/legal/LegalMarcaBotao.tsx`.*

7. **O problema.** No rodapé do balão, a Peça A (ficha/acompanhar) é hoje **sempre** o botão cheio e sempre a de cima, e a Peça B (envio) é sempre a contornada de baixo — só fica cheia quando está sozinha (`primario = !est`). Isso ancorou o botão cheio, que era o objetivo, mas custou duas coisas:

   - Na cadeia **sem contrato principal**, "Enviar o contrato principal" — a ação que completa a cadeia — virou o contornado, e "Ver a ficha" virou o cheio. Completar a cadeia importa mais que abrir a ficha.
   - Nos status `recebido` e `lendo`, "acompanhar no M4 Legal ›" era link de texto discreto e virou botão azul cheio. Acompanhar é ação passiva: não há nada a fazer ainda, e um botão cheio ali compete com o resto da tela.

8. **A regra nova é de peso, não de peça.**

   ```
   peso:  link de texto  <  botão contornado  <  botão cheio
   o elemento de MAIOR peso é sempre o ÚLTIMO (o de baixo).
   ```

   Assim o botão cheio fica ancorado embaixo em todos os casos em que existe, e quem troca de posição são as peças, não o peso visual.

9. **Quem é o cheio e em que ordem — tabela lida de cima para baixo, o primeiro caso que casa ganha.**

   | estado | Peça A | Peça B | ordem |
   |---|---|---|---|
   | `carregando` | não existe | `Contrato`, contornada, desabilitada | só B |
   | sem `est` | não existe | `Importar contrato`, **cheia** | só B |
   | `est.status === "arquivado"` | link de texto | `Importar contrato`, **cheia** | A em cima, B embaixo |
   | `est.semContratoPrincipal` | link de texto | `Enviar o contrato principal`, **cheia** | A em cima, B embaixo |
   | `m.acao === "acompanhar"` | link de texto | `Adicionar aditivo ou anexo`, contornada | A em cima, B embaixo |
   | demais (`lido` / `conferido` / `erro`) | **cheia** | `Adicionar aditivo ou anexo`, contornada | B em cima, A embaixo |

   **O rótulo da Peça A não entra nesta tabela.** Ele continua vindo de `m.acao`, exatamente como hoje: `acompanhar` → `acompanhar no M4 Legal ›`; caso contrário `Ver e corrigir` quando há divergências, senão `Ver a ficha`. A tabela decide **só** quem é o cheio e a ordem. Isso importa num caso concreto: uma cadeia em `recebido` **e** sem contrato principal — o estado logo depois de subir só um aditivo numa cadeia nova — tem de continuar dizendo `acompanhar no M4 Legal ›`, porque a ficha ainda não tem nada lido.

10. **Regras de apoio.** Nunca as duas cheias ao mesmo tempo. No estado `acompanhar` **nenhuma** é cheia, de propósito: não há ação urgente. Os **rótulos não mudam** — são exatamente os que já existem hoje; o que muda é peso e ordem. O `disabled={carregando || !podeImportar}` e o `motivoTrava` em letra miúda continuam como estão.

11. **A guarda de nulo continua.** A Peça A é renderizada **somente** dentro de `{est && ( … )}`, lendo `est.contratoId` sem asserção. **Não reintroduza `est!` em lugar nenhum do arquivo:** sem guarda, uma locação sem contrato lança em tempo de render, e nem a rota nem o componente têm `errorComponent` — o erro sobe até o boundary da raiz e pinta a página inteira de "This page didn't load".

12. **O que não pode mudar na Parte B.** O corpo do balão sai idêntico: título, frase, placar, números, o aviso de faixas em letra miúda, a linha do `erro` com link para `/legal/contratos`, a trilha do `detalhes ›`, o badge e o halo. `marcaLegal`, a precedência dos cinco degraus e o texto do aviso continuam em `upload.ts`, **intocados**.

---

## Aceite

13. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu para testar** — prefiro o item em branco com a razão.

    **Parte A**

    1. Buscar `VisuallyHidden` e `react-visually-hidden` em `cadastros.tsx`: **zero** ocorrências.
    2. Buscar `DialogHeader` em `cadastros.tsx`: **zero** ocorrências.
    3. Abrir o painel pela locação `ACADEMIA` (Rio das Pedras): **um** cabeçalho, **um** ✕.
    4. O diálogo continua com nome acessível `Importar contrato — ACADEMIA`.
    5. Console ao abrir o painel: **sem** o aviso de `aria-describedby`.

    **Parte B**

    6. `ACADEMIA` (conciliado): `Adicionar aditivo ou anexo` contornado **em cima** e `Ver a ficha` cheio **embaixo**.
    7. `ESTACIONAMENTO` (degraus não lidos): mesmo arranjo — o cheio embaixo.
    8. No banco existem apenas duas locações, ambas em `conferido` e ambas com contrato principal. Portanto **só a última linha da tabela (`demais`) é testável na tela**. Para as outras cinco — `carregando`, sem `est`, `arquivado`, `semContratoPrincipal` e `acompanhar` — **não diga que testou**: cole o trecho de código que implementa cada uma.
    9. Buscar `est!` em `LegalMarcaBotao.tsx`: **zero** ocorrências.

    **As duas**

    10. **Teste do contrário:** o selo e o texto não mudam. `ESTACIONAMENTO` continua `Degraus não lidos — não dá para conciliar` com o aviso literal do leitor; `ACADEMIA` continua `Conciliado com o contrato · 4 de 4 conferem`, com halo e sem badge.
    11. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste existente precisou mudar, **pare e explique antes de entregar**.
    12. `git diff --stat` colado: **exatamente 2 arquivos**, e diga em uma linha o que cada um recebeu. Regeneração automática de `src/integrations/supabase/types.ts` não conta e **não deve ser revertida**.

---

**Fim do prompt.**

