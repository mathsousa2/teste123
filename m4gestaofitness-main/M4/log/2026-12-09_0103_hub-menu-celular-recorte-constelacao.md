---
data: 2026-12-09 01:03 UTC
titulo: Hub no celular ganha menu com o trilho inteiro; faixa de números sai; recorte na base com constelação que cintila em verde só no computador
estado: NO AR em e6d605b0 + 372fe713 (main)
resumo: TopoCelularM4 com botão Menu + gaveta (Hub, Ferramentas, Aparência, Configurações, Meu perfil, Sair) em 5 telas; hub sem Unidades/Competência/Fechamentos, recorte na base (sobreposição = raio 40/56 px), constelação cintila em verde ≥640 px e fica parada no celular
area: infra
tipo: registro
---

- **Problema (Gustavo, 08/12):** abaixo de 640 px o trilho some e o topo de celular só tinha tema, perfil e sair — Ferramentas e Configurações só abriam digitando o endereço.
- **Decisões, todas por mockup aprovado por ele:**
  - menu do celular: artifact LwCkC9WSAfCPiVS4PpEs5W (hoje × depois);
  - tirar a faixa Unidades / Competência / Fechamentos: opções informativas em 78TfN1DvBVEcM6jDun8zS8, decorativas e animações em CgEfttMZ6wRT8v5VjKc7BA;
  - escolhido «Recorte na base» com a constelação; animação «Cintilar em verde» no computador e **parada no celular** («para não emendar no Gustavo a estrela»). Disse que «estrelas não respiram» — a respiração foi descartada.
  - O símbolo M4 grande à direita foi mostrado no último mockup mas **não foi escolhido** nem publicado (e depende de o manual permitir o símbolo como grafismo de fundo).
- **O que mudou:** `TrilhoM4.tsx` (TopoCelularM4 com `ativo`, gaveta em portal, Esc/fora/X fecham, foco volta ao botão, rolagem travada enquanto aberta), `Aparencia.tsx` (`SeletorAparencia`), `area.css` (gaveta), `hub.tsx` (sai a faixa e a busca `listUnits` que só servia a ela; `.m4h-topo--recorte` + `.m4h-base`), `hub.css`, `ConstelacaoM4.tsx` (prop `cintilar`: tempo 5–11 s e atraso fixos por círculo), `antares.css` (sem ⌘K em tela de toque ≥640 px; abaixo disso já sumia). `ativo` passado em hub, ferramentas, projetos, configurações e conta.
- **Lição do mockup:** a área clara sobrepõe o marinho com margem igual ao raio do canto; com sobreposição menor que o raio aparece um degrau na curva (ele viu no mockup v2).
- **Medição:** pasta limpa (`git archive e6d605b0` + `bun install --frozen-lockfile`): `tsc` limpo, 170 arquivos / 2.499 testes (nenhum teste alterado), `vite build` ok, `tela-teste` = 0. Produção lida pelo Chrome depois de o e6d605b virar o deploy de produção na Vercel (~3 min): computador 1450 px com `.m4h-topo--recorte`, sem `.m4h-numeros`, 24 círculos com `m4h-cintilar`; iframe de 390 px com Menu, constelação sem animação, gaveta com Hub (atual) · Ferramentas · Claro/Escuro/Automático · Configurações · Meu perfil · Sair, e o item Ferramentas navega e fecha a gaveta.
- **372fe713:** ao abrir, o foco ia para o X; agora vai para o item da tela atual.
- **Reversibilidade:** total — reverter os dois commits; não há migration nem dado.
- **Pendente:** espelho do Obsidian não rodado (o clone principal segue com `M4/INDICE.md` e `registros-2026-09.md` modificados que não são desta sessão — ver memória de 08/12).
