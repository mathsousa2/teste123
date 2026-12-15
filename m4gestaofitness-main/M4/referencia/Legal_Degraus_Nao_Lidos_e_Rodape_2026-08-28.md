---
tipo: referencia
area: legal
---

# M4 Legal — regra "degraus não lidos" + rodapé do balão (commit `42fbf379`, 28/08/2026)

Commit "Fechou lógica de selos legais", 7 arquivos, todos em Legal + a tela `finance/cadastros` (que hospeda a marca). Nenhum arquivo compartilhado (`AppShell`, `__root`, `router`, `registry`, `styles`), nenhuma migration, e `types.ts` **não** foi regenerado desta vez.

⚠️ O commit é maior que o pedido cosmético que o originou: traz junto uma **regra de negócio nova**.

## 1) Regra nova: `faixas_aviso` bloqueia «conciliado»

Quando `legal_contratos.faixas_aviso` está preenchido, o leitor viu escalonamento no contrato e não conseguiu ancorá-lo em meses. Com isso, **«conciliado» fica indisponível** — mesmo com todos os campos conferindo. Não muda nenhuma conta; só tira o prêmio da mesa.

Precedência em `marcaLegal` (`src/lib/legal/upload.ts`), lida de cima para baixo:
1. `semRegime` — regime não respondido.
2. `diverge > 0` — divergência concreta ganha da incerteza (é mais acionável).
3. **`degrausNaoLidos`** — "Degraus não lidos — não dá para conciliar", badge `!`, opacidade 0.75.
4. `comparaveis === 0` — nada comparável.
5. tudo confere → «Conciliado com o contrato», halo, opacidade 1.

O texto do leitor vai **literal** para o balão, via `avisoFaixasNaoAncoradas` (`escalonamento.ts`): `o leitor viu um escalonamento e não conseguiu ancorá-lo: «…»`. Nunca parafraseado.

**Cartão e ficha calculam por caminhos diferentes mas equivalentes:** o cartão usa `avisoFaixasNaoAncoradas(e.faixasAviso) != null`; a ficha usa `degrausNaoLidos: !!(e.faixasAviso && e.faixasAviso.trim())` (`veredito.ts`). A primeira devolve null exatamente quando a string é vazia ou só espaço — mesmo critério. Sem risco de divergirem.

Na ficha (`contratos_.$contratoId.tsx`) o aviso subiu para o cabeçalho, ao lado do placar do cadastro, e o `BlocoDegraus` passou a receber `aviso={null}` para não duplicar.

### Conferido contra o banco (28/08)
| locação | `faixas_aviso` | cartão |
|---|---|---|
| ACADEMIA | `null` | «Conciliado com o contrato · 4 de 4 conferem», halo, sem badge — **inalterado** |
| ESTACIONAMENTO | `faixa 1: não consegui ler o mês "Do7ºao 3º mês"` | «Degraus não lidos — não dá para conciliar», badge `!`, com o aviso literal |

Ficha do ESTACIONAMENTO diz o mesmo título e o mesmo aviso, ao lado de «3 de 3 conferem», e o aviso aparece **uma vez só** na página. A NOTA DO LEITOR explica o caso: o OCR leu "Do 1º ao 3º mês" como "Do7ºao 3º mês".

Detalhe de leitura: no balão, «3 de 3 conferem» aparece logo acima de «não dá para conciliar». A frase explica, mas a justaposição estranha na primeira leitura.

## 2) Cabeçalho duplo do painel de importar — resolvido
`DialogTitle` embrulhado em `VisuallyHidden` (mantém o nome acessível) + `[&>button.absolute]:hidden` no `DialogContent` (some o ✕ do Radix, que não vinha do `DialogHeader` e sim do componente compartilhado). Conferido ao vivo: **1 cabeçalho, 1 ✕**, nome acessível "Importar contrato — ESTACIONAMENTO". O `LegalSelo` continua usado em `cadastros.tsx:679`, então a importação não ficou órfã.

**⚠️ Dívida introduzida:** `import { VisuallyHidden } from "@radix-ui/react-visually-hidden"` — pacote **não declarado no `package.json`**. Resolve hoje só porque `@radix-ui/react-dialog` o traz como dependência transitiva e o bun o iça. Instalação limpa com hoisting diferente, ou bump do Radix que largue essa transitiva, quebra o build. Duas saídas: declarar a dependência, ou trocar por `<DialogTitle className="sr-only">` — `sr-only` já é usado dentro do próprio `dialog.tsx`.

## 3) Rodapé do balão — o botão cheio parou de pular
Regra adotada: **Peça A (ficha/acompanhar) em cima e sempre o botão cheio; Peça B (envio) embaixo, contornada, só fica cheia quando está sozinha** (`primario = !est`).

Funciona — o azul não muda mais de posição. Mas **desfaz duas decisões do commit anterior**, sem que fossem o assunto:
- `semContratoPrincipal`: antes «Enviar o contrato principal» era o primário e a ficha caía para link discreto ("completar a cadeia importa mais que abrir a ficha"). Agora a ficha é o botão cheio e o envio é o contornado.
- `acompanhar`: era link de texto discreto; virou botão azul cheio.

Nenhum dos dois é bug — mas são decisões de peso que mudaram de carona.

## Conferências de rotina
- **Módulo que não era o assunto:** M4 Care abriu igual (180 máquinas, 126 a fazer, 6 solicitações, barra de abas sem Processos) e o hub também (5 módulos, 3 unidades, Ago 2026, 3 de 3 fechamentos).
- **Console:** só os dois warnings pré-existentes de `aria-describedby` no `DialogContent`. Nenhum erro.
- **Bundle:** o preview já servia o build novo (`upload-RTwEdMht.js` com "Degraus não lidos") — sem o atraso de ~10 min do commit anterior.
- **Publicação:** não publicado. Decisão do Gustavo.

