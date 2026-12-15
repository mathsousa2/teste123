-- 0285 — Acordo: leitor de contratos v2 — colunas e funções (APLICADA 14/12/2026 pelo MCP, nome leitor_v2_a_colunas_e_funcoes).
-- Pedido do Gustavo: «5 ok», «pode usar o que quiser e seguir». Projeto do leitor: ~/Downloads/m4-leitor-v2 (D20).
-- Reversível: drop das funções legal_worker_v2_* e legal_buscar; drop das colunas novas (nenhuma é lida pelo v1).
-- ════════════════════════════════════════════════════════════════════════════
-- PROPOSTA A — Leitor v2: colunas novas e funções do worker v2
-- M4 Acordo · 12/12/2026 · APLICADA 14/12/2026 no Supabase (migration leitor_v2_a_colunas_e_funcoes).
--
-- Tudo ADITIVO: nenhuma coluna existente muda, nenhuma função do v1 é tocada.
-- O v1 em produção continua lendo e gravando exatamente como hoje.
--
-- Reversível: drop das funções legal_worker_v2_* e legal_buscar; drop das colunas
-- novas (nenhuma é lida pelo v1 nem pelas telas de hoje).
-- ════════════════════════════════════════════════════════════════════════════

-- ─── documento: quem lê, categoria sugerida, PDF pesquisável ──────────────────
alter table public.legal_documentos
  -- Qual leitor atende o documento. 'v1' = o de produção (padrão, tudo que existe
  -- hoje); 'v2' = o novo. É a chave da convivência (proposta B): cada worker só
  -- pega a sua fila, e a troca é por documento — dá para mandar UM contrato ao v2
  -- e comparar, sem mexer nos outros.
  add column if not exists leitor text not null default 'v1' check (leitor in ('v1', 'v2')),
  -- [8] sugestão de subcategoria do Acordo. É SUGESTÃO: a tela pergunta «parece
  -- IPTU — confirmar?». Sem FK de propósito: a lista de subcategorias é editável
  -- e uma sugestão antiga não pode travar a remoção de uma subcategoria.
  add column if not exists categoria_sugerida text,
  add column if not exists categoria_sugerida_como text check (categoria_sugerida_como is null or categoria_sugerida_como in ('pistas', 'pistas inconclusivas', 'modelo', 'modelo sem resposta')),
  add column if not exists categoria_sugerida_motivo text check (categoria_sugerida_motivo is null or char_length(categoria_sugerida_motivo) <= 500),
  add column if not exists categoria_sugerida_em timestamptz,
  -- [4] PDF pesquisável. O worker não tem chave do Storage (regra do v1): o app
  -- gera, junto com o link de LEITURA, um link de ENVIO assinado para este
  -- caminho, e o worker só faz PUT nele.
  add column if not exists url_envio_pesquisavel text,
  add column if not exists caminho_pesquisavel text,
  add column if not exists pesquisavel_bytes bigint,
  add column if not exists pesquisavel_em timestamptz;

-- ─── página: nota, caixa, suspeitas, 2ª leitura, busca ────────────────────────
alter table public.legal_paginas
  add column if not exists origem text check (origem is null or origem in ('pdf', 'ocr')),
  -- [2][3] uma entrada por palavra: {t: texto, n: nota 0–100, c: [x,y,l,a] em
  -- fração da página, l: linha do tesseract}. ~450 palavras ≈ 30 KB por página.
  -- null em página com texto embutido (não houve OCR).
  add column if not exists palavras jsonb,
  add column if not exists nota_media numeric(4, 1),
  -- [2] palavras com dígito e nota abaixo do limite (lib/suspeitas.js)
  add column if not exists suspeitas jsonb not null default '[]'::jsonb,
  add column if not exists tratamento text,
  -- [9] [{linha, ocr, claude, divergente, suspeitas}] ou {pulado: motivo}
  add column if not exists segunda_leitura jsonb,
  -- [5] busca em português, mantida pelo próprio Postgres
  add column if not exists busca tsvector generated always as (to_tsvector('portuguese', coalesce(texto, ''))) stored;

