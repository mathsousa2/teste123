DROP POLICY IF EXISTS resultado_congelado_select_authenticated ON public.resultado_congelado;

CREATE POLICY resultado_congelado_select_authenticated
  ON public.resultado_congelado
  FOR SELECT TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND public.can_access_unit(auth.uid(), unit_id)
  );