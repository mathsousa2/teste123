---
data: 2026-11-23
titulo: Projetos — «Entorno real (Google)» e Street View na Mercês (preview)
estado: preview, aguarda «pode publicar»
resumo: 3D fotográfico do Google (Map Tiles) em volta da Mercês, em cena própria fora do Baixar e da foto, lote recortado, altura pela cota do levantamento; Street View da frente (Maps Embed). Chave do navegador na Vercel.
area: projetos
tipo: build
---

- **Pedido (Gustavo, 23/11):** «vamos para o /projetos usando essa ferramenta do Google» e «configure todas as APIs pra mim».
- **Google Cloud `m4-concorrencia`** (org m4gestaofitness.com.br, avaliação US$ 300 / 90 dias): 2 chaves.
  - «Maps Platform API Key» — só Places API (New), fica só no Mac (`~/.config/m4/google-maps.env`), levantamento de concorrência.
  - «M4 navegador (3D)» — Map Tiles API + Maps Embed API, restrita por site: `http://localhost:8790/*`, `https://m4gestaofitness.com.br/*`, `https://*.m4gestaofitness.com.br/*`. Vai no JS por natureza.
- **Vercel:** `VITE_GOOGLE_MAPS_BROWSER_KEY` (Config) em Production, Preview e Development, posta pela CLI sem passar pela conversa. Vale no próximo build de cada ambiente.
- **Código (ramo `projetos-entorno-google`, ec8e5ade + f414a683):**
  - `src/lib/projetos/entornoGoogle.ts` — cena própria do Google, desenhada ANTES da do projeto (mesmo fundo de profundidade); materiais sem luz e sem tone mapping; recorte do lote por 4 planos (a casa de hoje some); altura: elipsoidal = COTA_ZERO + geoide (−5,5) e depois raio na calçada (3 pontos, mediana) por 20 s; aviso se nenhuma peça chegar em 12 s.
  - `src/lib/projetos/georreferencia.ts` — Mercês: planta encaixada nos 4 cantos dos lotes 049.115.0133/0028/0134 do GeoSampa (giro + translação), erro de 0,7 a 1,9 m; frente para o oeste.
  - `cena.ts` da Mercês com subsolo: `entornoGoogle(ligado)`, `aoEntorno`; com o entorno a rua e os vizinhos desenhados somem, a grama fica só dentro do lote, `far` 900 → 6000. **Fora do Baixar e da foto PNG** (termos do Google).
  - `MercesSubsoloTela.tsx`: botões «Entorno real» e «Street View» no canto de cima à esquerda (só com a chave); créditos «Google · Vexcel…» embaixo.
  - `src/vendor/3d-tiles-renderer/` — 0.3.46 (Apache-2.0) empacotada só com TilesRenderer + GoogleCloudAuthPlugin e o three do M4 externo. Motivo: o pacote npm puxa React, postprocessing e @types/three 0.187; a 0.4+ exige three ≥ 0.166 (o M4 está no 0.160). Carrega por `import()` só ao ligar.
- **Medições:** `tsc --noEmit` 0; pasta limpa (`git archive` + `bun install --frozen-lockfile`): build ok e **144 arquivos / 2.092 testes** passando; preview `preview.m4gestaofitness.com.br/projetos/merces` (dpl_93cQyzYSA1W9GxZqhvQiRM3Fgiea): 1.748 peças do Google sem erro, créditos certos, Street View abrindo na frente do lote.
- **Erro do assistente:** `vercel env run -- node <arquivo>` na CLI 65.14.0 NÃO roda o comando: publicou o arquivo como projeto novo **«prev3d»** no time (2 deploys, só `src/prev3d.mjs`, sem segredo). Projeto a apagar com o ok do Gustavo. Para token OIDC: `vercel env pull <arquivo temporário>`, ler a variável, apagar o arquivo.
- **Reversibilidade:** tudo no ramo; desligar = não publicar ou remover a variável da Vercel (os botões somem sem a chave). Chave do navegador pode ser girada no Google Cloud.
- **Próximos:** levar para os outros projetos (precisa da georreferência de cada um); Street View no «Conheça a unidade» e no site.
- **Velocidade (mesmo dia, depois de ele achar lento):** numa tela Retina o carregamento nunca terminava (detalhe 8 × resolução dobrada estourava o cache de 0,4 GB da biblioteca, que descartava e baixava de novo). Medido na página de teste, mesma câmera: detalhe 8 = ~194 s / 3.120 pedidos; **detalhe 16 + resolução em CSS + alcance de 3 km = ~24 s / 551 pedidos**, imagem praticamente igual. Aplicado (59acd3c1) com o aviso «Carregando o 3D do Google…» (0f94be9c): no preview Retina o aviso some em ~19 s.
- **Navegação do entorno (pedido: «navegação melhor para mostrar o contexto», sem demorar):** vistas «Projeto / Quadra / Bairro / Na rua» com voo suave; clique duplo voa até o ponto (Padrão); roda aproxima onde está o mouse; alcance 2,5 km; detalhe 10 (15–18 s medidos; 16 deu 13–26 s — a rede do Google varia mais que o detalhe). No preview: Bairro nítido em ~25 s; Quadra nítida em ~30 s; uma abertura levou 62 s (variação do Google). Fundo escuro a −6 m sob o recorte (o céu aparecia pelo vão da rampa).
- **Guardar o 3D do Google (pedido dele, 23/11): NÃO.** Os termos da Map Tiles API proíbem guardar/copiar o 3D fora do cache do navegador, seja uso comercial ou demonstração privada; extrair pelo REA ou gravar o que aparece no site é o mesmo. Fica o Google só ao vivo.
- **PENDENTE, «depois fazemos» (ele, 23/11): 3D PRÓPRIO do entorno**, que é nosso e pode ser guardado, exportado e ir para PDF/Baixar:
  1. **Prefeitura (GeoSampa)** primeiro, para todos os projetos: WFS `geoportal:edificacao` (contorno + `qt_altura_edificacao`) e `lote_cidadao` em volta do lote, telhado com a ortofoto `ORTO_RGB_2020` (WMS raster.geosampa, baixar com curl), posto pela georreferência de cada projeto (`GEO_MERCES`). Créditos «GeoSampa / Prefeitura de São Paulo, CC BY-SA 4.0». Começar pela Mercês.
  2. **Drone (fotogrametria)** nos terrenos que vão para investidor (Mercês primeiro): piloto contratado (DECEA/ANAC), processamento nosso.
  3. Fotos do chão + fotogrametria como complemento das fachadas.