create index if not exists legal_paginas_busca_idx on public.legal_paginas using gin (busca);

-- ─── fila do v2 ───────────────────────────────────────────────────────────────
-- Cópia da legal_worker_pegar() do v1 com UMA diferença: só documentos com
-- leitor = 'v2'. Devolve também o link de envio do PDF pesquisável.
create or replace function public.legal_worker_v2_pegar()
 returns table(documento_id uuid, contrato_id uuid, storage_path text, nome_arquivo text, bytes bigint,
               url_leitura text, url_envio_pesquisavel text, caminho_pesquisavel text)
 language plpgsql security definer set search_path to 'public'
as $function$
declare d record;
begin
  update public.legal_documentos
     set ocr_status = 'pendente', ocr_inicio = null, ocr_heartbeat = null,
         ocr_erro = 'retomado apos parada do worker'
   where ocr_status = 'rodando' and leitor = 'v2'
     and coalesce(ocr_heartbeat, ocr_inicio, created_at) < now() - interval '15 minutes';

  select l.id, l.contrato_id, l.storage_path, l.nome_arquivo, l.bytes, l.url_leitura,
         l.url_envio_pesquisavel, l.caminho_pesquisavel
    into d
    from public.legal_documentos l
   where l.ocr_status = 'pendente' and l.leitor = 'v2'
   order by l.created_at
   for update skip locked
   limit 1;
  if not found then return; end if;

  update public.legal_documentos
     set ocr_status = 'rodando', ocr_inicio = now(), ocr_heartbeat = now(), ocr_erro = null
   where id = d.id;
  update public.legal_contratos
     set status = 'lendo', updated_at = now()
   where id = d.contrato_id and status in ('recebido', 'erro');

  documento_id := d.id; contrato_id := d.contrato_id; storage_path := d.storage_path;
  nome_arquivo := d.nome_arquivo; bytes := d.bytes; url_leitura := d.url_leitura;
  url_envio_pesquisavel := d.url_envio_pesquisavel; caminho_pesquisavel := d.caminho_pesquisavel;
  return next;
end $function$;

-- Grava UMA página com tudo o que o v2 lê. Mesmo upsert do v1 (texto e
-- caracteres), mais as colunas novas. Só aceita documento do v2 que esteja
-- rodando: um worker não escreve na fila do outro.
create or replace function public.legal_worker_v2_pagina(
  _documento_id uuid, _pagina integer, _texto text, _origem text, _palavras jsonb,
  _nota_media numeric, _suspeitas jsonb, _tratamento text, _segunda_leitura jsonb)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.legal_documentos
                  where id = _documento_id and leitor = 'v2' and ocr_status = 'rodando') then
    raise exception 'documento % não está rodando no leitor v2', _documento_id;
  end if;
  insert into public.legal_paginas (documento_id, pagina, texto, caracteres, origem, palavras,
                                    nota_media, suspeitas, tratamento, segunda_leitura)
  values (_documento_id, _pagina, coalesce(_texto, ''), length(coalesce(_texto, '')), _origem, _palavras,
          _nota_media, coalesce(_suspeitas, '[]'::jsonb), left(_tratamento, 200), _segunda_leitura)
  on conflict (documento_id, pagina) do update
     set texto = excluded.texto, caracteres = excluded.caracteres, origem = excluded.origem,
         palavras = excluded.palavras, nota_media = excluded.nota_media, suspeitas = excluded.suspeitas,
         tratamento = excluded.tratamento, segunda_leitura = excluded.segunda_leitura;
  update public.legal_documentos set ocr_heartbeat = now() where id = _documento_id;
end $function$;

create or replace function public.legal_worker_v2_categoria(_documento_id uuid, _sub text, _como text, _motivo text)
 returns void language sql security definer set search_path to 'public'
as $function$
  update public.legal_documentos
     set categoria_sugerida = _sub, categoria_sugerida_como = _como,
         categoria_sugerida_motivo = left(_motivo, 500), categoria_sugerida_em = now()
   where id = _documento_id and leitor = 'v2';
$function$;

