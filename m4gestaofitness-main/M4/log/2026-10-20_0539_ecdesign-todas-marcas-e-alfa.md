---
data: 2026-10-20T05:39:00Z
titulo: ECDESIGN — todas as marcas convertidas (7.320 GLB) e defeito do alfa corrigido; 0083 Cybex + 73 GLBs recomprimidos no ramo local, sem push
estado: EM ANDAMENTO
---

- **Pedido do Gustavo** — «pode converter os outros arquivos das outras marcas tambem».
- **Convertidas e comprimidas** (`~/Downloads/ecdesign-<marca>/{glb,comp}`), com conversão e compressão batendo em todas: Technogym 517 (137 MB comp), Precor 452 (155 MB), Cybex 310 (67 MB), Gym80 215 (26 MB), Atlantis 146 (50 MB), NEWTECH 125 (379 MB), Booty Builder 105 (69 MB), Arsenal 75 (21 MB), Core Health sem Nautilus 473 (122 MB), Standard 1.776 (382 MB), Standard 3D People 255 (110 MB). Também foram refeitas: Nautilus 295 (79 MB), Matrix 859 (372 MB) e Life Fitness 1.717 (487 MB).
- **Um único erro**: Gym80 `CORE80/28022_core80_fuábank.ecdv`, que já tem 0 bytes na origem.
- ⭐ **Defeito achado na folha de amostra** — 3 aparelhos saíram em branco. Causa raiz: o 4º canal da cor da malha no `.ecdv` **não é opacidade**. É lixo, com estes valores medidos: 4.911 materiais com 0, vários negativos, até ±3e38. O `ecdv2glb.py` usava esse canal como alfa (`op * a`), então peças com alfa 0 ficavam invisíveis. Antes da correção eram 217/473 em Core Health, 74/215 em Gym80, 147/295 em Nautilus, 239/1.717 em LF e 108/859 em Matrix.
- **A correção** — a opacidade vem só da tabela PBR por material (vidros); o RGB fica limitado a 0–1. Depois de reconverter, nenhum GLB cru tem alfa 0. Restam alfas 0 em 34 comprimidos, todos de texturas 100% transparentes (vidro decorativo dos bonecos HumanSport), que o glTF-Transform troca por uma cor constante. Isso é legítimo.
- **Impacto no que está NO AR** — dos 135 GLBs do ECDESIGN publicados (131 `nt-*` mais os 4 `cx-*` do ramo), **73 mudaram** ao recomprimir e 62 saíram idênticos byte a byte. **59 tinham geometria invisível, no máximo 0,8% dos triângulos por arquivo** (topo: `nt-humansport-human-pull-lift-hspl3.glb` com 273/35.153). O render de cima antes/depois é visualmente igual. Defeito pequeno no ar, grande nas bibliotecas não publicadas. `fw-db`, `ss-hab` e `mx-mg-*` não foram afetados (alfa 1).
- **Ramo local `care-cybex-ecdesign`**: 04921d52 (4 `cx-*` + 0083) e **97ae1320 (73 GLBs recomprimidos)**. ⚠️ **Sem push e sem 0083 aplicada**; aguarda «pode publicar». Não há migration nova: os caminhos são os mesmos.
- ⚠️ **Erro meu registrado** — na publicação 0080–0082, a conferência visual não pegou o alfa 0 porque as peças eram pequenas. Só o lote inteiro, com aparelhos 100% invisíveis no Gym80, revelou o defeito. Lição: conferir os materiais (alfa e faixa do baseColorFactor) por script, não só pelo render.
