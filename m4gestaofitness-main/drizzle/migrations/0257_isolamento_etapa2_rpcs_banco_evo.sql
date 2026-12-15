-- 0257 · Isolamento etapa 2, parte 2c-ii: o corpo das 12 funções de extrato/banco e EVO deixava passar o admin
-- GLOBAL da M4 (has_role admin). Agora passa quem administra o cliente DONO (D-32/D-33/D-34): a unidade (pelo
-- código), a conta bancária, a transação, o lote ou a conexão. service_role e o worker continuam como antes.
-- banco_conciliar_lote confere item a item dentro de banco_conciliar. Mesmas assinaturas: CREATE OR REPLACE
-- preserva a ACL. Corpo copiado de produção (13/12) com UMA troca por função. Nada é apagado.

create or replace function public.m4_admin_do_codigo_unidade(_uid uuid, _codigo text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.m4_unidades u where u.legal_unit_id = _codigo and public.m4_admin_cliente(_uid, u.empresa_id))
$$;
revoke execute on function public.m4_admin_do_codigo_unidade(uuid, text) from public, anon;
grant execute on function public.m4_admin_do_codigo_unidade(uuid, text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.banco_conciliado_detalhe(_unit_id text, _ano integer, _mes integer, _row_id text)
 RETURNS TABLE(conciliacao_id uuid, lote_id uuid, transacao_id uuid, data_lancamento date, historico text, complemento text, valor numeric, label text, destino text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR public.m4_admin_do_codigo_unidade(auth.uid(), _unit_id)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT k.id, k.lote_id, k.transacao_id,
         t.data_lancamento, t.historico, t.complemento,
         k.valor, k.label, k.destino
    FROM banco_conciliacoes k
    JOIN banco_transacoes t ON t.id = k.transacao_id
   WHERE k.unit_id = _unit_id
     AND k.competencia_ano = _ano
     AND k.competencia_mes = _mes
     AND k.row_id = _row_id
   ORDER BY t.data_lancamento, t.valor;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_conciliado_por_linha(_unit_id text, _ano integer, _mes integer)
 RETURNS TABLE(row_id text, label text, valor numeric, lancamentos bigint, substitui boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR public.m4_admin_do_codigo_unidade(auth.uid(), _unit_id)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT k.row_id, k.label, sum(k.valor)::numeric, count(*)::bigint,
         bool_or(k.substitui_fixa)
    FROM banco_conciliacoes k
   WHERE k.unit_id = _unit_id
     AND k.competencia_ano = _ano
     AND k.competencia_mes = _mes
     AND k.destino IN ('linha','extra')
   GROUP BY k.row_id, k.label
   ORDER BY k.row_id, k.label;
END $function$;

CREATE OR REPLACE FUNCTION public.evo_save_credential(_unit_id text, _dns text, _secret text DEFAULT NULL::text, _branch_id integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault', 'extensions'
AS $function$
DECLARE v_id uuid;
BEGIN
  IF NOT public.m4_admin_do_codigo_unidade(auth.uid(), _unit_id) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  -- So conta o ponteiro que aponta para um segredo QUE EXISTE. Ponteiro orfao
  -- (restauracao) e tratado como ausencia, para cair no ramo que cria.
  SELECT c.secret_id INTO v_id
    FROM public.evo_credentials c
   WHERE c.unit_id = _unit_id
     AND EXISTS (SELECT 1 FROM vault.secrets s WHERE s.id = c.secret_id);

  IF _secret IS NOT NULL AND btrim(_secret) <> '' THEN
    IF v_id IS NULL THEN
      -- O nome do segredo e unico no Vault; se sobrou um homonimo de um ciclo
      -- anterior, reaproveita o id dele em vez de estourar por duplicidade.
      SELECT s.id INTO v_id FROM vault.secrets s
       WHERE s.name = 'evo_secret_key_' || _unit_id;
      IF v_id IS NULL THEN
        v_id := vault.create_secret(_secret, 'evo_secret_key_' || _unit_id,
                  'Secret Key da API do EVO para a unidade ' || _unit_id);
      ELSE
        PERFORM vault.update_secret(v_id, _secret);
      END IF;
    ELSE
      PERFORM vault.update_secret(v_id, _secret);
    END IF;
  ELSIF v_id IS NULL THEN
    RAISE EXCEPTION 'Informe a Secret Key para salvar pela primeira vez.';
  END IF;

  INSERT INTO public.evo_credentials (unit_id, dns, secret_id, evo_branch_id, updated_at, updated_by)
  VALUES (_unit_id, btrim(_dns), v_id, _branch_id, now(), auth.uid())
  ON CONFLICT (unit_id) DO UPDATE
    SET dns = btrim(_dns), secret_id = v_id, evo_branch_id = _branch_id,
        updated_at = now(), updated_by = auth.uid();
END $function$;

CREATE OR REPLACE FUNCTION public.evo_secret_key(_unit_id text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault', 'extensions'
AS $function$
DECLARE v text;
BEGIN
  -- Mesma guarda do assertAdmin das server functions do EVO. Sem isso, qualquer
  -- usuario autenticado leria a chave da rede inteira.
  IF NOT public.m4_admin_do_codigo_unidade(auth.uid(), _unit_id) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT ds.decrypted_secret INTO v
  FROM public.evo_credentials c
  JOIN vault.decrypted_secrets ds ON ds.id = c.secret_id
  WHERE c.unit_id = _unit_id;

  RETURN v;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_meses_carregados(_conta_id uuid)
 RETURNS TABLE(mes date, linhas bigint, primeira date, ultima date)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR public.m4_admin_da_conta_banco(auth.uid(), _conta_id)
          OR public.banco_worker_autorizado()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT date_trunc('month', t.data_lancamento)::date,
           count(*), min(t.data_lancamento), max(t.data_lancamento)
      FROM banco_transacoes t
     WHERE t.conta_id = _conta_id
     GROUP BY 1 ORDER BY 1;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_pedido_criar(_conta_id uuid, _de date, _ate date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v uuid; n_fila int;
BEGIN
  -- Quem pede é gente logada como admin, ou o service_role. O worker NÃO cria
  -- pedido: ele só atende. Papéis separados de propósito.
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR public.m4_admin_da_conta_banco(auth.uid(), _conta_id)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _de IS NULL OR _ate IS NULL OR _de > _ate THEN
    RAISE EXCEPTION 'janela invertida ou vazia: % a %', _de, _ate;
  END IF;
  IF _ate > current_date THEN
    RAISE EXCEPTION 'não dá para ler o futuro: % é depois de hoje', _ate;
  END IF;
  IF _de < date '2020-01-01' THEN
    RAISE EXCEPTION 'data inicial implausível: %', _de;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM banco_contas WHERE id = _conta_id AND ativa) THEN
    RAISE EXCEPTION 'conta inexistente ou inativa';
  END IF;

  -- Trava contra refresh nervoso: a MESMA janela, pedida de novo em menos de 10
  -- minutos, é recusada. Janelas diferentes entram na fila normalmente — puxar
  -- doze meses seguidos é uso legítimo, apertar "atualizar" seis vezes não é.
  IF EXISTS (
    SELECT 1 FROM banco_sync_pedidos
     WHERE conta_id = _conta_id AND janela_de = _de AND janela_ate = _ate
       AND pedido_em > now() - interval '10 minutes'
  ) THEN
    RAISE EXCEPTION 'esta mesma janela (% a %) foi pedida há menos de 10 minutos', _de, _ate;
  END IF;

  SELECT count(*) INTO n_fila FROM banco_sync_pedidos
   WHERE conta_id = _conta_id AND status = 'pendente';
  IF n_fila >= 24 THEN
    RAISE EXCEPTION 'já existem % pedidos na fila desta conta; espere drenar', n_fila;
  END IF;

  INSERT INTO banco_sync_pedidos (conta_id, janela_de, janela_ate, pedido_por)
  VALUES (_conta_id, _de, _ate, auth.uid())
  RETURNING id INTO v;
  RETURN v;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_pendentes(_conta_id uuid, _de date, _ate date)
 RETURNS TABLE(id uuid, data_lancamento date, credito_debito text, valor numeric, historico text, complemento text, documento text, alocado numeric, resta numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR public.m4_admin_da_conta_banco(auth.uid(), _conta_id)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT t.id, t.data_lancamento, t.credito_debito, t.valor,
         t.historico, t.complemento, t.documento,
         coalesce(a.soma, 0) AS alocado,
         abs(t.valor) - coalesce(a.soma, 0) AS resta
    FROM banco_transacoes t
    LEFT JOIN (SELECT bc.transacao_id, sum(abs(bc.valor)) AS soma
                 FROM banco_conciliacoes bc GROUP BY bc.transacao_id) a
           ON a.transacao_id = t.id
   WHERE t.conta_id = _conta_id
     AND t.data_lancamento BETWEEN _de AND _ate
     AND abs(t.valor) - coalesce(a.soma, 0) > 0.005
   ORDER BY t.data_lancamento, t.valor;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_pendentes_contagem(_conta_id uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR (CASE WHEN _conta_id IS NULL THEN auth.uid() IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.banco_contas c0 WHERE c0.ativa AND NOT public.m4_admin_da_unidade(auth.uid(), c0.m4_unidade_id)) ELSE public.m4_admin_da_conta_banco(auth.uid(), _conta_id) END)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  SELECT count(*) INTO n
    FROM banco_transacoes t
    JOIN banco_contas c ON c.id = t.conta_id AND c.ativa
    LEFT JOIN (SELECT bc.transacao_id, sum(abs(bc.valor)) AS soma
                 FROM banco_conciliacoes bc GROUP BY bc.transacao_id) a
           ON a.transacao_id = t.id
   WHERE (_conta_id IS NULL OR t.conta_id = _conta_id)
     AND abs(t.valor) - coalesce(a.soma, 0) > 0.005;
  RETURN n;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_conciliar(_transacao_id uuid, _destino text, _row_id text, _label text, _valor numeric, _substitui_fixa boolean, _lote_id uuid DEFAULT NULL::uuid, _competencia_ano integer DEFAULT NULL::integer, _competencia_mes integer DEFAULT NULL::integer, _notas text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  t          record;
  v_unit     text;
  v_ano      int;
  v_mes      int;
  v_alocado  numeric;
  v_id       uuid;
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR public.m4_admin_da_conta_banco(auth.uid(), (SELECT tr0.conta_id FROM public.banco_transacoes tr0 WHERE tr0.id = _transacao_id))) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT tr.id, tr.valor, tr.data_lancamento, tr.conta_id, c.unit_id
    INTO t
    FROM banco_transacoes tr
    JOIN banco_contas c ON c.id = tr.conta_id
   WHERE tr.id = _transacao_id;

  IF t.id IS NULL THEN
    RAISE EXCEPTION 'lançamento não encontrado';
  END IF;
  IF t.unit_id IS NULL THEN
    RAISE EXCEPTION 'a conta deste lançamento não está ligada a nenhuma unidade';
  END IF;
  v_unit := t.unit_id;

  v_ano := coalesce(_competencia_ano, extract(year  from t.data_lancamento)::int);
  v_mes := coalesce(_competencia_mes, extract(month from t.data_lancamento)::int - 1);
  IF v_mes < 0 OR v_mes > 11 THEN
    RAISE EXCEPTION 'mês de competência fora da faixa (0 a 11): %', v_mes;
  END IF;

  SELECT coalesce(sum(abs(bc.valor)), 0) INTO v_alocado
    FROM banco_conciliacoes bc WHERE bc.transacao_id = _transacao_id;
  IF v_alocado + abs(_valor) > abs(t.valor) + 0.005 THEN
    RAISE EXCEPTION 'este lançamento é de % e já tem % classificado; % não cabe',
      abs(t.valor), v_alocado, abs(_valor);
  END IF;

  INSERT INTO banco_conciliacoes (
    transacao_id, unit_id, competencia_ano, competencia_mes,
    destino, row_id, label, valor, substitui_fixa,
    lote_id, automatica, confirmada_por, notas)
  VALUES (
    _transacao_id, v_unit, v_ano, v_mes,
    _destino, _row_id, nullif(btrim(_label), ''), _valor, coalesce(_substitui_fixa, false),
    coalesce(_lote_id, gen_random_uuid()), false, auth.uid(), _notas)
  RETURNING id INTO v_id;

  RETURN v_id;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_conciliar_lote(_itens jsonb, _lote_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(lote_id uuid, gravados integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  it     jsonb;
  v_lote uuid;
  v_n    int := 0;
  v_pos  int := 0;
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR (auth.uid() IS NOT NULL)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _itens IS NULL
     OR jsonb_typeof(_itens) <> 'array'
     OR jsonb_array_length(_itens) = 0 THEN
    RAISE EXCEPTION 'lote vazio';
  END IF;

  v_lote := coalesce(_lote_id, gen_random_uuid());

  FOR it IN SELECT * FROM jsonb_array_elements(_itens) LOOP
    v_pos := v_pos + 1;
    BEGIN
      PERFORM public.banco_conciliar(
        (it->>'transacao_id')::uuid,
        it->>'destino',
        it->>'row_id',
        it->>'label',
        (it->>'valor')::numeric,
        coalesce((it->>'substitui_fixa')::boolean, false),
        v_lote,
        nullif(it->>'competencia_ano','')::int,
        nullif(it->>'competencia_mes','')::int,
        it->>'notas'
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'item % de % (lançamento %) falhou: % — nada foi gravado',
        v_pos,
        jsonb_array_length(_itens),
        coalesce(it->>'transacao_id', '?'),
        SQLERRM;
    END;
    v_n := v_n + 1;
  END LOOP;

  RETURN QUERY SELECT v_lote, v_n;
END
$function$;

CREATE OR REPLACE FUNCTION public.banco_desfazer_lote(_lote_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role'
          OR (auth.uid() IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.banco_conciliacoes bc0 WHERE bc0.lote_id = _lote_id AND NOT public.m4_admin_da_unidade(auth.uid(), bc0.m4_unidade_id)))) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM banco_conciliacoes WHERE lote_id = _lote_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'nada para desfazer neste lote'; END IF;
  RETURN n;
END $function$;

CREATE OR REPLACE FUNCTION public.banco_conexao_credenciais_gravar(_conexao_id uuid, _client_id text DEFAULT NULL::text, _client_secret text DEFAULT NULL::text, _cert_env text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault', 'extensions'
AS $function$
declare
  v_cid uuid; v_csec uuid; v_desc text;
begin
  if not EXISTS (SELECT 1 FROM public.banco_conexoes x0 WHERE x0.id = _conexao_id AND public.m4_admin_cliente(auth.uid(), x0.empresa_id)) then
    raise exception 'forbidden';
  end if;

  select c.client_id_secret_id, c.client_secret_secret_id,
         coalesce(e.apelido, e.razao_social) || ' — ' || c.banco || ' ' || c.ambiente
    into v_cid, v_csec, v_desc
    from public.banco_conexoes c
    join public.entidades_juridicas e on e.id = c.entidade_id
   where c.id = _conexao_id;

  if v_desc is null then raise exception 'conexão não encontrada'; end if;

  if _client_id is not null and btrim(_client_id) <> '' then
    if v_cid is null then
      v_cid := vault.create_secret(btrim(_client_id),
                 'banco_client_id_' || _conexao_id::text,
                 'client_id da API do banco — ' || v_desc);
    else
      perform vault.update_secret(v_cid, btrim(_client_id));
    end if;
  end if;

  if _client_secret is not null and btrim(_client_secret) <> '' then
    if v_csec is null then
      v_csec := vault.create_secret(btrim(_client_secret),
                  'banco_client_secret_' || _conexao_id::text,
                  'client_secret da API do banco — ' || v_desc);
    else
      perform vault.update_secret(v_csec, btrim(_client_secret));
    end if;
  end if;

  update public.banco_conexoes
     set client_id_secret_id     = coalesce(v_cid, client_id_secret_id),
         client_secret_secret_id = coalesce(v_csec, client_secret_secret_id),
         cert_env                = coalesce(nullif(btrim(_cert_env), ''), cert_env)
   where id = _conexao_id;
end $function$;
