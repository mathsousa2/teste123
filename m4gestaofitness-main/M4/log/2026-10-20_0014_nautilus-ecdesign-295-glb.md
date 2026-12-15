---
data: 2026-10-20T00:14:00Z
titulo: 295 modelos 3D Nautilus extraídos do ECDESIGN5 (.ecdv decifrado → GLB)
estado: EM ANDAMENTO
---

- **Pedido** — "use REA e extraia os modelos 3D Nautilus strength (CoreHand)", a partir do ECDESIGN5 (trial), biblioteca Core Health & Fitness › Nautilus.
- ⭐ **Fonte** — o app guarda a biblioteca em `~/Library/Application Support/EcDesign/EcDesign5/Assortments/Core Health ANDDD Fitness/Nautilus/`: são 295 `.ecdv` em 16 séries, mais 730 texturas `.DDS` (todas DXT5). Os nomes comerciais estão no `ecdesign5.db` (SQLite, tabela OBJECTS, VENDORID 67).
- **Formato .ecdv decifrado** — começa com o cabeçalho `int32 2, int32 nMalhas, mat4, 1, tamZ, tamBruto` e depois vem um bloco zlib. Cada malha tem um cabeçalho de 0x285C B: contagens, mat4 em cm (row-vector), cor RGBA sRGB, textura UTF-16 em 0x5A, material em 0x185A e nome em 0x205A. Depois, por malha, vêm os vértices de 44 B (pos, normal, tangente, uv) e os índices uint32. O parser lê os 295 arquivos sem sobra de bytes.
- **Exportação nativa** — o app só exporta DWG/DXF/SKP pela GUI, então foi descartada em favor do conversor próprio. Bastou a inspeção do formato: o REA não precisou decompilar o binário.
- **Conversor** — `~/Downloads/nautilus-ecdesign/_scripts/ecdv2glb.py` (+ `ecdv.py`, venv com Pillow).
  - Gera um GLB por aparelho, com a matriz de cada malha num nó próprio (÷100 → metros, Y para cima).
  - O PBR sai do nome do material do ECDESIGN e a cor é convertida de sRGB para linear.
  - As texturas DDS viram PNG embutido.
- **Medição**
  - Os 295 arquivos converteram sem erro. São 385 MB, sem compressão.
  - 192 casaram com OBJECTNAME do banco (comparando MESHFILE sem diferenciar maiúscula). Os outros 103 são linhas antigas (EVO `natu_s9*`, Freeweights `natu_f3*`, parte do Half Rack) e só trazem o código no nome.
  - Todos estão com o piso em y≈0. As medidas por aparelho estão em `glb/indice.csv`.
- **Bug do original** — 7 arquivos tinham cor NaN em malhas, o que gerava GLB inválido ("json contained NaN" no Blender). Correção: cor inválida vira cinza 0,8 e triângulos com coordenada não finita são descartados. Depois da correção, nenhum JSON tem NaN.
- **Conferência visual** — Blender 5.2 em background gerou `conferencia/folha1.png` (6 aparelhos) e `conferencia/um.png` (Inspiration Chest Press). As texturas saíram certas: placa "CHEST PRESS", números da pilha e logo.
- ⚠️ **Texturas que não vieram com o ECDESIGN** — faltam em 9 arquivos (coluna `texturas_faltando`): Belt Squat, Standing Calf, Four_Station, natu_s6rt, entre outros.
- ⚠️ **Não convertidos** — os 2 `.ECDM` do Half Rack (HDHR), que são composições.
- ⚠️ **Pendências**
  - Nada foi para o M4: não há commit, migration nem upload.
  - Falta casar os aparelhos com os códigos do Care.
  - Falta comprimir os GLBs (meshopt/draco) antes de publicar.
  - O acabamento pode usar os materiais dos 9 GLBs oficiais do configurador corehandf.
- **Documentação** — `~/Downloads/m4-layout/docs/3d-nautilus.md` (seção ECDESIGN5) e a memória `m4-3d-nautilus`.
