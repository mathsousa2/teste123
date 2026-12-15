---
data: 2026-11-04T15:34:00Z
titulo: Catálogo Technogym no Care (269 produtos) e o tipo de carga «Motor eletrônico» — pronto no ramo, sem publicar
estado: PREPARADO, falta publicar (ramo care-technogym 85a827d6; 0086 e 0087 NÃO aplicadas)
---

- **Pedido** — Gustavo: acrescentar as máquinas da Technogym com «preenchimento completo», usando o catálogo do representante, technogym.com de todos os países e o 3D do ECDESIGN, e identificar a linha sem bateria e sem pinload, com tela touch.
- ⭐ **Categoria** — é a **Biostrength** (MM.., 15 máquinas, Biodrive): 0 de 15 fichas com «Weight Stack» no catálogo. Nome escolhido por ele entre as opções: **«Motor eletrônico»**, valor `motor_eletronico` em `care_load_type`. A Selection 900 também tem tela touch (Unity Mini), mas tem bateria: fica como bateria.
- ⚠️ **A tela touch não está nas páginas do catálogo**: veio de matéria de terceiros, assim como «motor». O catálogo diz só Biodrive e 6 tipos de resistência.
- **Fontes** — 53 sitemaps no robots.txt; 49 países responderam com produtos (zh-CN, sr-ME, hr-HR e hu-HU sem sitemap de produto), 451 códigos. Baixados 1.250 JSON de produto com o agente Claude-User, em até 3 versões por código (Brasil, EUA/Reino Unido, internacional), não os 49 países por código. 446 páginas de PDF.
- **Medido** — 269 produtos: 136 musculação, 99 peso livre, 34 cardio. Carga: 98 bateria, 23 anilheiro, 15 motor eletrônico. 244 com página no site, 25 só no catálogo (Universe, Ercolina, Connector). 245 com 3D (221 oficial, 24 genérico) em 222 GLB, 70 MB; 269 fotos, 5,4 MB (25 geradas do 3D).
- **Suíte** — pasta limpa em 85a827d6: 137 arquivos, 2.060 testes; tsc e vite build passam. 2 testes novos em preventivaRegras. 0087 testada no banco com 4 linhas em transação com rollback (com 'bateria' no lugar do valor novo, que só existe após a 0086); depois medido: 0 marcas Technogym, 1.257 produtos.
- **Conferência foto × render** — 11 folhas em ~/Downloads/ecdesign-technogym/publicacao/conferencia: nenhum nome trocado. Render e foto olhados por mim; ⚠️ a ficha na tela não foi conferida (exige sessão e a 0087).
- ⚠️ **Erros do site corrigidos pelo catálogo ou pela família, registrados nas notas do produto**: MM13, MB44, PA08, MG45, DF7M, MR070, MR080, MR190, MR240, MR250, MR170. As medidas de MR190/240/250/170 e DF7M são dedução por família, não dado do fabricante.
- ⚠️ **Erro meu** — fundi as partes do Cable Station 5/8/12 com merge: sobrepôs tudo (2,99 m contra 9,30 m). Medido e descartado: ficam sem 3D.
- **Sem 3D (24)**: 6 Biostrength (Pectoral, Adductor, Abductor, Reverse Fly, Arm Extension, Arm Curl), 4 Selection 900 novas, 7 Cable Stations, PG14, 6 racks.
- ⚠️ **Sem tensão confirmada**: 15 Biostrength e 8 cardio. Biostrength: nem catálogo, nem site, nem brochura de 48 págs. Perguntar ao representante.
- ⚠️ **Decisões minhas a conferir**: 3D da Biostrength vem da série Biocircuit (carenagem lateral diferente); Selection Med com 3D da S900 (genérico); REV com 3D da Excite (genérico); sistema de seleção «Pino seletor» em todas as baterias, sem fonte explícita; estações limitadas a 6 pelo CHECK; preventiva do motor sem rotina; texto de care_load_maintenance do motor é meu.
- **Fora do escopo**: 86 kits, roupas, assinaturas, halteres, barras, acessórios, Checkup, Visio. Skillbike (DJC03) só existe em el-GR e a página mostra o Ride.
- **Para publicar (com «pode publicar»)**: rebase no main → push → GLB e fotos respondendo em produção → 0086 → 0087 → conferir. Preview avançado (2924d8b0), mas fala com o banco de produção: sem a 0087, a marca não aparece lá.
