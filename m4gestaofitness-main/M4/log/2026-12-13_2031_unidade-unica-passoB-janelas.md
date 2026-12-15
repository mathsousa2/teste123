---
data: 2026-12-13
titulo: Unidade única, passo B — units e care_units viram views de m4_unidades (0251)
estado: aplicada em produção; código sem mudança
resumo: dado da unidade só em m4_unidades; tabelas antigas viram _aposentada_*_20261213; views com as mesmas colunas e regras
area: banco
tipo: build, decisao, medicao
---

- Pedido: «pode seguir» (passo B) e depois «pode aplicar».
- **Decisão de caminho (minha, avisada ao Gustavo):** o código lê os cadastros antigos em cerca de 650 pontos de 26 arquivos, então o banco troca as tabelas por views em vez de reescrever as telas.
  - Reversível: drop das views, renomear as `_aposentada_*` de volta, recriar as FKs.
- 0251 (commit 29d75ad9), aplicada às 20:30 UTC (livro 20261213203044):
  - estado do Zelo em `m4_unidades.zelo_*`;
  - sai o gatilho `m4_unidades_espelhar`; entra `m4_unidades_sigla_fixa`;
  - saem 26 FKs;
  - views com `security_barrier` e um filtro que reproduz as policies antigas para anon/authenticated (os outros papéis veem tudo, como com RLS);
  - INSTEAD OF em `care_units` (`care_units_gravar`) e em `units` (recusa);
  - `admin_update_unit` recriada (retorno = view), `admin_create_unit` e `admin_delete_unit` recusam;
  - `m4_criar_unidade` grava só no oficial.
- Medido:
  - banco de teste: 6 perfis com antes = depois, anônimo negado, gravação do Zelo (admin sim, professor não), criar e renomear refletem, excluir recusa, sigla travada;
  - produção: views iguais às tabelas antigas linha a linha, acesso do dono idêntico, telas Contas/Zelo (preview) e Acordo (site principal) ok;
  - suíte 2.617.
- Advisor: ERROR `security_definer_view` em `units`/`care_units`, intencional (documentado no comentário das views e na obra).
- Próximo: passo C (limpeza gradual), «Encerrar unidade».
