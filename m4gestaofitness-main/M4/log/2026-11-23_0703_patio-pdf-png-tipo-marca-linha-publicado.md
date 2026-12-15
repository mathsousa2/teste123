---
data: 2026-11-23
titulo: PDF e PNG do Pátio com tipo em aba, marca uma vez e linhas recuadas — publicado («pode publicar»)
estado: publicado (main cb0a0921)
resumo: hierarquia tipo › marca › linha escolhida pelo Gustavo depois de 4 rodadas de mockup real; ordem Musculação, Bancos, Cardio; sem totais repetidos
area: ferramentas/patio
tipo: build
---

- **Caminho das escolhas (23/11):** divisória D1/D2/D3 rejeitadas («iguais ao cabeçalho / às linhas das máquinas / ao título do projeto») → E1/E2/E3 com forma própria → «poluiu, tudo muito próximo, a linha roubando a ênfase da marca» → hierarquia F1/F2/F3 → **F3 (recuado)** com a aba (E2). Ordem dos tipos: **Musculação, Bancos…, Cardio** (`SETORES`).
- **Regra que ficou:** tipo (aba marinho) › marca (logo maior, uma vez por tipo) › linha (pequena, cinza, nível mais baixo) › máquinas recuadas com filete. Total omitido quando repetiria (tipo com uma marca só; marca com uma linha só).
- **Método do mockup «real»:** harness vitest (`.tmp-print/real.test.tsx`, fora do git) renderiza `PatioPrintLista` com os 81 itens da Mercês + CSS do build de produção; Chrome headless imprime em PDF; PNG pela própria `baixarPng` numa página Vite avulsa (`.tmp-print/png`, alias `@`). 24 fotos do bucket privado saem como placa no harness (não usei a sessão dele); fotos externas não entram no canvas do PNG local (CORS) — no app seguem o caminho de hoje.
- **Medido:** pasta limpa (git archive cb0a0921) 143 arquivos / 2087 testes; PDF real 6 páginas (igual a antes).
- **Reversibilidade:** revert de cb0a0921 (e dos WIP 5312e6cb…18ceba75); sem banco.
