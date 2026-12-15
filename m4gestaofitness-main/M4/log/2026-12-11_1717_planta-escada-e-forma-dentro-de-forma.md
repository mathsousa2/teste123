---
data: 2026-12-11 17:17 UTC
titulo: Planta — tipo de área Escada (0241), «Criar e usar» no contorno e m² descontando forma de outra área desenhada dentro
estado: NO PREVIEW — ramo configuracoes-nova (e5abf377), 0241 APLICADA no banco, NÃO no main
resumo: não havia tipo Escada em m4_area_tipos → contorno de escada não ligava e ficava dentro da Musculação; agora tipo escada (várias, numerada), botão Criar «Escada» e usar, seletor com «Criar área nova» e m2Liquido desconta forma de outra área dentro
area: care
tipo: registro
---

- **Pedido dele (11/12):** «não consigo ligar a área da planta à Escada… ela ficou por cima da área de musculação porque não tinha o que fazer».
- **Medido:** `m4_area_tipos` sem escada (elevador inativo desde 0228). Em RDP Térreo ele desenhou 3 formas na escada central (0a80243d, 0def063c, 6a490b73) e as três ficaram sem área; a forma da Musculação (91d408cb) cobre a escada.
- **0241** `m4_area_tipos` + escada (varias, prefixo «Escada», nome sugerido «Escada central», usos academia/outro/estacionamento/deposito). Só catálogo de tipos, nenhuma área de unidade criada. Reverter: `ativo=false`.
- **Tela:** contorno «ESCADA (…)» sem área correspondente → botão «Criar «Escada» e usar» (cria a área com o nome do contorno, «Escada central», e liga). O seletor da forma ganhou o grupo «Criar área nova neste andar» com os tipos que ainda cabem. `salvarArea` passou a devolver o id.
- **Sobreposição:** `m2Liquido` desconta do m² de uma forma as formas de OUTRA área cujo centro cai dentro dela (a escada sai da Musculação). Localizar equipamentos já escolhia a forma menor (`areaDoPonto`) — não mudou.
- **Conferido no preview (DOM):** RDP Térreo, ESCADA (CENTRAL) e ESCADA (FUNDOS) mostram «Criar «Escada» e usar». ⏳ NÃO cliquei — criar área é dado da unidade, fica para ele.
- **Conferências:** tsc; vitest 185 / 2.601 (+2 testes: sugerirTipo/nomeDoContorno e m2Liquido); build; porteira 0.
- ⚠️ As 3 formas soltas da escada central continuam lá (sem área); ele pode ligar uma e excluir as outras.
