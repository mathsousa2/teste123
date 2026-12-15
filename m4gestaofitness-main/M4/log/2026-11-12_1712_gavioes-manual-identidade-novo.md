---
data: 2026-11-12T17:12:00Z
titulo: Manual de identidade novo da Gaviões (12/11) aplicado em «Nossas academias»; Finance fica #B51F14
estado: NO AR, commit 74a9e643
---

- **Chegou o manual novo** — ~/Downloads/MANUAL_DE_IDENTIDADE_VISUAL.pdf (Canva, 43 p., 1440×810, 12/11/2026); cópia em ~/Downloads/referencias/AcademiaGavioes/manual-marca-gavioes-v2-2026-11.pdf. Substitui o v1.0 (Illustrator, jun/2026, 28 p., manual-marca-gavioes.pdf).
- **O que mudou no manual** — vermelho **#FF0000** (era #B51F14, Pantone 1805 C); branco #FFFFFF (era #F7F4F0); secundárias #F5F4F2 e #19191B; sombreamento #DB0000/#B30000/#8A0000/#610000. Fonte principal **Teko Semibold** (era Montserrat); Mont nas redes, Poppins em apresentações, Restaurant Menu Book na sinalização. Logo com o mesmo desenho.
- ⚠️ **Contradição no manual (p. 26)** — o texto diz Teko como principal; a coluna da esquerda põe Mont nos títulos e Alte Haas Grotesk nos subtítulos. Usado Teko (texto + as próprias páginas do manual). A confirmar com o marketing ([e-mail redigido] / Luiggi Cantelli, direção de arte — o e-mail está na última página do manual).
- ⚠️ **Sem vetor** — o PDF só traz o logo em raster (máx. ~1.143 px). Logo e símbolo do site recoloridos a partir dos PNGs já publicados (vermelho → #FF0000, creme → #FFFFFF). Pedir SVG/AI.
- **Mockup antes/depois** — prints reais do site no ar com o manual novo injetado (Playwright + Chrome); artifact https://claude.ai/artifact/J47z2eHd8XxpX8P1H2zwAi. Gustavo: «pode publicar».
- **Decisão de escopo** — só o bloco «Nossas academias». O #B51F14 é também a cor do **M4 Finance** (registry.ts, login, e-mails, xlsx; 22 arquivos, 38 ocorrências) e ficou como está. Botões «Como chegar/Instagram/Trabalhe aqui» são da M4 e não mudam.
- **O que foi feito (74a9e643)** — src/lib/m4/academias.ts cor "#FF0000"; academias.css: --na-claro #fff, .na-placa Teko 600 1.9rem, .na-24 Teko 600 1.25rem; NossasAcademias.tsx importa @fontsource/teko/600.css (dependência nova no bun.lock) no lugar do Montserrat; public/academias/gavioes-logo-oficial-escuro.png e gaviao-simbolo-oficial.png recoloridos.
- **Conferência** — pasta limpa (git archive + bun install --frozen-lockfile): tsc OK, vite build OK, vitest src/lib/m4 90/90, zero tela-teste. Produção serviu o logo novo 90 s após o push; print de produção igual ao mockup.
- ⚠️ **Erro meu** — na primeira versão do mockup apliquei Teko também no botão «Como chegar», que é da M4; corrigido antes de mostrar. O primeiro print de celular saiu sem cartões por causa da animação ao rolar; refeito rolando cartão a cartão.
- ⏳ **Não rodado** — scripts/espelho_do_obsidian.sh: o clone principal está no ramo projetos-jabaquara-rev00 (em andamento, com routeTree.gen.ts modificado) e o script o levaria ao main.
