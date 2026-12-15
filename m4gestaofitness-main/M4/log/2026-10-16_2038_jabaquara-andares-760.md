---
data: 2026-10-16 20:38 UTC
titulo: Jabaquara — andares de 760 m² (eram 800): 2 × 760 + recepção 80 = 1.600 m² de academia; 7 e 5 lados
estado: NÃO no main — ramo projetos-jabaquara-760 (do main a3451e92); no preview fixo
area: projetos
tipo: registro
---

- **Gustavo** — «diminua os pavimentos para 760 m² totalizando 1600 m² de academia contando com a recepção».
- **7 lados (/projetos/jabaquara)** — o fundo (reta paralela à rua) vem de y 30,40 para **28,81**; os cantos do fundo seguem nas mesmas linhas de recuo: (38,84; 28,81) na de 3 m da divisa de trás e (10,79; 28,81) na de 3 m do córrego. Área **759,97**.
- **5 lados (/projetos/jabaquara2)** — o canto do fundo desliza pela linha de 3 m da divisa de trás de (21,79; 33,81) para **(25,91; 32,51)**; área **759,90**. Ângulos novos 90 / 112,6 / 84,8 / **135,7 / 116,9** (ficha e comentário corrigidos).
- **Números** — Academia (2 andares) **1.520 m²**, Academia + recepção **1.600 m²**; CEPAC estimado R$ 286.054 → **R$ 199.274** (menos área construída). Pilares se reposicionam sozinhos (`pilaresDe` usa `fundosDe`).
- **Conferido** — croqui das duas versões e 3D local. ⚠️ Erro meu: o primeiro envio ao preview saiu com 1 teste vermelho (outorga.test.ts fixava 89 CEPACs; agora 62 = ⌈(1.600 − 1.414) / 3⌉) — o comando não parava na falha; corrigido no commit seguinte. Testes da Jabaquara atualizados (760; +1 asserção do total 1.600); laje a ≥ 3 m das divisas segue passando.
- ⏳ **Main** — espera autorização.