create or replace function public.legal_worker_v2_pesquisavel(_documento_id uuid, _caminho text, _bytes bigint)
 returns void language sql security definer set search_path to 'public'
as $function$
  update public.legal_documentos
     set caminho_pesquisavel = _caminho, pesquisavel_bytes = _bytes, pesquisavel_em = now(),
         url_envio_pesquisavel = null           -- link usado não fica guardado
   where id = _documento_id and leitor = 'v2';
$function$;

-- A lista de subcategorias que o worker oferece ao modelo. Vem do banco: categoria
-- nova não passa por deploy (regra do v1).
create or replace function public.legal_worker_v2_categorias()
 returns table(key text, nome text, categoria text)
 language sql stable security definer set search_path to 'public'
as $function$
  select s.key, s.nome, c.nome
    from public.m4_acordo_subcategorias s
    join public.m4_acordo_categorias c on c.key = s.categoria
   order by c.ordem, s.ordem;
$function$;

-- ─── [5] busca para a tela ────────────────────────────────────────────────────
-- SECURITY INVOKER de propósito: quem busca só acha página de contrato que já
-- pode ver — as policies de legal_paginas valem aqui como valem na tela.
create or replace function public.legal_buscar(_q text, _limite integer default 30)
 returns table(contrato_id uuid, documento_id uuid, nome_arquivo text, pagina integer, relevancia real, trecho text)
 language sql stable security invoker set search_path to 'public'
as $function$
  select d.contrato_id, p.documento_id, d.nome_arquivo, p.pagina,
         ts_rank(p.busca, q) as relevancia,
         ts_headline('portuguese', p.texto, q, 'StartSel=«, StopSel=», MaxFragments=2, MaxWords=18, MinWords=6')
    from public.legal_paginas p
    join public.legal_documentos d on d.id = p.documento_id,
         websearch_to_tsquery('portuguese', _q) q
   where p.busca @@ q
   order by relevancia desc, d.nome_arquivo, p.pagina
   limit greatest(1, least(coalesce(_limite, 30), 100));
$function$;

-- ─── permissões ───────────────────────────────────────────────────────────────
-- O usuário do worker só EXECUTA funções (regra do v1: não toca em tabela).
revoke all on function public.legal_worker_v2_pegar() from public;
revoke all on function public.legal_worker_v2_pagina(uuid, integer, text, text, jsonb, numeric, jsonb, text, jsonb) from public;
revoke all on function public.legal_worker_v2_categoria(uuid, text, text, text) from public;
revoke all on function public.legal_worker_v2_pesquisavel(uuid, text, bigint) from public;
revoke all on function public.legal_worker_v2_categorias() from public;
grant execute on function public.legal_worker_v2_pegar() to worker_banco;
grant execute on function public.legal_worker_v2_pagina(uuid, integer, text, text, jsonb, numeric, jsonb, text, jsonb) to worker_banco;
grant execute on function public.legal_worker_v2_categoria(uuid, text, text, text) to worker_banco;
grant execute on function public.legal_worker_v2_pesquisavel(uuid, text, bigint) to worker_banco;
grant execute on function public.legal_worker_v2_categorias() to worker_banco;
-- 14/12: no Supabase, função nova nasce com EXECUTE para anon e authenticated
-- (default privileges). `revoke from public` não tira isso: tirar nominalmente.
revoke execute on function public.legal_worker_v2_pegar() from anon, authenticated;
revoke execute on function public.legal_worker_v2_pagina(uuid, integer, text, text, jsonb, numeric, jsonb, text, jsonb) from anon, authenticated;
revoke execute on function public.legal_worker_v2_categoria(uuid, text, text, text) from anon, authenticated;
revoke execute on function public.legal_worker_v2_pesquisavel(uuid, text, bigint) from anon, authenticated;
revoke execute on function public.legal_worker_v2_categorias() from anon, authenticated;
-- legal_buscar é da tela (usuário logado), não do worker
revoke all on function public.legal_buscar(text, integer) from public;
revoke execute on function public.legal_buscar(text, integer) from anon;
grant execute on function public.legal_buscar(text, integer) to authenticated;
