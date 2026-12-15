---
data: 2026-12-08 16:21 UTC
titulo: Lembrete diz o dado («Local: …», «Link: …», nomes) e o «Local» sai curto; botões Maps/Waze ficam nas duas mensagens
estado: NO AR — main bac63a6b, deploy Ready
resumo: itens de «Sobre este compromisso» com o próprio dado; localCurto (nome do Google até o 1º « - », endereço sem CEP) em todas as mensagens com «Local:»; rota segue com o endereço inteiro; suíte 2.483
area: assessor
tipo: registro
---

- **Origem**: prints do Gustavo (08/12 10:30): lembrete de 30 min no `m4_lembrete_v2_1` com «▸ o endereço» (teaser do modelo antigo, sem sentido sob «Sobre este compromisso»); «Hora de sair» das 9:30 com o nome inteiro do lugar no Google (serviços + CEP).
- **Mockup** 7prZ4JUetnqt9H4quF5ysZ, aprovado.
- **Feito (só código, nada na Meta)**:
  - `chamadaLembrete`: `utilidade.guardados` = dados («Pendência: …», «Ana recusou», «João Silva ainda não confirmou», «Link: …», «Local: …», «Com: Ana, João e Carla»); o antigo segue com os teasers;
  - `localCurto` + `listaNomes` (chamadas.ts); aplicado em Hora de sair, Compromisso marcado, Lembrete de reunião, lembrete do convidado, reserva do «Hora de sair» e na completa do lembrete; `alvoDaRota` continua com o endereço inteiro.
- **Decisão**: botões Google Maps/Waze ficam nas duas mensagens (ao marcar e 1h30 antes), como já estava. Ao marcar: conferir o endereço; 1h30: sair.
