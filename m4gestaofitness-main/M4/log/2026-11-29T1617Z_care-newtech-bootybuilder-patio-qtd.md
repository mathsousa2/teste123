---
data: 2026-11-29 16:25 UTC
titulo: Care — Newtech (123) e BootyBuilder (22) cadastradas com foto oficial e 128 3D; Pátio com quantidade digitável
estado: PREVIEW (preview 3cb30fd1; ramo care-newtech-bootybuilder 7c978296), 0134–0136 APLICADAS no banco, falta publicar
resumo: 145 produtos (0134–0136), 145/145 linhas conferidas por md5 contra a fonte; 128 GLB reduzidos no Blender a ≤60 mil triângulos (299 → 113 MB); quantidade do Pátio vira campo digitável; mockup de busca com marca/linha em 3 propostas
area: care
tipo: registro
---

- **Pedido** — catálogos 3D do ECDESIGN no Downloads; ele cortou Precor («nao precisa»), CoreHealth («ja temos»), Arsenal, Gym80 e Atlantis («Gym 80 nao precisa colocar. nem atlantis»). Ficaram Newtech e BootyBuilder.
- **Qualidade do 3D medida** antes (índices do ECDESIGN): Arsenal/Atlantis/BootyBuilder/Gym80/Newtech limpas; Precor 51 sem textura; CoreHealth 76 fora do piso e 57 > 6 m.
- **Levantamento** por 4 subagentes (site oficial: código, medida, foto, músculos; casamento com GLB por código/medida). Números conferidos nos arquivos, não no relato. Gym80 (293) e Atlantis (124) levantadas e NÃO cadastradas, a pedido; ficam em ~/Downloads/ecdesign-{gym80,atlantis}/publicacao.
- **Decisões tomadas por mim (ele não respondeu, pode corrigir no preview)**: BootyBuilder sem SKU → código = nome em maiúsculas; Dual Hip Thrust = peso livre; Rolling Bumper Storage fora (sem medida); medida do site em bancos/racks (3D conta a barra); 3D com «dúvida» fica sem modelo (5).
- ⭐ **3D pesado**: GLB da Newtech ~190 mil triângulos, 3,3 MB cada (299 MB). `gltf-transform optimize --simplify` não reduz nada: cada triângulo tem vértices próprios (normais por face). Solução: Blender — remove_doubles 0,0003 + Decimate até 60 mil triângulos + shade smooth by angle, depois meshopt/WebP. 113 MB, máx. 1,1 MB; render antes × depois igual a olho.
- **Banco**: 0134 (marcas, 14 linhas, 2 logos em marcas_logos, produtos 1/3), 0135, 0136. 1ª tentativa da 0134 recusada (atômica, nada gravado): `care_products_estacoes_check` limita 1–6 e a Multi Gym Pro tem 8 → 6 com nota. Medido depois: 145 produtos, 128 com 3D, 143 com foto, 55 com pino, 213 grupos; md5 por linha 145/145 igual à fonte.
- **Pátio**: número entre − e + virou `<input>` (QtdDigitavel em PatioEditor.tsx): clica, digita, Enter ou sair confirma, Esc desfaz, 0–999. ⚠️ Máquina sem medida com quantidade 0 ainda abre o pedido de medida e descarta o número digitado (mesmo caminho do +).
- **Mockup** (canvas claude.ai 7wjmfwaDDPw1rcyid2orZC): busca sem marca/linha confunde (pedido dele com print). A = marca sobre a foto + «Marca · Linha»; B = agrupado por marca; C = lista com colunas e filtro de marca. Nada implementado.
- **Reversível**: os deletes estão no cabeçalho da 0134; arquivos por git revert.
- ⚠️ **Erro meu**: rodei o primeiro lote de GLB sem medir o tamanho (299 MB); refeito. E a 0134 foi enviada sem antes ler os CHECKs da tabela.
