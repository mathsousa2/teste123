---
data: 2026-09-16 02:46 UTC
titulo: Jul, ago e set/2026 lançados do EVO por competência nas três unidades (9 meses-unidade, 76 requisições, cada um medido no dump antes de gravar) — e a prévia da página que ficou com o mês anterior quase gravou setembro dentro de julho
estado: PRODUÇÃO — 18 linhas em `monthly_entries` (vendas + inadimplência, `origem = evo`, jul/ago/set × ari/rdp/tai), gravadas entre 01:59 e 02:45 UTC pelo Chrome do Gustavo, com a build do PR #11 (f9976e2d). Dumps de jul/ago/set das três unidades regravados por competência (9 corridas completas em `evo_dump_runs`). Nada no `main` além do que já estava; nenhuma migration
resumo: com o PR #11 no ar (a inadimplência entra no «Lançar»), rodei no Chrome dele — «mede antes de lançar» — a importação por competência e o «Substituir 2 linhas» para os nove meses-unidade de jul/ago/set. Cada mês conferido no dump em SQL (janela em America/Sao_Paulo; Vendas = não cancelados − «crédito de venda»; Inadimplência = «Expired», quase todos «Balance due») e fechou ao centavo em todos. Rio das Pedras: jul 224.283,52 / 8.723,10 · ago 215.583,59 / 10.237,30 · set 136.276,77 / 18.458,30 (parcial). Aricanduva: 132.022,77 / 4.969,10 · 131.047,68 / 5.391,33 · 72.022,29 / 11.742,10. Taipas: 196.357,75 / 11.051,00 · 191.184,78 / 12.608,30 · 105.141,50 / 17.276,70. ⚠️ Quase-erro: a prévia da página é um `useState` por unidade que não muda com o mês — o diálogo de julho abriu com os números de SETEMBRO (1.009 recebíveis, R$ 136.276,77) e o cabeçalho «1.009 de ~1.842»; li antes de clicar e cancelei; o botão de cima («Conferir e lançar julho no DRE») refaz a prévia para o mês e só então o de baixo abre o diálogo. Cota do EVO: 76 de 100 requisições do dia
area: evo
tipo: registro
---

## O que foi gravado (medido em `monthly_entries` depois; `origem = evo`, `origem_ref = AAAA-MM`)

| unidade | julho (vendas / inadimplência) | agosto | setembro (até 16/09, parcial) |
|---|---|---|---|
| Rio das Pedras | 224.283,52 / 8.723,10 | 215.583,59 / 10.237,30 | 136.276,77 / 18.458,30 |
| Aricanduva | 132.022,77 / 4.969,10 | 131.047,68 / 5.391,33 | 72.022,29 / 11.742,10 |
| Taipas | 196.357,75 / 11.051,00 | 191.184,78 / 12.608,30 | 105.141,50 / 17.276,70 |

- Corridas em `evo_dump_runs` (todas `complete = true`, campo `competenceDate`): rdp jul 1.784 itens/11 req · ago 1.801/11 · set 1.041/7; ari jul 1.219/8 · ago 1.142/7 · set 594/5; tai jul 1.808/11 · ago 1.749/10 · set 953/6. **76 requisições** de 100/dia (as três unidades dividem a cota).
- Régua por mês (SQL, `competence_date at time zone 'America/Sao_Paulo'` — em UTC dá 10 linhas fora de agosto): Vendas do diálogo = Σ não cancelados − «Sales credit» (fora do faturamento por desenho: rdp ago 228,00, ari ago 1.838,00, ari jul 99,00, rdp jul 139,00, tai ago 222,33); Inadimplência = Σ `Expired` (em agosto de RDP, os 73 são todos «Balance due»; em setembro de RDP, 128 dos 130). Fechou ao centavo nos nove.
- Taxas ficou desmarcada nos nove (decisão de 15/09: a linha «taxas» sai do extrato); GymPass/TotalPass continuam à mão.
- Lançamentos de RDP agosto depois do primeiro lançamento: Faturamento 215.583,59 · líquida 205.346,29 · despesa 155.595,71 · **resultado R$ 59.987,88** (29,2 %) — com 41 respostas em branco: teto, não medição.

## ⚠️ O quase-erro, e o defeito por trás

- Em julho de RDP, cliquei o botão de baixo («Conferir e lançar no DRE (julho/2026)») sem antes clicar o de cima. O diálogo abriu com **os números de setembro** — 1.009 recebíveis, Vendas 136.276,77, inadimplência 18.458,30 — sob o título de julho e com o cabeçalho «1.009 de ~1.842» (prévia de setembro × diagnóstico de julho). Se tivesse clicado «Substituir 2 linhas», julho ganharia os números de setembro com `origem = evo` e ninguém saberia. Cancelei; o botão de cima refez a prévia (1.703 · 224.283,52 · 8.723,10) e só então gravei.
- Causa em `integracao-evo.tsx`: `previewResults` é `useState<Record<unitId, EvoPreviewResponse>>` — chave só por unidade; trocar o mês não limpa nem refaz; `runPreview` só corre no botão de cima. O diálogo (`LancarEvoDialog`) recebe `preview` sem saber de que mês é. **Correção a fazer (leva 2d, pequena)**: chave `${unit}-${year}-${month}` (ou limpar ao mudar o período) e o diálogo recusar `preview` cujo `year/month` não sejam os do período — a resposta da prévia tem de carregar o mês.
- Outro achado, menor: em Taipas julho, 4 recebíveis (R$ 426,00, competência 01/07 00:00 SP, recebidos em agosto) do dump antigo de 27/08 continuam com `dumped_at` de 27/08 depois da reimportação — o `delete` por janela não os tirou e o `upsert` (conflito em `id_receivable`) não renova `dumped_at`. O dado está certo (a API os devolveu; entram nos 1.808 da corrida e nos 196.357,75), mas `dumped_at` deixou de ser régua de «veio nesta corrida». Medir com `dumped_at` me deu 1.726 onde a tela dizia 1.730 — a tela estava certa.
- Outro: `document.hidden` — com a aba do Chrome atrás do app do Claude, o navegador congela a página (diálogos não abrem, scripts estouram 45 s). Pedi ao Gustavo as janelas lado a lado; funcionou.

## ⏳ O que falta do EVO

- **Março a junho** nas três unidades (12 meses-unidade, ~110 requisições → dois dias de cota). ⚠️ **Junho está fechado** nas três (`resultado_congelado.fechado`); `evoAplicarNoDre` recusa mês fechado — reabrir é decisão do Gustavo (e junho de RDP hoje mostra Vendas 200.850,19 do lançamento antigo por caixa).
- **Setembro é parcial** e vai ser regravado no fim do mês (o «Substituir» substitui). ⚠️ Nada impede fechar setembro com o dump de 16/09: a trava (d) olha o extrato, não o EVO — proposta de trava (e): fechar exige corrida completa de `competenceDate` com `finished_at` depois do fim do mês.
- Leva 2d: a prévia por mês (acima) + `dumped_at` renovado no upsert.
