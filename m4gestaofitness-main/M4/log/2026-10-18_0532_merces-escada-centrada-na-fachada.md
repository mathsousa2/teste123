---
data: 2026-10-18 05:32 UTC
titulo: Mercês — escada do mezanino centrada no meio da fachada (x 12,50, não x 15) e pilares da borda ladeando a escada
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: a escada estava centrada no lote (x 15) e parecia 2,50 m para a direita da fachada (x 0–25); agora x 10,05–14,95; pilares da frente em x 5,0 · 9,7 · 15,3 · 20,2 (o de x 12 ficava na entrada do primeiro lance)
area: projetos
tipo: registro
---

- **Gustavo (18/10)** — «por que a escada está mais para direita em relação à fachada? é proposital?». Depois: «pode aplicar».
- ⚠️ **Erro meu, que vinha desde 16/10** — `ESCADA_MEZ` era centrada em x 15, o meio do lote (30 m). A fachada e a borda do mezanino vão de x 0 a x 25 (os 5 m da direita são o acesso da rampa), então o meio delas é **x 12,50**. A escada aparecia 2,50 m para a direita. Não foi proposital; ninguém conferiu contra a fachada.
- **Corrigido** — `x0 = RAMPA_X0 / 2 − (2·2,40 + 0,10)/2`: a escada ocupa x 10,05–14,95 e chega em x 12,55–14,95.
- **Pilares da frente** — o de x 12 ficava no caminho de quem entra no primeiro lance (sai debaixo da borda). A linha virou **x 5,0 · 9,7 · 15,3 · 20,2**, simétrica em torno de 12,50 (±2,8 e ±7,5); o maior vão entre pilares é de 5,6 m. Novo teste: nenhum pilar da borda na faixa da escada.
- **Conferido** — foto do 3D de frente para a fachada (câmera em x 12,50): a escada no meio, entre os dois pilares. Suíte: **133 arquivos, 2.015 testes**, todos passando.
- **Reversível** — o anterior está em `cb5f20ec`.
