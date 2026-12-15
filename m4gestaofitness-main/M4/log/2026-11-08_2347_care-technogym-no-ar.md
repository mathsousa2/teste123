---
data: 2026-11-08T23:47:00Z
titulo: Technogym no ar — 269 produtos no Care e no Pátio, motor eletrônico aplicado
estado: NO AR, a9043c08 + 0086–0093 aplicadas
---

- **Autorização** — Gustavo, olhando o Pátio em produção: «pode colocá-las lá também e publicar». O «nada» que ele via no preview era o print de PRODUÇÃO (m4gestaofitness.com.br/ferramentas/patio), não do preview.
- **Publicação** — main 6ccb1fd1..a9043c08 (ff). Os 491 arquivos (222 GLB + 269 fotos tg-*) conferidos em produção pelo tamanho: 0 diferenças. Depois 0086 → 0087 → 0088–0093.
- ⭐ **A 0087 de 218 KB não cabe no apply_migration**: virou 0087 (marca, linhas e manutenção do motor) + 6 partes compactadas (abreviações § nas notas, prefixos de URL, id = md5('tg:'||código)). O Pátio lê care_products direto, então não precisou de código.
- **Conferido no banco** — 269 produtos, 15 motor_eletronico, 245 com 3D, 209 vínculos de músculo, 0 notas com «§» sobrando; md5 agregado (id, nome, rótulo, notas, url, origem, 3D, comprimento) 7d682039c84017e649c37f982a1ea8de igual ao calculado da tabela-fonte.
- ⚠️ **Erros meus pegos ao revisar a parte 4 antes de aplicar** — rótulos «REV» e «Personal» (abreviação comia o nome), «Console: RAM: 4Gb» na Technogym Run (campo errado do site), peso 62 kg da Top REV (copiado da Bike REV; pus 130 da Excite Top) e Skillup «peso 160 kg» que era o peso máximo do usuário (o regex do PDF). Corrigidos no arquivo e no aplicado.
- ⚠️ **A aplicação da parte 4 deu timeout (926 s) no MCP**; medido depois: tinha gravado (176 produtos = 44+42+45+45, versão em schema_migrations). Não repeti.
- **Preview** — tinha um ajuste só-preview (preview-technogym: dados embutidos + faixa «PREVIEW · Technogym»). Com os dados no banco ele duplicaria (ids uuid5 × md5): o preview foi avançado para a árvore do main.
- ⚠️ **Pendências** — tensão da Biostrength (representante); 3D de 6 Biostrength, 4 Selection 900 novas, 7 Cable Stations, PG14 e 6 racks; ficha do Care na tela não conferida por mim (exige sessão).
