---
data: 2026-10-18 06:24 UTC
titulo: Mercês — pilares do subsolo em x 9,00 · 18,10 · 25,00: 11 vagas por fileira cheia; Atual 50 → 53, Ampliado 62 → 67 (+ 11 travadas); bug da rampa no Ampliado corrigido
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: pilares eram a cada 3 vagas (6,80·13,70·20,60·24,70) e sobravam ~1,9 m por fileira; busca exaustiva com vão ≤ ~9,1 m deu 9,00·18,10 + beira da pista 25,00 (30 cm dentro dela); vagas em cada fileira de 2,20 em 2,20 pulando pilares; 53 / 67+11; acesso em nível do Ampliado cobria a rampa (y 5 → fachada)
area: projetos
tipo: registro
---

- **Gustavo (18/10, prints do 3D)**:
  - «o que é isso?» — a faixa cinza na lateral esquerda da frente;
  - «bugou esse na versão ampliado» — a rampa;
  - no subsolo: «aqui cabe +2 vagas», «aqui também se você reposicionar os pilares direito», «esses aqui também tiraram o espaço de mais vagas»;
  - «no ampliado … também cabem mais vagas se você posicionar corretamente os pilares, não concorda?».
- **A faixa cinza** — é a face do muro na divisa esquerda da frente. O pátio e as vagas da frente estão no nível da calçada (±0,00), e o chão do vizinho cai até ~1,5 m perto da fachada (relevo do GeoSampa). Com a camada «Vizinhos» desligada, o muro aparece. Não mudei nada.
- **Bug da rampa no Ampliado** — o piso do acesso (x 25–30) ia de y 0 até a fachada no nível ±0,00 e cobria a rampa, que no Ampliado começa em y 5. Corrigido: o piso vai até `min(FRENTE, RAMPA.y0)`.
- **Pilares** — eram a cada 3 vagas a partir de x 0 (6,80 · 13,70 · 20,60 · 24,70). Sobravam ~1,9 m no fim de cada fileira e ~2 m no começo das fileiras 2 e 3, depois da passagem de 5 m.
- **Busca** (script em scratchpad, todas as posições a cada 5 cm):
  - com dois pilares e sem limite de vão, o máximo junta os pilares num canto (vão de ~20 m) — inviável;
  - com vão ≤ ~9,1 m e um pilar na beira da pista: **x 9,00 e 18,10 + 25,00**.
  - Vãos: 9,15 · 9,10 · 6,90 até a pista.
- **Aplicado** (`mercesSubsolo.ts`):
  - `COLUNAS_PILAR = [9.0, 18.1, 25.0]`; `COLUNAS_VAGA` (grade fixa) saiu.
  - `colunas(y, trechos)` põe vagas de 2,20 em 2,20 em cada trecho livre da fileira, pulando os pilares das linhas que caem nela.
  - `trechos(y)`: passagem da esquerda nas fileiras 2 e 3; núcleo; no Atual, a fileira 2 sem o trecho na frente do elevador e da escada.
  - Os pilares de x 25,00 ficam **30 cm dentro da pista** (ela fica com 4,70 nesses pontos, ⚠️ a conferir); ao lado da rampa não há pilar, a parede dela sustenta.
- **Medido**:
  - **Atual 50 → 53** (subsolo 40 → 43);
  - **Ampliado 62 → 67** (subsolo 52 → 57), **travadas 10 → 11**;
  - idoso continua 4.
- ⚠️ **Estrutura** — vãos de ~9,1 m entre pilares (eram ~6,9). É estudo; a laje do térreo sobre o subsolo pede conferência do estrutural.
- **Testes** — contagens novas (53/43 e 67/57/11); pilar pode ficar na beira da pista (≤ 30 cm dentro dela). Suíte: **133 arquivos, 2.016 testes**, todos passando. Conferido por foto do 3D (plantas das duas versões e a rampa do Ampliado).
- **Reversível** — os pilares antigos estão em `adf4e05e`.
