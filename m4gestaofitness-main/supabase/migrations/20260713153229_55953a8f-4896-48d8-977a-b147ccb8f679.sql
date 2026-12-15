
DROP POLICY IF EXISTS care_occ_update ON public.care_occurrences;
CREATE POLICY care_occ_update ON public.care_occurrences FOR UPDATE TO authenticated
  USING (
    EXISTS(
      SELECT 1 FROM public.care_machines m
       WHERE m.id = care_occurrences.machine_id
         AND (
           public.care_can_manage_unit(auth.uid(), m.unit_id)
           OR EXISTS(
             SELECT 1 FROM public.care_user_roles r
              WHERE r.user_id = auth.uid()
                AND r.unit_id = m.unit_id
                AND r.role = 'tecnico'
           )
         )
    )
  );
