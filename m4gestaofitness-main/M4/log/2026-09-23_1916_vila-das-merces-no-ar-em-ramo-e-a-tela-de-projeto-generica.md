---
data: 2026-09-23 19:16 UTC
titulo: Vila das Mercês em /projetos/vdm — o artifact era guiado por ficha, e a tela da Vila Prudente virou genérica sem mudar 1 pixel
estado: NÃO no main — ramo projetos-vdm, 1 commit à frente (17915127)
resumo: Portei o artifact 3H8maektqgR7Q2Zbo1DWey para uma cena genérica guiada por ficha, com os ajustes da Vila Prudente; a tela virou ProjetoTela e a VP ficou com 0 pixels diferentes nas 4 vistas; régua 106/1577.
area: infra
tipo: registro
---

- O artifact é um bundle React + react-three-fiber de ~1 MB, com título «Vila Prudente» e projeto interno «Dom Vilares» (id dom-vilares-farmacia-esquina). O código do projeto são ~1.700 linhas (desminificadas 52262–53948), guiadas por um objeto projeto: lote, projeção, elementos, andares, cobertura, entorno, cotas, medidas, vistas.
- Decisão: não levar react-three-fiber. Portei o motor para three puro (cenaProjeto.ts), no molde do cena.ts da VP, com os ajustes da VP embutidos: sem vermelho, borda das lajes preta, chapa única sobre a vitrine até a base do vidro do 1º andar (preta na recepção, branca na farmácia, contornando a esquina), grama (o plano-base cinza do artifact virou entorno.chao), etiquetas M4 e recuo tracejado.
- A tela da VP virou ProjetoTela (dados: título, selo, grupos, presets, medidas, números e carregarCena). aplicarVista ganhou o parâmetro presets, com a VP como padrão. Medido com screenshot antes e depois da troca nas 4 vistas, a 1440x900: 0 pixels diferentes (limiar 8).
- A VP continua com a cena própria (cena.ts), sem migrar para a genérica. Migrar é possível, mas mexeria no que já está aprovado.
- Nome: Vila das Mercês (pedido: «Vila das Merces»). Selo «estudo volumétrico · farmácia na esquina». Prévia «Vila das Mercês - 3D». Público com visão de convidado.
- Prévias em ~/Downloads/vdm-previa/ (tres, frontal, aerea, planta, cel 390 px). Andaimes apagados; tela-teste = 0.
- Medido: tsc 0; build ok; vitest 105/1574 -> 106/1577 (+3: 50 vagas e 3 motos, medidas para toda cota, presets); porteira 0.
- Visto e mantido como no artifact: os pilares da fachada ficam no plano do vidro e aparecem como faixas claras atrás da vitrine.
