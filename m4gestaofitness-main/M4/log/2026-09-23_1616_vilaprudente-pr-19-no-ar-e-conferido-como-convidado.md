---
data: 2026-09-23 16:16 UTC
titulo: Vila Prudente — PR #19 no ar, conferido em produção como convidado
estado: NO AR em 15a4182c
resumo: O main 15a4182c tem f5cc6b05 e f2a286ea. Produção sem sessão mostra a tela nova de forma estável: sem rail, sem vermelho, com grama.
area: infra
tipo: registro
---

- Medido: origin/main = 15a4182c (merge do PR #19). f2a286ea é ancestral dele, e o diff dele para o main em src é vazio.
- Produção sem sessão, lendo o DOM RENDERIZADO (a sonda certa, ver o registro anterior): leituras 1 e 2 ainda vinham com o <aside> (build antigo); a partir da 3 veio sem <aside>, com Camadas e 14 checkboxes e sem «Entrar». Duas leituras iguais seguidas.
- Screenshot de produção: o primeiro pegou o splash «Carregando…», como o tela.md avisa. Refeito com 45 s: a tela nova, com grama e a fachada sem vermelho. Arquivo em ~/Downloads/vilaprudente-previa/producao.png.
- NÃO medido: a visão logada em produção. Ela depende de sessão, que é do Gustavo.
