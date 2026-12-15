-- Somente políticas de SELECT recebem o papel novo. Nenhuma política de
-- escrita (INSERT/UPDATE/DELETE/ALL) é tocada.

DROP POLICY "approved_read" ON public.units;
CREATE POLICY "approved_read" ON public.units FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'manager'::app_role)
    OR has_role(auth.uid(), 'viewer'::app_role)
    OR has_role(auth.uid(), 'socio_investidor'::app_role)
  )
);

DROP POLICY "entries_read" ON public.monthly_entries;
CREATE POLICY "entries_read" ON public.monthly_entries FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), unit_id))
  )
);

DROP POLICY "extras_read" ON public.extras;
CREATE POLICY "extras_read" ON public.extras FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), unit_id))
  )
);

DROP POLICY "custom_rows_read" ON public.custom_rows;
CREATE POLICY "custom_rows_read" ON public.custom_rows FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), unit_id))
  )
);

DROP POLICY "rescisao_itens_read" ON public.rescisao_itens;
CREATE POLICY "rescisao_itens_read" ON public.rescisao_itens FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), unit_id))
  )
);

DROP POLICY "financiamentos_read" ON public.financiamentos;
CREATE POLICY "financiamentos_read" ON public.financiamentos FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), unit_id))
  )
);

DROP POLICY "financiamento_parcelas_read" ON public.financiamento_parcelas;
CREATE POLICY "financiamento_parcelas_read" ON public.financiamento_parcelas FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.financiamentos f
    WHERE f.id = financiamento_parcelas.financiamento_id
      AND is_approved(auth.uid())
      AND (
        has_role(auth.uid(), 'admin'::app_role)
        OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), f.unit_id))
      )
  )
);

DROP POLICY "financiamento_amortizacoes_read" ON public.financiamento_amortizacoes;
CREATE POLICY "financiamento_amortizacoes_read" ON public.financiamento_amortizacoes FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.financiamentos f
    WHERE f.id = financiamento_amortizacoes.financiamento_id
      AND is_approved(auth.uid())
      AND (
        has_role(auth.uid(), 'admin'::app_role)
        OR ((has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role)) AND can_access_unit(auth.uid(), f.unit_id))
      )
  )
);

DROP POLICY "lease_adj_read" ON public.lease_adjustments;
CREATE POLICY "lease_adj_read" ON public.lease_adjustments FOR SELECT TO authenticated
USING (
  is_approved(auth.uid()) AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.extras e
      WHERE e.id = lease_adjustments.extra_id
        AND (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role) OR has_role(auth.uid(), 'socio_investidor'::app_role))
        AND can_access_unit(auth.uid(), e.unit_id)
    )
  )
);