---
tipo: referencia
area: metodo
---

# Orion — padrão visual e padrão de resposta

Decisões fechadas em 12/08/2026, com mockup aprovado pelo dono
(`M4_Orion_Abertura_Fiel.html`). Este documento é a referência: qualquer
construção futura no chat do Orion deve bater com o que está aqui, e
qualquer mudança deve ser registrada aqui antes de ir para o Lovable.

---

## 1. A marca (selo)

O selo **nunca** é quadrado sólido dentro do produto.

- Forma: círculo
- Fundo: `rgba(224,52,44,.10)`
- Borda: `1px solid rgba(224,52,44,.20)`
- Pontos: cor da marca, opacidade `.85`

Três tamanhos, três lugares:

| Lugar | Tamanho | Observação |
|---|---|---|
| Cabeçalho do painel | 28px | selo completo |
| Cartão de apresentação | 48px | selo completo |
| Ao lado da bolha / pontinhos | 18px | **sem fundo e sem borda**, pontos a `.75` |

**Exceção:** ícones do PWA, favicon e ícone do app continuam com o quadrado
vermelho sólido. Aquilo é ícone de aplicativo, não selo de interface.

---

## 2. O painel

- **Celular:** tela cheia. Largura total, altura total, campo colado no rodapé.
  Foi avaliada e **descartada** a ideia de folha com o topo solto — o teclado
  virtual torna qualquer folga inferior um defeito, e 24px laterais custam 12%
  da largura útil num aparelho de 390px.
- **Computador (`sm` para cima):** painel flutuante. 24px de folga em cima,
  embaixo e à direita; canto de 18px; largura 420px (`lg`: 480px); borda nos
  quatro lados; sombra. Altura = `100dvh − 48px`.

Três faixas em qualquer tamanho: cabeçalho fixo, conversa (**a única que
rola**, conteúdo ancorado embaixo com `mt-auto`), campo fixo.

O campo de texto usa **16px exatos**. Abaixo disso o Safari do iPhone dá zoom
ao focar e não desfaz. Nunca usar `maximum-scale=1` / `user-scalable=no` — trava
o zoom da pessoa e não resolve a causa.

---

## 3. A abertura

**Cabeçalho: duas linhas.** "Orion" (15px, 600) e "Assistente de I.A. do M4
Finance" (11,5px, cinza). **Não existe faixa de contexto** — a linha
`REDE (TODAS AS UNIDADES) · AGO/2026` foi eliminada do celular e do computador.

**O escopo é dito, não exibido.** Ele entra na saudação, montada
deterministicamente a partir do contexto selecionado (nunca escrita pelo modelo):

> "Boa noite, Gustavo. Tudo bem? Estou olhando a rede inteira, agosto de 2026.
> Como posso te ajudar hoje?"

Com uma unidade: *"Estou olhando a Rio das Pedras, agosto de 2026."*

**Dois estados:**

- **Estado A** — primeiríssima abertura de cada pessoa (`orion:cartao-visto`
  ainda não marcado). Cartão completo, centralizado: selo 48px · **"Orion"**
  17px/600 · **"Assistente de I.A. do M4 Finance"** 12px cinza · a frase
  ("Leio os números que estão no Finance e mostro de onde cada um veio. Não
  opino e não invento.") 12px, `max-width:236px`. Bloco com `max-height:200px`.
- **Estado B** — todas as aberturas seguintes. Sem cartão: só a saudação e as
  sugestões, coladas no campo.

O nome e o papel repetirem o cabeçalho no Estado A é **proposital**. Na
primeira vez aquilo é apresentação, não redundância. A regra de não repetir
vale do Estado B em diante.

**Quando anima** (`ia/abertura.ts`): anima se mudou o período do dia
(manhã/tarde/noite) **ou** passou mais de 1h da última abertura; caso
contrário entra pronto. `prefers-reduced-motion` desliga tudo. Qualquer toque
ou tecla pula para o estado final na hora.

---

## 4. A resposta — cinco blocos, nesta ordem

1. **O destaque** — determinístico, vindo da ferramenta. Rótulo pequeno, valor
   grande em fonte monoespaçada, apoio embaixo, barra vertical na cor da marca.
2. **A leitura** — o único bloco que o modelo escreve. 1 a 3 frases
   interpretativas.
3. **A evidência** — a tabela, e **só quando acrescenta**. Nunca repetindo o
   que o destaque já disse.
4. **As ressalvas** — no fim, em texto miúdo e apagado.
5. **O que fazer** — atalhos, link, "como cheguei nisso" e, por último, as
   sugestões (no máximo 2, sempre derivadas do próprio resultado, filtradas por
   papel; se nada for derivável, não aparece nada).

### A trava da leitura

O prompt sozinho não segura — o modelo escorrega. `ia/leitura.ts` implementa
`higienizarLeitura(texto, destaque, ressalvas)`, que descarta frase a frase:

- frases de princípio ("Assumi…", "Considerei…", "Parti do princípio…");
- frases que repetem em substância uma ressalva já impressa no rodapé;
- frases que contêm o valor formatado do destaque literalmente.

Se isso esvaziar tudo, preserva a frase mais longa das descartadas — é melhor
repetir do que ficar mudo.

### As sugestões da simulação

Dois casos, comportamentos opostos:

- **Conta inversa** (a pessoa deu o prazo, a ferramenta calculou o aporte): as
  duas sugestões vão **só para o lado do alívio**. (a) o mesmo objetivo com 6
  meses a mais; (b) o maior múltiplo de R$ 10 mil **estritamente abaixo** do
  calculado. Nunca propor valor acima — sugerir pagar 50% a mais do que já é o
  teto do esforço não faz sentido.
- **Conta direta** (a pessoa deu o aporte): pode propor um aporte maior
  arredondado. Ali o valor foi escolha dela.

---

## 5. Conversa fora dos números

O roteador devolve `tipo`: `dados | conversa | fora | ambiguo`.

- `dados` → executa a ferramenta, fluxo dos cinco blocos.
- `conversa` → o modelo escreve, passando por `higienizarConversa()`: sem
  markdown, sem emoji, corte em 2 frases e — a trava que importa — **se sobrar
  qualquer dígito, cifrão ou percentual, cai no texto padrão**. Número no papo
  é impossível por construção.
- `fora` → texto curto de capacidades.
- `ambiguo` → pergunta de volta.

O `tipo` é normalizado no servidor (se veio chamada, é `dados`; sem chamada e
com pergunta de volta, é `ambiguo`), então um modelo inconsistente não vaza.

---

## 6. Arquivos

`src/components/finance/FinanceAssistant.tsx` · `OrionMark.tsx` ·
`src/lib/finance/ia/` → `leitura.ts`, `proximosSim.ts`, `abertura.ts`,
`prompt.ts`, `tools.ts`, `ask.functions.ts`, `identidade.ts`,
`gateway.server.ts` · testes em `src/lib/finance/__tests__/`
(`leituraOrion.test.ts`, `proximosInversa.test.ts`, `conversaOrion.test.ts`).

## 7. Placar de referência

Última verificação (12/08/2026, antes da publicação):

- Regressão do roteador: **143/143**
- Vitest: **70/70** (10 arquivos)
- `bun run build`: exit 0

Nenhuma construção do Orion deve ser dada como pronta sem esses dois placares
reportados. Vitest e regressão do roteador são coisas diferentes: o primeiro
testa funções isoladas, o segundo testa se o Orion ainda escolhe a ferramenta
certa para cada pergunta.

