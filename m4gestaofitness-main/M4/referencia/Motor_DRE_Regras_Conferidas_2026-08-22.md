---
tipo: referencia
area: finance
---

# Motor do DRE — o que acontece quando a linha já tem valor

**22/08/2026** · lido no código do app, não deduzido
Fontes: `src/lib/finance/combine.ts` · `src/lib/finance/conferenciaEvo.ts` ·
`src/lib/finance/entries.functions.ts` · `src/lib/integrations/evo.functions.ts`

Escrito porque o protótipo de conciliação estava reproduzindo **duas regras
erradas**, e porque a resposta a "o que acontece ao lançar numa linha que já está
lançada" precisa vir do código, não de memória.

---

## A função que decide tudo

```ts
export function combineEntries(
  direct: EntriesMap,              // monthly_entries — o que você digitou / o EVO gravou
  extrasMap: Record<string, number>,  // cadastros de linha (locação, iptu, financiamento, investimento)
  fixed?: Record<string, number>,     // despesas fixas
): EntriesMap {
  const out: EntriesMap = { ...direct };
  for (const k in extrasMap) out[k] = (out[k] || 0) + extrasMap[k];
  if (fixed) {
    for (const k in fixed) {
      if (!(k in direct) || direct[k] === 0) out[k] = (out[k] || 0) + fixed[k];
    }
  }
  return out;
}
```

Três linhas, e é toda a precedência que existe:

1. começa com o valor manual;
2. **soma** todo cadastro de linha, sempre, sem condição;
3. **soma** a fixa **só** quando não há valor manual (ou ele é exatamente `0`).

## Tabela verdade

| Situação | Resultado |
|---|---|
| fixa + lançamento manual | **substitui** — a fixa cai fora inteira |
| fixa + lançamento manual gravado como `0` | a fixa **volta** a valer |
| fixa + cadastro de linha (sem manual) | **somam** — cadastro **não** suprime fixa |
| cadastro de linha + manual | **somam** |
| dois cadastros na mesma linha (duas locações no aluguel) | **somam** entre si |
| duas fixas na mesma linha | **não somam** — vence a de vigência mais recente |
| manual + manual (dois lançamentos do extrato) | **somam** |
| `despesa` / `entrada` | nunca miram linha: `row_id` guarda o **grupo**, chave `__g_<grupo>` |
| `emprestimos` / `amortizacao_extra` | servidor **recusa** manual (`LINHA_CRONOGRAMA_MSG`) |

## A regra do EVO que eu vinha repetindo errada

```ts
/** Linhas que o EVO realmente alimenta. GymPass e TotalPass NUNCA entram. */
export const LINHAS_SUBSTITUIVEIS = ["vendas", "taxas"] as const;

/** GymPass e TotalPass pagam por repasse mensal — não existem como recebível. */
export const LINHAS_SEM_EVO = ["gympass", "totalpass"] as const;
```

E em `linhasParaGravar`: *"GymPass e TotalPass são filtrados aqui, em qualquer
circunstância."*

**O EVO só escreve `vendas` e `taxas`.** `gympass` e `totalpass` aparecem na
conferência mas nunca vão para `monthly_entries`. Elas são preenchidas à mão — e
o dinheiro delas chega por **repasse mensal**, que cai no extrato do Santander.

Consequência para a conciliação: numa **entrada**, `Vendas` fica desabilitada
(o EVO manda nela) mas **GymPass e TotalPass ficam habilitadas** — o extrato é a
origem natural dessas duas linhas.

*A conferir com o Gustavo:* em agosto há dois créditos grandes de CNPJ —
`PIX RECEBIDO 27059627000174` de **133.511,46** (20/08) e
`TED RECEBIDA 15664649000184` de **130.087,82** — com ordem de grandeza igual à
de gympass (129.867,22) e totalpass (128.648,76) de maio. Provavelmente são os
dois repasses. Não confirmei de quem são os CNPJs.

## Duas armadilhas encontradas no caminho

**A.** A guarda da fixa testa `direct`, não o resultado. Uma linha com fixa de
5.000 **e** uma locação de 8.000, sem manual, vale **13.000** — não 8.000.

**B.** `lancamentos.tsx` linha 1878 desenha a linha com
`hasCadastro ? (extraVal + directVal) : (directVal !== 0 ? directVal : fixedVal)`,
que **ignora a fixa quando há cadastro**, enquanto o cabeçalho do grupo usa
`combineEntries` e a inclui. Numa linha que tenha fixa **e** cadastro, a linha e o
grupo mostram números diferentes. Não é o caso de nenhuma linha da RDP hoje;
fica registrado porque um dia será.

---

## O que foi corrigido no protótipo

- `valorLinha` passou a somar cadastro + manual (antes o manual substituía o
  cadastro — um pagamento de aluguel lançado na linha apagaria as duas locações
  na tela, coisa que o app nunca fez).
- `LINHAS_EVO` passou de quatro linhas para duas.
- O seletor de linha agora mostra a conta antes do clique:
  `Aluguel 45.000,00 + 1.000,00 = 46.000,00` quando **soma**, e
  `passa a valer 2.000,00` quando **substitui** uma fixa.
- O seletor separa por sinal: saída não enxerga linha de receita e entrada não
  enxerga linha de despesa. O modelo guarda valor sempre positivo e o sinal é do
  grupo — sem separar, um crédito lançado numa linha de despesa **aumentaria** a
  despesa.
- Ao abrir a linha no DRE, o detalhe mostra as três origens e avisa em amarelo
  quando a fixa deixou de valer.

Testes: 26 embutidos na página, 160 na suíte Playwright.

## Ficou em aberto

- **Estorno de despesa** (crédito que deveria reduzir uma linha de despesa) não
  tem destino hoje: o filtro por sinal impede, e somar valor absoluto aumentaria
  a despesa. Precisa de decisão — provavelmente lançamento negativo permitido só
  neste caso.
- Se a linha já tiver valor **digitado por você** na tela de Lançamentos e o
  extrato trouxer pagamento da mesma coisa, o comportamento hoje é **somar**.
  Isso pode duplicar se você já tinha digitado o total do mês. Sugestão: quando
  a linha já tem manual ≠ 0, a conciliação perguntar *somar* ou *substituir*,
  mostrando os dois números.

