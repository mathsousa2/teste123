---
data: 2026-12-09 04:30 UTC
titulo: Hub cabe na tela sem rolar; Antares 56 px no computador; tracejado do «em criação» sem deslocar
estado: NO AR em 31d400e4 (main); eea5dd77 antes (estrela do Antares no celular)
resumo: no computador (≥640 de largura e ≥520 de altura) o /hub tem a altura da janela, medidas por vh com piso/teto, respiro igual em cima/laterais/entre seções, cartões até 15rem, Antares com folga igual acima e abaixo; erro meu em eea5dd77 (Antares 44 px no PC) corrigido
area: infra
tipo: registro
---

- **Pedido do Gustavo:** a tela rolava para mostrar tudo; quis ver «cabendo», em tamanho real. Mockup com o CSS de produção (artifact XAXz6r6EN4xxY7w9xgxs7n; arquivos em `~/Downloads/m4-hub-sem-rolar/`). O quadro dentro do claude.ai não mostra tamanho real — abrir o HTML direto no Chrome.
- **Correções dele no mockup:** (1) vão grande acima de «Módulos» — vinha de centralizar na vertical; trocado por respiro igual ao lateral e cartões que esticam; (2) Antares desalinhado (37 × 20 px) — folga agora é a mesma acima e abaixo; (3) tracejado do «Comunicação» deslocava título/pé 1,5 px — virou `outline` com `outline-offset` negativo.
- **Erro meu (eea5dd77):** para devolver a estrela no celular usei um seletor mais forte que o de ≥640 px, e o Antares ficou 44 px também no computador. Achado medindo (acima 42 × abaixo 30 só em telas ≥1440). Corrigido igualando o peso do seletor.
- **Medição (CSS do build de 31d400e4, sem o CSS do mockup):** acima = abaixo do Antares em 1173×622 (20/20), 1236×700 (23/23), 1440×900 e 1920×1080 (30/30); título e pé dos 4 cartões «Em breve» na mesma linha; janela estreita continua rolando.
- **Pasta limpa:** tsc 0; vitest 170 / 2.499; build ok; `tela-teste` 0; porteira 0.
- **Publicação:** o Mac perdeu o IPv4 (roteador 192.168.15.1 com ARP `incomplete`; IPv6 seguia, então Google abria e GitHub/Vercel não). Push saiu sozinho pelo laço de nova tentativa (fast-forward conferido) quando a rede voltou. Gustavo viu a tela antiga depois — cache da aba; servidor já entregava `index-BlZ8oZU1.css`.
- **Reversibilidade:** total — `git revert 31d400e4`; nada no banco.
