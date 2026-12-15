---
tipo: referencia
area: legal
---

# M4 Legal — dependência não declarada e peso do rodapé: conferido (commit `adaf9e27`)

**"Corrigiu dependência do Radix" · 29/08/2026 00:22 UTC · 2 arquivos, exatamente os do escopo.**

Fecha as duas pendências registradas em `M4/Legal_Degraus_Nao_Lidos_e_Rodape_2026-08-28.md`.

## Parte A — `cadastros.tsx`
- `import { VisuallyHidden } from "@radix-ui/react-visually-hidden"` **removido**. O título virou `<DialogTitle className="sr-only">`. Nenhuma dependência nova; `package.json` e `bun.lock` intocados.
- `<DialogDescription className="sr-only">` acrescentado, importado de `@/components/ui/dialog`.
- `DialogHeader` saiu da linha de import (ficou órfão quando o cabeçalho visível foi removido). `LegalSelo` continua importado e usado na linha 679.
- `[&>button.absolute]:hidden` mantido.

**Na tela:** um cabeçalho, um ✕. Nome acessível do diálogo `Importar contrato — ESTACIONAMENTO`, escondido. Descrição acessível `Envie o contrato, um aditivo ou um anexo desta locação para leitura no M4 Legal`, escondida. **Console limpo ao abrir o painel** — o warning de `aria-describedby`, que disparava duas vezes por abertura, sumiu.

## Parte B — `LegalMarcaBotao.tsx`
Regra implementada como pedido, peso e não peça:

```ts
bCheia = !carregando && (!est || est.status === "arquivado" || est.semContratoPrincipal === true)
aCheia = est ? (!bCheia && m.acao !== "acompanhar") : false
ordem  = aCheia ? [PeçaB, PeçaA] : [PeçaA, PeçaB]
```

Tracei as seis linhas da tabela contra esse código e todas batem:

| estado | em cima | embaixo |
|---|---|---|
| `carregando` | — | B `Contrato`, contornada, desabilitada |
| sem `est` | — | B `Importar contrato`, **cheia** |
| `arquivado` | A link | B `Importar contrato`, **cheia** |
| `semContratoPrincipal` | A link | B `Enviar o contrato principal`, **cheia** |
| `acompanhar` | A link | B `Adicionar aditivo ou anexo`, contornada |
| demais | B contornada | A **cheia** |

O rótulo da Peça A vem de `m.acao`, fora da tabela — então uma cadeia em `recebido` **e** sem contrato principal continua dizendo `acompanhar no M4 Legal ›`, que era o caso concreto em risco. O comentário no código registra o porquê.

Nenhum `est!` no arquivo; a guarda `if (est)` continua. Corpo do balão intocado. `upload.ts`, `veredito.ts` e `contratos.functions.ts` fora do diff.

**Na tela:** ACADEMIA e ESTACIONAMENTO mostram `Adicionar aditivo ou anexo` contornado **em cima** e `Ver a ficha` cheio **embaixo**. O painel abre em modo aditivo (`Esta locação já tem contrato lido · 1 documento, 8 páginas`).

## Teste do contrário — passou
Os selos não mudaram: ACADEMIA continua `Conciliado com o contrato · 4 de 4 conferem`, halo, sem badge; ESTACIONAMENTO continua `Degraus não lidos — não dá para conciliar`, badge `!`, com o aviso literal do leitor. Care abriu igual (180 máquinas, 126 a fazer, 6 solicitações, barra sem Processos) e o hub também (5 módulos, 3 unidades, Ago 2026, 3 de 3 fechamentos).

## O que ficou (cosmético, invisível hoje)
No ramo em que a Peça A é **link**, o rótulo vem de `rotuloA` sem o `›` — só `acompanhar no M4 Legal ›` traz a seta embutida na string. Então `arquivado` e `semContratoPrincipal` renderizam `Ver a ficha` como link sem seta, enquanto o código anterior tinha `Ver a ficha ›`. Nenhum dos dois estados existe no banco hoje.

## Não publicado
Continua sendo decisão do Gustavo.

