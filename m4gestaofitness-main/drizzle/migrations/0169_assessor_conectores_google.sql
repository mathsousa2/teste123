-- 0169 · Conectores do Google no Matheus IV (06/12/2026): e-mail pelo Gmail,
-- tarefa no Google Tarefas e escrita em Planilha Google viram PROPOSTAS (com
-- «sim»), e cada uma tem a sua permissão.
--
-- Só os dois CHECKs ganham valores: 'email', 'tarefa_google', 'planilha' em
-- assessor_pendencias.acao e 'email', 'google_tarefa', 'planilha' em
-- assessor_permissoes.chave. Os escopos de cada conector já cabem em
-- assessor_google_contas.escopos (0066); o conector vai no state do OAuth.
--
-- Renumerada 0165 → 0169 ao juntar os ramos (06/12). Vem DEPOIS da 0168 (iPhone),
-- que recria os mesmos dois CHECKs: por isso as listas aqui são a UNIÃO — as de
-- antes + 'iphone_evento'/'iphone_lembrete'/'iphone' (0168) + as do Google. Sem a
-- união, aplicar esta derrubaria as do iPhone (o checks.test.ts compara com esta).
--
-- Reversível: voltar os CHECKs às listas da 0168 (sem linhas novas gravadas).

alter table public.assessor_pendencias drop constraint if exists assessor_pendencias_acao_check;
alter table public.assessor_pendencias
  add constraint assessor_pendencias_acao_check
  check (acao in ('criar', 'remarcar', 'cancelar', 'recado', 'recados', 'reuniao_externa', 'conciliar', 'iphone_evento', 'iphone_lembrete', 'email', 'tarefa_google', 'planilha'));

alter table public.assessor_permissoes drop constraint if exists assessor_permissoes_chave_check;
alter table public.assessor_permissoes
  add constraint assessor_permissoes_chave_check
  check (chave in ('agenda_criar','agenda_remarcar','agenda_cancelar','recado','reuniao_externa','conciliar','iphone','email','google_tarefa','planilha'));
