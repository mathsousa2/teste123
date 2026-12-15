---
data: 2026-10-16 15:25 UTC
titulo: Mercês — croqui com as plantas cotadas de todos os pavimentos, implantação, corte pela rampa e quadro de áreas (/projetos/merces-croqui)
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: 6 folhas em SVG geradas da mesma planta do 3D (montar(versao)); seletor Atual/Ampliado (?v=ampliado); imprime em A3 deitado, 6 páginas; botão «Croqui» na tela do 3D
area: projetos
tipo: registro
---

- **Pedido do Gustavo** — «preciso de uma planta baixa de todos os andares/pavimentos como se fosse um CROQUI explicando toda academia/terreno/construção com medidas».
- **O que foi feito** — rota nova `src/routes/projetos.merces-croqui.tsx` (pública como /projetos/merces, mesmo `ehConvidado`) e `src/components/projetos/merces/subsolo/MercesCroqui.tsx`. Folhas: 1 implantação (lote, cotas das divisas, recuo, níveis do chão natural nos cantos pelo `terreno()` do GeoSampa); 2 térreo (academia, fachada de vidro, porta, núcleo, pilares e projeção do mezanino, escada do mezanino, pátio/vagas/calçada/faixa, rampa a céu aberto e coberta); 3 subsolo (vagas, corredores, pista, rampa, pilares, núcleo, cotas das fileiras); 4 mezanino; 5 cobertura; 6 corte longitudinal no meio da rampa (níveis, 2,50 livres na entrada, 2,90 no subsolo, 4,70/5,00, platibanda). Ao lado de cada folha, as tabelas de `medidas()` / `numeros()`.
- ⭐ **Nenhum número digitado** — tudo vem de `montar(versao)`; muda o modelo, muda o croqui. Os únicos números próprios são de desenho (espessuras, afastamento das cotas, tamanho de texto).
- **Botão «Croqui»** no cabeçalho de `MercesSubsoloTela.tsx`, para todos (o 3D já é público), levando a versão escolhida.
- **Conferido** — vite local + Chrome headless: as 6 folhas nas duas versões; cotas que caíam para dentro do prédio corrigidas (sinal do afastamento); sobreposições de texto ajustadas. PDF pelo «Imprimir»: 6 páginas A3 deitado (1191 × 842 pt) — a primeira versão saía com 8 páginas e a planta cortada; o `@media print` agora fixa as medidas da folha.
- ⚠️ **Sem norte** (não medido) e sem medidas da rua — de propósito. O chão natural é o relevo do GeoSampa (a conferir no planialtimétrico).
- **Testes** — 132 arquivos / 2.008 (nenhum teste novo: é desenho). `routeTree.gen.ts` regenerado, 0 `tela-teste`.
- ⏳ **Main** — espera autorização.
