
CREATE TABLE public.custom_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  group_id text NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_rows TO authenticated;
GRANT ALL ON public.custom_rows TO service_role;

ALTER TABLE public.custom_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY custom_rows_read ON public.custom_rows
  FOR SELECT TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (
        (public.has_role(auth.uid(), 'manager'::public.app_role)
         OR public.has_role(auth.uid(), 'viewer'::public.app_role))
        AND public.can_access_unit(auth.uid(), unit_id)
      )
    )
  );

CREATE POLICY custom_rows_write ON public.custom_rows
  FOR ALL TO authenticated
  USING (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role)
          AND public.can_access_unit(auth.uid(), unit_id))
    )
  )
  WITH CHECK (
    public.is_approved(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR (public.has_role(auth.uid(), 'manager'::public.app_role)
          AND public.can_access_unit(auth.uid(), unit_id))
    )
  );

CREATE TRIGGER tg_custom_rows_updated_at
  BEFORE UPDATE ON public.custom_rows
  FOR EACH ROW EXECUTE FUNCTION public.tg_extras_updated_at();
