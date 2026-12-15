---
tipo: referencia
area: legal
---

# Passo 5, metade "extrair" — o escalonamento funcionando

27/08/2026. O leitor passou a ler os degraus de valor. Gabarito batido no ACADEMIA.

## O que existe agora

**`public.legal_faixas`** — uma linha por degrau, espelhando `legal_campos`:

```
id · contrato_id → legal_contratos (cascade) · ordem int · campo text ('aluguel_mensal')
vencimento date          -- forma "a vencer em 11/05/2025"
referencia_ano/mes int   -- forma "o aluguel de maio/2025" (mes 0-indexed)
valor numeric(14,2)
documento_id → legal_documentos (CASCADE, nao set null) · pagina · trecho
confianca · observacao · modelo · extraido_em
conferido_em · conferido_por · valor_confirmado
```

Constraints: `forma_ck` (exatamente uma das duas formas), `mes_ck` (0..11), `ano_ck`,
`valor_ck` (>= 0, porque carencia zerada e valor legitimo), `pagina_ck`, `trecho_ck` (>= 12),
`confianca_ck`, `ordem_uk` unique (contrato_id, ordem). RLS: `legal_faixas_admin`, igual ao resto.

**Por que `documento_id` cascateia em vez de virar null:** `legal_campos` guarda linhas
`nao_encontrado` sem documento; faixa nao tem esse escape. Se o documento que prova o degrau sai
da cadeia, o degrau deixou de ser provavel e sai junto.

**`legal_worker_faixas(_contrato_id, _faixas jsonb, _modelo)` → int** — `security definer`,
concedida so ao `worker_banco` (conferido: postgres, service_role, worker_banco). Deleta as
faixas da cadeia e insere a lista nova **na mesma transacao**, verificando a citacao de cada
degrau contra a pagina citada, com a mesma normalizacao de `legal_worker_campo`. A `ordem` e a
posicao no array, nao um campo do modelo.

**`legal_worker_faixas_aviso(_contrato_id, _motivo)`** grava em `legal_contratos.faixas_aviso`
(coluna nova) por que nenhuma faixa entrou.

## A mudanca de desenho: tudo ou nada

O desenho de 26/08 (`M4/Passo_5_Escalonamento_Desenho_2026-08-26.md`, §4) dizia que uma faixa sem
citacao valida simplesmente nao entra e as outras ficam. **Isso estava errado e foi corrigido
antes de virar codigo.** Meia lista de degraus nao parece meia lista: parece a lista inteira, e
vira numero errado no DRE em silencio. O invariante agora e:

> **Se ha faixas, elas sao a lista completa que o leitor leu.**

Qualquer degrau que nao ancore derruba a lista inteira, as faixas anteriores ficam de pe, e o
motivo vai para `faixas_aviso`. Testado: quatro faixas reais entram; um trecho inventado na
segunda derruba as duas e devolve as anteriores; lista vazia limpa.

E o §2 do desenho ficou **mais forte**, nao mais fraco: a regra contabil foi decidida (caixa),
mas guardar a forma original continua certo porque `regime_pagamento` e resposta de pessoa e
**pode ser trocada** — mes ja convertido passaria a mentir. A conversao determinista e:

| forma | mes de pagamento |
|---|---|
| `vencimento` | o mes da propria data, **sem deslocamento** (a data ja e a do pagamento) |
| `referencia` | o mes + o deslocamento do `regime_pagamento` do contrato |

No ACADEMIA isso da **mai · jun · jul · ago de 2025**.

## O worker

`leitor-extrai.js` (backup: `leitor-extrai.js.bak-antes-faixas-20260827`) ganhou:
`faixas` no esquema de `registrar_ficha` (obrigatorio, vazio e resposta certa), um paragrafo de
instrucao, `referenciaBR()` e `dinheiroBR()` deterministas, e a escrita em bloco com try/catch —
falhar nas faixas **nao derruba a cadeia**, porque os oito campos ja estao gravados e valem por
si. Dois `fly deploy -c fly.leitor.toml`.

**Um campo do modelo, `quando`, em vez de tres.** Ele devolve `forma` + `quando` como esta
impresso ("11/05/2025" ou "maio/2025"); quem separa em data ou ano/mes e este arquivo.

## O bug que a primeira releitura pegou, e o que ele achou

