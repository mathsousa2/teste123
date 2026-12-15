---
data: 2026-12-13
titulo: Unidade única, etapa 2, passo A — ligação oficial em 39 tabelas (0250)
estado: aplicada em produção; código sem mudança
resumo: m4_unidade_id ao lado de unit_id em 39 tabelas, preenchido por gatilho; 106.911 linhas ligadas, 0 sem par
area: banco
tipo: build, medicao
---

- Pedido: «pode começar a unidade única no banco de teste»; depois «pode aplicar».
- 0250 (commit 30865fb0) aplicada às 20:20 UTC (livro 20261213202031).
  - Funções `m4_unidade_do_unit(text)` e `m4_preencher_unidade_oficial()`, as duas revogadas de public/anon/authenticated.
  - Coluna, índice e gatilho `<t>_unidade_oficial` em 39 tabelas.
  - Preenchimento feito com os gatilhos da tabela desligados (`updated_at` intacto, medido).
- Fora, de propósito: as `regiao_*` («unidade» = concorrente) e `finance_ia_perguntas.unit_id` (uuid sempre nulo).
- Medido:
  - banco de teste, 4 casos certos;
  - prévia no real, só leitura: 106.911 / 0 sem par;
  - depois de aplicar: o mesmo, e o acesso do dono idêntico.
- Reversível: drop do gatilho e da coluna em cada tabela, depois drop das 2 funções.
- Próximo: passo B (telas leem `m4_unidade_id`); passo C só depois que o `main` não ler mais `unit_id` (banco.md §4.3).
