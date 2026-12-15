---
data: 2026-12-13
titulo: Empresas e marcas + Nova marca; academia sempre marca + nome; cor automática
estado: preview; nada no main; sem migration
resumo: marcas saem de Unidades para Configurações › Empresas e marcas; Nova marca; Nova academia exige marca e não pede cor
area: telas, unidades, marcas
tipo: decisao, tela
---

- D-29 (Gustavo: «isso é lei»): academia = marca + nome.
  - `adminCreateUnit` recusa quando não há `m4_marcas`;
  - o formulário mostra «Vai se chamar: Marca Nome»;
  - a cor saiu do formulário (era herança do Contas); vem automática, a primeira da paleta livre na marca (5f189407).
- D-30: marcas em Configurações › «Empresas e marcas».
  - Abas Empresas | Marcas; `MarcasM4` exportado de `UnidadesM4.tsx`.
  - `criarMarca` insere `m4_empresas` (tipo academia) e `m4_marcas` (padrao_a_conferir=true), com id slug fixo.
  - `gruposPorMarca` inclui marca sem academia (b8a7d136).
- Suíte 2.617. Nenhuma marca nem academia de teste criada (o preview usa o banco real).
- Reversível pelo git.
