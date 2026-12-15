---
data: 2026-10-06 19:24 UTC
titulo: Mercês 2 — só academia em /projetos/merces2, 64 vagas (+12 no vão da farmácia), CA 1,03
estado: NÃO no main — ramo projetos-merces (705875d1), aguardando PR
resumo: o Mercês sem farmácia na mesma composição — recepção 80, andares 2 × 760, vão da farmácia vira fileira + corredor 6,35 + fileira (12 vagas); 64 vagas, TO 0,49, CA 1,03 (outorga ~46 m²)
area: projetos
tipo: registro
---

- **Pedido do Gustavo (06/10)**: «agora faça uma merces2 apenas com academia na mesma composição».
- **Decisão**: mesma lib (`src/lib/projetos/merces.ts`, `VersaoMerces = "farmacia" | "academia"`, `ELEMENTOS_ACADEMIA`), mesma cena e mesma tela (`MercesTela versao="academia"`); rota `src/routes/projetos.merces2.tsx`.
- **O que muda na frente**: o vão da farmácia (x 9,86–25) vira estacionamento como a versão «sem farmácia» da VP — fileira y 5–9,5, corredor de 6,35 m saindo da pista, fileira y 15,85–20,35, 6 vagas em cada; ⚠️ os pilares de y 14,5 (x 14,3 e 24,7) cairiam no corredor e descem para y 15,9 — vão estrutural a validar.
- **Pedestre**: faixa direta da rua até a porta da recepção (x 5,90–7,40, 22 cm fora do centro dela para não perder vaga); a frente fica com 2 + 8 = 10 vagas.
- **Sem totem e sem portal**: os desenhos da VP levam a placa da farmácia. Se quiser sinalização só da academia, é desenho novo.
- **Medido (teste)**: 64 vagas (52 + 12), 10 da rua, 0 travadas; TO 0,49 (760 m²); CA 1,03 (1.600 m² computáveis estimados) → outorga sobre ~46 m². Suíte 111 arquivos, 1.622 testes; `tsc` limpo; build ok; página conferida em captura (três quartos e planta).
- **Reversibilidade**: porta — arquivos no mesmo ramo; o Mercês com farmácia não muda (os testes dele seguem iguais).
