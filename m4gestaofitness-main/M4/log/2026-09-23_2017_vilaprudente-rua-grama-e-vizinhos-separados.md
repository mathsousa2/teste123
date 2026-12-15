---
data: 2026-09-23 20:17 UTC
titulo: Vila Prudente — Rua, Grama e Vizinhos viram camadas separadas; abre sem vizinhos
estado: NÃO no main — ramo vilaprudente-camadas-entorno, 1 commit à frente (d738deed)
resumo: «Rua e vizinhos» virou Rua, Grama e Vizinhos. Abre com Rua e Grama e sem Vizinhos. Tirar a Grama leva os Vizinhos junto; ligar os Vizinhos traz a Grama.
area: infra
tipo: registro
---

- Pedido do Gustavo: separar Rua de Vizinhos, abrir só com rua e grama, grama opcional, e sem grama os vizinhos saem junto.
- Acrescentei por conta própria a volta da regra: ligar os Vizinhos religa a Grama, pelo mesmo motivo de vizinho não flutuar. Religar a Grama NÃO religa os Vizinhos. Se ele não quiser, é uma linha em alternar().
- G.entorno virou G.rua (rua, calçada, faixas), G.grama e G.vizinhos (prédios e janelas).
- Medido no DOM renderizado: aria-checked rua=true, grama=true, vizinhos=false; o rótulo «Rua e vizinhos» sumiu. Screenshot da abertura em ~/Downloads/vilaprudente-previa/contexto-abertura.png.
- Régua: 105/1574 -> 105/1578 (+4 testes das travas). tsc 0; build ok; porteira 0.
