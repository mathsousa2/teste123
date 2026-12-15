-- `evo_save_credential` decidia entre CRIAR e ATUALIZAR o segredo do Vault
-- perguntando «o ponteiro e nulo?». Num banco restaurado essa pergunta mente:
-- o ponteiro atravessa o restore, o segredo nao. A funcao caia entao no ramo
-- `vault.update_secret(v_id, ...)` sobre um id inexistente — um UPDATE sem
-- linha correspondente, que NAO FAZ NADA E NAO RECLAMA.
--
-- Medido em 08/09/2026: as tres unidades tinham ponteiro e zero segredo. O
-- Gustavo colou a Secret Key tres vezes; as tres gravaram a LINHA (o
-- `updated_at` mudou) e nenhuma gravou o SEGREDO. A tela dizia que salvou, e a
-- integracao seguia respondendo «credenciais nao configuradas».
--
-- ⭐ A pergunta certa e «o segredo EXISTE?», nao «o ponteiro e nulo?». As duas
-- so dao a mesma resposta num banco que nunca foi restaurado.
--
-- Assinatura inalterada de proposito: `CREATE OR REPLACE` com os mesmos
-- parametros e mesmo retorno preserva a ACL (§4.3). Conferido depois de
-- aplicar: `anon` false, `authenticated` true com a guarda de admin no corpo.
CREATE OR REPLACE FUNCTION public.evo_save_credential(
  _unit_id text, _dns text, _secret text DEFAULT NULL::text, _branch_id integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault', 'extensions'
AS $function$
DECLARE v_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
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
