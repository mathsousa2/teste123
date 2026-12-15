---
data: 2026-10-16 14:48 UTC
titulo: Mercês 3D — caixas do elevador e da escada no térreo recuadas para trás do vidro (listras na fachada)
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Gustavo (16/10, 11h47)** mandou recortes do preview: retângulo escuro listrado atrás do vidro, no canto direito da fachada.
- **Causa** — em `cena.ts`, as caixas do núcleo no térreo (`ELEVADOR`, `ESCADA`) começavam em y = LINHA_NUCLEO = a linha da fachada, no plano do vidro; o elevador ia até x = XD, dentro da parede preta da rampa. Mesma família do registro das 14:43 (faces coincidentes), que eu não tinha varrido inteira.
- ⚠️ **Erro meu** — na correção anterior conferi só as vistas de lado e de trás; não olhei a fachada de perto, e foi publicado com isso.
- **Correção** — no térreo, as duas caixas começam 0,12 atrás da fachada; o elevador termina em XD − 0,20. O subsolo não mudou.
- **Conferido** — vite local + Chrome headless, câmera provisória de frente para o canto da rampa: sem listras; câmera devolvida.
- ⏳ **Main** — espera autorização.
