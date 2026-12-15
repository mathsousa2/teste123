---
data: 2026-10-16 15:02 UTC
titulo: Mercês — entrada do subsolo com 2,50 m livres (dente recua 1 m; academia 1.082 m²) e mais faces piscando corrigidas na rampa
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Gustavo** perguntou a altura da entrada do subsolo: era **2,30 m** livres (rampa 2,60 abaixo do térreo no dente, laje de 0,30); pé-direito livre do subsolo 2,90. Perguntou se é boa: respondi que serve para carros/SUVs, sem folga para bagageiro alto e van. ⚠️ Não confirmei o mínimo legal (COE SP, Decreto 57.776/2017; NBR 9050 6.14) — a busca não trouxe o texto.
- **Opção 1 aplicada** («pode aplicar pra eu ver») — `ALTURA_LIVRE_RAMPA` = 2,50 em `mercesSubsolo.ts`; `RAMPA_LIVRE` 13 → 14 m; `Y_DENTE` atual 24,60 → **25,60**, ampliado 18,00 → **19,00**.
- ⚠️ **Erro meu** — eu disse antes que a academia perderia 5 m² e depois corrigi para «a fachada avança 17 cm e mantém 1.087». Medido: avançar 17 cm deixa o **pátio de manobra da frente com 4,93 m** (< 5, teste falha). Então a fachada ficou parada (`RAMPA_LIVRE_FACHADA` = o dente de 2,30) e a **academia ficou com 1.082 m²** (−5, a faixa 5,00 × 1,00 sobre a rampa). Rótulo «Academia — fachadas» agora usa a área real.
- **Mezanino** — continua 460; laterais mais curtas, W atual 6,86 → **7,13**, ampliado 5,55 → **5,71**. Vagas iguais (52 / 62 + 10).
- **Faces piscando (recortes do Gustavo)** — faixa clara no pé da parede preta ao lado da rampa: a borda da laje do térreo em x = XD no plano da `cortina` da rampa → `recolhido` também recua XD em 2 cm. Pontinhos na parede da rampa: pilares do subsolo de x 24,70–25,00 encostados nela → 2 cm para dentro no desenho; elevador no subsolo recuado da parede da frente e da rampa.
- **Conferido** — vite local + Chrome headless, câmera provisória na rampa: base limpa; sobra um traço quase invisível. Câmera devolvida.
- **Testes** — 132 arquivos / 2.008; testes de área atualizados para 1.082 e 2,50.
- ⏳ **Main** — ainda aguardam autorização: esta mudança e a do núcleo atrás do vidro (registro anterior).
