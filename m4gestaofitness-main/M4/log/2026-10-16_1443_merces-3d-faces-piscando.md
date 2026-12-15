---
data: 2026-10-16 14:43 UTC
titulo: Mercês 3D — fim das faces piscando (z-fighting): mureta da rampa, guarda-corpo no dente, bordas das lajes e muro do subsolo
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Gustavo (16/10)** mandou recortes do preview: base da parede preta serrilhada ao lado da rampa, faixa cinza no meio da altura no dente, muro cinza do subsolo com listras.
- ⭐ **Causa comum** — superfícies no mesmo plano (em `cena.ts` o `faixa` põe a parede para dentro do contorno, com a face de fora NA linha):
  - mureta da rampa (`cortina` em x = XD, até +1,10) no plano da face de fora da parede preta entre a fachada e o dente → agora a mureta só passa de ±0,00 antes da fachada (y < FRENTE, o ampliado);
  - faixa cinza no dente: o guarda-corpo de vidro do mezanino ia de 30 − WD até a divisa, 3 cm para fora da parede preta do dente → agora só até XD;
  - lajes do térreo e do mezanino com a borda no plano das paredes → recolhidas 2 cm nas divisas, no fundo e na frente do dente (`recolhido`; só visual, as áreas não mudam);
  - muro do subsolo por fora (`cortina` no contorno) no plano da face de fora das paredes do subsolo (`box` 0–0,20 etc.) → 1 cm para fora.
- **Conferido** — Chrome headless (swiftshader) no vite local, câmera provisória de lado/dente e de trás: sem a faixa no dente, base limpa, muro sem listras. A câmera voltou ao original.
- **Testes** — mercesSubsolo 24/24; tsc sem erro na Mercês.
- ⚠️ **Main** — o «pode postar» das 11h35 foi para o mezanino (publicado, 5b05eb27); esta correção espera autorização própria.
