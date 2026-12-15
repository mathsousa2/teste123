---
data: 2026-12-13
titulo: Fase 0 — correções pequenas (Wellhub, fuso SP, histórico do agregador)
estado: preview; 0252 testada no banco de teste, NÃO aplicada em produção
resumo: wellhub→gympass; 7 «hoje» UTC→hojeSaoPaulo; 0252 guarda versão antiga do contrato de agregador; tolerância R$50 aguarda decisão
area: contas, integrações, unidades
tipo: correcao
---

- `evoFormas.ts`: `wellhub` → linha `gympass` (era `totalpass`); teste ajustado.
- `hojeSaoPaulo()` nestes 7 lugares: `ordemBancoTexto.hojeIso`, `AmortizarLoteDialog`, `FinanciamentoDetalhe`, `imoveis.functions`, `unidades.sistemaAtual`, `ia/prompt`, `cadastros.tsx` (data de amortização).
  - Ficaram como estão, porque são contas de data montadas a partir de valores, e não «hoje»: `evoCatalogo`, `fechamentoCronograma`, `reguaDiaria`, `cadastros.tsx:92`.
  - `admin.functions` usa −3h fixo: funciona porque o Brasil está sem horário de verão.
- 0252 `m4_unidade_agregadores_historico` + gatilho before update/delete (security definer, revogado de public/anon/authenticated), RLS só leitura para admin.
  - Teste no banco de teste: alterar → 1 versão; só `atualizado_em` → 0 versões; remover → 1 versão; anon → negado.
- Suíte 2.617. Reversível: git, e drop do trigger, da função e da tabela.
