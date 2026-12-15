---
data: 2026-10-18 06:46 UTC
titulo: Mercês (Atual) — elevador e escada do subsolo cabem na fileira da frente: o corredor 1 fica com 5,00 e voltam 3 vagas (55 → 58)
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: no Atual o núcleo (medidas do GLB, desenhado sobre o Ampliado) passava 0,96/1,16 para dentro do corredor 1; agora escada 9 + 9 com patamar de 1,04 (3,28 de fundo, +1,20 a +4,48) e elevador de +2,08 a +4,48; fileira 2 inteira; Atual 58 (48 no subsolo); recepção 30,35 m²; Ampliado sem mudança
area: projetos
tipo: registro
---

- **Gustavo (18/10)** — «por que o elevador está invadindo a pista na versão atual?». Expliquei: o GLB foi desenhado sobre o Ampliado; eu copiei as medidas a partir da fachada nas duas versões, e no Atual a fileira da frente tem 4,50, então o elevador (até +5,46) e a escada (até +5,66) entravam no corredor 1. Ele: «sim e corrija as vagas do atual … cabe 3 vagas nessa fileira ainda que não temos».
- ⚠️ **Erro meu, de 18/10** — usei as medidas do GLB no Atual sem conferir que lá elas invadiam o corredor. Por isso o corredor 1 tinha 3,84 m num trecho e a fileira 2 perdia vagas na frente do núcleo.
- **Aplicado (só no Atual)** — `ESCADA`: lances de 9 + 9 espelhos, patamar de 1,04 (cada lance tem 1,02 de largura), 3,28 de fundo, de +1,20 a +4,48 da fachada; `ELEVADOR` de +2,08 a +4,48. Nada passa da fileira (4,50), `INVADE_C1` fica falso e a fileira 2 usa o trecho inteiro de 4,60 a 25,00.
- **Medido** — **Atual 55 → 58** (subsolo 45 → 48): as 3 vagas da fileira 2 que o Gustavo apontou (duas na frente do elevador e uma no fim, perto da rampa). Recepção do Atual: **30,35 m²** (era 32,95, porque o elevador e a escada vieram para a frente). Ampliado igual (69 + 11).
- ⚠️ **Erro meu no teste** — escrevi 32,04 m² para a recepção antes de medir; o programa mede 30,35 e o teste ficou com o medido.
- **Conferido** — fotos do 3D: subsolo do Atual (núcleo dentro da fileira, corredor inteiro, fileira 2 completa) e a recepção no térreo. Suíte: **133 arquivos, 2.016 testes**, todos passando.
- **Reversível** — o núcleo com as medidas do GLB no Atual está em `19acc017`.
