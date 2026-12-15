---
tipo: referencia
area: legal
---

# M4 Legal — conferência do build e prompts pendentes
**28/08/2026 · commit `42fbf379` "Fechou lógica de selos legais"**

---

## Veredito em uma linha

Passou. A regra nova funciona e bate com o banco, o cabeçalho duplo foi resolvido do jeito certo, o botão cheio parou de pular. Ficaram **uma dívida técnica real** (dependência não declarada) e **duas decisões de peso que mudaram de carona**.

---

## 1. Conferência

### 1.1 Escopo e diff

7 arquivos, todos em Legal + a tela `finance/cadastros` (que hospeda a marca do Legal):

| arquivo | o que mudou |
|---|---|
| `src/lib/legal/upload.ts` | `marcaLegal` ganha o degrau `degrausNaoLidos` e o campo `avisoFaixas` |
| `src/lib/legal/veredito.ts` | `ResumoVeredito` ganha `degrausNaoLidos` |
| `src/lib/legal/contratos.functions.ts` | passa a ler `legal_contratos.faixas_aviso` |
| `src/lib/legal/__tests__/legalPuro.test.ts` | 5 testes novos para a regra |
| `src/components/legal/LegalMarcaBotao.tsx` | aviso no corpo + rodapé reordenado |
| `src/routes/_authenticated/finance/cadastros.tsx` | cabeçalho do Dialog escondido |
| `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | aviso no cabeçalho da ficha, removido do `BlocoDegraus` |

**Nenhum arquivo compartilhado** (`AppShell`, `__root`, `router`, `registry`, `styles`), **nenhuma migration**, e o `types.ts` **não** foi regenerado desta vez.

⚠️ **O commit é maior que o pedido cosmético que o originou.** Veio junto uma regra de negócio nova. Se o prompt pediu as duas coisas, tudo certo; se declarou só as cosméticas, o escopo estourou.

### 1.2 Regra nova — `faixas_aviso` bloqueia «conciliado»

Quando `legal_contratos.faixas_aviso` está preenchido, o leitor viu escalonamento no contrato e não conseguiu ancorá-lo em meses. Com isso, **«conciliado» fica indisponível** — mesmo com todos os campos conferindo. Não muda nenhuma conta; só tira o prêmio da mesa.

Precedência em `marcaLegal`, lida de cima para baixo:

1. `semRegime` — regime não respondido.
2. `diverge > 0` — divergência concreta ganha da incerteza (é mais acionável).
3. **`degrausNaoLidos`** — «Degraus não lidos — não dá para conciliar», badge `!`, opacidade 0,75.
4. `comparaveis === 0` — nada comparável.
5. tudo confere → «Conciliado com o contrato», halo, opacidade 1.

O texto do leitor vai **literal** para o balão, via `avisoFaixasNaoAncoradas` (`escalonamento.ts`). Nunca parafraseado.

**Refeito à mão contra o banco:**

| locação | `faixas_aviso` no banco | o que a tela mostra |
|---|---|---|
| ACADEMIA | `null` | «Conciliado com o contrato · 4 de 4 conferem», halo, sem badge — **inalterado** |
| ESTACIONAMENTO | `faixa 1: não consegui ler o mês "Do7ºao 3º mês"` | «Degraus não lidos — não dá para conciliar», badge `!`, com o aviso literal |

O caso é legítimo: a NOTA DO LEITOR na ficha mostra que o OCR leu "Do 1º ao 3º mês" como "Do7ºao 3º mês". A regra pegou um contrato que realmente não dá para conciliar.

**Cartão e ficha dizem a mesma coisa.** A ficha mostra o mesmo título e o mesmo aviso, ao lado de «3 de 3 conferem». O aviso aparece **uma vez só** na página — o `aviso={null}` no `BlocoDegraus` evitou a duplicação, como o comentário do código prometia.

As duas telas calculam por caminhos diferentes mas **equivalentes**: o cartão usa `avisoFaixasNaoAncoradas(e.faixasAviso) != null`; a ficha usa `!!(e.faixasAviso && e.faixasAviso.trim())`. A primeira devolve `null` exatamente quando a string é vazia ou só espaço. Não vão divergir.

*Detalhe de leitura:* no balão, «3 de 3 conferem» aparece logo acima de «não dá para conciliar». A frase explica, mas a justaposição estranha na primeira leitura.

### 1.3 Cabeçalho duplo do painel — resolvido

`DialogTitle` embrulhado em `VisuallyHidden` (mantém o nome acessível) + `[&>button.absolute]:hidden` no `DialogContent` (some o ✕ do Radix, que não vinha do `DialogHeader` e sim do componente compartilhado).

Conferido ao vivo: **1 cabeçalho, 1 ✕**, nome acessível do diálogo `"Importar contrato — ESTACIONAMENTO"`. O `LegalSelo` continua usado em `cadastros.tsx:679`, então a importação não ficou órfã.

### 1.4 Rodapé — o botão cheio parou de pular

Regra adotada: **Peça A (ficha/acompanhar) em cima e sempre o botão cheio; Peça B (envio) embaixo, contornada, só fica cheia quando está sozinha** (`primario = !est`).

Funciona. Mas **desfaz duas decisões do commit anterior**, sem que fossem o assunto:

- `semContratoPrincipal`: antes «Enviar o contrato principal» era o primário e a ficha caía para link discreto — a ideia de que completar a cadeia importa mais que abrir a ficha. Agora a ficha é o botão cheio e o envio virou o contornado.
- `acompanhar`: era link de texto discreto; virou botão azul cheio.

Nenhum dos dois é bug. São escolhas de peso que mudaram de carona numa correção de posicionamento.

### 1.5 Conferências de rotina

- **Módulo que não era o assunto:** M4 Care abriu igual (180 máquinas, 126 a fazer, 6 solicitações, barra de abas sem Processos). Hub também (5 módulos, 3 unidades, Ago 2026, 3 de 3 fechamentos).
- **Console:** só os dois warnings pré-existentes de `aria-describedby` no `DialogContent`. Nenhum erro, nenhum `TypeError`.
- **Bundle:** o preview já servia o build novo (`upload-RTwEdMht.js`, com "Degraus não lidos") — sem o atraso de ~10 min que aconteceu no commit anterior.
- **Publicação:** não publicado. Decisão do Gustavo.

---

## 2. O que ficou pendente

| # | item | gravidade | onde |
|---|---|---|---|
| A | `@radix-ui/react-visually-hidden` importado sem estar no `package.json` | **alta** — quebra build em instalação limpa | `cadastros.tsx:14` |
| B | warning de `aria-describedby` no console toda vez que o painel abre | baixa (pré-existente) | mesmo `DialogContent` |
| C | as duas decisões de peso que mudaram de carona | decisão de produto | `LegalMarcaBotao.tsx` |

### Sobre o item A, em detalhe

As dependências `@radix-ui` declaradas vão de `accordion` a `tooltip` — **`react-visually-hidden` não está lá**, e o diff não toca o `package.json`. Resolve hoje só porque o `@radix-ui/react-dialog` traz esse pacote como dependência transitiva e o bun o iça para a raiz do `node_modules`.

Numa instalação limpa com hoisting diferente, ou num bump do Radix que largue essa transitiva, o build quebra sem aviso prévio. Duas saídas: declarar a dependência de verdade, ou trocar por `className="sr-only"` — que já é usado dentro do próprio `src/components/ui/dialog.tsx`, no botão Close. A segunda é menor e não mexe no `package.json`.

---

## 3. Prompts sugeridos

Dois prompts, fatiados de propósito. O primeiro é obrigatório e minúsculo. O segundo é decisão sua.

### Prompt 1 — tirar a dependência não declarada (obrigatório)

```
ESCOPO ÚNICO: src/routes/_authenticated/finance/cadastros.tsx.
Nenhum outro arquivo. Em particular: NÃO altere package.json, NÃO altere
src/components/ui/dialog.tsx, NÃO altere nada em src/lib/legal/,
src/components/legal/, src/routes/_authenticated/legal/, nem nada do Care ou
do resto do Finance. Se algo fora deste arquivo precisar mudar, PARE e me diga
em vez de fazer.

