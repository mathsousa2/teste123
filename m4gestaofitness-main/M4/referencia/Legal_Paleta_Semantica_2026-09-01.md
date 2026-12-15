---
tipo: referencia
area: legal
---

# Paleta semântica do M4 Legal — a decisão, e o que ela mede

**01/09/2026.** Decisão tomada na conversa, com o Gustavo, depois de medir. Fecha uma lacuna
aberta desde 25/08, quando a identidade do Legal foi definida cobrindo **só** cor, fundo e
borda do símbolo — nunca o que significa atenção, erro ou tudo-certo.

> **A decisão em uma linha: o M4 Legal NÃO tem paleta semântica própria. Ele usa a do
> aplicativo, e define apenas o que cada estado quer dizer aqui.**

---

## 1. A regra que governa

> **Semântica é chrome; identidade é acento.**
>
> Atenção, erro e tudo-certo são **iguais em todos os módulos do M4**. O que muda por módulo é
> o acento.

É a mesma família da regra do §6.2 do `PADRAO_abrir_um_modulo.md` — *o chrome é neutro, o
módulo é o acento* — estendida à cor de estado. E é ela que explica, sem ambiguidade, o erro de
30/08: **o âmbar que entrou no Legal naquele dia não era semântica, era o acento do Care.**
Coisas diferentes; só uma delas é compartilhada.

---

## 2. Uma correção de partida: o Legal não roda sobre `#1A2130`

Antes de medir, eu tratava `LEGAL_QUADRADO_BG` (`#1A2130`) como o fundo do módulo. **Não é.**
Aquilo é o quadrado do **ícone**. As telas do Legal rodam sobre o neutro do aplicativo:

| superfície | valor |
|---|---|
| fundo | `#0c0d10` |
| cartão · surface | `#141518` |
| painel · surface-2 · accent | `#1d1f24` |
| borda | `#2a2d34` |
| texto | `#f7f4f0` |
| texto apagado | `#8b8f99` |

Medir contraste contra `#1A2130` teria dado o número errado em todas as linhas da tabela
abaixo. **A superfície de teste é onde o pixel é pintado, não onde a marca mora.**

---

## 3. A medição — contraste WCAG, tokens reais, superfícies reais

| token | valor | fundo `#0c0d10` | cartão `#141518` | painel `#1d1f24` |
|---|---|---|---|---|
| `--warning` | `#ffc24a` | **12,09** | **11,36** | **10,26** |
| `--positive` | `#4cc38a` | **8,77** | **8,24** | **7,44** |
| `--destructive` | `#f26d4f` | **6,55** | **6,15** | **5,56** |
| `LEGAL_AZUL` | `#468add` | **5,50** | **5,16** | **4,66** |
| `--muted-foreground` | `#8b8f99` | 6,00 | 5,64 | 5,09 |
| `--foreground` | `#f7f4f0` | 17,72 | 16,65 | 15,04 |

**Todos passam AA (4,5:1) em todas as três superfícies.** Não existe razão de acessibilidade
para inventar cor nova — e inventar criaria uma quarta paleta para manter em sincronia.

Valores medidos no navegador, na versão publicada, lendo as variáveis computadas do documento —
não lidos do CSS-fonte.

---

## 4. O mapa: o que cada estado quer dizer no M4 Legal

| estado | token | no M4 Legal quer dizer |
|---|---|---|
| **tudo certo** | `--positive` `#4cc38a` | o valor lido confere com o cadastro · campo conferido · "4 de 4 conferem" |
| **precisa de gente** | `--warning` `#ffc24a` | documento devolvido · confiança média · sem contrato principal · "não sei" |
| **a máquina falhou** | `--destructive` `#f26d4f` | OCR com erro · leitura que não voltou · falha de envio |
| **identidade** | `LEGAL_AZUL` `#468add` | **ação** do módulo — botão, link, marca. **Nunca estado.** |

> **A linha que separa âmbar de coral: âmbar é trabalho para uma pessoa; coral é falha do
> sistema.** Devolução é âmbar porque alguém tem de agir. OCR quebrado é coral porque ninguém
> errou.

---

## 5. Duas travas que a medição achou de quebra

### 5.1 `--primary` é o vermelho do Finance, e é o padrão do aplicativo inteiro

`--primary: #b51f14`. Em texto ele dá **2,93 / 2,76 / 2,49** nas três superfícies — **reprovado
em qualquer critério**, inclusive o de texto grande.

⛔ **Nunca use `text-primary` no M4 Legal.** Ele serve como **fundo** de botão com texto claro,
nunca como cor de texto. E o fato de a cor de um módulo ser o `--primary` do aplicativo é uma
dívida herdada — anotada, não resolvida aqui.

### 5.2 `--destructive` e `--negative` são o mesmo valor

Os dois valem `#f26d4f`. Ou seja, *"este número é negativo"* e *"este botão destrói"* se
parecem exatamente. **É um problema do Finance, não do Legal:** aqui não existe número
negativo — aluguel não fica abaixo de zero —, então o coral tem um significado só, e está
correto. Anotado para quando o Finance precisar separar os dois.

### 5.3 O azul do Legal vive perto do piso

`#468add` dá **4,66** sobre o painel `#1d1f24` — 0,16 acima do mínimo. É a mesma folga curta já
registrada no `marca.ts` para o quadrado do ícone (4,55 sobre `#1A2130`).

> **Consequência prática: escurecer qualquer superfície do Legal exige refazer esta conta.**
> O azul não tem folga para acompanhar.

---

## 6. O que isto destrava, e o que continua aberto

**Destrava o Degrau 3.** Toda tela do Legal daqui pra frente tem onde consultar qual cor usar
para qual estado, sem inventar por tela — que era o defeito previsto no
`PADRAO_abrir_um_modulo.md` §6.3 (*"enquanto não existir, cada tela inventa a sua"*).

**Continua aberto:** a separação de `--destructive` e `--negative` no Finance, e o `--primary`
do aplicativo ser a cor de um módulo.

---

## 7. Como conferir se isto continua verdade

No navegador, em qualquer tela do Legal:

```js
const cs = getComputedStyle(document.documentElement);
['--background','--card','--surface-2','--warning','--positive','--destructive','--primary']
  .map(n => [n, cs.getPropertyValue(n).trim()]);
```

Se algum valor mudar, a tabela do §3 tem de ser refeita **antes** de a mudança subir — em
especial qualquer escurecimento de superfície, por causa do §5.3.