A primeira releitura devolveu **cinco** faixas. A quinta era a carencia original do contrato,
com `valor = R$ 5,00` — porque o valor impresso era *"5 (cinco) meses"*, um prazo, e o
`numeroBR()` do arquivo aceita qualquer algarismo solto. O modelo tinha **avisado** na
observacao que o documento nao imprime valor para aquele periodo, e o codigo deixou passar.

Consertado em duas frentes: `dinheiroBR()` exige marca de dinheiro (separador de milhar,
centavos, ou "R$"), entao `"5 (cinco) meses"` devolve null e a faixa e recusada, enquanto
`"R$ 5,00"` continua lendo cinco reais; e a instrucao passou a proibir faixa sem valor em reais
impresso, mandando o achado para a `observacao` do campo `aluguel_mensal`. 13 casos de teste.

Na segunda releitura vieram **quatro** faixas, e a carencia original apareceu escrita por
extenso na nota do leitor, com o motivo de nao ter virado faixa. Foi o comportamento desenhado,
sem ninguem empurrando.

## O que a leitura revelou — R$ 228.000, e uma pergunta que so o financeiro responde

A clausula 6.1 do contrato original da **carencia de 5 meses a partir de 11/11/2024**; o
considerando (ii) do aditivo le essa carencia como terminando em **11/04/2025** — o que encaixa
com o resto, porque o primeiro pagamento devido passa a ser o de 11/05/2025, que e exatamente o
que o aditivo reduz para R$ 12.000. O cadastro cobra R$ 38.000 em todos esses meses.

| meses | contrato | DRE hoje | diferenca |
|---|---|---|---|
| Dez/2024 a Abr/2025 | carencia | 5 × R$ 38.000 | **R$ 190.000** |
| Mai/2025 | R$ 12.000 | R$ 38.000 | R$ 26.000 |
| Jun/2025 | R$ 30.000 | R$ 38.000 | R$ 8.000 |
| Jul/2025 | R$ 34.000 | R$ 38.000 | R$ 4.000 |
| | | | **R$ 228.000** |

Conferido: nenhum lancamento manual compensa esses meses, e **nenhum deles esta fechado** — os
meses fechados sao todos de 2026 (jun a dez). A correcao esta livre.

**Nada foi mexido, e nao deve ser ate o financeiro responder.** Duas coisas impedem: o contrato
diz *termino em 11/05/2025* e o aditivo diz *11/04/2025*, um mes de diferenca; e o documento
**nao imprime quanto se paga durante a carencia** — "carencia no pagamento" quase certamente
quer dizer zero, e quase certamente nao e prova. O extrato so comeca em 01/09/2025 e nao pode
responder.

> **Pergunta ao financeiro:** de dezembro de 2024 a abril de 2025 — os cinco primeiros
> pagamentos do contrato do ACADEMIA — pagamos aluguel ao APIA, ou nada, por causa da carencia
> da clausula 6.1? Se pagamos, quanto por mes?

## Estado

```
legal_faixas          4 linhas no ACADEMIA, todas do aditivo, pagina 2, confianca alta
extras 71bb3c4d…      2024/11 → 2029/10 · R$ 38.000 · meta {} (a gaveta dos degraus, vazia)
legal_contratos       regime_pagamento 'mes_seguinte' · faixas_aviso null
ficha                 0 de 8 conferidos (a releitura zera) · 3 de 3 conferem
```

## O que falta

1. **Confirmar os campos de novo** na ficha: um clique em "Confirmar 7 campos de confianca
   alta" mais um no `dia_vencimento` (confianca media).
2. **A metade "comparar"** — pôr `legal_faixas` contra `meta.steps` do cadastro, com a conversao
   determinista acima. A gaveta do ACADEMIA esta vazia; o ESTACIONAMENTO ja usa `meta.steps` com
   tres faixas. E prompt de Lovable, e cuidado com `saveExtra`, que reescreve `meta` inteiro.
3. **A tela** — as faixas na ficha de conferencia, uma por linha, com o trecho. Fatia propria.
4. **Os outros nove contratos** do acervo, que ainda nem foram lidos. O Estacionamento RDP e o
   teste duro: tem faixa **e** reajuste por indice na mesma clausula, e o leitor precisa
   distinguir — a instrucao nova diz explicitamente que indice nao e degrau.

