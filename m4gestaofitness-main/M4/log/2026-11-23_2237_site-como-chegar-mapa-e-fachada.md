---
data: 2026-11-23
titulo: Site — «Como chegar» com mapa do Google, fachada (Street View), Google Maps e Waze em Nossas academias
estado: publicado com «pode publicar» (23/11)
resumo: Mockup 3 aprovado. Maps Embed API (gratuita) só ao tocar em «Como chegar»; fachada pelo GeoSampa (RDP, ARI) e pelo ponto do Street View que o Gustavo abriu (Taipas); aviso de imagem desatualizada e faixa «antes da reforma» em Rio das Pedras.
area: site
tipo: build
---

- **Pedido (Gustavo, 23/11):** «pode fazer o do como chegar» (mockup 3 em `~/Downloads/M4 — Mockups Google Maps/`).
- **Código (ramo `site-como-chegar`):** `src/components/landing/NossasAcademias.tsx` (botão «Como chegar» vira painel que ocupa a linha da grade — `grid-auto-flow: dense`; no celular fica logo abaixo do cartão), `academias.css`, `src/lib/m4/academias.ts` (`fachada`, `lote`, `urlMapaEmbutido`, `urlFachada`, `linkWaze`, `chaveMapas`). A chave é lida em `academias.ts` e não de `lib/projetos/entornoGoogle.ts`, que puxaria o three.js para a home. Sem a chave, o botão volta a ser o link das rotas.
- **Fachadas:** RDP = SQL 116.278.0069 (1.607 m²), ARI = 148.043.0081 (1.150 m²): centro do lote em `lote_cidadao` e ponto mais perto na avenida em `segmento_logradouro`, rumo 46°. **Taipas:** o 5001 não existe no cadastro (a numeração dos lotes ali não casa com a dos segmentos; o 5001 interpolado cai num terreno de 2.760 m²) — não chutei; ficou o ponto do Street View que o Gustavo abriu no perfil (−23.443694, −46.7053768, 266°, captura nov/2025).
- **Avisos (pedido dele):** linha fixa «Mapa e fotos da rua são do Google e podem estar desatualizados…» e, em RDP (`antesDaReforma`), faixa sobre a foto: «A foto do Google é de antes da reforma. A fachada de hoje é a da foto da unidade.» ARI a confirmar com ele.
- **Título do painel:** o nome do perfil da unidade (Taipas não é 24 h; antes aparecia «Gaviões 24h · Taipas»).
- **Medições:** tsc 0; eslint 0 nos arquivos; build limpo ok; preview conferido (Taipas com «Ver a fachada», faixa em RDP). Suite completa com o Mac carregado: 9 falhas por tempo esgotado em Finance/Projetos; as mesmas 19 pastas rodadas de novo: 182/182.
- ⚠️ **Chrome dele preso no deploy antigo** mesmo com Cmd+Shift+R (Skew Protection, já pendente em m4-site-academias-trabalhe): janela anônima ou link com `?v=`. Desligar a Skew Protection só com o ok dele.
- ⚠️ **Trava do Claude Code:** `rm -f "$T"` com variável foi barrado; usar caminho fixo para o arquivo temporário do OIDC.
