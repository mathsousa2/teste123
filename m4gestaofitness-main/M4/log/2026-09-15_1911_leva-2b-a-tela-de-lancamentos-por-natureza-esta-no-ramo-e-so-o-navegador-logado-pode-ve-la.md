---
data: 2026-09-15 19:11 UTC
titulo: Leva 2b da DRE por natureza — a tela de Lançamentos do mockup final está no ramo (commit 4b960beb): escada por papel, três estados por linha, régua de respostas, terceiros; 0059 aplicada; régua limpa 99 / 1.388 — e só o navegador logado pode vê-la
estado: NÃO no main — ramo `dre-por-natureza` 4b960beb (8 commits à frente de origin/main 4ebfe309), empurrado. Migrations 0057, 0058 e 0059 APLICADAS (terceiro livro 33 · 20260915190426). Produção roda o motor velho. A tela nova NÃO foi vista renderizada — 5175 exige login, que é do Gustavo
resumo: implementada a tela de Lançamentos do mockup aprovado — cartões da opção B com a linha de apoio (MC, EBITDA, ponto de equilíbrio, alunos), régua «N de T respostas dadas — em branco não é zero», grupos 01–10 + «Abaixo da linha», faixas de subtotal por PAPEL (`escada.ts`), sub-rótulos, coluna de ação antes do valor, três estados por linha (`estadoDaLinha.ts`: valor · «não tem» = value 0 + origem 'nao_tem' · em branco), chips de origem, «Só terceiros (PJ)» e a faixa de terceiros; consolidado com o mesmo. Revisão por duas lentes achou 10 defeitos, um bloqueando: o CHECK `monthly_entries_origem_valida` (fora de qualquer migration; veio do pg_restore) recusava 'nao_tem' — migration 0059 escrita e aplicada. Régua na pasta limpa do commit: tsc 0 · build ok · **99 arquivos / 1.388 testes** (leva 2a: 96 / 1.332; +3 arquivos, +56). O que só o navegador prova está listado
area: finance
tipo: registro
---

## O que a leva 2b fez (commit `4b960beb`; correções detalhadas no registro `2026-09-15_1906`)

- **Módulos puros** `src/lib/finance/dre/`: `estadoDaLinha.ts` (os três estados; zero digitado à mão é em branco, zero com origem de fonte é valor; «não tem» só com a linha presente e em zero; `gravaVizinha` protege o «não tem» quando o editor de Vendas grava `taxas` ou o de Royalties grava `fpp`; `contarRespostas`; `estadosDoMes` com `onlyMonths` e custom rows ativas — 57 linhas em abril, 58 em nov/dez) e `escada.ts` (`FAIXA_APOS_PAPEL` por papel, emitida depois do último grupo do papel; `numeroDoGrupo`; `terceirosDoMes`; `alunosNoPontoDeEquilibrio`). 50 testes.
- **Peças** `src/components/finance/dre/`: `Faixa` + `FaixaTerceiros` (cópia literal do mockup), `Ponto` (warning em branco; cinza `--muted-foreground` no «não tem» — o `bg-accent` do mockup dava 1,32:1, remedido 5,64:1), `ChipOrigem` (EVO / EVO* / cadastro / calculado; «banco» existe mas ninguém emite — não se inventa origem), `ReguaRespostas`, `NaoTem` (chip-botão de ação; campo apagado «não tem · digite se houver»).
- **Servidor**: `upsertEntry` ganha `naoTem` → `value 0, origem 'nao_tem'`; valor digitado grava `origem 'manual'` e zera o rastro do EVO (decisão pendente do Gustavo: manter ou preservar `valor_origem` como 'evo_ajustado'). `getEntriesOrigem` sobe para a UnitView (uma consulta, não uma por linha) e traz o nome de quem ajustou.
- **Tela**: cabeçalho como hoje + «Só terceiros (PJ)»; régua; cartões; busca; grupos numerados com «N sem resposta»; faixas somem na busca; legenda dos três estados no fim; «Limpar mês» invalida as origens; consulta falhada → «não foi possível ler…» com «tentar de novo», sem afirmar «tudo em branco». Consolidado: cartões, numeração, sub-rótulos, faixas, uma rolagem só.
- **Migration 0059** (`ALTER … DROP CONSTRAINT … ADD CONSTRAINT … CHECK (origem IS NULL OR origem IN ('manual','evo','evo_ajustado','nao_tem'))`): aplicada 19:04 UTC; medido depois: o CHECK devolve os quatro valores; 66 linhas, 0 com origem; terceiro livro **33 · 20260915190426**. ⚠️ A constraint original não estava em `drizzle/`, `supabase/migrations` nem `scripts/` — nasceu direto no banco (era Lovable) e veio no `pg_restore` de 08/09; a 0059 é a primeira vez que ela existe em arquivo. `impressoes_digitais.sql`: constraints 317 · md5 novo `5830b8d1…`; terceiro livro 33.

## ⚠️ Erros (do implementador, pegos pela revisão; corrigidos)

- O brief dizia «sem DDL» para o «não tem» — premissa errada: o banco tinha um CHECK que ninguém via porque não estava em migration. Bloqueio pego pelo cético do dado, que mediu `pg_constraint` antes de aceitar.
- Bolinha do «não tem» com `bg-accent` (1,32:1) — copiada do mockup, que já tinha o defeito; medida e trocada.
- «Limpar mês» sem invalidar as origens; editores especiais apagando o «não tem» vizinho; consulta falhada virando «tudo em branco» (§3); hierarquia do ajuste do EVO; rolagens em cascata no consolidado; célula sem `pr-2`. Todos corrigidos (registro 1906).

## ⏳ O que só o navegador prova (sem login não há como)

- A tela inteira renderizada: ordem, faixas, numeração, sub-rótulos, alinhamento dos totais (24 px), a bolinha cinza, o chip «não tem» e o campo apagado; clicar «não tem» e ver a régua subir; digitar sobre o «não tem» e ver desfazer; «Limpar mês» com «não tem» gravado; o editor de Vendas com `taxas` em «não tem»; o consolidado a 390 px; o campo desabilitado num mês fechado; a linha «não foi possível ler…» com a rede cortada. Abrir `http://localhost:5175/finance/lancamentos` logado, ou o preview da Vercel do ramo.

## ⏳ Pendências (decisões do Gustavo)

- Edição manual de linha que veio do EVO: apagar o rastro (como está) ou preservar como 'evo_ajustado'?
- Consolidado: contar respostas em branco por unidade (3 consultas) ou hint «veja cada unidade»?
- `copyPreviousMonth` (`batch.functions.ts`) copia `value` sem `origem` — um «não tem» do mês anterior chega como em branco; fora do escopo desta leva.
- «Só terceiros» apaga toda custom row e todo extra (não têm `terceiro`) — limite do modelo; uma «Nova linha» que É PJ some no filtro.
- Rótulo «Amortização» da Projeção (leva 1) e a decisão de nomes da coluna.
- Próximas levas: (3) a aba Caixa (DFC); (4) o portal. E continuam: rodar a importação por competência logado; relatório Getnet; sonda em julho; seguro; contador.
