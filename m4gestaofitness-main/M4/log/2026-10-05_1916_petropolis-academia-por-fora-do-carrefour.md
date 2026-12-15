---
data: 2026-10-05T19:16:16Z
titulo: Petrópolis — confirmado: a academia fica toda por fora do Carrefour, encostada no canto noroeste da loja, com entrada própria a oeste
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: Respostas do Gustavo (1 sim / 2 não / 3 sim, depois «sim»); sobreposição refeita; volume aproximado do Carrefour na cena.
area: projetos
tipo: decisão
---

- **Respostas do Gustavo:** posição no canto noroeste do River = **sim**; o Carrefour cede um canto da loja = **não**; entrada dos alunos por fora, a oeste = **sim**. Como 1 e 2 se contradiziam com a minha sobreposição, perguntei de novo: «a área é só o que está fora do Carrefour e encosta na parede dele, sem abrir para dentro?» = **«sim»**.
- ⚠️ **Erro meu, corrigido:** a primeira sobreposição (registro anterior) punha a parte de baixo do degrau dentro da loja. Ancorei pelo canto do pátio, e não pelas paredes.
- ⭐ **Encaixe novo:** a parede oeste do Carrefour é a borda direita da faixa do meio (x 22,00); a parede norte é o topo dela (y 39,80, e o pátio tem ~20,8 m contra os 19,40 do DXF); o bloco da loja que avança para oeste (~8,4 m na planta) é a borda direita da faixa de baixo (x 14,40, diferença de 7,60 m no DXF). A academia contorna o canto da loja por fora: a faixa de cima ocupa a sementeira/viveiro de plantas, e a faixa oeste cobre os depósitos pequenos («DESP.») e chega à calçada da área verde. Imagem refeita: ~/Downloads/Petropolis_academia_na_planta_comercial.png.
- **No 3D:** `CARREFOUR` (polígono de ~102 × 72 m com o bloco a oeste) e `ALTURA_CARREFOUR` = 9 m, em `src/lib/projetos/petropolis.ts`, desenhado na camada do entorno com o rótulo «volume aproximado». A academia fica como estava: prédio novo de 1 pavimento, paredes cegas nos lados encostados no Carrefour e no pátio, fachada de vidro e entrada a oeste. Isso agora bate com as respostas.
- ⚠️ **Aproximado:** medidas e altura do Carrefour (escala pela área de 7.321 m²; altura chutada em 9 m). Para precisão, falta a planta de arquitetura com cotas ou o DWG do shopping.
- **Medido:** `tsc` limpo; vitest de `src/lib/projetos` 21/21; prints de três quartos e aérea no localhost:5182.
