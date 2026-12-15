---
data: 2026-12-13
titulo: Isolamento etapa 2 — 0253/0254 em produção; Configurações por cliente (0255 + servidor) pronta
estado: 0253 e 0254 no banco real; 0255 e o código só no ramo (aguardando «pode aplicar»)
resumo: cliente nas tabelas de banco; admin do cliente = Diretor; suporte M4 só com autorização de 7 dias; Configurações conferem o cliente dono
area: segurança, configurações
tipo: migration, decisao, tela
---

- Decisões: D-32 (admin do cliente = cargo Diretor), D-33 (autorização do suporte de 7 dias, revogável, sem delete) e D-34 (sem atuar e sem autorização, o admin da M4 não vê o cliente; mesma marca não dá acesso, e o 1.4 vem antes de outro franqueado Gaviões).
- 0253, aplicada às 23:02 UTC: `empresa_id` em `banco_conexoes` (3) e `banco_contrapartes` (9), todas `gavioes`; gatilho que não chuta.
- 0254, aplicada às 23:07 UTC: `m4_suporte_autorizacoes`, `m4_e_plataforma`, `m4_suporte_liberado`, `m4_admin_cliente`; `m4_mesmo_cliente(_legal/_care)` sem o «admin passa sempre». Cenário em `testes/teste_admin_cliente.sql` (pasta da estrutura).
- 0255, testada, não aplicada: `m4_meus_clientes_admin()`, `m4_admin_da_unidade()` e as regras de leitura de 13 tabelas `m4_unidade_*`, horários, espaços, inventário, marcas e pessoas.
- Código c87ba45b: `src/lib/m4/acessoCliente.server.ts` mais 9 arquivos de funções.
  - Ficam só para o admin da M4: `criarMarca`, `salvarItemDoCatalogo`, `salvarMarcaDoCatalogo`, `salvarEmpresa` e `adminUpdateUnit` sem cadastro oficial.
  - Dado sem cliente na linha (ligações bancárias e financiamentos em `lerEmpresas`) aparece só para quem tem «m4» na lista.
- `acesso_gustavo` idêntico após 0253 e após 0254. Suíte 2.619.
- 🔴 Ordem: aplicar a 0255 ANTES de avançar o preview, porque o código chama o rpc `m4_meus_clientes_admin`.
- Reversível: git; recriar as policies antigas e as 3 funções `mesmo_cliente` com `has_role`.
