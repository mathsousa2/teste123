---
data: 2026-10-16 00:47 UTC
titulo: Mercês — declive conferido pelo Street View (altitude das fotos da Rua dos Vilares): a rua do lado cai ~6 m até a linha do fundo do lote, ~1 m a mais que o plano do GeoSampa; o afloramento do subsolo pode passar de 6 m
estado: pesquisa, nada mudou no modelo
resumo: o photometa do Street View dá a cota do chão de cada foto; 300+ fotos da Mercês e da Vilares postas no sistema do lote (transformação lat/long→UTM ajustada nos vértices dos lotes do GeoSampa, erro de 1 mm); diferença constante de ~+1,6 m na Mercês (datum); na Vilares (x ≈ −25) a diferença cai de +2,0 (y 0–17) para +0,9 (y 45–49) e +0,2 (y 65)
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)** — «como você conferiu o declive?», depois um link do Street View na frente do lote e «pode procurar na rua de trás».
- **O que já tinha** — só as curvas de nível do GeoSampa (plano 788,93 + 0,0162 x − 0,1054 y). Eu disse isso ao Gustavo: no Mercês, ao contrário do Santana, eu não tinha conferido com o Street View.
- **Fotos da frente** (panorama `vr_MsWUxgpCDiGZvxpmxpw`, 6 direções):
  - o 839/851 (Star World) e o 847 (Rasante) estão no nível da calçada, com vagas de frente no recuo;
  - há vizinhos encostados nas duas divisas (prédio grafitado à esquerda, mecânica azul à direita) — servem de prova para o art. 66, II;
  - a Mercês tem uma faixa por sentido, mais estreita que o padrão de 4 faixas do 3D.
- ⭐ **Como medi a rua de trás** — o `GeoPhotoService.SingleImageSearch` foi desativado pelo Google, e o Chrome headless não abre o Street View. O `photometa/v1` de um panorama devolve os vizinhos com lat/long e **a cota do chão** (a da câmera menos ~2,4 m).
  - Andei pelo grafo a partir de dois panoramas (o da frente e um na Vilares) e juntei 300+ fotos.
  - Pus as fotos no sistema do lote com uma transformação lat/long→UTM 23S ajustada em 1.669 vértices dos lotes da quadra 049.115 (nas duas projeções do GeoSampa; erro máximo de 1 mm).
- **Resultado** (cota da foto menos o plano do GeoSampa no mesmo ponto):
  - na Mercês, em frente ao lote: **+1,3 a +1,9** (média ~+1,6) — diferença de datum, constante;
  - na Rua dos Vilares (x ≈ −20 a −30, paralela à profundidade do lote): **+2,0** em y 0–17, **+1,5** em y 25–38, **+0,9** em y 45–49, **+0,5** em y 55 e **+0,2** em y 65;
  - descontado o datum, a Vilares cai **~6 m** entre a linha da testada e a linha do fundo do lote (~12–13%). O plano dá ~5,3 m no mesmo trecho: **~0,7 a 1,1 m a mais de queda no fundo**.
  - As fotos da Vilares (`j-5Sl82…`, `XaBu7S…`) mostram a rua descendo forte, com casas em degrau.
- ⚠️ **Consequência possível** — se o fundo do lote acompanhar a Vilares, o afloramento do subsolo no fundo passa de 5,54 para **~6,3–6,6 m**. Acima de 6 m, o art. 68 pede os recuos laterais e de fundo no trecho que aflora. Não mexi no modelo: a Vilares fica a ~25 m da divisa esquerda, e só o levantamento planialtimétrico diz o chão do lote.
- **Lição** — o `photometa` dá altimetria de rua grátis e densa (uma foto a cada ~3 m). Serve para conferir curva de nível em qualquer projeto que tenha rua em volta.