O PROBLEMA
A linha 14 tem `import { VisuallyHidden } from "@radix-ui/react-visually-hidden"`.
Esse pacote NÃO está declarado no package.json — as dependências @radix-ui do
projeto vão de "react-accordion" a "react-tooltip" e não incluem
"react-visually-hidden". O import resolve hoje apenas porque
@radix-ui/react-dialog traz esse pacote como dependência transitiva e o bun o
iça para a raiz do node_modules. Numa instalação limpa com hoisting diferente,
ou num bump do Radix que largue essa transitiva, o build quebra sem aviso.

Além disso, toda vez que o painel de importar contrato abre, o console registra
"Warning: Missing `Description` or `aria-describedby={undefined}` for
{DialogContent}" — duas vezes. É anterior a esta mudança, mas mora no mesmo
DialogContent e sai junto de graça.

O QUE FAZER

1) Remover o import de "@radix-ui/react-visually-hidden" e trocar

     <VisuallyHidden>
       <DialogTitle>Importar contrato{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>
     </VisuallyHidden>

   por

     <DialogTitle className="sr-only">Importar contrato{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>

   Razão: o DialogTitle do projeto repassa className via `cn`, e a classe
   `sr-only` já é usada dentro do próprio src/components/ui/dialog.tsx (no
   `<span className="sr-only">Close</span>` do botão de fechar). Mesmo efeito
   de acessibilidade, zero dependência nova.

2) Acrescentar, logo abaixo do DialogTitle, uma descrição também escondida:

     <DialogDescription className="sr-only">
       Envie o contrato, um aditivo ou um anexo desta locação para leitura no M4 Legal.
     </DialogDescription>

   Importar `DialogDescription` de "@/components/ui/dialog" (já é exportado de
   lá; some com o warning do console).

O QUE NÃO PODE MUDAR — confira antes de entregar
- O `[&>button.absolute]:hidden` no className do DialogContent CONTINUA: é ele
  que esconde o ✕ do Radix. O painel tem de seguir com UM cabeçalho e UM ✕.
- O nome acessível do diálogo continua sendo "Importar contrato — <nome da
  locação>". Não mude o texto.
- package.json e bun.lock saem idênticos.
- ImportarContratoPanel sai idêntico, inclusive nas props.
- Nenhuma tabela, policy, RPC, migration ou bucket é tocado.
- A regra dos selos do M4 Legal não é assunto deste prompt: marcaLegal,
  veredito.ts e contratos.functions.ts saem idênticos.

ACEITE — teste você mesmo e diga o resultado de cada item. Não escreva que
testou o que não deu para testar; prefiro o item em branco com a razão.
1. Buscar "VisuallyHidden" e "react-visually-hidden" em
   src/routes/_authenticated/finance/cadastros.tsx: zero ocorrências.
2. Abrir o painel pela locação ACADEMIA (Rio das Pedras): UM cabeçalho, UM ✕.
3. O diálogo continua com nome acessível "Importar contrato — ACADEMIA"
   (aria-labelledby apontando para um DialogTitle escondido).
4. Console ao abrir o painel: sem o warning de `aria-describedby`.
5. TESTE DO CONTRÁRIO: o balão da locação ESTACIONAMENTO continua dizendo
   "Degraus não lidos — não dá para conciliar", com o mesmo texto literal do
   leitor; e o da ACADEMIA continua "Conciliado com o contrato · 4 de 4
   conferem", com halo e sem badge. Nada disso pode mudar.
6. `bun run build` e `bun run test` passam.
7. `git diff --stat` colado. Deve mostrar 1 arquivo. Regeneração automática de
   src/integrations/supabase/types.ts não conta e NÃO deve ser revertida.
```

### Prompt 2 — devolver o peso a quem tinha (opcional, é decisão sua)

> Use este só se você concordar que "completar a cadeia" e "acompanhar" perderam
> peso indevidamente. Se estiver satisfeito com o rodapé atual, ignore.

```
ESCOPO ÚNICO: src/components/legal/LegalMarcaBotao.tsx. Nenhum outro arquivo.
Se algo fora dele precisar mudar, PARE e me diga em vez de fazer.

O PROBLEMA
No rodapé do balão, a Peça A (ficha/acompanhar) é hoje SEMPRE o botão cheio e
sempre a de cima, e a Peça B (envio) é sempre a contornada de baixo — só fica
cheia quando está sozinha (`primario = !est`). Isso ancorou o botão cheio, que
era o objetivo, mas custou duas decisões:

- Na locação com cadeia SEM contrato principal (`est.semContratoPrincipal ===
  true`), "Enviar o contrato principal" — a ação que completa a cadeia — virou o
  botão contornado, e "Ver a ficha" virou o cheio. Completar a cadeia importa
  mais que abrir a ficha.
- Nos status `recebido` e `lendo`, "acompanhar no M4 Legal ›" era link de texto
  discreto e virou botão azul cheio. Acompanhar é ação passiva: não há nada a
  fazer ainda, e um botão cheio ali compete com o resto da tela.

O QUE FAZER
Trocar a regra "Peça A sempre em cima e sempre cheia" por uma regra de PESO:

  peso: link de texto < botão contornado < botão cheio
  o elemento de MAIOR peso é sempre o ÚLTIMO (o de baixo).

Assim o botão cheio fica ancorado embaixo em todos os casos em que existe, e
quem troca de posição são as peças, não o peso visual.

Quem é o cheio, por estado — tabela lida de cima para baixo, primeiro caso que
casa ganha:

| estado                        | em cima                              | embaixo                                          |
|-------------------------------|--------------------------------------|--------------------------------------------------|
| carregando                    | (Peça A não existe)                  | Peça B "Contrato", contornada, desabilitada      |
| sem `est`                     | (Peça A não existe)                  | Peça B "Importar contrato", CHEIA                |
| `est.status === "arquivado"`  | Peça A "Ver a ficha ›" (link)        | Peça B "Importar contrato", CHEIA                |
| `est.semContratoPrincipal`    | Peça A "Ver a ficha ›" / "Ver e corrigir ›" (link) | Peça B "Enviar o contrato principal", CHEIA |
| `m.acao === "acompanhar"`     | Peça A "acompanhar no M4 Legal ›" (link) | Peça B "Adicionar aditivo ou anexo", contornada |
| demais (`lido`/`conferido`/`erro`) | Peça B "Adicionar aditivo ou anexo", contornada | Peça A "Ver a ficha" / "Ver e corrigir", CHEIA |

Regras de apoio:
- Nunca as duas cheias ao mesmo tempo.
- No estado `acompanhar` nenhuma é cheia, de propósito: não há ação urgente.
- A Peça A continua renderizada SOMENTE dentro de `{est && ( … )}`, lendo
  `est.contratoId` sem asserção. Não reintroduza `est!` em lugar nenhum do
  arquivo — sem guarda, uma locação sem contrato lança em tempo de render e a
  rota não tem errorComponent.
- Os RÓTULOS não mudam: são exatamente os que já existem hoje. O que muda é
  peso e ordem.
- `disabled={carregando || !podeImportar}` e o `motivoTrava` em letra miúda
  continuam como estão.

O QUE NÃO PODE MUDAR — confira antes de entregar
- src/lib/legal/upload.ts intocado: marcaLegal, a precedência dos cinco degraus
  e o texto do aviso de faixas saem idênticos.
- src/lib/legal/veredito.ts, contratos.functions.ts e escalonamento.ts
  intocados.
- src/routes/_authenticated/legal/* e src/routes/_authenticated/finance/*
  intocados.
- ImportarContratoPanel intocado.
- Nenhuma tabela, policy, RPC, migration ou bucket.
- A regra de permissão é a mesma: `podeImportar` decide, como hoje.
- O corpo do balão não muda: título, frase, placar, números, o aviso de faixas
  em letra miúda, a linha do `erro` com link para /legal/contratos, a trilha do
  `detalhes ›`, o badge e o halo saem idênticos.

ACEITE — teste você mesmo e diga o resultado de cada item. Não escreva que
testou o que não deu para testar; prefiro o item em branco com a razão.
1. Locação ACADEMIA (conciliado): balão mostra "Adicionar aditivo ou anexo"
   contornado EM CIMA e "Ver a ficha" cheio EMBAIXO.
2. Locação ESTACIONAMENTO (degraus não lidos): mesmo arranjo do item 1 — o
   cheio embaixo.
3. Não existe, no banco, locação sem contrato nem com cadeia arquivada nem com
   `semContratoPrincipal`: são só duas locações, ambas conferidas. Para essas
   três linhas da tabela, NÃO diga que testou — cole o trecho de código que as
   implementa e eu confiro na tela quando o caso aparecer.
4. TESTE DO CONTRÁRIO: o selo e o texto não mudam. ESTACIONAMENTO continua
   "Degraus não lidos — não dá para conciliar" com o aviso literal do leitor;
   ACADEMIA continua "Conciliado com o contrato · 4 de 4 conferem" com halo e
   sem badge.
5. Buscar `est!` no arquivo: zero ocorrências.
6. `bun run build` e `bun run test` passam.
7. `git diff --stat` colado. Deve mostrar 1 arquivo. Regeneração automática de
   src/integrations/supabase/types.ts não conta e NÃO deve ser revertida.
```

---

## Apêndice — o histórico desta correção

Vale registrar porque explica por que o código está como está.

1. **24/07, `958c2790`** — o Painel gerencial foi para o menu do avatar e a aba Processos saiu da barra do Care. Sobraram um `import` e uma `const` órfãos.
2. **24/08, `404311ee`** — numa auditoria de código morto, os órfãos pareceram bug e a aba foi religada. Entrou de carona num commit sobre fila offline e QR.
3. **28/08, `0304e528`** — aba removida de novo, agora com os resíduos e um comentário-trava.
4. **28/08, `48851421`** — a porta de envio de contrato voltou ao balão. Duas asserções `est!` viraram guarda de verdade (sem isso, a tela Cadastros quebraria numa locação sem contrato), e `isPending` foi trocado por `isLoading` (consulta desabilitada fica `isPending: true` para sempre no Query v5).
5. **28/08, `42fbf379`** — este. Cabeçalho duplo, rodapé reordenado, e a regra dos degraus não lidos.

**A lição que se repete:** toda vez que algo sai da UI por decisão, ou se apaga o resíduo junto, ou se deixa um comentário dizendo por que aquilo está ali. Senão a auditoria seguinte "conserta".

