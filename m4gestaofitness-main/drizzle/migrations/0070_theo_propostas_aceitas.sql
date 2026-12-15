-- ════════════════════════════════════════════════════════════════════════
-- 0070 — Théo: o CHECK de `assessor_pendencias.acao` aceita TODAS as ações
-- de proposta do código.
--
-- Defeito achado em 08/10/2026, lendo o adaptador para a conciliação: a 0063
-- deixou o CHECK em ('criar', 'remarcar', 'cancelar', 'recado'), e duas ações
-- entraram no código depois sem migration — 'recados' (o combinado da
-- reunião, `7c50be47`) e 'reuniao_externa' (reuniões com quem é de fora, #64).
-- A proposta dessas duas falharia ao gravar («tive um problema técnico»). Não
-- afetou ninguém: o Théo ainda não está configurado (nenhum número ativo).
-- Os testes não pegavam porque o banco falso não tem CHECK; agora um arame
-- (`checks.test.ts`) confere a lista do código contra a última migration.
-- E entra 'conciliar' (juntar um contato de fora ao cadastro do M4).
--
-- Só AMPLIA a lista: o código no ar continua valendo. Reversível: voltar à
-- lista da 0063 (enquanto não houver proposta gravada com as ações novas).
-- ════════════════════════════════════════════════════════════════════════

alter table public.assessor_pendencias drop constraint if exists assessor_pendencias_acao_check;
alter table public.assessor_pendencias
  add constraint assessor_pendencias_acao_check
  check (acao in ('criar', 'remarcar', 'cancelar', 'recado', 'recados', 'reuniao_externa', 'conciliar'));
