---
data: 2026-12-09 03:45 UTC
titulo: Hub — painel solto simétrico, «Em uso / Em breve», M4 Alcance e Comunicação, Antares só símbolo no centro
estado: NO AR em 837c4b24 (main)
resumo: painel claro arredondado nos 4 cantos com faixa marinho igual (24/12 px); módulos em «Módulos» (ativos, 3 col.) e «Em breve» (4 col.); «Futuro» → «Em breve»; planejados.ts com M4 Alcance (Sagita) e Comunicação neutra «em criação» (faixa de obra); Antares só o símbolo, centralizado embaixo (56/44 px)
area: infra
tipo: registro
---

- **Decisões do Gustavo, todas por mockup** (artifacts 8E8erEj1g91ikiMSYrkYjp e 6JEgncyV5YM2ygwkyFy9xS, 09/12):
  - «Painel solto»: ele achou «tem tudo a ver com a identidade»; depois pediu simetria — o painel encostava no trilho à esquerda e tinha faixa só à direita/embaixo. Agora `--m4h-margem` 24 px (≥640) / 12 px nos três lados livres.
  - «Em uso / Em breve»: resolve o vazio da segunda fileira (7 cartões numa grade de 5). Classes `m4h-modulos--uso` (3 col.) e `--breve` (4 col.) a partir de 1024 px.
  - «Futuro» sai: todo módulo que não abre diz «Em breve» (Equipe, Insumo, Alcance, Comunicação).
  - Alcance: nome, IA, cor #59831F e símbolo do kit do Axel. Comunicação: **naming e identidade são do designer, em andamento** — minhas 4 propostas (Mural/Recado/Ponte/Voz) foram descartadas; o cartão é neutro, com «faixa de obra» (listras + borda tracejada) e símbolo de espaço reservado (`public/marca/modulos/em-criacao.svg`).
  - Antares: ele recusou o encaixe na moldura; quer só o símbolo, solto, centralizado; e menor no celular (44 px).
- **Arquitetura:** Alcance e Comunicação ficam em `src/lib/modules/planejados.ts`, não no `MODULE_LIST` — o registry alimenta PWA, favicon e acesso, e eles ainda não têm rota. Só o administrador vê os planejados (mesma regra dos módulos «Em breve» de hoje). Quando ganharem telas, saem de lá e entram no registry.
- O Antares só existe no /hub, então a pendência «e nas outras telas?» não se aplica hoje.
- **Verificação (pasta limpa de 837c4b24):** tsc 0; vitest 170 / 2.499; build ok; `tela-teste` 0; porteira 0.
- **Reversibilidade:** total — `git revert 837c4b24`; nada no banco.
