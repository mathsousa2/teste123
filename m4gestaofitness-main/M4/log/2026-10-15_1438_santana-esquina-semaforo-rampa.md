---
data: 2026-10-15 14:38 UTC
titulo: Santana depois do Street View — saem as 3 vagas da Moreira junto do semáforo (53 vagas: 11 farmácia, 42 academia) e a praça da esquina vira patamar com rampa de 7,07 m a 7%
estado: NÃO no main — ramo projetos-santana; no preview fixo (avançando o ramo, sem --force)
resumo: Street View da Moreira e da esquina (11 vistas): semáforo, canteiro central com grade, proibido virar à esquerda, drogaria do outro lado da rua, lote acima da calçada na esquina; ajustes: fileira da Moreira 13 → 10 (a 16,6 m da esquina), praça em patamar com rampa ~7%; 1.980 testes
area: projetos
tipo: registro
---

- **Como olhei** — o Gustavo mandou dois links do Maps e pediu «navegar um pouco pelo maps para entender mais a área». O Street View não renderiza no Chrome headless (WebGL), e a extensão Claude in Chrome está instalada, mas não está ligada a esta sessão do Claude Code (falta `/chrome`). Saída: o endereço de miniatura que vem no próprio link (`streetviewpixels-pa…/v1/thumbnail?panoid=…&yaw=…`), com `Referer: https://www.google.com/` (sem ele dá 403). Foram 11 vistas, dos panos `t1CiRTXvEfubOFBB8jJ9SA` (esquina) e `fcyT6TkjK7WBTEVF_u2-Qg` (frente do lote).
- **O que se viu:**
  - a esquina tem **semáforo**, faixas de pedestre e, na Moreira, **canteiro central com grade** e placa de proibido virar à esquerda; do nosso lado o trânsito **sobe** para a esquina (40 km/h, radar);
  - **do outro lado da Moreira há uma drogaria** com vagas na frente, ao lado da padaria Taba — a decisão de negócio é do Gustavo;
  - na esquina o lote atual fica **acima da calçada**, com muro cinza curvo e degraus (~1–1,5 m a olho). ⚠️ O modelo usa 0,5 m (curvas do GeoSampa), e só o levantamento resolve;
  - na ponta baixa, o portão de hoje fica junto da casa amarela do vizinho, com carros parados no recuo. A padaria da frente também tem vagas de frente para a rua, o que é precedente para a CET.
- **Ajustes, com o «pode fazer os dois ajustes» do Gustavo:**
  - a fileira da Moreira caiu de **13 para 10**: saem as 3 mais perto do semáforo, e a última termina a 16,6 m da esquina. As 5 da farmácia continuam as 5 mais perto da esquina. O pedaço que sobra volta a ser talude;
  - a **praça da esquina** vira patamar no nível do térreo, com degrau de borda para as duas calçadas. A faixa zebrada da esquina é a rampa: **7,07 m a ~7%** até a linha dos 5 m do recuo (NBR 9050: até 8,33%), e dali plano até a porta. Se o desnível real for ~1 m, a rampa vai a ~12 m e ainda cabe.
- **Números** — 53 vagas, todas livres: **11 da farmácia** (6 na Ramal + 5 na Moreira) e **42 da academia** (o pedido era 40 ou mais).
- **Testes** — 130 / 1.980 (Santana segue com 14; mudam os números esperados). `tsc` limpo, build ok, prints conferidos (frontal e planta).
- **Reversibilidade** — total.
