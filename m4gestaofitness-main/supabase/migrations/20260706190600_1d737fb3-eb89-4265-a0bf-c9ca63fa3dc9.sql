
CREATE TABLE public.rescisao_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL,
  year int NOT NULL,
  month int NOT NULL CHECK (month >= 0 AND month <= 11),
  nome text NOT NULL DEFAULT '',
  valor numeric NOT NULL DEFAULT 0,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX rescisao_itens_unit_year_month_idx
  ON public.rescisao_itens (unit_id, year, month);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rescisao_itens TO authenticated;
GRANT ALL ON public.rescisao_itens TO service_role;

ALTER TABLE public.rescisao_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY rescisao_itens_read ON public.rescisao_itens
  FOR SELECT TO authenticated
  USING (
    is_approved(auth.uid())
    AND (
      has_role(auth.uid(), 'admin'::app_role)
      OR (
        (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'viewer'::app_role))
        AND can_access_unit(auth.uid(), unit_id)
      )
    )
  );

CREATE POLICY rescisao_itens_write ON public.rescisao_itens
  FOR ALL TO authenticated
  USING (
    is_approved(auth.uid())
    AND (
      has_role(auth.uid(), 'admin'::app_role)
      OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), unit_id))
    )
  )
  WITH CHECK (
    is_approved(auth.uid())
    AND (
      has_role(auth.uid(), 'admin'::app_role)
      OR (has_role(auth.uid(), 'manager'::app_role) AND can_access_unit(auth.uid(), unit_id))
    )
  );

CREATE TRIGGER rescisao_itens_updated_at
  BEFORE UPDATE ON public.rescisao_itens
  FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();
