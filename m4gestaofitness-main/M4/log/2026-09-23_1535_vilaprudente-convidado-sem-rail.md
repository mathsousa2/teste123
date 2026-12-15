---
data: 2026-09-23 15:35 UTC
titulo: Vila Prudente — o convidado perde o rail; o link público confirmado em produção
estado: NÃO no main — ramo vilaprudente-convidado-sem-rail, 1 commit à frente (f5cc6b05)
resumo: O PR #18 levou a visão de convidado ao ar, e o Gustavo viu o rail vazio. Agora ele some só para o convidado.
area: infra
tipo: registro
---

- O PR #17 entrou só com 7dbc74ea: o commit do convidado chegou no ramo depois de o PR ter sido aberto. O PR #18 levou 1fb790ab, com merge em 47cc0e73.
- Lição de método: minha sonda de produção procurava o chunk da rota no HTML cru. Em SPA com ssr:false ele só aparece depois da renderização, então a sonda nunca podia dar positivo. O print do Gustavo mostrou a visão de convidado no ar antes da minha sonda perceber. Uma sonda assim tem que ler o DOM renderizado.
- Pedido: sem a navegação, o rail do convidado era só a marca M4 numa faixa vazia («não tem sentido»). Removido o rail inteiro, só na visão de convidado.
- Medido sem sessão, com duas leituras do DOM e um screenshot: 0 <aside>, 0 marca, Camadas presente, 14 checkboxes. Build ok; vitest 105/1574; tela-teste = 0; porteira 0.
- NÃO medido: a visão logada. Pelo código ela não mudou; o rail completo só depende de convidado=false.
- Reversibilidade: total, é um condicional em volta do <aside>.
