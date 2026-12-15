---
data: 2026-12-14
titulo: Cliente separado da marca (Fase 1b, Parte A)
estado: preview + banco aplicado
resumo: marca vira ficha comum; franquia cliente×marca só com a relação; Novo cliente com titular PF/PJ
area: estrutura
tipo: obra
---
- 0262 (aplicada 00:26 UTC): m4_marca_fichas, m4_franquias, m4_unidades.marca_id + histórico; gatilho espelha m4_marcas.
- 0263 (aplicada 01:42 UTC): m4_criar_unidade exige admin do cliente; histórico sem linha vazia; entidades_juridicas aceita CPF.
- A4 (2567b7d0) e A5 (80014b49) no preview: telas leem o novo; endereço /<marca>/<academia>; aba Clientes + Novo cliente;
  vazamento corrigido nos painéis do hub (admin global via todos os clientes).
- D-35 a D-44. D-44: o cliente «Gaviões» é o franqueado (Gustavo); a marca Gaviões é da franqueadora — renomear o cliente.
- Pendente: titular e apelido do cliente (tela de edição; CPF pela tela); A6 aposentar m4_marcas depois do «pode publicar».
- Reversível: tudo aditivo; voltar = telas lerem m4_marcas de novo (gatilho mantém as duas em dia).
