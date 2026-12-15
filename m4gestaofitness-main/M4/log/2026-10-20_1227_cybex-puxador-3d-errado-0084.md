---
data: 2026-10-20T12:27:00Z
titulo: Cybex Puxador Alto estava com o 3D de outro aparelho (VRS 21020) — trocado pelo Prestige Total Access 21530, 0084
estado: NO AR, 294fafa6
---

- **O Gustavo apontou**, com o print do card e do visualizador lado a lado: «esse 3d esta errado».
- **Causa raiz** — o cadastro diz "Prestige Strength (Total Access)", e na 0083 eu liguei o 21020 Pulldown da linha **Prestige VRS**, que é um aparelho de alavanca com outro desenho. O próprio comentário da 0083 dizia que "o ECDESIGN só tem a VRS", e isso **estava errado**: existe a pasta `Selectorized - Prestige Total Access` com o `21530_lat pull total access`.
- ⚠️ **Erro meu registrado** — afirmei que não havia Total Access sem fazer a busca por nome em todas as séries da marca, e o casamento não foi conferido contra a foto do cadastro.
- **Correção** — o render 3/4 do 21530 bate com a foto: arco superior curvo, apoio de joelho e torre lateral. Pegada no 3D de 139 × 141 cm, contra 140 × 140 no cadastro. Novo arquivo `cx-prestige-total-access-lat-pull-21530.glb` (324 KB), e `cx-prestige-vrs-pulldown-21020.glb` foi removido do repositório.
- **0084** (`0084_care_products_modelo_3d_cybex_puxador_total_access`) — troca a URL e a altura, que passa de 190 para 230, só se ainda fosse o valor gravado pela 0083. Aplicada depois de o GLB responder com o mesmo tamanho do repositório (323.996 bytes). Conferido no banco: 230 cm e a URL nova.
- **Cor** — no ECDESIGN, a estrutura desse modelo é cinza-claro ("Coating" 0,319); na foto ela é preta. A cor fica como o fabricante desenhou na biblioteca.
- **Antes**: o 404 que o Gustavo viu às 9:21 sumiu sem nenhuma ação minha. O servidor respondia 200 desde o deploy, e a causa provável é o cache da aba. ⚠️ Não foi confirmado, porque a listagem de deploys da Vercel deu 403.
- **Lição** — casar por linha + nome exige buscar o nome em **todas** as séries da marca no `indice.csv` e comparar o render com a foto do cadastro antes de publicar.
