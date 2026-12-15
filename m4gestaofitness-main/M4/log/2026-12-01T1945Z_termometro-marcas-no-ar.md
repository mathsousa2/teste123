---
data: 2026-12-01 19:45 UTC
titulo: Termômetro de marcas NO AR (main 7baa44c3) — nota por marca, teste de acerto, convivência, ticket da região e «por que é parecida» (frase + tabela)
estado: NO AR — main 7baa44c3 (fast-forward de estudo-termometro-marcas); 0141 aplicada desde 01/12
resumo: «pode publicar» → pasta limpa 152 arquivos / 2.138 testes, tsc ok; produção conferida (Vila das Mercês: Bluefit 98, unidades com frase e «ver comparação»); mistura p/ marcas pequenas no código, DESLIGADA
area: estudo
tipo: registro
---

- Pedido do mockup «por que aquela unidade é parecida»: 3 opções (frase+tabela / só frase / barras); ele escolheu A. `compararCriterios` + `frasePorque` usam a mesma régua da nota (diferença em desvios-padrão da base: ≈ ≤ 0,5 · ~ ≤ 1 · ≠ > 1). Exemplo: Bluefit Vila Galvão (20 km) 93% — os 8 critérios ≈ (renda R$ 3.165 × 3.147, moradores 98,7 mil × 103,9 mil, B2+ 51% × 53%).
- Publicação: main 87f2a593 → 7baa44c3 por fast-forward; produção conferida pela ponte do Chrome (o 1º carregamento ainda era o build antigo — recarregado).
- Envio ao preview nesta leva: conflito checado antes (arquivos do preview = versões anteriores minhas, conferido por blob) — regra nova da memória funcionou.
- Reversibilidade: revert do merge; tabelas regiao_marca_* ficam (internas).
