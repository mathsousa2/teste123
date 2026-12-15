---
data: 2026-12-11 04:53 UTC
titulo: Áreas — sai o «Dar nome» do andar; nome opcional passa para o mezanino (mockup)
estado: NO PREVIEW (ramo 086d894b, preview 2b4e7ce9); NÃO no main; sem migração
resumo: botão e formulário de nome do andar removidos da tela real; coluna m4_unidade_andares.nome fica (0 de 4 andares com nome); mockup do mezanino com «Nome (opcional)»
area: care
tipo: registro
---

- **Gustavo, 11/12**: «o que é dar nome pra que?» → expliquei (apelido do andar, criado pensando em «Mezanino») e recomendei tirar; ele: «sim».
- **Feito**: AreasUnidade.tsx sem editaNome/renomear; nada no banco muda; medido 0 de 4 andares com nome (nada a migrar). salvarAndar continua aceitando nome (não usado pela tela).
- **Mockup tela-teste-mezanino**: «Dar nome» saiu do andar; mezanino ganhou «Nome (opcional)» (exemplo «Mezanino 1 · Lutas»); corrigi foco do campo (componente aninhado remontava).
- **Medido**: tsc ok; vitest 183 / 2.565; build ok.
- **Reversível**: só tela.
