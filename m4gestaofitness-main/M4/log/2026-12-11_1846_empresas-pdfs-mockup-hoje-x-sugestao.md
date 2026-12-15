---
data: 2026-12-11 18:46 UTC
titulo: Cadastro único de Empresas — 2 PDFs (sugestão de ação; hoje × sugestão) e mockup com abas Sugestão / Como está hoje
estado: DESENHADO, nada implementado — mockup só em localhost (/tela-teste-empresas), aguarda aprovação
resumo: PDFs em ~/Downloads; mockup ganhou 16 bancos e 4 sistemas como empresas, logos, «Ligado a esta empresa» e aba «Como está hoje» com 8 cadastros e repetidas em destaque; m4_unidades tem razão/CNPJ VAZIOS nas 4
area: infra
tipo: registro
---

- **Pedidos dele (11/12):** «faça um documento com sua sugestão de ação» → «pdf pra me apresentar» → «faz agora uma versão de como está hoje x sua sugestão» (em PDF) → «pode fazer o mockup».
- **PDFs:** `~/Downloads/M4 · Cadastro único de Empresas — sugestão de ação.pdf` (5 p., doc claude.ai WPZMEQ2hSfhzfDqm93bvPm) e `~/Downloads/M4 · Empresas — hoje × sugestão.pdf` (3 p., doc 86FwWE6Rg4jbYYPufsLk3D). Plano em 5 etapas, nada apagado, cada etapa com o seu «pode publicar».
- **Mockup `/tela-teste-empresas`:** abas Sugestão / Como está hoje; categorias novas Sistema de gestão (EVO, Pacto, Tecnofit, Next Fit com logo) e Proprietário de imóvel (sem exemplo); os 16 bancos de `BANCOS` como Instituição financeira com logo; TotalPass e Dutra Embalagens; bloco «Ligado a esta empresa» (Santander: 3 conexões, conta Ag. 0001 RDP, 8 financiamentos). «Como está hoje» = 8 cartões (entidades_juridicas, banco_contrapartes, m4_unidades, m4_empresas, m4_marcas, m4_catalogo_marcas 19, lista fixa no código, texto solto), nomes repetidos em destaque e clicáveis. Pessoa física das contrapartes aparece só como «1 pessoa física».
- ⚠️ **Erro meu, corrigido nos 2 docs e PDFs:** escrevi que razão/CNPJ das academias estavam «dentro da unidade». Medido: `m4_unidades` tem as colunas mas **0 de 4 preenchidas**; os dados estão em `entidades_juridicas` (ligada por `entidade_id` em 3). Também: `m4_empresas` tem «Gaviões» com tipo academia, além da franqueadora em `m4_marcas`.
- **Reversibilidade:** só desenho e documentos; nada no banco, nada no main.
