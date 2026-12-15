---
data: 2026-12-15 05:22 UTC
titulo: Rótulo «Crachá digital · prévia» desce junto com o crachá (8 px acima, 149→157) — preview 3b09d8ed
estado: NÃO no main — ramo cracha-novo; preview 3b09d8ed
resumo: O crachá descia 65 px até «Vínculo e cargo» e o rótulo ficava na linha do título (vão ~70 px); a margem foi para o rótulo; medido 2× em 1488×779 a 80 %
area: equipe
tipo: registro
---

- Gustavo: «por que crachá digital ficou tão em cima?». Causa: eu deixei o rótulo na linha do título/expandir e desci só o crachá — **erro do assistente**: no Figma dele o rótulo fica colado no crachá; eu li «alinhar isso» como alinhar na horizontal e não conferi a vertical contra o Figma.
- Mockup em tamanho real (iframe 1488×779, scale 0,8) aprovado («pode aplicar no preview»).
- `usePreviaAlinhada`: a margem vai no elemento anterior ao crachá (o rótulo). Medido no preview, 2 leituras: rótulo termina em 149, crachá começa em 157 (= quadro «Vínculo e cargo»), rótulo e crachá na mesma borda (1097), nota até 575 de 629. Pasta limpa: tsc 0, vitest 209/2.804.
- Preview avançado sobre 283f9eab (hub, outra sessão) só com o hook.
- Reversibilidade: total, só tela.
