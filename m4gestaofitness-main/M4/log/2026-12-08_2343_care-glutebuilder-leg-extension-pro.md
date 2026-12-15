---
data: 2026-12-08T23:43:00Z
titulo: Care — GluteBuilder Leg Extension Pro (GLE) entra no catálogo (0176)
estado: NO AR, main 3c472646 + 5a858ca7; 0176 aplicada no banco
---

- **Pergunta do Gustavo** — «por que essa maquina nao está no nosso catálogo da m4?» (print de glute-builder.com/products/leg-extension-pro).
- ⭐ **Causa: não é falha do catálogo.** O products.json do site mostra a máquina publicada em **07/12/2026 07:54 (UTC-6)**; o catálogo da 0133 foi lido em 29/11. A **Selectorized Glute Squat** também é nova (publicada em 01/12) e também não está no M4. O site tem hoje 33 produtos no products.json.
- **Decisão do Gustavo** — «sim pode incluir ela e publicar». Entrou **só a Leg Extension Pro**; ⚠️ a Selectorized Glute Squat segue fora, à espera de pedido.
- **0176_care_glutebuilder_leg_extension_pro.sql** — care_products id md5('glb:lep'), «Cadeira Extensora (Reclinada)» / secondary «Leg Extension Pro», código GLE (SKU do Shopify), GluteBuilder › Plate Loaded, anilheiro, 184 × 125 × 115 cm, carga máx. 150 kg, inicial 13 kg; grupos Pernas + Quadríceps; foto oficial GLE-Render01 em public/care/fotos/glb-lep.webp (677 px, WebP pelo CDN do Shopify).
- **Ficha técnica** (care_product_specs) — família **ext_reclinada_anilhas** (mesma da Matrix MG-PL73), pernas ligadas, eixo **central** (status imagem: rolo pendurado em haste central regulável na Render04 + texto «central adjustment mechanism»), conferencia **pendente** (sem 2º pesquisador).
- **Sem 3D** — não existe na biblioteca Precor do ECDESIGN (~/Downloads/ecdesign-precor/glb/Glutebuilder); fica sem modelo.
- ⚠️ **Erro meu** — 1ª aplicação falhou: care_product_specs.conferencia é NOT NULL e eu mandei null. A transação voltou inteira (nada gravado); corrigido para 'pendente' no commit 5a858ca7 e reaplicado.
- **Conferido** — banco: produto + 2 grupos + ficha; GluteBuilder musculação passa a 19 produtos. Produção: https://m4gestaofitness.com.br/care/fotos/glb-lep.webp responde 200 image/webp.
- **Commits** como Claude <noreply@anthropic.com>, no ramo care-glutebuilder-leg-extension-pro (worktree .claude/worktrees/gb-lep) empurrado para main.
