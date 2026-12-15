---
data: 2026-12-11 02:31 UTC
titulo: Lutas, Funcional e Pilates ficam numa categoria só cada, controle por quantidade (0217)
estado: APLICADO NO BANCO (0217), migration no ramo configuracoes-nova, NADA no main
resumo: descartados /aparelhos × /acessorios e a categoria «mista»; saco de boxe, espaldar, reformer etc. registrados por quantidade com código do fabricante e foto
area: care
tipo: registro
---

- **Gustavo, 10/12**: lutas = saco de boxe, aparadores de vários tipos, tatame; pilates = bolas, elásticos; funcional = equipamentos de circuito (cones, cordas…). «não precisa criar 2 categorias pra eles… dá pra registrar tudo em um lugar só»; «saco de boxe não tem número de série nem espaldar, vão ter o mesmo registro por quantidade e código do produto do fabricante / foto e etc».
- **Eu tinha proposto** /aparelhos × /acessorios e depois uma categoria «mista» com o controle no item (recomendei a mista por causa do reformer); ele escolheu quantidade para tudo. ⚠️ O reformer (1 item) fica sem QR próprio — se precisar, muda depois.
- **Banco**: care_categorias.controle = 'quantidade' em treino/lutas, treino/funcional, treino/pilates (antes NULL). Conferido. **Reversível**: update de volta.
