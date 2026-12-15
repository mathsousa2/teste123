---
data: 2026-10-03
titulo: Projetos — botão «Baixar» (GLB, USDZ, OBJ, STL, PNG 4K, DXF), só para o Gustavo
estado: ramo projetos-download (c353cbdb) com preview READY, sem merge
resumo: Menu de download no cabeçalho das páginas /projetos; 3D só com as camadas ligadas, PNG 4K da vista, planta DXF gerada das medidas. Visível só para DONO_PROJETOS.
area: projetos
tipo: build
---

- Pedido: botão de download só para o Gustavo; «pode colocar todos os formatos»; lugar e menu aprovados pela imagem renderizada no app («perfeito»).
- «quem vê hoje, apenas eu» → `DONO_PROJETOS` (e-mail) em lib/projetos/convidado.ts; medido: outro logado não vê (0), o dono vê (1). Não é segurança: o modelo já está no navegador de quem abre.
- Cena ganha `objeto()` e `foto(w,h)`; exportar.ts com import dinâmico dos exportadores; OBJ/STL/USDZ numa cópia só do visível.
- DXF R12 próprio (lib/projetos/dxf.ts), camadas LOTE, PROJECAO_ANDARES, LOJAS, VAGAS, CIRCULACAO, PEDESTRES, PILARES, TEXTOS; acentos como \U+.
- Medido nos arquivos baixados pelo navegador (farmacia-250): GLB 490 malhas; USDZ 487 geometrias, alinhamento 64 B ok; OBJ 5.192 faces; STL 5.192 triângulos; PNG 3840×2160; DXF lido pelo ezdxf com 0 erro (recepção 80 m², farmácia 250 m², 38,50 m). vitest 1599 (+3). Não testado: abrir o USDZ num iPhone real.
- Reversível: o botão só aparece para o dono; remover = reverter o commit.
